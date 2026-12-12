import { calibrationPoints } from './device-panel.js';
import { lightCommand, LIGHT_PATTERNS } from './ble/lights.js';
import { download, toCsv } from './diagnostics.js';

export const BOTTLE_SIMULATOR_STORAGE_KEY = 'rhea-bottle-simulator-v1';
export const SIMULATED_COMPONENTS = ['sensor', 'volume', 'calibration', 'motion', 'events', 'reminders', 'appReminders', 'led'];
const MAX_EVENTS = 120;
const MINIMUM_REMINDER_VOLUME_ML = 20;

export function createInitialBottleSimulation(now = Date.now()) {
  return {
    components: Object.fromEntries(SIMULATED_COMPONENTS.map(component => [component, true])),
    volumeMl: 500,
    calibrated: false,
    calibrationPoints: [0, 200, 400, 600, 800, 1000],
    calibrationSamples: [],
    electrodeDry: [],
    electrodeWet: [],
    calibrating: false,
    moving: false,
    settleUntil: 0,
    signalQuality: 'stable',
    sensorFault: false,
    noise: 4,
    touchChannels: [],
    i2cErrors: 0,
    recoveryAttempts: 0,
    sampleIntervalMs: 50,
    medianWindow: 5,
    averageWindow: 10,
    debounceMs: 400,
    touchThreshold: 12,
    releaseThreshold: 6,
    reminderMinutes: 60,
    quietStart: '22:00',
    quietEnd: '08:00',
    lastBottleReminderAt: now,
    ledMode: 'REMINDERS',
    touchFeedbackEnabled: false,
    ledPattern: 'SOLID',
    ledPrimary: '#356a74',
    ledSecondary: '#d6a64a',
    ledBrightness: 30,
    ledSpeed: 100,
    ledDirection: 1,
    ledProgress: 50,
    ledActiveUntil: 0,
    goalMl: 2000,
    confirmedTodayMl: 0,
    appReminderEnabled: false,
    appReminderMinutes: 60,
    lastAppReminderAt: now,
    simulatedAt: now,
    reminders: [],
    eventSequence: 0,
    events: [],
  };
}

function boundedInteger(value, fallback, min, max) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

export function normalizeBottleSimulation(saved, now = Date.now()) {
  const initial = createInitialBottleSimulation(now);
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return initial;
  const points = Array.isArray(saved.calibrationPoints) ? saved.calibrationPoints : initial.calibrationPoints;
  const samples = Array.isArray(saved.calibrationSamples) ? saved.calibrationSamples : [];
  const events = Array.isArray(saved.events) ? saved.events.filter(event =>
    event && typeof event.message === 'string' && typeof event.kind === 'string' &&
    typeof event.at === 'string' && Number.isFinite(Date.parse(event.at))
  ).slice(-MAX_EVENTS) : [];
  const time = value => Number.isFinite(value) && value >= 0 ? value : now;
  const components = Object.fromEntries(SIMULATED_COMPONENTS.map(component => [
    component,
    saved.components && typeof saved.components[component] === 'boolean' ? saved.components[component] : true,
  ]));
  return {
    ...initial,
    components,
    volumeMl: boundedInteger(saved.volumeMl, initial.volumeMl, 0, 1000),
    calibrated: saved.calibrated === true,
    calibrationPoints: points.length >= 2 && points.length <= 12 ? points : initial.calibrationPoints,
    calibrationSamples: samples.filter(Number.isInteger).slice(0, 12),
    electrodeDry: Array.isArray(saved.electrodeDry) ? saved.electrodeDry.filter(Number.isFinite).slice(0, 12) : [],
    electrodeWet: Array.isArray(saved.electrodeWet) ? saved.electrodeWet.filter(Number.isFinite).slice(0, 12) : [],
    calibrating: saved.calibrating === true,
    moving: saved.moving === true,
    settleUntil: time(saved.settleUntil),
    signalQuality: ['stable', 'unstable'].includes(saved.signalQuality) ? saved.signalQuality : 'stable',
    sensorFault: saved.sensorFault === true,
    noise: boundedInteger(saved.noise, initial.noise, 0, 50),
    touchChannels: Array.isArray(saved.touchChannels)
      ? [...new Set(saved.touchChannels.filter(channel => Number.isInteger(channel) && channel >= 0 && channel < 12))]
      : [],
    i2cErrors: boundedInteger(saved.i2cErrors, 0, 0, 100000),
    recoveryAttempts: boundedInteger(saved.recoveryAttempts, 0, 0, 100000),
    sampleIntervalMs: boundedInteger(saved.sampleIntervalMs, initial.sampleIntervalMs, 50, 1000),
    medianWindow: boundedInteger(saved.medianWindow, initial.medianWindow, 1, 9),
    averageWindow: boundedInteger(saved.averageWindow, initial.averageWindow, 1, 10),
    debounceMs: boundedInteger(saved.debounceMs, initial.debounceMs, 100, 1000),
    touchThreshold: boundedInteger(saved.touchThreshold, initial.touchThreshold, 1, 255),
    releaseThreshold: boundedInteger(saved.releaseThreshold, initial.releaseThreshold, 0, 255),
    reminderMinutes: boundedInteger(saved.reminderMinutes, initial.reminderMinutes, 0, 1440),
    quietStart: /^\d{2}:\d{2}$/.test(saved.quietStart) ? saved.quietStart : initial.quietStart,
    quietEnd: /^\d{2}:\d{2}$/.test(saved.quietEnd) ? saved.quietEnd : initial.quietEnd,
    lastBottleReminderAt: time(saved.lastBottleReminderAt),
    ledMode: ['OFF', 'REMINDERS', 'CONTINUOUS'].includes(saved.ledMode) ? saved.ledMode : initial.ledMode,
    touchFeedbackEnabled: saved.touchFeedbackEnabled === true,
    ledPattern: LIGHT_PATTERNS.includes(saved.ledPattern) ? saved.ledPattern : initial.ledPattern,
    ledPrimary: /^#[0-9a-f]{6}$/i.test(saved.ledPrimary) ? saved.ledPrimary : initial.ledPrimary,
    ledSecondary: /^#[0-9a-f]{6}$/i.test(saved.ledSecondary) ? saved.ledSecondary : initial.ledSecondary,
    ledBrightness: boundedInteger(saved.ledBrightness, initial.ledBrightness, 0, 255),
    ledSpeed: boundedInteger(saved.ledSpeed, initial.ledSpeed, 1, 255),
    ledDirection: boundedInteger(saved.ledDirection, initial.ledDirection, 0, 1),
    ledProgress: boundedInteger(saved.ledProgress, initial.ledProgress, 0, 100),
    ledActiveUntil: time(saved.ledActiveUntil),
    goalMl: boundedInteger(saved.goalMl, initial.goalMl, 250, 6000),
    confirmedTodayMl: boundedInteger(saved.confirmedTodayMl, 0, 0, 100000),
    appReminderEnabled: saved.appReminderEnabled === true,
    appReminderMinutes: [60, 90, 120].includes(saved.appReminderMinutes) ? saved.appReminderMinutes : 60,
    lastAppReminderAt: time(saved.lastAppReminderAt),
    simulatedAt: time(saved.simulatedAt),
    reminders: Array.isArray(saved.reminders) ? saved.reminders.filter(item =>
      item && ['bottle', 'app'].includes(item.kind) && typeof item.at === 'string' && Number.isFinite(Date.parse(item.at))
    ).slice(-MAX_EVENTS) : [],
    eventSequence: boundedInteger(saved.eventSequence, 0, 0, 1000000),
    events,
  };
}

export function createLiveBottleState() {
  return {
    connected: false,
    deviceId: null,
    protocol: null,
    channels: Array(12).fill(null),
    diagnostics: Array(12).fill(null),
    volume: null,
    quality: null,
    pose: null,
    acceleration: null,
    calibrationReady: false,
    calibrationDryReady: false,
    calibrationWetReady: false,
    calibrationActive: false,
    calibrationPointCount: 0,
    calibrationSamples: [],
    pendingCalibrationPoint: null,
    events: [],
    messages: [],
    reminderMinutes: null,
    goalMl: null,
    quiet: null,
    lightMode: null,
    rawStreaming: null,
    moving: false,
    settleUntil: 0,
    sensorFault: false,
  };
}

