export function todayKey(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
export function dayTotal(data, key) {
  return data.drinks.reduce((sum, item) => sum + (item.date === key && item.source !== 'demo' ? item.amount : 0), 0);
}
export function daysBetween(first, second) {
  return Math.round((Date.parse(`${second}T12:00:00Z`) - Date.parse(`${first}T12:00:00Z`)) / 86400000);
}
export function migrateHydration(saved) {
  if (!saved || typeof saved !== 'object') return {};
  return {
    ...saved,
    reminderEnabled: saved.reminderEnabled === true,
    reminderFrequency: [60, 90, 120].includes(saved.reminderFrequency) ? saved.reminderFrequency : 60,
    flowerEnabled: saved.flowerEnabled !== false,
    // The old application used source=bottle only for its manual demo button.
    drinks: Array.isArray(saved.drinks) ? saved.drinks.filter(item => item &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) && Number.isFinite(item.amount) && item.amount > 0 &&
      typeof item.time === 'string' && Number.isFinite(Date.parse(item.time)))
      .map(item => ({ ...item, source: item.source === 'bottle' ? 'demo' : item.source })) : [],
    processedDeviceEvents: Array.isArray(saved.processedDeviceEvents)
      ? saved.processedDeviceEvents.filter(key => /^[0-9A-F]{12}:[0-9A-F]{8}$/.test(key)) : [],
  };
}
export function mergeBottleDrink(data, event, time, amount) {
  if (!event || !/^[0-9A-F]{12}$/.test(event.deviceId) || !/^[0-9A-F]{8}$/.test(event.id) || event.kind !== 'removal') throw new Error('Ungültige Wasserentnahme.');
  if (!Number.isInteger(amount) || amount <= 0 || amount > 1000) throw new Error('Bitte eine Trinkmenge von 1 bis 1.000 ml wählen.');
  const date = new Date(time);
  if (!time || !Number.isFinite(date.getTime()) || date.getTime() > Date.now()+60000) throw new Error('Bitte den tatsächlichen Zeitpunkt auswählen.');
  const key = `${event.deviceId}:${event.id}`;
  if (data.processedDeviceEvents?.includes(key)) return data;
  return {
    ...data,
    processedDeviceEvents: [...(data.processedDeviceEvents || []), key],
    drinks: [...data.drinks, { amount, date: todayKey(date), time: date.toISOString(), source: 'sensor-confirmed', eventKey: key }],
  };
}
