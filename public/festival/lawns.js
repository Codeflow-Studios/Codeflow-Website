import { canTownResidentWalk, canWalk, clearOfTravelRoutes, hiddenAreaAt, inTown, solids } from './layout.js';
import { cityBlocks } from './surroundings.js';

const parkBlocks = cityBlocks.filter(block => block.type === 'park');
const picnicColors = ['#d57791', '#d2a55d', '#72a9a8', '#aa87c3'];

export const picnicLawns = [
  [-14, -8, -1], [13, -7, -1], [40, 24, 1],
  [23, 74, -1], [-88, 8, 1], [101, -20, 1], [-8, -94, 1], [99, 92, 1],
].map(([x, z, side], index) => {
  const route = [[-1.6, -1.6], [-3.1, -2.2], [-2.9, -5], [2.9, -5], [3.1, -2.2], [1.6, -1.6]]
    .map(([dx, dz]) => [x + dx, z + dz * side]);
  return { x, z, side, route, town: inTown(x, z), color: picnicColors[index % picnicColors.length] };
});

const grassHeightAt = (x, z) => parkBlocks.some(({ x: cx, z: cz, w, d }) =>
  Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2) ? .09 : 0;

const parkBeds = parkBlocks.flatMap(({ x, z, w, d }) => [-1, 1].flatMap(side =>
  [-1, 1].flatMap(row => [.17, .36].map(offset => [x + w * offset * side, z + d * .24 * row]))));
const festivalBeds = [
  [-19, -10], [-16, -14], [-12, -16], [-8.5, 0], [-14.5, 2], [-21, 3], [-28, -10], [-38, -7],
  [9, -16], [13, -14], [18, -9], [19, -4], [22.5, 2], [42, -10], [44, -15], [12, 2.8],
  [-44, 21], [-34, 20], [-27, 21], [-21, 21], [-9, 21], [-10, 32], [-8, 35],
  [8.6, 34], [17, 35], [24, 35], [34, 31], [38, 19.5], [45.5, 22.2], [46, 34],
];
const floralColors = [
  ['#ffd179', '#f094a6', '#ffdbaa'],
  ['#e9b4f1', '#b796f1', '#fbd4be'],
  ['#ff887d', '#ffc49e', '#e898ac'],
];

function freeLawn(x, z, radius) {
  return clearOfTravelRoutes(x, z, radius) && !hiddenAreaAt(x, z) && (canWalk(x, z) || canTownResidentWalk(x, z)) &&
    !solids.some(({ left, right, back, front }) =>
      x + radius > left && x - radius < right && z + radius > back && z - radius < front);
}

function distanceToRoute(x, z, route) {
  return Math.min(...route.map(([ax, az], index) => {
    const [bx, bz] = route[(index + 1) % route.length];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  }));
}

function makeFlowerPatches() {
  const patches = [];
  for (const [index, [x, z]] of [...festivalBeds, ...parkBeds].entries()) {
    const radius = 1.08 + index % 4 * .12;
    if (!freeLawn(x, z, radius) || patches.some(patch =>
      Math.hypot(x - patch.x, z - patch.z) < radius + patch.radius + .25)) continue;
    if (picnicLawns.some(picnic => Math.hypot(x - picnic.x, z - picnic.z) < radius + 1.6 ||
      distanceToRoute(x, z, picnic.route) < radius + .46)) continue;
    const colors = floralColors[index % floralColors.length];
    const flowers = Array.from({ length: 14 }, (_, i) => {
      const angle = i * 2.39996 + index * 1.31;
      const spread = Math.sqrt((i + .4) / 14) * (radius - .24);
      return {
        x: x + Math.cos(angle) * spread, z: z + Math.sin(angle) * spread * .83,
        height: .20 + (i * 13 + index * 7) % 17 * .022,
        color: colors[i % colors.length],
      };
    });
    patches.push({ x, z, radius, y: grassHeightAt(x, z), flowers });
  }
  return patches;
}

export const flowerPatches = makeFlowerPatches();

