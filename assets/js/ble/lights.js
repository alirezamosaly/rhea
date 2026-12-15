export const LIGHT_PATTERNS = ['SOLID', 'RAINBOW', 'COLOR_WAVE', 'BREATHING', 'COMET', 'STATIC_GRADIENT', 'AURORA', 'PROGRESS'];

export function lightCommand(target, profile) {
  if (!['BASE', 'REMIND'].includes(target) || !LIGHT_PATTERNS.includes(profile.pattern) ||
      ![profile.primary, profile.secondary].every(color => /^#[0-9a-f]{6}$/i.test(color)) ||
      ![[profile.brightness,0,255],[profile.speed,1,255],[profile.direction,0,1],[profile.progress,0,100]]
        .every(([value,min,max]) => /^\d{1,3}$/.test(String(value)) && Number(value)>=min && Number(value)<=max)) {
    throw new Error('Ungültige Lichteinstellungen.');
  }
  return `LED ${target} ${profile.pattern} ${profile.primary.slice(1)} ${profile.secondary.slice(1)} ${profile.brightness} ${profile.speed} ${profile.direction} ${profile.pattern === 'PROGRESS' ? profile.progress : 0}`;
}

export function parseLightStatus(text) {
  const mode = /^LED MODE (OFF|REMINDERS|CONTINUOUS)$/.exec(text);
  if (mode) return { type: 'light-mode', mode: mode[1], text };
  const tilt = /^LED TILT ([01])$/.exec(text);
  if (tilt) return { type: 'light-tilt', enabled: tilt[1] === '1', text };
  const touch = /^LED TOUCH ([01])$/.exec(text);
  if (touch) return { type: 'light-touch', enabled: touch[1] === '1', text };
  const sensor = /^LS ([TH]) ([0-9a-f]{6}) (\d{1,3})$/i.exec(text);
  if (sensor && Number(sensor[3]) <= 255) return { type: 'sensor-light', target: sensor[1].toUpperCase(), color: `#${sensor[2]}`, brightness: sensor[3], text };
  const config = /^LX ([BR]) ([0-7]) (\d{1,3}) (\d{1,3}) ([01]) (\d{1,3})$/.exec(text);
  if (config && Number(config[3])<=255 && Number(config[4])>=1 && Number(config[4])<=255 && Number(config[6])<=100) {
    return { type: 'light-profile', target: config[1], profile: { pattern: LIGHT_PATTERNS[Number(config[2])], brightness: config[3], speed: config[4], direction: config[5], progress: config[6] }, text };
  }
  const colors = /^LC ([BR]) ([0-9a-f]{6}) ([0-9a-f]{6})$/i.exec(text);
  if (colors) return { type: 'light-profile', target: colors[1].toUpperCase(), profile: { primary: `#${colors[2]}`, secondary: `#${colors[3]}` }, text };
  if (text === 'LED CONFIG 1') return { type: 'light-capability', text };
  if (/^(LX |LC |LED MODE |LED TOUCH |LED TILT |LED CONFIG )/.test(text)) return { type: 'invalid', error: 'Ungültige Lichteinstellungen.', text };
  return null;
}
