import { backstageBar, backstagePassages, backstageSolids, inBackstage, onBackstageGround, rearGate } from './backstage-layout.js';
import { inParking, onParkingGround, parkingGate, parkingLot, parkingPassages, parkingSolids } from './parking-layout.js';
import { inVip, onVipGround, vipBar, vipFloorHeight, vipGate, vipLanding, vipRailCollision, vipStairs } from './vip-layout.js';
import { barberFloorAt, barberGate, barberStairs, reachesBarberStairs } from './barber-layout.js';
import { campingLane, campingSolids, inCamping, onCampingGround } from './camping-layout.js';
import { merchCanopy, merchFixtures, merchStand } from './merch-layout.js';
import { clearOfParkPaths, clearOfTownPavement, townBounds, townSolids } from './surroundings.js';
import { constructionFenceHeight } from './construction-fence.js';

export const grounds = { minX: -51, maxX: 51, minZ: -43, maxZ: 43 };
export const entrance = { x: -1.2, z: 26 };
export const mainGate = { left: parkingGate.right, right: 5, z: grounds.maxZ };
export const mainGateFence = [mainGate.left, mainGate.z, mainGate.right, mainGate.z];
export const festivalFences = [
  [-51, -43, rearGate.left, -43], [rearGate.right, -43, 51, -43],
  [51, -43, 51, 43], [-51, -43, -51, vipGate.north], [-51, vipGate.south, -51, 43],
  [-51, 43, parkingGate.left, 43], [mainGate.right, 43, 51, 43],
  [vipStairs.right, vipGate.north, -51, vipGate.north],
];
export const wheel = { x: -33, z: -17.8, width: 17.6, depth: 6.4, gap: 3 };
const wheelFront = wheel.z + wheel.depth / 2;
export const wheelExit = { x: wheel.x, z: wheelFront + 1.8 };

export function atWheelEntrance(x, z) {
  return Math.abs(x - wheel.x) < .85 && z <= wheelFront + .02 && z >= wheelFront - .30;
}

export const stagePad = { halfWidth: 3.2, halfDepth: 1.99 };

export const venues = [
  {
    id: 'crowd', title: 'Crowd Surfing', type: 'Crowdsurf arcade',
    color: '#c9fa79', cover: '/skumic/assets/crowd-surfing.webp',
    x: 0, z: -31, width: 24, depth: 12, signHeight: 10.6,
    doorX: 0, doorZ: -20, url: '/skumic/games/crowd-surfing/index.html?v=moshpit-waves-1',
  },
  {
    id: 'fighters', title: 'Stage Fighters', type: 'Meppn, detsn & dokkn',
    color: '#ff9b88', cover: '/skumic/assets/meppn.webp', keyboard: true, scored: false,
    x: -33, z: 0, width: 20, depth: 13, signHeight: 8.6,
    doorX: -33, doorZ: 11, url: 'https://codeflow-studios-production.up.railway.app/skumic-ranked/stage-fighters/?v=fighter-pixel-controls-1',
  },
  {
    id: 'rave', title: 'Rave Rush', type: 'Bluvn goan met Skumic',
    color: '#c4b0ff', cover: '/skumic/assets/bluvn.webp',
    x: 33, z: 0, width: 20, depth: 13, signHeight: 8.8,
    doorX: 33, doorZ: 11, url: 'https://codeflow-studios-production.up.railway.app/games/bluvn-goan/?v=rave-landscape-1',
  },
  {
    id: 'dixie', title: 'Dixie Dash', type: 'Drum-’n-bass arcade',
    color: '#ffa6d3', cover: '/skumic/assets/dixie-dash.webp',
    x: -15, z: 32, width: 13, depth: 7, signHeight: 6.2,
    doorX: -15, doorZ: 38.5, url: '/skumic/games/dixie-dash/index.html?v=dixie-refills-1',
  },
];

