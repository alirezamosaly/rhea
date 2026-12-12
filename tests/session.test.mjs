import test from 'node:test';
import assert from 'node:assert/strict';
import { createBleSession } from '../assets/js/ble/session.js';
import { BLE_PROTOCOL } from '../assets/js/ble/protocol.js';
function client() {
  const callbacks=new Map(), stopped=[], writes=[];
  let dropped;
  return { callbacks, stopped, writes,
    requestDevice: async () => ({ deviceId:'bottle', name:'RHEA' }),
    connect: async (id, callback) => { dropped=()=>callback(id); },
    disconnect: async () => {},
    startNotifications: async (id, service, uuid, callback) => callbacks.set(uuid,callback),
    stopNotifications: async (id,service,uuid) => { stopped.push(uuid); callbacks.delete(uuid); },
    write: async (...args) => { writes.push(args); },
    drop: () => dropped(),
  };
}
test('raw/acceleration subscriptions are optional, shared and removed on disconnect', async () => {
  const c=client(), session=createBleSession(c);
  await session.connect(); assert.equal(c.callbacks.size,1);
  await Promise.all([session.subscribeRaw(),session.subscribeRaw(),session.subscribeAcceleration()]);
  assert.equal(c.callbacks.size,3);
  await session.writeCommand('PING'); assert.equal(new TextDecoder().decode(c.writes[0][3]),'PING');
  await assert.rejects(session.writeCommand('A'.repeat(BLE_PROTOCOL.maxCommandBytes + 1)));
  await session.disconnect(); assert.equal(c.callbacks.size,0); assert.equal(session.isConnected(),false);
  assert.equal(c.stopped.length,3);
});

test('commands use the shared firmware limit and reject non-printable ASCII', async () => {
  const c=client(), session=createBleSession(c);
  await session.connect();
  for (const pattern of ['SOLID','RAINBOW','COLOR_WAVE','BREATHING','COMET','STATIC_GRADIENT','AURORA','PROGRESS']) {
    const command=`LED FX ${pattern} ffffff 123abc 255 255 1 100`;
    await session.writeCommand(command);
    assert.equal(new TextDecoder().decode(c.writes.at(-1)[3]),command);
  }
  await session.writeCommand('LED OFF');
  await session.writeCommand('A'.repeat(BLE_PROTOCOL.maxCommandBytes));
  const written=c.writes.length;
  for (const invalid of ['', 'A'.repeat(BLE_PROTOCOL.maxCommandBytes+1), 'LED OFF\n', 'LED\tOFF', 'LED ÖFF', 'LED\x7fOFF', null]) {
    await assert.rejects(session.writeCommand(invalid), /druckbaren ASCII/);
  }
  assert.equal(c.writes.length,written);
  await session.disconnect();
});
test('remembered reconnect uses granted device and restores optional notifications', async () => {
  const c = client(), session = createBleSession(c);
  await session.connect();
  await session.subscribeRaw();
  c.drop();
  c.requestDevice = () => assert.fail('Unexpected chooser');
  c.getDevices = async ids => ids.map(deviceId => ({deviceId}));
  const [a,b] = await Promise.all([session.connect({}, 'bottle'), session.connect({}, 'bottle')]);
  assert.equal(a,b);
  assert.deepEqual([...c.callbacks.keys()], [BLE_PROTOCOL.eventUuid, BLE_PROTOCOL.rawUuid]);
  await session.disconnect();
});
test('unexpected disconnect and reconnect ignore callbacks from the old session', async () => {
  const c=client(), session=createBleSession(c); let received=0, disconnects=0;
  await session.connect({ onValue:()=>received++, onDisconnect:()=>disconnects++ });
  const old=c.callbacks.get(BLE_PROTOCOL.eventUuid);
  c.drop(); assert.equal(disconnects,1); assert.equal(session.isConnected(),false);
  await session.connect({ onValue:()=>received++ });
  old(new DataView(new ArrayBuffer(1))); assert.equal(received,0);
  c.callbacks.get(BLE_PROTOCOL.eventUuid)(new DataView(new ArrayBuffer(1))); assert.equal(received,1);
  await session.disconnect();
});
test('cancellation while choosing a device never creates a late connection', async () => {
  const c=client(); let select, connections=0;
  c.requestDevice=()=>new Promise(resolve=>{select=resolve;}); c.connect=async()=>connections++;
  const session=createBleSession(c), pending=session.connect();
  await new Promise(resolve=>setTimeout(resolve,1)); await session.disconnect();
  select({deviceId:'bottle'}); await assert.rejects(pending,/getrennt/);
  assert.equal(connections,0); assert.equal(session.isConnected(),false);
});
test('disconnect during notification setup cleans up the late listener', async () => {
  const c=client(); let complete;
  c.startNotifications=()=>new Promise(resolve=>{complete=resolve;});
  const session=createBleSession(c), pending=session.connect();
  await new Promise(resolve=>setTimeout(resolve,1));
  const stopping=session.disconnect(); complete();
  await assert.rejects(pending,/getrennt/); await stopping;
  assert.equal(c.stopped.includes(BLE_PROTOCOL.eventUuid),true);
});
