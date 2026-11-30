export const BLE_PROTOCOL = Object.freeze({
  version: "1.0",
  firmwareLabel: "RHEA TEST V3",
  serviceUuid: "baea0001-4f67-4f64-9b8d-773e7c341001",
  eventUuid: "baea0002-4f67-4f64-9b8d-773e7c341001",
  commandUuid: "baea0003-4f67-4f64-9b8d-773e7c341001",
  accelerationUuid: "baea0004-4f67-4f64-9b8d-773e7c341001",
  eventProperties: Object.freeze(["read", "notify"]),
  commandProperties: Object.freeze(["write"]),
  accelerationProperties: Object.freeze(["read", "notify"]),
  touchChannelCount: 12,
  maxMessageBytes: 20,
  accelerationUnit: "mg",
});

const TOUCH_EVENT = /^(1[01]|[0-9]) (touched|released)$/;
const ACCELERATION_EVENT = /^A,(-?\d+),(-?\d+),(-?\d+)$/;
const KNOWN_ERROR = /^ERR (RANGE 0\.\.255|COMMAND|COMMAND QUEUE|COMMAND FORMAT|EVENT OVERFLOW)$/;

export function decodeFirmwareMessage(value) {
  if (!(value instanceof DataView)) {
    return { type: "invalid", error: "BLE-Nutzdaten sind kein DataView." };
  }

  try {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return parseFirmwareMessage(text);
  } catch {
    return { type: "invalid", error: "BLE-Nachricht enthält ungültiges UTF-8." };
  }
}

export function parseFirmwareMessage(text) {
  if (typeof text !== "string" || text.length === 0) {
    return { type: "invalid", error: "Nachricht muss ein nicht leerer Text sein." };
  }

  const byteLength = new TextEncoder().encode(text).length;
  if (byteLength > BLE_PROTOCOL.maxMessageBytes) {
    return { type: "invalid", error: `Nachricht überschreitet ${BLE_PROTOCOL.maxMessageBytes} UTF-8-Bytes.` };
  }
  if (!/^[\x20-\x7e]+$/.test(text)) {
    return { type: "invalid", error: "Das RHEA-Protokoll verwendet druckbares ASCII ohne Zeilenende." };
  }

  const touch = TOUCH_EVENT.exec(text);
  if (touch) {
    return {
      type: "touch",
      channel: Number(touch[1]),
      touched: touch[2] === "touched",
      text,
    };
  }
  if (/^\d+ /.test(text)) {
    return { type: "invalid", error: "Touchkanal liegt außerhalb des Bereichs 0 bis 11." };
  }

  const state = /^STATE 0x([0-9A-F]{3})$/i.exec(text);
  if (state) {
    const mask = Number.parseInt(state[1], 16);
    return mask <= 0x0fff
      ? { type: "state", mask, text }
      : { type: "invalid", error: "Zustandsmaske liegt außerhalb der zwölf MPR121-Kanäle." };
  }
  if (text.startsWith("STATE ")) {
    return { type: "invalid", error: "Ungültiges Format der Touchzustandsmaske." };
  }

  const acceleration = ACCELERATION_EVENT.exec(text);
  if (acceleration) {
    const [x, y, z] = acceleration.slice(1).map(Number);
    if ([x, y, z].some(axis => !Number.isInteger(axis) || axis < -2000 || axis > 2000)) {
      return { type: "invalid", error: "Beschleunigungswerte müssen zwischen -2000 und 2000 mg liegen." };
    }
    return { type: "acceleration", x, y, z, unit: BLE_PROTOCOL.accelerationUnit, text };
  }
  if (text.startsWith("A,")) {
    return { type: "invalid", error: "Ungültiges Format der MMA8451-Beschleunigungswerte." };
  }

  if (text === "PONG") return { type: "pong", text };
  if (/^OK LED (OFF|RGB|BRIGHT)$/.test(text)) return { type: "command-response", text };
  if (KNOWN_ERROR.test(text)) return { type: "firmware-error", text };
  if (text === "RHEA TEST V3") return { type: "firmware", text };
  if (/^(MPR READY|MPR ERROR|LED HARDWARE ON|LED DRY RUN|MMA (OFF|READY|ERROR)|LED STATE (ON|OFF))$/.test(text)) {
    return { type: "status", text };
  }
  if (/^(LED COUNT \d+|RGB \d+ \d+ \d+|BRIGHT \d+)$/.test(text)) {
    return { type: "status", text };
  }

  return { type: "unknown", text };
}
