import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './helpers/fighter-touch-harness.mjs';

function assertKeys(h, keys, message) {
  assert.deepEqual([...h.pressed].sort(), [...keys].sort(), message);
}

const directions = [
  [-.8, 0, ['a']], [.8, 0, ['d']], [0, -.8, ['w']], [0, .8, ['s']],
  [-.8, -.8, ['a', 'w']], [.8, -.8, ['d', 'w']],
  [-.8, .8, ['a', 's']], [.8, .8, ['d', 's']],
];

test('the joystick drives all eight directions, including jump/crouch diagonals and backwards block', () => {
  const h = fixture();
  h.fight();
  for (const [x, y, keys] of directions) {
    const event = h.pointer(h.stick, 'pointerdown', 1, x, y);
    assert.equal(event.defaultPrevented, true);
    assertKeys(h, keys, `Direction ${x}, ${y}`);
    assert.equal(h.canvas.focused, true);
    h.pointer(h.stick, 'pointerup');
    assertKeys(h, []);
    assert.equal(h.stick.variables.get('--stick-x'), '0px');
    assert.equal(h.stick.variables.get('--stick-y'), '0px');
  }
  assert.ok(h.events.some(event => event.type === 'keydown' && event.key === 'a' && event.code === 'KeyA' && event.keyCode === 65));
  assert.ok(h.events.some(event => event.type === 'keydown' && event.key === 'd' && event.code === 'KeyD' && event.keyCode === 68));
});

test('dragging changes direction without repeated key presses and the dead zone resists jump jitter', () => {
  const h = fixture();
  h.fight();
  h.pointer(h.stick, 'pointerdown', 1, .1, -.1);
  assertKeys(h, []);
  h.pointer(h.stick, 'pointermove', 1, 0, -.31);
  assertKeys(h, ['w']);
  for (const y of [-.26, -.21, -.29]) h.pointer(h.stick, 'pointermove', 1, 0, y);
  assert.equal(h.events.filter(event => event.type === 'keydown' && event.key === 'w').length, 1);
  h.pointer(h.stick, 'pointermove', 1, 0, -.19);
  assertKeys(h, []);
  h.pointer(h.stick, 'pointermove', 1, 0, -.25);
  assertKeys(h, []);
  h.pointer(h.stick, 'pointermove', 1, -.8, -.8);
  assertKeys(h, ['a', 'w']);
  h.pointer(h.stick, 'pointermove', 1, .8, -.8);
  assertKeys(h, ['d', 'w']);
  h.pointer(h.stick, 'pointermove', 1, .8, .8);
  assertKeys(h, ['d', 's']);
  assert.equal(h.events.filter(event => event.type === 'keydown' && event.key === 'd').length, 1);
  h.pointer(h.stick, 'pointerup');
  assertKeys(h, []);
});

test('portrait input and thumb motion compensate for the rotated layout in all eight directions', () => {
  const h = fixture({ portrait: true });
  h.fight();
  for (const [logicalX, logicalY, keys] of directions) {
    h.pointer(h.stick, 'pointerdown', 1, -logicalY, logicalX);
    assertKeys(h, keys, `Rotated direction ${logicalX}, ${logicalY}`);
    const thumbX = parseFloat(h.stick.variables.get('--stick-x'));
    const thumbY = parseFloat(h.stick.variables.get('--stick-y'));
    assert.equal(Math.sign(thumbX) || 0, Math.sign(logicalX) || 0);
    assert.equal(Math.sign(thumbY) || 0, Math.sign(logicalY) || 0);
    h.pointer(h.stick, 'pointerup');
  }
});

test('movement remains independent while multiple combat fingers are held', () => {
  const h = fixture();
  h.fight();
  h.pointer(h.stick, 'pointerdown', 1, -.8, 0);
  h.pointer(h.buttons.u, 'pointerdown', 2);
  h.pointer(h.buttons.k, 'pointerdown', 3);
  assertKeys(h, ['a', 'u', 'k']);
  h.pointer(h.stick, 'pointermove', 1, -.8, .8);
  assertKeys(h, ['a', 's', 'u', 'k']);
  h.pointer(h.buttons.u, 'pointerup', 2);
  assertKeys(h, ['a', 's', 'k']);
  h.pointer(h.stick, 'pointercancel', 1);
  assertKeys(h, ['k']);
  h.pointer(h.buttons.k, 'pointerup', 3);
  for (const action of ['o', 'p']) {
    h.pointer(h.buttons[action], 'pointerdown', 4);
    assertKeys(h, [action]);
    h.pointer(h.buttons[action], 'pointerup', 4);
  }
  assertKeys(h, []);
});

test('the stick and separate jump button share a key until both fingers release it', () => {
  const h = fixture();
  h.fight();
  h.pointer(h.stick, 'pointerdown', 1, 0, -.8);
  h.pointer(h.buttons.w, 'pointerdown', 2);
  assert.equal(h.events.filter(event => event.type === 'keydown' && event.key === 'w').length, 1);
  h.pointer(h.stick, 'pointerup', 1);
  assertKeys(h, ['w']);
  h.pointer(h.buttons.w, 'pointerup', 2);
  assertKeys(h, []);
  assert.equal(h.events.filter(event => event.type === 'keyup' && event.key === 'w').length, 1);
  h.pointer(h.stick, 'pointerdown', 1, 0, -.8);
  h.pointer(h.buttons.w, 'pointerdown', 2);
  h.pointer(h.buttons.w, 'pointerup', 2);
  assertKeys(h, ['w']);
  h.pointer(h.stick, 'pointerup', 1);
  assertKeys(h, []);
});

