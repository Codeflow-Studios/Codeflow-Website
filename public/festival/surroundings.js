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

export const townCrossings = [
  [7, 55, 6], [22.8, 55, 6], [47, 55, 6], [58.8, 55, 6],
  [5.2, 85, 6], [25.0, 85, 6], [47, 85, 6],
  [-46.7, -75, 7], [-21, -75, 7], [13.5, -75, 7], [29, -108, 6],
  [-111.4, 44, 6], [101, 42, 6], [12.4, 108, 7], [38, 108, 7],
];

const within = (x, z, centerX, centerZ, w, d, margin) =>
  Math.abs(x - centerX) < w / 2 + margin && Math.abs(z - centerZ) < d / 2 + margin;

export const sidewalkWidth = 1.2;
export const onTownStreet = (x, z, margin = 0) =>
  streets.some(([cx, cz, w, d]) => within(x, z, cx, cz, w, d, margin));
export const clearOfTownPavement = (x, z, radius = 0) => !onTownStreet(x, z, sidewalkWidth + radius);

const parks = cityBlocks.filter(block => block.type === 'park');
export const parkPaths = ({ x, z, w, d }) => [[x, z, w - .8, 1.55], [x, z, 1.55, d - .8]];
const townParkPaths = parks.flatMap(parkPaths);
export const clearOfParkPaths = (x, z, radius = 0) =>
  !townParkPaths.some(([cx, cz, width, depth]) => within(x, z, cx, cz, width, depth, radius));

