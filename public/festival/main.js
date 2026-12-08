import { atWheelEntrance, barCounterAt, barServingTime, drinkAnimationTime, drinkPickupTime, drunkennessDuration, retchDuration, sicknessDelay, sleeveWipeDuration,
  entrance, hiddenAreaAt, movePlayer, playerFloorHeight, stagePad, venues, visibleInArea, wheelExit } from './layout.js';
import { createWorld } from './world.js';
import { createFlatWorld } from './flat-world.js';
import { createMap } from './map.js';
import { createPaintball, limitPaintElevation } from './paintball.js';
import { createQuests } from './quests.js';
import { createSecurity, runningSpeed, walkingSpeed } from './security.js';
import { atMagicVisitor, magicVisitor } from './camping-layout.js';
import { merchStand } from './merch-layout.js';
import { createStandScores } from './stand-scores.js';
import { createFestivalAudio } from './festival-audio.js';
import { createSprint } from './sprint.js';
import { createMagicTrip } from './magic-trip.js';

const $ = id => document.getElementById(id);
const worldElement = $('world');
const mapToggle = $('map-toggle');
const mapContent = $('map-content');
const gameDialog = $('game-dialog');
const wheelDialog = $('wheel-dialog');
const wheelBack = $('wheel-back');
const wheelSlap = $('wheel-slap');
const wheelAim = $('wheel-aim');
const ejection = $('ejection-dialog');
const sprintButton = $('sprint');
const sprintStatus = $('sprint-status');
const sprintSeconds = $('sprint-seconds');
const stamina = createSprint();
const audio = createFestivalAudio();
const questNotice = $('quest-notice');
const quests = createQuests($('quest-list'), questNotice, window.SkumicScores.claimQuestBonus, audio);
window.addEventListener('online', quests.syncBonus);
const gameView = $('game-view');
const gameFeedback = $('game-feedback');
const openSeparately = $('open-separately');
const joystick = $('joystick');
const joystickKnob = $('joystick-knob');
const jumpButton = $('jump');
const paintButton = $('paint');
const dropButton = $('drop-paintball');
const paintAim = $('paint-aim');
const paintHit = $('paint-hit');
const paintHud = $('paint-hud');
const paintCount = $('paint-count');
const pickupCard = $('paintball-pickup');
const pickupMessage = $('paintball-acquired');
const hitMarkerDuration = 220;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastHit = null;
const security = createSecurity();
const paintball = createPaintball((hits, impact) => {
  paintCount.textContent = `${hits} verftreffers`;
  lastHit = { ...impact, until: performance.now() + hitMarkerDuration };
  if (impact.characterId) void audio.playDiscovery(impact.characterId, { replay: true });
}, reduceMotion, security, (name, point) => {
  const distance = Math.hypot(point.x - player.x, point.z - player.z);
  const level = name === 'shot' ? .92 : (name === 'fall' ? .87 : .75) / (1 + distance / 13);
  audio.playEffect(name, level, .95 + Math.random() * .10);
});
const nearbyCard = $('nearby');
const showStandScores = createStandScores($('stand-scores'), window.SkumicScores.standScores);
const barCard = $('bar-counter');
const barButton = $('order-drink');
const barName = $('bar-name');
const barStatus = $('bar-status');
const drunkStatus = $('drunk-status');
const drunkSeconds = $('drunk-seconds');
const shopCard = $('shop-card');
const shopLink = $('shop-link');
const magicPrompt = $('magic-prompt');
const magicYes = $('magic-yes');
const magicNo = $('magic-no');
const magicMessage = $('magic-message');
let magicTrip = null;
let magicPending = false;
let magicDismissed = false;
const barService = { side: null, started: -Infinity };
const barNames = { backstage: 'Backstagebar', vip: 'VIP-bar' };
let drinkAt = Infinity, sipAt = Infinity, drinksFinished = 0, sickAt = Infinity;
let pourAt = Infinity, pour;
let drunkSince = 0;
let drunkUntil = 0;
const artistDialog = $('artist-dialog');
const artistButtons = artistDialog.querySelectorAll('[data-artist]');
const artistAudioStatus = $('artist-audio-status');
let choosingArtist = false;
let resolveInitialArtist = null;
const artistNames = { gauthier: 'Gauthier', matar: 'Matar' };
const artistKey = 'skumic.festival.artist';
let preferredArtist = null;
try { preferredArtist = localStorage.getItem(artistKey); } catch { /* Private storage can be unavailable. */ }
const player = { ...entrance, barberElevation: null, heading: Math.PI, speed: 0, strafe: 0, forward: 0,
  hasPaintball: false, markerKick: 0, paintElevation: 0, jumpAge: -1, jumpHeight: 0, liftPose: 0, crouch: 0,
  running: false, sprinting: false, gaitPhase: 0, floating: 0, drinking: null, drunk: 0, drunkPhase: 0, sickness: null,
  artist: Object.hasOwn(artistNames, preferredArtist) ? preferredArtist : null };
const visited = new Set();
const held = new Set();
const signs = new Map();
const legend = new Map();
const stick = { x: 0, z: 0, pointer: null };
const walkDeflection = .5;
const movementDeadZone = .075;
const sprintDeflection = .96;
const joggingSpeed = walkingSpeed + .53 * (runningSpeed - walkingSpeed);
const touchControls = matchMedia('(pointer: coarse)');
const northKeys = ['arrowup', 'z', 'w'];
const southKeys = ['arrowdown', 's'];
const westKeys = ['arrowleft', 'q', 'a'];
const eastKeys = ['arrowright', 'd'];
const movementKeys = [...northKeys, ...southKeys, ...westKeys, ...eastKeys, 'shift'];
let marked = null;
let nearby = null;
let lastFrame = 0;
let pickupMessageUntil = 0;
let rig;
let paintPointer = null;
let paintQueued = false;
let sprinting = false;
let starting = true;
let ejectionUntil = 0;
let worldTouch = null;
let embeddedPause = false;
const tapSlop = 10;
const tapDuration = 320;
const pitchKeys = ['r', 'v'];