export const paths = [
  { x: 0, z: 8, width: 11, depth: 67 },
  { x: 0, z: 11, width: 77, depth: 7 },
  { x: 0, z: -20, width: 32, depth: 14 },
  { x: -33, z: 10, width: 26, depth: 13 },
  { x: 33, z: 10, width: 26, depth: 13 },
  { x: -24, z: 28, width: 16, depth: 10 },
  { x: 23, z: 28, width: 17, depth: 10 },
  { x: -10, z: 27, width: 18, depth: 3.1 },
  { x: 9, z: 28, width: 18, depth: 3.1 },
  { x: -8, z: 38.5, width: 16, depth: 4 },
  { x: 1.65, z: 42, width: 5.2, depth: 2.8 },
];

// Keep the full footprint of landscaping off the paved areas and the access lanes.
const vegetationRoutes = [
  ...paths.map(({ x, z, width, depth }) => ({
    left: x - width / 2, right: x + width / 2, north: z - depth / 2, south: z + depth / 2,
  })),
  ...backstagePassages, ...parkingPassages, campingLane, vipLanding, vipStairs,
  { left: parkingLot.left, right: parkingLot.right, north: 53.7, south: 58.2 },
  { left: campingLane.left, right: campingLane.right, north: campingLane.south, south: campingLane.south + 8.5 },
  { left: wheel.x - wheel.gap / 2, right: wheel.x + wheel.gap / 2, north: wheelFront, south: wheelFront + 2.8 },
];

export function clearOfTravelRoutes(x, z, radius = 0) {
  const margin = radius + .34;
  return clearOfTownPavement(x, z, margin) && clearOfParkPaths(x, z, margin) &&
    !vegetationRoutes.some(({ left, right, north, south }) =>
      x + margin > left && x - margin < right && z + margin > north && z - margin < south);
}

export const sideStands = [
  { x: -27, z: 29, width: 9, depth: 4, color: '#e9ac6e', label: 'FOOD' },
  merchStand,
];

export const festivalBar = { x: 13.2, z: 18.05, width: 10.8, depth: 5.5 };
export const barServingTime = 2.15;
export const drinkPickupTime = .18;
export const drinkAnimationTime = 1.65;
export const drunkennessDuration = 10;
export const sicknessDelay = .32;
export const retchDuration = 2;
export const sleeveWipeDuration = .72;

export function sicknessPose(elapsed) {
  const smooth = value => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };
  return {
    bend: .88 * smooth(elapsed / .24) * (1 - smooth((elapsed - retchDuration) / .56)),
    heave: elapsed < retchDuration ? Math.sin(elapsed * 11) * .09 * smooth(elapsed / .25) : 0,
    wipe: smooth((elapsed - retchDuration) / .18) * (1 - smooth((elapsed - retchDuration - .40) / .32)),
    wipeTravel: smooth((elapsed - retchDuration - .18) / .22),
  };
}
export const barSides = [
  { direction: 'north', heading: Math.PI, normalX: 0, normalZ: -1, offset: -1.95 },
  { direction: 'east', heading: Math.PI / 2, normalX: 1, normalZ: 0, offset: 0 },
  { direction: 'south', heading: 0, normalX: 0, normalZ: 1, offset: 1.95 },
  { direction: 'west', heading: -Math.PI / 2, normalX: -1, normalZ: 0, offset: 0 },
];

export function barCounterAt(x, z) {
  const atEastCounter = bar => {
    const gap = x - bar.x - bar.width / 2;
    return gap >= 0 && gap <= 2.45 && Math.abs(z - bar.z) <= bar.depth / 2;
  };
  if (inBackstage(x, z) && atEastCounter(backstageBar)) return 'backstage';
  if (inVip(x, z) && atEastCounter(vipBar)) return 'vip';
  const dx = x - festivalBar.x, dz = z - festivalBar.z;
  for (const side of barSides) {
    const normal = dx * side.normalX + dz * side.normalZ;
    const along = dx * side.normalZ + dz * side.normalX;
    const depth = (side.normalX ? festivalBar.width : festivalBar.depth) / 2;
    const width = (side.normalX ? festivalBar.depth : festivalBar.width) / 2;
    if (normal >= depth && normal <= depth + 2.3 && Math.abs(along) <= width) return side.direction;
  }
  return null;
}

export function drinkLift(progress) {
  const phase = Math.max(0, Math.min(1, (progress - .11) / .24, (1 - progress) / .32));
  return phase * phase * (3 - 2 * phase);
}

