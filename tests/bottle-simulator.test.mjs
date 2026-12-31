import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLiveBottleMessage,
  advanceSimulation,
  createInitialBottleSimulation,
  createLiveBottleState,
  getBottleReminderBlock,
  getElectrodeReadings,
  getLiveBottleMeasurementStatus,
  getMeasurementStatus,
  isQuietTime,
  normalizeBottleSimulation,
  resolveSimulationModes,
  SIMULATED_COMPONENTS,
} from '../assets/js/bottle-simulator.js';

test('simulation dependencies isolate live commands and independent LED output', () => {
  const live = Object.fromEntries(SIMULATED_COMPONENTS.map(key => [key,false]));
  const sensor = resolveSimulationModes({ ...live, sensor:true },true);
  assert.equal(sensor.simulated.volume,true);
  assert.equal(sensor.simulated.events,true);
  assert.equal(sensor.simulated.reminders,true);
  assert.equal(sensor.simulated.led,false);
  assert.equal(sensor.causes.volume,'sensor ist simuliert');
  const led = resolveSimulationModes({ ...live, led:true },true);
  assert.equal(led.simulated.sensor,false);
  const ble = resolveSimulationModes({ ...live, ble:true },true);
  assert.equal(ble.simulated.sensor,true);
  assert.equal(ble.simulated.led,true);
  assert.equal(resolveSimulationModes(live,false).modes.sensor,'NICHT VERFÜGBAR');
});

const now = new Date(2026, 0, 15, 12, 0).getTime();

test('measurement requires calibration and stable sensor conditions, never touch bits', () => {
  const initial = createInitialBottleSimulation(now);
  assert.equal(getMeasurementStatus(initial).available, false);
  const calibrated = { ...initial, calibrated: true };
  assert.equal(getMeasurementStatus(calibrated).volumeMl, 500);
  assert.equal(getMeasurementStatus({ ...calibrated, touchChannels: [0, 2, 11] }).volumeMl, 500);
  assert.match(getMeasurementStatus({ ...calibrated, moving: true }).reason, /bewegt/);
  assert.match(getMeasurementStatus({ ...calibrated, signalQuality: 'unstable' }).reason, /instabil/);
  assert.match(getMeasurementStatus({ ...calibrated, sensorFault: true }).reason, /I²C/);
  assert.match(getMeasurementStatus({ ...calibrated, settleUntil: now + 1500 }).reason, /Stabilisierung/);
});

test('synthetic diagnostics include twelve channels with independent touch reporting', () => {
  const initial = createInitialBottleSimulation(now);
  const dry = getElectrodeReadings(initial);
  const touched = getElectrodeReadings({ ...initial, touchChannels: [4] });
  assert.equal(dry.length, 12);
  assert.deepEqual(Object.keys(dry[0]), ['channel', 'filtered', 'baseline', 'delta', 'fluctuation', 'touched']);
  assert.equal(touched[4].touched, true);
  assert.equal(touched[3].touched, false);
  assert.notEqual(touched[4].filtered, dry[4].filtered);
});

test('browser reminder can fire without calibration while bottle reminder stays suppressed', () => {
  const initial = {
    ...createInitialBottleSimulation(now),
    appReminderEnabled: true,
    lastAppReminderAt: now,
  };
  const next = advanceSimulation(initial, 60);
  assert.equal(next.reminders.filter(item => item.kind === 'app').length, 1);
  assert.equal(next.reminders.filter(item => item.kind === 'bottle').length, 0);
  assert.match(getBottleReminderBlock(next), /kalibrierung/i);
});

test('calibrated bottle reminder respects quiet hours, pending events, goal, and interval', () => {
  const initial = {
    ...createInitialBottleSimulation(now),
    calibrated: true,
    quietStart: '00:00',
    quietEnd: '00:00',
  };
  assert.equal(getBottleReminderBlock({ ...initial, ledMode: 'OFF' }), 'LED-Betrieb ist ausgeschaltet.');
  assert.match(getBottleReminderBlock(initial), /Intervall/);
  const due = advanceSimulation(initial, 60);
  assert.equal(due.reminders.filter(item => item.kind === 'bottle').length, 1);
  assert.equal(due.ledActiveUntil, due.simulatedAt + 5000);
  assert.equal(getBottleReminderBlock({ ...initial, events: [{ kind: 'removal', resolution: 'pending' }] }), 'Unbestätigte Wasserentnahme wartet auf Entscheidung.');
  assert.equal(getBottleReminderBlock({ ...initial, confirmedTodayMl: initial.goalMl }), 'Tagesziel bereits erreicht.');
});

test('overnight quiet windows wrap midnight and equal endpoints disable quiet hours', () => {
  assert.equal(isQuietTime(23 * 60, '22:00', '08:00'), true);
  assert.equal(isQuietTime(7 * 60 + 59, '22:00', '08:00'), true);
  assert.equal(isQuietTime(8 * 60, '22:00', '08:00'), false);
  assert.equal(isQuietTime(600, '12:00', '12:00'), false);
});

