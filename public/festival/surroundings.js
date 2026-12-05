export const townBounds = { minX: -130, maxX: 130, minZ: -130, maxZ: 130 };

// Coordinates outside the festival railings leave the parking, camping, VIP and backstage routes clear.
export const streets = [
  [-3, -75, 145, 7], [66, 16, 7, 184], [-72, 16, 7, 184], [-3, 108, 145, 7],
  [2, 48.8, 5.2, 12.4], [31, 55, 70, 6], [34, 85, 64, 6], [2, 81, 6, 52],
  [-3, -108, 145, 6], [96, -37, 57, 6], [96, 42, 57, 6],
  [-99, -32, 54, 6], [-99, 44, 54, 6],
];

export const cityBlocks = [
  { x: -45, z: -89, w: 42, d: 18, type: 'houses' },
  { x: 0, z: -89, w: 35, d: 18, type: 'park' },
  { x: 46, z: -89, w: 44, d: 18, type: 'apartments' },
  { x: -45, z: -52, w: 20, d: 12, type: 'park' },
  { x: 51, z: -53, w: 18, d: 13, type: 'houses' },
  { x: -57, z: -26, w: 11, d: 22, type: 'houses' },
  { x: 57, z: -28, w: 9, d: 23, type: 'park' },
  { x: 57, z: 16, w: 9, d: 23, type: 'houses' },
  { x: 28, z: 47, w: 37, d: 7, type: 'houses' },
  { x: 30, z: 70, w: 39, d: 20, type: 'park' },
  { x: 35, z: 96, w: 44, d: 12, type: 'apartments' },
  { x: -94, z: -58, w: 33, d: 24, type: 'apartments' },
  { x: -93, z: -2, w: 28, d: 33, type: 'park' },
  { x: -99, z: 28, w: 43, d: 18, type: 'houses' },
  { x: -99, z: 66, w: 43, d: 27, type: 'apartments' },
  { x: -96, z: 94, w: 33, d: 14, type: 'park' },
  { x: 96, z: -59, w: 44, d: 26, type: 'apartments' },
  { x: 93, z: -16, w: 33, d: 23, type: 'park' },
  { x: 94, z: 17, w: 39, d: 25, type: 'apartments' },
  { x: 94, z: 67, w: 39, d: 28, type: 'houses' },
  { x: 94, z: 98, w: 35, d: 19, type: 'park' },
  { x: -44, z: 118, w: 42, d: 11, type: 'houses' },
  { x: 25, z: 118, w: 48, d: 11, type: 'houses' },
  { x: -37, z: -120, w: 56, d: 12, type: 'apartments' },
  { x: 40, z: -120, w: 43, d: 12, type: 'apartments' },
];

const within = (x, z, centerX, centerZ, w, d, margin) =>
  Math.abs(x - centerX) < w / 2 + margin && Math.abs(z - centerZ) < d / 2 + margin;

export function developedGround(x, z, margin) {
  return streets.some(([cx, cz, w, d]) => within(x, z, cx, cz, w, d, margin + 1.2)) ||
    cityBlocks.some(block => within(x, z, block.x, block.z, block.w, block.d, margin));
}

function buildingsOn(block) {
  const house = block.type === 'houses';
  const columns = Math.max(1, Math.floor(block.w / (house ? 7.3 : 10.1)));
  const rows = block.d > 23 ? 2 : 1;
  const lotWidth = block.w / columns, lotDepth = block.d / rows;
  return Array.from({ length: columns * rows }, (_, index) => {
    const column = index % columns, row = Math.floor(index / columns);
    const x = block.x - block.w / 2 + lotWidth * (column + .5);
    const z = block.z - block.d / 2 + lotDepth * (row + .5);
    const variation = ((index * 17 + Math.abs(block.z) * 13 + Math.abs(block.x) * 19) % 29) / 28;
    return { x, z, width: lotWidth * (.70 + variation * .15), depth: lotDepth * (.59 + variation * .14), house };
  });
}