export function drinkReady(service, side, time) {
  const elapsed = time - service.started;
  return service.side === side && elapsed >= barServingTime && elapsed < barServingTime + drinkPickupTime;
}

export const benches = [
  [-17, -13], [-21, -17], [17, -13], [21, -17],
  [-13, 22], [31.2, 24.6],
];

export const lanterns = [
  [-8, 39], [8, 39], [-8, 23], [8, 23], [-8, 3], [8, 3], [-8, -12], [8, -12],
  [-20, 7], [-44, 17], [20, 7], [44, 17], [-44, -12], [44, -12], [-16, -29], [16, -29],
];

export const trees = [
  [-39, -30, 6.3], [-42, -24, 7.5], [-35, -22, 5.7], [-29, -34, 6.6], [-27, -22, 4.8],
  [35, -28, 7.1], [41, -25, 5.6], [30, -35, 5.4], [23, -29, 6.1],
  [-45, 27, 5.8], [-39, 36, 6.8], [41, 27, 7.6], [44, 35, 5.9], [34, 36, 5.0],
].filter(([x, z, size]) => clearOfTravelRoutes(x, z, size * .41));

export const bounds = (x, z, width, depth, top) => ({
  left: x - width / 2, right: x + width / 2, back: z - depth / 2, front: z + depth / 2, top,
});

const wheelFootprint = bounds(wheel.x, wheel.z, wheel.width, wheel.depth, 14);
const merchRoof = { ...bounds(merchStand.x, merchStand.z, merchCanopy.width, merchCanopy.depth, merchCanopy.height), bottom: merchCanopy.bottom };
export const solids = [
  wheelFootprint,
  ...venues.map(({ x, z, width, depth, signHeight }) => bounds(x, z, width, depth, signHeight)),
  ...sideStands.filter(stand => stand !== merchStand).map(({ x, z, width, depth }) => bounds(x, z, width, depth, 4.4)),
  ...merchFixtures().map(({ x, z, width, depth, height }) =>
    bounds(merchStand.x - x, merchStand.z - z, width, depth, height)),
  merchRoof,
  bounds(festivalBar.x, festivalBar.z, festivalBar.width, festivalBar.depth, 1.24),
  bounds(barberGate.left, barberGate.z, .15, .15, 4.7),
  bounds(barberGate.right, barberGate.z, .15, .15, 4.7),
  ...benches.map(([x, z]) => bounds(x, z, 3.4, 1.5, .95)),
  ...lanterns.map(([x, z]) => bounds(x, z, 0.65, 0.65, 5.74)),
  ...trees.map(([x, z, size]) => bounds(x, z, size * .21, size * .21, size)),
  bounds(-6, 41, 1.25, 1.25, 4.88), bounds(6, 41, 1.25, 1.25, 4.88),
  ...[...festivalFences, mainGateFence].map(([x, z, endX, endZ]) =>
    bounds((x + endX) / 2, (z + endZ) / 2, Math.abs(endX - x) + .18, Math.abs(endZ - z) + .18, constructionFenceHeight)),
  ...backstageSolids,
  ...parkingSolids,
  ...campingSolids,
  ...vipRailCollision,
  ...townSolids,
];

export function playerFloorHeight(player) {
  return player.barberElevation ?? vipFloorHeight(player.x, player.z);
}

export function hiddenAreaAt(x, z, barberElevation = null) {
  if (barberElevation !== null) return 'barber';
  if (inBackstage(x, z)) return 'backstage';
  if (inParking(x, z)) return 'parking';
  if (inCamping(x, z)) return 'camping';
  if (inVip(x, z)) return 'vip';
  return null;
}

export function visibleInArea(x, z, area, source) {
  const location = source === 'barber' ? source : hiddenAreaAt(x, z);
  return location === null || location === area || (area === 'camping' && location === 'parking');
}

