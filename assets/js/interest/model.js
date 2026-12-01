export const STATS_COLLECTION = 'rheaInterestStats';
export const ENTRIES_COLLECTION = 'rheaInterestEntries';
export function validCount(data) {
  return data?.schemaVersion === 1 && Number.isSafeInteger(data.count) && data.count >= 0;
}
export function interestChange({ active, count }, desired) {
  if (typeof desired !== 'boolean' || !Number.isSafeInteger(count) || count < 0) throw new Error('interest/invalid-counter');
  const delta = Number(desired) - Number(active);
  if (!Number.isSafeInteger(count+delta) || count+delta < 0) throw new Error('interest/invalid-counter');
  return { active: desired, changed: delta !== 0, count: count+delta };
}
export function interestError(error) {
  const code = error?.code || error?.message || '';
  if (/nonanonymous-session/.test(code)) return 'Ein verknüpftes Benutzerkonto wird hier nicht gelöscht. Bitte kontaktiere das Projektteam.';
  if (/operation-not-allowed|admin-restricted-operation/.test(code)) return 'Die anonyme Anmeldung ist noch nicht freigeschaltet. Bitte später erneut versuchen.';
  if (/permission-denied|unauthorized-domain|app-check/.test(code)) return 'Die Interessenfunktion ist derzeit nicht freigeschaltet. Dein Interesse wurde nicht bestätigt.';
  if (/missing-counter|invalid-counter/.test(code)) return 'Der öffentliche Zähler ist noch nicht korrekt eingerichtet.';
  if (/storage|persistence/.test(code)) return 'Die anonyme Kennung konnte nicht gespeichert werden. Prüfe bitte die Browsereinstellungen.';
  if (/network|unavailable|offline|deadline|aborted/.test(code)) return 'Keine verlässliche Verbindung. Bitte erneut versuchen, sobald du online bist.';
  if (/too-many-requests|resource-exhausted|quota/.test(code)) return 'Die Interessenfunktion ist vorübergehend ausgelastet. Bitte später erneut versuchen.';
  return 'Das hat nicht geklappt. Dein Interesse wurde nicht bestätigt. Bitte erneut versuchen.';
}
