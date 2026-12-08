import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fixture } from './helpers/fighter-touch-harness.mjs';

const binary = await readFile(new URL('./fixtures/fighter-read-input-contract.wasm', import.meta.url));
const actionKeys = JSON.parse(await readFile(new URL('./fixtures/fighter-action-keys.json', import.meta.url), 'utf8'));

// These are the unchanged ReadInput, InputFrame constructor and Math.Sign
// functions extracted from live build d8535bc53af7cbf4. Only Unity's external
// keyboard polling and unused metadata initialization are supplied by the test.
async function compiledInput() {
  const held = new Set(), down = new Set();
  const { instance } = await WebAssembly.instantiate(binary, { input: {
    getKey: key => Number(held.has(key)),
    getKeyDown: key => Number(down.has(key)),
    unexpectedMetadataInit() { assert.fail('The fixture supplies initialized metadata'); },
    unexpectedTypeInit() { assert.fail('The fixture supplies initialized classes'); },
  } });
  const memory = new DataView(instance.exports.memory.buffer);
  const bytes = new Uint8Array(instance.exports.memory.buffer);
  const write = (address, value) => memory.setUint32(address, value, true);
  // Minimal initialized class objects used by the exact compiled functions.
  for (const [pointer, object] of [[1778748, 4096], [1779248, 8192], [1779564, 12288]]) {
    write(pointer, object);
    write(object + 112, 1);
  }
  bytes[2495649] = bytes[2494979] = 1;
  write(4096 + 76, 16384);
  for (const [slot, array, keys] of [[4, 20480, actionKeys.p1], [8, 24576, actionKeys.p2]]) {
    write(16384 + slot, array);
    write(array + 12, keys.length);
    // Action-key initializers extracted from the same game's metadata.
    for (const [index, key] of keys.entries()) write(array + 16 + index * 4, key);
  }
  const arrowCodes = { ArrowLeft: 276, ArrowRight: 275, ArrowUp: 273, ArrowDown: 274 };
  return {
    held, down,
    key(event) {
      const key = /^Key[A-Z]$/.test(event.code) ? event.code.charCodeAt(3) + 32 : arrowCodes[event.code];
      if (key === undefined) return;
      if (event.type === 'keydown') { if (!held.has(key)) down.add(key); held.add(key); }
      if (event.type === 'keyup') held.delete(key);
    },
    frame(player = 0) {
      instance.exports.ReadInput(32768, player, 0);
      return {
        horizontal: memory.getInt32(32768, true),
        crouch: Boolean(bytes[32772]), jump: Boolean(bytes[32773]),
        pressed: memory.getUint32(32776, true), held: memory.getUint32(32780, true),
      };
    },
  };
}

test('the compiled game rejects the old Q/Z mapping and accepts A/W', async () => {
  const native = await compiledInput();
  native.held.add(113); // old virtual Q
  native.down.add(122); // old virtual Z
  assert.deepEqual(native.frame(), { horizontal: 0, crouch: false, jump: false, pressed: 0, held: 0 });
  native.held.add(97); // actual A
  native.down.add(119); // actual W
  assert.equal(native.frame().horizontal, -1);
  assert.equal(native.frame().jump, true);
});

test('actual joystick events produce movement, crouch and jump in the compiled ReadInput function', async () => {
  for (const portrait of [false, true]) {
    const h = fixture({ portrait });
    const native = await compiledInput();
    h.onKeyboard(event => native.key(event));
    h.fight();
    for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const [screenX, screenY] = portrait ? [-y, x] : [x, y];
      h.pointer(h.stick, 'pointerdown', 1, screenX, screenY);
      const frame = native.frame();
      assert.equal(frame.horizontal, x);
      assert.equal(frame.crouch, y > 0);
      assert.equal(frame.jump, y < 0);
      assert.equal(native.frame(1).horizontal, 0, 'gameplay stick does not move player two');
      native.down.clear();
      assert.equal(native.frame().horizontal, x, 'movement stays held across game frames');
      assert.equal(native.frame().jump, false, 'jump is a key-down action, not repeated each frame');
      h.pointer(h.stick, 'pointerup', 1);
      assert.equal(native.frame().horizontal, 0);
      assert.equal(native.frame().crouch, false);
    }
    h.pointer(h.buttons.w, 'pointerdown', 2);
    assert.equal(native.frame().jump, true, 'the separate Spring button uses the same proven jump key');
    h.pointer(h.buttons.w, 'pointerup', 2);
  }
});

test('existing combat buttons retain their real P1 action bits while the joystick moves', async () => {
  const h = fixture();
  const native = await compiledInput();
  h.onKeyboard(event => native.key(event));
  h.fight();
  h.pointer(h.stick, 'pointerdown', 1, -1, 0);
  for (const [key, bit] of [['u', 0], ['k', 4], ['o', 2], ['p', 8]]) {
    native.down.clear();
    h.pointer(h.buttons[key], 'pointerdown', 2);
    const frame = native.frame();
    assert.equal(frame.horizontal, -1);
    assert.equal(frame.pressed, 1 << bit);
    assert.equal(frame.held, 1 << bit);
    h.pointer(h.buttons[key], 'pointerup', 2);
  }
  h.pointer(h.stick, 'pointerup', 1);
  assert.equal(native.held.size, 0);
});