test('time simulation resets daily progress and corrupt saved fields are bounded', () => {
  const start = new Date(2026, 0, 15, 23, 59).getTime();
  const initial = { ...createInitialBottleSimulation(start), confirmedTodayMl: 500, reminderMinutes: 0 };
  const next = advanceSimulation(initial, 2);
  assert.equal(next.confirmedTodayMl, 0);
  assert.ok(next.events.some(event => event.kind === 'system' && event.message.includes('Tageswechsel')));
  const restored = normalizeBottleSimulation({ ...initial, volumeMl: 9000, touchChannels: [1, 1, 12, -1] }, start);
  assert.equal(restored.volumeMl, 600);
  assert.deepEqual(restored.calibrationPoints, [0,200,400,600]);
  assert.equal(normalizeBottleSimulation({ volumeMl: 810, calibrationPoints: [0,250,500,750] }, start).volumeMl, 750);
  assert.deepEqual(restored.touchChannels, [1]);
});

test('live BLE frames populate raw diagnostics without deriving from touch bits', () => {
  const live = createLiveBottleState();
  applyLiveBottleMessage(live, { type: 'frame', timestampMs: 1 }, now);
  for (let channel = 0; channel < 12; channel++) {
    applyLiveBottleMessage(live, {
      type: 'raw', channel, filtered: 600 - channel, baseline: 610 + channel, delta: 10 + channel, touched: channel === 4,
      text: `R,${channel},${600 - channel},${610 + channel},${channel === 4 ? 1 : 0}`,
    }, now);
    applyLiveBottleMessage(live, {
      type: 'raw-diagnostic', channel, delta: 20 + channel, fluctuation: channel + 1,
      text: `D,${channel},${20 + channel},${channel + 1}`,
    }, now);
  }
  assert.equal(live.channels.length, 12);
  assert.deepEqual(live.channels[4], {
    channel: 4, filtered: 596, baseline: 614, delta: 24, fluctuation: 5, touched: true,
  });
  assert.equal(live.channels[3].touched, false);
  assert.equal(live.channels[3].filtered, 597);
  assert.equal(live.messages.length, 24);
});

test('live volume is accepted only with explicit estimated quality and current value', () => {
  const live = createLiveBottleState();
  live.connected = true;
  applyLiveBottleMessage(live, { type: 'volume', volumeMl: 420, stale: false, uncertaintyMl: 20 }, now);
  assert.equal(live.volume.volumeMl, 420);
  assert.equal(getLiveBottleMeasurementStatus(live, { now }).available, false);
  applyLiveBottleMessage(live, { type: 'quality', quality: 'UNSTABLE' }, now);
  assert.equal(live.quality, 'UNSTABLE');
  assert.equal(getLiveBottleMeasurementStatus(live, { now }).available, false);
  applyLiveBottleMessage(live, { type: 'quality', quality: 'ESTIMATED' }, now);
  assert.equal(getLiveBottleMeasurementStatus(live, { now }).volumeMl, 420);
  assert.match(getLiveBottleMeasurementStatus(live, { moving: true, now }).reason, /bewegt/);
  assert.match(getLiveBottleMeasurementStatus(live, { settleUntil: now + 1500, now }).reason, /Stabilisierung/);
  applyLiveBottleMessage(live, { type: 'volume', volumeMl: null, stale: true }, now);
  assert.equal(getLiveBottleMeasurementStatus(live, { now }).available, false);
  assert.equal(live.volume.volumeMl, null);
  assert.equal(live.volume.stale, true);
});

test('simulation source choices default to live and preserve explicit selections', () => {
  const initial = createInitialBottleSimulation(now);
  assert.ok(SIMULATED_COMPONENTS.every(component => !initial.components[component]));
  const restored = normalizeBottleSimulation({
    components: { sensor: false, volume: true, calibration: false, motion: true },
  }, now);
  assert.equal(restored.components.sensor, false);
  assert.equal(restored.components.calibration, false);
  assert.equal(restored.components.motion, true);
  assert.equal(restored.components.events, false);
});

test('independent reminder modes can advance browser reminders without bottle reminders', () => {
  const initial = {
    ...createInitialBottleSimulation(now),
    calibrated: true,
    appReminderEnabled: true,
    quietStart: '00:00',
    quietEnd: '00:00',
    reminderMinutes: 0,
    lastAppReminderAt: now,
  };
  const next = advanceSimulation(initial, 60, { bottleReminders: false, appReminders: true });
  assert.equal(next.reminders.filter(item => item.kind === 'bottle').length, 0);
  assert.equal(next.reminders.filter(item => item.kind === 'app').length, 1);
});
