(() => {
  const ble = window.RheaBle;
  if (!ble) {
    console.error("RHEA BLE wurde nicht gebaut. Bitte npm run build ausführen.");
    return;
  }

  const $ = selector => document.querySelector(selector);
  const channels = Array.from({ length: 12 }, (_, channel) => ({
    channel,
    touched: false,
  }));
  const log = [];
  let connected = false;
  let busy = false;
  let disconnectCount = 0;
  let pendingResponse = null;
  let ledHardware = "unknown";
  let lastLedAcknowledgement = null;

  const connectButton = $("#ble-connect");
  const disconnectButton = $("#ble-disconnect");
  const pingButton = $("#ble-ping");
  const commandButtons = [...document.querySelectorAll("[data-ble-command]")];
  const statusElement = $("#ble-connection-status");
  const logElement = $("#ble-event-log");
  const touchGrid = $("#ble-touch-grid");

  function addLog(source, message, tone = "") {
    const entry = {
      time: new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      source,
      message,
      tone,
    };
    log.unshift(entry);
    log.splice(100);
    logElement.replaceChildren(...log.map(item => {
      const row = document.createElement("li");
      row.className = item.tone;
      const time = document.createElement("time");
      time.textContent = item.time;
      const label = document.createElement("strong");
      label.textContent = item.source;
      const text = document.createElement("span");
      text.textContent = item.message;
      row.append(time, label, text);
      return row;
    }));
  }

  function renderChannels() {
    touchGrid.replaceChildren(...channels.map(({ channel, touched }) => {
      const item = document.createElement("div");
      item.className = `ble-touch-channel${touched ? " touched" : ""}`;
      item.setAttribute("aria-label", `Kanal ${channel}: ${touched ? "berührt" : "frei"}`);
      const number = document.createElement("strong");
      number.textContent = String(channel);
      const state = document.createElement("span");
      state.textContent = touched ? "Berührt" : "Frei";
      item.append(number, state);
      return item;
    }));
  }

  function updateButtons() {
    connectButton.disabled = connected || busy;
    disconnectButton.disabled = !connected || busy;
    pingButton.disabled = !connected || busy;
    commandButtons.forEach(button => { button.disabled = !connected || busy; });
  }

  function setStatus(message, tone = "") {
    statusElement.textContent = message;
    statusElement.className = `ble-connection-status${tone ? ` ${tone}` : ""}`;
  }

  function describeError(error) {
    const message = error && typeof error.message === "string" ? error.message : String(error);
    if (/NotAllowedError|permission|denied/i.test(message)) {
      return "Bluetooth-Berechtigung fehlt oder wurde abgelehnt. Erlaube den Zugriff in den System- bzw. App-Einstellungen.";
    }
    if (/cancel/i.test(message)) return "Geräteauswahl abgebrochen.";
    if (/not found|no device/i.test(message)) return "Keine RHEA-Flasche mit dem erforderlichen Dienst gefunden.";
    if (/disconnected|not connected/i.test(message)) return "Die Bluetooth-Verbindung wurde getrennt. Verbinde die Flasche erneut.";
    return message;
  }

  function settlePending(message) {
    if (!pendingResponse) return false;
    const matches = pendingResponse.expected === "PONG"
      ? message.type === "pong"
      : message.type === "command-response" || message.type === "firmware-error" &&
        message.text !== "ERR EVENT OVERFLOW";
    if (!matches) return false;

    const pending = pendingResponse;
    pendingResponse = null;
    window.clearTimeout(pending.timer);
    pending.resolve(message);
    return true;
  }

  function handleFirmwareMessage(message) {
    if (message.type === "invalid") {
      addLog("Flasche", `Ungültige Nachricht: ${message.error}`, "error");
      return;
    }

    addLog("Flasche", message.text, message.type === "firmware-error" ? "error" : "");

    if (message.type === "touch") {
      channels[message.channel].touched = message.touched;
      renderChannels();
    } else if (message.type === "state") {
      channels.forEach(({ channel }) => {
        channels[channel].touched = Boolean(message.mask & (1 << channel));
      });
      $("#ble-touch-mask").textContent = `STATE 0x${message.mask.toString(16).toUpperCase().padStart(3, "0")}`;
      $("#ble-touch-sync").textContent = "Aktueller Sensorzustand synchronisiert";
      renderChannels();
    } else if (message.type === "status") {
      if (message.text === "LED DRY RUN") {
        ledHardware = "dry-run";
        const confirmation = lastLedAcknowledgement ? `${lastLedAcknowledgement} · ` : "";
        $("#ble-led-hardware").textContent = `${confirmation}LED DRY RUN – Ring deaktiviert; Befehle werden nur intern geprüft.`;
        $("#ble-led-hardware").className = "ble-hardware-status warning";
      } else if (message.text === "LED HARDWARE ON") {
        ledHardware = "enabled";
        const confirmation = lastLedAcknowledgement ? `${lastLedAcknowledgement} · ` : "";
        $("#ble-led-hardware").textContent = `${confirmation}Firmware meldet LED-Hardware aktiviert.`;
        $("#ble-led-hardware").className = "ble-hardware-status";
      } else if (message.text === "MMA OFF" || message.text === "MMA ERROR") {
        $("#ble-acceleration-status").textContent = `Beschleunigung: ${message.text}`;
      } else if (message.text === "MMA READY") {
        $("#ble-acceleration-status").textContent = "Beschleunigung: MMA8451 aktiv; Rohwerte in mg.";
        void ble.subscribeAcceleration().catch(error => {
          addLog("App", `MMA-Notification konnte nicht aktiviert werden: ${describeError(error)}`, "error");
        });
      }
    } else if (message.type === "acceleration") {
      $("#ble-acceleration-values").textContent = `x ${message.x}, y ${message.y}, z ${message.z} ${message.unit} (Gravitation enthalten)`;
    }

    if (message.type === "command-response") {
      lastLedAcknowledgement = message.text;
      if (ledHardware === "dry-run") {
        $("#ble-led-hardware").textContent = `${message.text} · LED DRY RUN – Ring deaktiviert; Befehle werden nur intern geprüft.`;
      } else if (ledHardware === "enabled") {
        $("#ble-led-hardware").textContent = `${message.text} · Firmware meldet LED-Hardware aktiviert.`;
      }
    }

    settlePending(message);
  }

  function setBusy(value) {
    busy = value;
    updateButtons();
  }

  async function sendCommand(command, expected = "LED") {
    if (!connected || pendingResponse) return;
    setBusy(true);
    if (expected !== "PONG") lastLedAcknowledgement = null;
    addLog("App →", command);
    setStatus("Befehl übertragen; warte auf die Firmwarebestätigung …", "pending");

    try {
      const response = new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
          if (!pendingResponse) return;
          pendingResponse = null;
          reject(new Error("Antwort-Timeout: Der BLE-Write wurde übertragen, aber die Firmware hat innerhalb von 5 Sekunden nicht geantwortet."));
        }, 5000);
        pendingResponse = { expected, resolve, reject, timer };
      });
      await ble.writeCommand(command);
      addLog("App", "BLE-Write abgeschlossen; das bestätigt noch nicht die Befehlsausführung.");
      const acknowledgement = await response;
      const dryRun = ledHardware === "dry-run" && expected !== "PONG"
        ? " · LED DRY RUN (Ring deaktiviert)"
        : "";
      const failed = acknowledgement.type === "firmware-error";
      setStatus(`Firmwarebestätigung: ${acknowledgement.text}${dryRun}`, failed ? "error" : "success");
      addLog("App", `Firmwarebestätigung: ${acknowledgement.text}${dryRun}`, failed ? "error" : "success");
    } catch (error) {
      const message = describeError(error);
      setStatus(message, "error");
      addLog("App", message, "error");
    } finally {
      if (pendingResponse) {
        window.clearTimeout(pendingResponse.timer);
        pendingResponse = null;
      }
      setBusy(false);
    }
  }

  async function connect() {
    if (busy || connected) return;
    setBusy(true);
    setStatus("Bluetooth wird geprüft; Geräteauswahl öffnet sich …", "pending");
    const disconnectsBeforeConnect = disconnectCount;
    lastLedAcknowledgement = null;

    try {
      const device = await ble.connect({
        onMessage: handleFirmwareMessage,
        onDisconnect: () => {
          connected = false;
          disconnectCount++;
          if (pendingResponse) {
            window.clearTimeout(pendingResponse.timer);
            pendingResponse.reject(new Error("Die Bluetooth-Verbindung wurde während des Befehls getrennt."));
            pendingResponse = null;
          }
          setStatus("Getrennt. Verbinde erneut, um den aktuellen Sensorzustand zu synchronisieren.", "error");
          $("#ble-touch-sync").textContent = "Letzter bekannter Zustand – nach Wiederverbindung synchronisieren";
          addLog("App", "Bluetooth-Verbindung getrennt.", "error");
          updateButtons();
        },
        onCleanupError: error => {
          addLog("App", `BLE-Listener konnten nicht vollständig entfernt werden: ${describeError(error)}`, "error");
        },
      });
      if (disconnectCount !== disconnectsBeforeConnect || !ble.isConnected()) {
        throw new Error("Bluetooth-Verbindung wurde während des Verbindungsaufbaus getrennt.");
      }
      connected = true;
      setStatus(`Verbunden mit ${device.name || "RHEA"}; Notifications aktiv.`, "success");
      $("#ble-touch-sync").textContent = "Warte auf aktuelle Zustandsmaske …";
      addLog("App", `Verbunden mit ${device.name || "RHEA"}; Touch-Notifications aktiviert.`, "success");
    } catch (error) {
      const message = describeError(error);
      setStatus(message, /abgebrochen/i.test(message) ? "" : "error");
      addLog("App", message, /abgebrochen/i.test(message) ? "" : "error");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!connected || busy) return;
    setBusy(true);
    try {
      await ble.disconnect();
      connected = false;
      setStatus("Getrennt.", "");
      $("#ble-touch-sync").textContent = "Letzter bekannter Zustand – nach Wiederverbindung synchronisieren";
      addLog("App", "Verbindung und Notifications beendet.");
    } catch (error) {
      const message = describeError(error);
      setStatus(message, "error");
      addLog("App", message, "error");
    } finally {
      setBusy(false);
    }
  }

  connectButton.addEventListener("click", connect);
  disconnectButton.addEventListener("click", disconnect);
  pingButton.addEventListener("click", () => sendCommand("PING", "PONG"));
  $("#ble-led-apply").addEventListener("click", () => {
    const color = $("#ble-led-color").value;
    const [red, green, blue] = color.match(/[0-9a-f]{2}/gi).map(value => Number.parseInt(value, 16));
    void sendCommand(`LED RGB ${red} ${green} ${blue}`);
  });
  $("#ble-led-brightness-apply").addEventListener("click", () => {
    void sendCommand(`LED BRIGHT ${Number($("#ble-led-brightness").value)}`);
  });
  $("#ble-led-brightness").addEventListener("input", event => {
    $("#ble-brightness-value").textContent = event.currentTarget.value;
  });
  $("#ble-led-off").addEventListener("click", () => {
    void sendCommand("LED OFF");
  });

  renderChannels();
  const platform = ble.platformInfo();
  $("#ble-platform-support").textContent = platform.message;
  if (!platform.supported) {
    setStatus(platform.message, "error");
  } else {
    setStatus("Nicht verbunden.", "");
  }
  updateButtons();
})();
