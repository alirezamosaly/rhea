import { createCommandQueue } from './commands.js';
import { createDevicePanel } from '../device-panel.js';
import { download, toTextLog } from '../diagnostics.js';
import { createProtocolLogStore, PROTOCOL_PAGE_SIZE } from '../protocol-log.js';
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
  const logStore = createProtocolLogStore(window.indexedDB, window.IDBKeyRange);
  let log = [];
  let logStorageAvailable = true;
  let logReady = false;
  let onLatestLogPage = true;
  let pendingNewerCount = 0;
  let entrySequence = 0;
  let pendingLogEntries = [];
  let logWrites = Promise.resolve();
  let connected = false;
  let busy = false;
  let disconnectCount = 0;
  const commands = createCommandQueue(ble);
  const panel = createDevicePanel({ ble, send: command => sendCommand(command) });
  let ledHardware = "unknown";
  let lastLedAcknowledgement = null;
  let lightSupported = false, profileTarget = 'R';
  let sensorLightSupported = false;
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
  const logStorageNote = $("#ble-log-storage-note");
  const logExportButton = $("#ble-log-export");
  const logNewerButton = $("#ble-log-newer");
  const logOlderButton = $("#ble-log-older");

  function renderLogEntry(item) {
    const row = document.createElement("li");
    row.className = item.tone;
    const time = document.createElement("time");
    time.dateTime = item.timestamp;
    time.textContent = item.time;
    const label = document.createElement("strong");
    label.textContent = item.source;
    const text = document.createElement("span");
    text.textContent = item.message;
    row.append(time, label, text);
    return row;
  }

  function showLogStorageError(error) {
    logStorageAvailable = false;
    logStorageNote.hidden = false;
    logStorageNote.textContent = `Protokoll konnte nicht dauerhaft gespeichert werden: ${error.message}`;
  }

  function renderLog(entries) {
    if (!entries.length) {
      const empty = document.createElement("li");
      empty.textContent = "Noch keine Protokolleinträge vorhanden.";
      logElement.replaceChildren(empty);
    } else logElement.replaceChildren(...entries.map(renderLogEntry));
    logOlderButton.hidden = entries.length < PROTOCOL_PAGE_SIZE || !Number.isSafeInteger(entries[entries.length - 1]?.id);
    logNewerButton.hidden = onLatestLogPage;
    logNewerButton.textContent = pendingNewerCount
      ? `Neueste Einträge anzeigen (${pendingNewerCount} neu)`
      : "Neueste Einträge anzeigen";
  }

  async function restoreLog() {
    try {
      await logStore.pruneExpired();
      await logWrites;
      const saved = await logStore.loadLatest();
      const savedIds = new Set(saved.map(entry => entry.entryId));
      const pending = pendingLogEntries.filter(entry => !savedIds.has(entry.entryId));
      log = [...saved, ...pending].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, PROTOCOL_PAGE_SIZE);
    } catch (error) {
      showLogStorageError(error);
      log = pendingLogEntries.slice(0, PROTOCOL_PAGE_SIZE);
    } finally {
      pendingLogEntries = [];
      logReady = true;
      renderLog(log);
    }
  }
  const logRestore = restoreLog();
  setInterval(() => { void logStore.pruneExpired().catch(showLogStorageError); }, 60 * 60 * 1000);

  function addLog(source, message, tone = "") {
    const now = new Date();
    const entry = {
      entryId: `${now.getTime()}-${++entrySequence}-${Math.random().toString(36).slice(2)}`,
      timestamp: now.toISOString(),
      time: now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      source,
      message,
      tone,
    };
    if (!logReady) pendingLogEntries.push(entry);
    else if (onLatestLogPage) {
      if (!log.length) logElement.replaceChildren();
      log.unshift(entry);
      logElement.prepend(renderLogEntry(entry));
      if (log.length > PROTOCOL_PAGE_SIZE) {
        log.pop();
        logElement.lastElementChild?.remove();
      }
      logOlderButton.hidden = log.length < PROTOCOL_PAGE_SIZE;
    } else {
      pendingNewerCount++;
      logNewerButton.hidden = false;
      logNewerButton.textContent = `Neueste Einträge anzeigen (${pendingNewerCount} neu)`;
    }
    if (logStorageAvailable) {
      logWrites = logWrites.then(() => logStore.append(entry)).catch(showLogStorageError);
    }
  }

  async function showLatestLogPage() {
    logNewerButton.disabled = true;
    try {
      await logRestore;
      await logWrites;
      log = await logStore.loadLatest();
      onLatestLogPage = true;
      pendingNewerCount = 0;
      renderLog(log);
    } catch (error) { showLogStorageError(error); }
    finally { logNewerButton.disabled = false; }
  }
  async function showOlderLogPage() {
    if (!log.length) return;
    if (!Number.isSafeInteger(log[log.length - 1].id)) { logOlderButton.hidden = true; return; }
    logOlderButton.disabled = true;
    try {
      await logWrites;
      const older = await logStore.loadBefore(log[log.length - 1]);
      if (!older.length) { logOlderButton.hidden = true; return; }
      log = older;
      onLatestLogPage = false;
      renderLog(log);
    } catch (error) { showLogStorageError(error); }
    finally { logOlderButton.disabled = false; }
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
    disconnectButton.disabled = (!connected && !rememberedId) || busy;
    pingButton.disabled = !connected || busy;
    commandButtons.forEach(button => { button.disabled = !connected || busy; });
    $("#motion-align").disabled = !connected || busy || !panel.canAlignMotion();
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
    if (message.type === 'device-id') accountBottle = message.id;
    if (accountBottle && ['device-id','light-mode','light-tilt','light-touch','light-profile'].includes(message.type)) {
      const field = message.type === 'light-profile' ? 'profile' + message.target : message.type;
      window.dispatchEvent(new CustomEvent('rhea-bottle-setting', {detail:{
        id:accountBottle, field, value:message.profile ?? message.mode ?? message.enabled ?? true,
      }}));
    }
    commands.handle(message);
    panel.handle(message);
    window.dispatchEvent(new CustomEvent('rhea-bottle-debug-message', { detail: message }));
    updateButtons();
    if (message.type === 'light-capability') {
      lightSupported = true;
      $('#led-config-note').textContent = 'Lichtfunktionen verfügbar. Berührte Sensoren leuchten an ihrer Ringposition bis zum Loslassen. Ruhezeiten und „Aus“ haben Vorrang.';
    } else if (message.type === 'light-mode') {
      $('#led-mode').value = message.mode;
      if (message.mode === 'REMINDERS' && profileTarget === 'B') { lightProfiles.B = readProfile(); profileTarget = 'R'; $('#led-effect-target').value = 'R'; showProfile(); }
    }
    else if (message.type === 'light-tilt') {
      $('#led-tilt-feedback').disabled = false;
      $('#led-tilt-feedback').checked = message.enabled;
    }
    else if (message.type === 'light-touch') $('#led-touch-feedback').checked = message.enabled;
    else if (message.type === 'sensor-light') {
      sensorLightSupported = true;
      const target = message.target === 'T' ? 'tilt' : 'touch';
      $(`#led-${target}-color`).value = message.color;
      $(`#led-${target}-brightness`).value = message.brightness;
    }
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
    notifyDebugState();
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

  let accountBottle = null;
  const lastBottleKey = 'rhea-last-ble-device';
  let rememberedId = null, sessionDeviceKnown = false, retryTimer, retryDelay = 1000;
  try { rememberedId = localStorage.getItem(lastBottleKey); } catch {}
  function remember(id) {
    rememberedId = id;
    try {
      if (id) localStorage.setItem(lastBottleKey, id);
      else localStorage.removeItem(lastBottleKey);
    } catch {}
  }
  function retry() {
    clearTimeout(retryTimer);
    if (!rememberedId || connected) return;
    if (!sessionDeviceKnown && ble.platformInfo().platform === 'web' && !navigator.bluetooth?.getDevices) return;
    retryTimer = setTimeout(() => busy ? retry() : connect(true), retryDelay);
    retryDelay = Math.min(30000, retryDelay * 2);
  }
  async function connect(automatic = false) {
    if (busy || connected) return;
    clearTimeout(retryTimer);
    setBusy(true);
    setStatus("Bluetooth wird geprüft; Geräteauswahl öffnet sich …", "pending");
    const disconnectsBeforeConnect = disconnectCount;
    lastLedAcknowledgement = null;
    sensorLightSupported = false;
    lightSupported = false;
    $('#led-tilt-feedback').disabled = true;
    $('#led-tilt-feedback').checked = false;
    $('#led-config-note').textContent = 'Lichtfunktionen werden von der Flasche geladen …';

    try {
      const device = await ble.connect({
        onMessage: handleFirmwareMessage,
        onDisconnect: () => {
          accountBottle = null;
          connected = false;
          document.body.classList.remove('bottle-connected');
          disconnectCount++;
          commands.disconnect();
          panel.disconnected();
          setStatus("Getrennt. Verbinde erneut, um den aktuellen Sensorzustand zu synchronisieren.", "error");
          $("#ble-touch-sync").textContent = "Letzter bekannter Zustand – nach Wiederverbindung synchronisieren";
          addLog("App", "Bluetooth-Verbindung getrennt.", "error");
          updateButtons();
          notifyDebugState();
          retry();
        },
        onCleanupError: error => {
          addLog("App", `BLE-Listener konnten nicht vollständig entfernt werden: ${describeError(error)}`, "error");
        },
      }, automatic === true ? rememberedId : null);
      if (disconnectCount !== disconnectsBeforeConnect || !ble.isConnected()) {
        throw new Error("Bluetooth-Verbindung wurde während des Verbindungsaufbaus getrennt.");
      }
      connected = true;
      document.body.classList.add('bottle-connected');
      remember(device.deviceId);
      sessionDeviceKnown = true;
      retryDelay = 1000;
      await panel.connected();
      notifyDebugState();
      if (!lightSupported) $('#led-config-note').textContent = 'Für die neuen Lichteinstellungen bitte die aktuelle Firmware per USB laden und neu verbinden.';
      else if (!sensorLightSupported) $('#led-config-note').textContent = 'Die verbundene Flasche unterstützt noch keine getrennten Sensorfarben. Firebase-Deploy aktualisiert nicht die Firmware: bitte die neue Firmware per USB flashen und neu verbinden.';
      setStatus(`Verbunden mit ${device.name || "RHEA"}; Notifications aktiv.`, "success");
      $("#ble-touch-sync").textContent = "Warte auf aktuelle Zustandsmaske …";
      addLog("App", `Verbunden mit ${device.name || "RHEA"}; Touch-Notifications aktiviert.`, "success");
    } catch (error) {
      const message = describeError(error);
      setStatus(message, /abgebrochen/i.test(message) ? "" : "error");
      addLog("App", message, /abgebrochen/i.test(message) ? "" : "error");
    } finally {
      setBusy(false);
      if (automatic === true && !connected) retry();
    }
  }

  async function disconnect() {
    clearTimeout(retryTimer);
    remember(null);
    if (!connected || busy) { updateButtons(); return; }
    setBusy(true);
    try {
      commands.disconnect();
      panel.disconnected();
      await ble.disconnect();
      accountBottle = null;
      connected = false;
      document.body.classList.remove('bottle-connected');
      notifyDebugState();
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
  retry();
  disconnectButton.addEventListener("click", disconnect);
  function sendDebugCommand(command) {
    const allowed = /^(?:CAL (?:START|ABORT|SAVE|RESET|DRY|WET)|CAL POINT \d{1,4}|SAMPLE \d{2,4}|FILTER (?:MEDIAN \d|AVERAGE \d{1,2})|DEBOUNCE \d{3,4}|TOUCH \d{1,3} \d{1,3}|GOAL \d{3,4}|QUIET \d{1,4} \d{1,4}|REMINDER \d{1,4}|DIAG|RAW (?:ON|OFF)|LED (?:BASE|REMIND) (?:SOLID|RAINBOW|COLOR_WAVE|BREATHING|COMET|STATIC_GRADIENT|AURORA|PROGRESS) [0-9A-Fa-f]{6} [0-9A-Fa-f]{6} \d{1,3} \d{1,3} [01] \d{1,3}|LED (?:TCLR|HCLR) [0-9A-Fa-f]{6} \d{1,3}|LED (?:TOUCH|TILT) [01]|LED MODE (?:OFF|REMINDERS|CONTINUOUS))$/;
    if (typeof command !== 'string' || !allowed.test(command)) {
      return Promise.reject(new Error('Dieser Befehl ist für das Developer-Board nicht freigegeben.'));
    }
    return sendCommand(command);
  }
  const debugApi = Object.freeze({
    connect,
    disconnect,
    sendCommand: sendDebugCommand,
    subscribeRaw: () => ble.subscribeRaw(),
    calibrationState: () => panel.calibrationState(),
    startCalibration: points => panel.startCalibration(points),
    captureCalibration: () => panel.captureCalibration(),
    saveCalibration: () => panel.saveCalibration(),
    abortCalibration: () => panel.abortCalibration(),
    resetCalibration: () => panel.resetCalibration(),
    isConnected: () => ble.isConnected(),
  });
  let debugAllowed = false;
  window.addEventListener('rhea-account', ({detail}) => {
    debugAllowed = detail.admin === true;
    if (debugAllowed) {
      window.RheaBottleDebugApi = Object.fromEntries(Object.entries(debugApi).map(([name, fn]) =>
        [name, (...args) => { if (!debugAllowed) throw new Error('Administratorrechte erforderlich.'); return fn(...args); }]));
      window.dispatchEvent(new Event('rhea-bottle-debug-ready'));
    } else delete window.RheaBottleDebugApi;
  });
  function notifyDebugState() {
    window.dispatchEvent(new CustomEvent('rhea-bottle-debug-state', {
      detail: { connected: ble.isConnected(), busy, deviceName: connected ? 'RHEA' : null },
    }));
  }
  logNewerButton.addEventListener("click", showLatestLogPage);
  logOlderButton.addEventListener("click", showOlderLogPage);
  logExportButton.addEventListener("click", async () => {
    logExportButton.disabled = true;
    try {
      await logRestore;
      await logWrites;
      if (!logStorageAvailable) throw new Error("Der lokale Protokollspeicher ist nicht verfügbar; ein vollständiger Export ist nicht möglich.");
      download("rhea-ble-protokoll.txt", toTextLog(await logStore.loadAllRecent()), "text/plain;charset=utf-8");
    } catch (error) { showLogStorageError(error); }
    finally { logExportButton.disabled = false; }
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
  async function saveSensorLight(target) {
    if (!connected || !sensorLightSupported) throw new Error('Sensorlicht kann erst mit verbundener, aktualisierter Firmware gespeichert werden.');
    const color = $(`#led-${target}-color`).value.slice(1).toUpperCase();
    const brightness = $(`#led-${target}-brightness`).value;
    const command = target === 'tilt' ? 'TCLR' : 'HCLR';
    await sendCommand(`LED ${command} ${color} ${brightness}`);
    setStatus(`${target === 'tilt' ? 'Neigungs-' : 'Touch-'}Farbe an der Flasche gespeichert.`, 'success');
  }
  for (const target of ['tilt','touch']) {
    for (const field of ['color','brightness']) $(`#led-${target}-${field}`).addEventListener('change', () => {
      void saveSensorLight(target).catch(error => setStatus(describeError(error),'error'));
    });
    $(`#led-${target}-feedback`).addEventListener('change', () => {
      void sendCommand(`LED ${target.toUpperCase()} ${$(`#led-${target}-feedback`).checked ? 1 : 0}`)
        .catch(error => setStatus(describeError(error),'error'));
    });
  }
  $('#led-effect-target').addEventListener('change', event => {
    lightProfiles[profileTarget] = readProfile();
    profileTarget = event.currentTarget.value;
    showProfile();
  });
  $('#led-effect-apply').addEventListener('click', () => {
    void (async () => {
      if (!lightSupported) throw new Error('Bitte zuerst die aktuelle Firmware per USB auf die Flasche laden und neu verbinden.');
      if (!sensorLightSupported) throw new Error('Separate Sensorfarben benötigen die neue Firmware. Bitte per USB aktualisieren und neu verbinden.');
      lightProfiles[profileTarget] = readProfile();
      const base = lightCommand('BASE',lightProfiles.B), reminder = lightCommand('REMIND',lightProfiles.R);
      const mode = $('#led-mode').value, touch = $('#led-touch-feedback').checked;
      const tilt = $('#led-tilt-feedback').disabled ? null : $('#led-tilt-feedback').checked;
      await sendCommand(base); await sendCommand(reminder);
      await sendCommand(`LED TOUCH ${touch ? 1 : 0}`);
      if (tilt !== null) await sendCommand(`LED TILT ${tilt ? 1 : 0}`);
      for (const [target, command] of [['tilt','TCLR'],['touch','HCLR']]) {
        const color = $(`#led-${target}-color`).value.slice(1).toUpperCase();
        const brightness = $(`#led-${target}-brightness`).value;
        await sendCommand(`LED ${command} ${color} ${brightness}`);
      }
      await sendCommand(`LED MODE ${mode}`);
      setStatus(mode === 'OFF' ? 'Licht gespeichert, aber Lichtbetrieb ist Aus.' : mode === 'REMINDERS' ? 'Licht gespeichert. Die Farbe ist bei der nächsten Flaschenerinnerung sichtbar; Dauerlicht bleibt aus.' : 'Lichtmuster und Dauerlicht wurden von der Flasche gespeichert.', 'success');
    })().catch(error => { setStatus(describeError(error),'error'); addLog('App',describeError(error),'error'); });
  });
  updateEffectForm();
  $('#led-effect-target').value = profileTarget;
  showProfile();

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