function updateLookHint() {
  const hint=$('walk-hint');
  if (!player.hasPaintball) hint.textContent = paintball.pickup.dropped
    ? 'Je paintballgun ligt waar je hem hebt gedropt'
    : 'De paintballgun zweeft bij de ingang';
  else if (!rig) hint.textContent = touchControls.matches ? 'Loop om te richten · Veeg voor hoogte · Tik om te schieten' : 'Loop om te richten · R/V voor hoogte';
  else if (rig.overview) hint.textContent = 'Kies een podium op de plattegrond';
  else if (document.pointerLockElement === worldElement) hint.textContent = 'Muis om te richten · Scroll om te zoomen · Esc voor cursor';
  else if (touchControls.matches) hint.textContent = 'Veeg om te richten · Tik om te schieten';
  else if (worldElement.requestPointerLock) hint.textContent = 'Klik op het terrein om rond te kijken · Scroll om te zoomen';
  else hint.textContent = 'Loop naar een podium · Scroll om te zoomen';
}
function toggleOverview() {
  if (!rig) return;
  clearInput();
  $('camera-toggle').textContent = rig.toggle() ? 'Terug naar speler' : 'Vogelperspectief';
  updateLookHint();
  worldElement.focus({preventScroll:true});
}

function setMap(open) {
  clearWorldTouch();
  rig?.releaseLook();
  mapToggle.setAttribute('aria-expanded', String(open));
  mapContent.hidden = !open;
}

setMap(!matchMedia('(max-width: 700px), (pointer: coarse)').matches);
mapToggle.addEventListener('click', () => setMap(mapContent.hidden));

function clearStick() {
  stick.pointer = null;
  stick.x = 0;
  stick.z = 0;
  joystickKnob.style.transform = '';
}

function clearInput() {
  held.clear();
  paintPointer = null;
  paintQueued = false;
  clearWorldTouch();
  clearStick();
}

function toggleSprint(run) {
  sprinting = run;
  sprintButton.setAttribute('aria-pressed', String(run));
}

function showSprintRecovery() {
  const exhausted = stamina.cooldown > 0;
  sprintButton.disabled = exhausted;
  sprintStatus.hidden = !exhausted;
  if (exhausted) {
    const seconds = String(Math.ceil(stamina.cooldown));
    if (sprintSeconds.textContent !== seconds) sprintSeconds.textContent = seconds;
  }
}

sprintButton.addEventListener('click', () => toggleSprint(!sprinting));
ejection.addEventListener('cancel', event => event.preventDefault());

function ejectPlayer(now) {
  ejectionUntil = now + 3000;
  if (drinkAt !== Infinity) {
    drinkAt = pourAt = sipAt = Infinity;
    barService.started = -Infinity;
    pour?.stop();
    pour = undefined;
  }
  sickAt = Infinity;
  player.sickness = null;
  clearInput();
  toggleSprint(false);
  sprintButton.hidden = true;
  if (magicTrip) {
    magicTrip.stop();
    endMagic();
  }
  rig?.releaseLook();
  ejection.showModal();
}

function returnToEntrance() {
  Object.assign(player, entrance, { barberElevation: null, heading: Math.PI, speed: 0, strafe: 0, forward: 0,
    markerKick: 0, paintElevation: 0, jumpAge: -1, jumpHeight: 0, liftPose: 0, crouch: 0 });
  clearInput();
  paintball.resetPickup();
  rig?.recenter();
  $('camera-toggle').textContent = 'Vogelperspectief';
  ejection.close();
  setPaintballEquipped(false, { announce: false });
}

function showArtistPicker() {
  rig?.releaseLook();
  clearInput();
  player.speed = 0;
  $('cancel-artist').hidden = starting || !player.artist;
  artistAudioStatus.hidden = true;
  artistDialog.showModal();
  artistDialog.querySelector(`[data-artist="${player.artist || 'gauthier'}"]`).focus({ preventScroll: true });
}

function showArtistName() {
  $('artist-name').textContent = artistNames[player.artist];
  const changeButton = $('change-artist');
  changeButton.hidden = false;
  changeButton.setAttribute('aria-label', artistNames[player.artist] + ' · Wissel van artiest');
  for (const button of artistDialog.querySelectorAll('[data-artist]')) {
    button.setAttribute('aria-pressed', String(button.dataset.artist === player.artist));
  }
}

for (const button of artistButtons) {
  button.addEventListener('click', async () => {
    if (choosingArtist) return;
    choosingArtist = true;
    try {
      if (starting) {
        for (const choice of artistButtons) choice.disabled = true;
        artistAudioStatus.textContent = 'Geluid activeren…';
        artistAudioStatus.hidden = false;
        // The artist choice supplies the trusted tap required by mobile browsers.
        const ready = await audio.unlock();
        if (!ready || audio.context?.state !== 'running') {
          artistAudioStatus.textContent = 'Tik nogmaals op je artiest om het geluid aan te zetten.';
          return;
        }
      }
      player.artist = button.dataset.artist;
      try { localStorage.setItem(artistKey, player.artist); } catch { /* The selection works for this visit. */ }
      showArtistName();
      artistDialog.close();
      resolveInitialArtist?.();
      resolveInitialArtist = null;
    } finally {
      choosingArtist = false;
      for (const choice of artistButtons) choice.disabled = false;
    }
  });
}
$('change-artist').addEventListener('click', showArtistPicker);
$('cancel-artist').addEventListener('click', () => artistDialog.close());
artistDialog.addEventListener('cancel', event => { if (starting || !player.artist) event.preventDefault(); });
artistDialog.addEventListener('close', () => worldElement.focus({ preventScroll: true }));

