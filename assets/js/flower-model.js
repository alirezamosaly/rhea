export const FLOWER_SKINS = [
  { id: 'daisy', label: 'Gänseblümchen', bloom: '#fff6e1', tip: '#dbbafb', face: '#ffdc72', petals: 10 },
  { id: 'sunflower', label: 'Sonnenblume', bloom: '#ffe57a', tip: '#f29732', face: '#d99b59', petals: 12 },
  { id: 'lotus', label: 'Neon-Lotus', bloom: '#f9a5ff', tip: '#a654df', face: '#ffc2ef', petals: 7, shape: 'pointed' },
  { id: 'icy', label: 'Frostblume', bloom: '#e1fdff', tip: '#59b9ef', face: '#aee8ff', petals: 6, shape: 'pointed' },
  { id: 'void', label: 'Nachtblüte', bloom: '#7267e1', tip: '#b097ff', face: '#d6c6ff', petals: 8 },
];

export const FLOWER_HATS = [
  { id: 'none', label: 'Ohne', icon: '' },
  { id: 'cowboy', label: 'Cowboyhut', icon: '🤠' },
  { id: 'wizard', label: 'Zauberhut', icon: '🧙' },
  { id: 'crown', label: 'Krone', icon: '👑' },
  { id: 'alien', label: 'UFO', icon: '🛸' },
  { id: 'duck', label: 'Badeente', icon: '🐤' },
];

const skinIds = new Set(FLOWER_SKINS.map(item => item.id));
const hatIds = new Set(FLOWER_HATS.map(item => item.id));
const baseFlower = { vitality: 62, skin: 'daisy', hat: 'none', dead: false, zombie: false, cat: false };

function normalizeFlower(flower, dead = false) {
  if (!flower || typeof flower !== 'object' || typeof flower.id !== 'string' || !flower.id ||
      typeof flower.name !== 'string' || !flower.name.trim()) return null;
  const vitality = Number(flower.vitality);
  return {
    ...baseFlower,
    id: flower.id.slice(0, 100),
    name: flower.name.trim().slice(0, 32),
    vitality: Number.isFinite(vitality) ? Math.max(0, Math.min(100, vitality)) : baseFlower.vitality,
    skin: skinIds.has(flower.skin) ? flower.skin : baseFlower.skin,
    hat: hatIds.has(flower.hat) ? flower.hat : baseFlower.hat,
    dead,
    zombie: flower.zombie === true,
    cat: flower.cat === true,
  };
}

export function createFlowerState(saved) {
  if (!saved || typeof saved !== 'object') return { active: null, history: [], duckFound: false };
  const history = Array.isArray(saved.history) ? saved.history.flatMap(item => {
    const flower = normalizeFlower(item, true);
    const diedAt = Number(item?.diedAt);
    return flower && Number.isFinite(diedAt) ? [{ ...flower, diedAt }] : [];
  }) : [];
  return {
    active: normalizeFlower(saved.active),
    history,
    duckFound: saved.duckFound === true,
  };
}

export function createFlower(name, id = globalThis.crypto?.randomUUID?.() ??
  `flower-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`) {
  return { ...baseFlower, id, name: name.trim().slice(0, 32) };
}

export function availableFlowerLooks(flowerState) {
  const deaths = flowerState.history.length;
  return { zombie: deaths >= 1, cat: deaths >= 9 || (deaths === 8 && Boolean(flowerState.active)) };
}

export function changeFlowerVitality(flowerState, delta, diedAt = Date.now()) {
  if (!flowerState.active || !Number.isFinite(delta)) return { flowerState, died: false };
  const vitality = Math.max(0, Math.min(100, flowerState.active.vitality + delta));
  if (vitality > 0) {
    return {
      flowerState: { ...flowerState, active: { ...flowerState.active, vitality } },
      died: false,
    };
  }
  return {
    flowerState: {
      ...flowerState,
      active: null,
      history: [...flowerState.history, { ...flowerState.active, vitality: 0, dead: true, diedAt }],
    },
    died: true,
  };
}
