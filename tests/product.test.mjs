import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCart, addToCart } from '../assets/js/product-model.js';
test('existing cart quantities survive missing or corrupt variant metadata', () => {
  for (const raw of [null, '{}', 'broken', '{"black":-1,"white":4}', '{"black":1,"white":1}']) {
    assert.deepEqual(restoreCart(raw, 3), { black: 3, white: 0 });
  }
  assert.deepEqual(restoreCart('{"black":2,"white":1}', 3), { black: 2, white: 1 });
  assert.deepEqual(restoreCart(null, 120), { black: 120, white: 0 });
});
test('black and white quantities stay distinct and adding cannot reduce an existing cart', () => {
  const cart = { black: 3, white: 0 };
  assert.deepEqual(addToCart(cart, 'white', 2), { black: 3, white: 2 });
  assert.deepEqual(cart, { black: 3, white: 0 });
  assert.deepEqual(addToCart({ black: 98, white: 0 }, 'white', 9), { black: 98, white: 1 });
  assert.deepEqual(addToCart({ black: 120, white: 0 }, 'white', 1), { black: 120, white: 0 });
  assert.throws(() => addToCart(cart, 'unknown', 1));
});
