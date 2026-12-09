import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceSimulation,
  createInitialBottleSimulation,
  getBottleReminderBlock,
  getElectrodeReadings,
  getMeasurementStatus,
  isQuietTime,
  normalizeBottleSimulation,
} from '../assets/js/bottle-simulator.js';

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
  assert.equal(restored.volumeMl, 1000);
  assert.deepEqual(restored.touchChannels, [1]);
});
