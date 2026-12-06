const canvas = document.getElementById('game');
const launch = document.getElementById('launch');
const player = document.getElementById('player');
const fightSpace = player.parentElement;
const touchScreen = matchMedia('(any-pointer: coarse)');
const controls = document.createElement('div');
controls.className = 'fighter-touch';
controls.setAttribute('role', 'group');
controls.setAttribute('aria-label', 'Aanraakbesturing');
controls.hidden = true;
fightSpace.after(controls);

const active = new Map();
let choosing = true;
const keys = {
  q: ['q', 'KeyQ', 81], d: ['d', 'KeyD', 68], z: ['z', 'KeyZ', 90],
  s: ['s', 'KeyS', 83], u: ['u', 'KeyU', 85], k: ['k', 'KeyK', 75],
  o: ['o', 'KeyO', 79], p: ['p', 'KeyP', 80],
  ArrowLeft: ['ArrowLeft', 'ArrowLeft', 37], ArrowRight: ['ArrowRight', 'ArrowRight', 39],
  Enter: ['Enter', 'Enter', 13], Escape: ['Escape', 'Escape', 27],
};

function dispatch(type, action) {
  const [key, code, keyCode] = keys[action];
  canvas.dispatchEvent(new KeyboardEvent(type, { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
}

function release(pointer) {
  const press = active.get(pointer);
  if (!press) return;
  active.delete(pointer);
  press.button.classList.remove('held');
  dispatch('keyup', press.action);
}

function syncControls() {
  controls.hidden = !touchScreen.matches || !launch.hidden;
  if (controls.hidden) for (const pointer of active.keys()) release(pointer);
}
document.addEventListener('fullscreenchange', () => {
  for (const pointer of active.keys()) release(pointer);
  if (document.fullscreenElement === player) player.append(controls);
  else fightSpace.after(controls);
});
new MutationObserver(syncControls).observe(launch, { attributes: true, attributeFilter: ['hidden'] });
touchScreen.addEventListener('change', syncControls);
addEventListener('blur', () => { for (const pointer of active.keys()) release(pointer); });
addEventListener('skumic:status', event => { choosing = Boolean(event.detail.menu || event.detail.guide); });

for (const [label, action, menuAction] of [
  ['Links', 'q', 'ArrowLeft'], ['Rechts', 'd', 'ArrowRight'], ['Spring', 'z'], ['Buk', 's'],
  ['Sla', 'u'], ['Trap', 'k'], ['Uppercut', 'o'], ['Special', 'p'],
  ['Kies', 'Enter'], ['Pauze', 'Escape'],
]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  controls.append(button);
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || button.classList.contains('held')) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    const input = choosing && menuAction ? menuAction : action;
    active.set(event.pointerId, { action: input, button });
    button.classList.add('held');
    button.setPointerCapture(event.pointerId);
    dispatch('keydown', input);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => release(event.pointerId));
  }
}
syncControls();
