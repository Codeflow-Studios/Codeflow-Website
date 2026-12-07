import assert from 'node:assert/strict';
import test from 'node:test';
import { createFestivalAudio } from '../public/festival/festival-audio.js';
import { retchDuration, sicknessPose, sleeveWipeDuration } from '../public/festival/layout.js';
import { dropWalker, stepRagdoll } from '../public/festival/ragdoll.js';

test('startup stages all effects before the first trusted gesture and does not fetch again for playback', async t => {
  const started = [], fetched = [], decoded = [];
  class MockContext {
    state = 'suspended';
    currentTime = 0;
    createGain() {
      return { connect() {}, disconnect() {}, gain: { cancelScheduledValues() {}, setTargetAtTime() {} } };
    }
    createBuffer(channels, size, rate) {
      const samples = new Float32Array(size);
      return { duration: size / rate, getChannelData: () => samples };
    }
    createBufferSource() {
      return { connect() {}, disconnect() {}, playbackRate: {}, start(when) { this.when = when; started.push(this); } };
    }
    async decodeAudioData(file) {
      decoded.push(file);
      return { duration: 1, file };
    }
    async resume() { this.state = 'running'; }
  }
  t.mock.method(globalThis, 'fetch', async url => {
    const file = url.pathname.split('/').at(-1);
    fetched.push(file);
    return { ok: true, arrayBuffer: async () => file };
  });
  const fixtures = { window: { AudioContext: MockContext }, addEventListener() {} };
  for (const [name, value] of Object.entries(fixtures)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }

  const sound = createFestivalAudio();
  await sound.preload();
  assert.equal(sound.context.state, 'suspended');
  assert.equal(started.length, 0);
  assert.deepEqual(fetched.toSorted(), decoded.toSorted());
  assert.equal(decoded.length, 14);
  await sound.unlock();
  sound.setActive(true);
  for (const key of ['pour', 'sip', 'shot', 'splat', 'fall', 'retch', 'cabin', 'horn']) {
    const { buffer } = sound.playEffect(key);
    assert.ok(buffer.getChannelData(0).some(sample => Math.abs(sample) > .02), key);
  }
  for (const wood of [false, true]) {
    for (let style = 0; style < 4; style++) sound.footstep(style, wood);
  }
  await sound.playDrink();
  assert.equal(started.length, 18);
  for (const id of ['tour', 'manager', 'pr', 'booking', 'groupie']) {
    assert.equal(await sound.playDiscovery(id), 1.45);
    const [horn, clip] = started.slice(-2);
    assert.equal(clip.buffer.file, `discovery-${id}.mp3`);
    assert.equal(clip.when, horn.buffer.duration);
  }
  const before = started.length;
  assert.equal(await sound.playDiscovery('digital'), .45);
  assert.equal(started.length, before + 1);
  sound.setActive(false);
  assert.equal(await sound.playDiscovery('manager'), 0);
  assert.equal(started.length, before + 1);
  assert.equal(fetched.length, 14);
});

test('a paintball ragdoll reports a single major ground impact after the shot', () => {
  const doll = dropWalker({ x: 0, y: .07, z: 0, size: 2.25, heading: 0, phase: 0 },
    { x: 0, z: 0, vx: 21, vy: 0, vz: 0 });
  assert.equal(stepRagdoll(doll, 1 / 60), false);
  let landings = 0;
  for (let frame = 0; frame < 180; frame++) landings += Number(stepRagdoll(doll, 1 / 60));
  assert.equal(landings, 1);
});

test('the sleeve wipes after two seconds of retching and returns to a neutral pose', () => {
  assert.ok(sicknessPose(1).bend > .8);
  assert.equal(sicknessPose(retchDuration - .01).wipe, 0);
  assert.ok(sicknessPose(retchDuration + .30).wipe > .9);
  const end = sicknessPose(retchDuration + sleeveWipeDuration);
  assert.equal(end.wipe, 0);
  assert.equal(end.bend, 0);
});
