export const MAX_SAMPLES = 12000;
export function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  // Spreadsheet programs must not execute a session label as a formula.
  if (/^[=+@\-\t\r]/.test(text) && !Number.isFinite(value)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function toCsv(rows) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  return '\uFEFF' + [keys.map(csvCell).join(','), ...rows.map(row => keys.map(key => csvCell(row[key])).join(','))].join('\r\n') + '\r\n';
}
export function toTextLog(entries, exportedAt = new Date().toISOString()) {
  const lines = [
    'RHEA BLE-Protokoll',
    `Exportiert: ${exportedAt}`,
    `Einträge: ${entries.length}`,
    '',
    ...entries.map(entry => `${entry.timestamp} [${entry.source}]${entry.tone ? ` [${entry.tone}]` : ''} ${entry.message}`),
  ];
  return `${lines.join('\n')}\n`;
}
export function download(name, content, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function createRecorder() {
  const samples = [];
  let active = false;
  return {
    start() { active = true; },
    stop() { active = false; },
    clear() { samples.length = 0; },
    get active() { return active; },
    get count() { return samples.length; },
    add(sample) {
      if (!active) return true;
      if (samples.length >= MAX_SAMPLES) { active = false; return false; }
      samples.push(Object.freeze({ ...sample })); return true;
    },
    csv: () => toCsv(samples),
  };
}
