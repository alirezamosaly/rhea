import { createCommandQueue } from './commands.js';
import { createDevicePanel } from '../device-panel.js';
import { download, toTextLog } from '../diagnostics.js';
import { lightCommand } from './lights.js';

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
  const commands = createCommandQueue(ble);
  const panel = createDevicePanel({ ble, send: command => sendCommand(command) });
  let ledHardware = "unknown";
  let lastLedAcknowledgement = null;
  let lightSupported = false, profileTarget = 'B';
  const lightProfiles = {
    B: { pattern:'SOLID',primary:'#60866e',secondary:'#00aaff',brightness:'30',speed:'100',direction:'1',progress:'50' },
    R: { pattern:'BREATHING',primary:'#00b4ff',secondary:'#0064ff',brightness:'30',speed:'100',direction:'1',progress:'0' },
  };
  const profileFields = ['pattern','primary','secondary','brightness','speed','direction','progress'];
  function readProfile() { return Object.fromEntries(profileFields.map(key => [key,$(`#led-effect-${key}`).value])); }
  function showProfile() {
    for (const key of profileFields) $(`#led-effect-${key}`).value = lightProfiles[profileTarget][key];
    updateEffectForm();
  }
  const effectDots = Array.from({ length: 16 }, (_, index) => {
    const dot = document.createElement('span'); dot.className = 'led-preview-dot';
    const angle = index / 16 * Math.PI * 2 - Math.PI / 2;
    dot.style.left = `${50 + Math.cos(angle) * 42}%`; dot.style.top = `${50 + Math.sin(angle) * 42}%`;
    document.querySelector('#led-preview')?.append(dot); return dot;
  });
  let previewTime = 0;
  function hexRgb(value) { return value.match(/[0-9a-f]{2}/gi).map(item => Number.parseInt(item, 16)); }
  function previewFrame(time) {
    previewTime = time / 1000;
    const pattern = $('#led-effect-pattern').value, [r,g,b] = hexRgb($('#led-effect-primary').value), [r2,g2,b2] = hexRgb($('#led-effect-secondary').value);
    const brightness = Number($('#led-effect-brightness').value) / 255, speed = Number($('#led-effect-speed').value) / 100, direction = Number($('#led-effect-direction').value) ? 1 : -1;
    effectDots.forEach((dot, index) => {
      const position = index / effectDots.length, phase = position + previewTime * speed * direction * .35; let color = [r,g,b], level = 1;
      if (pattern === 'RAINBOW' || pattern === 'AURORA') { const hue = (phase + (pattern === 'AURORA' ? .48 : 0)) % 1; const i = Math.floor(hue*6), f=hue*6-i, q=1-f; color=[[1,f,0],[q,1,0],[0,1,f],[0,q,1],[f,0,1],[1,0,q]][(i+6)%6].map(v=>Math.round(v*255)); }
      if (pattern === 'COLOR_WAVE') { const t=(Math.sin(phase*6.283)+1)/2; color=[r+(r2-r)*t,g+(g2-g)*t,b+(b2-b)*t]; }
      if (pattern === 'STATIC_GRADIENT') { const t=position; color=[r+(r2-r)*t,g+(g2-g)*t,b+(b2-b)*t]; }
      if (pattern === 'BREATHING') level=.15+.85*(Math.sin(previewTime*speed*2+Math.PI/2)+1)/2;
      if (pattern === 'COMET') { const d=(phase%1+1)%1; const distance=(d-position+1)%1; level=distance<.28?1-distance/.28:.02; }
      if (pattern === 'PROGRESS') { const active=Math.ceil(Number($('#led-effect-progress').value)/100*16); level=index<active?1:.03; color=index<active?[r,g,b]:[r2,g2,b2]; }
      const rgb=color.map(channel=>Math.max(0,Math.min(255,Math.round(channel*level*brightness)))); dot.style.background=`rgb(${rgb.join(',')})`; dot.style.boxShadow=`0 0 ${Math.max(3,rgb.reduce((a,v)=>a+v,0)/80)}px rgb(${rgb.join(',')})`;
    });
    requestAnimationFrame(previewFrame);
  }
  requestAnimationFrame(previewFrame);

  const connectButton = $("#ble-connect");
  const disconnectButton = $("#ble-disconnect");
  const pingButton = $("#ble-ping");
  const commandButtons = [...document.querySelectorAll("[data-ble-command]")];
  const statusElement = $("#ble-connection-status");
  const logElement = $("#ble-event-log");
  const touchGrid = $("#ble-touch-grid");

  function addLog(source, message, tone = "") {
    const now = new Date();
    const entry = {
      timestamp: now.toISOString(),
      time: now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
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
    addLog("Status", message, tone);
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

  function handleFirmwareMessage(message) {
    commands.handle(message);
    panel.handle(message);
    if (message.type === 'light-capability') {
      lightSupported = true;
      $('#led-config-note').textContent = 'Lichtfunktionen verfügbar. Sensoren 0–11 haben eigene Farben und Ringpositionen; jede neue Berührung leuchtet 650 ms. Ruhezeiten und „Aus“ haben Vorrang.';
    } else if (message.type === 'light-mode') $('#led-mode').value = message.mode;
    else if (message.type === 'light-touch') $('#led-touch-feedback').checked = message.enabled;
    else if (message.type === 'light-profile') {
      Object.assign(lightProfiles[message.target],message.profile);
      if (message.target === profileTarget) showProfile();
    }
    if (message.text === 'OK LED OFF') $('#led-mode').value = 'OFF';
    if (message.type === "raw" || message.type === "frame") return;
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

    if (message.type === "command-response" && message.text.startsWith("OK LED ")) {
      lastLedAcknowledgement = message.text;
      if (ledHardware === "dry-run") {
        $("#ble-led-hardware").textContent = `${message.text} · LED DRY RUN – Ring deaktiviert; Befehle werden nur intern geprüft.`;
      } else if (ledHardware === "enabled") {
        $("#ble-led-hardware").textContent = `${message.text} · Firmware meldet LED-Hardware aktiviert.`;
      }
    }


  }

  function setBusy(value) {
    busy = value;
    updateButtons();
  }

  async function sendCommand(command) {
    setBusy(true);
    addLog("App →", command);
    try {
      const acknowledgement = await commands.send(command);
      setStatus(`Firmwarebestätigung: ${acknowledgement.text}`, "success");
      return acknowledgement;
    } catch (error) {
      setStatus(describeError(error), "error");
      addLog("App", describeError(error), "error");
      throw error;
    } finally { setBusy(false); }
  }
  function userCommand(command) { void sendCommand(command).catch(() => {}); }

  async function connect() {
    if (busy || connected) return;
    setBusy(true);
    setStatus("Bluetooth wird geprüft; Geräteauswahl öffnet sich …", "pending");
    const disconnectsBeforeConnect = disconnectCount;
    lastLedAcknowledgement = null;
    lightSupported = false;
    $('#led-config-note').textContent = 'Lichtfunktionen werden von der Flasche geladen …';

    try {
      const device = await ble.connect({
        onMessage: handleFirmwareMessage,
        onDisconnect: () => {
          connected = false;
          disconnectCount++;
          commands.disconnect();
          panel.disconnected();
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
      await panel.connected();
      if (!lightSupported) $('#led-config-note').textContent = 'Für die neuen Lichteinstellungen bitte die aktuelle Firmware per USB laden und neu verbinden.';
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
      commands.disconnect();
      panel.disconnected();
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
  $("#ble-log-export").addEventListener("click", () => {
    download("rhea-ble-protokoll.txt", toTextLog(log), "text/plain;charset=utf-8");
  });
  pingButton.addEventListener("click", () => userCommand("PING"));
  $('#open-bottle-lights').addEventListener('click', () => {
    $('#settings-modal').close();
    document.querySelector('.nav-item[data-view="device"]').click();
    $('#bottle-light-settings').open = true;
    $('#bottle-light-settings').scrollIntoView({ behavior:'smooth', block:'start' });
  });
  $("#ble-led-off").addEventListener("click", () => {
    userCommand("LED OFF");
  });
  function updateEffectForm() {
    const pattern = $('#led-effect-pattern').value;
    $('#led-effect-progress-field').hidden = pattern !== 'PROGRESS';
    $('#led-effect-brightness-value').textContent = $('#led-effect-brightness').value;
    $('#led-effect-speed-value').textContent = $('#led-effect-speed').value;
  }
  ['led-effect-pattern','led-effect-primary','led-effect-secondary','led-effect-brightness','led-effect-speed','led-effect-direction','led-effect-progress'].forEach(id => $(('#'+id)).addEventListener('input', updateEffectForm));
  $('#led-effect-target').addEventListener('change', event => {
    lightProfiles[profileTarget] = readProfile();
    profileTarget = event.currentTarget.value;
    showProfile();
  });
  $('#led-effect-apply').addEventListener('click', () => {
    void (async () => {
      if (!lightSupported) throw new Error('Bitte zuerst die aktuelle Firmware per USB auf die Flasche laden und neu verbinden.');
      lightProfiles[profileTarget] = readProfile();
      const base = lightCommand('BASE',lightProfiles.B), reminder = lightCommand('REMIND',lightProfiles.R);
      const mode = $('#led-mode').value, touch = $('#led-touch-feedback').checked;
      await sendCommand(base); await sendCommand(reminder);
      await sendCommand(`LED TOUCH ${touch ? 1 : 0}`);
      await sendCommand(`LED MODE ${mode}`);
      setStatus('Beide Lichtmuster und Lichtbetrieb wurden von der Flasche gespeichert.', 'success');
    })().catch(error => { setStatus(describeError(error),'error'); addLog('App',describeError(error),'error'); });
  });
  updateEffectForm();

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
