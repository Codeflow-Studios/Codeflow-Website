const crowdFile = 'crowd-loop.mp3';
const magicFile = 'magic.wav';
const clipCount = 7;
const fadeOut = .16;

export function createFestivalAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const buffers = new Map();
  let context, output, ambience, drinks, crowd, drink, magic;
  let nextDrink = 1, drinkRequest = 0, active = false, unlocked = false, sleepTimer = 0, loadingCrowd = false;
  let waking;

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
    waking ??= context.resume().then(() => true, () => false).finally(() => { waking = null; });
    return waking;
  }

  function updatePlayback() {
    clearTimeout(sleepTimer);
    if (active) {
      void wake().then(ready => {
        if (!active || !ready) return;
        gain(output, 1);
        void startCrowd();
      });
    } else {
      gain(output, 0, .023);
      sleepTimer = setTimeout(() => {
        if (!active && context.state === 'running') void context.suspend().catch(() => {});
      }, fadeOut * 1000);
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
  }

  async function unlock() {
    try {
      initialize();
      if (!context || (unlocked && !active)) return;
      if (await wake()) {
        unlocked = true;
        updatePlayback();
      }
    } catch { /* Audio availability depends on the browser. */ }
  }

  for (const event of ['pointerup', 'keydown']) addEventListener(event, unlock, true);

  function setActive(value) {
    if (active === value) return;
    active = value;
    if (unlocked) updatePlayback();
  }

  function prepareDrink() {
    if (context) void load(`drink-${nextDrink}.mp3`).catch(() => {});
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

  function prepareMagic() {
    if (context) void load(magicFile).catch(() => {});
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
    setActive, prepareDrink, playDrink, prepareMagic, playMagic,
    get context() { return context; },
    get output() { return output; },
    get active() { return active; },
  };
}
