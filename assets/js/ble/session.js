import { BLE_PROTOCOL } from './protocol.js';

export function createBleSession(client, prepare = async () => {}) {
  let deviceId = null, connectPromise = null, generation = 0;
  let cleanupPromise = Promise.resolve();
  let handlers = {};
  const subscriptions = new Map();
  let resumeSubscriptions = [];
  let lastDevice = null;
  const interrupted = () => new Error('Bluetooth-Verbindung wurde getrennt.');
  function connectedDevice() {
    if (!deviceId) throw new Error('Keine RHEA-Flasche verbunden.');
    return deviceId;
  }
  function subscribe(uuid, token = generation) {
    const id = connectedDevice();
    if (subscriptions.has(uuid)) return subscriptions.get(uuid);
    const task = Promise.resolve().then(() => client.startNotifications(id, BLE_PROTOCOL.serviceUuid, uuid, value => {
      if (deviceId === id && generation === token) handlers.onValue?.(value);
    })).then(() => {
      if (deviceId !== id || generation !== token) throw interrupted();
    });
    subscriptions.set(uuid, task);
    task.catch(() => { if (subscriptions.get(uuid) === task) subscriptions.delete(uuid); });
    return task;
  }
  async function stop(id, records, disconnectDevice) {
    const errors = [];
    await Promise.allSettled(records.map(([, task]) => task));
    for (const [uuid] of records) {
      try { await client.stopNotifications(id, BLE_PROTOCOL.serviceUuid, uuid); }
      catch (error) { errors.push(error); }
    }
    if (disconnectDevice) {
      try { await client.disconnect(id); } catch (error) { errors.push(error); }
    }
    if (errors.length) throw new AggregateError(errors, 'BLE-Verbindung konnte nicht vollstaendig bereinigt werden.');
  }
  function lost(id, token) {
    if (deviceId !== id || generation !== token) return;
    const records = [...subscriptions];
    resumeSubscriptions = records.map(([uuid]) => uuid);
    deviceId = null; generation++; subscriptions.clear();
    const listeners = handlers;
    cleanupPromise = stop(id, records, false).catch(error => {
      if (listeners.onCleanupError) listeners.onCleanupError(error); else console.error(error);
    });
    listeners.onDisconnect?.();
  }
  function connect(nextHandlers = {}, rememberedId = null) {
    if (connectPromise) return connectPromise;
    if (deviceId) return Promise.reject(new Error('Es besteht bereits eine BLE-Verbindung.'));
    handlers = nextHandlers;
    const token = ++generation;
    connectPromise = (async () => {
      let id = null;
      try {
        await cleanupPromise; await prepare();
        if (generation !== token) throw interrupted();
        const device = rememberedId
          ? (lastDevice?.deviceId === rememberedId ? lastDevice :
            (await client.getDevices([rememberedId])).find(item => item.deviceId === rememberedId))
          : await client.requestDevice({ services: [BLE_PROTOCOL.serviceUuid] });
        if (!device) throw new Error('Keine Berechtigung für die gespeicherte Flasche.');
        if (generation !== token) throw interrupted();
        id = device.deviceId; deviceId = id;
        await client.connect(id, disconnectedId => lost(disconnectedId, token));
        if (generation !== token || deviceId !== id) {
          await client.disconnect(id); throw interrupted();
        }
        await subscribe(BLE_PROTOCOL.eventUuid, token);
        if (rememberedId) {
          for (const uuid of resumeSubscriptions) await subscribe(uuid, token);
        }
        resumeSubscriptions = [];
        if (generation !== token || deviceId !== id) throw interrupted();
        lastDevice = device;
        return device;
      } catch (error) {
        if (id && deviceId === id) {
          try { await disconnect(); }
          catch (cleanupError) { throw new AggregateError([error, cleanupError], 'BLE-Aufbau und Bereinigung fehlgeschlagen.'); }
        }
        throw error;
      }
    })().finally(() => { connectPromise = null; });
    return connectPromise;
  }
  async function disconnect() {
    generation++;
    const id = deviceId;
    if (!id) { await cleanupPromise; return; }
    const records = [...subscriptions];
    deviceId = null; subscriptions.clear();
    const task = stop(id, records, true);
    cleanupPromise = task.catch(() => {});
    await task;
  }
  async function writeCommand(command) {
    const id = connectedDevice();
    if (typeof command !== 'string' || !/^[\x20-\x7e]+$/.test(command) || command.length > BLE_PROTOCOL.maxCommandBytes) {
      throw new Error(`RHEA-Befehle muessen aus 1 bis ${BLE_PROTOCOL.maxCommandBytes} druckbaren ASCII-Zeichen bestehen.`);
    }
    const bytes = new TextEncoder().encode(command);
    await client.write(id, BLE_PROTOCOL.serviceUuid, BLE_PROTOCOL.commandUuid, new DataView(bytes.buffer));
  }
  return Object.freeze({ connect, disconnect, writeCommand,
    subscribeAcceleration: () => subscribe(BLE_PROTOCOL.accelerationUuid),
    subscribeRaw: () => subscribe(BLE_PROTOCOL.rawUuid),
    isConnected: () => deviceId !== null,
  });
}
