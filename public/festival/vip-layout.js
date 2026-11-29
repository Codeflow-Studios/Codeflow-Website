export const vipDeck = { left: -65.35, right: -52.9, north: 8.65, south: 30.5, height: 3.65 };
export const vipStairs = { left: -58.85, right: -55.05, north: 30.5, south: 39.35, steps: 14 };
export const vipGate = { north: 37.85, south: 42.15 };
export const vipLanding = { left: vipStairs.left, right: -49.55, north: vipGate.north, south: vipGate.south };
export const vipBar = { x: -63.65, z: 21.4, width: 2.6, depth: 9.15 };
// The north-east corner faces Stage Fighters across the east rail.
export const bookingAgent = { x: vipDeck.right - 1.10, z: vipDeck.north + 1.46, heading: Math.PI / 2 };
const area = [vipDeck, vipStairs, vipLanding];
const edge = .13;

export function onVipGround(x, z, pad = 0) {
  return area.some(({ left, right, north, south }) =>
    x >= left - pad && x <= right + pad && z >= north - pad && z <= south + pad);
}

export function inVip(x, z) { return x <= -50.38 && onVipGround(x, z); }

export function vipFloorHeight(x, z) {
  if (x >= vipDeck.left && x <= vipDeck.right && z >= vipDeck.north && z <= vipDeck.south) return vipDeck.height;
  if (x < vipStairs.left || x > vipStairs.right || z < vipStairs.north || z >= vipStairs.south) return 0;
  return vipDeck.height * (vipStairs.south - z) / (vipStairs.south - vipStairs.north);
}

export const vipDeckRails = [
  [vipDeck.left, vipDeck.north, vipDeck.right, vipDeck.north],
  [vipDeck.left, vipDeck.north, vipDeck.left, vipDeck.south],
  [vipDeck.right, vipDeck.north, vipDeck.right, vipDeck.south],
  [vipDeck.left, vipDeck.south, vipStairs.left, vipDeck.south],
  [vipStairs.right, vipDeck.south, vipDeck.right, vipDeck.south],
];

function solid(left, right, back, front, bottom, top) { return { left, right, back, front, bottom, top }; }
export const vipRailCollision = [
  ...vipDeckRails.map(([x1, z1, x2, z2]) => solid(x1 - edge, x2 + edge, z1 - edge, z2 + edge, vipDeck.height, vipDeck.height + 1.22)),
  solid(vipStairs.left - edge, vipStairs.left + edge, vipStairs.north, vipLanding.south, 0, vipDeck.height + 1.22),
  solid(vipStairs.right - edge, vipStairs.right + edge, vipStairs.north, vipLanding.north, 0, vipDeck.height + 1.22),
  solid(vipLanding.left, -51, vipLanding.south - edge, vipLanding.south + edge, 0, 1.42),
  solid(vipBar.x - vipBar.width / 2, vipBar.x + vipBar.width / 2, vipBar.z - vipBar.depth / 2, vipBar.z + vipBar.depth / 2,
    vipDeck.height, vipDeck.height + 1.15),
];

export function hitsVipFloor({x, y, z}) {
  const floor = vipFloorHeight(x, z);
  return floor > .025 && y < floor - .018 && y > floor - .30;
}