function updateStick(event) {
  if (event.pointerId !== stick.pointer) return;
  const zone = joystick.getBoundingClientRect();
  const limit = zone.width * .44;
  const knobTravel = zone.width * .34;
  const x = event.clientX - (zone.left + zone.width / 2);
  const z = event.clientY - (zone.top + zone.height / 2);
  const length = Math.hypot(x, z);
  const divisor = Math.max(limit, length);
  stick.x = x / divisor;
  stick.z = z / divisor;
  joystickKnob.style.transform = `translate(${stick.x * knobTravel}px, ${stick.z * knobTravel}px)`;
}

joystick.addEventListener('pointerdown', event => {
  if (stick.pointer !== null) return;
  stick.pointer = event.pointerId;
  joystick.setPointerCapture(stick.pointer);
  updateStick(event);
});
joystick.addEventListener('pointermove', updateStick);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystick.addEventListener(type, event => {
    if (event.pointerId === stick.pointer) clearStick();
  });
}

function refreshStops() {
  for (const venue of venues) {
    const active = String(marked === venue);
    signs.get(venue).setAttribute('aria-pressed', active);
    const { button, state } = legend.get(venue);
    button.setAttribute('aria-pressed', active);
    state.textContent = visited.has(venue.id) ? '✓' : '';
    button.title = visited.has(venue.id) ? 'Bezocht · Wijs de stand aan' : 'Wijs de stand aan';
  }
  $('visit-count').textContent = `${visited.size} van ${venues.length} stands bezocht`;
  [...$('visit-dots').children].forEach((dot, index) => {
    dot.classList.toggle('is-visited', index < visited.size);
  });
}

function makeStop(venue, kind) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = kind;
  button.style.setProperty('--accent', venue.color);
  const marker = document.createElement('span');
  marker.className = 'diamond';
  marker.setAttribute('aria-hidden', 'true');
  button.append(marker, venue.title);
  button.addEventListener('click', () => {
    marked = marked === venue ? null : venue;
    refreshStops();
  });
  return button;
}

for (const venue of venues) {
  const sign = makeStop(venue, 'world-sign');
  sign.hidden = true;
  $('world-signs').append(sign);
  signs.set(venue, sign);
  const button = makeStop(venue, 'map-stop');
  const state = document.createElement('span');
  state.className = 'map-state';
  state.setAttribute('aria-hidden', 'true');
  button.append(state);
  $('map-legend').append(button);
  legend.set(venue, { button, state });
}
refreshStops();

let enteringGame = false;
async function enterGame() {
  if (enteringGame || !nearby || gameDialog.open || artistDialog.open || sickAt !== Infinity) return;
  const game = nearby;
  rig?.releaseLook();
  clearInput();
  enteringGame = true;
  try {
    if (!await window.SkumicScores.identify()) return;
    quests.syncBonus();
  } finally {
    enteringGame = false;
  }
  if (gameDialog.open || artistDialog.open) return;
  $('game-title').textContent = game.title;
  $('game-input-note').hidden = !game.keyboard;
  const frame = document.createElement('iframe');
  frame.title = game.title;
  frame.allow = 'autoplay; fullscreen; gamepad';
  frame.allowFullscreen = true;
  const gameUrl = new URL(game.url, location.href);
  openSeparately.href = gameUrl.href;
  gameUrl.searchParams.set('skumicSession', '1');
  if (game.id === 'rave') {
    gameUrl.searchParams.set('skumicView', 'festival');
    frame.referrerPolicy = 'strict-origin';
  }
  frame.src = gameUrl.href;
  frame.dataset.skumicScores = '';
  gameDialog.dataset.game = game.id;
  showStandScores(null);
  audio.setActive(false);
  gameDialog.showModal();
  gameView.append(frame);
  visited.add(game.id);
  if (marked === game) marked = null;
  refreshStops();
  clearInput();
}

gameDialog.addEventListener('close', () => {
  gameView.replaceChildren();
  gameFeedback.hidden = true;
  gameFeedback.textContent = '';
  delete gameDialog.dataset.game;
  clearInput();
  worldElement.focus({ preventScroll: true });
});
window.addEventListener('message', event => {
  if (!gameDialog.open || gameDialog.dataset.game !== 'rave' || event.data?.type !== 'skumic:rave-status') return;
  const frame = gameView.querySelector('iframe');
  if (!frame || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin) return;
  if (typeof event.data.text !== 'string') return;
  gameFeedback.textContent = event.data.text.slice(0, 120);
  gameFeedback.hidden = !gameFeedback.textContent;
});
$('back-to-festival').addEventListener('click', () => gameDialog.close());
$('enter-game').addEventListener('click', enterGame);
barButton.addEventListener('click', orderDrink);
magicNo.addEventListener('click', () => {
  magicDismissed = true;
  magicPrompt.hidden = true;
  worldElement.focus({ preventScroll: true });
});
magicYes.addEventListener('click', async () => {
  if (magicPending || magicTrip || drinkAt !== Infinity || sickAt !== Infinity || magicPrompt.hidden || !atMagicVisitor(player.x, player.z)) return;
  magicPending = true;
  magicYes.disabled = magicNo.disabled = true;
  magicMessage.textContent = 'Even wachten…';
  magicMessage.hidden = false;
  rig?.releaseLook();
  clearInput();
  try {
    const playback = await audio.playMagic();
    if (ejection.open || gameDialog.open) {
      playback.stop();
      return;
    }
    magicTrip = createMagicTrip(playback);
    magicDismissed = true;
    magicPrompt.hidden = true;
    magicMessage.hidden = true;
    Object.assign(player, { jumpAge: -1, jumpHeight: 0, liftPose: 0, crouch: 0 });
    worldElement.classList.add('magic-view');
    worldElement.focus({ preventScroll: true });
  } catch {
    magicMessage.textContent = 'Magic kon niet laden. Probeer opnieuw.';
  } finally {
    magicPending = false;
    magicYes.disabled = magicNo.disabled = false;
  }
});

