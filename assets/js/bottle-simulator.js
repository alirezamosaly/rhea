import { calibrationPoints } from './device-panel.js';
import { LIGHT_PATTERNS } from './ble/lights.js';
import { download, toCsv } from './diagnostics.js';

export const BOTTLE_SIMULATOR_STORAGE_KEY = 'rhea-bottle-simulator-v1';
export const SIMULATED_BOTTLE_ID = 'D3B0E0000001';
const MAX_EVENTS = 120;
const MINIMUM_REMINDER_VOLUME_ML = 20;

export function createInitialBottleSimulation(now = Date.now()) {
  return {
    connected: false,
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
  return {
    ...initial,
    connected: saved.connected === true,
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

export function advanceSimulation(state, minutes) {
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

    if (!getBottleReminderBlock(next, next.simulatedAt)) {
      next.lastBottleReminderAt = next.simulatedAt;
      next.ledActiveUntil = next.simulatedAt + 5000;
      next.reminders.push({ kind: 'bottle', at: new Date(next.simulatedAt).toISOString() });
      pushEvent(next, 'reminder', 'Flaschen-Erinnerung ausgelöst: LED-Ring 5 Sekunden.', next.simulatedAt);
    }

    if (!getAppReminderBlock(next, next.simulatedAt)) {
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
    const measurement = getMeasurementStatus(state);
    const sensor = getSensorStatus(state);
    const calibrationSensor = getSensorStatus({ ...state, calibrating: false });
    const bottleBlock = getBottleReminderBlock(state);
    const appBlock = getAppReminderBlock(state);
    const bottleJustTriggered = state.reminders.some(item =>
      item.kind === 'bottle' && Date.parse(item.at) === state.simulatedAt
    );
    $('sim-connection').textContent = state.connected ? `Verbunden · ${SIMULATED_BOTTLE_ID}` : 'Getrennt · Simulation bereit';
    $('sim-measurement').textContent = measurement.available ? `ca. ${measurement.volumeMl} ml · gültig` : `Kein gültiger Messwert · ${measurement.reason}`;
    $('sim-sensor-state').textContent = sensor.reason;
    $('sim-fill-level').textContent = `${state.volumeMl.toLocaleString('de-DE')} / 1.000 ml`;
    $('sim-progress').textContent = `${state.confirmedTodayMl.toLocaleString('de-DE')} / ${state.goalMl.toLocaleString('de-DE')} ml heute bestätigt`;
    $('sim-calibration-state').textContent = state.calibrated
      ? `Kalibriert · ${state.calibrationPoints.length} Punkte`
      : state.calibrating
        ? `Kalibrierung · ${state.calibrationSamples.length}/${state.calibrationPoints.length} Messpunkte erfasst`
        : 'Nicht kalibriert';
    $('sim-electrode-calibration').textContent = `Elektrodenreferenzen: trocken ${state.electrodeDry.length}/12 · nass ${state.electrodeWet.length}/12`;
    const currentPoint = state.calibrationPoints[state.calibrationSamples.length];
    $('sim-calibration-step').textContent = state.calibrating
      ? currentPoint === undefined ? 'Alle Messpunkte erfasst; Kalibrierung speichern.' : `Nächster Messpunkt: ${currentPoint} ml.`
      : 'Eine Testkalibrierung speichert ihre Punkte nur im Simulator.';
    $('sim-calibration-capture').disabled = !state.calibrating || currentPoint === undefined || !calibrationSensor.available;
    $('sim-calibration-set-point').disabled = !state.calibrating || currentPoint === undefined;
    $('sim-calibration-save').disabled = !state.calibrating || state.calibrationSamples.length !== state.calibrationPoints.length;
    $('sim-calibration-cancel').disabled = !state.calibrating;
    $('sim-drink').disabled = !measurement.available || state.events.some(event => event.kind === 'removal' && event.resolution === 'pending');
    $('sim-refill').disabled = !measurement.available;
    const pending = [...state.events].reverse().find(event => event.kind === 'removal' && event.resolution === 'pending');
    $('sim-confirm-drink').disabled = !pending;
    $('sim-discard-drink').disabled = !pending;
    $('sim-pending-event').textContent = pending
      ? `${pending.amountMl} ml Entnahme wartet auf Bestätigung.`
      : 'Keine offene Entnahme.';
    $('sim-i2c-state').textContent = `${state.i2cErrors} I²C-Fehlversuche · ${state.recoveryAttempts} Recovery-Versuche`;
    $('sim-bottle-reminder-state').textContent = bottleJustTriggered
      ? 'Ausgelöst: Das Flaschenlicht läuft für 5 Sekunden; das Intervall beginnt neu.'
      : bottleBlock
        ? `Gesperrt: ${bottleBlock}`
      : 'Bereit: Das Flaschenlicht würde jetzt für 5 Sekunden aktiviert.';
    $('sim-app-reminder-state').textContent = appBlock
      ? `Wartet: ${appBlock}`
      : 'Bereit: Die Browser-Erinnerung würde jetzt ausgelöst.';
    $('sim-reminder-count').textContent = `${state.reminders.filter(item => item.kind === 'bottle').length} Flaschen- · ${state.reminders.filter(item => item.kind === 'app').length} Browser-Erinnerungen simuliert`;
    $('sim-quiet-note').textContent = state.quietStart === state.quietEnd
      ? 'Ruhezeit deaktiviert (Start und Ende identisch).'
      : 'Die Flaschen-Firmware unterdrückt Licht während der Ruhezeit.';
    $('sim-led-state').textContent = state.ledMode === 'OFF'
      ? 'LED ausgeschaltet.'
      : state.ledActiveUntil > state.simulatedAt && state.ledMode !== 'OFF'
        ? 'Erinnerungslicht aktiv (5-Sekunden-Effekt).'
        : state.ledMode === 'CONTINUOUS' ? 'Dauerlicht aktiv; Erinnerung hat Vorrang.' : 'Nur Trinkerinnerungen; sonst aus.';
    $('sim-clock').textContent = new Date(state.simulatedAt).toLocaleString('de-DE');
    $('sim-storage-status').textContent = storageMessage || 'Nur in diesem Browser gespeichert; keine Firebase- oder Kontodaten.';

    const points = state.calibrationPoints.join(',');
    if (document.activeElement !== $('sim-calibration-points')) $('sim-calibration-points').value = points;
    $('sim-volume').value = String(state.volumeMl);
    $('sim-volume-number').value = String(state.volumeMl);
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

    $('sim-sensor-rows').replaceChildren(...getElectrodeReadings(state).map(sample => {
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
      button.className = `sim-channel${state.touchChannels.includes(channel) ? ' touched' : ''}`;
      button.textContent = `E${channel} · ${state.touchChannels.includes(channel) ? 'Touch' : 'frei'}`;
      button.setAttribute('aria-pressed', String(state.touchChannels.includes(channel)));
      button.dataset.channel = String(channel);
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
  }

  function update(action) {
    try {
      action();
      persist();
      draw();
    } catch (error) {
      status(error.message, 'error');
    }
  }

  function requireConnection() {
    if (!state.connected) throw new Error('Zuerst die simulierte Bluetooth-Verbindung herstellen.');
  }

  function sensorCanCapture() {
    const sensor = getSensorStatus({ ...state, calibrating: false });
    if (!sensor.available) throw new Error(sensor.reason);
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
          state.connected = true;
          appendHistory(state, 'ble', `Simulierte BLE-Verbindung zu ${SIMULATED_BOTTLE_ID} hergestellt.`);
          status('Simulierte Flasche verbunden.', 'success');
          break;
        case 'disconnect':
          state.connected = false;
          appendHistory(state, 'ble', 'Simulierte BLE-Verbindung getrennt; autonome Gerätefunktionen bleiben verfügbar.');
          status('Simulierte Flasche getrennt.');
          break;
        case 'calibration-start': {
          requireConnection();
          sensorCanCapture();
          state.calibrationPoints = calibrationPoints($('sim-calibration-points').value);
          state.calibrationSamples = [];
          state.calibrating = true;
          appendHistory(state, 'kalibrierung', `Kalibrierung gestartet (${state.calibrationPoints.length} Punkte).`);
          status('Kalibrierung gestartet.', 'success');
          break;
        }
        case 'calibration-set-point': {
          requireConnection();
          const point = state.calibrationPoints[state.calibrationSamples.length];
          if (!state.calibrating || point === undefined) throw new Error('Kein offener Kalibrierungspunkt.');
          setVolume(point);
          appendHistory(state, 'kalibrierung', `Testfüllstand auf den bekannten Punkt ${point} ml gesetzt.`);
          break;
        }
        case 'calibration-capture': {
          requireConnection();
          sensorCanCapture();
          const point = state.calibrationPoints[state.calibrationSamples.length];
          if (!state.calibrating || point === undefined) throw new Error('Kein offener Kalibrierungspunkt.');
          if (state.volumeMl !== point) throw new Error(`Für diesen Messpunkt zuerst den Testfüllstand auf ${point} ml setzen.`);
          state.calibrationSamples.push(state.volumeMl);
          if (point === 0) state.electrodeDry = getElectrodeReadings(state).map(sample => sample.filtered);
          if (point === 1000) state.electrodeWet = getElectrodeReadings(state).map(sample => sample.filtered);
          appendHistory(state, 'kalibrierung', `Messpunkt ${state.volumeMl} ml erfasst.`);
          break;
        }
        case 'calibration-save':
          requireConnection();
          if (!state.calibrating || state.calibrationSamples.length !== state.calibrationPoints.length) throw new Error('Zuerst alle Kalibrierungspunkte erfassen.');
          state.calibrated = true;
          state.calibrating = false;
          state.lastBottleReminderAt = state.simulatedAt;
          appendHistory(state, 'kalibrierung', 'Testkalibrierung geprüft und im Simulator gespeichert.');
          status('Testkalibrierung gespeichert; echte Gerätewerte bleiben unverändert.', 'success');
          break;
        case 'calibration-cancel':
          state.calibrating = false;
          state.calibrationSamples = [];
          appendHistory(state, 'kalibrierung', 'Kalibrierung abgebrochen.');
          break;
        case 'calibration-clear':
          state.calibrated = false;
          state.calibrating = false;
          state.calibrationSamples = [];
          state.electrodeDry = [];
          state.electrodeWet = [];
          appendHistory(state, 'kalibrierung', 'Simulierte Kalibrierung gelöscht.');
          break;
        case 'electrode-dry':
        case 'electrode-wet': {
          requireConnection();
          sensorCanCapture();
          const isDry = button.dataset.simAction === 'electrode-dry';
          if (state.volumeMl !== (isDry ? 0 : 1000)) {
            throw new Error(`Für ${isDry ? 'Trocken-' : 'Nass-'}Referenzen den Testfüllstand auf ${isDry ? 0 : 1000} ml setzen.`);
          }
          const readings = getElectrodeReadings(state).map(sample => sample.filtered);
          if (isDry) state.electrodeDry = readings;
          else state.electrodeWet = readings;
          appendHistory(state, 'kalibrierung', `${isDry ? 'Trockene' : 'Nasse'} Referenzen für alle zwölf Elektroden erfasst.`);
          break;
        }
        case 'electrode-clear':
          state.electrodeDry = [];
          state.electrodeWet = [];
          appendHistory(state, 'kalibrierung', 'Individuelle Elektrodenreferenzen gelöscht.');
          break;
        case 'drink': {
          const measurement = getMeasurementStatus(state);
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
          const pending = [...state.events].reverse().find(item => item.kind === 'removal' && item.resolution === 'pending');
          if (!pending) throw new Error('Keine offene Wasserentnahme vorhanden.');
          pending.resolution = 'discarded';
          pending.message = `${pending.amountMl} ml ausgeschüttet / verworfen; kein Trinkfortschritt.`;
          appendHistory(state, 'ereignis', pending.message);
          break;
        }
        case 'refill': {
          const measurement = getMeasurementStatus(state);
          if (!measurement.available) throw new Error(measurement.reason);
          const amount = Number($('sim-amount').value);
          if (!Number.isInteger(amount) || amount < 1 || state.volumeMl + amount > 1000) throw new Error('Nachfüllmenge muss passen; die Flasche fasst höchstens 1.000 ml.');
          state.volumeMl += amount;
          appendHistory(state, 'nachfüllung', `${amount} ml nachgefüllt (${state.volumeMl} ml gesamt); kein Trinkfortschritt.`);
          break;
        }
        case 'motion-start':
          state.moving = true;
          state.settleUntil = 0;
          appendHistory(state, 'bewegung', 'Bewegung erkannt; Messung und Flaschenerinnerung gesperrt.');
          break;
        case 'motion-set-down':
          state.moving = false;
          state.settleUntil = state.simulatedAt + 1500;
          appendHistory(state, 'bewegung', 'Flasche abgestellt; 1.500 ms Stabilisierung gestartet.');
          break;
        case 'settle':
          state.simulatedAt += 2000;
          state.settleUntil = Math.min(state.settleUntil, state.simulatedAt);
          appendHistory(state, 'bewegung', 'Stabilisierungszeit von 2 Sekunden simuliert.');
          break;
        case 'i2c-fault': {
          const mode = $('sim-recovery-mode').value;
          state.i2cErrors += 3;
          state.recoveryAttempts++;
          state.sensorFault = mode !== 'success';
          appendHistory(state, 'i2c', `Drei I²C-Fehlversuche; automatische Recovery ${mode === 'success' ? 'erfolgreich' : 'fehlgeschlagen'}.`);
          status(mode === 'success' ? 'I²C-Recovery erfolgreich.' : 'I²C-Recovery fehlgeschlagen; Messung gesperrt.', mode === 'success' ? 'success' : 'error');
          break;
        }
        case 'sensor-recover':
          state.recoveryAttempts++;
          state.sensorFault = false;
          appendHistory(state, 'i2c', 'Manueller Recovery-Versuch erfolgreich; Sensor neu initialisiert.');
          break;
        case 'apply-filters': {
          requireConnection();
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
          appendHistory(state, 'konfiguration', `Filterparameter gesetzt: ${sample} ms / Median ${median} / Mittelwert ${average} / Debounce ${debounce} ms.`);
          break;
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
          appendHistory(state, 'konfiguration', `Erinnerungen gesetzt: Flasche ${interval} Min.; Browser ${state.appReminderEnabled ? `${appInterval} Min.` : 'aus'}.`);
          break;
        }
        case 'advance-time': {
          const minutes = Number($('sim-advance-minutes').value);
          state = advanceSimulation(state, minutes);
          const due = state.events.filter(item => item.at >= new Date(state.simulatedAt - minutes * 60000).toISOString() && item.kind.includes('reminder')).length;
          status(`${minutes} Simulationsminuten vorgespult.${due ? ` ${due} Erinnerung(en) ausgelöst.` : ' Kein Erinnerungsimpuls.'}`, due ? 'success' : '');
          break;
        }
        case 'apply-led': {
          requireConnection();
          state.ledMode = $('sim-led-mode').value;
          state.touchFeedbackEnabled = $('sim-touch-feedback').checked;
          state.ledPattern = $('sim-led-pattern').value;
          state.ledPrimary = $('sim-led-primary').value;
          state.ledSecondary = $('sim-led-secondary').value;
          state.ledBrightness = Number($('sim-led-brightness').value);
          state.ledSpeed = Number($('sim-led-speed').value);
          state.ledDirection = Number($('sim-led-direction').value);
          state.ledProgress = Number($('sim-led-progress').value);
          appendHistory(state, 'led', `Lichtkonfiguration ${state.ledMode} / ${state.ledPattern} simuliert.`);
          break;
        }
        case 'export-events':
          if (!state.events.length) throw new Error('Noch keine Simulationseignisse vorhanden.');
          download('rhea-flaschensimulation.csv', toCsv(state.events));
          status('Simulationsprotokoll als CSV exportiert.', 'success');
          break;
        case 'send-led-pulse':
          if (state.ledMode === 'OFF') throw new Error('LED-Betrieb ist ausgeschaltet.');
          state.ledActiveUntil = state.simulatedAt + 5000;
          appendHistory(state, 'led', 'Manueller 5-Sekunden-Lichtimpuls simuliert.');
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
    if (event.target.id === 'sim-volume' || event.target.id === 'sim-volume-number' || event.target.id === 'sim-noise') {
      persist();
      draw();
    }
  });
  draw();
}
