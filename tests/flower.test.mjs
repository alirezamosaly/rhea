import test from 'node:test';
import assert from 'node:assert/strict';
import {
  availableFlowerLooks,
  changeFlowerVitality,
  createFlower,
  createFlowerState,
} from '../assets/js/flower-model.js';

test('new flowers have independent identities and persisted state is safely normalized', () => {
  const first = createFlower('Rhea', 'flower-1');
  const second = createFlower('Rhea', 'flower-2');
  assert.notEqual(first.id, second.id);
  assert.equal(first.vitality, 62);
  assert.equal(createFlowerState({ duckFound: true }).duckFound, true);
  assert.deepEqual(createFlowerState({ active: { ...first, vitality: 140, skin: 'invalid' }, history: [] }).active, {
    ...first,
    vitality: 100,
    skin: 'daisy',
    dead: false,
  });
  assert.equal(createFlowerState({ active: { ...first, name: ' ' }, history: [] }).active, null);
});

test('vitality changes are capped and death is archived once', () => {
  let state = createFlowerState({ active: createFlower('Rhea', 'flower-1'), history: [] });
  state = changeFlowerVitality(state, 80).flowerState;
  assert.equal(state.active.vitality, 100);
  state = changeFlowerVitality(state, -23).flowerState;
  assert.equal(state.active.vitality, 77);
  state = changeFlowerVitality(state, -100, 1234).flowerState;
  assert.equal(state.active, null);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].diedAt, 1234);
  assert.equal(changeFlowerVitality(state, -23).flowerState, state);
  assert.equal(state.history.length, 1);
});

test('secret looks unlock after the intended death and respawn counts', () => {
  const history = count => Array.from({ length: count }, (_, index) => ({
    ...createFlower(`Blume ${index}`, `flower-${index}`),
    dead: true,
    diedAt: index + 1,
  }));
  assert.deepEqual(availableFlowerLooks({ active: null, history: history(0) }), { zombie: false, cat: false });
  assert.deepEqual(availableFlowerLooks({ active: null, history: history(1) }), { zombie: true, cat: false });
  assert.deepEqual(availableFlowerLooks({ active: null, history: history(8) }), { zombie: true, cat: false });
  assert.deepEqual(availableFlowerLooks({ active: createFlower('Neun', 'flower-9'), history: history(8) }), { zombie: true, cat: true });
});
