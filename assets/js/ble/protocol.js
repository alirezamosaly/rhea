import { BLE_PROTOCOL } from "./constants.js";
import { parseLightStatus } from './lights.js';
export { BLE_PROTOCOL } from "./constants.js";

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

  const light = parseLightStatus(text);
  if (light) return light;
  const mpr = /^MPR (\d{1,2}) ([1-7]) ([0-9A-F]{4})$/.exec(text);
  if (mpr && +mpr[1] >= 1 && +mpr[1] <= 63)
    return { type: 'mpr-config', cdc: +mpr[1], cdtUs: 0.5 * 2 ** (+mpr[2] - 1), oor: mpr[3], text };
  const adc = /^D (\d{1,2}) (\d{1,4}) (\d{1,4}) (\d{1,4})$/.exec(text);
  if (adc && +adc[1] < 12 && +adc[2] <= 1023 && +adc[3] <= 1023 && +adc[4] <= 1020)
    return { type: 'mpr-channel', channel: +adc[1], values: { adc: +adc[2], mean: +adc[3], baseline: +adc[4] }, text };
  const ref = /^REF (\d{1,2}) (-1|\d{1,4}) (-1|\d{1,4})$/.exec(text);
  if (ref && +ref[1] < 12 && +ref[2] <= 1023 && +ref[3] <= 1023)
    return { type: 'mpr-channel', channel: +ref[1], values: { air: +ref[2] < 0 ? null : +ref[2], water: +ref[3] < 0 ? null : +ref[3] }, text };
  const indicator = /^W (\d{1,2}) (-?\d+\.\d{2}) (\d\.\d{2})$/.exec(text);
  if (indicator && +indicator[1] < 12 && +indicator[3] <= 1)
    return { type: 'mpr-channel', channel: +indicator[1], values: { indicator: +indicator[2], display: +indicator[3] }, text };
  const unavailable = /^(ADC|W) (\d{1,2}) (INVALID|NOREF)$/.exec(text);
  if (unavailable && +unavailable[2] < 12) {
    const values = unavailable[1] === 'ADC' ? { adc: null, mean: null, baseline: null, indicator: null, display: null }
      : { indicator: unavailable[3] === 'INVALID' ? 'Ungültig' : 'Referenz fehlt / zu schwach', display: null };
    return { type: 'mpr-channel', channel: +unavailable[2], values, text };
  }
  const id = /^ID ([0-9A-F]{12})$/i.exec(text);
  if (id) return { type: "device-id", id: id[1].toUpperCase(), text };
  const frame = /^F,([0-9A-F]{8})$/i.exec(text);
  if (frame) return { type: "frame", timestampMs: parseInt(frame[1], 16), text };
  const raw = /^R,(\d{1,2}),(\d{1,4}),(\d{1,4}),([01])$/.exec(text);
  if (raw) {
    const [channel, filtered, baseline, touched] = raw.slice(1).map(Number);
    if (channel < BLE_PROTOCOL.touchChannelCount && filtered <= 1023 && baseline <= 1020) {
      return { type: "raw", channel, filtered, baseline, delta: baseline-filtered, touched: Boolean(touched), text };
    }
    return { type: "invalid", error: "Rohwerte außerhalb des MPR121-Messbereichs." };
  }
  const diagnostic = /^D,(\d{1,2}),(-?\d{1,4}),(\d{1,4})$/.exec(text);
  if (diagnostic) {
    const [channel, delta, fluctuation] = diagnostic.slice(1).map(Number);
    if (channel < BLE_PROTOCOL.touchChannelCount && Math.abs(delta) <= 1023 && fluctuation <= 1023) {
      return { type: "raw-diagnostic", channel, delta, fluctuation, text };
    }
    return { type: "invalid", error: "Elektrodendiagnose außerhalb des Messbereichs." };
  }
  const volume = /^V,(\d{1,4}),(\d{1,4}),([01])$/.exec(text);
  if (volume && Number(volume[1]) <= 1000 && Number(volume[2]) <= 1000) {
    return { type: "volume", volumeMl: Number(volume[1]), uncertaintyMl: Number(volume[2]), stale: volume[3] === "1", text };
  }
  if (text === "V UNKNOWN") return { type: "volume", volumeMl: null, stale: true, text };
  const quality = /^Q (ESTIMATED|UNSTABLE|UNKNOWN|SENSOR_ERROR|CAL_REQUIRED)$/.exec(text);
  if (quality) return { type: "quality", quality: quality[1], text };
  const event = /^E,([0-9A-F]{8}),([UR]),(\d{1,4})$/i.exec(text);
  if (event && parseInt(event[1], 16) > 0 && Number(event[3]) > 0 && Number(event[3]) <= 1000) {
    return { type: "bottle-event", id: event[1].toUpperCase(), kind: event[2].toUpperCase() === "U" ? "removal" : "refill", amountMl: Number(event[3]), text };
  }
  const time = /^T,([0-9A-F]{8}),([0-9A-F]{8})$/i.exec(text);
  if (time && parseInt(time[1], 16) > 0) {
    const seconds = parseInt(time[2], 16);
    if (!seconds || seconds >= 1577836800 && seconds <= 4102444800) {
      return { type: "event-time", id: time[1].toUpperCase(), epochSeconds: seconds || null, text };
    }
  }
  const point = /^CAL POINT (\d{1,4})$/.exec(text);
  if (point && Number(point[1]) <= 1000) return { type: "calibration-point", volumeMl: Number(point[1]), text };
  if (/^(CAL (READY|REQUIRED|CAPTURING|DRAFT|DRY (READY|REQUIRED)|WET (READY|REQUIRED))|CAL POINTS \d{1,2})$/.test(text)) return { type: "calibration", text };
  if (/^OK (CAL (START|POINT|ABORT|SAVE|RESET|VERIFY|DRY|WET)|MOTION|RAW (ON|OFF|\d+)|TIME|ZONE|GOAL|REMINDER|QUIET|PROGRESS|DRANK|ACK|SYNC|SAMPLE|MODEL|DEBOUNCE|TOUCH|FILTER (MEDIAN|AVERAGE))$/.test(text)) {
    return { type: "command-response", text };
  }
  if (/^ERR [A-Z0-9 .]+$/.test(text)) return { type: "firmware-error", text };
  if (/^MODEL (ANALOG|BINARY|COMBINED)$/.test(text)) return { type: 'status', text };
  if (/^LAYOUT (WARN|NO WARNING)$/.test(text)) return { type: 'status', text };
  if (/^(POSE [0-5]|PROTO 1\.1|STORE READY|WARN STORE RECOVERY|WARN VERIFY SENSOR|WARN EVENT GAP|MOTION UNSET|MOTION READY|MOTION [XYZ] -?\d{1,4}|TIME (SYNCED|UNKNOWN)|EVENTS \d+|GOAL \d+|REMINDER \d+|QUIET \d+ \d+|LED LIMIT \d+|RAW (ON|OFF) \d+|SAMPLE \d+|FILTER \d+ \d+|DEBOUNCE \d+|TOUCH \d+ \d+|HEAP \d+|MINHEAP \d+|UPTIME \d+)$/.test(text)) return { type: "status", text };
  if (/^(R,|D,|F,|V,|E,|T,|ID |Q |CAL POINT )/.test(text)) return { type: "invalid", error: "Ungültiges Datenpaket.", text };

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
  if (/^OK LED (OFF|RGB|BRIGHT|AUTO|FX|BASE|REMIND|MODE|TOUCH|TILT)$/.test(text)) return { type: "command-response", text };
  if (text === "ERR LED EFFECT") return { type: "firmware-error", text };
  if (KNOWN_ERROR.test(text)) return { type: "firmware-error", text };
  if (text === "RHEA TEST V3") return { type: "firmware", text };
  if (/^(MPR READY|MPR ERROR|LED HARDWARE ON|LED DRY RUN|MMA (OFF|READY|ERROR)|LED STATE (ON|OFF)|LED AUTO (ON|OFF))$/.test(text)) {
    return { type: "status", text };
  }
  if (/^(LED COUNT \d+|RGB \d+ \d+ \d+|BRIGHT \d+)$/.test(text)) {
    return { type: "status", text };
  }

  return { type: "unknown", text };
}
