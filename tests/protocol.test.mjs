import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFirmwareMessage as parse, decodeFirmwareMessage, BLE_PROTOCOL } from '../assets/js/ble/protocol.js';
import { expectedReply, createCommandQueue } from '../assets/js/ble/commands.js';
test('free calibration sample fits one BLE notification and matches its request', () => {
  const message = parse('CP 0967 3110 3200 00');
  assert.equal(message.filtered,785);
  assert.equal(message.baseline,800);
  assert.ok(expectedReply('CAL READ 150 7',message));
  assert.ok(!expectedReply('CAL READ 150 6',message));
  assert.ok(expectedReply('CAL FREE 128',parse('OK CAL FREE')));
});

test('legacy protocol, UUIDs and maximum packet sizes remain compatible', () => {
  assert.equal(BLE_PROTOCOL.serviceUuid, 'baea0001-4f67-4f64-9b8d-773e7c341001');
  assert.equal(parse('11 touched').channel, 11);
  assert.equal(parse('0 released').touched, false);
  assert.equal(parse('STATE 0xFFF').mask, 4095);
  assert.equal(parse('A,-2000,0,2000').unit, 'mg');
  assert.equal(parse('PONG').type, 'pong');
  assert.equal(parse('LED DRY RUN').type, 'status');
  assert.equal(BLE_PROTOCOL.maxCommandBytes, 64);
  assert.equal(parse('OK LED FX').type, 'command-response');
  assert.equal(parse('ERR LED EFFECT').type, 'firmware-error');
});
test('raw frames, device IDs, volume, quality, calibration and event times', () => {
  assert.equal(parse('ID ABCDEF123456').id, 'ABCDEF123456');
  assert.equal(parse('F,FFFFFFFF').timestampMs, 0xffffffff);
  assert.equal(parse('R,11,750,800,1').delta, 50);
  assert.deepEqual(
    (({ type, channel, delta, fluctuation }) => ({ type, channel, delta, fluctuation }))(parse('D,11,-20,4')),
    { type: 'raw-diagnostic', channel: 11, delta: -20, fluctuation: 4 },
  );
  assert.equal(parse('V,1000,100,1').stale, true);
  assert.equal(parse('Q CAL_REQUIRED').quality, 'CAL_REQUIRED');
  assert.equal(parse('CAL FULL 600').capacityMl, 600);
  assert.equal(parse('CAL FULL 1001').capacityMl, undefined);
  assert.equal(parse('CAL DRY READY').type, 'calibration');
  assert.equal(parse('MOTION X -630').type, 'status');
  assert.equal(parse('MOTION READY').type, 'status');
  assert.equal(parse('MOTION UNSET').type, 'status');
  assert.equal(parse('OK MOTION').type, 'command-response');
  assert.equal(parse('CAL POINT 1000').volumeMl, 1000);
  assert.equal(parse('E,FFFFFFFF,U,1000').kind, 'removal');
  assert.equal(parse('T,FFFFFFFF,00000000').epochSeconds, null);
  assert.equal(parse('ERR CAL MODEL').type, 'firmware-error');
});
test('malformed, oversized and out-of-range packets are rejected', () => {
  for (const text of ['', '12 touched', 'STATE 0xFFFF', 'R,12,4,8,1', 'R,0,1024,800,0', 'D,12,0,0', 'D,0,-1024,0', 'V,1001,5,0', 'T,00000000,00000000', 'E,00000001,R,0', 'A,2001,0,0', 'PONG\n', 'x'.repeat(21)]) {
    assert.equal(parse(text).type, 'invalid', text);
  }
  assert.equal(decodeFirmwareMessage(new DataView(new Uint8Array([0xff]).buffer)).type, 'invalid');
  const bytes = new TextEncoder().encode('_PONG_');
  assert.equal(decodeFirmwareMessage(new DataView(bytes.buffer, 1, 4)).type, 'pong');
});
test('command confirmations match the requested operation', () => {
  assert.equal(expectedReply('LED OFF', parse('OK LED RGB')), false);
  assert.equal(expectedReply('LED OFF', parse('OK LED OFF')), true);
  assert.equal(expectedReply('LED FX RAINBOW 60866e 00aaff 30 100 1 0', parse('OK LED FX')), true);
  assert.equal(expectedReply('RAW INTERVAL 1000', parse('OK RAW 1000')), true);
  assert.equal(expectedReply('CAL POINT 200', parse('OK CAL POINT')), true);
  assert.equal(expectedReply('FILTER MEDIAN 5', parse('OK FILTER MEDIAN')), true);
  assert.equal(expectedReply('TOUCH 12 6', parse('OK TOUCH')), true);
  assert.equal(expectedReply('MOTION ALIGN 630 -590 510', parse('OK MOTION')), true);
  assert.equal(expectedReply('PING', parse('ERR EVENT BUFFER')), false);
});
test('commands serialize, reject write failures and cancel on disconnect', async () => {
  let queue;
  const sent=[];
  const ble = { isConnected: () => true, writeCommand: async command => { sent.push(command); setTimeout(() => queue.handle(parse(command === 'PING' ? 'PONG' : 'OK LED OFF')), 1); } };
  queue = createCommandQueue(ble, 100);
  await Promise.all([queue.send('PING'), queue.send('LED OFF')]);
  assert.deepEqual(sent, ['PING','LED OFF']);
  const failing = createCommandQueue({ isConnected: () => true, writeCommand: async () => { throw new Error('write failed'); } }, 30);
  await assert.rejects(failing.send('PING'), /write failed/);
  const pending = createCommandQueue({ isConnected: () => true, writeCommand: async () => {} }, 100);
  const first = pending.send('PING'); const second = pending.send('LED OFF');
  await new Promise(resolve => setTimeout(resolve, 1)); pending.disconnect();
  await assert.rejects(first, /getrennt/); await assert.rejects(second, /getrennt/);
});
