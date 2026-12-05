import { campingDealer, campingLamps, campingLane, campingRails, campsite, campingTents, groupieTent, inCamping } from './camping-layout.js';
import { managerReactionTime } from './paintball.js';
import { addAreaCharacters } from './characters.js';
import { clearOfTownPavement } from './surroundings.js';

const profiles = {
  ridge: [[-.5, 0], [-.43, .30], [0, 1], [.43, .30], [.5, 0]],
  dome: [[-.5, 0], [-.47, .39], [-.37, .72], [-.20, .93], [0, 1], [.20, .93], [.37, .72], [.47, .39], [.5, 0]],
  tunnel: [[-.5, 0], [-.49, .49], [-.39, .79], [-.20, .97], [0, 1], [.20, .97], [.39, .79], [.49, .49], [.5, 0]],
};

export function addCamping(THREE, scene, spruce, reduceMotion, loading, walkers) {
  const yard = new THREE.Group(), grove = new THREE.Group(), fringe = new THREE.Group();
  yard.name = 'Secret campsite';
  grove.name = 'Camping woodland cover';
  yard.visible = false;
  scene.add(yard, grove, fringe);
  const boxShape = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 9);
  const globe = new THREE.SphereGeometry(.5, 11, 8);
  const angular = new THREE.IcosahedronGeometry(.5, 1);
  const plate = new THREE.PlaneGeometry(1, 1);
  const matte = new Map();
  const up = new THREE.Vector3(0, 1, 0);
  const light = '#f2daa4', dark = '#2d3440', frame = '#495763';
  let seed = 163289;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  function material(color, unlit = false) {
    const key = `${color}:${unlit}`;
    if (!matte.has(key)) matte.set(key, unlit ? new THREE.MeshBasicMaterial({ color, toneMapped: false }) :
      new THREE.MeshStandardMaterial({ color, roughness: .86, side: THREE.DoubleSide }));
    return matte.get(key);
  }
  function part(group, geometry, color, x, y, z, w, h, d, unlit) {
    const mesh = new THREE.Mesh(geometry, material(color, unlit));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    group.add(mesh);
    return mesh;
  }
  const box = (group, color, x, y, z, w, h, d, unlit) => part(group, boxShape, color, x, y, z, w, h, d, unlit);
  function rod(group, color, start, end, thickness, unlit) {
    const a = new THREE.Vector3(...start), axis = new THREE.Vector3(...end).sub(a);
    const centre = a.addScaledVector(axis, .5);
    const mesh = part(group, cylinder, color, centre.x, centre.y, centre.z, thickness, axis.length() + .01, thickness, unlit);
    mesh.quaternion.setFromUnitVectors(up, axis.normalize());
    return mesh;
  }
  const canvasCloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, side: THREE.DoubleSide });
  function batchStaticMeshes(group) {
    group.updateMatrixWorld(true);
    const layer = new Map();
    group.traverse(mesh => {
      if (!mesh.isMesh || ![boxShape, cylinder, angular, spruce].includes(mesh.geometry)) return;
      let variants = layer.get(mesh.geometry);
      if (!variants) layer.set(mesh.geometry, variants = new Map());
      const key = mesh.material.isMeshBasicMaterial ? 'unlit' : mesh.geometry === spruce ? 'needles' : 'lit';
      let instances = variants.get(key);
      if (!instances) variants.set(key, instances = []);
      instances.push(mesh);
    });
    const lit = new THREE.MeshStandardMaterial({ roughness: .86 });
    const unlit = new THREE.MeshBasicMaterial({ toneMapped: false });
    for (const [shape, variants] of layer) for (const [key, meshes] of variants) {
      const merged = new THREE.InstancedMesh(shape, key === 'unlit' ? unlit : key === 'needles' ? leaves : lit, meshes.length);
      for (const [i, mesh] of meshes.entries()) {
        merged.setMatrixAt(i, mesh.matrixWorld);
        if (key !== 'needles') merged.setColorAt(i, mesh.material.color);
        mesh.removeFromParent();
      }
      group.add(merged);
    }
  }
  function canvasTexture(width, height, draw) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    draw(canvas.getContext('2d'), width, height);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }
  const poolMap = canvasTexture(64, 64, (ctx, w, h) => {
    const fill = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fill.addColorStop(0, '#ffffffb5'); fill.addColorStop(.46, '#ffffff56'); fill.addColorStop(1, '#ffffff00');
    ctx.fillStyle = fill; ctx.fillRect(0, 0, w, h);
  });
  function pool(group, x, z, w, d, tint, opacity, add = false) {
    const mesh = new THREE.Mesh(plate, new THREE.MeshBasicMaterial({ map: poolMap, color: tint, opacity,
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    mesh.position.set(x, add ? .049 : .028, z);
    mesh.scale.set(w, d, 1);
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
  }

  // Low rails use the same two rails and capped posts as the festival perimeter.
  for (const [x1, z1, x2, z2] of campingRails) {
    const intervals = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 3.55);
    for (let i = 0; i <= intervals; i++) {
      const t = i / intervals, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      part(yard, cylinder, '#424b54', x, .89, z, .21, 1.78, .21);
      part(yard, cylinder, '#808c85', x, 1.82, z, .27, .09, .27, true);
    }
    rod(yard, '#737e7d', [x1, 1.45, z1], [x2, 1.45, z2], .103);
    rod(yard, '#44565b', [x1, .49, z1], [x2, .49, z2], .085);
  }

  const pathMap = canvasTexture(168, 96, (ctx, w, h) => {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const distance = Math.abs((xx - w / 2) / (w / 2));
      const edge = .79 + .07 * Math.sin(yy * .19) + random() * .10;
      if (distance >= edge) continue;
      ctx.fillStyle = `rgba(${97 + Math.floor(random() * 45)},${81 + Math.floor(random() * 35)},${65 + Math.floor(random() * 24)},${Math.min(.77, (edge - distance) * 2)})`;
      ctx.fillRect(xx, yy, 1, 1);
    }
  });
  pathMap.wrapT = THREE.RepeatWrapping;
  function trail(x, z, w, d, angle = 0) {
    const map = pathMap.clone();
    map.repeat.y = d / 4.8;
    map.needsUpdate = true;
    const mesh = new THREE.Mesh(plate, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .99 }));
    mesh.position.set(x, .022, z);
    mesh.rotation.set(-Math.PI / 2, 0, angle);
    mesh.scale.set(w, d, 1);
    yard.add(mesh);
  }
  const pathX = (campingLane.left + campingLane.right) / 2;
  trail(pathX, 82.2, 3.65, 34.4);
  trail(-41.8, 78.9, 2.24, 35.5, Math.PI / 2);
  trail(-36.8, 93.0, 2.18, 45.3, Math.PI / 2);

  const dealer = new THREE.Group();
  dealer.name = 'Camping dealer';
  yard.add(dealer);
  const animateDealer = addAreaCharacters(THREE, dealer, [{
    ...campingDealer, y: .066, size: 2.38, outfit: 5, phase: .8,
    strolling: true, walking: false, pace: 1, paintTime: 0, color: '#ffffff',
  }], reduceMotion);

  for (const [x, z] of campingLamps) {
    part(yard, cylinder, '#3b424a', x, .20, z, .60, .39, .60);
    part(yard, cylinder, '#5d6970', x, 2.48, z, .16, 4.77, .16);
    rod(yard, frame, [x, 4.72, z], [x + .55, 4.96, z], .125);
    box(yard, '#404952', x + .56, 4.96, z, .61, .18, .48);
    box(yard, light, x + .56, 4.859, z, .47, .06, .35, true);
    pool(yard, x + .7, z, 11.7, 10.4, '#ffcc77', .43, true);
    const spot = new THREE.SpotLight('#ffe0a3', 50, 14, .81, .78, 2);
    spot.position.set(x + .56, 4.80, z);
    spot.target.position.set(x + 1.20, .05, z + .42);
    yard.add(spot, spot.target);
  }

  function buildTent(tent) {
    const { x, z, width, depth, height, color, kind, open } = tent;
    const root = new THREE.Group();
    root.position.set(x, .034, z);
    root.name = open ? 'GROUPIE tent' : `${kind} tent`;
    yard.add(root);
    const clothPositions = [], clothColors = [];
    function fabric(tint, triangles) {
      const { r, g, b } = new THREE.Color(tint);
      for (const triangle of triangles) for (const vertex of triangle) {
        clothPositions.push(...vertex);
        clothColors.push(r, g, b);
      }
    }
    const base = new THREE.Color(color);
    const tone = multiplier => `#${base.clone().multiplyScalar(multiplier).getHexString()}`;
    const trim = open ? '#dbc478' : tone(.61);
    const back = -depth / 2, front = depth / 2;
    const make = (widthScale, heightScale, z) => profiles[kind].map(([x, y]) =>
      [x * width * widthScale, .095 + y * (height - .095) * heightScale, z]);
    const rings = [make(.90, .90, back), make(1, 1, back + depth * .22), make(1, 1, front - depth * .20), make(.90, .89, front)];
    const inner = make(open ? .71 : .53, open ? .72 : .70, front + .006);
    pool(yard, x + .25, z + .2, width * 1.65, depth * 1.67, '#14202b', .77);
    box(root, '#343341', 0, .065, 0, width * .92, .103, depth * .99);
    for (let i = 1; i < inner.length; i++) {
      const frontPanel = rings[3];
      fabric(i % 2 ? tone(1.15) : tone(1.04), [[frontPanel[i-1], inner[i-1], frontPanel[i]],
        [inner[i-1], inner[i], frontPanel[i]]]);
      const backPanel = rings[0];
      fabric(tone(.81), [[backPanel[i-1], backPanel[i], [0, .10, back]]]);
      if (!open) fabric(tone(.57), [[inner[i - 1], [0, .10, front + .006], inner[i]]]);
      rod(root, trim, inner[i - 1], inner[i], open ? .078 : .036);
      for (let k = 1; k < rings.length; k++) {
        const a = rings[k-1], b = rings[k];
        fabric(tone(i % 2 ? .99 + k * .065 : 1.10 + k * .075), [[a[i-1], b[i], a[i]], [a[i-1], b[i-1], b[i]]]);
      }
      for (const index of [1, 2]) {
        const poles = rings[index];
        rod(root, open ? '#59627f' : trim, poles[i-1], poles[i], open ? .038 : .024);
      }
    }
    for (const side of [-1, 1]) {
      for (const tip of [-1, 1]) {
        const anchor = [side * width * .60, .058, tip * depth * .55];
        rod(root, '#8d8a62', [side * width * .35, height * .64, tip * depth * .405], anchor, .018);
        part(root, cylinder, '#a8a673', anchor[0], .095, anchor[2], .069, .149, .069);
      }
      if (!open) rod(root, trim, [side * width * .18, height * .47, front + .032],
        [side * width * .06, height * .46, front + .032], .027);
    }
    if (open) {
      const sign = canvasTexture(256, 71, (ctx, w, h) => {
        ctx.fillStyle = '#22273f'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#e0c57f'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#ffde9d'; ctx.font = '700 42px "Pixelify Sans", monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('GROUPIE', w / 2, h / 2 + 2);
      });
      sign.magFilter = THREE.NearestFilter;
      const plaque = new THREE.Mesh(plate, new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }));
      plaque.position.set(0, height * .856, front + .017);
      plaque.scale.set(1.22, .31, 1);
      root.add(plaque);
      for (const side of [-1, 1]) rod(root, tone(.83), [side * width * .39, .21, front + .024],
        [side * width * .32, height * .46, front + .044], .18);
    }
    const shell = new THREE.BufferGeometry();
    shell.setAttribute('position', new THREE.Float32BufferAttribute(clothPositions, 3));
    shell.setAttribute('color', new THREE.Float32BufferAttribute(clothColors, 3));
    shell.computeVertexNormals();
    root.add(new THREE.Mesh(shell, canvasCloth));
    return root;
  }
  let special;
  for (const tent of campingTents) {
    const model = buildTent(tent);
    if (tent.open) special = model;
  }

  const leaves = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, color: '#617d75', roughness: 1 });
  function tree(group, x, z, height) {
    if (!clearOfTownPavement(x, z, Math.max(2.45, height * .43))) return;
    part(group, cylinder, '#343c3c', x, height * .14, z, height * .13, height * .28, height * .13);
    const crown = new THREE.Mesh(spruce, leaves);
    crown.position.set(x, 0, z);
    crown.scale.setScalar(height);
    crown.rotation.y = random() * Math.PI * 2;
    group.add(crown);
    for (let k = 0; k < 2; k++) {
      part(group, angular, k ? '#314c45' : '#3e5948', x + (random() - .5) * 2.9, .46, z + (random() - .5) * 2.9, 1.7, 1.19, 1.96);
    }
  }
  for (let i = 0; i < 30; i++) {
    const x = campsite.left + 1 + random() * (campsite.right - campsite.left - 2);
    const z = campsite.north + 1 + random() * (campsite.south - campsite.north - 2);
    tree(grove, x, z, 5.3 + random() * 5.0);
  }
  for (let i = 0; i < 18; i++) {
    const z = campsite.north - 2.4 + i * 2.05;
    tree(fringe, campsite.left - 2.9 - random() * 2.7, z, 5.3 + random() * 4.1);
    tree(fringe, campsite.right + 2.8 + random() * 2.7, z, 4.9 + random() * 4.3);
  }
  for (let i = 0; i < 11; i++) tree(fringe, campsite.left + i * 5.05, campsite.south + 4.0 + random() * 3.3, 5.6 + random() * 4.4);
  for (const x of [-59.15, -54.7, -47.1, -42.5, -35.7, -17.6, -12.2]) tree(fringe, x, 68 - random() * 1.4, 6.0 + random() * 3.2);

  for (const group of [yard, grove, fringe]) batchStaticMeshes(group);

  const groupie = new THREE.Group();
  groupie.name = 'GROUPIE';
  special.add(groupie);
  box(special, '#3c5669', 0, .157, .02, 2.17, .14, 2.95);
  for (let n = 0; n < 11; n++) box(special, '#536b7b', 0, .228, -1.31 + n * .25, 1.99, .017, .038);
  part(special, globe, '#8a83a8', 0, .299, -.92, 1.24, .28, .82);
  const ambient = new THREE.PointLight('#cabbef', 12, 5, 2);
  ambient.position.set(.03, 2.03, .3);
  special.add(ambient);
  part(special, cylinder, light, 0, groupieTent.height * .67, .38, .17, .114, .17, true);
  const purple = '#89536d', seam = '#ab7189', blue = '#3c495d', skin = '#be886a';
  const torso = part(groupie, globe, purple, 0, .358, -.15, .76, .35, .99);
  torso.rotation.x = -.10;
  box(groupie, seam, 0, .508, -.135, .037, .034, .61);
  part(groupie, globe, '#43546a', 0, .322, .34, .71, .28, .43);
  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(), leg = new THREE.Group();
    arm.position.set(side * .28, .37, -.38);
    leg.position.set(side * .18, .31, .43);
    groupie.add(arm, leg);
    arms.push(arm); legs.push(leg);
    rod(arm, purple, [0, 0, 0], [side * .34, -.066, -.18], .25);
    part(arm, globe, purple, side * .34, -.064, -.18, .25, .24, .25);
    rod(arm, purple, [side * .33, -.064, -.18], [side * .53, -.054, -.47], .19);
    part(arm, globe, skin, side * .56, -.034, -.50, .17, .14, .215);
    rod(leg, blue, [0, 0, 0], [side * .27, -.035, .53], .32);
    part(leg, globe, blue, side * .265, -.029, .50, .31, .26, .34);
    rod(leg, blue, [side * .265, -.035, .51], [side * .55, -.08, .88], .235);
    const shoe = part(leg, globe, '#46333b', side * .59, -.064, 1.02, .26, .22, .43);
    shoe.rotation.y = side * .59;
    part(leg, globe, '#b6a48d', side * .62, -.131, 1.044, .265, .084, .438).rotation.y = shoe.rotation.y;
  }
  part(groupie, globe, skin, 0, .397, -.615, .26, .18, .25);
  const head = part(groupie, globe, skin, 0, .508, -.81, .51, .46, .51);
  const portrait = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: .08, toneMapped: false }));
  portrait.name = 'GROUPIE photo';
  portrait.position.set(0, .635, -.715);
  portrait.visible = false;
  groupie.add(portrait);
  const stain = part(groupie, angular, '#ffffff', .105, .531, -.106, .17, .025, .14);
  stain.material = new THREE.MeshBasicMaterial({ toneMapped: false });
  stain.visible = false;

  const campers = new THREE.Group();
  campers.name = 'Camping walkers';
  yard.add(campers);
  const animateCrowd = addAreaCharacters(THREE, campers, walkers, reduceMotion);
  new THREE.ImageLoader(loading).load(new URL('./avatars/groupie-source.png', import.meta.url).href, source => {
    const width = 1408, height = 1170;
    const map = canvasTexture(width, height, ctx => {
      ctx.drawImage(source, 54, 288, width, height, 0, 0, width, height);
      const pixels = ctx.getImageData(0, 0, width, height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const white = Math.min(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]);
        if (white > 239) pixels.data[i + 3] = Math.round(255 * (255 - white) / 16);
      }
      ctx.putImageData(pixels, 0, 0);
    });
    portrait.scale.set(.61 * width / height, .61, 1);
    portrait.material.map = map;
    portrait.material.needsUpdate = true;
    portrait.visible = true;
    head.visible = false;
  });

  return function update(player, overview, reaction, time) {
    const inside = !overview && inCamping(player.x, player.z);
    const changed = yard.visible !== inside;
    yard.visible = inside;
    grove.visible = !inside;
    if (!inside) return changed;
    animateCrowd(time);
    animateDealer(time);
    const energy = reaction.react / managerReactionTime;
    const flutter = reduceMotion ? 0 : energy * Math.sin((managerReactionTime - reaction.react) * 78);
    groupie.position.set(flutter * .052, Math.abs(flutter) * .052, 0);
    groupie.rotation.set(flutter * .053, flutter * .055, flutter * .079);
    for (const [i, arm] of arms.entries()) {
      const side = i ? 1 : -1;
      arm.rotation.x = flutter * .24;
      arm.rotation.y = side * flutter * .15;
      legs[i].rotation.x = (i ? .19 : -.20) * flutter;
      legs[i].rotation.z = side * flutter * .08;
    }
    portrait.material.rotation = -flutter * .13;
    stain.visible = reaction.paintTime > 0;
    if (stain.visible) stain.material.color.set(reaction.color);
    return changed;
  };
}
