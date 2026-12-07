import assert from 'node:assert/strict';
import test from 'node:test';
import { atMagicVisitor, magicVisitor } from '../public/festival/camping-layout.js';
import { createMagicTrip, magicHeight } from '../public/festival/magic-trip.js';
import { createSprint, sprintDuration, sprintRecovery } from '../public/festival/sprint.js';

test('a full sprint lasts five seconds and sprinting is locked for the next five', () => {
  const sprint = createSprint();
  const frame = 1 / 60;
  for (let i = 0; i < sprintDuration * 60; i++) {
    assert.ok(sprint.boost(frame) > .99999);
    sprint.update(frame, true);
  }
  assert.ok(Math.abs(sprint.cooldown - sprintRecovery) < 1e-8);
  for (let i = 0; i < sprintRecovery * 60; i++) {
    assert.equal(sprint.boost(frame), 0);
    sprint.update(frame, false);
  }
  assert.equal(sprint.cooldown, 0);
  assert.equal(sprint.boost(frame), 1);
});

test('a partial sprint recovers while walking and a long frame preserves the cooldown length', () => {
  const sprint = createSprint();
  sprint.update(4, true);
  sprint.update(4, false);
  assert.equal(sprint.boost(5), 1);
  sprint.update(4.99, true);
  assert.ok(Math.abs(sprint.boost(.04) - .25) < 1e-8);
  sprint.update(.04, true);
  assert.ok(Math.abs(sprint.cooldown - 4.97) < 1e-8);
});

test('Magic lifts to two metres and completes only after landing once the audio has ended', () => {
  const clip = { elapsed: 0, duration: 14.74, stop() {} };
  const trip = createMagicTrip(clip);
  assert.equal(trip.update(0).height, 0);
  clip.elapsed = .3;
  const rise = trip.update(.3);
  assert.ok(rise.height > 0 && rise.height < magicHeight);
  clip.elapsed = clip.duration - .001;
  const peak = trip.update(.01);
  assert.equal(peak.height, magicHeight);
  assert.equal(peak.landing, false);
  clip.elapsed = clip.duration;
  assert.equal(trip.update(.02).landing, true);
  const descending = trip.update(.4);
  assert.ok(descending.height > 0 && descending.height < magicHeight);
  assert.equal(descending.done, false);
  assert.deepEqual(trip.update(.45), {
    height: 0, lift: 0, hue: clip.duration * 360 / 5.2 % 360, strength: 0, landing: true, done: true,
  });
});

test('the camping prompt appears in front of the visitor within interaction distance', () => {
  const { x, z, heading } = magicVisitor;
  const point = distance => [x + Math.sin(heading) * distance, z + Math.cos(heading) * distance];
  assert.equal(atMagicVisitor(...point(1.7)), true);
  assert.equal(atMagicVisitor(...point(-1.7)), false);
  assert.equal(atMagicVisitor(...point(4)), false);
});