export function movePlayer(player, x, z, allowHiddenAreas) {
  if (player.barberElevation != null) {
    const floor = barberFloorAt(x, z, true);
    if (floor !== null) {
      Object.assign(player, { x, z, barberElevation: floor });
      return;
    }
    if (player.z < barberStairs.south && z >= barberStairs.south && canWalk(x, z, true)) {
      Object.assign(player, { x, z, barberElevation: null });
    }
    return;
  }
  if (allowHiddenAreas && reachesBarberStairs(player.x, player.z, x, z)) {
    Object.assign(player, { x, z, barberElevation: barberFloorAt(x, z, false) });
    return;
  }
  if (canWalk(x, z, allowHiddenAreas)) Object.assign(player, { x, z });
}

const walkRadius = .62;
const wheelOpening = { halfWidth: .85, back: wheelFront - .30 };
const insideFestival = (x, z) => x > grounds.minX + walkRadius && x < grounds.maxX - walkRadius &&
  z > grounds.minZ + walkRadius && z < grounds.maxZ - walkRadius;
const onHiddenGround = (x, z) => onBackstageGround(x, z) || onParkingGround(x, z) ||
  onVipGround(x, z) || onCampingGround(x, z);

export function inTown(x, z) {
  const outside = x < grounds.minX || x > grounds.maxX || z < grounds.minZ || z > grounds.maxZ;
  return outside && !onHiddenGround(x, z) &&
    x > townBounds.minX && x < townBounds.maxX && z > townBounds.minZ && z < townBounds.maxZ;
}

function onWalkableGround(x, z, allowHiddenAreas) {
  return insideFestival(x, z) || (allowHiddenAreas && onHiddenGround(x, z));
}

function clearsObstacles(x, z, allowHiddenAreas) {
  return !solids.some(solid => {
    if (solid === merchRoof) return false;
    if (solid === wheelFootprint && allowHiddenAreas &&
      Math.abs(x - wheel.x) < wheelOpening.halfWidth && z >= wheelOpening.back) return false;
    const { left, right, back, front } = solid;
    return x + walkRadius > left && x - walkRadius < right && z + walkRadius > back && z - walkRadius < front;
  });
}

export function canWalk(x, z, allowHiddenAreas = false) {
  return onWalkableGround(x, z, allowHiddenAreas) && clearsObstacles(x, z, allowHiddenAreas);
}

export function canTownResidentWalk(x, z) {
  return inTown(x, z) && clearsObstacles(x, z, false);
}

const expanded = ({ left, right, back, front }) => ({
  left: left - walkRadius, right: right + walkRadius, back: back - walkRadius, front: front + walkRadius,
});
const walkObstacles = solids.filter(solid => solid !== merchRoof && solid !== wheelFootprint).map(expanded);
const wheelObstacle = expanded(wheelFootprint);
const wheelObstaclesWithOpening = [
  { ...wheelObstacle, right: wheel.x - wheelOpening.halfWidth },
  { ...wheelObstacle, left: wheel.x + wheelOpening.halfWidth },
  { ...wheelObstacle, front: wheelOpening.back },
];

// Test the whole segment against each obstacle, including corners between sampled positions.
export function canWalkBetween(from, to, allowHiddenAreas) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const minX = Math.min(from.x, to.x), maxX = Math.max(from.x, to.x);
  const minZ = Math.min(from.z, to.z), maxZ = Math.max(from.z, to.z);
  function crosses({ left, right, back, front }) {
    if (minX >= right || maxX <= left || minZ >= front || maxZ <= back) return false;
    const tx1 = (left - from.x) / dx, tx2 = (right - from.x) / dx;
    const tz1 = (back - from.z) / dz, tz2 = (front - from.z) / dz;
    return Math.max(0, Math.min(tx1, tx2), Math.min(tz1, tz2)) <
      Math.min(1, Math.max(tx1, tx2), Math.max(tz1, tz2));
  }
  if (walkObstacles.some(crosses) || (allowHiddenAreas ? wheelObstaclesWithOpening.some(crosses) : crosses(wheelObstacle))) return false;
  if (insideFestival(from.x, from.z) && insideFestival(to.x, to.z)) return true;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .30));
  for (let i = 0; i <= steps; i++) {
    const x = from.x + dx * i / steps, z = from.z + dz * i / steps;
    if (!onWalkableGround(x, z, allowHiddenAreas)) return false;
  }
  return true;
}
