import { Capacitor } from "@capacitor/core";
import { BleClient } from "@capacitor-community/bluetooth-le";
import { createBleSession } from "./session.js";
import { decodeFirmwareMessage } from "./protocol.js";

const platform = Capacitor.getPlatform();
const isBrowser = platform === "web";
const session = createBleSession(BleClient, async () => {
  if (isBrowser) {
    if (!globalThis.isSecureContext) {
      throw new Error("Web Bluetooth benötigt eine sichere Verbindung (HTTPS oder localhost).");
    }
    if (!("bluetooth" in navigator)) {
      throw new Error("Dieser Browser unterstützt Web Bluetooth nicht. Safari und installierte PWAs stellen BLE nicht automatisch bereit.");
    }
  }

  await BleClient.initialize({ androidNeverForLocation: true });

  if (!isBrowser && !(await BleClient.isEnabled())) {
    if (platform === "android") {
      await BleClient.requestEnable();
      if (await BleClient.isEnabled()) return;
    }
    throw new Error("Bluetooth ist ausgeschaltet. Aktiviere Bluetooth in den Geräteeinstellungen und versuche es erneut.");
  }
});

function platformInfo() {
  if (platform === "web") {
    if (!globalThis.isSecureContext) {
      return { platform, supported: false, message: "Browser: BLE benötigt HTTPS oder localhost." };
    }
    if (!("bluetooth" in navigator)) {
      return { platform, supported: false, message: "Browser: Web Bluetooth ist hier nicht verfügbar. Verwende eine unterstützte Chromium-Version oder die native App." };
    }
    return { platform, supported: true, message: "Bluetooth ist verfügbar. Lass die App während der Verbindung geöffnet." };
  }

  if (platform === "android") {
    return { platform, supported: true, message: "Android: native BLE-Verbindung; Berechtigungen werden bei Bedarf abgefragt." };
  }
  if (platform === "ios") {
    return { platform, supported: true, message: "iOS: native BLE-Verbindung auf einem echten Gerät; der Simulator unterstützt kein BLE." };
  }
  return { platform, supported: false, message: `BLE-Plattform nicht unterstützt: ${platform}.` };
}

window.RheaBle = Object.freeze({
  platformInfo,
  connect: async (handlers, rememberedId) => {
    const device = await session.connect({
      ...handlers,
      onValue: value => handlers.onMessage?.(decodeFirmwareMessage(value)),
    }, rememberedId);
    if (!session.isConnected()) {
      throw new Error("Bluetooth-Verbindung wurde während des Verbindungsaufbaus getrennt.");
    }
    return device;
  },
  disconnect: () => session.disconnect(),
  subscribeAcceleration: () => session.subscribeAcceleration(),
  subscribeRaw: () => session.subscribeRaw(),
  writeCommand: command => session.writeCommand(command),
  isConnected: () => session.isConnected(),
});