export function developedGround(x, z, margin) {
  return !clearOfTownPavement(x, z, margin) ||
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

export function parkFixtures({ x, z, w, d }) {
  const fountain = { x, z, radius: Math.min(w, d) * .145 };
  const benches = [-1, 1].map(side => ({ x: x + w * .26 * side, z: z + 1.75 * side, length: Math.min(w * .24, 2.2), side }));
  const treeSize = Math.min(3.9, Math.min(w, d) * .29);
  const trees = [-1, 1].flatMap(side => [-1, 1].map(row => ({
    x: x + side * w * .29, z: z + row * d * .31, side, row, size: treeSize,
  }))).filter(tree => {
    const radius = .8 + tree.size * .5;
    return clearOfTownPavement(tree.x, tree.z, radius) && clearOfParkPaths(tree.x, tree.z, radius);
  });
  const lights = [-1, 1].map(side => [x + w * .42 * side, z + 1.9]);
  return { fountain, benches, trees, lights };
}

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

const furnishings = {
  bench: [2.4, .72, 1.05, '#9d655e'], bin: [.46, .46, .98, '#596983'],
  flowers: [2.35, .9, .8, '#80646f'], bikes: [2.5, 1.7, 1.1, '#8391a9'],
  terrace: [2.65, 2.65, 2.50, '#a35b73'], kiosk: [3.3, 2.3, 3.2, '#4e656a'],
  car: [4.1, 1.75, 1.53, '#826779'],
};
export const townFurniture = [
  ['bench', 8, 59.9], ['bin', 10.1, 60.0], ['bikes', 15, 59.9], ['terrace', 13.2, 65.2],
  ['flowers', 20.7, 61.2], ['terrace', 43.9, 64.5], ['kiosk', 51.2, 61.7], ['bin', 49.0, 61.1],
  ['bench', 24, 80.4], ['bench', 34, 79.9], ['flowers', 47.6, 79.8], ['bikes', 59, 82.1],
  ['bench', 71.9, 29], ['bin', 72.9, 27.1], ['flowers', 72.8, 36.2], ['bikes', 72.9, 48.4],
  ['bench', 90, 49.5], ['kiosk', 101.8, 50.2], ['bench', 116.9, 50.2],
  ['terrace', 77.7, -13.1], ['bin', 73.1, -8.6], ['flowers', 75.0, -2.6], ['bench', 82.5, -31.7],
  ['bench', -79.0, 49.8], ['bikes', -85.8, 51.3], ['flowers', -100.5, 52.3], ['bin', -78.3, 52.3],
  ['terrace', -81.0, -4.4], ['bench', -101.5, -20.6], ['kiosk', -84.4, -26.4], ['bin', -89, -25.6],
  ['bench', -24.4, -80.8], ['bikes', -9.5, -80.5], ['flowers', -4.8, -79.8], ['terrace', 9.0, -84.6],
  ['bench', 24.7, -101], ['bin', 15, -100.6], ['flowers', 46, -102], ['bench', 14.7, 113.2],
  ['car', 8.9, 72.0], ['car', 58.9, 93.4], ['car', 74.7, 31.7], ['car', -81.0, 52.3], ['car', 21.3, -84.8],
].map(([kind, x, z]) => {
  const [width, depth, height, paint] = furnishings[kind];
  return { kind, x, z, width, depth, height, paint };
}).filter(({ x, z, width, depth }) => clearOfTownPavement(x, z, Math.max(width, depth) / 2) &&
  !townBuildings.some(building => within(x, z, building.x, building.z,
    building.width + width + .5, building.depth + depth + .5, 0)));

export const townSolids = [
  ...townBuildings.map(({ x, z, width, depth, height, house }) => solidAt(x, z, width + .8, depth + .8, height + (house ? 1.35 + width * .12 : 1.17))),
  ...edgeWalls.map(([x, z, w, d]) => solidAt(x, z, w, d, wallHeight)),
  ...streetLights.map(([x, z]) => solidAt(x, z, .24, .24, 3.98)),
  ...townFurniture.map(({ x, z, width, depth, height }) => solidAt(x, z, width, depth, height)),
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
  const wheel = new THREE.TorusGeometry(.31, .035, 5, 16);
  const tire = new THREE.CylinderGeometry(.33, .33, .22, 12).rotateX(Math.PI / 2);
  const post = new THREE.CylinderGeometry(.5, .5, 1, 8);
  const board = new THREE.PlaneGeometry(1, 1);
  const gable = new THREE.Shape();
  gable.moveTo(-.5, 0);
  gable.lineTo(.5, 0);
  gable.lineTo(0, 1);
  gable.closePath();
  const roof = new THREE.ExtrudeGeometry(gable, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  const matte = new THREE.MeshStandardMaterial({ roughness: .88 });
  const lamps = new THREE.MeshBasicMaterial();
  const pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const groundVertex = `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`;
  const lightPool = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: groundVertex,
    fragmentShader: `
      varying vec2 coord;
      void main() {
        float light = 1. - smoothstep(.0, .5, length(coord - .5));
        gl_FragColor = vec4(.32, .19, .09, light * light * .38);
      }`,
  });
  const waterTime = { value: 0 };
  const water = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { elapsed: waterTime }, vertexShader: groundVertex,
    fragmentShader: `
      uniform float elapsed;
      varying vec2 coord;
      void main() {
        float distanceFromJet = length(coord - .5);
        float rings = 1. - smoothstep(.02, .16, abs(fract(distanceFromJet * 7. - elapsed * .68) - .50));
        float fade = 1. - smoothstep(.32, .48, distanceFromJet);
        gl_FragColor = vec4(.32, .64, .75, .38 * rings * fade);
      }`,
  });
  const groups = new Map();
  const signMaterials = new Map();
  const transform = new THREE.Object3D();
  const color = new THREE.Color();

  function part(group, geometry, material, tint, x, y, z, sx, sy, sz, tilt = 0) {
    const key = [group, geometry.id, material.id].join('/');
    if (!groups.has(key)) groups.set(key, { group, geometry, material, list: [] });
    transform.position.set(x, y, z);
    transform.scale.set(sx, sy, sz);
    transform.rotation.z = tilt;
    transform.updateMatrix();
    groups.get(key).list.push([transform.matrix.clone(), tint]);
  }
  const box = (group, tint, ...dimensions) => part(group, cube, matte, tint, ...dimensions);
  const lit = (group, tint, ...dimensions) => part(group, cube, lamps, tint, ...dimensions);
  const circle = (group, tint, ...dimensions) => part(group, disc, matte, tint, ...dimensions);

  function shopSign(name, x, y, z, width) {
    if (!signMaterials.has(name)) {
      const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 64 });
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#34334c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#f2b799';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, 248, 56);
      ctx.fillStyle = '#ffe4ba';
      ctx.font = 'bold 31px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 128, 34, 227);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      signMaterials.set(name, new THREE.MeshBasicMaterial({ map }));
    }
    part('Shop signs', board, signMaterials.get(name), '#fff', x, y, z, width, .62, 1);
  }

  function bench(x, z, length, tint, side = 1) {
    for (const slat of [-1, 0, 1]) {
      box('Slatted city benches', tint, x, .49, z + slat * .195, length, .105, .17);
      box('Slatted city benches', tint, x, .71 + (slat + 1) * .115, z + .265 * side, length, .095, .08);
    }
    for (const foot of [-1, 1]) {
      box('Bench supports', '#444a59', x + length * .35 * foot, .23, z, .13, .45, .47);
      box('Bench supports', '#444a59', x + length * .35 * foot, .66, z, .075, .065, .60);
    }
  }

  function bicycle(x, z, tint) {
    for (const side of [-1, 1]) {
      part('Parked bicycles', wheel, matte, '#242533', x + side * .43, .37, z, 1, 1, 1);
      part('Bicycle frames', post, matte, tint, x + side * .24, .52, z, .058, .52, .058, side * .66);
    }
    box('Bicycle frames', tint, x, .69, z, .47, .051, .059);
    box('Bicycle seats', '#242533', x - .24, .83, z, .20, .061, .12);
    box('Bicycle handles', '#34364b', x + .24, .89, z, .09, .055, .38);
  }

  for (const { kind, x, z, width, depth, paint } of townFurniture) {
    switch (kind) {
      case 'bench':
        bench(x, z, width, paint);
        break;
      case 'bin':
        circle('Street litter bins', paint, x, .48, z, width, .91, depth);
        circle('Litter bin lids', '#30384e', x, .96, z, width * 1.07, .08, depth * 1.07);
        break;
      case 'flowers':
        box('Pavement planters', paint, x, .26, z, width, .52, depth);
        for (let i = 0; i < 7; i++) {
          const offset = (i - 3) * .25;
          box('Pavement flower stems', '#53796b', x + offset, .58, z, .052, .22, .052);
          part('Pavement flowers', crown, matte, i % 2 ? '#f49eb5' : '#f2c07f', x + offset, .70, z, .22, .22, .22);
        }
        break;
      case 'bikes':
        bicycle(x, z - .36, '#b56d85');
        bicycle(x + .12, z + .30, paint);
        box('Bicycle rack', '#686f81', x, .25, z, .10, .45, 1.52);
        break;
      case 'terrace':
        box('Café parasols', '#6b6069', x, 1.24, z, .11, 2.45, .11);
        box('Café parasols', paint, x, 2.33, z, width, .23, depth);
        box('Café parasol stripes', '#e7ac9f', x, 2.455, z, .16, .025, depth);
        circle('Café tables', '#876760', x, .88, z, 1.38, .13, 1.38);
        for (const side of [-1, 1]) {
          const seat = x + side * .97;
          box('Café chairs', '#9c836e', seat, .50, z, .44, .12, .48);
          box('Café chairs', '#80646f', seat + side * .18, .72, z, .09, .36, .44);
        }
        break;
      case 'kiosk':
        box('Neighborhood kiosks', paint, x, 1.40, z, width, 2.8, depth);
        box('Kiosk roof', '#434054', x, 3.02, z, width + .26, .30, depth + .32);
        lit('Kiosk windows', '#e6b28a', x, 1.62, z + depth * .51, width * .60, .85, .09);
        shopSign(z > 0 ? 'KOFFIE' : 'KIOSK', x, 2.49, z + depth / 2 + .075, width * .82);
        break;
      case 'car': {
        const tint = z < 0 ? '#6d8396' : x < 0 ? '#4e887c' : paint;
        box('Paved parking bays', '#484b5d', x, .041, z, width + .85, .082, depth + .55);
        for (const side of [-1, 1]) {
          box('Paved parking bays', '#9c8b87', x, .089, z + side * (depth / 2 + .24), width + .69, .014, .06);
          box('Parked car bumpers', '#363846', x + side * width * .47, .48, z, .24, .27, depth * .95);
          for (const lane of [-1, 1]) {
            part('Parked car tires', tire, matte, '#242432', x + side * 1.22, .39, z + lane * .75, 1, 1, 1);
            part('Parked car hubcaps', tire, matte, '#7f8497', x + side * 1.22, .39, z + lane * .88, .53, .53, .14);
            lit('Parked car lights', lane > 0 ? '#e5c4a6' : '#b86887', x + lane * width * .49, .72, z + side * .56, .075, .14, .26);
          }
        }
        box('Parked cars', tint, x, .69, z, width, .59, depth);
        box('Parked car windows', '#303c56', x - .24, 1.18, z, width * .50, .48, depth * .79);
        box('Parked car roofs', tint, x - .27, 1.47, z, width * .42, .14, depth * .76);
        break;
      }
    }
  }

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
    box('Sidewalks', '#646679', x, .038, z, width + sidewalkWidth * 2, .076, depth + sidewalkWidth * 2);
    box('Roads around the festival', '#363a52', x, .071, z, width, .054, depth);
    const halfLength = (horizontal ? width : depth) / 2;
    for (let offset = -halfLength + 5; offset < halfLength - 1; offset += 6) {
      const px = horizontal ? x + offset : x;
      const pz = horizontal ? z : z + offset;
      const junction = streets.some(([cx, cz, w, d], road) => road !== index && within(px, pz, cx, cz, w, d, 1));
      if (!junction) box('Lane markings', '#9c8b87', px, .104, pz, horizontal ? 2.5 : .12, .014, horizontal ? .12 : 2.5);
    }
  }
  for (const [x, z, width] of townCrossings) {
    for (let stripe = -2; stripe <= 2; stripe++) {
      box('Crosswalks', '#b4afab', x + stripe * .60, .12, z, .28, .024, width - .9);
    }
  }

  function park(district) {
    const { x, z, w, d } = district;
    const { fountain: { radius }, benches, trees, lights } = parkFixtures(district);
    box('Parks and gardens', '#497668', x, .045, z, w, .09, d);
    for (const [px, pz, width, depth] of parkPaths(district)) {
      box('Park paths', '#928579', px, .10, pz, width, .07, depth);
    }
    circle('Paving around fountains', '#9a8881', x, .11, z, radius * 2.85, .076, radius * 2.85);
    circle('Fountain stonework', '#9691a2', x, .31, z, radius * 2.2, .5, radius * 2.2);
    circle('Fountains', '#47849d', x, .59, z, radius * 1.85, .09, radius * 1.85);
    part('Fountain ripples', pool, water, '#fff', x, .643, z, radius * 1.85, 1, radius * 1.85);
    circle('Fountain stonework', '#aaa4ad', x, .80, z, .66, .64, .66);
    circle('Fountains', '#679bb5', x, 1.13, z, .38, .52, .38);
    for (const { x: benchX, z: benchZ, length, side } of benches) {
      bench(benchX, benchZ, length, '#9d655e', side);
    }
    for (const [x, z] of lights) streetlamp(x, z);
    for (const { x: px, z: pz, side, row, size } of trees) {
      box('Park trees', '#4b413e', px, 1.1, pz, .32, 2.2, .32);
      part('Park foliage', crown, matte, row === side ? '#4b7f62' : '#507c72', px, 2.55, pz, size, size * 1.14, size);
      part('Park foliage', crown, matte, '#527d67', px - .53, 2.12, pz + .54, size * .72, size * .60, size * .72);
      const flowerX = x + side * w * .15;
      if (clearOfParkPaths(flowerX, pz, .82)) circle('Flowerbeds', '#74546c', flowerX, .16, pz, 1.55, .2, 1.25);
    }
  }

  const walls = ['#666687', '#6d616f', '#556e84', '#7b666a', '#58647a'];
  const rooftops = ['#57445e', '#764f56', '#534e70', '#665064'];
  const windowLights = ['#edc0a3', '#a8bedf', '#dfa5ac'];
  const shops = ['CAFÉ', 'BOEKEN', 'BAKKERIJ', 'NACHTWINKEL'];
  function building({ x, z, width, depth, house, floors, height }, index) {
    const tint = walls[index % walls.length], roofTint = rooftops[index % rooftops.length];
    box('Town buildings', '#4c4a60', x, .13, z, width + .8, .26, depth + .8);
    box('Town buildings', tint, x, height / 2, z, width, height, depth);
    box('Building roofs', roofTint, x, height + .13, z, width + .35, .26, depth + .35);
    if (house) {
      part('Building roofs', roof, matte, roofTint, x, height + .25, z, width + .45, 1.1 + width * .12, depth + .5);
      box('Roof chimneys', '#776572', x + width * .21, height + .87, z - depth * .15, .55, 1.55, .58);
    }
    else {
      box('Building roofs', '#595974', x, height + .68, z, width * .47, .98, depth * .49);
      if (floors >= 7) {
        box('Town buildings', '#57556a', x, height + 1.9, z, .18, 2.3, .18);
        lit('Town windows', '#b86690', x, height + 3.15, z, .24, .24, .24);
      }
    }
    for (const side of [-1, 1]) {
      const front = z + side * (depth / 2 + .045);
      const shopfront = side === 1 && !house && index % 4 === 1 && Math.abs(x) < 121 && Math.abs(z) < 123;
      box('Building doors', '#302f42', x, 1.02, front, 1.12, 2.04, .095);
      if (shopfront) {
        const span = Math.min(5.5, width * .81);
        for (const flank of [-1, 1]) {
          lit('Shop display windows', '#bf936f', x + flank * span * .29, 1.38, front + .08, span * .32, 1.42, .12);
          box('Shop display frames', '#514768', x + flank * span * .29, .64, front + .14, span * .35, .095, .20);
        }
        for (let stripe = -3; stripe <= 3; stripe++) {
          box('Striped shop awnings', stripe % 2 ? '#e5c4a6' : '#b9768f',
            x + stripe * span / 7, 2.57, front + .28, span / 7, .19, .60);
        }
        shopSign(shops[Math.floor(index / 4) % shops.length], x, 3.11, front + .11, span);
      }
      const columns = Math.max(2, Math.floor(width / 2.2));
      for (let floor = 0; floor < floors; floor++) {
        if (floor === 0 && shopfront) continue;
        const y = 1.48 + floor * (house ? 2.25 : 2.75);
        for (let column = 0; column < columns; column++) {
          const offset = width * ((column + .5) / columns - .5);
          if (floor === 0 && Math.abs(offset) < .75) continue;
          const lamp = random() > .53;
          const window = lamp ? lit : box;
          window('Town windows', lamp ? windowLights[(index + floor + column) % 3] : '#373750',
            x + offset, y, front, .79, .93, .12);
          if (side === 1) box('Window sills', '#786c87', x + offset, y - .49, front + .085, 1.02, .065, .19);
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
      if (material !== lightPool && material !== water) batch.setColorAt(index, color.set(tint));
    }
    city.add(batch);
  }
  return time => { waterTime.value = time; };
}
