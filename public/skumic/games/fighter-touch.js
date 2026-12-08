const canvas = document.getElementById('game');
const launch = document.getElementById('launch');
const player = document.getElementById('player');
const fightSpace = player.parentElement;
const touchScreen = matchMedia('(any-pointer: coarse)');
const portrait = matchMedia('(orientation: portrait)');
const controls = document.createElement('div');
controls.className = 'fighter-touch';
controls.setAttribute('role', 'group');
controls.setAttribute('aria-label', 'Aanraakbesturing');
controls.hidden = true;
fightSpace.after(controls);
function buttonGroup(className, label) {
  const group = document.createElement('div');
  group.className = className;
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  controls.append(group);
  return group;
}
const movement = buttonGroup('fighter-movement', 'Bewegen');
const utility = buttonGroup('fighter-utility', 'Menu');
const actions = buttonGroup('fighter-actions', 'Springen en aanvallen');
const joystick = document.createElement('button');
joystick.type = 'button';
joystick.className = 'fighter-joystick';
joystick.setAttribute('aria-label', 'Joystick: links en rechts bewegen, omhoog springen, omlaag bukken');
for (const [direction, label] of [['up', '▲'], ['right', '▶'], ['down', '▼'], ['left', '◀']]) {
  const arrow = document.createElement('span');
  arrow.className = `fighter-stick-arrow ${direction}`;
  arrow.textContent = label;
  arrow.setAttribute('aria-hidden', 'true');
  joystick.append(arrow);
}
const knob = document.createElement('span');
knob.className = 'fighter-stick-knob';
knob.setAttribute('aria-hidden', 'true');
joystick.append(knob);
movement.append(joystick);

const active = new Map();
const inputs = new Map();
const held = new Set();
let stickPointer = null;
let stickX = 0, stickY = 0;
let choosing = true;
let inputMode = 'menu';
const keys = {
  // Unity reads physical A/D/W/S keys; the guide displays their AZERTY labels.
  a: ['a', 'KeyA', 65], d: ['d', 'KeyD', 68], w: ['w', 'KeyW', 87],
  s: ['s', 'KeyS', 83], u: ['u', 'KeyU', 85], k: ['k', 'KeyK', 75],
  o: ['o', 'KeyO', 79], p: ['p', 'KeyP', 80],
  ArrowLeft: ['ArrowLeft', 'ArrowLeft', 37], ArrowRight: ['ArrowRight', 'ArrowRight', 39],
  ArrowUp: ['ArrowUp', 'ArrowUp', 38], ArrowDown: ['ArrowDown', 'ArrowDown', 40],
  Enter: ['Enter', 'Enter', 13], Escape: ['Escape', 'Escape', 27],
};

