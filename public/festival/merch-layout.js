export const merchStand = { x: 24, z: 30, width: 9, depth: 4.6, color: '#e580e3', label: 'MERCH' };

// Local positive Z faces the path, to the north of the stand.
export const merchCounter = { x: 0, z: .96, width: 6.28, depth: 1.14, height: 1.28 };
export const merchDisplay = { x: 0, z: -1.74, width: 6.45, depth: .54, height: 3.49 };
export const merchCanopy = { width: 10.56, depth: 5.54, bottom: 3.91, height: 4.95 };
export const merchFoot = { x: 3.94, z: 1.79 };

export function merchFixtures() {
  const bases = [];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      bases.push({ x: side * (merchFoot.x - .16), z: end * (merchFoot.z - .05), width: 1.04, depth: .75, height: 3.24 });
    }
  }
  return [...bases, merchCounter, merchDisplay];
}

export function merchNeonPower(time, reduceMotion) {
  if (reduceMotion) return 1;
  const cycle = time % 8.6;
  const flicker = (at, duration) => Math.exp(-(((cycle - at) / duration) ** 2));
  return .98 + .024 * Math.sin(time * 4.1) - .72 * flicker(2.80, .076) -
    .53 * flicker(3.16, .095) - .65 * flicker(7.05, .127);
}
