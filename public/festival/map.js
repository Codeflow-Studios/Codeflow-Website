import { canWalk, canWalkBetween, festivalBar, grounds, hiddenAreaAt, inTown, mainGate, paths, sideStands, venues } from './layout.js';
import { cityBlocks, streets, townBounds, townBuildings } from './surroundings.js';

function createNavigation(bounds, step) {
  const columns = Math.ceil((bounds.maxX - bounds.minX) / step);
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / step);
  const startX = bounds.minX + step / 2;
  const startZ = bounds.minZ + step / 2;
  const cells = Array.from({ length: columns * rows }, (_, i) => ({
    x: startX + i % columns * step,
    z: startZ + Math.floor(i / columns) * step,
  }));
  const walkable = cells.map(({ x, z }) => canWalk(x, z));
  const directions = new Int32Array(cells.length);
  let destination, lastX, lastZ;
  let way = [];

  function closestCell(x, z) {
    const column = Math.round((x - startX) / step);
    const row = Math.round((z - startZ) / step);
    let result = -1;
    let best = Infinity;
    for (let r = Math.max(0, row - 2); r <= Math.min(rows - 1, row + 2); r++) {
      for (let c = Math.max(0, column - 2); c <= Math.min(columns - 1, column + 2); c++) {
        const index = r * columns + c;
        if (!walkable[index]) continue;
        const position = cells[index];
        const distance = (position.x - x) ** 2 + (position.z - z) ** 2;
        if (distance < best && canWalkBetween({ x, z }, position)) {
          best = distance;
          result = index;
        }
      }
    }
    return result;
  }

  function aimAt(goal) {
    const end = closestCell(goal.doorX, goal.doorZ);
    directions.fill(-1);
    if (end < 0) return;
    directions[end] = end;
    const queue = [end];
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i], column = current % columns;
      const adjacent = [column ? current - 1 : -1, column < columns - 1 ? current + 1 : -1, current - columns, current + columns];
      for (const neighbor of adjacent) {
        if (!walkable[neighbor] || directions[neighbor] >= 0 || !canWalkBetween(cells[current], cells[neighbor])) continue;
        directions[neighbor] = current;
        queue.push(neighbor);
      }
    }
  }

  return (player, goal) => {
    if (goal === destination && player.x === lastX && player.z === lastZ) return way;
    if (goal !== destination) {
      destination = goal;
      aimAt(goal);
    }
    lastX = player.x;
    lastZ = player.z;
    way = [];
    for (let index = closestCell(player.x, player.z); directions[index] >= 0; index = directions[index]) {
      way.push(cells[index]);
      if (directions[index] === index) break;
    }
    return way;
  };
}

function projectMap(width, height, bounds, town) {
  const spanX = bounds.maxX - bounds.minX, spanZ = bounds.maxZ - bounds.minZ;
  const scale = Math.min((width - 36) / spanX, (height - 27) / spanZ);
  const left = (width - spanX * scale) / 2, top = (height - spanZ * scale) / 2;
  const xAt = x => left + (x - bounds.minX) * scale;
  const zAt = z => top + (z - bounds.minZ) * scale;
  const terrain = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = terrain.getContext('2d');
  const rectangle = (x, z, w, d) => ctx.fillRect(xAt(x - w / 2), zAt(z - d / 2), w * scale, d * scale);
  ctx.fillStyle = '#151e20';
  ctx.fillRect(0, 0, width, height);
  if (town) {
    ctx.fillStyle = '#26333b';
    ctx.fillRect(left, top, spanX * scale, spanZ * scale);
    ctx.fillStyle = '#626773';
    for (const street of streets) rectangle(...street);
    ctx.fillStyle = '#497668';
    for (const { x, z, w, d, type } of cityBlocks) if (type === 'park') rectangle(x, z, w, d);
    ctx.fillStyle = '#8d7f91';
    for (const { x, z, width, depth } of townBuildings) rectangle(x, z, width, depth);
  }
  ctx.fillStyle = '#263433';
  ctx.strokeStyle = '#55635c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(xAt(grounds.minX), zAt(grounds.minZ), (grounds.maxX - grounds.minX) * scale,
    (grounds.maxZ - grounds.minZ) * scale, town ? 3 : 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5b5650';
  for (const { x, z, width, depth } of paths) rectangle(x, z, width, depth);
  ctx.fillStyle = '#8f8170';
  for (const { x, z, width, depth } of sideStands) rectangle(x, z, width, depth);
  ctx.fillStyle = '#90a99f';
  rectangle(festivalBar.x, festivalBar.z, festivalBar.width, festivalBar.depth);
  for (const zone of venues) {
    ctx.strokeStyle = zone.color;
    ctx.fillStyle = zone.color + '33';
    ctx.beginPath();
    ctx.roundRect(xAt(zone.x - zone.width / 2), zAt(zone.z - zone.depth / 2), zone.width * scale, zone.depth * scale, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#f1ef9a';
  rectangle((mainGate.left + mainGate.right) / 2, mainGate.z, 7.6, town ? 3.2 : 1.8);
  return { terrain, xAt, zAt };
}

export function createMap(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const festival = projectMap(width, height, grounds, false);
  const streetsView = projectMap(width, height, townBounds, true);
  let festivalRoutes, townRoutes;
  return (player, marked, visited) => {
    const town = inTown(player.x, player.z);
    const { terrain, xAt, zAt } = town ? streetsView : festival;
    ctx.drawImage(terrain, 0, 0);
    const hiddenPlayer = hiddenAreaAt(player.x, player.z, player.barberElevation);
    if (marked && !hiddenPlayer) {
      const route = town ? (townRoutes ??= createNavigation(townBounds, 2.5)) :
        (festivalRoutes ??= createNavigation(grounds, 2));
      const way = route(player, marked);
      if (way.length) {
        ctx.beginPath();
        ctx.moveTo(xAt(player.x), zAt(player.z));
        for (const step of way) ctx.lineTo(xAt(step.x), zAt(step.z));
        ctx.lineTo(xAt(marked.doorX), zAt(marked.doorZ));
        ctx.strokeStyle = marked.color;
        ctx.lineWidth = 2.7;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const zone of venues) {
      ctx.save();
      ctx.translate(xAt(zone.x), zAt(zone.z));
      ctx.rotate(Math.PI / 4);
      const size = zone === marked ? 13 : 10;
      ctx.fillStyle = zone.color;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      if (visited.has(zone.id)) {
        ctx.fillStyle = '#243032';
        ctx.fillRect(-2, -2, 4, 4);
      }
      ctx.restore();
    }

    if (hiddenPlayer) return;
    ctx.save();
    ctx.translate(xAt(player.x), zAt(player.z));
    ctx.rotate(-player.heading);
    ctx.beginPath();
    ctx.moveTo(0, 8.2);
    ctx.lineTo(-6.2, -5.0);
    ctx.lineTo(0, -3.2);
    ctx.lineTo(6.2, -5.0);
    ctx.closePath();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0a161b';
    ctx.stroke();
    ctx.fillStyle = '#fffbe2';
    ctx.fill();
    ctx.restore();
  };
}
