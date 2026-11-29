import { campingGate } from './camping-layout.js';

export const parkingGate = { left: -5.5, right: -1.6 };
export const parkingLot = { left: -46, right: -11, north: 47.4, south: 65 };
export const parkingPassages = [
  { left: parkingGate.left, right: parkingGate.right, north: 42.15, south: 53 },
  { left: -11.25, right: parkingGate.right, north: 47.4, south: 53 },
];

// Keep openings at the festival and between the two rows of cars and the camping lane.
const fenceRuns = [
  [[parkingGate.left, 43], [parkingGate.left, 47.4], [-46, 47.4], [-46, campingGate.z], [campingGate.left, campingGate.z]],
  [[campingGate.right, campingGate.z], [-11, campingGate.z], [-11, 53], [parkingGate.right, 53], [parkingGate.right, 43]],
];
export const parkingFences = fenceRuns.flatMap(run => run.slice(1).map(([x2, z2], index) => {
  const [x1, z1] = run[index];
  return { x1, z1, x2, z2, length: Math.hypot(x2 - x1, z2 - z1), height: 3.8 };
}));

export const parkingVehicles = [
  { kind: 'bus', x: -42.65, z: 53.2, width: 2.95, depth: 8.9, height: 3.45, yaw: 0, color: '#44254f' },
  { kind: 'hatchback', x: -31.8, z: 50.8, width: 1.9, depth: 3.65, height: 1.51, yaw: Math.PI, color: '#bc4c69' },
  { kind: 'estate', x: -27.8, z: 50.8, width: 2.0, depth: 4.45, height: 1.58, yaw: Math.PI, color: '#708bb5' },
  { kind: 'coupe', x: -19.8, z: 50.8, width: 2.06, depth: 4.0, height: 1.26, yaw: Math.PI, color: '#dcb073' },
  { kind: 'van', x: -41.4, z: 61.25, width: 2.34, depth: 5.2, height: 2.28, yaw: 0, color: '#b2d0b6' },
  { kind: 'pickup', x: -33.4, z: 61.25, width: 2.28, depth: 4.8, height: 1.95, yaw: 0, color: '#b76a43' },
  { kind: 'hatchback', x: -29.4, z: 61.25, width: 1.9, depth: 3.65, height: 1.51, yaw: 0, color: '#62a6a2' },
  { kind: 'estate', x: -21.4, z: 61.25, width: 2.0, depth: 4.45, height: 1.58, yaw: 0, color: '#a88ab5' },
  { kind: 'coupe', x: -17.4, z: 61.25, width: 2.06, depth: 4.0, height: 1.26, yaw: 0, color: '#657a9c' },
];
export const parkingLamp = { x: -37.55, z: 49.55, height: 6.65 };
export const tourManagerAnchor = { x: parkingLamp.x + .055, y: parkingLamp.height - .20, z: parkingLamp.z + 1.42 };

function solid(x, z, width, depth, top) {
  return { left: x - width / 2, right: x + width / 2, back: z - depth / 2, front: z + depth / 2, top };
}

export const parkingSolids = [
  ...parkingFences.map(({ x1, z1, x2, z2, height }) =>
    solid((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + .22, Math.abs(z2 - z1) + .22, height)),
  ...parkingVehicles.map(({ x, z, width, depth, height }) => solid(x, z, width, depth, height)),
  solid(parkingLamp.x, parkingLamp.z, .74, .74, parkingLamp.height),
  solid(parkingGate.left, 43, .26, .26, 1.88),
  solid(parkingGate.right, 43, .26, .26, 1.88),
];

export function onParkingGround(x, z, padding = 0) {
  return [parkingLot, ...parkingPassages].some(({ left, right, north, south }) =>
    x >= left - padding && x <= right + padding && z >= north - padding && z <= south + padding);
}

export function inParking(x, z) {
  return z >= 42.38 && onParkingGround(x, z);
}