export function applyLiveBottleMessage(live, message, now = Date.now()) {
  if (!message || typeof message.type !== 'string') return;
  if (message.type === 'frame') {
    live.channels = Array(12).fill(null);
    live.diagnostics = Array(12).fill(null);
  } else if (message.type === 'device-id') {
    live.deviceId = message.id;
  } else if (message.type === 'raw' && Number.isInteger(message.channel) && message.channel >= 0 && message.channel < 12) {
    const diagnostic = live.diagnostics[message.channel];
    live.channels[message.channel] = {
      channel: message.channel,
      filtered: message.filtered,
      baseline: message.baseline,
      delta: diagnostic?.delta ?? message.delta,
      fluctuation: diagnostic?.fluctuation ?? null,
      touched: message.touched === true,
    };
  } else if (message.type === 'raw-diagnostic' && Number.isInteger(message.channel) && message.channel >= 0 && message.channel < 12) {
    live.diagnostics[message.channel] = { delta: message.delta, fluctuation: message.fluctuation };
    if (live.channels[message.channel]) {
      live.channels[message.channel].delta = message.delta;
      live.channels[message.channel].fluctuation = message.fluctuation;
    }
  } else if (message.type === 'volume') {
    live.volume = { volumeMl: message.volumeMl, stale: message.stale === true, uncertaintyMl: message.uncertaintyMl ?? null };
  } else if (message.type === 'quality') {
    live.quality = message.quality;
    live.sensorFault = message.quality === 'SENSOR_ERROR';
  } else if (message.type === 'acceleration') {
    live.acceleration = { x: message.x, y: message.y, z: message.z, unit: message.unit };
  } else if (message.type === 'bottle-event') {
    live.events = [...(live.events || []), { ...message, at: new Date(now).toISOString() }].slice(-MAX_EVENTS);
  } else if (message.type === 'light-mode') {
    live.lightMode = message.mode;
  } else if (message.text) {
    const pose = /^POSE ([0-5])$/.exec(message.text);
    const reminder = /^REMINDER (\d+)$/.exec(message.text);
    const goal = /^GOAL (\d+)$/.exec(message.text);
    const quiet = /^QUIET (\d+) (\d+)$/.exec(message.text);
    const calibrationCount = /^CAL POINTS (\d+)$/.exec(message.text);
    const rawMode = /^RAW (ON|OFF)(?: \d+)?$/.exec(message.text);
    if (message.text === 'PROTO 1.1') live.protocol = '1.1';
    else if (pose) {
      if (live.moving && Number(pose[1]) !== 5) live.settleUntil = now + 1500;
      live.pose = Number(pose[1]);
      live.moving = live.pose === 5;
      if (live.moving) live.settleUntil = 0;
    } else if (reminder) live.reminderMinutes = Number(reminder[1]);
    else if (goal) live.goalMl = Number(goal[1]);
    else if (quiet) live.quiet = { start: Number(quiet[1]), end: Number(quiet[2]) };
    else if (calibrationCount) live.calibrationPointCount = Number(calibrationCount[1]);
    else if (rawMode) live.rawStreaming = rawMode[1] === 'ON';
    else if (message.text === 'OK RAW ON') live.rawStreaming = true;
    else if (message.text === 'OK RAW OFF') live.rawStreaming = false;
    else if (message.text === 'CAL READY') live.calibrationReady = true;
    else if (message.text === 'CAL REQUIRED') live.calibrationReady = false;
    else if (message.text === 'CAL DRY READY') live.calibrationDryReady = true;
    else if (message.text === 'CAL DRY REQUIRED') live.calibrationDryReady = false;
    else if (message.text === 'CAL WET READY') live.calibrationWetReady = true;
    else if (message.text === 'CAL WET REQUIRED') live.calibrationWetReady = false;
    else if (message.text === 'CAL DRAFT' || message.text === 'CAL CAPTURING') live.calibrationActive = true;
    else if (message.text === 'OK CAL SAVE') {
      live.calibrationReady = true;
      live.calibrationActive = false;
    } else if (message.text === 'OK CAL ABORT' || message.text === 'OK CAL RESET') {
      live.calibrationActive = false;
      live.calibrationReady = false;
      live.calibrationPointCount = 0;
      live.calibrationSamples = [];
      live.pendingCalibrationPoint = null;
    } else if (message.type === 'firmware-error' && /^ERR CAL\b/.test(message.text)) {
      live.pendingCalibrationPoint = null;
    } else if (message.type === 'calibration-point') {
      live.calibrationSamples = [...live.calibrationSamples, message.volumeMl];
      live.calibrationPointCount = live.calibrationSamples.length;
      live.pendingCalibrationPoint = null;
    }
  }

  if (message.text || message.error) {
    live.messages = [...(live.messages || []), {
      at: new Date(now).toISOString(),
      type: message.type,
      text: message.text || message.error,
    }].slice(-MAX_EVENTS);
  }
}

export function getLiveBottleMeasurementStatus(live, {
  connected = live.connected,
  moving = live.moving,
  settleUntil = live.settleUntil,
  now = Date.now(),
} = {}) {
  if (!connected) return { available: false, reason: 'Echte Flasche nicht verbunden.' };
  if (live.calibrationActive) return { available: false, reason: 'Live-Kalibrierung läuft.' };
  if (moving) return { available: false, reason: 'Flasche wird bewegt.' };
  if (settleUntil > now) return { available: false, reason: 'Stabilisierung nach Bewegung läuft.' };
  if (live.quality !== 'ESTIMATED') {
    return { available: false, reason: `Live-Messqualität: ${live.quality || 'unbekannt'}.` };
  }
  if (!live.volume || live.volume.volumeMl === null || live.volume.stale) {
    return { available: false, reason: 'Kein aktueller Live-Füllstand verfügbar.' };
  }
  return { available: true, reason: 'Gültiger Live-Messwert von der Flasche.', volumeMl: live.volume.volumeMl };
}

function localMinuteOfDay(timestamp) {
  const date = new Date(timestamp);
  return date.getHours() * 60 + date.getMinutes();
}

