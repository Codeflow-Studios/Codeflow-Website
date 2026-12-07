import { prepareSoundEffects } from './sound-effects.js';

const crowdFile = 'crowd-loop.mp3?v=december-crowd-1';
const magicFile = 'magic.wav';
const clipCount = 7;
// Real recordings edited by TinyWorlds, released under CC0 on OpenGameArt.
const footstepFiles = {
  ground: ['leaves01', 'leaves02', 'mud02'],
  wood: ['wood01', 'wood02', 'wood03'],
};
const discoveryFiles = new Map([
  ['tour', 'discovery-tour.mp3'],
  ['manager', 'discovery-manager.mp3'],
  ['pr', 'discovery-pr.mp3'],
  ['booking', 'discovery-booking.mp3'],
  ['groupie', 'discovery-groupie.mp3'],
]);

export function createFestivalAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const buffers = new Map();
  let context, output, ambience, drinks, crowd, drink, magic, effects;
  let nextDrink = 1, drinkRequest = 0, active = false, unlocked = false, loadingCrowd = false;
  let preparation;
  let footVariant = 0;
  const footstepSounds = new Map();

  function load(file) {
    if (!buffers.has(file)) {
      const buffer = fetch(new URL(`./audio/${file}`, import.meta.url)).then(response => {
        if (!response.ok) throw new Error(`Festival audio: ${response.status}`);
        return response.arrayBuffer();
      }).then(data => context.decodeAudioData(data)).catch(error => {
        buffers.delete(file);
        throw error;
      });
      buffers.set(file, buffer);
    }
    return buffers.get(file);
  }

  function gain(node, value, time = .035) {
    node.gain.cancelScheduledValues(context.currentTime);
    node.gain.setTargetAtTime(value, context.currentTime, time);
  }

  function mix() {
    gain(ambience, magic ? .055 : .24);
    gain(drinks, magic ? .12 : .60);
  }

  function source(buffer, bus, loop = false) {
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = loop;
    node.connect(bus);
    return node;
  }

  async function startCrowd() {
    if (crowd || loadingCrowd) return;
    loadingCrowd = true;
    try {
      const buffer = await load(crowdFile);
      if (!active) return;
      // The end and beginning are already overlapped in the asset. A buffer loop repeats sample-accurately.
      crowd = source(buffer, ambience, true);
      crowd.start();
    } catch { /* The festival is playable if audio cannot be loaded. */ }
    finally { loadingCrowd = false; }
  }

  function wake() {
    if (context.state === 'running') return Promise.resolve(true);
    // A previous resume can remain pending until iOS receives a trusted gesture.
    return context.resume().then(() => true, () => false);
  }

  function updatePlayback() {
    if (active) {
      void wake().then(ready => {
        if (!active || !ready) return;
        gain(output, 1);
        void startCrowd();
      });
    } else {
      gain(output, 0, .023);
    }
  }

  function initialize() {
    if (context || !AudioContext) return;
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = 0;
    output.connect(context.destination);
    ambience = context.createGain();
    ambience.gain.value = .24;
    ambience.connect(output);
    drinks = context.createGain();
    drinks.gain.value = .60;
    drinks.connect(output);
    effects = prepareSoundEffects(context);
  }

  async function unlock() {
    try {
      initialize();
      if (!context) return;
      if (await wake()) {
        unlocked = true;
        updatePlayback();
      }
    } catch { /* Audio availability depends on the browser. */ }
  }

  function preload() {
    if (!preparation) preparation = (async () => {
      initialize();
      if (!context) return;
      await Promise.allSettled([
        load(crowdFile), load(magicFile),
        ...Array.from(discoveryFiles.values(), load),
        ...Object.values(footstepFiles).flat().map(async variant => {
          footstepSounds.set(variant, await load(`footstep-${variant}.mp3`));
        }),
        ...Array.from({ length: clipCount }, (_, index) => load(`drink-${index + 1}.mp3`)),
      ]);
    })().catch(() => {});
    return preparation;
  }

  for (const event of ['click', 'pointerup', 'touchend', 'keydown']) {
    addEventListener(event, () => { if (active) void unlock(); }, { capture: true, passive: true });
  }

  function playEffect(name, level = 1, speed = 1, buffer = effects?.[name], when = 0) {
    if (!buffer || context.state !== 'running' || !active) return;
    const gainNode = context.createGain();
    gainNode.gain.value = level * (magic ? .4 : 1);
    gainNode.connect(output);
    const node = source(buffer, gainNode);
    node.playbackRate.value = speed;
    node.onended = () => { node.disconnect(); gainNode.disconnect(); };
    node.start(when);
    return node;
  }

  async function playDiscovery(id) {
    const horn = playEffect('horn', .62);
    if (!horn) return 0;
    const hornEnd = context.currentTime + horn.buffer.duration;
    const file = discoveryFiles.get(id);
    if (!file) return horn.buffer.duration;
    try {
      const buffer = await load(file);
      const start = Math.max(hornEnd, context.currentTime);
      const clip = playEffect(null, .76, 1, buffer, start);
      return clip ? start - context.currentTime + buffer.duration : horn.buffer.duration;
    } catch { return horn.buffer.duration; }
  }

  function footstep(style, wood) {
    const sequence = footstepFiles[wood ? 'wood' : 'ground'];
    const index = footVariant++ % sequence.length;
    const sample = footstepSounds.get(sequence[index]) ?? effects?.[wood ? 'wood' : 'grass'][style][index];
    if (sample) playEffect(null, [.28, .40, .52, .66][style], .93 + style * .055 + Math.random() * .08, sample);
  }

  function setActive(value) {
    if (active === value) return;
    active = value;
    if (unlocked) updatePlayback();
  }

  async function playDrink() {
    const number = nextDrink;
    const request = ++drinkRequest;
    nextDrink = nextDrink % clipCount + 1;
    if (!context) return;
    try {
      const buffer = await load(`drink-${number}.mp3`);
      if (!active || request !== drinkRequest) return;
      const now = context.currentTime;
      if (drink) {
        gain(drink.volume, 0, .02);
        drink.node.stop(now + .10);
      }
      const volume = context.createGain();
      volume.gain.value = 0;
      volume.connect(drinks);
      gain(volume, 1, .013);
      const node = source(buffer, volume);
      drink = { node, volume };
      node.onended = () => {
        node.disconnect();
        volume.disconnect();
        if (drink?.node === node) drink = null;
      };
      node.start();
    } catch { /* Keep the drink result even when a clip fails to load. */ }
  }

  async function playMagic() {
    await unlock();
    if (!context || !unlocked) throw new Error('Festival audio is unavailable');
    const buffer = await load(magicFile);
    if (!active) throw new Error('The festival is paused');
    const volume = context.createGain();
    volume.gain.value = .76;
    volume.connect(output);
    const node = source(buffer, volume);
    const started = context.currentTime;
    const playback = {
      duration: buffer.duration,
      get elapsed() { return Math.min(buffer.duration, context.currentTime - started); },
      stop() { if (magic === playback) node.stop(); },
    };
    magic = playback;
    mix();
    node.onended = () => {
      node.disconnect();
      volume.disconnect();
      if (magic === playback) {
        magic = null;
        mix();
      }
    };
    node.start(started);
    return playback;
  }

  return {
    preload, unlock, playEffect, playDiscovery, footstep, setActive, playDrink, playMagic,
    get context() { return context; },
  };
}
