const KEY = 'rhea-device-events-v1';
const MAX_EVENTS = 10000;

export function eventKey(deviceId, id) { return `${deviceId}:${id}`; }
export function validEvent(event) {
  return event && /^[0-9A-F]{12}$/.test(event.deviceId) && /^[0-9A-F]{8}$/.test(event.id) && event.id !== '00000000' &&
    ['removal', 'refill'].includes(event.kind) && Number.isInteger(event.amountMl) && event.amountMl > 0 && event.amountMl <= 1000 &&
    (event.epochSeconds === null || Number.isInteger(event.epochSeconds) && event.epochSeconds >= 1577836800 && event.epochSeconds <= 4102444800);
}
export function createDeviceStore(storage) {
  function load() {
    const raw = storage.getItem(KEY);
    if (!raw) return [];
    const saved = JSON.parse(raw);
    if (saved.version !== 1 || !Array.isArray(saved.events) || saved.events.length > MAX_EVENTS || saved.events.some(event => !validEvent(event) || !['pending','drink','discarded','refill'].includes(event.resolution)) || new Set(saved.events.map(event => eventKey(event.deviceId,event.id))).size !== saved.events.length) {
      throw new Error('Gespeicherte Flaschenereignisse sind beschädigt. Bitte vor weiteren Änderungen sichern.');
    }
    return saved.events;
  }
  function put(event) {
    if (!validEvent(event)) throw new Error('Ungültiges Flaschenereignis.');
    const events = load();
    const previous = events.find(item => eventKey(item.deviceId, item.id) === eventKey(event.deviceId, event.id));
    if (previous) {
      if (previous.kind !== event.kind || previous.amountMl !== event.amountMl || previous.epochSeconds !== event.epochSeconds) {
        throw new Error('Widersprüchliche Ereignis-ID; Synchronisierung gestoppt.');
      }
      return previous;
    }
    if (events.length >= MAX_EVENTS) throw new Error('Lokaler Ereignisspeicher ist voll. Exportiere deine Daten.');
    const stored = { ...event, resolution: event.kind === 'refill' ? 'refill' : 'pending' };
    events.push(stored);
    storage.setItem(KEY, JSON.stringify({ version: 1, events }));
    return stored;
  }
  function resolve(deviceId, id, resolution) {
    if (!['drink', 'discarded'].includes(resolution)) throw new Error('Ungültige Bestätigung.');
    const events = load();
    const event = events.find(item => item.deviceId === deviceId && item.id === id);
    if (!event || event.kind !== 'removal') throw new Error('Wasserentnahme nicht gefunden.');
    event.resolution = resolution;
    storage.setItem(KEY, JSON.stringify({ version: 1, events }));
  }
  return { load, put, resolve };
}