function parseMinute(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

export function isQuietTime(minute, start, end) {
  const quietStart = parseMinute(start);
  const quietEnd = parseMinute(end);
  if (quietStart === quietEnd) return false;
  return quietStart < quietEnd
    ? minute >= quietStart && minute < quietEnd
    : minute >= quietStart || minute < quietEnd;
}

export function getSensorStatus(state, now = state.simulatedAt) {
  if (state.sensorFault) return { available: false, reason: 'Sensorfehler: I²C-Kommunikation gestört.' };
  if (state.signalQuality !== 'stable') return { available: false, reason: 'Messung instabil; keine Ereignisse werden gebucht.' };
  if (state.moving) return { available: false, reason: 'Flasche wird bewegt.' };
  if (state.settleUntil > now) return { available: false, reason: 'Stabilisierung nach dem Abstellen läuft.' };
  if (state.calibrating) return { available: false, reason: 'Kalibrierung läuft; Messung ist vorübergehend gesperrt.' };
  return { available: true, reason: 'Sensorwerte stabil.' };
}

export function getMeasurementStatus(state, now = state.simulatedAt) {
  const sensor = getSensorStatus(state, now);
  if (!sensor.available) return sensor;
  if (!state.calibrated) return { available: false, reason: 'Keine gespeicherte Trocken-/Nasskalibrierung.' };
  return { available: true, reason: 'Kalibrierte Schätzung verfügbar.', volumeMl: state.volumeMl };
}

export function getBottleReminderBlock(state, now = state.simulatedAt) {
  if (state.ledMode === 'OFF') return 'LED-Betrieb ist ausgeschaltet.';
  if (!state.reminderMinutes) return 'Flaschenerinnerungen sind ausgeschaltet.';
  const measurement = getMeasurementStatus(state, now);
  if (!measurement.available) return measurement.reason;
  if (state.volumeMl <= MINIMUM_REMINDER_VOLUME_ML) return 'Flasche leer oder unter Mindestfüllstand.';
  if (state.events.some(event => event.kind === 'removal' && event.resolution === 'pending')) {
    return 'Unbestätigte Wasserentnahme wartet auf Entscheidung.';
  }
  if (state.confirmedTodayMl >= state.goalMl) return 'Tagesziel bereits erreicht.';
  const minute = localMinuteOfDay(now);
  if (isQuietTime(minute, state.quietStart, state.quietEnd)) return 'Ruhezeit aktiv.';
  const elapsed = now - state.lastBottleReminderAt;
  if (elapsed < state.reminderMinutes * 60000) {
    const remaining = Math.ceil((state.reminderMinutes * 60000 - elapsed) / 60000);
    return `Intervall läuft noch (${remaining} Min.).`;
  }
  return null;
}

export function getAppReminderBlock(state, now = state.simulatedAt) {
  if (!state.appReminderEnabled) return 'Browser-Erinnerung ausgeschaltet.';
  if (state.confirmedTodayMl >= state.goalMl) return 'Tagesziel bereits erreicht.';
  const elapsed = now - state.lastAppReminderAt;
  if (elapsed < state.appReminderMinutes * 60000) {
    const remaining = Math.ceil((state.appReminderMinutes * 60000 - elapsed) / 60000);
    return `Intervall läuft noch (${remaining} Min.).`;
  }
  return null;
}

export function getElectrodeReadings(state, now = state.simulatedAt) {
  const phase = now / 1000;
  return Array.from({ length: 12 }, (_, channel) => {
    const baseline = 610 + channel * 7;
    const immersion = Math.round(state.volumeMl / 1000 * (28 + channel % 4 * 5));
    const touched = state.touchChannels.includes(channel);
    const signal = immersion + (touched ? 38 : 0);
    const randomLike = Math.round(state.noise * Math.abs(Math.sin(phase + channel)));
    const filtered = Math.max(0, baseline - signal + randomLike);
    const filterWindow = Math.sqrt(state.medianWindow * state.averageWindow);
    const fluctuation = state.signalQuality === 'unstable'
      ? Math.round((36 + channel % 8 * 4) / filterWindow)
      : Math.round(state.noise / filterWindow);
    return {
      channel,
      filtered,
      baseline,
      delta: baseline - filtered,
      fluctuation,
      touched,
    };
  });
}

function pushEvent(state, kind, message, at = state.simulatedAt) {
  state.eventSequence++;
  state.events = [...state.events, {
    id: state.eventSequence,
    at: new Date(at).toISOString(),
    kind,
    message,
  }].slice(-MAX_EVENTS);
}

export function advanceSimulation(state, minutes, {
  bottleReminders = true,
  appReminders = true,
  isBottleReminderBlocked = getBottleReminderBlock,
} = {}) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    throw new Error('Zeitvorsprung muss zwischen 1 und 1.440 Minuten liegen.');
  }
  const next = {
    ...state,
    simulatedAt: state.simulatedAt,
    events: [...state.events],
    reminders: [...(state.reminders || [])],
  };
  for (let minute = 1; minute <= minutes; minute++) {
    next.simulatedAt = state.simulatedAt + minute * 60000;
    if (new Date(next.simulatedAt).toDateString() !== new Date(next.simulatedAt - 60000).toDateString()) {
      next.confirmedTodayMl = 0;
      pushEvent(next, 'system', 'Simulierter Tageswechsel: Trinkfortschritt zurückgesetzt.');
    }

    if (bottleReminders && !isBottleReminderBlocked(next, next.simulatedAt)) {
      next.lastBottleReminderAt = next.simulatedAt;
      next.ledActiveUntil = next.simulatedAt + 5000;
      next.reminders.push({ kind: 'bottle', at: new Date(next.simulatedAt).toISOString() });
      pushEvent(next, 'reminder', 'Flaschen-Erinnerung ausgelöst: LED-Ring 5 Sekunden.', next.simulatedAt);
    }

    if (appReminders && !getAppReminderBlock(next, next.simulatedAt)) {
      next.lastAppReminderAt = next.simulatedAt;
      next.reminders.push({ kind: 'app', at: new Date(next.simulatedAt).toISOString() });
      pushEvent(next, 'app-reminder', 'Browser-Erinnerung ausgelöst (Simulation, keine echte Benachrichtigung).', next.simulatedAt);
    }
  }
  next.reminders = next.reminders.slice(-MAX_EVENTS);
  return next;
}

function appendHistory(state, kind, message) {
  pushEvent(state, kind, message);
}