test('menus use all arrow directions and mode transitions clear held controls before remapping', () => {
  const h = fixture();
  h.pointer(h.stick, 'pointerdown', 1, -.8, -.8);
  assertKeys(h, ['ArrowLeft', 'ArrowUp']);
  h.pointer(h.stick, 'pointermove', 1, .8, .8);
  assertKeys(h, ['ArrowRight', 'ArrowDown']);
  h.fight();
  assertKeys(h, []);
  h.pointer(h.stick, 'pointermove', 1, -.8, 0);
  assertKeys(h, [], 'an old held finger must not leak into the fight');
  h.pointer(h.stick, 'pointerdown', 1, -.8, -.8);
  h.pointer(h.buttons.u, 'pointerdown', 2);
  assertKeys(h, ['a', 'w', 'u']);
  h.status({ paused: true });
  assertKeys(h, []);
  h.pointer(h.stick, 'pointerdown', 3, 0, .8);
  assertKeys(h, ['ArrowDown']);
  h.status({ guide: true });
  assertKeys(h, []);
});

test('a second finger cannot steal the joystick or release the original pointer', () => {
  const h = fixture();
  h.fight();
  h.pointer(h.stick, 'pointerdown', 1, -.8, 0);
  h.pointer(h.stick, 'pointerdown', 2, .8, 0);
  h.pointer(h.stick, 'pointermove', 2, .8, .8);
  h.pointer(h.stick, 'pointerup', 2);
  assertKeys(h, ['a']);
  h.pointer(h.stick, 'pointermove', 1, .8, 0);
  assertKeys(h, ['d']);
  h.pointer(h.stick, 'lostpointercapture', 1);
  assertKeys(h, []);
});

test('lifecycle changes clear movement and attacks and recenter the thumb', () => {
  const scenarios = {
    blur: h => h.window.emit('blur'),
    pagehide: h => h.window.emit('pagehide'),
    resize: h => h.window.emit('resize'),
    hidden: h => { h.document.hidden = true; h.document.emit('visibilitychange'); },
    orientation: h => { h.orientation.matches = true; h.orientation.emit('change'); },
    fullscreen: h => { h.document.fullscreenElement = h.player; h.document.emit('fullscreenchange'); },
    controlsHidden: h => h.setLaunch(false),
    finePointer: h => { h.screen.matches = false; h.screen.emit('change'); },
  };
  for (const [name, trigger] of Object.entries(scenarios)) {
    const h = fixture();
    h.fight();
    h.pointer(h.stick, 'pointerdown', 1, -.8, -.8);
    h.pointer(h.buttons.p, 'pointerdown', 2);
    trigger(h);
    assertKeys(h, [], name);
    assert.equal(h.stick.classList.contains('held'), false, name);
    assert.equal(h.buttons.p.classList.contains('held'), false, name);
    assert.equal(h.stick.variables.get('--stick-x'), '0px', name);
    assert.equal(h.stick.variables.get('--stick-y'), '0px', name);
    if (name === 'fullscreen') {
      assert.equal(h.controls.parentElement, h.player);
      h.document.fullscreenElement = null;
      h.document.emit('fullscreenchange');
      assert.equal(h.controls.parentElement, h.root);
    }
  }
});

test('hidden launch controls and a fine-pointer device cannot send touch actions', () => {
  const h = fixture({ coarse: false, launchHidden: false });
  assert.equal(h.controls.hidden, true);
  h.pointer(h.stick, 'pointerdown', 1, .8, 0);
  h.pointer(h.buttons.u, 'pointerdown', 2);
  assertKeys(h, []);
  h.setLaunch(true);
  assert.equal(h.controls.hidden, true);
  h.screen.matches = true;
  h.screen.emit('change');
  assert.equal(h.controls.hidden, false);
  h.fight();
  h.pointer(h.stick, 'pointerdown', 1, .8, 0);
  assertKeys(h, ['d']);
});

test('a status event raised during a diagonal keydown cannot leave a stray second direction held', () => {
  const h = fixture();
  h.fight();
  h.onKeyboard(event => { if (event.type === 'keydown' && event.key === 'a') h.status({ menu: true }); });
  h.pointer(h.stick, 'pointerdown', 1, -.8, -.8);
  assertKeys(h, []);
  assert.equal(h.events.filter(event => event.type === 'keydown' && event.key === 'w').length, 0);
  assert.equal(h.stick.classList.contains('held'), false);
});

test('window release handlers prevent stuck controls when pointer capture fails', () => {
  const h = fixture({ captureThrows: true });
  h.fight();
  h.pointer(h.stick, 'pointerdown', 1, .8, 0);
  h.pointer(h.buttons.u, 'pointerdown', 2);
  assertKeys(h, ['d', 'u']);
  h.window.emit('pointerup', { pointerId: 1 });
  assertKeys(h, ['u']);
  h.window.emit('pointercancel', { pointerId: 2 });
  assertKeys(h, []);
});