function parkFixtures({ x, z, w, d }) {
  const fountain = { x, z, radius: Math.min(w, d) * .145 };
  const benches = [-1, 1].map(side => ({ x: x + w * .26 * side, z: z + 1.75 * side, length: Math.min(w * .24, 2.2), side }));
  const trees = [-1, 1].flatMap(side => [-1, 1].map(row => ({ x: x + side * w * .29, z: z + row * d * .31, side, row })));
  const lights = [-1, 1].map(side => [x + w * .42 * side, z + 1.9]);
  return { fountain, benches, trees, lights };
}

const parks = cityBlocks.filter(block => block.type === 'park');
const streetLights = streets.flatMap(([x, z, width, depth]) => {
  const horizontal = width > depth;
  const halfLength = (horizontal ? width : depth) / 2;
  const lights = [];
  for (let offset = -halfLength + 10; offset < halfLength - 7; offset += 18) {
    const point = horizontal ? [x + offset, z + depth / 2 + .76] : [x - width / 2 - .76, z + offset];
    if (!streets.some(([cx, cz, w, d]) => within(...point, cx, cz, w, d, 0))) lights.push(point);
  }
  return lights;
});

const wallWidth = .92;
const edgeWalls = [
  [0, townBounds.minZ, 261, wallWidth], [0, townBounds.maxZ, 261, wallWidth],
  [townBounds.minX, 0, wallWidth, 261], [townBounds.maxX, 0, wallWidth, 261],
];
const wallHeight = 3.2;
const edgeBuildings = edgeWalls.flatMap(([x, z, w, d], side) => {
  const horizontal = w > d;
  return [-111, -73, -39, -5, 28, 63, 102].map((offset, index) => {
    const along = offset + side * 2.35;
    const facade = 13 + (index * 7 + side * 3) % 12;
    const cross = 5.4;
    return {
      x: horizontal ? along : x + Math.sign(x) * 2.1,
      z: horizontal ? z + Math.sign(z) * 2.1 : along,
      width: horizontal ? facade : cross,
      depth: horizontal ? cross : facade,
      house: index % 3 === 1,
    };
  });
});
export const townBuildings = [...cityBlocks.filter(block => block.type !== 'park').flatMap(buildingsOn), ...edgeBuildings]
  .map((building, index) => {
    const floors = building.house ? 2 + index % 2 : 3 + index % 6;
    return { ...building, floors, height: floors * (building.house ? 2.25 : 2.75) };
  });
const solidAt = (x, z, width, depth, top) =>
  ({ left: x - width / 2, right: x + width / 2, back: z - depth / 2, front: z + depth / 2, top });

export const townSolids = [
  ...townBuildings.map(({ x, z, width, depth, height, house }) => solidAt(x, z, width + .8, depth + .8, height + (house ? 1.35 + width * .12 : 1.17))),
  ...edgeWalls.map(([x, z, w, d]) => solidAt(x, z, w, d, wallHeight)),
  ...streetLights.map(([x, z]) => solidAt(x, z, .24, .24, 3.98)),
  ...parks.flatMap(park => {
    const { fountain, benches, trees, lights } = parkFixtures(park);
    const size = fountain.radius * 1.85;
    return [
      solidAt(fountain.x, fountain.z, size, size, 1.4),
      ...benches.map(({ x, z, length }) => solidAt(x, z, length, .66, 1.01)),
      ...trees.map(({ x, z }) => solidAt(x, z, .36, .36, 2.2)),
      ...lights.map(([x, z]) => solidAt(x, z, .24, .24, 3.98)),
    ];
  }),
];