export function createBottleSimulator(root) {
  if (!root) throw new Error('Das Developer-Debug-Board fehlt im Dokument.');
  let state = createInitialBottleSimulation();
  const live = createLiveBottleState();
  let debugApi = window.RheaBottleDebugApi || null;
  let debugBusy = false;
  let hardwareCalibrationPoints = [];
  let storageMessage = '';
  let storageWritable = true;
  try {
    const saved = localStorage.getItem(BOTTLE_SIMULATOR_STORAGE_KEY);
    if (saved) state = normalizeBottleSimulation(JSON.parse(saved));
  } catch (error) {
    console.error('Der lokale Flaschensimulationsstand konnte nicht geladen werden.', error);
    storageWritable = false;
    storageMessage = 'Der gespeicherte Simulationsstand ist nicht lesbar; bestehende Daten wurden nicht überschrieben.';
  }
  const $ = id => root.querySelector(`#${id}`);
  const status = (message, tone = '') => {
    $('sim-status').textContent = message;
    $('sim-status').dataset.tone = tone;
  };
  function syncBridge() {
    debugApi = window.RheaBottleDebugApi || debugApi;
    if (debugApi) live.connected = debugApi.isConnected();
    draw();
  }
  window.addEventListener('rhea-bottle-debug-ready', syncBridge);
  window.addEventListener('rhea-bottle-debug-message', event => {
    applyLiveBottleMessage(live, event.detail);
    draw();
  });
  window.addEventListener('rhea-bottle-debug-state', event => {
    const connected = event.detail?.connected === true;
    if (!connected && live.connected) {
      const messages = live.messages;
      Object.assign(live, createLiveBottleState(), { messages });
    } else {
      live.connected = connected;
    }
    debugBusy = event.detail?.busy === true;
    draw();
  });

  function sendToBottle(command) {
    if (!debugApi) throw new Error('Die gemeinsame BLE-Schnittstelle ist noch nicht bereit.');
    if (!debugApi.isConnected()) throw new Error('Zuerst die echte Flasche über BLE verbinden.');
    return debugApi.sendCommand(command);
  }

  function sendSequence(commands) {
    return commands.reduce((promise, command) => promise.then(() => sendToBottle(command)), Promise.resolve());
  }

  function liveMeasurementStatus() {
    const moving = state.components.motion ? state.moving : live.moving;
    const settleUntil = state.components.motion ? state.settleUntil : live.settleUntil;
    return getLiveBottleMeasurementStatus(live, { moving, settleUntil });
  }

  function selectedSimulationState() {
    return {
      ...state,
      calibrated: state.components.calibration ? state.calibrated : live.calibrationReady,
      calibrating: state.components.calibration ? state.calibrating : live.calibrationActive,
      moving: state.components.motion ? state.moving : live.moving,
      settleUntil: state.components.motion ? state.settleUntil : live.settleUntil,
      sensorFault: state.components.sensor ? state.sensorFault : live.sensorFault,
      signalQuality: state.components.sensor
        ? state.signalQuality
        : ['ESTIMATED', 'CAL_REQUIRED'].includes(live.quality) ? 'stable' : 'unstable',
    };
  }

  function selectedMeasurementStatus() {
    if (!state.components.volume) return liveMeasurementStatus();
    if (!state.components.sensor && !live.connected) {
      return { available: false, reason: 'Echte Sensorwerte nicht verbunden.' };
    }
    const now = state.components.motion ? state.simulatedAt : Date.now();
    return getMeasurementStatus(selectedSimulationState(), now);
  }

  function selectedBottleReminderBlock(modelState = state, now = modelState.simulatedAt) {
    const liveMeasurement = modelState.components.volume ? null : liveMeasurementStatus();
    if (liveMeasurement && !liveMeasurement.available) return liveMeasurement.reason;
    const simulatedState = {
      ...selectedSimulationState(),
      ...modelState,
      calibrated: modelState.components.volume && modelState.components.calibration
        ? modelState.calibrated
        : modelState.components.volume ? live.calibrationReady : true,
      calibrating: modelState.components.calibration ? modelState.calibrating : live.calibrationActive,
      moving: modelState.components.motion ? modelState.moving : live.moving,
      settleUntil: modelState.components.motion ? modelState.settleUntil : live.settleUntil,
      sensorFault: modelState.components.sensor ? modelState.sensorFault : live.sensorFault,
      signalQuality: modelState.components.sensor
        ? modelState.signalQuality
        : ['ESTIMATED', 'CAL_REQUIRED'].includes(live.quality) ? 'stable' : 'unstable',
      volumeMl: modelState.components.volume ? modelState.volumeMl : liveMeasurement.volumeMl,
      ledMode: modelState.components.led ? modelState.ledMode : live.lightMode || 'OFF',
    };
    return getBottleReminderBlock(simulatedState, now);
  }

  function selectedElectrodes() {
    if (state.components.sensor) return getElectrodeReadings(state);
    return live.channels.map((sample, channel) => sample || {
      channel, filtered: '—', baseline: '—', delta: '—', fluctuation: '—', touched: false,
    });
  }

  function persist() {
    if (!storageWritable) return;
    try {
      localStorage.setItem(BOTTLE_SIMULATOR_STORAGE_KEY, JSON.stringify(state));
      storageMessage = '';
    } catch (error) {
      console.error('Der Flaschensimulationsstand konnte nicht gespeichert werden.', error);
      storageMessage = 'Speichern nicht möglich. Der Simulationsstand bleibt nur bis zum Schließen dieser Seite verfügbar.';
    }
  }

  function draw() {
    const measurement = selectedMeasurementStatus();
    const sensor = state.components.sensor
      ? getSensorStatus(state)
      : {
          available: live.connected && !live.sensorFault,
          reason: live.sensorFault ? 'Live-Sensor meldet einen Fehler.' : live.connected
            ? `Live-Sensor: ${live.quality || 'warte auf Messqualität'} · Lage ${live.pose === null ? 'unbekannt' : ['unbekannt', 'aufrecht', 'geneigt', 'horizontal', 'umgedreht', 'in Bewegung'][live.pose]}.`
            : 'Echte Flasche nicht verbunden.',
        };
    const calibrationSensor = getSensorStatus({ ...state, calibrating: false });
    const bottleBlock = state.components.reminders ? selectedBottleReminderBlock() : null;
    const appBlock = getAppReminderBlock(state);
    const bottleJustTriggered = state.reminders.some(item =>
      item.kind === 'bottle' && Date.parse(item.at) === state.simulatedAt
    );
    const sensorReadyForCapture = state.components.sensor
      ? calibrationSensor.available
      : live.connected && live.channels.every(Boolean) && !live.sensorFault &&
        live.quality !== 'UNSTABLE' && live.quality !== 'SENSOR_ERROR';
    const calibrationIsSimulated = state.components.calibration;
    const calibrationSamples = calibrationIsSimulated ? state.calibrationSamples : live.calibrationSamples;
    const calibrationActive = calibrationIsSimulated ? state.calibrating : live.calibrationActive;
    const calibrationReady = calibrationIsSimulated ? state.calibrated : live.calibrationReady;
    const currentPoint = (calibrationIsSimulated ? state.calibrationPoints : hardwareCalibrationPoints)[calibrationSamples.length];
    $('sim-connection').textContent = live.connected ? 'Echte Flasche verbunden · Live-BLE aktiv' : 'BLE getrennt · lokale Simulation bereit';
    $('sim-device-id').textContent = live.deviceId || 'Warte auf ID';
    $('sim-protocol').textContent = live.protocol || 'unbekannt';
    $('sim-live-activity').textContent = live.messages.length
      ? `Letzte Nachricht: ${new Date(live.messages[live.messages.length - 1].at).toLocaleTimeString('de-DE')} · ${live.messages.length} empfangen`
      : 'Noch keine Live-Gerätenachrichten empfangen.';
    $('sim-measurement').textContent = measurement.available ? `ca. ${measurement.volumeMl} ml · gültig` : `Kein gültiger Messwert · ${measurement.reason}`;
    $('sim-sensor-state').textContent = sensor.reason;
    $('sim-fill-level').textContent = state.components.volume
      ? `${state.volumeMl.toLocaleString('de-DE')} / 1.000 ml · Simulation`
      : measurement.available ? `${measurement.volumeMl.toLocaleString('de-DE')} / 1.000 ml · Live`
        : 'Live-Füllstand unbekannt';
    $('sim-progress').textContent = `${state.confirmedTodayMl.toLocaleString('de-DE')} / ${state.goalMl.toLocaleString('de-DE')} ml heute bestätigt`;
    $('sim-calibration-state').textContent = calibrationReady
      ? `Kalibriert · ${calibrationIsSimulated ? state.calibrationPoints.length : live.calibrationPointCount || calibrationSamples.length} Punkte${calibrationIsSimulated ? ' · Simulation' : ' · Live'}`
      : calibrationActive
        ? `Kalibrierung · ${calibrationSamples.length}/${(calibrationIsSimulated ? state.calibrationPoints : hardwareCalibrationPoints).length} Messpunkte erfasst`
        : 'Nicht kalibriert';
    $('sim-electrode-calibration').textContent = calibrationIsSimulated
      ? `Elektrodenreferenzen: trocken ${state.electrodeDry.length}/12 · nass ${state.electrodeWet.length}/12 · Simulation`
      : `Live-Referenzen: trocken ${live.calibrationDryReady ? 'bereit' : 'fehlen'} · nass ${live.calibrationWetReady ? 'bereit' : 'fehlen'}`;
    $('sim-calibration-step').textContent = calibrationActive
      ? currentPoint === undefined ? 'Alle Messpunkte erfasst; Kalibrierung speichern.' : `Nächster Messpunkt: ${currentPoint} ml.`
      : calibrationIsSimulated ? 'Simulationskalibrierung bleibt lokal.' : 'Live-Modus: die Flasche muss physisch auf den bekannten Füllstand gebracht werden.';
    $('sim-calibration-capture').disabled = !calibrationActive || currentPoint === undefined ||
      (calibrationIsSimulated ? !sensorReadyForCapture : !live.connected || debugBusy || live.pendingCalibrationPoint !== null);
    $('sim-calibration-set-point').disabled = !calibrationActive || currentPoint === undefined || !calibrationIsSimulated;
    $('sim-calibration-save').disabled = !calibrationActive ||
      calibrationSamples.length !== (calibrationIsSimulated ? state.calibrationPoints.length : hardwareCalibrationPoints.length) || debugBusy;
    $('sim-calibration-cancel').disabled = !calibrationActive || debugBusy;
    $('sim-drink').disabled = !state.components.events || !state.components.volume ||
      !selectedMeasurementStatus().available || state.events.some(event => event.kind === 'removal' && event.resolution === 'pending');
    $('sim-refill').disabled = !state.components.events || !state.components.volume || !selectedMeasurementStatus().available;
    const pending = state.components.events
      ? [...state.events].reverse().find(event => event.kind === 'removal' && event.resolution === 'pending')
      : null;
    $('sim-confirm-drink').disabled = !pending;
    $('sim-discard-drink').disabled = !pending;
    $('sim-pending-event').textContent = pending
      ? `${pending.amountMl} ml Entnahme wartet auf Bestätigung.`
      : 'Keine offene Entnahme.';
    $('sim-i2c-state').textContent = state.components.sensor
      ? `${state.i2cErrors} simulierte I²C-Fehlversuche · ${state.recoveryAttempts} simulierte Recovery-Versuche`
      : `${live.messages.filter(item => /(?:I2C|MPR).*(?:ERR|ERROR|FAIL)|(?:ERR|ERROR|FAIL).*(?:I2C|MPR)/i.test(item.text)).length} gemeldete Live-I²C/MPR-Fehler · Recovery-Status siehe Live-Protokoll`;
    $('sim-bottle-reminder-state').textContent = !state.components.reminders
      ? `Live-Modus · Firmwareintervall ${live.reminderMinutes === null ? 'unbekannt' : `${live.reminderMinutes} Min.`} · LED ${live.lightMode || 'unbekannt'}`
      : bottleJustTriggered
      ? 'Ausgelöst: Das Flaschenlicht läuft für 5 Sekunden; das Intervall beginnt neu.'
      : bottleBlock
        ? `Gesperrt: ${bottleBlock}`
      : 'Bereit: Das Flaschenlicht würde jetzt für 5 Sekunden aktiviert.';
    $('sim-app-reminder-state').textContent = !state.components.appReminders
      ? 'Browser-Erinnerungssimulation pausiert.'
      : appBlock
      ? `Wartet: ${appBlock}`
      : 'Bereit: Die Browser-Erinnerung würde jetzt ausgelöst.';
    $('sim-reminder-count').textContent = `${state.reminders.filter(item => item.kind === 'bottle').length} Flaschen- · ${state.reminders.filter(item => item.kind === 'app').length} Browser-Erinnerungen simuliert`;
    $('sim-quiet-note').textContent = state.quietStart === state.quietEnd
      ? 'Ruhezeit deaktiviert (Start und Ende identisch).'
      : 'Die Flaschen-Firmware unterdrückt Licht während der Ruhezeit.';
    $('sim-led-state').textContent = !state.components.led
      ? `Live-Gerät: LED-Modus ${live.lightMode || 'noch nicht gemeldet'}; Vorschau bleibt lokal.`
      : state.ledMode === 'OFF'
      ? 'LED ausgeschaltet.'
      : state.ledActiveUntil > state.simulatedAt && state.ledMode !== 'OFF'
        ? 'Erinnerungslicht aktiv (5-Sekunden-Effekt).'
        : state.ledMode === 'CONTINUOUS' ? 'Dauerlicht aktiv; Erinnerung hat Vorrang.' : 'Nur Trinkerinnerungen; sonst aus.';
    $('sim-clock').textContent = new Date(state.simulatedAt).toLocaleString('de-DE');
    $('sim-storage-status').textContent = storageMessage || 'Nur in diesem Browser gespeichert; keine Firebase- oder Kontodaten.';
    $('sim-live-message-count').textContent = String(live.messages.length);
    $('sim-connect').disabled = !debugApi || live.connected || debugBusy;
    $('sim-disconnect').disabled = !debugApi || !live.connected || debugBusy;
    $('sim-diagnostics-snapshot').disabled = !live.connected || debugBusy;
    $('sim-diagnostics-start').disabled = !live.connected || debugBusy || live.rawStreaming === true;
    $('sim-diagnostics-stop').disabled = !live.connected || debugBusy || live.rawStreaming === false;
    for (const component of SIMULATED_COMPONENTS) {
      $(`sim-mode-${component}`).checked = state.components[component];
    }
    for (const id of ['sim-signal-quality', 'sim-noise', 'sim-recovery-mode']) {
      $(id).disabled = !state.components.sensor;
    }
    for (const action of ['motion-start', 'motion-set-down', 'settle']) {
      root.querySelector(`[data-sim-action="${action}"]`).disabled = !state.components.motion;
    }
    for (const action of ['i2c-fault', 'sensor-recover']) {
      root.querySelector(`[data-sim-action="${action}"]`).disabled = !state.components.sensor;
    }
    $('sim-advance-minutes').disabled = !state.components.reminders && !state.components.appReminders;
    $('sim-app-reminder-enabled').disabled = !state.components.appReminders;
    $('sim-app-reminder-minutes').disabled = !state.components.appReminders;

    const points = (calibrationIsSimulated || !hardwareCalibrationPoints.length
      ? state.calibrationPoints
      : hardwareCalibrationPoints).join(',');
    if (document.activeElement !== $('sim-calibration-points')) $('sim-calibration-points').value = points;
    $('sim-volume').value = String(state.volumeMl);
    $('sim-volume-number').value = String(state.volumeMl);
    $('sim-amount').value = $('sim-amount').value || '250';
    $('sim-goal').value = String(state.goalMl);
    $('sim-reminder-minutes').value = String(state.reminderMinutes);
    $('sim-quiet-start').value = state.quietStart;
    $('sim-quiet-end').value = state.quietEnd;
    $('sim-app-reminder-enabled').checked = state.appReminderEnabled;
    $('sim-app-reminder-minutes').value = String(state.appReminderMinutes);
    $('sim-signal-quality').value = state.signalQuality;
    $('sim-noise').value = String(state.noise);
    $('sim-sample-interval').value = String(state.sampleIntervalMs);
    $('sim-median-window').value = String(state.medianWindow);
    $('sim-average-window').value = String(state.averageWindow);
    $('sim-debounce').value = String(state.debounceMs);
    $('sim-touch-threshold').value = String(state.touchThreshold);
    $('sim-release-threshold').value = String(state.releaseThreshold);
    $('sim-led-mode').value = state.ledMode;
    $('sim-led-pattern').value = state.ledPattern;
    $('sim-led-primary').value = state.ledPrimary;
    $('sim-led-secondary').value = state.ledSecondary;
    $('sim-led-brightness').value = String(state.ledBrightness);
    $('sim-led-speed').value = String(state.ledSpeed);
    $('sim-led-direction').value = String(state.ledDirection);
    $('sim-led-progress').value = String(state.ledProgress);
    $('sim-touch-feedback').checked = state.touchFeedbackEnabled;
    $('sim-led-brightness-output').textContent = String(state.ledBrightness);
    $('sim-led-speed-output').textContent = String(state.ledSpeed);

    $('sim-sensor-caption').textContent = state.components.sensor
      ? 'Simulierte Messwerte aller zwölf Elektroden'
      : 'Live-Messwerte der echten Flasche; noch nicht empfangene Kanäle bleiben leer';
    $('sim-sensor-rows').replaceChildren(...selectedElectrodes().map(sample => {
      const row = document.createElement('tr');
      for (const value of [sample.channel, sample.filtered, sample.baseline, sample.delta, sample.fluctuation, sample.touched ? 'Ja' : 'Nein']) {
        const cell = document.createElement('td');
        cell.textContent = String(value);
        row.append(cell);
      }
      return row;
    }));
    $('sim-touch-channels').replaceChildren(...Array.from({ length: 12 }, (_, channel) => {
      const button = document.createElement('button');
      button.type = 'button';
      const touched = state.components.sensor ? state.touchChannels.includes(channel) : live.channels[channel]?.touched === true;
      button.className = `sim-channel${touched ? ' touched' : ''}`;
      button.textContent = `E${channel} · ${touched ? 'Touch' : 'frei'}`;
      button.setAttribute('aria-pressed', String(touched));
      button.dataset.channel = String(channel);
      button.disabled = !state.components.sensor;
      return button;
    }));
    $('sim-led-ring').replaceChildren(...Array.from({ length: 12 }, (_, index) => {
      const dot = document.createElement('span');
      const angle = index * Math.PI / 6 - Math.PI / 2;
      const ledIndex = state.ledDirection === 1 ? index : 11 - index;
      const ledVisible = state.ledMode === 'CONTINUOUS' ||
        state.ledMode === 'REMINDERS' && state.ledActiveUntil > state.simulatedAt;
      const gradient = (colorA, colorB, amount) => {
        const parse = color => [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
        const first = parse(colorA), second = parse(colorB);
        return `rgb(${first.map((value, part) => Math.round(value + (second[part] - value) * amount)).join(',')})`;
      };
      dot.className = 'sim-led-dot';
      dot.style.left = `${50 + Math.cos(angle) * 42}%`;
      dot.style.top = `${50 + Math.sin(angle) * 42}%`;
      dot.style.backgroundColor = state.ledPattern === 'RAINBOW' || state.ledPattern === 'AURORA'
        ? `hsl(${ledIndex * 30}, 65%, 55%)`
        : state.ledPattern === 'STATIC_GRADIENT' || state.ledPattern === 'COLOR_WAVE'
          ? gradient(state.ledPrimary, state.ledSecondary, ledIndex / 11)
          : state.ledPattern === 'PROGRESS' && ledIndex >= Math.round(state.ledProgress / 100 * 12)
            ? state.ledSecondary : state.ledPrimary;
      dot.style.opacity = String(ledVisible ? Math.max(0.2, state.ledBrightness / 255) : 0.18);
      if (ledVisible && state.ledPattern === 'BREATHING') {
        dot.style.animation = `sim-breathe ${Math.max(0.5, (256 - state.ledSpeed) / 30)}s ease-in-out infinite`;
        dot.style.animationDelay = `${ledIndex * 0.04}s`;
      } else if (ledVisible && (state.ledPattern === 'COMET' || state.ledPattern === 'COLOR_WAVE' || state.ledPattern === 'AURORA')) {
        dot.style.animation = `sim-comet ${Math.max(0.5, (256 - state.ledSpeed) / 30)}s linear infinite`;
        dot.style.animationDirection = state.ledDirection === 1 ? 'normal' : 'reverse';
        dot.style.animationDelay = `${ledIndex * 0.06}s`;
      }
      if (state.touchFeedbackEnabled && state.ledMode !== 'OFF' && state.touchChannels.includes(index)) dot.classList.add('touch-active');
      return dot;
    }));
    $('sim-history').replaceChildren(...state.events.slice(-20).reverse().map(event => {
      const item = document.createElement('li');
      const time = document.createElement('time');
      const text = document.createElement('span');
      time.dateTime = event.at;
      time.textContent = new Date(event.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      text.textContent = `${event.kind.toUpperCase()} · ${event.message}`;
      item.append(time, text);
      return item;
    }));
    $('sim-live-log').replaceChildren(...live.messages.slice(-20).reverse().map(message => {
      const item = document.createElement('li');
      const time = document.createElement('time');
      const text = document.createElement('span');
      time.dateTime = message.at;
      time.textContent = new Date(message.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      text.textContent = `${message.type.toUpperCase()} · ${message.text}`;
      item.append(time, text);
      return item;
    }));
  }

  function update(action) {
    try {
      const result = action();
      persist();
      draw();
      if (result && typeof result.then === 'function') {
        status('Befehl wird über die gemeinsame BLE-Verbindung gesendet …', 'pending');
        result.then(() => {
          persist();
          draw();
        }).catch(error => status(error.message, 'error'));
      }
    } catch (error) {
      status(error.message, 'error');
    }
  }

  function requireSimulated(component, label) {
    if (!state.components[component]) throw new Error(`${label} ist auf Live-Gerät gestellt; diese Aktion ist nur lokal simulierbar.`);
  }

  function sensorCanCapture() {
    if (!state.components.sensor) {
      if (!live.connected || !live.channels.every(Boolean)) throw new Error('Es werden Live-Sensordaten aller zwölf Elektroden benötigt.');
      if (live.sensorFault || live.quality === 'UNSTABLE' || live.quality === 'SENSOR_ERROR') {
        throw new Error(`Live-Sensor ist nicht stabil: ${live.quality || 'Fehler'}.`);
      }
      return;
    }
    const sensor = getSensorStatus({ ...state, calibrating: false });
    if (!sensor.available) throw new Error(sensor.reason);
  }

  function captureReadings() {
    return selectedElectrodes().map(sample => sample.filtered);
  }

  function setVolume(value) {
    const volume = Number(value);
    if (!Number.isInteger(volume) || volume < 0 || volume > 1000) throw new Error('Füllstand muss zwischen 0 und 1.000 ml liegen.');
    state.volumeMl = volume;
  }

  root.addEventListener('click', event => {
    const channelButton = event.target.closest('[data-channel]');
    if (channelButton && root.contains(channelButton)) {
      const channel = Number(channelButton.dataset.channel);
      update(() => {
        requireSimulated('sensor', 'Sensorwerte');
        state.touchChannels = state.touchChannels.includes(channel)
          ? state.touchChannels.filter(item => item !== channel)
          : [...state.touchChannels, channel];
        appendHistory(state, 'diagnose', `Touch-Elektrode ${channel} ${state.touchChannels.includes(channel) ? 'aktiviert' : 'freigegeben'} (nur Diagnose).`);
      });
      return;
    }
    const button = event.target.closest('[data-sim-action]');
    if (!button || !root.contains(button)) return;
    update(() => {
      switch (button.dataset.simAction) {
        case 'connect':
          if (!debugApi) throw new Error('Die gemeinsame BLE-Schnittstelle ist noch nicht bereit.');
          return debugApi.connect().then(() => status('Echte Flasche verbunden; Live-Nachrichten werden geteilt.', 'success'));
        case 'disconnect':
          if (!debugApi) throw new Error('Die gemeinsame BLE-Schnittstelle ist noch nicht bereit.');
          return debugApi.disconnect().then(() => status('Echte Flasche getrennt; lokale Simulation bleibt verfügbar.'));
        case 'diagnostics-snapshot':
          if (!debugApi) throw new Error('Die gemeinsame BLE-Schnittstelle ist noch nicht bereit.');
          return debugApi.subscribeRaw().then(() => sendToBottle('DIAG')).then(() => {
            status('Diagnose-Snapshot angefordert; Live-Werte folgen über BLE.', 'success');
          });
        case 'diagnostics-start':
          if (!debugApi) throw new Error('Die gemeinsame BLE-Schnittstelle ist noch nicht bereit.');
          return debugApi.subscribeRaw().then(() => sendToBottle('RAW ON')).then(() => {
            live.rawStreaming = true;
            status('Live-Rohdatenstream läuft. Er wird mit dem Messreihenmodus geteilt.', 'success');
            draw();
          });
        case 'diagnostics-stop':
          return sendToBottle('RAW OFF').then(() => {
            live.rawStreaming = false;
            status('Live-Rohdatenstream gestoppt.', 'success');
            draw();
          });
        case 'calibration-start': {
          const points = calibrationPoints($('sim-calibration-points').value);
          if (state.components.calibration) {
            sensorCanCapture();
            state.calibrationPoints = points;
            state.calibrationSamples = [];
            state.calibrating = true;
            appendHistory(state, 'kalibrierung', `Simulationskalibrierung gestartet (${points.length} Punkte).`);
            status('Simulationskalibrierung gestartet.', 'success');
            break;
          }
          if (!debugApi) throw new Error('Die gemeinsame BLE-Schnittstelle ist noch nicht bereit.');
          return debugApi.startCalibration(points).then(() => {
            hardwareCalibrationPoints = points;
            live.calibrationSamples = [];
            live.calibrationPointCount = 0;
            live.calibrationActive = true;
            appendHistory(state, 'kalibrierung', `Live-Kalibrierung gestartet (${points.length} Punkte).`);
            status('Live-Kalibrierung gestartet. Füllstand physisch einstellen und Messpunkte erfassen.', 'success');
            draw();
          });
        }
        case 'calibration-set-point': {
          requireSimulated('calibration', 'Kalibrierung');
          const point = state.calibrationPoints[state.calibrationSamples.length];
          if (!state.calibrating || point === undefined) throw new Error('Kein offener Kalibrierungspunkt.');
          setVolume(point);
          appendHistory(state, 'kalibrierung', `Testfüllstand auf den bekannten Punkt ${point} ml gesetzt.`);
          break;
        }
        case 'calibration-capture': {
          if (state.components.calibration) {
            sensorCanCapture();
            const point = state.calibrationPoints[state.calibrationSamples.length];
            if (!state.calibrating || point === undefined) throw new Error('Kein offener Kalibrierungspunkt.');
            if (state.volumeMl !== point) throw new Error(`Für diesen Messpunkt zuerst den Testfüllstand auf ${point} ml setzen.`);
            state.calibrationSamples.push(state.volumeMl);
            if (point === 0) state.electrodeDry = captureReadings();
            if (point === 1000) state.electrodeWet = captureReadings();
            appendHistory(state, 'kalibrierung', `Simulationsmesspunkt ${state.volumeMl} ml erfasst.`);
            break;
          }
          const point = hardwareCalibrationPoints[live.calibrationSamples.length];
          if (!live.calibrationActive || point === undefined || live.pendingCalibrationPoint !== null) {
            throw new Error('Kein offener Live-Kalibrierungspunkt oder eine Erfassung läuft bereits.');
          }
          return debugApi.captureCalibration().then(() => {
            live.pendingCalibrationPoint = point;
            appendHistory(state, 'kalibrierung', `Live-Erfassung für ${point} ml läuft; auf Firmware-Messpunkt warten.`);
            draw();
          });
        }
        case 'calibration-save':
          if (state.components.calibration) {
            if (!state.calibrating || state.calibrationSamples.length !== state.calibrationPoints.length) throw new Error('Zuerst alle Kalibrierungspunkte erfassen.');
            state.calibrated = true;
            state.calibrating = false;
            state.lastBottleReminderAt = state.simulatedAt;
            appendHistory(state, 'kalibrierung', 'Testkalibrierung geprüft und lokal gespeichert.');
            status('Testkalibrierung gespeichert; echte Gerätewerte bleiben unverändert.', 'success');
            break;
          }
          if (!live.calibrationActive || live.pendingCalibrationPoint !== null ||
              live.calibrationSamples.length !== hardwareCalibrationPoints.length) {
            throw new Error('Zuerst alle Live-Kalibrierungspunkte erfassen und den letzten Messwert abwarten.');
          }
          return debugApi.saveCalibration().then(() => {
            live.calibrationReady = true;
            live.calibrationActive = false;
            appendHistory(state, 'kalibrierung', 'Live-Kalibrierung von der Flasche gespeichert.');
            status('Live-Kalibrierung gespeichert.', 'success');
            draw();
          });
        case 'calibration-cancel':
          if (state.components.calibration) {
            state.calibrating = false;
            state.calibrationSamples = [];
            appendHistory(state, 'kalibrierung', 'Simulationskalibrierung abgebrochen.');
            break;
          }
          return debugApi.abortCalibration().then(() => {
            live.calibrationActive = false;
            live.calibrationSamples = [];
            live.pendingCalibrationPoint = null;
            appendHistory(state, 'kalibrierung', 'Live-Kalibrierung abgebrochen.');
            draw();
          });
        case 'calibration-clear':
          if (state.components.calibration) {
            state.calibrated = false;
            state.calibrating = false;
            state.calibrationSamples = [];
            state.electrodeDry = [];
            state.electrodeWet = [];
            appendHistory(state, 'kalibrierung', 'Simulierte Kalibrierung gelöscht.');
            break;
          }
          if (!window.confirm('Die gespeicherte Kalibrierung und Trocken-/Nassreferenzen der echten Flasche werden dauerhaft gelöscht. Fortfahren?')) break;
          if (!debugApi) throw new Error('Die gemeinsame BLE-Schnittstelle ist noch nicht bereit.');
          return debugApi.resetCalibration().then(() => {
            live.calibrationReady = false;
            live.calibrationDryReady = false;
            live.calibrationWetReady = false;
            appendHistory(state, 'kalibrierung', 'Gespeicherte Live-Kalibrierung zurückgesetzt.');
            draw();
          });
        case 'electrode-dry':
        case 'electrode-wet': {
          const isDry = button.dataset.simAction === 'electrode-dry';
          if (!state.components.calibration) {
            return sendToBottle(isDry ? 'CAL DRY' : 'CAL WET').then(() => {
              appendHistory(state, 'kalibrierung', `Live-${isDry ? 'Trocken-' : 'Nass-'}referenz wird von der Flasche erfasst.`);
              status('Referenzerfassung gestartet; auf Firmware-Rückmeldung warten.', 'pending');
              draw();
            });
          }
          sensorCanCapture();
          if (state.volumeMl !== (isDry ? 0 : 1000)) {
            throw new Error(`Für ${isDry ? 'Trocken-' : 'Nass-'}referenzen den Testfüllstand auf ${isDry ? 0 : 1000} ml setzen.`);
          }
          const readings = captureReadings();
          if (isDry) state.electrodeDry = readings;
          else state.electrodeWet = readings;
          appendHistory(state, 'kalibrierung', `Simulierte ${isDry ? 'Trocken-' : 'Nass-'}referenz für zwölf Elektroden erfasst.`);
          break;
        }
        case 'electrode-clear':
          requireSimulated('calibration', 'Kalibrierung');
          state.electrodeDry = [];
          state.electrodeWet = [];
          appendHistory(state, 'kalibrierung', 'Individuelle Elektrodenreferenzen gelöscht.');
          break;
        case 'drink': {
          requireSimulated('events', 'Trink-/Nachfüllereignisse');
          requireSimulated('volume', 'Füllstand');
          const measurement = selectedMeasurementStatus();
          if (!measurement.available) throw new Error(measurement.reason);
          if (state.events.some(item => item.kind === 'removal' && item.resolution === 'pending')) throw new Error('Zuerst die offene Entnahme bestätigen oder verwerfen.');
          const amount = Number($('sim-amount').value);
          if (!Number.isInteger(amount) || amount < 1 || amount > 1000 || amount > state.volumeMl) throw new Error('Trinkmenge muss zwischen 1 ml und dem aktuellen Füllstand liegen.');
          state.volumeMl -= amount;
          state.eventSequence++;
          state.events = [...state.events, {
            id: state.eventSequence,
            at: new Date(state.simulatedAt).toISOString(),
            kind: 'removal',
            amountMl: amount,
            resolution: 'pending',
            message: `${amount} ml entnommen; wartet auf Bestätigung.`,
          }].slice(-MAX_EVENTS);
          appendHistory(state, 'ereignis', `Wasserentnahme ${amount} ml erkannt; keine automatische Trinkbuchung.`);
          status('Wasserentnahme erkannt; erst Bestätigung zählt als Trinken.', 'pending');
          break;
        }
        case 'confirm-drink': {
          requireSimulated('events', 'Trink-/Nachfüllereignisse');
          const pending = [...state.events].reverse().find(item => item.kind === 'removal' && item.resolution === 'pending');
          if (!pending) throw new Error('Keine offene Wasserentnahme vorhanden.');
          pending.resolution = 'drink';
          state.confirmedTodayMl += pending.amountMl;
          state.lastBottleReminderAt = state.simulatedAt;
          pending.message = `${pending.amountMl} ml als getrunken bestätigt.`;
          appendHistory(state, 'trinken', pending.message);
          break;
        }
        case 'discard-drink': {
          requireSimulated('events', 'Trink-/Nachfüllereignisse');
          const pending = [...state.events].reverse().find(item => item.kind === 'removal' && item.resolution === 'pending');
          if (!pending) throw new Error('Keine offene Wasserentnahme vorhanden.');
          pending.resolution = 'discarded';
          pending.message = `${pending.amountMl} ml ausgeschüttet / verworfen; kein Trinkfortschritt.`;
          appendHistory(state, 'ereignis', pending.message);
          break;
        }
        case 'refill': {
          requireSimulated('events', 'Trink-/Nachfüllereignisse');
          requireSimulated('volume', 'Füllstand');
          const measurement = selectedMeasurementStatus();
          if (!measurement.available) throw new Error(measurement.reason);
          const amount = Number($('sim-amount').value);
          if (!Number.isInteger(amount) || amount < 1 || state.volumeMl + amount > 1000) throw new Error('Nachfüllmenge muss passen; die Flasche fasst höchstens 1.000 ml.');
          state.volumeMl += amount;
          appendHistory(state, 'nachfüllung', `${amount} ml nachgefüllt (${state.volumeMl} ml gesamt); kein Trinkfortschritt.`);
          break;
        }
        case 'motion-start':
          requireSimulated('motion', 'Bewegung');
          state.moving = true;
          state.settleUntil = 0;
          appendHistory(state, 'bewegung', 'Bewegung erkannt; Messung und Flaschenerinnerung gesperrt.');
          break;
        case 'motion-set-down':
          requireSimulated('motion', 'Bewegung');
          state.moving = false;
          state.settleUntil = state.simulatedAt + 1500;
          appendHistory(state, 'bewegung', 'Flasche abgestellt; 1.500 ms Stabilisierung gestartet.');
          break;
        case 'settle':
          requireSimulated('motion', 'Bewegung');
          state.simulatedAt += 2000;
          state.settleUntil = Math.min(state.settleUntil, state.simulatedAt);
          appendHistory(state, 'bewegung', 'Stabilisierungszeit von 2 Sekunden simuliert.');
          break;
        case 'i2c-fault': {
          requireSimulated('sensor', 'Sensor');
          const mode = $('sim-recovery-mode').value;
          state.i2cErrors += 3;
          state.recoveryAttempts++;
          state.sensorFault = mode !== 'success';
          appendHistory(state, 'i2c', `Drei I²C-Fehlversuche; automatische Recovery ${mode === 'success' ? 'erfolgreich' : 'fehlgeschlagen'}.`);
          status(mode === 'success' ? 'I²C-Recovery erfolgreich.' : 'I²C-Recovery fehlgeschlagen; Messung gesperrt.', mode === 'success' ? 'success' : 'error');
          break;
        }
        case 'sensor-recover':
          requireSimulated('sensor', 'Sensor');
          state.recoveryAttempts++;
          state.sensorFault = false;
          appendHistory(state, 'i2c', 'Manueller Recovery-Versuch erfolgreich; Sensor neu initialisiert.');
          break;
        case 'apply-filters': {
          const sample = Number($('sim-sample-interval').value);
          const median = Number($('sim-median-window').value);
          const average = Number($('sim-average-window').value);
          const debounce = Number($('sim-debounce').value);
          const touch = Number($('sim-touch-threshold').value);
          const release = Number($('sim-release-threshold').value);
          if (!Number.isInteger(sample) || sample < 50 || sample > 1000 ||
              !Number.isInteger(median) || median < 1 || median > 9 || median % 2 === 0 ||
              !Number.isInteger(average) || average < 1 || average > 10 ||
              !Number.isInteger(debounce) || debounce < 100 || debounce > 1000 ||
              !Number.isInteger(touch) || touch < 1 || touch > 255 ||
              !Number.isInteger(release) || release < 0 || release > touch) {
            throw new Error('Filterwerte prüfen: Median ungerade 1–9, Mittelwert 1–10, Touch 1–255 und Release 0–Touch.');
          }
          Object.assign(state, {
            sampleIntervalMs: sample, medianWindow: median, averageWindow: average,
            debounceMs: debounce, touchThreshold: touch, releaseThreshold: release,
          });
          if (state.components.sensor) {
            appendHistory(state, 'konfiguration', `Simulationsfilter gesetzt: ${sample} ms / Median ${median} / Mittelwert ${average} / Debounce ${debounce} ms.`);
            break;
          }
          return sendSequence([
            `SAMPLE ${sample}`,
            `FILTER MEDIAN ${median}`,
            `FILTER AVERAGE ${average}`,
            `DEBOUNCE ${debounce}`,
            `TOUCH ${touch} ${release}`,
          ]).then(() => {
            appendHistory(state, 'konfiguration', `Live-Filterparameter bestätigt: ${sample} ms / Median ${median} / Mittelwert ${average} / Debounce ${debounce} ms.`);
            status('Filterparameter von der echten Flasche bestätigt.', 'success');
          });
        }
        case 'set-reminders': {
          const interval = Number($('sim-reminder-minutes').value);
          const appInterval = Number($('sim-app-reminder-minutes').value);
          const goal = Number($('sim-goal').value);
          if (!Number.isInteger(interval) || interval < 0 || interval > 1440 ||
              ![60, 90, 120].includes(appInterval) || !Number.isInteger(goal) || goal < 250 || goal > 6000) {
            throw new Error('Erinnerungsintervall (0–1.440 Minuten) und Tagesziel (250–6.000 ml) prüfen.');
          }
          state.reminderMinutes = interval;
          state.appReminderMinutes = appInterval;
          state.appReminderEnabled = $('sim-app-reminder-enabled').checked;
          state.goalMl = goal;
          state.quietStart = $('sim-quiet-start').value;
          state.quietEnd = $('sim-quiet-end').value;
          state.lastBottleReminderAt = state.simulatedAt;
          state.lastAppReminderAt = state.simulatedAt;
          const minutes = value => {
            const match = /^(\d{2}):(\d{2})$/.exec(value);
            if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) throw new Error('Ruhezeit prüfen.');
            return Number(match[1]) * 60 + Number(match[2]);
          };
          appendHistory(state, 'konfiguration', `${state.components.reminders ? 'Simulierte' : 'Live'} Flaschenerinnerungen ${interval} Min.; Browser ${state.appReminderEnabled ? `${appInterval} Min.` : 'aus'}.`);
          if (state.components.reminders) break;
          return sendSequence([
            `GOAL ${goal}`,
            `QUIET ${minutes(state.quietStart)} ${minutes(state.quietEnd)}`,
            `REMINDER ${interval}`,
          ]).then(() => {
            live.goalMl = goal;
            live.quiet = { start: minutes(state.quietStart), end: minutes(state.quietEnd) };
            live.reminderMinutes = interval;
            status('Tagesziel und Flaschenerinnerungen von der echten Flasche bestätigt.', 'success');
          });
        }
        case 'advance-time': {
          const minutes = Number($('sim-advance-minutes').value);
          state = advanceSimulation(state, minutes, {
            bottleReminders: state.components.reminders,
            appReminders: state.components.appReminders,
            isBottleReminderBlocked: (next, at) => selectedBottleReminderBlock(next, at),
          });
          const due = state.events.filter(item => item.at >= new Date(state.simulatedAt - minutes * 60000).toISOString() && item.kind.includes('reminder')).length;
          status(`${minutes} Simulationsminuten vorgespult.${due ? ` ${due} Erinnerung(en) ausgelöst.` : ' Kein Erinnerungsimpuls.'}`, due ? 'success' : '');
          break;
        }
        case 'apply-led': {
          state.ledMode = $('sim-led-mode').value;
          state.touchFeedbackEnabled = $('sim-touch-feedback').checked;
          state.ledPattern = $('sim-led-pattern').value;
          state.ledPrimary = $('sim-led-primary').value;
          state.ledSecondary = $('sim-led-secondary').value;
          state.ledBrightness = Number($('sim-led-brightness').value);
          state.ledSpeed = Number($('sim-led-speed').value);
          state.ledDirection = Number($('sim-led-direction').value);
          state.ledProgress = Number($('sim-led-progress').value);
          if (state.components.led) {
            appendHistory(state, 'led', `Lichtkonfiguration ${state.ledMode} / ${state.ledPattern} simuliert.`);
            break;
          }
          const profile = {
            pattern: state.ledPattern,
            primary: state.ledPrimary,
            secondary: state.ledSecondary,
            brightness: String(state.ledBrightness),
            speed: String(state.ledSpeed),
            direction: String(state.ledDirection),
            progress: String(state.ledProgress),
          };
          return sendSequence([
            lightCommand('BASE', profile),
            lightCommand('REMIND', profile),
            `LED TOUCH ${state.touchFeedbackEnabled ? 1 : 0}`,
            `LED MODE ${state.ledMode}`,
          ]).then(() => {
            live.lightMode = state.ledMode;
            appendHistory(state, 'led', `Live-Lichtkonfiguration ${state.ledMode} / ${state.ledPattern} bestätigt.`);
            status('Lichtkonfiguration von der echten Flasche bestätigt.', 'success');
          });
        }
        case 'export-events':
          if (!state.events.length) throw new Error('Noch keine Simulationseignisse vorhanden.');
          download('rhea-flaschensimulation.csv', toCsv(state.events));
          status('Simulationsprotokoll als CSV exportiert.', 'success');
          break;
        case 'export-live':
          if (!live.messages.length) throw new Error('Noch keine Live-Gerätenachrichten empfangen.');
          download('rhea-live-ble-nachrichten.csv', toCsv(live.messages));
          status('Live-BLE-Nachrichten als CSV exportiert.', 'success');
          break;
        case 'send-led-pulse':
          if (state.ledMode === 'OFF') throw new Error('LED-Betrieb ist ausgeschaltet.');
          state.ledActiveUntil = state.simulatedAt + 5000;
          appendHistory(state, 'led', 'Lokale LED-Vorschau: manueller 5-Sekunden-Lichtimpuls simuliert.');
          status('Nur lokale LED-Vorschau; die Firmware bietet keinen Befehl für einen Testimpuls.', 'pending');
          break;
        case 'legacy-demo':
          document.getElementById('bottle-sip').click();
          status('App-Demo-Schluck wurde hinzugefügt; er zählt nicht zum Tagesziel.', 'success');
          break;
        case 'reset':
          if (!window.confirm('Nur den lokalen Flaschensimulator zurücksetzen? Trinkdaten und echte Geräteeinstellungen bleiben unverändert.')) return;
          if (!storageWritable) {
            localStorage.removeItem(BOTTLE_SIMULATOR_STORAGE_KEY);
            storageWritable = true;
          }
          state = createInitialBottleSimulation();
          appendHistory(state, 'system', 'Flaschensimulation zurückgesetzt.');
          status('Flaschensimulator zurückgesetzt.');
          break;
        default:
          return;
      }
    });
  });

  root.addEventListener('input', event => {
    if (event.target.id === 'sim-volume' || event.target.id === 'sim-volume-number') {
      try {
        setVolume(event.target.value);
        $('sim-volume').value = String(state.volumeMl);
        $('sim-volume-number').value = String(state.volumeMl);
        draw();
      } catch (error) {
        status(error.message, 'error');
      }
    } else if (event.target.id === 'sim-noise') {
      state.noise = boundedInteger(event.target.value, state.noise, 0, 50);
      draw();
    } else if (event.target.id === 'sim-signal-quality') {
      state.signalQuality = event.target.value;
      appendHistory(state, 'sensor', `Signalqualität auf ${state.signalQuality === 'stable' ? 'stabil' : 'instabil'} gesetzt.`);
      persist();
      draw();
    } else if (event.target.id === 'sim-led-brightness') {
      $('sim-led-brightness-output').textContent = event.target.value;
    } else if (event.target.id === 'sim-led-speed') {
      $('sim-led-speed-output').textContent = event.target.value;
    }
  });
  root.addEventListener('change', event => {
    const component = event.target.dataset.simComponent;
    if (SIMULATED_COMPONENTS.includes(component)) {
      state.components[component] = event.target.checked;
      appendHistory(state, 'modus', `${component}: ${event.target.checked ? 'Simulation' : 'Live-Gerät'}.`);
      persist();
      draw();
      status(event.target.checked
        ? `${component} wird lokal simuliert; Live-BLE-Empfang läuft weiter.`
        : `${component} verwendet Live-Gerätedaten bzw. sendet unterstützte Befehle.`, event.target.checked ? 'success' : 'pending');
      return;
    }
    if (event.target.id === 'sim-volume' || event.target.id === 'sim-volume-number' || event.target.id === 'sim-noise') {
      persist();
      draw();
    }
  });
  syncBridge();
}
