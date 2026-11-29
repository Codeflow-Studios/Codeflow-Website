import { barberChair, barberDeck, barberGate, barberPatient, barberStairs } from './barber-layout.js';
import { makeDeckMaterial } from './terrain.js';
import { managerReactionTime } from './paintball.js';

export function addBarberTent(THREE, scene, reduceMotion) {
  const gate = new THREE.Group(), stairs = new THREE.Group(), room = new THREE.Group();
  gate.name = 'Barber entrance';
  stairs.name = 'Barber staircase';
  room.name = 'Secret barber tent';
  gate.visible = stairs.visible = room.visible = false;
  scene.add(gate, stairs, room);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const plate = new THREE.PlaneGeometry(1, 1);
  const round = new THREE.SphereGeometry(.5, 14, 9);
  const tube = new THREE.CylinderGeometry(.5, .5, 1, 12);
  const materials = new Map();
  const up = new THREE.Vector3(0, 1, 0), cursor = new THREE.Vector3(), direction = new THREE.Vector3();
  const cream = '#f7e2ab', red = '#a95159', teal = '#599593', slate = '#35374c', bronze = '#b5896d';
  function mat(color, lit) {
    const key = `${color}${lit}`;
    if (!materials.has(key)) materials.set(key, lit ? new THREE.MeshStandardMaterial({ color, roughness: .72 }) :
      new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    return materials.get(key);
  }
  function part(group, geometry, color, x, y, z, w, h, d, lit = true) {
    const mesh = new THREE.Mesh(geometry, mat(color, lit));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.receiveShadow = lit;
    group.add(mesh);
    return mesh;
  }
  const box = (group, color, x, y, z, w, h, d, lit) => part(group, cube, color, x, y, z, w, h, d, lit);
  function connect(mesh, a, b, thickness) {
    direction.copy(b).sub(a);
    mesh.position.copy(a).addScaledVector(direction, .5);
    mesh.scale.set(thickness, direction.length() + .025, thickness);
    mesh.quaternion.setFromUnitVectors(up, direction.normalize());
  }
  function rail(group, color, a, b, thickness, lit) {
    const mesh = part(group, cube, color, 0, 0, 0, 1, 1, 1, lit);
    connect(mesh, cursor.set(...a), new THREE.Vector3(...b), thickness);
    return mesh;
  }
  function graphic(group, x, y, z, width, height, map) {
    const mesh = new THREE.Mesh(plate, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false }));
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, 1);
    group.add(mesh);
    return mesh;
  }
  function texture(width, height, draw) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    draw(canvas.getContext('2d'));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  const mid = (barberGate.left + barberGate.right) / 2;
  box(gate, '#6b6865', barberGate.left, 2.37, barberGate.z, .14, 4.74, .14);
  for (const x of [barberGate.left, barberGate.right]) {
    box(gate, slate, x, .16, barberGate.z, .33, .32, .31);
    box(gate, cream, x, 4.68, barberGate.z, .22, .11, .21, false);
  }
  box(gate, slate, mid, 4.23, barberGate.z, barberGate.right - barberGate.left, .66, .115);
  const sign = texture(320, 86, ctx => {
    ctx.fillStyle = '#dce5d5';
    ctx.fillRect(0, 0, 320, 86);
    ctx.fillStyle = '#455450';
    ctx.fillRect(5, 7, 310, 3);
    ctx.fillRect(5, 76, 310, 3);
    ctx.fillStyle = '#243136';
    ctx.font = '700 55px "Pixelify Sans", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('BARBER', 160, 44, 279);
  });
  sign.magFilter = THREE.NearestFilter;
  graphic(gate, mid, 4.23, barberGate.z + .061, 2.32, .60, sign);
  graphic(gate, mid, 4.23, barberGate.z - .061, 2.32, .60, sign).rotation.y = Math.PI;

  const { left, right, north, south, height } = barberDeck;
  const tread = (barberStairs.south - barberStairs.north) / barberStairs.steps;
  const rise = height / barberStairs.steps;
  for (let i = 0; i < barberStairs.steps; i++) {
    const y = (i + .5) * rise, z = barberStairs.south - (i + .5) * tread;
    box(stairs, i % 2 ? '#79706d' : '#655a57', mid, y - .068, z, barberGate.right - barberGate.left, .13, tread + .013);
    box(stairs, cream, mid, y - .012, z + tread * .44, 2.31, .024, .037, false);
  }
  for (const x of [barberStairs.left, barberStairs.right]) {
    rail(stairs, slate, [x, .019, barberStairs.south], [x, height - .19, barberStairs.north], .17);
    rail(stairs, bronze, [x, .98, barberStairs.south], [x, height + .98, barberStairs.north], .081);
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      box(stairs, slate, x, height * t + .49, barberStairs.south - t * (barberStairs.south - barberStairs.north), .122, .98, .122);
    }
  }
  const width = right - left, depth = south - north;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, .17, depth), makeDeckMaterial(THREE, width, depth));
  floor.position.set((left + right) / 2, height - .085, (north + south) / 2);
  floor.receiveShadow = true;
  room.add(floor);
  for (const [ax, az, bx, bz] of [
    [left, north, right, north], [left, north, left, south], [right, north, right, south],
    [left, south, barberStairs.left, south], [barberStairs.right, south, right, south],
  ]) {
    rail(room, bronze, [ax, height + 1.03, az], [bx, height + 1.03, bz], .084);
    rail(room, slate, [ax, height + .51, az], [bx, height + .51, bz], .053);
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.36);
    for (let i = 0; i <= n; i++) box(room, slate, ax + (bx - ax) * i / n, height + .51, az + (bz - az) * i / n,
      .105, 1.02, .105);
  }

  // Open-sided canvas canopy keeps the chair and the working hands visible from the roof.
  const tent = { left: 8.21, right: 13.83, north: 15.65, south: 20.40, ridge: height + 3.03, hem: height + 2.56 };
  const cx = (tent.left + tent.right) / 2, cz = (tent.north + tent.south) / 2;
  for (const x of [tent.left, tent.right]) for (const z of [tent.north, tent.south]) {
    box(room, '#79584e', x, height + 1.31, z, .138, 2.61, .139);
    box(room, bronze, x, height + .19, z, .19, .33, .19);
  }
  for (const side of [-1, 1]) {
    const distance = (tent.south - tent.north) / 2;
    const slope = Math.atan((tent.ridge - tent.hem) / distance);
    for (let stripe = 0; stripe < 9; stripe++) {
      const color = stripe % 3 === 0 ? red : stripe % 3 === 1 ? '#e4be8c' : '#f1d6aa';
      const w = (tent.right - tent.left) / 9;
      const x = tent.left + (stripe + .5) * w;
      box(room, color, x, (tent.ridge + tent.hem) / 2, cz + side * distance / 2, w + .013, .07,
        distance / Math.cos(slope) + .033).rotation.x = side * slope;
      box(room, color, x, tent.hem - .078, cz + side * distance, w + .012, .20, .057);
    }
  }
  box(room, '#a5816e', cx, tent.ridge + .008, cz, tent.right - tent.left + .08, .052, .086);
  const overhead = new THREE.PointLight('#ffdeb0', 13, 8, 2);
  overhead.position.set(cx + .32, height + 2.43, cz - .74);
  room.add(overhead);
  for (const x of [10.1, 12.35]) part(room, tube, '#d8b88b', x, height + 2.47, cz, .28, .075, .28, false);

  const trolleyX = 9.68, trolleyZ = 16.64;
  box(room, slate, trolleyX, height + .51, trolleyZ, .80, .84, .54);
  box(room, '#a89b91', trolleyX, height + .94, trolleyZ, .88, .085, .60);
  for (const y of [.40, .65]) {
    box(room, '#57485b', trolleyX, height + y, trolleyZ + .282, .67, .21, .039);
    box(room, bronze, trolleyX, height + y + .031, trolleyZ + .31, .25, .032, .039);
  }
  for (const [x, color] of [[-.25, teal], [-.065, red], [.18, cream]]) {
    part(room, tube, color, trolleyX + x, height + 1.075, trolleyZ, .111, .20, .112);
    part(room, tube, '#aea094', trolleyX + x, height + 1.19, trolleyZ, .068, .043, .068);
  }

  const chair = new THREE.Group();
  chair.name = 'Reclined barber chair';
  chair.position.set(barberChair.x, height, barberChair.z);
  room.add(chair);
  part(chair, tube, '#615c63', 0, .095, 0, .94, .17, .87);
  part(chair, tube, '#a6a0a1', 0, .38, 0, .26, .54, .26);
  box(chair, '#594149', .26, .674, 0, .79, .26, .78);
  box(chair, '#a89084', .25, .553, 0, .78, .08, .76);
  const back = box(chair, '#69454b', -.365, .896, 0, .90, .22, .73);
  back.rotation.z = -.46;
  box(chair, '#69454b', -.78, 1.14, 0, .35, .19, .49).rotation.z = -.29;
  box(chair, '#625d65', .88, .486, 0, .69, .11, .54).rotation.z = -.32;
  box(chair, '#7a716f', 1.16, .376, 0, .36, .074, .64);
  for (const side of [-1, 1]) {
    box(chair, '#92807c', .28, .779, side * .37, .088, .37, .079);
    box(chair, '#6d555a', .28, .965, side * .373, .54, .10, .15);
  }

  const patient = new THREE.Group();
  patient.name = 'PR-agent';
  patient.position.copy(chair.position);
  room.add(patient);
  const cloth = '#3e5561', fold = '#57727a', trousers = '#3e4b61', shoe = '#34333b', skin = '#bd8967';
  // Cross sections follow the reclined spine and the bent knee so the silhouette stays continuous.
  function modelFromCrossSections(color, sections) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [], faces = [], sides = 14;
    for (const [x, y, z, rise, width] of sections) for (let i = 0; i < sides; i++) {
      const angle = i * Math.PI * 2 / sides;
      vertices.push(x, y + Math.cos(angle) * rise, z + Math.sin(angle) * width);
    }
    for (let row = 0; row < sections.length - 1; row++) for (let i = 0; i < sides; i++) {
      const a = row * sides + i, b = row * sides + ((i + 1) % sides);
      faces.push(a, b, a + sides, b, b + sides, a + sides);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    return part(patient, geometry, color, 0, 0, 0, 1, 1, 1);
  }
  modelFromCrossSections(cloth, [
    [-.713, 1.295, 0, .012, .015], [-.65, 1.24, 0, .11, .14], [-.51, 1.175, 0, .17, .293],
    [-.28, 1.06, 0, .165, .336], [-.035, .951, 0, .183, .33], [.25, .897, 0, .178, .34],
    [.51, .877, 0, .145, .318], [.72, .848, 0, .10, .295], [.765, .827, 0, .034, .235], [.785, .811, 0, .003, .008],
  ]);
  const collar = part(patient, tube, '#e0ceac', -.633, 1.277, 0, .260, .044, .309);
  collar.rotation.z = .92;
  for (const side of [-1, 1]) {
    const z = side * .181, bend = side > 0 ? .035 : -.023;
    modelFromCrossSections(trousers, [
      [.16, .823,z, .08, .092], [.34, .817,z, .122, .139], [.60, .784,z, .125, .132],
      [.71, .761 + bend,z, .119, .114], [.88, .674 + bend,z + side * .014, .103, .104],
      [1.08, .535 + bend,z + side * .026, .083, .084], [1.145, .477 + bend,z + side * .026, .068, .078], [1.16, .47 + bend,z + side * .026, .007, .008],
    ]);
    rail(patient, '#697289', [.64, .817 + bend,z + side * .108], [.87, .726 + bend,z + side * .108], .015);
    rail(patient, '#697289', [.87, .726 + bend,z + side * .108], [1.08, .576 + bend,z + side * .10], .015);
    const boot = part(patient, round, shoe, 1.17, .461 + bend, z + side * .025, .317, .226, .229);
    boot.rotation.z = -.39;
    part(patient, round, '#b39b7f', 1.205, .393 + bend, z + side * .028, .31, .075, .234).rotation.z = -.32;
    for (let i = 0; i < 3; i++) box(patient, '#817e81', 1.136 + i * .047, .547 - i * .015 + bend,
      z + side * .029, .019, .012, .112).rotation.z = -.33;
    rail(patient, cloth, [-.52, 1.189,side * .263], [-.151, 1.009,side * .347], .17);
    part(patient, round, cloth, -.149, 1.009, side * .346, .197, .155, .164);
    rail(patient, fold, [-.139, 1.011,side * .348], [.244, 1.017,side * .371], .133);
    part(patient, round, skin, .310, 1.025, side * .372, .151, .093, .132).rotation.y = side * .14;
    part(patient, round, skin, .352, 1.011, side * .324, .088, .066, .066);
    rail(patient, '#819490', [-.47, 1.24,side * .227], [.04, 1.08,side * .262], .012);
    rail(patient, '#819490', [.04, 1.08,side * .262], [.59, .971,side * .248], .010);
  }
  const neck = part(patient, round, skin, -.65, 1.237, 0, .29, .208, .232);
  neck.rotation.z = -.47;
  const mannequin = part(patient, round, '#b88262', -.774, 1.344, 0, .34, .39, .32);
  const portrait = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: .08, toneMapped: false, rotation: .34 }));
  portrait.name = 'PR-agent photo';
  portrait.position.set(-.764, 1.369, .112);
  portrait.visible = false;
  patient.add(portrait);

  const barber = new THREE.Group();
  barber.name = 'Barber';
  barber.position.set(barberChair.x - 1.40, height, barberChair.z - .28);
  room.add(barber);
  for (const side of [-1, 1]) {
    part(barber, round, '#2d3648', -.011, .52, side * .177, .235, .93, .249).rotation.z = side * .065;
    part(barber, round, '#292734', .085, .12, side * .177, .39, .199, .238);
  }
  part(barber, round, teal, .016, 1.33, 0, .433, .77, .64).rotation.z = -.11;
  part(barber, round, '#493c49', .192, 1.19, 0, .126, .63, .48);
  box(barber, cream, .237, 1.43, .088, .025, .068, .15);
  part(barber, tube, '#b47a61', .083, 1.709, 0, .225, .21, .23);
  part(barber, round, '#bd8369', .14, 1.923, .045, .39, .461, .398).rotation.z = -.13;
  part(barber, round, '#3b3038', .091, 2.063, .041, .431, .24, .425);
  part(barber, round, '#3b3038', -.117, 1.919, .019, .228, .31, .305);
  part(barber, round, '#c59177', .309, 1.895, .045, .112, .123, .13);
  box(barber, '#3d2c38', .284, 1.969, .172, .025, .038, .078);
  rail(barber, teal, [.036, 1.525, -.251], [.28, 1.29, -.36], .183);
  rail(barber, '#ae785f', [.28, 1.29, -.36], [.505, 1.27, -.146], .123);
  part(barber, round, '#bd8668', .525, 1.28, -.13, .148, .109, .137);
  const upperArm = part(barber, tube, teal, 0, 0, 0, 1, 1, 1);
  const lowerArm = part(barber, tube, '#b27e60', 0, 0, 0, 1, 1, 1);
  const shoulder = new THREE.Vector3(.112, 1.54, .23), elbow = new THREE.Vector3(.37, 1.65, .29);
  const hand = new THREE.Group();
  barber.add(hand);
  part(hand, round, '#bd8668', 0, 0, 0, .146, .135, .144);
  const razorFallback = new THREE.Group();
  hand.add(razorFallback);
  box(razorFallback, '#618ac2', .019, -.072, -.012, .045, .18, .049).rotation.z = -.26;
  box(razorFallback, '#b8cad8', .056, -.15, -.012, .119, .046, .054);
  const razor = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: .10, toneMapped: false, rotation: 2.65 }));
  razor.name = 'Barber razor photo';
  razor.position.set(.024, -.067, .022);
  razor.visible = false;
  hand.add(razor);

  function loadCutout(model, file, crop, height, fallback, labelled = false) {
    const [x, y, w, h] = crop;
    new THREE.ImageLoader().load(new URL(`./avatars/${file}`, import.meta.url).href, image => {
      const map = texture(w, h, ctx => {
        ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const pixels = imageData.data;
        for (let i = 0; i < pixels.length; i += 4) {
          const white = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
          if (white > 240) pixels[i + 3] = Math.round(255 * (255 - white) / 15);
        }
        ctx.putImageData(imageData, 0, 0);
        if (labelled) ctx.clearRect(0, 1555, 580, 190);
      });
      model.material.map = map;
      model.material.needsUpdate = true;
      model.scale.set(height * w / h, height, 1);
      model.visible = true;
      fallback.visible = false;
    });
  }

  let requested = false;
  return function update(player, overview, time, reaction) {
    const inside = player.barberElevation != null && !overview;
    const near = !overview && player.z >= barberStairs.south && player.z <= barberStairs.south + 6 &&
      player.x > barberStairs.left - 3 && player.x < barberStairs.right + 3;
    const changed = room.visible !== inside;
    gate.visible = !overview && (inside || Math.hypot(player.x - mid, player.z - barberGate.z) < 11);
    stairs.visible = inside || near;
    room.visible = inside;
    if (!inside) return changed;
    if (!requested) {
      requested = true;
      loadCutout(portrait, 'pr-agent-source.png', [295, 10, 865, 1296], .49, mannequin);
      loadCutout(razor, 'barber-razor-source.png', [186, 130, 1005, 2045], .33, razorFallback, true);
    }
    const oscillation = reduceMotion ? 0 : Math.sin(time * 5.6);
    hand.position.set(.56 + oscillation * .105, 1.58 + oscillation * .027, .22 + oscillation * .076);
    elbow.y = 1.62 - oscillation * .054;
    connect(upperArm, shoulder, elbow, .187);
    connect(lowerArm, elbow, hand.position, .122);
    hand.rotation.x = oscillation * .23;
    const impact = reaction.react / managerReactionTime;
    const shake = reduceMotion ? 0 : impact * Math.sin((managerReactionTime - reaction.react) * 74);
    patient.position.set(chair.position.x, chair.position.y + Math.abs(shake) * .034, chair.position.z + shake * .059);
    patient.rotation.set(shake * .054, shake * .087, shake * .049);
    portrait.material.rotation = .34 + shake * .10;
    return changed;
  };
}
