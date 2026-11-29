// The right entrance post is the western post of the merch bunting.
export const barberGate = { left: 14.55, right: 17, z: 25 };
export const barberDeck = { left: 7.8, right: 18.6, north: 15.30, south: 20.80, height: 3.18 };
export const barberStairs = { left: barberGate.left, right: barberGate.right, north: barberDeck.south, south: barberGate.z, steps: 12 };
export const barberChair = { x: 11.75, z: 18.25 };
export const barberPatient = { x: barberChair.x - .72, y: barberDeck.height + 1.19, z: barberChair.z };
const radius = .46;
const stairWidth = radius * .62;

// The bar and roof share the same footprint. Only the stairs switch between floors.
export function barberFloorAt(x, z, onBarberFloor) {
  if (x > barberStairs.left + stairWidth && x < barberStairs.right - stairWidth && z >= barberStairs.north && z < barberStairs.south) {
    return barberDeck.height * (barberStairs.south - z) / (barberStairs.south - barberStairs.north);
  }
  if (!onBarberFloor || x < barberDeck.left + radius || x > barberDeck.right - radius ||
      z < barberDeck.north + radius || z >= barberDeck.south ||
      (z > barberDeck.south - radius && (x < barberStairs.left + stairWidth || x > barberStairs.right - stairWidth))) return null;
  if ((Math.abs(x - barberChair.x - .12) < 1.45 && Math.abs(z - barberChair.z) < .79) ||
      (Math.abs(x - 9.68) < .82 && Math.abs(z - 16.64) < .68)) return null;
  return barberDeck.height;
}

export function reachesBarberStairs(x, z, nextX, nextZ) {
  return z >= barberStairs.south && nextZ < barberStairs.south && x === nextX &&
    nextX > barberStairs.left + stairWidth && nextX < barberStairs.right - stairWidth;
}

export function hitsBarberDeck({ x, y, z, area }) {
  if (area !== 'barber') return false;
  const { left, right, north, south, height } = barberDeck;
  if (x >= left && x <= right && z >= north && z <= south && y < height) return true;
  if (y < height || y > height + 1.02) return false;
  return (z >= north - .07 && z <= south + .07 && (Math.abs(x - left) < .10 || Math.abs(x - right) < .10)) ||
    (x >= left && x <= right && (Math.abs(z - north) < .10 ||
      (Math.abs(z - south) < .10 && (x < barberStairs.left || x > barberStairs.right))));
}
