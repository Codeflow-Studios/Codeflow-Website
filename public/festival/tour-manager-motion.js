import { tourManagerAnchor } from './parking-layout.js';

const shakeDuration = .66;
const frequency = 5.4;
const damping = 1.34;
const hitZones = [
  [.08, -1.42, 1.14, .40],
  [.04, -1.43, .48, .43],
  [0, -1.18, .19, .34],
  [-.38, -1.93, .87, .27], [.38, -1.73, .87, .27],
  [-.36, -2.13, .08, .30], [.36, -2.02, .19, .30],
  [-.38, -2.46, .22, .20], [.38, -2.23, .22, .20],
];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createTourManager(reduceMotion = false) {
  const pitch = { angle: 0, velocity: 0 };
  const roll = { angle: 0, velocity: 0 };
  const axes = [pitch, roll];
  const pose = { pitch: 0, roll: 0, flail: 0 };
  const prediction = { pitch: 0, roll: 0, flail: 0 };
  let time = 0, shake = 0;
  let paintTime = 0, color = '';

  function readPose(result, ahead = 0) {
    const age = shakeDuration - Math.max(0, shake - ahead);
    const flicker = reduceMotion ? 0 : .15 * (1 - age / shakeDuration);
    const decay = Math.exp(-damping * ahead);
    const sin = Math.sin(frequency * ahead), cos = Math.cos(frequency * ahead);
    const pitchAngle = decay * (pitch.angle * cos + (pitch.velocity + damping * pitch.angle) / frequency * sin);
    const rollAngle = decay * (roll.angle * cos + (roll.velocity + damping * roll.angle) / frequency * sin);
    result.pitch = clamp(pitchAngle + flicker * Math.sin(age * 43) +
      (reduceMotion ? 0 : .055 * Math.sin((time + ahead) * 1.32)), -.67, .46);
    result.roll = clamp(rollAngle + flicker * Math.sin(age * 54) +
      (reduceMotion ? 0 : .065 * Math.sin((time + ahead) * 1.8)), -.67, .67);
    result.flail = flicker * 2.7 * Math.sin(age * 33);
    return result;
  }

  function update(dt) {
    time += dt;
    shake = Math.max(0, shake - dt);
    paintTime = Math.max(0, paintTime - dt);
    const decay = Math.exp(-damping * dt);
    const sin = Math.sin(frequency * dt), cos = Math.cos(frequency * dt);
    // Advance a damped pendulum without changing its behavior at low frame rates.
    for (const axis of axes) {
      const { angle, velocity } = axis;
      const slope = (velocity + damping * angle) / frequency;
      axis.angle = decay * (angle * cos + slope * sin);
      axis.velocity = decay * (velocity * cos - (frequency * angle + damping * slope) * sin);
    }
    readPose(pose);
  }

  function hit({ vx, vz, color: paint }) {
    const impulse = (reduceMotion ? 1.45 : 3.85) / Math.hypot(vx, vz);
    pitch.velocity = clamp(pitch.velocity - vz * impulse, -5.1, 5.1);
    roll.velocity = clamp(roll.velocity + vx * impulse, -5.1, 5.1);
    shake = shakeDuration;
    color = paint;
    paintTime = 6;
  }

  function contains({ x, y, z, area }, ahead = 0) {
    if (area !== 'parking' && area !== 'camping') return false;
    const dx = x - tourManagerAnchor.x, dy = y - tourManagerAnchor.y, dz = z - tourManagerAnchor.z;
    if (dx * dx + dy * dy + dz * dz > 2.8 ** 2 || dy > -.20) return false;
    const current = ahead ? readPose(prediction, ahead) : pose;
    const pitchSin = Math.sin(current.pitch), pitchCos = Math.cos(current.pitch);
    const rollSin = Math.sin(current.roll), rollCos = Math.cos(current.roll);
    // Invert the render group's rotation so the hit zones move with the body.
    const tiltedY = dy * pitchCos + dz * pitchSin;
    const localZ = dz * pitchCos - dy * pitchSin;
    const localX = dx * rollCos + tiltedY * rollSin;
    const localY = tiltedY * rollCos - dx * rollSin;
    return hitZones.some(([cx, cy, cz, radius]) =>
      (localX - cx) ** 2 + (localY - cy) ** 2 + (localZ - cz) ** 2 < radius ** 2);
  }

  readPose(pose);
  return { pose, update, hit, contains, get paintTime() { return paintTime; }, get color() { return color; } };
}
