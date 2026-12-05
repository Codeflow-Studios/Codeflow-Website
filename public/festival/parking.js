import { inParking, onParkingGround, parkingFences, parkingLamp, parkingLot, parkingPassages, parkingVehicles, tourManagerAnchor } from './parking-layout.js';
import { clearOfTownPavement } from './surroundings.js';

import { inCamping, onCampingGround } from './camping-layout.js';

const tau = Math.PI * 2;
const vehicleCabins = {
  hatchback: { front: -.30, rear: .46, rake: .19, lift: .66 },
  estate: { front: -.29, rear: .47, rake: .17, lift: .67 },
  coupe: { front: -.27, rear: .31, rake: .20, lift: .60 },
  van: { front: -.45, rear: .49, rake: .16, lift: .55 },
  pickup: { front: -.30, rear: .10, rake: .12, lift: .58 },
};

export function addParking(THREE, scene, spruce, loading) {
  const yard = new THREE.Group();
  yard.name = 'Secret parking';
  yard.visible = false;
  const props = new THREE.Group();
  const grove = new THREE.Group();
  grove.name = 'Parking woodland cover';
  const fringe = new THREE.Group();
  fringe.name = 'Parking perimeter foliage';
  scene.add(yard, grove, fringe);
  yard.add(props);

  let seed = 12771;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const cube = new THREE.BoxGeometry();
  const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 12);
  const foliage = new THREE.IcosahedronGeometry(.5, 1);
  const chunk = new THREE.IcosahedronGeometry(.5, 0);
  const panel = new THREE.PlaneGeometry();
  const lit = new THREE.MeshStandardMaterial({ roughness: .71, metalness: .07 });
  const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  const polished = new THREE.MeshStandardMaterial({ roughness: .28, metalness: .37 });
  const glass = new THREE.MeshStandardMaterial({ roughness: .2, metalness: .33, side: THREE.DoubleSide });
  const glow = new THREE.MeshBasicMaterial({ toneMapped: false });
  const dark = '#252630', warm = '#ffdeb0', trim = '#9ca0ac', tint = '#293e57';
  const up = new THREE.Vector3(0, 1, 0);

  function part(parent, shape, color, x, y, z, w, h, d, material = lit) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.userData.tint = color;
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  const box = (parent, color, x, y, z, w, h, d, material) => part(parent, cube, color, x, y, z, w, h, d, material);
  function rod(parent, color, a, b, diameter, shape = cylinder) {
    const start = new THREE.Vector3(...a), axis = new THREE.Vector3(...b).sub(start);
    const midpoint = start.addScaledVector(axis, .5);
    const link = part(parent, shape, color, midpoint.x, midpoint.y, midpoint.z, diameter, axis.length(), diameter);
    link.quaternion.setFromUnitVectors(up, axis.normalize());
    return link;
  }
  function batch(root, shadows) {
    root.updateMatrixWorld(true);
    const layers = new Map();
    root.traverse(node => {
      if (!node.userData.tint) return;
      if (!layers.has(node.geometry)) layers.set(node.geometry, new Map());
      const materials = layers.get(node.geometry);
      if (!materials.has(node.material)) materials.set(node.material, []);
      materials.get(node.material).push(node);
    });
    const color = new THREE.Color();
    for (const [geometry, materials] of layers) for (const [material, nodes] of materials) {
      const merged = new THREE.InstancedMesh(geometry, material, nodes.length);
      nodes.forEach((node, index) => {
        merged.setMatrixAt(index, node.matrixWorld);
        merged.setColorAt(index, color.set(node.userData.tint));
        node.removeFromParent();
      });
      merged.castShadow = shadows && material !== glow && material !== glass;
      merged.receiveShadow = material !== glow;
      root.add(merged);
    }
  }
  function texture(width, height, draw) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    draw(canvas.getContext('2d'), width, height);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  const asphalt = texture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#4b4d52';
    ctx.fillRect(0, 0, w, h);
    const grit = ['#57595b', '#343941', '#71716c', '#404144', '#626368'];
    for (let i = 0; i < 3900; i++) {
      ctx.fillStyle = grit[Math.floor(random() * grit.length)];
      ctx.fillRect(Math.floor(random() * w), Math.floor(random() * h), 1 + Math.floor(random() * 2), 1);
    }
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  function slab(area, elevation) {
    const { left, right, north, south } = area;
    const width = right - left, depth = south - north;
    const map = asphalt.clone();
    map.repeat.set(width / 4, depth / 4);
    map.needsUpdate = true;
    const mesh = new THREE.Mesh(panel, new THREE.MeshStandardMaterial({ map, roughness: 1 }));
    mesh.position.set((left + right) / 2, elevation, (north + south) / 2);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(width, depth, 1);
    mesh.receiveShadow = true;
    yard.add(mesh);
  }
  slab(parkingLot, .03);
  for (const [index, area] of parkingPassages.entries()) slab(area, .031 + index * .002);

  for (const { x1, z1, x2, z2, length, height } of parkingFences) {
    const dx = x2 - x1, dz = z2 - z1, yaw = Math.atan2(-dz, dx);
    const count = Math.ceil(length / .48), planks = ['#475651', '#4d5e56', '#3c4947', '#48534e'];
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count, board = height - random() * .23;
      box(props, planks[i % planks.length], x1 + dx * t, board / 2, z1 + dz * t, length / count + .01, board, .15).rotation.y = yaw;
    }
    for (const y of [.58, 2.1, 3.45]) box(props, '#343e41', (x1 + x2) / 2, y, (z1 + z2) / 2, length, .12, .25).rotation.y = yaw;
    const posts = Math.ceil(length / 3.3);
    for (let i = 0; i <= posts; i++) {
      const x = x1 + dx * i / posts, z = z1 + dz * i / posts;
      box(props, dark, x, height / 2, z, .24, height, .24);
      box(props, '#6b7770', x, height, z, .28, .08, .28);
    }
  }

  function vegetation(group, x, z, size, tall) {
    if (!clearOfTownPavement(x, z, tall ? Math.max(2.5, size * .43) : size * 1.35)) return;
    if (tall) {
      part(group, cylinder, '#4c443e', x, size * .14, z, size * .105, size * .28, size * .105);
      part(group, spruce, random() < .5 ? '#789984' : '#648679', x, 0, z, size, size, size, leafy).rotation.y = random() * tau;
    }
    const low = tall ? 1.95 : size;
    for (let i = 0; i < 3; i++) {
      const angle = random() * tau, scale = low * (.68 + random() * .48);
      part(group, foliage, ['#3f624e', '#46695a', '#324d49'][i], x + Math.sin(angle) * low * .46,
        scale * .35, z + Math.cos(angle) * low * .46, scale * 1.47, scale, scale * 1.26).rotation.y = angle;
    }
    for (let i = 0; i < 4; i++) {
      const angle = random() * tau;
      const sprout = part(group, chunk, i % 2 ? '#526e43' : '#3d593f', x + Math.sin(angle) * low,
        .23, z + Math.cos(angle) * low, .15, .6 + random() * .27, .31);
      sprout.rotation.set(.30, angle, .23);
    }
  }
  for (let i = 0; i < 78; i++) {
    const x = -50 + random() * 47, z = 44 + random() * 25;
    if (onParkingGround(x, z, .9) || onCampingGround(x, z, 1.75)) continue;
    const tall = i % 3 === 0;
    vegetation(fringe, x, z, tall ? 5.6 + random() * 4.5 : 1.6 + random(), tall);
  }
  for (let i = 0; i < 34; i++) {
    const x = -46 + random() * 35, z = 47.5 + random() * 18;
    vegetation(grove, x, z, 4.8 + random() * 5.1, true);
  }

  const marking = '#b9b4a0';
  for (const { kind, x, z, width, depth } of parkingVehicles) {
    const bay = Math.max(width + 1.24, 3.16);
    const length = depth + .72;
    for (const side of [-1, 1]) box(props, marking, x + side * bay / 2, .047, z, .08, .018, length);
    const outer = z + (z < 55 ? -1 : 1) * length / 2;
    box(props, marking, x, .047, outer, bay, .018, .083);
    box(props, '#8c8d8a', x, .12, outer + (z < 55 ? .32 : -.32), width * .77, .20, .33);
    if (kind === 'bus') for (let stripe = -3; stripe <= 3; stripe++) {
      box(props, '#c6a769', x + 2.22, .048, z + stripe * 1.10, .44, .018, .075).rotation.y = -.59;
    }
  }
  for (let x = -36; x < -11; x += 3.1) box(props, '#7d7d79', x, .047, 55.8, 1.54, .018, .075);
  const chevrons = [[-3.65, 46.4, 0], [-7.7, 50.35, Math.PI / 2], [-14.5, 50.4, Math.PI / 2]];
  for (const [x, z, yaw] of chevrons) for (const side of [-1, 1]) {
    const px = x + Math.cos(yaw) * side * .28, pz = z - Math.sin(yaw) * side * .28;
    box(props, '#c4a96f', px, .049, pz, .086, .019, .83).rotation.y = yaw + side * .68;
  }

  function wheel(root, side, z, radius, width, color) {
    const x = side * width * .467;
    for (const [paint, length, diameter, shift, material] of [
      ['#23242a', .23, radius * 2, 0, lit], [color, .06, radius * 1.24, .126, polished],
      ['#474958', .045, radius * .55, .166, lit], ['#bec0ba', .022, radius * .29, .188, polished],
    ]) {
      part(root, cylinder, paint, x + side * shift, radius + .026, z, diameter, length, diameter, material).rotation.z = Math.PI / 2;
    }
  }

  // The cabin is a tapering prism with the windscreen on the sloped front.
  function section(root, color, points, width, material = lit) {
    const vertices = [];
    const add = (side, point) => vertices.push(side * width * point[2], point[0], point[1]);
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      add(-1, a); add(1, b); add(1, a);
      add(-1, a); add(-1, b); add(1, b);
    }
    for (let i = 1; i < points.length - 1; i++) {
      add(-1, points[0]); add(-1, points[i + 1]); add(-1, points[i]);
      add(1, points[0]); add(1, points[i]); add(1, points[i + 1]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    return part(root, geometry, color, 0, 0, 0, 1, 1, 1, material);
  }
  function windscreen(root, glassColor, width, from, to) {
    const [y1, z1, f1] = from, [y2, z2, f2] = to;
    const slope = new THREE.Vector3(0, y2 - y1, z2 - z1);
    const mesh = part(root, panel, glassColor, 0, (y1 + y2) / 2, (z1 + z2) / 2 - .021,
      width * 2 * Math.min(f1, f2) * .98, slope.length() * .88, 1, glass);
    mesh.rotation.x = Math.atan2(slope.z, slope.y);
    mesh.rotation.y = Math.PI;
  }

  function car(root, { kind, width, depth, height, color }) {
    const shape = vehicleCabins[kind];
    const axle = kind === 'van' || kind === 'pickup' ? .39 : .31;
    const shoulder = height * shape.lift;
    const belt = shoulder + .09;
    const front = depth * shape.front, back = depth * shape.rear, rake = depth * shape.rake;
    const roofFront = front + rake, roofBack = back - (kind === 'coupe' ? .45 : .15);
    const shell = [[.28, -depth * .45, .88], [shoulder * .89, -depth * .49, .90], [belt, front, 1],
      [belt, depth * .44, 1], [shoulder * .86, depth * .5, .92], [.25, depth * .46, .92]];
    section(root, color, shell, width / 2, polished);
    const windows = [[belt, front, .89], [height - .075, roofFront, .76], [height - .075, roofBack, .76], [belt, back, .89]];
    section(root, tint, windows, width / 2, glass);
    windscreen(root, '#55718a', width / 2, windows[0], windows[1]);
    box(root, color, 0, height - .046, (roofFront + roofBack) / 2, width * .79, .09, roofBack - roofFront + .16, polished);
    const lower = '#31303a';
    box(root, lower, 0, .38, -.486 * depth, width * .90, .19, .17);
    box(root, lower, 0, .39, .487 * depth, width * .94, .18, .16);
    box(root, '#6b6e7e', 0, shoulder * .76, -.496 * depth, width * .41, .12, .034);
    box(root, '#cfc8a3', 0, .46, .508 * depth, .29, .105, .02);
    for (const side of [-1, 1]) {
      const wheelFront = depth * -.30, wheelBack = depth * .30;
      wheel(root, side, wheelFront, axle, width, '#868995');
      wheel(root, side, wheelBack, axle, width, '#868995');
      const border = side * width * .454;
      box(root, lower, side * width * .5, .31, 0, .09, .15, depth * .40);
      box(root, warm, side * width * .32, shoulder * .84, -.497 * depth, width * .19, .126, .043, glow);
      box(root, '#c05257', side * width * .33, shoulder * .84, .495 * depth, width * .16, .102, .04, glow);
      rod(root, dark, [border, belt, (front + back) * .5], [side * width * .386, height - .08, (roofFront + roofBack) * .52], .07, cube);
      box(root, trim, side * width * .501, belt - .08, -.05, .021, .032, .19);
      box(root, lower, side * width * .535, belt + .12, front + .08, .15, .115, .23);
      if (kind === 'estate' || kind === 'van') box(root, lower, side * width * .30, height + .017, (roofBack + roofFront) * .5, .05, .06, (roofBack - roofFront) * .80);
      if (kind === 'pickup') {
        const bed = (back + .45 * depth) / 2;
        box(root, color, side * width * .43, shoulder + .11, bed, .12, .24, .45 * depth - back, polished);
      }
    }
    if (kind === 'pickup') box(root, '#2a3039', 0, belt + .011, (back + depth * .45) / 2, width * .72, .023, depth * .45 - back - .12);
  }

  function bus(root, { width, depth, height, color }) {
    section(root, color, [[.39, -.47 * depth, .92], [1.49, -.50 * depth, 1],
      [height - .20, -.45 * depth, .94], [height, -.34 * depth, .93], [height, .44 * depth, .93],
      [height - .19, .49 * depth, .97], [.38, .49 * depth, 1]], width / 2, polished);
    box(root, '#373449', 0, height + .065, .76, width * .66, .16, 1.57);
    for (let i = 0; i < 5; i++) box(root, '#666376', 0, height + .15, .26 + i * .25, width * .52, .025, .055);
    windscreen(root, '#4f687c', width / 2, [1.6, -.50 * depth, .90], [3.08, -.45 * depth, .90]);
    box(root, '#b8b4c1', 0, .51, -.50 * depth, width * .91, .22, .19, polished);
    box(root, '#212532', 0, .97, -.499 * depth, width * .53, .22, .044);
    box(root, '#d6d2b6', 0, .79, -.503 * depth, .42, .13, .02);
    const wordmark = texture(640, 112, (ctx, w, h) => {
      ctx.fillStyle = '#312139';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e0f49c';
      ctx.font = '700 58px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SKUMIC TOURBUS', w / 2, h / 2, w - 35);
      ctx.fillStyle = '#e682b6';
      ctx.fillRect(0, 0, w, 5);
      ctx.fillRect(0, h - 5, w, 5);
    });
    wordmark.magFilter = THREE.NearestFilter;
    for (const side of [-1, 1]) {
      const x = width * side * .50;
      for (let i = 0; i < 5; i++) {
        const z = -2.74 + i * 1.32;
        box(root, '#212535', x, 2.58, z, .078, .77, 1.21);
        box(root, '#506b83', x + side * .047, 2.64, z, .023, .55, 1.09, glass);
        box(root, '#777b93', x + side * .064, 2.83, z - .20, .011, .032, .59, glass);
      }
      for (const z of [-2.84, 2.45, 3.39]) wheel(root, side, z, .53, width, '#a7a4b0');
      for (const y of [1.02, 1.91]) box(root, '#b75691', x, y, 0, .066, .085, 7.78, glow);
      for (let i = 0; i < 5; i++) box(root, '#d68b53', x, .74, -3.51 + i * 1.63, .086, .105, .14, glow);
      box(root, warm, side * .86, .92, -.499 * depth, .43, .23, .055, glow);
      box(root, '#ba514f', side * 1.03, .87, .492 * depth, .24, .31, .064, glow);
      rod(root, dark, [side * 1.4, 2.70, -3.55], [side * 1.69, 2.64, -3.79], .073, cube);
      box(root, '#77818a', side * 1.69, 2.55, -3.79, .13, .26, .16, polished);
      const decal = new THREE.Mesh(panel, new THREE.MeshBasicMaterial({ map: wordmark, toneMapped: false }));
      decal.position.set(x + side * .069, 1.46, -.62);
      decal.rotation.y = side * Math.PI / 2;
      decal.scale.set(5.45, .87, 1);
      root.add(decal);
    }
  }
  for (const vehicle of parkingVehicles) {
    const model = new THREE.Group();
    model.position.set(vehicle.x, 0, vehicle.z);
    model.rotation.y = vehicle.yaw;
    yard.add(model);
    if (vehicle.kind === 'bus') bus(model, vehicle);
    else car(model, vehicle);
  }

  const { x, z, height } = parkingLamp;
  const mast = new THREE.CylinderGeometry(.108, .18, height, 10);
  part(props, mast, '#5f656a', x, height / 2, z, 1, 1, 1, polished);
  part(props, cylinder, '#2c343b', x, .21, z, .72, .42, .72);
  part(props, cylinder, '#838680', x, .51, z, .34, .15, .34);
  rod(props, '#747b7c', [x, height - .58, z], [x, height, z + .59], .18);
  rod(props, '#71797b', [x, height, z + .57], [x, height - .05, z + 1.74], .16);
  box(props, '#464b53', x, height - .04, z + 1.54, .68, .18, .82);
  box(props, warm, x, height - .145, z + 1.56, .58, .062, .68, glow);

  const poolMap = texture(64, 64, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, '#ffd8839e');
    gradient.addColorStop(.46, '#f6c77f44');
    gradient.addColorStop(1, '#f6c77f00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
  const pool = new THREE.Mesh(panel, new THREE.MeshBasicMaterial({ map: poolMap, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pool.position.set(x, .076, z + 1.3);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(13.5, 14.6, 1);
  yard.add(pool);
  const flood = new THREE.PointLight('#ffdfaa', 165, 17, 2);
  flood.position.set(x + .34, height - .48, z + 1.69);
  yard.add(flood);
  // Dim reflectors guide the turn without illuminating it from outside.
  for (const [lx, lz] of [[-2.17, 46.85], [-5.6, 52.48], [-9.4, 52.48], [-12.1, 47.72]]) {
    box(props, '#5c5d65', lx, .36, lz, .16, .72, .16);
    box(props, '#ffe2a5', lx, .70, lz, .18, .095, .17, glow);
  }

  const manager = new THREE.Group();
  manager.name = 'Tourmanager';
  manager.position.set(tourManagerAnchor.x, tourManagerAnchor.y, tourManagerAnchor.z);
  const clothes = '#92784a', briefs = '#e6d8bd', denim = '#4b536a', skin = '#dca580';
  const figure = new THREE.SphereGeometry(.5, 18, 12);
  const cloth = new Map();
  function clothing(mesh, color) {
    if (!cloth.has(color)) cloth.set(color, new THREE.MeshStandardMaterial({ color, roughness: .9 }));
    mesh.material = cloth.get(color);
    delete mesh.userData.tint;
    return mesh;
  }
  function character(shape, color, px, py, pz, w, h, d) {
    return clothing(part(manager, shape, color, px, py, pz, w, h, d), color);
  }
  function limb(color, a, b, diameter) {
    return clothing(rod(manager, color, a, b, diameter), color);
  }
  // The fabric loops over the bracket and widens into the fully covered shorts.
  for (const side of [-1, 1]) limb(briefs, [side * .09, .055, 0], [side * .26, -1.13, .11], .11);
  character(figure, denim, 0, -1.29, .17, .67, .37, .50);
  character(figure, briefs, 0, -1.16, .21, .72, .37, .55);
  character(figure, '#815575', 0, -1.03, .22, .66, .13, .49);
  character(figure, '#77613e', .012, -1.39, .32, .63, .48, .48).rotation.x = -1;
  const torso = character(figure, clothes, .035, -1.44, .58, .72, .43, .69);
  torso.rotation.x = -.60;
  limb('#aa8a57', [.02, -1.635, .34], [.07, -1.605, .76], .023);
  for (const side of [-1, 1]) {
    limb('#a99265', [side * .17, -1.631, .49], [side * .213, -1.626, .65], .032);
  }
  const stain = character(foliage, '#ffffff', -.10, -1.42, .81, .23, .16, .045);
  stain.visible = false;
  limb('#b39a72', [.058, -1.49, .82], [.066, -1.52, .92], .25);
  limb(skin, [.066, -1.52, .89], [.077, -1.49, 1.08], .193);
  function joint(x, y, z, pieces) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    manager.add(pivot);
    for (const piece of pieces) pivot.attach(piece);
    return pivot;
  }
  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const spread = side * .22;
    const knee = [spread * 1.57, -1.85, -.02 + .15 * side];
    const ankle = [spread * 1.72, -2.32 + .12 * side, .13];
    const shoe = character(figure, '#30303b', ankle[0], ankle[1] - .06, .24, .27, .24, .46);
    shoe.rotation.y = side * .18;
    legs.push(joint(spread, -1.29, .13, [
      limb(denim, [spread, -1.29, .13], knee, .285),
      character(figure, denim, ...knee, .29, .31, .29),
      limb('#414a60', knee, ankle, .222),
      limb('#737789', [knee[0] + side * .115, knee[1] - .04, knee[2]], [ankle[0] + side * .09, ankle[1] + .04, ankle[2]], .024),
      character(figure, '#b7a693', ankle[0], ankle[1] - .135, .251, .28, .095, .47).rotateY(side * .18),
      shoe,
    ]));
    const elbow = [spread * 1.89, -1.82 + .14 * side, .81];
    const wrist = [spread * 1.69, -2.04 + .21 * side, .987];
    arms.push(joint(spread * 1.53, -1.44, .66, [
      character(figure, clothes, spread * 1.47, -1.474, .68, .26, .26, .26),
      limb(clothes, [spread * 1.53, -1.44, .66], elbow, .229),
      character(figure, '#877047', ...elbow, .205, .207, .198),
      limb(clothes, elbow, wrist, .161),
      character(figure, '#695937', ...wrist, .182, .105, .159),
      character(figure, skin, wrist[0] - side * .022, wrist[1] - .093, wrist[2] + .026, .155, .195, .141),
      character(figure, '#c08d70', wrist[0] - side * .082, wrist[1] - .083, wrist[2] + .028, .061, .093, .069),
    ]));
  }
  const fallback = character(figure, skin, .08, -1.48, 1.09, .54, .63, .51);
  const portrait = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: .055, toneMapped: false }));
  portrait.name = 'Tourmanager photo';
  portrait.position.set(.045, -1.375, 1.14);
  portrait.center.set(.53, .274);
  portrait.visible = false;
  manager.add(portrait);
  yard.add(manager);

  for (const root of [yard, grove, fringe]) batch(root, root === yard);
  new THREE.ImageLoader(loading).load(new URL('./avatars/tour-manager-source.png', import.meta.url).href, image => {
    const map = texture(800, 1285, (ctx, width, height) => {
      ctx.drawImage(image, 104, 0, width, height, 0, 0, width, height);
      const plate = ctx.getImageData(0, 0, width, height);
      for (let i = 0; i < plate.data.length; i += 4) {
        const white = Math.min(plate.data[i], plate.data[i + 1], plate.data[i + 2]);
        if (white > 240) plate.data[i + 3] = Math.round(255 * (255 - white) / 15);
      }
      ctx.putImageData(plate, 0, 0);
    });
    map.repeat.x = -1;
    map.offset.x = 1;
    portrait.material.map = map;
    portrait.material.needsUpdate = true;
    portrait.scale.set(.92 * map.image.width / map.image.height, .92, 1);
    fallback.visible = false;
    portrait.visible = true;
  });
  return function update(player, overview, reaction) {
    const visible = !overview && (inParking(player.x, player.z) || inCamping(player.x, player.z));
    const changed = yard.visible !== visible;
    yard.visible = visible;
    grove.visible = !visible;
    if (!visible) return changed;
    const { pitch, roll, flail } = reaction.pose;
    manager.rotation.set(pitch, 0, roll);
    arms[0].rotation.set(flail, 0, -Math.abs(flail) * .8);
    arms[1].rotation.set(-flail * .86, 0, Math.abs(flail));
    legs[0].rotation.x = -flail * .6;
    legs[1].rotation.x = flail * .73;
    stain.visible = reaction.paintTime > 0;
    if (stain.visible) stain.material.color.set(reaction.color);
    return changed;
  };
}