function endMagic() {
  magicTrip = null;
  Object.assign(player, { floating: 0, jumpHeight: 0, liftPose: 0 });
  worldElement.classList.remove('magic-view', 'magic-landing');
  worldElement.style.removeProperty('--magic-hue');
  worldElement.style.removeProperty('--magic-strength');
}

function updateMagic(dt) {
  if (!magicTrip) return;
  const pose = magicTrip.update(dt);
  player.jumpHeight = pose.height;
  player.floating = pose.lift;
  worldElement.style.setProperty('--magic-hue', `${pose.hue * pose.strength}deg`);
  worldElement.style.setProperty('--magic-strength', pose.strength);
  worldElement.classList.toggle('magic-landing', pose.landing);
  if (pose.done) {
    endMagic();
    quests.discover('magic');
  }
}

function orderDrink() {
  if (sickAt !== Infinity || magicTrip || magicPending || barCard.hidden || barButton.disabled || enteringGame || gameDialog.open || artistDialog.open) return false;
  const side = player.barberElevation === null && barCounterAt(player.x, player.z);
  if (!side) return false;
  const now = performance.now() / 1000;
  if (drinkAt !== Infinity && now < drinkAt) return false;
  updateDrunkenness(now);
  barService.side = side;
  barService.started = now;
  drinkAt = now + barServingTime + drinkAnimationTime;
  sipAt = now + barServingTime + drinkAnimationTime * .33;
  pourAt = now + barServingTime * .10;
  barButton.disabled = true;
  return true;
}

function updateDrunkenness(now) {
  if (now >= pourAt) {
    pourAt = Infinity;
    pour = audio.playEffect('pour', .88);
  }
  if (now >= sipAt) {
    sipAt = Infinity;
    audio.playEffect('sip', .90);
  }
  if (now >= drinkAt) {
    if (now >= drunkUntil) drunkSince = now;
    drunkUntil = now + drunkennessDuration;
    drinkAt = Infinity;
    pour = undefined;
    void audio.playDrink();
    if (++drinksFinished === 3) sickAt = now + sicknessDelay;
  }
  if (now >= sickAt) {
    if (player.sickness === null) {
      clearInput();
      Object.assign(player, { jumpAge: -1, jumpHeight: 0, liftPose: 0, crouch: 0 });
      audio.playEffect('retch', .89);
    }
    player.sickness = now - sickAt;
    if (player.sickness >= retchDuration + sleeveWipeDuration) {
      player.sickness = null;
      sickAt = Infinity;
    }
  }
  const drinkTime = now - (drinkAt - drinkAnimationTime);
  player.drinking = drinkTime >= 0 ? drinkTime / drinkAnimationTime : null;
  const remaining = Math.max(0, drunkUntil - now);
  const drunk = remaining > 0;
  player.drunkPhase = drunk ? now - drunkSince : 0;
  player.drunk = drunk ? Math.min(1, player.drunkPhase / .35, remaining / .65) : 0;
  if (drunkStatus.hidden === drunk) {
    drunkStatus.hidden = !drunk;
    worldElement.classList.toggle('drunk-view', drunk);
  }
  if (drunk) {
    const seconds = String(Math.ceil(remaining));
    if (drunkSeconds.textContent !== seconds) drunkSeconds.textContent = seconds;
  }
}

function canPickUpPaintball() {
  const { x, z, radius, area: markerArea, floor } = paintball.pickup;
  const area = rig?.overview ? null : hiddenAreaAt(player.x, player.z, player.barberElevation);
  return player.artist && !player.hasPaintball && !gameDialog.open && !artistDialog.open &&
    visibleInArea(x, z, area, markerArea) && Math.abs(playerFloorHeight(player) - floor) <= 1.4 &&
    Math.hypot(player.x - x, player.z - z) <= radius;
}

function setPaintballEquipped(equipped, { announce = true } = {}) {
  player.hasPaintball = equipped;
  paintQueued = false;
  paintPointer = null;
  held.delete('f');
  paintButton.hidden = paintHud.hidden = $('paint-shortcut').hidden = !equipped;
  pickupMessageUntil = 0;
  if (announce) {
    pickupMessageUntil = performance.now() + (paintball.pickup.dropped ? 1300 : 3600);
    pickupMessage.textContent = equipped
      ? (paintball.pickup.dropped ? 'Paintballgun opgepakt' : '+1 Paintballgun')
      : 'Paintballgun gedropt';
  }
  pickupMessage.hidden = !announce;
  pickupCard.hidden = equipped;
  updateLookHint();
  worldElement.focus({ preventScroll: true });
}

function pickUpPaintball() {
  if (!canPickUpPaintball()) return false;
  setPaintballEquipped(true);
  return true;
}

function dropPaintball() {
  if (!player.hasPaintball || gameDialog.open || artistDialog.open) return;
  Object.assign(paintball.pickup, { x: player.x, z: player.z, heading: player.heading, dropped: true,
    area: hiddenAreaAt(player.x, player.z, player.barberElevation), floor: playerFloorHeight(player) });
  setPaintballEquipped(false);
}

$('pick-up-paintball').addEventListener('click', pickUpPaintball);
dropButton.addEventListener('click', dropPaintball);

const jumpWindup = .07;
const jumpFlight = .66;
const jumpRecovery = .14;

function jump() {
  if (magicTrip || player.sickness !== null) return;
  if (!player.artist || gameDialog.open || artistDialog.open || player.jumpAge >= 0) return;
  player.jumpAge = 0;
}

