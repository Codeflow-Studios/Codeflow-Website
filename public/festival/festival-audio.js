import { prepareSoundEffects } from './sound-effects.js';

const crowdFile = 'crowd-loop.mp3?v=december-crowd-1';
const magicFile = 'magic.mp3';
const clipCount = 7;
const loadTimeout = 45000;
const unlockTimeout = 4000;
// Individual steps cut from the supplied FootstepsCement_BW.7572.wav reference.
const footstepFiles = {
  ground: ['cement01', 'cement02', 'cement03'],
  wood: ['cement04', 'cement05', 'cement06'],
};
const discoveryFiles = new Map([
  ['tour', 'discovery-tour.mp3'],
  ['manager', 'discovery-manager.mp3'],
  ['pr', 'discovery-pr.mp3'],
  ['booking', 'discovery-booking.mp3'],
  ['groupie', 'discovery-groupie.mp3'],
]);
const audioFiles = [
  crowdFile, magicFile, ...discoveryFiles.values(),
  ...Object.values(footstepFiles).flat().map(variant => `footstep-${variant}.mp3`),
  ...Array.from({ length: clipCount }, (_, index) => `drink-after-${String(index + 1).padStart(2, '0')}.mp3`),
];

export function createFestivalAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const buffers = new Map();
  const encoded = new Map();
  const decodedFiles = new Set();
  let context, output, ambience, drinks, crowd, drink, magic, effects, primedContext;
  let nextDrink = 1, drinkRequest = 0, active = false, unlocked = false, loadingCrowd = false;
  let preparation, fetching;
  let decoding = Promise.resolve();
  let footVariant = 0;
  let discoveryVoice, discoveryRequest = 0;
  const footstepSounds = new Map();
  const drinkSounds = [];

  function loadError(file, stage, cause) {
    return Object.assign(new Error(`Festival audio ${stage} failed: ${file} (${cause?.message || cause})`, { cause }), { file, stage });
  }

  function fetchEncoded(file) {
    if (!encoded.has(file)) {
      const controller = new AbortController();
      let timer;
      const request = Promise.race([
        fetch(new URL(`./audio/${file}`, import.meta.url), { signal: controller.signal }).then(response => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.arrayBuffer();
        }),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error('Download timed out after 45 seconds'));
            controller.abort();
          }, loadTimeout);
        }),
      ]).catch(error => {
        if (encoded.get(file) === request) encoded.delete(file);
        throw loadError(file, 'fetch', error);
      }).finally(() => clearTimeout(timer));
      encoded.set(file, request);
    }
    return encoded.get(file);
  }

  function prefetch() {
    if (!fetching) fetching = Promise.all(audioFiles.map(file =>
      decodedFiles.has(file) ? undefined : fetchEncoded(file),
    )).then(() => {}, error => { fetching = undefined; throw error; });
    return fetching;
  }

  function decode(file, data) {
    let timer;
    // The timer begins when this decode starts, not while it is waiting in line.
    return Promise.race([
      new Promise((resolve, reject) => {
        // Decoders detach their input. Keep the downloaded bytes intact for retry.
        const result = context.decodeAudioData(data.slice(0), resolve, reject);
        // Support both callback-only WebKit and the current Promise interface.
        if (result?.then) result.then(resolve, reject);
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Decode timed out after 45 seconds')), loadTimeout);
      }),
    ]).catch(error => { throw loadError(file, 'decode', error); })
      .finally(() => clearTimeout(timer));
  }

  function load(file) {
    if (!buffers.has(file)) {
      const buffer = fetchEncoded(file).then(data => {
        // Avoid a burst of simultaneous native decoders beside the mobile 3D load.
        const pending = decoding.then(() => decode(file, data));
        decoding = pending.then(() => {}, () => {});
        return pending;
      }).then(value => {
        decodedFiles.add(file);
        encoded.delete(file);
        return value;
      }).catch(error => {
        if (buffers.get(file) === buffer) buffers.delete(file);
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

  async function wake() {
    if (!context || context.state === 'closed') return false;
    if (context.state === 'running') return true;
    let timer;
    try {
      // Call resume immediately in the trusted gesture; Safari can leave it pending.
      return await Promise.race([
        context.resume().then(() => context.state === 'running', () => false),
        new Promise(resolve => {
          timer = setTimeout(() => resolve(context.state === 'running'), unlockTimeout);
        }),
      ]);
    } catch { return false; }
    finally { clearTimeout(timer); }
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
    const candidate = new AudioContext();
    try {
      const master = candidate.createGain();
      master.gain.value = 0;
      master.connect(candidate.destination);
      const crowdBus = candidate.createGain();
      crowdBus.gain.value = .24;
      crowdBus.connect(master);
      const drinkBus = candidate.createGain();
      drinkBus.gain.value = .60;
      drinkBus.connect(master);
      const preparedEffects = prepareSoundEffects(candidate);
      context = candidate;
      output = master;
      ambience = crowdBus;
      drinks = drinkBus;
      effects = preparedEffects;
    } catch (error) {
      // A retry must build a complete graph, never reuse a partial initialization.
      try { void candidate.close().catch(() => {}); } catch { /* Preserve the original failure. */ }
      throw error;
    }
  }

  function activateOutput() {
    // Let supported mobile browsers treat the festival as explicit media playback.
    try {
      const session = globalThis.navigator?.audioSession;
      if (session && session.type !== 'playback') session.type = 'playback';
    } catch { /* Audio Session is optional; normal Web Audio activation still works. */ }
  }

  function primeOutput() {
    if (primedContext === context || context.state === 'closed') return;
    let node;
    try {
      // Start one zero-valued sample in the gesture to activate the mobile output.
      node = source(context.createBuffer(1, 1, context.sampleRate), context.destination);
      node.onended = () => node.disconnect();
      node.start(0);
      primedContext = context;
    } catch {
      try { node?.disconnect(); } catch { /* A primer must never block resume. */ }
    }
  }

  async function unlock() {
    try {
      activateOutput();
      initialize();
      if (!context) return false;
      primeOutput();
      if (await wake()) {
        unlocked = true;
        updatePlayback();
        return true;
      }
      return false;
    } catch { return false; }
  }

  function preload() {
    if (!preparation) preparation = (async () => {
      initialize();
      if (!context) throw new Error('Festival audio is unavailable');
      await Promise.all([
        load(crowdFile), load(magicFile),
        ...Array.from(discoveryFiles.values(), load),
        ...Object.values(footstepFiles).flat().map(async variant => {
          footstepSounds.set(variant, await load(`footstep-${variant}.mp3`));
        }),
        ...Array.from({ length: clipCount }, async (_, index) => {
          drinkSounds[index] = await load(`drink-after-${String(index + 1).padStart(2, '0')}.mp3`);
        }),
      ]);
    })().catch(error => { preparation = undefined; throw error; });
    return preparation;
  }

  for (const event of ['click', 'pointerup', 'touchend', 'keydown']) {
    // Startup prompts can outlast an iOS interruption after the first audio unlock.
    addEventListener(event, () => { if (active || unlocked) void unlock(); }, { capture: true, passive: true });
  }

  function playEffect(name, level = 1, speed = 1, buffer = effects?.[name], when = 0) {
    if (name === 'pour' || name === 'sip') return;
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

  async function playDiscovery(id, { replay = false } = {}) {
    const file = discoveryFiles.get(id);
    if (replay && (!file || !active || context?.state !== 'running')) return 0;
    const horn = replay ? null : playEffect('horn', .62);
    if (!replay && !horn) return 0;
    const hornDuration = horn?.buffer.duration ?? 0;
    if (!file) return hornDuration;
    const request = ++discoveryRequest;
    const hornEnd = context.currentTime + hornDuration;
    try {
      const buffer = await load(file);
      if (request !== discoveryRequest || !active || context.state !== 'running') return hornDuration;
      const now = context.currentTime;
      const start = Math.max(hornEnd, now);
      // Repeated hits restart one voice instead of layering the same recording.
      if (discoveryVoice) {
        gain(discoveryVoice.volume, 0, .005);
        discoveryVoice.node.stop(now + .025);
      }
      const volume = context.createGain();
      volume.gain.value = 0;
      volume.connect(output);
      gain(volume, .76 * (magic ? .4 : 1), .004);
      const node = source(buffer, volume);
      const playback = { node, volume };
      discoveryVoice = playback;
      node.onended = () => {
        node.disconnect();
        volume.disconnect();
        if (discoveryVoice === playback) discoveryVoice = null;
      };
      node.start(start);
      return start - now + buffer.duration;
    } catch { return hornDuration; }
  }

  function footstep(style, wood) {
    const sequence = footstepFiles[wood ? 'wood' : 'ground'];
    const index = footVariant++ % sequence.length;
    const sample = footstepSounds.get(sequence[index]) ?? effects?.[wood ? 'wood' : 'grass'][style][index];
    if (sample) playEffect(null, .60, .93 + style * .055 + Math.random() * .08, sample);
  }

  function setActive(value) {
    if (active === value) return;
    active = value;
    if (unlocked) updatePlayback();
  }

  async function playDrink() {
    const buffer = drinkSounds[nextDrink - 1];
    const request = ++drinkRequest;
    nextDrink = nextDrink % clipCount + 1;
    if (!buffer || !context) return;
    if (context.state !== 'running' && !await unlock()) return;
    if (!active || request !== drinkRequest) return;
    const now = context.currentTime;
    if (drink) {
      gain(drink.volume, 0, .01);
      drink.node.stop(now + .06);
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
    node.start(now);
  }

  async function playMagic() {
    if (!await unlock()) throw new Error('Festival audio is unavailable');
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
    prefetch, preload, unlock, playEffect, playDiscovery, footstep, setActive, playDrink, playMagic,
    get context() { return context; },
  };
}

