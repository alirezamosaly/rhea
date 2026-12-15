import { createDeviceStore, eventKey } from './device-store.js';
import { createRecorder, download, toCsv, MAX_SAMPLES } from './diagnostics.js';

export function calibrationPoints(text) {
  if (!/^\d+(,\s*\d+)+$/.test(text.trim())) throw new Error('Messpunkte durch Kommas trennen, z. B. 0,200,400,600,800,1000.');
  const points = text.split(',').map(Number);
  if (points.length < 2 || points.length > 12 || points[0] !== 0 || points.at(-1) !== 1000 || points.some((point, index) => !Number.isInteger(point) || index && point <= points[index-1])) {
    throw new Error('2 bis 12 aufsteigende Messpunkte von 0 bis 1.000 ml wählen.');
  }
  return points;
}
export function motionAlignment(samples, now = Date.now()) {
  const recent = samples.filter(sample => now - sample.receivedAt >= 0 && now - sample.receivedAt <= 1500);
  if (recent.length < 8) throw new Error('Beschleunigungsdaten fehlen. Flasche verbunden und einige Sekunden ruhig halten.');
  const reference = ['x', 'y', 'z'].map(axis => {
    const values = recent.map(sample => sample[axis]).sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    return Math.round(values.length % 2 ? values[middle] : (values[middle-1] + values[middle]) / 2);
  });
  if (reference.some(value => !Number.isInteger(value) || value < -2000 || value > 2000) ||
      Math.hypot(...reference) < 500 || Math.hypot(...reference) > 1500) {
    throw new Error('Beschleunigungsreferenz außerhalb des gültigen Sensorbereichs.');
  }
  return { x: reference[0], y: reference[1], z: reference[2] };
}
const QUALITY = { ESTIMATED: 'Kalibrierte Schätzung · experimentell', UNSTABLE: 'Messung instabil', UNKNOWN: 'Messung nicht eindeutig', SENSOR_ERROR: 'Sensorfehler', CAL_REQUIRED: 'Kalibrierung erforderlich' };
const POSES = ['Lage unbekannt', 'Aufrecht', 'Geneigt', 'Horizontal', 'Umgedreht', 'In Bewegung'];