function advanceJump(dt) {
  if (player.jumpAge < 0) return;
  player.jumpAge += dt;
  const airTime = player.jumpAge - jumpWindup;
  const progress = Math.max(0,Math.min(1,airTime/jumpFlight));
  player.jumpHeight = 4 * .92 * progress * (1 - progress);
  player.liftPose = Math.sin(Math.PI * progress);
  const landing = (airTime - jumpFlight) / jumpRecovery;
  player.crouch = airTime < 0 ? .73 * Math.sin(Math.PI * player.jumpAge / jumpWindup) :
    landing >= 0 && landing < 1 ? Math.sin(Math.PI * landing) : 0;
  if (landing >= 1) {
    player.jumpAge = -1;
    player.jumpHeight = player.liftPose = player.crouch = 0;
  }
}

jumpButton.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  event.preventDefault();
  jump();
});
jumpButton.addEventListener('click', event => {
  if (event.detail === 0) jump();
});
paintButton.addEventListener('pointerdown', event => {
  if (!player.hasPaintball || event.button !== 0) return;
  paintPointer = event.pointerId;
  paintQueued = true;
  paintButton.setPointerCapture(event.pointerId);
});
paintButton.addEventListener('lostpointercapture', releasePaintPointer);
paintButton.addEventListener('click', event => {
  if (player.hasPaintball && event.detail === 0) paintQueued = true;
});
worldElement.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  if (event.pointerType === 'touch' || event.pointerType === 'pen') {
    if (worldTouch || rig?.overview || artistDialog.open || gameDialog.open) return;
    const { clientX: x, clientY: y, timeStamp: started, pointerId: id } = event;
    worldTouch = { id, x, y, lastX: x, lastY: y, started, dragging: false };
    worldElement.setPointerCapture(event.pointerId);
    return;
  }
  if (player.hasPaintball && document.pointerLockElement === worldElement) {
    paintPointer = event.pointerId;
    paintQueued = true;
  }
});
worldElement.addEventListener('pointermove', event => {
  if (worldTouch?.id !== event.pointerId) return;
  if (!worldTouch.dragging && touchDistance(event) < tapSlop) return;
  worldTouch.dragging = true;
  const dx = event.clientX - worldTouch.lastX, dy = event.clientY - worldTouch.lastY;
  if (rig) rig.touchLook(dx, dy);
  else adjustPaintElevation(-dy * .006);
  worldTouch.lastX = event.clientX;
  worldTouch.lastY = event.clientY;
});
worldElement.addEventListener('pointerup', event => {
  if (worldTouch?.id !== event.pointerId) return;
  if (player.hasPaintball && !worldTouch.dragging && touchDistance(event) < tapSlop &&
      event.timeStamp - worldTouch.started <= tapDuration) {
    paintQueued = true;
  }
  clearWorldTouch();
});
function touchDistance(event) {
  return Math.hypot(event.clientX - worldTouch.x, event.clientY - worldTouch.y);
}
function clearWorldTouch() {
  const id = worldTouch?.id;
  worldTouch = null;
  rig?.endTouchLook();
  if (id !== undefined && worldElement.hasPointerCapture(id)) worldElement.releasePointerCapture(id);
}
worldElement.addEventListener('lostpointercapture', releasePaintPointer);
function adjustPaintElevation(amount) {
  if (rig && !rig.overview) rig.adjustPaintElevation(amount);
  else player.paintElevation = limitPaintElevation(player.paintElevation + amount);
}
function releasePaintPointer(event) {
  if (event.pointerId === paintPointer) paintPointer = null;
  if (event.pointerId === worldTouch?.id) clearWorldTouch();
}
window.addEventListener('pointerup', releasePaintPointer);
window.addEventListener('pointercancel', releasePaintPointer);
window.addEventListener('keydown', event => {
  if (starting || ejection.open || enteringGame || gameDialog.open || artistDialog.open ||
      event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (wheelDialog.open) {
    if (key === 'e' || key === 'b') {
      event.preventDefault();
      if (!event.repeat) (key === 'e' ? wheelBack : wheelSlap).click();
    }
    return;
  }
  if (event.code === 'Space' || key === ' ') {
    if (event.target?.closest?.('button,a,input,textarea,select,[contenteditable=true]')) return;
    event.preventDefault();
    if (!event.repeat) jump();
    return;
  }
  if ((key === 'escape' || key === 'tab') && document.pointerLockElement === worldElement) {
    rig?.releaseLook();
    clearInput();
    return;
  }
  if (key === 'm' && rig && !event.repeat) {
    event.preventDefault();
    toggleOverview();
    return;
  }
  if (key === 'f') {
    if (!player.hasPaintball) return;
    if (event.target?.closest?.('input,textarea,select,[contenteditable=true]')) return;
    event.preventDefault();
    if (!event.repeat) paintQueued = true;
    held.add(key);
    return;
  }
  if (key === 'g' && !event.repeat && player.hasPaintball) {
    event.preventDefault();
    dropPaintball();
    return;
  }
  if (movementKeys.includes(key) || pitchKeys.includes(key)) {
    event.preventDefault();
    held.add(key);
  }
  if (key === 'e' && !event.repeat) {
    if (pickUpPaintball()) {
      event.preventDefault();
    } else if (nearby) {
      event.preventDefault();
      enterGame();
    } else if (!magicPrompt.hidden) {
      event.preventDefault();
      rig?.releaseLook();
      magicYes.focus({ preventScroll: true });
    } else if (!shopCard.hidden) {
      event.preventDefault();
      shopLink.click();
    } else if (!event.repeat && orderDrink()) {
      event.preventDefault();
    }
  }
});
window.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
function leaveWorld() {
  clearInput();
  rig?.releaseLook();
}
window.addEventListener('blur', leaveWorld);
function syncFestivalAudio() {
  audio.setActive(!starting && player.artist !== null && !gameDialog.open && !embeddedPause && !document.hidden);
}
window.addEventListener('message', event => {
  if (parent === window || event.source !== parent || event.origin !== location.origin ||
      event.data?.type !== 'skumic:festival-pause' || typeof event.data.paused !== 'boolean') return;
  embeddedPause = event.data.paused;
  if (embeddedPause) leaveWorld();
  syncFestivalAudio();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaveWorld();
  syncFestivalAudio();
});
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) clearInput();
  updateLookHint();
});
worldElement.addEventListener('lookunavailable', () => {
  $('walk-hint').textContent = 'Vrij rondkijken niet actief · Klik opnieuw op het terrein';
});
touchControls.addEventListener('change', updateLookHint);

