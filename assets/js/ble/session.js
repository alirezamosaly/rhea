import { BLE_PROTOCOL } from "./protocol.js";

export function createBleSession(client, prepare = async () => {}) {
  let deviceId = null;
  let connectPromise = null;
  let cleanupPromise = Promise.resolve();
  let disconnecting = false;
  let generation = 0;
  let handlers = {};
  const subscriptions = new Set();

  function connectedDevice() {
    if (!deviceId) throw new Error("Keine RHEA-Flasche verbunden.");
    return deviceId;
  }

  async function subscribe(characteristicUuid, token) {
    const id = connectedDevice();
    if (subscriptions.has(characteristicUuid)) return;
    subscriptions.add(characteristicUuid);

    try {
      await client.startNotifications(id, BLE_PROTOCOL.serviceUuid, characteristicUuid, value => {
        if (deviceId === id && generation === token && handlers.onValue) {
          handlers.onValue(value);
        }
      });
    } catch (error) {
      subscriptions.delete(characteristicUuid);
      throw error;
    }
  }

  function connect(nextHandlers = {}) {
    if (connectPromise) return connectPromise;
    if (deviceId) return Promise.reject(new Error("Es besteht bereits eine BLE-Verbindung."));
    handlers = nextHandlers;
    const token = ++generation;
    connectPromise = connectDevice(token).finally(() => {
      connectPromise = null;
    });
    return connectPromise;
  }

  async function connectDevice(token) {
    let selectedDevice;
    try {
      await cleanupPromise;
      await prepare();
      selectedDevice = await client.requestDevice({
        services: [BLE_PROTOCOL.serviceUuid],
        optionalServices: [BLE_PROTOCOL.accelerationUuid],
      });
      deviceId = selectedDevice.deviceId;
      await client.connect(deviceId, disconnectedDevice => {
        if (generation !== token || deviceId !== disconnectedDevice) return;
        const staleSubscriptions = [...subscriptions];
        deviceId = null;
        subscriptions.clear();
        generation++;
        if (!disconnecting) {
          const disconnectedHandlers = handlers;
          cleanupPromise = stopNotifications(disconnectedDevice, staleSubscriptions).then(errors => {
            if (!errors.length) return;
            const error = new AggregateError(errors, "BLE-Listener konnten nach der Trennung nicht vollständig entfernt werden.");
            if (disconnectedHandlers.onCleanupError) disconnectedHandlers.onCleanupError(error);
            else console.error("RHEA BLE-Listener konnten nach der Trennung nicht vollständig entfernt werden.", error);
          });
        }
        if (handlers.onDisconnect) handlers.onDisconnect();
      });
      await subscribe(BLE_PROTOCOL.eventUuid, token);
      if (deviceId !== selectedDevice.deviceId || generation !== token) {
        throw new Error("Bluetooth-Verbindung wurde während des Verbindungsaufbaus getrennt.");
      }
      return selectedDevice;
    } catch (error) {
      if (deviceId && selectedDevice) {
        try {
          await disconnect();
        } catch (cleanupError) {
          throw new AggregateError([error, cleanupError], "BLE-Verbindung fehlgeschlagen und konnte nicht vollständig bereinigt werden.");
        }
      }
      throw error;
    }
  }

  async function subscribeAcceleration() {
    if (!deviceId) throw new Error("Keine RHEA-Flasche verbunden.");
    await subscribe(BLE_PROTOCOL.accelerationUuid, generation);
  }

  async function writeCommand(command) {
    const id = connectedDevice();
    if (typeof command !== "string" || !/^[\x20-\x7e]{1,39}$/.test(command)) {
      throw new Error("RHEA-Befehle müssen aus 1 bis 39 druckbaren ASCII-Zeichen bestehen.");
    }
    const bytes = new TextEncoder().encode(command);
    await client.write(
      id,
      BLE_PROTOCOL.serviceUuid,
      BLE_PROTOCOL.commandUuid,
      new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    );
  }

  async function disconnect() {
    const id = deviceId;
    if (!id) return;
    disconnecting = true;
    const currentSubscriptions = [...subscriptions];
    const errors = [];

    try {
      errors.push(...await stopNotifications(id, currentSubscriptions));
      subscriptions.clear();
      try {
        await client.disconnect(id);
      } catch (error) {
        errors.push(error);
      }
    } finally {
      if (deviceId === id) {
        generation++;
        deviceId = null;
        subscriptions.clear();
      }
      disconnecting = false;
    }

    if (errors.length) {
      throw new AggregateError(errors, "Die BLE-Verbindung oder ihre Notifications konnten nicht vollständig beendet werden.");
    }
  }

  async function stopNotifications(id, characteristicUuids) {
    const errors = [];
    for (const characteristicUuid of characteristicUuids) {
      try {
        await client.stopNotifications(id, BLE_PROTOCOL.serviceUuid, characteristicUuid);
      } catch (error) {
        errors.push(error);
      }
    }
    return errors;
  }

  return Object.freeze({
    connect,
    disconnect,
    subscribeAcceleration,
    writeCommand,
    isConnected: () => deviceId !== null,
  });
}
