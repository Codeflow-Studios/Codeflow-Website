import { constructionFenceHeight } from './construction-fence.js';

export const campingGate = { left: -27.28, right: -23.52, z: 65 };
export const campsite = { left: -61.8, right: -11.2, north: 70.7, south: 101.5 };
export const campingLane = { left: campingGate.left, right: campingGate.right, north: campingGate.z, south: campsite.north };
export const campingLamps = [[-27.9, 77.1], [-44.45, 88.6], [-22.3, 90.9], [-51.2, 96.5]];
// Stand at the far end of the main camping path, facing the entrance.
export const magicVisitor = {
  x: (campingLane.left + campingLane.right) / 2,
  z: campsite.south - 2.1,
  heading: Math.PI,
};
export const groupieTent = { x: -56.2, z: 75.2, width: 5.25, depth: 4.95, height: 3.45, kind: 'dome', color: '#516bd7', open: true };

// Leave parallel cross aisles between the pitches and a clear path from the gate.
const pitches = [
  [-48.7, 74.9, 'ridge', 3.9, 3.35, 2.15], [-40.8, 74.9, 'dome', 3.8, 3.5, 2.2],
  [-33.4, 75.0, 'tunnel', 3.35, 3.9, 2.3], [-20.1, 75.0, 'ridge', 3.25, 3.20, 1.92], [-14.85, 75.15, 'dome', 3.15, 3.4, 1.85],
  [-57.2, 82.4, 'tunnel', 4.2, 4.15, 2.46], [-49.9, 81.8, 'dome', 3.6, 3.2, 2.07],
  [-42.2, 81.8, 'ridge', 4.2, 3.65, 2.43], [-34.2, 82.4, 'dome', 3.2, 3.75, 1.87],
  [-20.0, 81.8, 'tunnel', 3.3, 4.4, 2.12], [-14.7, 82.4, 'ridge', 3.3, 3.2, 2.18],
  [-56.9, 89.8, 'dome', 3.9, 4.35, 2.27], [-49.25, 89.1, 'ridge', 3.25, 3.7, 1.98],
  [-40.25, 89.4, 'tunnel', 4.3, 4.3, 2.59], [-32.65, 89.4, 'ridge', 3.3, 3.5, 2.03], [-15.8, 89.3, 'dome', 4.2, 3.95, 2.29],
  [-57.15, 97.25, 'ridge', 4.25, 4.05, 2.31], [-45.6, 97.2, 'dome', 4.0, 4.15, 2.32],
  [-36.9, 96.85, 'ridge', 4.6, 3.6, 2.36], [-29.85, 97.1, 'dome', 3.3, 3.9, 2.08],
  [-20.7, 96.5, 'tunnel', 3.45, 4.55, 2.27], [-14.8, 97.0, 'ridge', 3.25, 3.7, 2.16],
];
const colors = ['#d08d52', '#658677', '#7472ab', '#b15a5d', '#7196ad', '#b79a5d', '#5d9184'];
export const campingTents = [groupieTent, ...pitches.map(([x, z, kind, width, depth, height], i) =>
  ({ x, z, kind, width, depth, height, color: colors[(i * 5 + Math.floor(i / 3)) % colors.length] }))
  .filter(tent => tent.x !== -57.2 || tent.z !== 82.4)];

export const campingRoutes = [
  [[-56.6, 78.8], [-53.05, 78.8], [-53.05, 85.4], [-56.6, 85.4]],
  [[-45.15, 78.6], [-36.9, 78.6], [-36.9, 85.6], [-45.15, 85.6]],
  [[-28.8, 78.6], [-22.9, 78.6], [-22.9, 85.4], [-28.8, 85.4]],
  [[-60.0, 93.6], [-53.1, 93.6], [-53.1, 85.6], [-60.0, 85.6]],
  [[-46.7, 92.8], [-45.45, 92.8], [-45.45, 86.1], [-46.7, 86.1]],
  [[-36.65, 93.1], [-32, 93.1], [-27, 93.1], [-27, 86.6], [-36.65, 86.6]],
  [[-25.5, 74.0], [-25.5, 79.4], [-24, 79.4], [-24, 74.0]],
  [[-17.48, 78.6], [-12.25, 78.6], [-12.25, 85.8], [-17.48, 85.8]],
];

export const campingRails = [
  [campingLane.left, campingLane.north, campingLane.left, campingLane.south],
  [campingLane.right, campingLane.north, campingLane.right, campingLane.south],
  [campsite.left, campsite.north, campingLane.left, campsite.north],
  [campingLane.right, campsite.north, campsite.right, campsite.north],
  [campsite.left, campsite.north, campsite.left, campsite.south],
  [campsite.right, campsite.north, campsite.right, campsite.south],
  [campsite.left, campsite.south, campsite.right, campsite.south],
];

function solid(x, z, width, depth, top) {
  return { left: x - width / 2, right: x + width / 2, back: z - depth / 2, front: z + depth / 2, top };
}
export const campingSolids = [
  ...campingRails.map(([x1, z1, x2, z2]) => solid((x1 + x2) / 2, (z1 + z2) / 2,
    Math.abs(x2 - x1) + .22, Math.abs(z2 - z1) + .22, constructionFenceHeight)),
  ...campingTents.filter(tent => !tent.open).map(({ x, z, width, depth, height }) => solid(x, z, width, depth, height)),
  ...campingLamps.map(([x, z]) => solid(x, z, .60, .60, 5.4)),
  solid(magicVisitor.x, magicVisitor.z, .70, .62, 2.4),
  ...[-1, 1].map(side => solid(groupieTent.x + side * (groupieTent.width / 2 - .40), groupieTent.z, .47, groupieTent.depth - .10, 2.6)),
  solid(groupieTent.x, groupieTent.z - groupieTent.depth / 2, groupieTent.width - .50, .30, 2.7),
];

export function onCampingGround(x, z, pad = 0) {
  return [campsite, campingLane].some(({ left, right, north, south }) =>
    x >= left - pad && x <= right + pad && z >= north - pad && z <= south + pad);
}

export function inCamping(x, z) { return z > campingGate.z && onCampingGround(x, z); }

export function atMagicVisitor(x, z) {
  if (!inCamping(x, z)) return false;
  const dx = x - magicVisitor.x, dz = z - magicVisitor.z;
  const distance = Math.hypot(dx, dz);
  const forward = dx * Math.sin(magicVisitor.heading) + dz * Math.cos(magicVisitor.heading);
  return distance > .55 && distance <= 2.65 && forward >= distance * .50;
}

export function hitGroupie({ x, y, z, area }) {
  if (area !== 'camping') return false;
  const dx = x - groupieTent.x, dz = z - groupieTent.z;
  const torso = (dx / .49) ** 2 + ((y - .37) / .34) ** 2 + (dz / .58) ** 2;
  const head = (dx / .37) ** 2 + ((y - .58) / .35) ** 2 + ((dz + .78) / .43) ** 2;
  const limbs = ((Math.abs(dx) - .54) / .33) ** 2 + ((y - .32) / .23) ** 2 + ((dz - .32) / .93) ** 2;
  return torso < 1 || head < 1 || limbs < 1;
}