function walk(elapsed) {
  const pressed = keys => Number(keys.some(key => held.has(key)));
  const keyboardSide = pressed(eastKeys) - pressed(westKeys);
  const keyboardForward = pressed(southKeys) - pressed(northKeys);
  const analog = keyboardSide === 0 && keyboardForward === 0;
  const side = keyboardSide + stick.x;
  const forward = keyboardForward + stick.z;
  const length = Math.hypot(side, forward);
  const privateOverview = rig?.overview && hiddenAreaAt(player.x, player.z, player.barberElevation);
  const moving = player.sickness === null && !privateOverview && length > movementDeadZone;
  const yaw = rig?.movementYaw(moving) ?? 0;
  player.speed = 0;
  player.running = false;
  player.sprinting = false;
  player.strafe = 0;
  player.forward = 0;
  if (!elapsed) return;
  if (!moving) {
    stamina.update(elapsed, false);
    return;
  }
  const wobble = player.drunk * Math.sin(player.drunkPhase * 5.2);
  const steeringYaw = yaw + wobble * (reduceMotion ? .15 : .31);
  const x = side * Math.cos(steeringYaw) + forward * Math.sin(steeringYaw);
  const z = forward * Math.cos(steeringYaw) - side * Math.sin(steeringYaw);
  const walkFraction = analog ? Math.min(1, (length - movementDeadZone) / (walkDeflection - movementDeadZone)) : 1;
  const sprintRequested = held.has('shift') || sprinting || (analog && length >= sprintDeflection);
  const jogFraction = sprintRequested ? 1 : analog ?
    Math.max(0, Math.min(1, (length - walkDeflection) / (sprintDeflection - walkDeflection))) : 0;
  const boost = sprintRequested && walkFraction === 1 && player.drinking === null ? stamina.boost(elapsed) : 0;
  const jogPace = walkingSpeed + jogFraction * (joggingSpeed - walkingSpeed);
  const pace = walkFraction * (jogPace + boost * (runningSpeed - jogPace));
  const drinkingPace = player.drinking === null ? 1 : .6;
  const speed = pace * drinkingPace * (1 - .24 * player.drunk + .08 * wobble) / length;
  const previousX = player.x;
  const previousZ = player.z;
  const newX = player.x + x * speed * elapsed;
  const newZ = player.z + z * speed * elapsed;
  const allowHiddenAreas = Boolean(rig && !rig.overview);
  movePlayer(player, newX, player.z, allowHiddenAreas);
  movePlayer(player, player.x, newZ, allowHiddenAreas);
  const deltaX = player.x - previousX, deltaZ = player.z - previousZ;
  const travel = Math.hypot(deltaX, deltaZ);
  player.speed = travel / elapsed;
  stamina.update(elapsed, travel > 0 && boost > 0);
  if (!travel) return;
  player.running = player.speed > walkingSpeed + .25;
  player.sprinting = boost > 0 && player.running;
  if (player.jumpHeight <= .02 && player.floating <= .05) {
    const pace = player.sprinting ? 3 : player.running ? 2 : player.speed < walkingSpeed * .63 ? 0 : 1;
    const stepsPerSecond = player.speed <= walkingSpeed
      ? 2.15 * player.speed / walkingSpeed
      : 2.15 + 1.15 * (player.speed - walkingSpeed) / (runningSpeed - walkingSpeed);
    const previousPhase = player.gaitPhase;
    const nextPhase = previousPhase + Math.min(3.3, stepsPerSecond) * Math.PI * elapsed;
    player.gaitPhase = nextPhase % (2 * Math.PI);
    if (Math.floor(previousPhase / Math.PI + .5) !== Math.floor(nextPhase / Math.PI + .5)) {
      const area = hiddenAreaAt(player.x, player.z, player.barberElevation);
      audio.footstep(pace, area === 'vip' || area === 'backstage' || area === 'barber');
    }
  }
  player.heading = rig && !rig.overview ? yaw + Math.PI : Math.atan2(deltaX, deltaZ);
  // Project actual travel back onto the camera axes so wall slides animate correctly.
  player.strafe = (deltaX * Math.cos(yaw) - deltaZ * Math.sin(yaw)) / travel;
  player.forward = -(deltaX * Math.sin(yaw) + deltaZ * Math.cos(yaw)) / travel;
}