function dispatch(type, action) {
  const [key, code, keyCode] = keys[action];
  canvas.dispatchEvent(new KeyboardEvent(type, { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
}

function setInput(pointer, actions) {
  if (actions.length) inputs.set(pointer, new Set(actions));
  else inputs.delete(pointer);
  const next = new Set([...inputs.values()].flatMap(actions => [...actions]));
  const previous = new Set(held);
  held.clear();
  for (const action of next) held.add(action);
  // A shared action stays pressed until every finger using it is released.
  for (const action of previous) if (!held.has(action)) dispatch('keyup', action);
  for (const action of next) if (!previous.has(action) && held.has(action)) dispatch('keydown', action);
}

function capture(button, pointer) {
  try { button.setPointerCapture(pointer); } catch { /* Window release handlers still clear this press. */ }
}

function release(pointer) {
  if (pointer === stickPointer) {
    stickPointer = null;
    stickX = stickY = 0;
    joystick.classList.remove('held');
    joystick.style.setProperty('--stick-x', '0px');
    joystick.style.setProperty('--stick-y', '0px');
    setInput(pointer, []);
    if (joystick.hasPointerCapture(pointer)) joystick.releasePointerCapture(pointer);
    return;
  }
  const press = active.get(pointer);
  if (!press) return;
  active.delete(pointer);
  press.button.classList.remove('held');
  setInput(pointer, []);
  if (press.button.hasPointerCapture(pointer)) press.button.releasePointerCapture(pointer);
}

function releaseAll() {
  if (stickPointer !== null) release(stickPointer);
  for (const pointer of [...active.keys()]) release(pointer);
}

function axis(value, previous) {
  // Separate engage/release thresholds prevent jitter from retriggering jumps.
  if (value <= -.30) return -1;
  if (value >= .30) return 1;
  if (previous < 0 && value < -.20) return -1;
  if (previous > 0 && value > .20) return 1;
  return 0;
}

function moveStick(event) {
  if (event.pointerId !== stickPointer) return;
  event.preventDefault();
  const bounds = joystick.getBoundingClientRect();
  const radius = Math.max(1, Math.min(bounds.width, bounds.height) / 2);
  let x = (event.clientX - bounds.left - bounds.width / 2) / radius;
  let y = (event.clientY - bounds.top - bounds.height / 2) / radius;
  // The mobile layout rotates the page (and fullscreen player) 90° in portrait.
  if (portrait.matches && touchScreen.matches) [x, y] = [y, -x];
  const length = Math.max(1, Math.hypot(x, y));
  x /= length;
  y /= length;
  joystick.style.setProperty('--stick-x', `${x * radius * .52}px`);
  joystick.style.setProperty('--stick-y', `${y * radius * .52}px`);
  stickX = axis(x, stickX);
  stickY = axis(y, stickY);
  const next = [];
  if (stickX) next.push(choosing ? (stickX < 0 ? 'ArrowLeft' : 'ArrowRight') : (stickX < 0 ? 'a' : 'd'));
  if (stickY) next.push(choosing ? (stickY < 0 ? 'ArrowUp' : 'ArrowDown') : (stickY < 0 ? 'w' : 's'));
  setInput(stickPointer, next);
}

joystick.addEventListener('pointerdown', event => {
  if (controls.hidden || event.button !== 0 || stickPointer !== null) return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  stickPointer = event.pointerId;
  joystick.classList.add('held');
  capture(joystick, event.pointerId);
  moveStick(event);
});
joystick.addEventListener('pointermove', moveStick);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystick.addEventListener(type, event => release(event.pointerId));
}

function syncControls() {
  controls.hidden = !touchScreen.matches || !launch.hidden;
  if (controls.hidden) releaseAll();
}
document.addEventListener('fullscreenchange', () => {
  releaseAll();
  if (document.fullscreenElement === player) player.append(controls);
  else fightSpace.after(controls);
});
new MutationObserver(syncControls).observe(launch, { attributes: true, attributeFilter: ['hidden'] });
touchScreen.addEventListener('change', syncControls);
portrait.addEventListener('change', releaseAll);
for (const type of ['blur', 'pagehide', 'resize']) addEventListener(type, releaseAll);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, event => release(event.pointerId));
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
controls.addEventListener('contextmenu', event => event.preventDefault());
addEventListener('skumic:status', event => {
  const { menu, guide, paused } = event.detail;
  const nextMode = guide ? 'guide' : menu ? 'menu' : paused ? 'pause' : 'fight';
  if (nextMode !== inputMode) releaseAll();
  inputMode = nextMode;
  choosing = inputMode !== 'fight';
});

for (const [label, action] of [
  ['Kies', 'Enter'], ['Pauze', 'Escape'], ['Sla', 'u'], ['Trap', 'k'],
  ['Uppercut', 'o'], ['Special', 'p'], ['Spring', 'w'],
]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = action;
  button.textContent = label;
  (['Enter', 'Escape'].includes(action) ? utility : actions).append(button);
  button.addEventListener('pointerdown', event => {
    if (controls.hidden || event.button !== 0 || button.classList.contains('held')) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    active.set(event.pointerId, { button });
    button.classList.add('held');
    capture(button, event.pointerId);
    setInput(event.pointerId, [action]);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => release(event.pointerId));
  }
}
syncControls();