export function createDevicePanel({ ble, send }) {
  const $ = id => document.getElementById(id);
  const recorder = createRecorder();
  let recordingEnded = false;
  let accountSuffix = '';
  const store = createDeviceStore({
    getItem: key => localStorage.getItem(key + accountSuffix),
    setItem: (key, value) => localStorage.setItem(key + accountSuffix, value),
  });
  window.addEventListener('rhea-account', ({detail}) => {
    const suffix = detail.uid ? ':' + detail.uid : '';
    if (accountSuffix === suffix) return;
    accountSuffix = suffix;
    incoming.clear(); renderEvents();
  });
  let deviceId = null, version = null, draft = null, capturing = false, capturingIndex = 0;
  let currentVolume = null, currentQuality = 'UNKNOWN', pose = 0, frameMs = null, calibration = 'Unbekannt';
  let lastMessageAt = 0, tableTimer = null, captureMetadata = null;
  let acceleration = null, motionReady = false;
  const accelerationSamples = [];
  const motionReference = {};
  let model = 'ANALOG';
  const raw = Array(12).fill(null), rawDiagnostics = new Map(), incoming = new Map(), acknowledging = new Set();
  function note(text) { $('sensor-note').textContent = text; }
  function instruction() {
    $('calibration-instruction').textContent = !draft ? `Kalibrierstatus: ${calibration}.` : capturing
      ? 'Mehrere Messzyklen werden geprüft. Flasche ruhig und aufrecht stehen lassen …'
      : draft.index >= draft.points.length ? 'Alle Messpunkte erfasst. Jetzt prüfen und speichern.'
      : `Schritt ${draft.index+1}/${draft.points.length}: Insgesamt ${draft.points[draft.index]} ml in der Flasche bereitstellen und bestätigen.`;
  }
  function draftKey() { return `rhea-calibration-draft-${deviceId}`; }
  function saveDraft() {
    if (!deviceId) return;
    try {
      if (draft) localStorage.setItem(draftKey(), JSON.stringify(draft));
      else localStorage.removeItem(draftKey());
    } catch { note('Kalibrierentwurf konnte lokal nicht gespeichert werden. Die Aufnahme in der Flasche bleibt aktiv.'); }
  }
  function loadDraft() {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey()));
      if (saved && calibrationPoints(saved.points.join(',')).length === saved.points.length && Number.isInteger(saved.index) && saved.index >= 0 && saved.index <= saved.points.length) draft = saved;
    } catch { note('Lokaler Kalibrierentwurf ist nicht verfügbar. Geräte-Status laden oder neu starten.'); }
  }
  function counts() { $('raw-count').textContent = `${recorder.count.toLocaleString('de-DE')} / ${MAX_SAMPLES.toLocaleString('de-DE')} Messwerte · Aufnahme ${recorder.active ? 'aktiv' : recordingEnded ? 'beendet' : 'pausiert'}`; }
  function drawTable() {
    $('raw-table').replaceChildren(...raw.map((sample, channel) => {
      const row = document.createElement('tr');
      for (const [index, value] of [channel, sample?.filtered ?? '–', sample?.baseline ?? '–', sample?.delta ?? '–', sample?.fluctuation ?? '–', sample ? sample.touched ? 'Ja' : 'Nein' : '–'].entries()) {
        const cell = document.createElement('td'); cell.textContent = String(value);
        if (index === 3 && sample) { cell.dataset.delta = ''; cell.style.setProperty('--signal', `${Math.min(100, Math.abs(sample.delta))}%`); }
        row.append(cell);
      }
      return row;
    }));
  }
  function datetimeLocal(date) { return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0, 16); }
  function renderEvents() {
    let events;
    try { events = store.load(); } catch (error) { note(error.message); return; }
    window.RheaHydration?.syncRefills(events);
    const shown = events.filter(event => !deviceId || event.deviceId === deviceId).slice(-30).reverse();
    $('device-events').replaceChildren(...shown.map(event => {
      const row = document.createElement('article'); row.className = 'device-event';
      const title = document.createElement('strong');
      title.textContent = `${event.amountMl} ml · ${event.kind === 'refill' ? 'Nachfüllung' : 'Wasserentnahme'} · ${event.id}`;
      const detail = document.createElement('p');
      const state = { pending: 'Bitte bestätigen', drink: 'Als getrunken bestätigt', discarded: 'Als ausgeschüttet / verworfen markiert', refill: 'Nachfüllung · kein Trinkfortschritt' }[event.resolution] || 'Bitte bestätigen';
      detail.textContent = `${state} · ${event.epochSeconds ? new Date(event.epochSeconds*1000).toLocaleString('de-DE') : 'Gerätezeit unbekannt'} · ${event.deviceId}`;
      row.append(title, detail);
      if (event.kind !== 'removal' || event.resolution !== 'pending') return row;
      const fields = document.createElement('div'); fields.className = 'device-fields';
      const amountLabel = document.createElement('label'); amountLabel.textContent = 'Tatsächlich getrunken (ml)';
      const amount = document.createElement('input'); amount.type = 'number'; amount.min = '1'; amount.max = '1000'; amount.value = event.amountMl; amount.required = true; amountLabel.append(amount);
      const timeLabel = document.createElement('label'); timeLabel.textContent = 'Tatsächlicher Zeitpunkt';
      const time = document.createElement('input'); time.type = 'datetime-local'; time.required = true;
      if (event.epochSeconds) time.value = datetimeLocal(new Date(event.epochSeconds*1000)); timeLabel.append(time);
      fields.append(amountLabel, timeLabel); row.append(fields);
      const actions = document.createElement('div'); actions.className = 'device-actions';
      const confirm = document.createElement('button'); confirm.type = 'button'; confirm.className = 'button-primary'; confirm.textContent = 'Als getrunken bestätigen';
      confirm.addEventListener('click', () => {
        if (!amount.reportValidity() || !time.reportValidity()) return;
        try {
          window.RheaHydration.confirmEvent(event, new Date(time.value).toISOString(), Number(amount.value));
          store.resolve(event.deviceId, event.id, 'drink'); renderEvents();
          if (ble.isConnected() && Math.abs(Date.now()-new Date(time.value).getTime()) < 60000) {
            void send(`DRANK ${Number(amount.value)}`).catch(error => note(error.message));
          }
        } catch (error) { note(error.message); }
      });
      const discard = document.createElement('button'); discard.type = 'button'; discard.className = 'button-secondary'; discard.textContent = 'Ausgeschüttet / verwerfen';
      discard.addEventListener('click', () => { try { store.resolve(event.deviceId, event.id, 'discarded'); renderEvents(); } catch (error) { note(error.message); } });
      actions.append(confirm, discard); row.append(actions); return row;
    }));
    if (!shown.length) $('device-events').textContent = 'Noch keine Flaschenereignisse gespeichert.';
    if (shown.some(event => event.resolution === 'pending')) $('device-events').closest('details').open = true;
  }
  async function acceptEvent(id) {
    const event = incoming.get(id);
    if (!deviceId || !event?.kind || !Object.hasOwn(event, 'epochSeconds') || acknowledging.has(id)) return;
    acknowledging.add(id);
    try {
      // Persist before ACK. Storage failure leaves the firmware record untouched.
      store.put({ ...event, deviceId }); renderEvents();
      await send(`ACK ${id}`);
      incoming.delete(id);
    } catch (error) { note(error.message); }
    finally { acknowledging.delete(id); }
  }
  function handle(message) {
    if (message.text?.startsWith('CAL MASK ')) {
      freeMask = Number(message.text.slice(9)); freePoints = [];
      if (freeMask) channelBoxes.forEach((box,i) => { box.checked = !!(freeMask & (1 << i)); });
    } else if (message.text?.startsWith('CAL ML ')) freePoints.push(Number(message.text.slice(7)));
    else if (message.text === 'OK CAL LIST') showPoints();
    else if (message.type === 'calibration-point' && freeEditing) {
      if (!freePoints.includes(message.volumeMl)) freePoints.push(message.volumeMl);
      showPoints(); $('free-values').textContent = 'Messpunkt erfasst.';
    }
    lastMessageAt = Date.now();
    if (message.type === 'device-id') {
      if (deviceId !== message.id) {
        currentVolume = null; currentQuality = 'UNKNOWN';
        $('sensor-volume').textContent = 'Unbekannt';
        $('sensor-quality').textContent = 'Warte auf Gerätemessung';
      }
      deviceId = message.id; $('sensor-device').textContent = deviceId;
      loadDraft(); instruction(); renderEvents();
      for (const id of incoming.keys()) void acceptEvent(id);
    } else if (message.text === 'PROTO 1.1') { version = '1.1'; }
    else if (message.type === 'frame') { frameMs = message.timestampMs; rawDiagnostics.clear(); }
    else if (message.type === 'raw-diagnostic') rawDiagnostics.set(message.channel, message);
    else if (message.type === 'raw') {
      const diagnostic = rawDiagnostics.get(message.channel);
      const sampleData = { ...message, delta: diagnostic?.delta ?? message.delta, fluctuation: diagnostic?.fluctuation ?? null };
      rawDiagnostics.delete(message.channel);
      raw[message.channel] = sampleData;
      const sample = {
        receivedAt: new Date().toISOString(), deviceId, session: captureMetadata?.session ?? '',
        knownVolumeMl: captureMetadata?.knownVolumeMl ?? null, experiment: captureMetadata?.experiment ?? '',
        frameMs, channel: message.channel, filtered: message.filtered, baseline: message.baseline,
        delta: sampleData.delta, fluctuation: sampleData.fluctuation ?? null,
        touched: Number(message.touched), estimatedVolumeMl: currentVolume?.volumeMl ?? null,
        quality: currentQuality, volumeStale: currentVolume?.stale ?? true, pose: POSES[pose], uprightConfirmed: captureMetadata?.uprightConfirmed ?? false, calibration, model,
        systemState: draft || capturing || ['CAL CAPTURING','CAL DRAFT'].includes(calibration) ? 'CALIBRATING' : currentQuality === 'SENSOR_ERROR' ? 'ERROR' : 'MEASURING',
        accelerationXmg: acceleration?.x ?? null, accelerationYmg: acceleration?.y ?? null, accelerationZmg: acceleration?.z ?? null,
      };
      if (!recorder.add(sample)) { note('Messwertlimit erreicht. Aufnahme gestoppt; bitte CSV exportieren.'); void send('RAW OFF').catch(error => note(error.message)); }
      if (!tableTimer) tableTimer = setTimeout(() => { tableTimer = null; drawTable(); counts(); }, 250);
    } else if (message.type === 'volume') {
      currentVolume = message;
      $('sensor-volume').textContent = message.volumeMl === null ? 'Unbekannt' : `ca. ${Math.round(message.volumeMl/10)*10} ml${message.stale ? ' · veraltet' : ''}`;
      $('sensor-volume').title = message.volumeMl === null ? '' : `Modellauflösung: ±${message.uncertaintyMl} ml; keine bestätigte Messgenauigkeit`;
    } else if (message.type === 'volume-range') {
      $('sensor-volume').textContent = `${message.low}–${message.high} ml · nicht eindeutig`;
    } else if (message.type === 'quality') {
      currentQuality = message.quality; $('sensor-quality').textContent = QUALITY[message.quality];
    } else if (message.type === 'acceleration') {
      acceleration = message;
      accelerationSamples.push({ x: message.x, y: message.y, z: message.z, receivedAt: Date.now() });
      if (accelerationSamples.length > 12) accelerationSamples.shift();
    }
    else if (message.text === 'MMA READY') motionReady = true;
    else if (message.text === 'MMA OFF' || message.text === 'MMA ERROR') {
      motionReady = false;
      $('motion-alignment-status').textContent = message.text === 'MMA OFF'
        ? 'Nicht verfügbar: MMA8451 in der Firmware nicht aktiviert.'
        : 'Nicht verfügbar: MMA8451 meldet einen Sensorfehler.';
    }
    else if (message.text === 'MOTION UNSET') $('motion-alignment-status').textContent = 'Noch keine Referenz gespeichert.';
    else if (/^MOTION [XYZ] -?\d{1,4}$/.test(message.text)) {
      const [, axis, value] = message.text.split(' ');
      motionReference[axis.toLowerCase()] = Number(value);
    } else if (message.text === 'MOTION READY') {
      const { x, y, z } = motionReference;
      $('motion-alignment-status').textContent = `Referenz gespeichert: X ${x}, Y ${y}, Z ${z} mg (Toleranz ±25 mg).`;
    }
    else if (/^POSE [0-5]$/.test(message.text)) { pose = Number(message.text.slice(5)); $('sensor-pose').textContent = POSES[pose]; }
    else if (/^REMINDER \d+$/.test(message.text)) $('device-reminder').value = message.text.slice(9);
    else if (/^MODEL (ANALOG|BINARY|COMBINED)$/.test(message.text)) { model = message.text.slice(6); $('sensor-model').value = model; }
    else if (/^QUIET \d+ \d+$/.test(message.text)) {
      const format = minute => `${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
      const [, start, end] = message.text.split(' ').map(Number);
      $('device-quiet-start').value = format(start); $('device-quiet-end').value = format(end);
    }
    else if (message.type === 'calibration') {
      if (['CAL READY', 'CAL REQUIRED', 'CAL CAPTURING', 'CAL DRAFT'].includes(message.text)) calibration = message.text;
      if (message.text === 'CAL REQUIRED' || message.text === 'CAL READY') { draft = null; capturing = false; }
      if (message.text === 'CAL CAPTURING') capturing = true;
      if (message.text === 'CAL DRAFT') capturing = false;
      const count = /^CAL POINTS (\d+)$/.exec(message.text);
      if (count && draft) { draft.index = Math.min(Number(count[1]), draft.points.length); saveDraft(); }
      instruction();
    } else if (message.type === 'calibration-point' && draft) {
      const index = draft.points.indexOf(message.volumeMl);
      if (index >= 0) { draft.index = index+1; capturing = false; saveDraft(); instruction(); }
    } else if (message.type === 'bottle-event' || message.type === 'event-time') {
      incoming.set(message.id, { ...incoming.get(message.id), ...(message.type === 'bottle-event' ? { id: message.id, kind: message.kind, amountMl: message.amountMl } : { epochSeconds: message.epochSeconds }) });
      // Reject an unbounded stream of partial records; the real device sends one at a time.
      if (incoming.size > 64) { incoming.clear(); note('Zu viele unvollständige Ereignisse. Bitte erneut verbinden.'); return; }
      void acceptEvent(message.id);
    } else if (message.type === 'firmware-error') {
      if (message.text.startsWith('ERR CAL')) { capturing = false; instruction(); }
      note(message.text);
    } else if (message.text === 'WARN VERIFY SENSOR') note('Sensorverbindung wurde unterbrochen. Flasche aufrecht abstellen, stabilisieren lassen und Sensorprüfung bestätigen.');
    else if (message.text === 'WARN EVENT GAP') note('Der Ereignispuffer war vollständig belegt. Es können Wasserentnahmen fehlen; den Verlauf anhand deiner Aufzeichnungen prüfen.');
  }
  function bind(id, action) {
    $(id).addEventListener('click', () => { Promise.resolve().then(action).catch(error => note(error.message)); });
  }
  function extended() {
    if (!deviceId || version !== '1.1') throw new Error('Diese Funktion benötigt die erweiterte Firmware mit Protokoll 1.1 und eine bestätigte Geräte-ID.');
  }
  async function startCalibration(pointsInput) {
    extended();
    const points = calibrationPoints(Array.isArray(pointsInput) ? pointsInput.join(',') : pointsInput);
    await send('CAL START');
    freeEditing = false;
    draft = { points, index: 0 }; capturing = false; calibration = 'CAL DRAFT'; saveDraft(); instruction();
  }
  async function captureCalibration() {
    extended();
    if (!draft || capturing || draft.index >= draft.points.length) throw new Error('Kalibrierung starten oder den laufenden Messpunkt abwarten.');
    capturingIndex = draft.index; capturing = true; instruction();
    try { await send(`CAL POINT ${draft.points[capturingIndex]}`); }
    catch (error) { capturing = false; instruction(); throw error; }
  }
  async function saveCalibration() {
    extended();
    if (!draft || capturing || draft.index !== draft.points.length) throw new Error('Zuerst alle Messpunkte erfassen.');
    await send('CAL SAVE');
    draft = null; capturing = false; saveDraft(); calibration = 'Gespeichert'; instruction();
    window.RheaHydration?.recordCalibration();
    note('Kalibrierung gespeichert. Unabhängige Messreihe zur Überprüfung durchführen.');
  }
  async function abortCalibration() {
    extended();
    await send('CAL ABORT');
    draft = null; capturing = false; calibration = 'Unbekannt'; saveDraft(); instruction();
    await send('CAL STATUS');
  }
  async function resetCalibration() {
    extended();
    await send('CAL RESET');
    draft = null; capturing = false; calibration = 'CAL REQUIRED'; saveDraft(); instruction();
    await send('CAL STATUS');
  }
  bind('calibration-start', async () => {
    await startCalibration($('calibration-points').value);
  });
  bind('calibration-resume', async () => { extended(); loadDraft(); await send('CAL STATUS'); instruction(); });
  bind('calibration-capture', captureCalibration);
  bind('calibration-repeat', async () => {
    extended(); if (!draft || capturing || !draft.index) throw new Error('Es liegt noch kein wiederholbarer Messpunkt vor.');
    capturingIndex = draft.index-1; capturing = true; instruction();
    try { await send(`CAL POINT ${draft.points[capturingIndex]}`); } catch (error) { capturing = false; instruction(); throw error; }
  });
  bind('calibration-save', saveCalibration);
  let freeEditing = false, freeMask = 0, freePoints = [];
  const channelBoxes = Array.from({length:12}, (_,i) => {
    const label = document.createElement('label'), box = document.createElement('input');
    box.type = 'checkbox'; box.checked = i === 0;
    label.append(box, ' E'+i+' '); $('free-channels').append(label); return box;
  });
  function showPoints() {
    $('free-points').textContent = (freeMask ? 'Freie Kalibrierung: ' : 'Standardkalibrierung: ') +
      (freePoints.length ? freePoints.sort((a,b)=>a-b).join(', ')+' ml' : 'keine Messpunkte');
  }
  function volume() {
    const input = $('free-volume');
    if (!input.reportValidity()) throw new Error('Eine ganze Füllmenge von 0 bis 1000 ml eingeben.');
    return input.valueAsNumber;
  }
  async function loadFree() { extended(); await send('CAL LIST'); }
  bind('free-load', async () => {
    await send('CAL STATUS'); await loadFree();
    freeEditing = !!freeMask && ['CAL DRAFT','CAL CAPTURING'].includes(calibration);
  });
  bind('free-start', async () => {
    extended();
    const mask = channelBoxes.reduce((bits,box,i) => bits | (box.checked ? 1<<i : 0),0);
    if (!mask) throw new Error('Mindestens eine Elektrode auswählen.');
    await send('CAL FREE '+mask); freeEditing = true; draft = null; saveDraft(); await loadFree();
  });
  function editing() {
    if (!freeEditing) throw new Error('Zuerst die freie Kalibrierung zur Bearbeitung öffnen.');
  }
  bind('free-capture', async () => { editing(); await send('CAL POINT '+volume()); $('free-values').textContent = '20 stabile Messungen werden erfasst …'; });
  bind('free-drop', async () => { editing(); await send('CAL DROP '+volume()); await loadFree(); $('free-values').textContent = ''; });
  bind('free-save', async () => { editing(); await send('CAL SAVE'); freeEditing = false; window.RheaHydration?.recordCalibration(); await loadFree(); });
  bind('free-cancel', async () => { await abortCalibration(); freeEditing = false; await loadFree(); });
  async function readRows(points) {
    const rows = [];
    for (const ml of points) for (let ch=0; ch<12; ++ch) if (freeMask & (1<<ch)) {
      const m = await send(`CAL READ ${ml} ${ch}`);
      rows.push([ml,ch,m.filtered,m.baseline,m.baseline-m.filtered,m.noise]);
    }
    return rows;
  }
  bind('free-show', async () => {
    await loadFree();
    const rows = await readRows([volume()]);
    const display = $('free-values');
    display.textContent = 'ml · E · Filter · Basis · Δ · σ(max)\n';
    for (const row of rows) {
      const bar = document.createElement('meter');
      bar.min = 0; bar.max = 1023; bar.value = row[2];
      bar.setAttribute('aria-label','Filterwert Elektrode '+row[1]);
      display.append(bar,' '+row.join(' · ')+'\n');
    }
  });
  bind('free-export', async () => {
    await loadFree();
    if (!freeMask || !freePoints.length) throw new Error('Keine freien Kalibrierpunkte vorhanden.');
    const rows = await readRows([...freePoints]);
    download('rhea-kalibrierung.csv',['ml,channel,filtered,baseline,delta,max_channel_sd',...rows.map(row=>row.join(','))].join('\n'));
  });
  bind('calibration-abort', abortCalibration);
  bind('calibration-verify', async () => { extended(); await send('CAL VERIFY'); note('Sensorprüfung bestätigt. Elektrische Veränderungen weiterhin durch eine unabhängige Messreihe prüfen.'); });
  bind('motion-align', async () => {
    extended();
    if (!motionReady) throw new Error('Der Beschleunigungssensor ist nicht aktiv. MMA8451-Status prüfen.');
    const { x, y, z } = motionAlignment(accelerationSamples);
    await send(`MOTION ALIGN ${x} ${y} ${z}`);
    motionReference.x = x; motionReference.y = y; motionReference.z = z;
    $('motion-alignment-status').textContent = `Referenz gespeichert: X ${x}, Y ${y}, Z ${z} mg (Toleranz ±25 mg).`;
    note('Sensorausrichtung gespeichert. Die Füllstandskalibrierung wurde nicht verändert.');
  });
  bind('raw-start', async () => {
    if (recordingEnded) throw new Error('Messreihe beendet. Für eine neue Messreihe zuerst exportieren und leeren.');
    if (!deviceId) throw new Error('Zuerst die Geräte-ID der Flasche laden.');
    const interval = $('raw-interval'); if (!interval.reportValidity()) return;
    const known = $('raw-known-volume'); if (!known.reportValidity()) return;
    if (recorder.count >= MAX_SAMPLES) throw new Error('Zuerst die vorhandene Messreihe exportieren und leeren.');
    await ble.subscribeRaw(); await send(`RAW INTERVAL ${Number(interval.value)}`);
    captureMetadata = { session: $('raw-session').value, knownVolumeMl: known.value === '' ? null : Number(known.value), experiment: $('raw-kind').value, uprightConfirmed: $('raw-upright').checked };
    await send('RAW ON'); recorder.start(); counts();
  });
  bind('raw-stop', async () => { recorder.stop(); counts(); await send('RAW OFF'); });
  bind('raw-end', async () => { recorder.stop(); recordingEnded = true; counts(); await send('RAW OFF'); });
  bind('raw-export', () => { if (!recorder.count) throw new Error('Noch keine Messwerte vorhanden.'); download('rhea-messreihe.csv', recorder.csv()); });
  bind('raw-clear', () => { if (recorder.active) throw new Error('Aufzeichnung zuerst pausieren.'); if (recorder.count && !window.confirm('Aufgezeichnete Messwerte aus dem Arbeitsspeicher löschen? Zuerst CSV exportieren.')) return; recorder.clear(); recordingEnded = false; counts(); });
  bind('sensor-diagnostics', async () => { await ble.subscribeRaw(); await send('DIAG'); });
  bind('sensor-model-send', async () => { extended(); await send(`MODEL ${$('sensor-model').value}`); model = $('sensor-model').value; note('Experimentelles Messmodell übernommen. Ergebnisse mit einer unabhängigen Messreihe vergleichen.'); });
  bind('device-events-export', () => download('rhea-flaschenereignisse.csv', toCsv(store.load())));
  bind('device-settings-send', async () => {
    extended(); const interval = $('device-reminder'); if (!interval.reportValidity()) return;
    const minutes = value => { const [h,m] = value.split(':').map(Number); if (!Number.isInteger(h) || !Number.isInteger(m)) throw new Error('Ruhezeit auswählen.'); return h*60+m; };
    await send(`GOAL ${window.RheaHydration.snapshot().goal}`);
    await send(`QUIET ${minutes($('device-quiet-start').value)} ${minutes($('device-quiet-end').value)}`);
    await send(`REMINDER ${Number(interval.value)}`); note('Tagesziel und Erinnerungen wurden von der Flasche bestätigt.');
  });
  async function syncTime() {
    if (version !== '1.1') return;
    await send(`TIME ${Math.floor(Date.now()/1000)}`);
    await send(`ZONE ${-new Date().getTimezoneOffset()}`);
    const { totalMl } = window.RheaHydration.snapshot();
    const day = Math.floor((Date.now()-new Date().getTimezoneOffset()*60000)/86400000);
    await send(`PROGRESS ${day} ${Math.min(100000, Math.round(totalMl))}`);
  }
  window.addEventListener('rhea-hydration-change', () => { if (ble.isConnected()) void syncTime().catch(error => note(error.message)); });
  setInterval(() => {
    if (lastMessageAt && Date.now()-lastMessageAt > 6000 && currentVolume?.volumeMl !== null) {
      $('sensor-volume').textContent = currentVolume ? `ca. ${Math.round(currentVolume.volumeMl/10)*10} ml · veraltet` : 'Unbekannt';
    }
  }, 2000);
  drawTable(); counts(); renderEvents(); instruction();
  return {
    handle,
    startCalibration,
    captureCalibration,
    saveCalibration,
    abortCalibration,
    resetCalibration,
    canAlignMotion() { return motionReady && version === '1.1'; },
    async connected() { await send('STATUS'); await send('PING'); await syncTime(); },
    disconnected() {
      freeEditing = false; freeMask = 0; freePoints = [];
      $('free-points').textContent = $('free-values').textContent = '';
      recorder.stop(); counts(); deviceId = null; version = null; frameMs = null; lastMessageAt = 0;
      incoming.clear(); acknowledging.clear(); raw.fill(null); drawTable();
      accelerationSamples.length = 0; acceleration = null; motionReady = false;
      delete motionReference.x; delete motionReference.y; delete motionReference.z;
      $('motion-alignment-status').textContent = 'Verbindung getrennt.';
      $('sensor-volume').textContent = currentVolume?.volumeMl != null ? `ca. ${Math.round(currentVolume.volumeMl/10)*10} ml · veraltet` : 'Unbekannt';
      $('sensor-quality').textContent = 'Verbindung getrennt · letzter bekannter Wert';
    },
  };
}