function updateNearby(now) {
  const next = venues.find(zone => Math.hypot(player.x - zone.doorX, player.z - zone.doorZ) < 4.8) || null;
  const pickup = Boolean(canPickUpPaintball());
  pickupCard.hidden = !pickup;
  nearbyCard.hidden = pickup || !next;
  const barSide = !pickup && !next && player.artist && !rig?.overview && player.barberElevation === null ? barCounterAt(player.x, player.z) : null;
  barCard.hidden = !barSide;
  const { x, z, barberElevation } = player;
  const canInteract = !pickup && !next && !barSide && player.artist && !rig?.overview && barberElevation === null;
  const visitorDistance = Math.hypot(x - magicVisitor.x, z - magicVisitor.z);
  if (visitorDistance > 3.1) {
    magicDismissed = false;
    magicMessage.hidden = true;
  }

  const magic = canInteract && !magicDismissed && !magicTrip && atMagicVisitor(x, z);
  magicPrompt.hidden = !magic;
  const shop = canInteract && !magic && Math.abs(x - merchStand.x) <= merchStand.width / 2 + 1.65 &&
    Math.abs(z - merchStand.z) <= merchStand.depth / 2 + 2.4;
  shopCard.hidden = !shop;
  const sinceOrder = now - barService.started;
  barButton.disabled = sickAt !== Infinity || drinkAt !== Infinity && now < drinkAt;
  if (barSide) {
    const name = barNames[barSide] ?? 'Drankbar';
    if (barName.textContent !== name) barName.textContent = name;
    let status = '';
    if (drinkAt !== Infinity && now < drinkAt) {
      if (sinceOrder < barServingTime) status = 'In de maak…';
      else if (barService.side === barSide) {
        status = sinceOrder < barServingTime + drinkPickupTime ? 'Je drankje is klaar.' : 'Aan het drinken…';
      }
    }
    if (barStatus.textContent !== status) barStatus.textContent = status;
  }
  $('walk-hint').hidden = pickup || Boolean(next) || Boolean(barSide) || Boolean(shop) || Boolean(magic);
  const onPad = next && !rig?.overview && player.artist && barberElevation === null &&
    Math.abs(x - next.doorX) <= stagePad.halfWidth && Math.abs(z - next.doorZ) <= stagePad.halfDepth;
  showStandScores(onPad ? next : null);
  if (next === nearby) return;
  nearby = next;
  if (nearby) {
    nearbyCard.style.setProperty('--accent', nearby.color);
    $('nearby-type').textContent = nearby.type;
    $('nearby-title').textContent = nearby.title;
    $('enter-game').setAttribute('aria-label', `Speel ${nearby.title}`);
  }
}

function positionSigns(world) {
  const width = worldElement.clientWidth;
  const height = worldElement.clientHeight;
  for (const [venue, sign] of signs) {
    const position = world.project(venue.x, venue.signHeight, venue.z + venue.depth / 2 - .6);
    const show = !world.rig || world.rig.overview || marked === venue;
    const visible = show && position.inFront !== false && position.x > 76 && position.x < width - 76 && position.y > 70 && position.y < height - 125;
    sign.hidden = !visible;
    if (visible) {
      sign.style.left = `${position.x.toFixed(1)}px`;
      sign.style.top = `${position.y.toFixed(1)}px`;
    }
  }
}