export function addSurroundings(THREE, scene, random) {
  const city = new THREE.Group();
  city.name = 'Neighborhoods around the festival';
  scene.add(city);

  const outerMeadow = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: '#354153' }));
  outerMeadow.name = 'Land beyond the festival';
  outerMeadow.rotation.x = -Math.PI / 2;
  outerMeadow.position.y = -.14;
  city.add(outerMeadow);

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const disc = new THREE.CylinderGeometry(.5, .5, 1, 20);
  const crown = new THREE.IcosahedronGeometry(.5, 0);
  const gable = new THREE.Shape();
  gable.moveTo(-.5, 0);
  gable.lineTo(.5, 0);
  gable.lineTo(0, 1);
  gable.closePath();
  const roof = new THREE.ExtrudeGeometry(gable, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  const matte = new THREE.MeshStandardMaterial({ roughness: .88 });
  const lamps = new THREE.MeshBasicMaterial();
  const pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const lightPool = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      void main() {
        float light = 1. - smoothstep(.0, .5, length(coord - .5));
        gl_FragColor = vec4(.32, .19, .09, light * light * .38);
      }`,
  });
  const groups = new Map();
  const transform = new THREE.Object3D();
  const color = new THREE.Color();

  function part(group, geometry, material, tint, x, y, z, sx, sy, sz) {
    const key = [group, geometry.id, material.id].join('/');
    if (!groups.has(key)) groups.set(key, { group, geometry, material, list: [] });
    transform.position.set(x, y, z);
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    groups.get(key).list.push([transform.matrix.clone(), tint]);
  }
  const box = (group, tint, ...dimensions) => part(group, cube, matte, tint, ...dimensions);
  const lit = (group, tint, ...dimensions) => part(group, cube, lamps, tint, ...dimensions);
  const circle = (group, tint, ...dimensions) => part(group, disc, matte, tint, ...dimensions);

  function streetlamp(x, z) {
    box('Street furniture', '#34364b', x, 1.9, z, .13, 3.8, .13);
    lit('Street lights', '#d2b88a', x, 3.75, z, .39, .26, .39);
    box('Street furniture', '#3e3a51', x, 3.94, z, .51, .12, .51);
    part('Warm pools of light', pool, lightPool, '#fff', x, .15, z, 7.5, 1, 7.5);
  }

  for (const [x, z, w, d] of edgeWalls) {
    const horizontal = w > d;
    box('Outer garden and city walls', '#4b485e', x, wallHeight / 2, z, w, wallHeight, d);
    box('Wall copings', '#74708a', x, wallHeight, z, w + .16, .19, d + .16);
    for (let offset = -123; offset <= 123; offset += 8.2) {
      const px = horizontal ? x + offset : x;
      const pz = horizontal ? z : z + offset;
      box('Wall piers', '#615973', px, 1.65, pz, horizontal ? .74 : 1.05, 3.3, horizontal ? 1.05 : .74);
      const tx = horizontal ? px : x * 1.065;
      const tz = horizontal ? z * 1.065 : pz;
      const height = 4.5 + random() * 4.25;
      box('Outer tree trunks', '#3c3b48', tx, height * .37, tz, .48, height * .73, .48);
      part('Woodland beyond the city', crown, matte, '#42665e', tx, height * .72, tz, height * .70, height, height * .70);
    }
  }

  for (const [x, z] of streetLights) streetlamp(x, z);

  for (const [index, [x, z, width, depth]] of streets.entries()) {
    const horizontal = width > depth;
    box('Sidewalks', '#646679', x, .038, z, width + 2.4, .076, depth + 2.4);
    box('Roads around the festival', '#363a52', x, .071, z, width, .054, depth);
    const halfLength = (horizontal ? width : depth) / 2;
    for (let offset = -halfLength + 5; offset < halfLength - 1; offset += 6) {
      const px = horizontal ? x + offset : x;
      const pz = horizontal ? z : z + offset;
      const junction = streets.some(([cx, cz, w, d], road) => road !== index && within(px, pz, cx, cz, w, d, 1));
      if (!junction) box('Lane markings', '#9c8b87', px, .104, pz, horizontal ? 2.5 : .12, .014, horizontal ? .12 : 2.5);
    }
  }
  for (const [x, z] of [[22, 55], [47, 85], [-47, -75], [29, -108]]) {
    for (let stripe = -2; stripe <= 2; stripe++) {
      box('Crosswalks', '#b4afab', x + stripe * .60, .12, z, .28, .024, 4.7);
    }
  }

  function park(district) {
    const { x, z, w, d } = district;
    const { fountain: { radius }, benches, trees, lights } = parkFixtures(district);
    box('Parks and gardens', '#497668', x, .045, z, w, .09, d);
    box('Park paths', '#928579', x, .10, z, w - .8, .07, 1.55);
    box('Park paths', '#928579', x, .10, z, 1.55, .07, d - .8);
    circle('Fountain stonework', '#9691a2', x, .31, z, radius * 2.2, .5, radius * 2.2);
    circle('Fountains', '#47849d', x, .59, z, radius * 1.85, .09, radius * 1.85);
    circle('Fountain stonework', '#aaa4ad', x, .80, z, .66, .64, .66);
    circle('Fountains', '#679bb5', x, 1.13, z, .38, .52, .38);
    for (const { x: benchX, z: benchZ, length, side } of benches) {
      box('Park benches', '#9d655e', benchX, .49, benchZ, length, .14, .6);
      box('Park benches', '#875453', benchX, .82, benchZ + .27 * side, length, .37, .1);
      for (const foot of [-1, 1]) box('Park benches', '#393b48', benchX + length * .35 * foot, .23, benchZ, .13, .45, .47);
    }
    for (const [x, z] of lights) streetlamp(x, z);
    for (const { x: px, z: pz, side, row } of trees) {
      const size = 2.5 + random() * 1.4;
      box('Park trees', '#4b413e', px, 1.1, pz, .32, 2.2, .32);
      part('Park foliage', crown, matte, row === side ? '#4b7f62' : '#507c72', px, 2.55, pz, size, size * 1.14, size);
      part('Park foliage', crown, matte, '#527d67', px - .53, 2.12, pz + .54, size * .72, size * .60, size * .72);
      circle('Flowerbeds', '#74546c', x + side * w * .15, .16, pz, 1.55, .2, 1.25);
    }
  }

  const walls = ['#666687', '#6d616f', '#556e84', '#7b666a', '#58647a'];
  const rooftops = ['#57445e', '#764f56', '#534e70', '#665064'];
  const windowLights = ['#edc0a3', '#a8bedf', '#dfa5ac'];
  function building({ x, z, width, depth, house, floors, height }, index) {
    const tint = walls[index % walls.length], roofTint = rooftops[index % rooftops.length];
    box('Town buildings', '#4c4a60', x, .13, z, width + .8, .26, depth + .8);
    box('Town buildings', tint, x, height / 2, z, width, height, depth);
    box('Building roofs', roofTint, x, height + .13, z, width + .35, .26, depth + .35);
    if (house) part('Building roofs', roof, matte, roofTint, x, height + .25, z, width + .45, 1.1 + width * .12, depth + .5);
    else {
      box('Building roofs', '#595974', x, height + .68, z, width * .47, .98, depth * .49);
      if (floors >= 7) {
        box('Town buildings', '#57556a', x, height + 1.9, z, .18, 2.3, .18);
        lit('Town windows', '#b86690', x, height + 3.15, z, .24, .24, .24);
      }
    }
    for (const side of [-1, 1]) {
      const front = z + side * (depth / 2 + .045);
      box('Building doors', '#302f42', x, 1.02, front, 1.12, 2.04, .095);
      const columns = Math.max(2, Math.floor(width / 2.2));
      for (let floor = 0; floor < floors; floor++) {
        const y = 1.48 + floor * (house ? 2.25 : 2.75);
        for (let column = 0; column < columns; column++) {
          const offset = width * ((column + .5) / columns - .5);
          if (floor === 0 && Math.abs(offset) < .75) continue;
          const lamp = random() > .53;
          const window = lamp ? lit : box;
          window('Town windows', lamp ? windowLights[(index + floor + column) % 3] : '#373750',
            x + offset, y, front, .79, .93, .12);
        }
        const flank = x + side * (width / 2 + .045);
        for (const offset of [-.24, .24]) {
          const lamp = random() > .71;
          const window = lamp ? lit : box;
          window('Town windows', lamp ? windowLights[(index + floor) % 3] : '#373750',
            flank, y, z + depth * offset, .12, .93, .78);
        }
      }
    }
  }

  for (const block of cityBlocks) {
    if (block.type === 'park') park(block);
    else box('Building courtyards', '#504f64', block.x, .035, block.z, block.w, .07, block.d);
  }
  townBuildings.forEach(building);

  for (const { group, geometry, material, list } of groups.values()) {
    const batch = new THREE.InstancedMesh(geometry, material, list.length);
    batch.name = group;
    for (const [index, [matrix, tint]] of list.entries()) {
      batch.setMatrixAt(index, matrix);
      if (material !== lightPool) batch.setColorAt(index, color.set(tint));
    }
    city.add(batch);
  }
}
