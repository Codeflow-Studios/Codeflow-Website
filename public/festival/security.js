import { canWalk, playerFloorHeight, visibleInArea } from './layout.js';

export const walkingSpeed = 7.9;
export const runningSpeed = 13.1;
export const securitySpeed = walkingSpeed * 1.25;
export const chaseDuration = 10;

const posts = [
  { x: -43.1, z: 13.4, heading: Math.PI / 2 }, // Stage Fighters, beside the western lantern
  { x: 13.7, z: -16.8, heading: -Math.PI / 2 }, // Crowd Surfing, between the audience and benches
  { x: 28.9, z: 26.25, heading: Math.PI }, // Merch tent, beside the bench
];
const contactRadius = .84;
const cellSize = 1.25;
const directions = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

function clearPath(from, to, allowHidden) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / .46);
  for (let i = 1; i <= steps; i++) {
    if (!canWalk(from.x + dx * i / steps, from.z + dz * i / steps, allowHidden)) return false;
  }
  return true;
}

function createNavigation() {
  const cachedCells = [new Map(), new Map()];
  const key = (i, j) => i + 256 * j;
  function walkable(i, j, allowHidden) {
    const cells = cachedCells[Number(allowHidden)];
    const index = key(i, j);
    if (!cells.has(index)) cells.set(index, canWalk(i * cellSize, j * cellSize, allowHidden));
    return cells.get(index);
  }

  function nearest(point, allowHidden) {
    const column = Math.round(point.x / cellSize), row = Math.round(point.z / cellSize);
    let best = null;
    for (let j = row - 2; j <= row + 2; j++) {
      for (let i = column - 2; i <= column + 2; i++) {
        if (!walkable(i, j, allowHidden)) continue;
        const cell = { i, j, x: i * cellSize, z: j * cellSize };
        const distance = Math.hypot(cell.x - point.x, cell.z - point.z);
        if (distance >= (best?.distance ?? Infinity) || !clearPath(point, cell, allowHidden)) continue;
        best = { ...cell, distance };
      }
    }
    return best;
  }

  function route(from, to, allowHidden) {
    if (clearPath(from, to, allowHidden)) return [{ x: to.x, z: to.z }];
    const start = nearest(from, allowHidden), end = nearest(to, allowHidden);
    if (!start || !end) return [];

    const estimate = (i, j) => Math.hypot(end.i - i, end.j - j);
    const open = [{ ...start, cost: 0, score: estimate(start.i, start.j), parent: null }];
    const costs = new Map([[key(start.i, start.j), 0]]);
    let closest = open[0];
    for (let visited = 0; open.length && visited < 1400; visited++) {
      let best = 0;
      for (let index = 1; index < open.length; index++) {
        if (open[index].score < open[best].score) best = index;
      }
      const [node] = open.splice(best, 1);
      if (node.cost !== costs.get(key(node.i, node.j))) continue;
      if (estimate(node.i, node.j) < estimate(closest.i, closest.j)) closest = node;
      if (node.i === end.i && node.j === end.j) break;
      for (const [di, dj] of directions) {
        const i = node.i + di, j = node.j + dj;
        const cost = node.cost + Math.hypot(di, dj);
        const index = key(i, j);
        if (cost >= (costs.get(index) ?? Infinity) || !walkable(i, j, allowHidden)) continue;
        // Step around the corner of an obstacle instead of cutting diagonally through it.
        if (di && dj && (!walkable(i, node.j, allowHidden) || !walkable(node.i, j, allowHidden))) continue;
        const point = { x: i * cellSize, z: j * cellSize };
        if (!clearPath(node, point, allowHidden)) continue;
        costs.set(index, cost);
        open.push({ ...point, i, j, cost, score: cost + estimate(i, j), parent: node });
      }
    }
    const points = [];
    const reached = closest.i === end.i && closest.j === end.j;
    if (reached && clearPath(closest, to, allowHidden)) points.push({ x: to.x, z: to.z });
    for (let node = closest; node; node = node.parent) points.push({ x: node.x, z: node.z });
    points.reverse();
    for (let i = points.length - 1; i > 0; i--) {
      if (clearPath(from, points[i], allowHidden)) return points.slice(i);
    }
    return points;
  }

  return route;
}

export function createSecurity() {
  const guards = posts.map(post => ({
    ...post, security: true, barberElevation: null, speed: 0, stride: 0,
    remaining: 0, nextPlan: 0, path: [], paintTime: 0, color: '',
  }));
  const route = createNavigation();

  function stop(guard) {
    guard.remaining = 0;
    guard.speed = 0;
    guard.path = [];
  }

  function provoke(guard, color) {
    guard.paintTime = 5;
    guard.color = color;
    if (guard.remaining > 0) return;
    guard.remaining = chaseDuration;
    guard.nextPlan = 0;
  }

  function touches(guard, player, allowHidden) {
    return Math.hypot(guard.x - player.x, guard.z - player.z) <= contactRadius &&
      Math.abs(playerFloorHeight(guard) - playerFloorHeight(player)) < .85 &&
      clearPath(guard, player, allowHidden);
  }

  function move(guard, player, dt, allowHidden) {
    guard.nextPlan -= dt;
    if (guard.nextPlan <= 0) {
      guard.path = route(guard, player, allowHidden);
      guard.nextPlan = .28;
    }
    let budget = securitySpeed * dt, travelled = 0;
    while (budget > .0001 && guard.path.length) {
      const point = guard.path[0];
      const dx = point.x - guard.x, dz = point.z - guard.z;
      const distance = Math.hypot(dx, dz);
      if (distance < .005) {
        guard.path.shift();
        continue;
      }
      const stride = Math.min(distance, budget);
      const x = guard.x + dx * stride / distance, z = guard.z + dz * stride / distance;
      if (!canWalk(x, z, allowHidden)) {
        guard.nextPlan = 0;
        break;
      }
      const turn = Math.atan2(dx, dz) - guard.heading;
      guard.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-20 * dt));
      Object.assign(guard, { x, z });
      travelled += stride;
      budget -= stride;
      if (stride === distance) guard.path.shift();
    }
    guard.stride += travelled * 2.7;
    guard.speed = dt > 0 ? travelled / dt : 0;
  }

  function update(player, dt, allowHidden = true) {
    for (const guard of guards) {
      guard.paintTime = Math.max(0, guard.paintTime - dt);
      if (!guard.remaining) continue;
      const activeTime = Math.min(guard.remaining, dt);
      if (touches(guard, player, allowHidden)) {
        guards.forEach(stop);
        return true;
      }
      move(guard, player, activeTime, allowHidden);
      if (touches(guard, player, allowHidden)) {
        guards.forEach(stop);
        return true;
      }
      guard.remaining -= activeTime;
      if (guard.remaining < 1e-7) stop(guard);
    }
    return false;
  }

  function hitAt({ x, y, z, area }) {
    return guards.find(guard => {
      if (!visibleInArea(guard.x, guard.z, area)) return false;
      const height = y - playerFloorHeight(guard);
      if (height < .08 || height > 2.68) return false;
      const dx = x - guard.x, dz = z - guard.z;
      const cos = Math.cos(guard.heading), sin = Math.sin(guard.heading);
      const side = dx * cos - dz * sin, front = dx * sin + dz * cos;
      const width = height > 2.15 ? .27 : height > 1.18 ? .57 : .37;
      return (side / width) ** 2 + (front / .33) ** 2 <= 1;
    });
  }

  return { guards, provoke, update, hitAt, get chasing() { return guards.some(guard => guard.remaining > 0); } };
}