async function start() {
  // Handle an early audio failure while the world is still being prepared.
  const preloadedAudio = audio.preload().then(() => true, () => false);
  await Promise.all([
    document.fonts.load('400 24px "Press Start 2P"'),
    document.fonts.load('700 24px "Pixelify Sans"'),
  ]);
  let world;
  try {
    world = createWorld(worldElement, reduceMotion, paintball, barService, security, audio);
    await world.prepare(player);
  } catch (error) {
    console.warn('3D-weergave starten', error);
    worldElement.replaceChildren();
    world = createFlatWorld(worldElement, paintball, barService, security);
    $('notice').textContent = 'Bovenaanzicht actief';
    $('notice').hidden = false;
  }
  const drawMap = createMap($('minimap'));
  rig = world.rig;
  updateLookHint();
  if (rig) {
    const cameraButton = $('camera-toggle');
    cameraButton.hidden = false;
    $('map-shortcut').hidden = false;
    cameraButton.addEventListener('click', toggleOverview);
    updateLookHint();
  }
  let cabin, cabinAim;
  function positionCabinControls() {
    const aspect = worldElement.clientWidth / Math.max(1, worldElement.clientHeight);
    wheelDialog.style.setProperty('--wheel-action-y', `${cabin.resize(aspect)}%`);
  }
  function drawStartup() {
    world.frame(player, 0, performance.now() / 1000, null, null);
    if (!mapContent.hidden) drawMap(player, marked, visited);
  }
  new ResizeObserver(() => {
    world.resize();
    if (starting) drawStartup();
    if (wheelDialog.open) positionCabinControls();
  }).observe(worldElement);
  wheelSlap.addEventListener('click', () => cabin?.slap());
  wheelBack.addEventListener('click', () => wheelDialog.close());
  function aimInCabin(event) {
    if (event.target !== wheelDialog) {
      cabinAim = null;
      wheelAim.hidden = true;
      return;
    }
    const bounds = wheelDialog.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    cabinAim = { x: 2 * x / bounds.width - 1, y: 1 - 2 * y / bounds.height };
    wheelAim.style.transform = `translate(${x}px, ${y}px)`;
    wheelAim.hidden = false;
  }
  wheelDialog.addEventListener('pointermove', aimInCabin);
  wheelDialog.addEventListener('pointerdown', aimInCabin);
  wheelDialog.addEventListener('close', () => {
    cabinAim = null;
    wheelAim.hidden = true;
    Object.assign(player, wheelExit);
    clearInput();
    document.body.append(questNotice);
    worldElement.focus({ preventScroll: true });
  });

  function stepIntoWheel() {
    rig.releaseLook();
    clearInput();
    Object.assign(player, { speed: 0, strafe: 0, forward: 0, jumpAge: -1, jumpHeight: 0, liftPose: 0, crouch: 0 });
    cabin = world.openWheelCabin(player.artist);
    positionCabinControls();
    wheelDialog.showModal();
    wheelDialog.append(questNotice);
  }

  function animate(now) {
    const elapsed = lastFrame ? Math.min((now - lastFrame) / 1000, .25) : 0;
    lastFrame = now;
    syncFestivalAudio();
    if (!gameDialog.open && !embeddedPause && !document.hidden) {
      updateDrunkenness(now / 1000);
      updateMagic(elapsed);
    }
    if (ejection.open && now >= ejectionUntil) returnToEntrance();
    if (ejection.open) {
      stamina.update(elapsed, false);
      requestAnimationFrame(animate);
      return;
    }
    if (!gameDialog.open && !wheelDialog.open && !embeddedPause) {
      const steps = Math.max(1, Math.ceil(elapsed / .045));
      if (!artistDialog.open && !enteringGame) {
        for (let step = 0; step < steps; step++) {
          const dt = elapsed / steps;
          if (!magicTrip) advanceJump(dt);
          walk(dt);
          if (!magicTrip && rig && !rig.overview && player.speed > 0 && atWheelEntrance(player.x, player.z)) {
            stepIntoWheel();
            break;
          }
          adjustPaintElevation((Number(held.has('r')) - Number(held.has('v'))) * dt * 1.25);
          if (rig && !rig.overview) {
            player.heading = rig.paintHeading;
            player.paintElevation = rig.paintElevation;
          }
          const privateOverview = rig?.overview && hiddenAreaAt(player.x, player.z, player.barberElevation);
          const firing = player.hasPaintball && player.drinking === null && player.sickness === null && !privateOverview &&
            (paintQueued || held.has('f') || paintPointer !== null);
          paintball.update(player, dt, firing, player.heading, player.paintElevation);
          paintQueued = false;
          if (security.update(player, dt, Boolean(rig))) {
            ejectPlayer(now);
            requestAnimationFrame(animate);
            return;
          }
        }
      } else stamina.update(elapsed, false);
    } else stamina.update(elapsed, false);
    if (wheelDialog.open) {
      world.frameWheelCabin(elapsed);
      if (cabinAim) {
        const discovered = cabin.questSight(cabinAim.x, cabinAim.y, quests.isPending);
        if (discovered) quests.discover(discovered);
      }
      const label = cabin.projectLabel();
      wheelDialog.style.setProperty('--wheel-label-x', `${label.x}%`);
      wheelDialog.style.setProperty('--wheel-label-y', `${label.y}%`);
      wheelDialog.style.setProperty('--wheel-label-roll', `${label.roll}rad`);
    } else if (!gameDialog.open) {
      sprintButton.hidden = !security.chasing;
      if (sprinting && sprintButton.hidden) toggleSprint(false);
      showSprintRecovery();
      updateNearby(now / 1000);
      world.frame(player, elapsed, now / 1000, marked, nearby);
      positionSigns(world);
      const width = worldElement.clientWidth, height = worldElement.clientHeight;
      const looking = rig && !rig.overview && !artistDialog.open && !enteringGame && !embeddedPause && player.artist;
      const aimingMarker = player.hasPaintball && player.drinking === null && player.sickness === null && !(rig?.overview && hiddenAreaAt(player.x, player.z, player.barberElevation));
      let aim;
      let onTarget = false;
      if (aimingMarker) {
        const point = paintball.preview(player, player.heading, player.paintElevation);
        aim = (world.projectPaint || world.project)(point.x, point.y, point.z);
        onTarget = Boolean(point.onTarget);
      } else if (looking) {
        aim = { x: width / 2, y: height / 2 };
      }
      paintAim.hidden = !aim || aim.inFront === false || aim.x < 10 || aim.y < 10 ||
        aim.x > width - 10 || aim.y > height - 10;
      if (!paintAim.hidden) {
        paintAim.classList.toggle('on-target', onTarget);
        paintAim.style.transform = `translate(${aim.x}px, ${aim.y}px)`;
        if (looking) {
          const discovered = world.questSight(2 * aim.x / width - 1, 1 - 2 * aim.y / height, quests.isPending);
          if (discovered) quests.discover(discovered);
        }
      }
      paintHit.hidden = true;
      if (lastHit && now < lastHit.until && visibleInArea(lastHit.x, lastHit.z,
        rig?.overview ? null : hiddenAreaAt(player.x, player.z, player.barberElevation), lastHit.area)) {
        const impact = (world.projectPaint || world.project)(lastHit.x, lastHit.y, lastHit.z);
        if (impact.inFront !== false) {
          paintHit.style.transform = `translate(${impact.x}px, ${impact.y}px)`;
          paintHit.style.opacity = Math.min(1, (lastHit.until - now) / 95);
          paintHit.hidden = false;
        }
      }
      pickupMessage.hidden = now >= pickupMessageUntil;
      if (!mapContent.hidden) drawMap(player, marked, visited);
    }
    requestAnimationFrame(animate);
  }
  // Paint the entrance before opening any startup prompt, including the score dialog.
  drawStartup();
  const loading = $('loading');
  loading.classList.add('loading-ready');
  const audioMessage = loading.querySelector('p');
  const retryButton = $('festival-retry');
  audioMessage.textContent = 'Geluiden laden…';
  let audioReady = await preloadedAudio;
  while (!audioReady) {
    audioMessage.textContent = 'Niet alle geluiden konden laden. Probeer opnieuw.';
    retryButton.hidden = false;
    retryButton.disabled = false;
    retryButton.focus({ preventScroll: true });
    await new Promise(resolve => retryButton.addEventListener('click', resolve, { once: true }));
    retryButton.disabled = true;
    audioMessage.textContent = 'Geluiden laden…';
    audioReady = await audio.preload().then(() => true, () => false);
  }
  retryButton.hidden = true;
  loading.hidden = true;
  await window.SkumicScores.identify({ festivalStart: true });
  // Use the existing artist choice to activate audio instead of a separate start button.
  await new Promise(resolve => {
    resolveInitialArtist = resolve;
    showArtistPicker();
  });
  quests.syncBonus();
  starting = false;
  requestAnimationFrame(animate);
}

start().catch(error => {
  console.error(error);
  const loading = $('loading');
  loading.hidden = false;
  loading.textContent = 'Het festivalterrein kon niet laden. Vernieuw de pagina.';
});