export function addLawnDetails(THREE, scene) {
  const lawn = new THREE.Group();
  lawn.name = 'Flower gardens and picnic lawns';
  scene.add(lawn);
  const stone = new THREE.IcosahedronGeometry(.5, 0);
  const block = new THREE.BoxGeometry(1, 1, 1);
  const stalk = new THREE.CylinderGeometry(.34, .50, 1, 5);
  const soil = new THREE.CylinderGeometry(.5, .5, 1, 16);
  const grass = new THREE.BufferGeometry();
  grass.setAttribute('position', new THREE.Float32BufferAttribute([
    -.16, 0, -.09, -.04, 0, -.12, -.21, .22, -.14,
    -.05, 0, .05, .06, 0, .08, .04, .35, -.02,
    .05, 0, -.12, .17, 0, -.02, .25, .26, .02,
  ], 3));
  grass.computeVertexNormals();
  const matte = new THREE.MeshStandardMaterial({ roughness: .88 });
  const grassMaterial = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  const petals = new THREE.MeshStandardMaterial({ roughness: .78, emissive: '#6e4c40', emissiveIntensity: .24 });
  const lantern = new THREE.MeshBasicMaterial();
  const stamp = new THREE.Object3D();
  const color = new THREE.Color();
  const batches = new Map();
  function part(name, geometry, material, tint, x, y, z, sx, sy, sz, tilt = 0) {
    const key = name + ':' + geometry.id;
    if (!batches.has(key)) batches.set(key, { name, geometry, material, pieces: [] });
    stamp.position.set(x, y, z);
    stamp.scale.set(sx, sy, sz);
    stamp.rotation.z = tilt;
    stamp.updateMatrix();
    batches.get(key).pieces.push([stamp.matrix.clone(), tint]);
  }

  for (const { x, z, w, d } of parkBlocks) {
    for (let i = 0; i < Math.floor(w * d * .23); i++) {
      const px = x + ((i * .618034 % 1) - .5) * (w - .9);
      const pz = z + ((i * .414214 % 1) - .5) * (d - .9);
      if (!freeLawn(px, pz, .34) ||
        picnicLawns.some(picnic => Math.hypot(px - picnic.x, pz - picnic.z) < 1.65) ||
        flowerPatches.some(patch => Math.hypot(px - patch.x, pz - patch.z) < patch.radius + .08)) continue;
      const size = .64 + i % 7 * .09;
      part('Park meadow grasses', grass, grassMaterial, i % 2 ? '#6d946c' : '#50795e',
        px, .100, pz, size, size, size);
    }
  }

  for (const { x, z, radius, y, flowers } of flowerPatches) {
    part('Garden beds', soil, matte, '#415649', x, y + .021, z, radius * 2, .04, radius * 1.72);
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI * 2 / 7;
      const offset = radius * .77;
      part('Low garden foliage', stone, matte, i % 2 ? '#579d76' : '#6a985f',
        x + Math.cos(angle) * offset, y + .145, z + Math.sin(angle) * offset * .77, .39, .31, .29);
    }
    for (const { x: px, z: pz, height, color } of flowers) {
      part('Wildflower stems', stalk, matte, '#7ba16a', px, y + height / 2, pz, .032, height, .032);
      part('Wildflower leaves', stone, matte, '#739d65', px + .05, y + height * .42, pz, .15, .043, .085, .48);
      part('Wildflowers', stone, petals, color, px, y + height, pz, .235, .13, .235);
      part('Flower centers', stone, matte, '#ffe5a0', px, y + height + .052, pz, .070, .045, .070);
    }
  }

  for (const { x, z, side, color } of picnicLawns) {
    const y = grassHeightAt(x, z);
    part('Picnic blankets', block, matte, color, x, y + .022, z, 2.18, .04, 1.53);
    for (const stripe of [-.61, -.49, .49, .61]) {
      part('Woven blanket stripes', block, matte, '#ebd4b8', x, y + .046, z + stripe, 2.13, .012, .051);
    }
    part('Picnic baskets', block, matte, '#be895d', x + .59, y + .15, z + .18 * side, .39, .22, .29);
    part('Picnic basket lids', block, matte, '#dfb180', x + .59, y + .27, z + .18 * side, .42, .052, .32);
    part('Picnic lantern bases', stalk, matte, '#595269', x - .66, y + .087, z + .26 * side, .21, .12, .21);
    part('Picnic lanterns', soil, lantern, '#ffd296', x - .66, y + .213, z + .26 * side, .146, .16, .146);
    for (const offset of [-.22, .09]) {
      part('Picnic cups', stalk, matte, '#f3a185', x + offset, y + .115, z - .17 * side, .12, .14, .12);
    }
  }

  for (const { name, geometry, material, pieces } of batches.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, pieces.length);
    mesh.name = name;
    pieces.forEach(([matrix, tint], index) => {
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, color.set(tint));
    });
    lawn.add(mesh);
  }
}
