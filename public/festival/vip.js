import { addVipCharacters } from './characters.js';
import { managerReactionTime } from './paintball.js';
import { bookingAgent, inVip, vipBar, vipDeck, vipDeckRails, vipFloorHeight, vipGate, vipLanding, vipStairs } from './vip-layout.js';

const barService = { side: null, started: -Infinity };
const guestRoutes = [
  [[-55.0, 27.1], [-54.5, 16.9], [-56.4, 12.1], [-59.4, 15.6], [-59.2, 24.8]],
  [[-55.2, 24.4], [-58.1, 27.8], [-60.2, 20.96], [-59.2, 14.4], [-54.6, 13.52]],
  [[-59.4, 10.5], [-61.5, 13.5], [-60.6, 18.06], [-57.1, 20.01], [-54.82, 13.72]],
  [[-57.5, 25.1], [-56.4, 28.4], [-54.4, 24.4], [-54.52, 18.2], [-57.5, 16.7]],
];

export function addVip(THREE, scene, spruce, reduceMotion) {
  const deck = new THREE.Group();
  const entrance = new THREE.Group();
  const forest = new THREE.Group();
  deck.name = 'Secret VIP platform';
  entrance.name = 'VIP entrance';
  forest.name = 'VIP woodland cover';
  deck.visible = entrance.visible = false;
  scene.add(deck, entrance, forest);

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const tube = new THREE.CylinderGeometry(.5, .5, 1, 8);
  const round = new THREE.IcosahedronGeometry(.5, 1);
  const plane = new THREE.PlaneGeometry(1, 1);
  const paint = new Map();
  const gold = '#f5cd88', teal = '#88d7d5', iron = '#35444e';
  const up = new THREE.Vector3(0, 1, 0);
  function material(color, lit = true) {
    const key = `${color}${lit}`;
    if (!paint.has(key)) paint.set(key, lit ? new THREE.MeshStandardMaterial({ color, roughness: .81, metalness: .1 }) :
      new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    return paint.get(key);
  }
  function prop(parent, shape, color, x, y, z, w, h, d, lit = true) {
    const mesh = new THREE.Mesh(shape, material(color, lit));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.receiveShadow = lit;
    parent.add(mesh);
    return mesh;
  }
  const box = (group, color, x, y, z, w, h, d, lit) => prop(group, cube, color, x, y, z, w, h, d, lit);
  function beam(parent, start, end, thickness, color, lit = true) {
    const a = new THREE.Vector3(...start), dir = new THREE.Vector3(...end).sub(a);
    const center = a.addScaledVector(dir, .5);
    const mesh = prop(parent, cube, color, ...center.toArray(), thickness, dir.length(), thickness, lit);
    mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    return mesh;
  }
  function marquee(parent, text, x, y, z, w, h, heading, background, foreground) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 384, height: 84 });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1c2334'; ctx.fillRect(0, 0, 384, 84);
    ctx.fillStyle = background; ctx.fillRect(5, 5, 374, 74);
    ctx.fillStyle = foreground; ctx.font = '700 55px "Pixelify Sans", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 192, 42, 348);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    const sign = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    sign.position.set(x, y, z);
    sign.scale.set(w, h, 1);
    sign.rotation.y = heading;
    parent.add(sign);
  }

  const { height } = vipDeck;
  const entryZ = (vipGate.north + vipGate.south) / 2;
  for (const z of [vipGate.north, vipGate.south]) {
    box(entrance, iron, -50.98, 1.68, z, .24, 3.36, .23);
    box(entrance, teal, -50.97, 3.34, z, .31, .14, .31, false);
    box(entrance, '#202a36', -50.98, .17, z, .59, .34, .58);
  }
  box(entrance, '#29273c', -50.98, 3.08, entryZ, .22, .80, 4.29);
  marquee(entrance, 'VIP', -50.85, 3.08, entryZ, 3.87, .68, Math.PI / 2, '#3f2d42', gold);
  marquee(entrance, 'VIP', -51.11, 3.08, entryZ, 3.87, .68, -Math.PI / 2, '#3f2d42', gold);

  const midpointX = (vipDeck.left + vipDeck.right) / 2;
  const midpointZ = (vipDeck.north + vipDeck.south) / 2;
  const width = vipDeck.right - vipDeck.left;
  const depth = vipDeck.south - vipDeck.north;
  box(deck, '#47413e', midpointX, height - .22, midpointZ, width, .36, depth);
  for (let z = vipDeck.north + .19, n = 0; z < vipDeck.south; z += .39, n++) {
    box(deck, ['#766158', '#695652', '#7e675c'][n % 3], midpointX, height - .035, z, width - .025, .068, .377);
  }
  // Visible structural braces and warm lighting follow the edge of the raised deck.
  for (const x of [vipDeck.left + .35, vipDeck.right - .35]) {
    for (let z = vipDeck.north + .38; z < vipDeck.south; z += 6.96) {
      box(deck, '#35424b', x, height / 2, z, .38, height, .39);
      box(deck, '#5b4d50', x, .29, z, .56, .45, .53);
      beam(deck, [x, height - 1.45, z], [x, height - .22, z + 1.12], .18, '#43515a');
    }
    box(deck, teal, x, height - .17, midpointZ, .085, .068, depth - .12, false);
  }
  box(deck, '#51453e', (vipLanding.left + vipLanding.right) / 2, .015, entryZ,
    vipLanding.right - vipLanding.left, .03, vipLanding.south - vipLanding.north);
  for (const [x1, z1, x2, z2] of [
    [vipLanding.left, vipLanding.south, -51, vipLanding.south],
    [vipStairs.right, vipLanding.north, -51, vipLanding.north],
    [vipLanding.left, vipStairs.south, vipLanding.left, vipLanding.south],
  ]) {
    for (const [x, z] of [[x1,z1],[(x1+x2)/2,(z1+z2)/2],[x2,z2]]) box(deck, iron, x, .62, z, .165, 1.24, .165);
    beam(deck, [x1, 1.19, z1], [x2, 1.19, z2], .075, teal);
    beam(deck, [x1, .45, z1], [x2, .45, z2], .052, '#52636a');
  }
  const rise = height / vipStairs.steps;
  const tread = (vipStairs.south - vipStairs.north) / vipStairs.steps;
  const stairX = (vipStairs.left + vipStairs.right) / 2;
  const stairWidth = vipStairs.right - vipStairs.left;
  for (let i = 0; i < vipStairs.steps; i++) {
    const z = vipStairs.south - (i + .5) * tread;
    const y = (i + .5) * rise;
    box(deck, i % 2 ? '#78665d' : '#685952', stairX, y / 2, z, stairWidth, y, tread + .012);
    box(deck, i % 3 ? '#958577' : gold, stairX, y + .014, z + tread * .43, stairWidth - .18, .035, .075, i % 3 !== 0);
  }
  for (const x of [vipStairs.left, vipStairs.right]) {
    for (const z of [vipStairs.south, 36.45, 33.5, vipStairs.north]) {
      box(deck, iron, x, vipFloorHeight(x, z) + .55, z, .20, 1.1, .19);
    }
    beam(deck, [x, 1.12, vipStairs.south], [x, height + 1.12, vipStairs.north], .103, teal);
  }
  for (const [x1, z1, x2, z2] of vipDeckRails) {
    const count = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 2.0);
    for (let i = 0; i <= count; i++) {
      const x = THREE.MathUtils.lerp(x1, x2, i / count), z = THREE.MathUtils.lerp(z1, z2, i / count);
      box(deck, iron, x, height + .56, z, .14, 1.13, .14);
      if (i % 3 === 0) box(deck, gold, x, height + 1.14, z, .17, .078, .17, false);
    }
    beam(deck, [x1, height + 1.12, z1], [x2, height + 1.12, z2], .092, teal);
    beam(deck, [x1, height + .52, z1], [x2, height + .52, z2], .045, '#62747f');
  }

  const b = vipBar;
  box(deck, '#352f42', b.x + .93, height + .52, b.z, .74, 1.04, b.depth);
  box(deck, '#91675f', b.x + .91, height + 1.058, b.z, .84, .16, b.depth + .12);
  box(deck, '#534555', b.x - 1.02, height + .55, b.z, .45, 1.10, b.depth);
  box(deck, '#8c7061', b.x - 1.01, height + 1.14, b.z, .52, .10, b.depth);
  box(deck, '#ba638f', b.x + b.width / 2 + .078, height + .93, b.z, .038, .043, b.depth - .26, false);
  for (const z of [b.z - b.depth / 2 + .12, b.z + b.depth / 2 - .12]) {
    for (const x of [b.x - 1.13, b.x + 1.2]) box(deck, iron, x, height + 1.98, z, .18, 1.88, .18);
  }
  box(deck, '#503653', b.x, height + 2.92, b.z, 2.92, .22, b.depth + .48);
  box(deck, gold, b.x + 1.17, height + 2.75, b.z, .085, .072, b.depth - .28, false);
  marquee(deck, 'VIP BAR', b.x + 1.52, height + 2.85, b.z, 3.76, .74, Math.PI / 2, '#76496e', '#fff1c7');
  for (let i = 0; i < 19; i++) {
    const tint = ['#b0784e', '#7ba99c', '#ac648b', '#cbaf79'][i % 4];
    const z = b.z - b.depth / 2 + .37 + i * .47;
    const x = i % 2 ? b.x + .88 : b.x - 1.01;
    const h = .25 + i % 5 * .044;
    prop(deck, tube, tint, x, height + 1.14 + h / 2, z, .19, h, .19);
    prop(deck, tube, '#e6c995', x, height + 1.16 + h, z, .078, .075, .078);
  }
  const warmLight = new THREE.PointLight('#ffcd96', 103, 14, 2);
  warmLight.position.set(b.x + 2.1, height + 3.4, b.z);
  deck.add(warmLight);
  const edgeLight = new THREE.PointLight('#abd4ca', 48, 10, 2);
  edgeLight.position.set(bookingAgent.x - 1.75, height + 3.0, vipDeck.north + 2.2);
  deck.add(edgeLight);

  // The roofline of the woods replaces the VIP deck from the public side and overhead.
  const leaves = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, color: '#719085', roughness: 1 });
  for (let i = 0; i < 26; i++) {
    const x = vipDeck.left + .15 + (i * 3.23 % (width - .3));
    const z = vipDeck.north + .30 + i * .82;
    const h = 5.8 + (i * 2.37 % 4.2);
    const trunk = prop(forest, tube, '#344044', x, h * .14, z, h * .13, h * .28, h * .13);
    const tree = new THREE.Mesh(spruce, leaves);
    tree.position.set(trunk.position.x, 0, z);
    tree.scale.setScalar(h);
    tree.rotation.y = i * 1.77;
    forest.add(tree);
  }

  const staff = [-2.05, 2.05].map((shift, i) => ({ x: b.x - .18, y: height + .04, z: b.z + shift,
    heading: Math.PI / 2, size: 2.26 + i * .08, outfit: [3, 6][i], phase: i * .42, barSide: 'vip', barService }));
  const guests = guestRoutes.map((route, i) => ({ x: route[0][0], y: height + .04, z: route[0][1], heading: 0,
    size: 2.12 + i * .065, outfit: [2, 5, 1, 6][i], strolling: true, walking: true, pace: .68 + i * .13, phase: i * 2.7, stop: 1 }));
  const animateCrowd = addVipCharacters(THREE, deck, [...staff, ...guests], reduceMotion);
  function walkGuests(dt) {
    for (const [i, actor] of guests.entries()) {
      const route = guestRoutes[i];
      const [x, z] = route[actor.stop];
      const dx = x - actor.x, dz = z - actor.z;
      const distance = Math.hypot(dx, dz);
      if (distance < .1) { actor.stop = (actor.stop + 1) % route.length; continue; }
      const stride = Math.min(distance, dt * actor.pace);
      actor.x += dx * stride / distance;
      actor.z += dz * stride / distance;
      const yaw = Math.atan2(dx, dz) - actor.heading;
      actor.heading += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (1 - Math.exp(-9 * dt));
    }
  }

  const agent = new THREE.Group();
  agent.name = 'VIP bookingsagent';
  agent.position.set(bookingAgent.x, height, bookingAgent.z);
  deck.add(agent);
  const skin = '#d59973', trousers = '#354153', shirt = '#956650';
  const pelvis = new THREE.Group();
  pelvis.position.y = 1.04;
  agent.add(pelvis);
  prop(pelvis, round, trousers, 0, .008, 0, .67, .46, .47);
  prop(pelvis, round, shirt, 0, .38, -.012, .73, .80, .51).rotation.x = .13;
  prop(pelvis, tube, skin, 0, .78, -.047, .255, .24, .26);
  for (const side of [-1, 1]) {
    beam(pelvis, [side * .295, .59, -.018], [side * .39, .22, -.18], .24, shirt);
    beam(pelvis, [side * .39, .22, -.18], [side * .21, -.015, -.29], .16, skin);
  }
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * .208, .14, .10);
    agent.add(leg);
    beam(leg, [0, .05, 0], [side * .025, .53, -.075], .27, trousers);
    beam(leg, [side * .025, .53, -.075], [-side * .023, .96, -.065], .31, trousers);
    prop(agent, round, '#282a37', side * .208, .107, .038, .32, .19, .51);
    legs.push(leg);
  }
  const head = new THREE.Group();
  head.position.set(0, .98, -.035);
  pelvis.add(head);
  const fallback = prop(head, round, skin, 0, 0, 0, .52, .60, .48);
  const photo = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: .075, toneMapped: false }));
  photo.name = 'Bookingsagent photo';
  photo.position.set(0, .037, .075);
  photo.visible = false;
  head.add(photo);
  let requested = false;

  const drops = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.06), new THREE.MeshBasicMaterial({ color: '#f5d64e' }), 35);
  const drip = new THREE.Object3D();
  const splash = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.042), new THREE.MeshBasicMaterial({ color: '#dfbc48' }), 13);
  const wet = prop(deck, new THREE.CircleGeometry(1, 14), '#797042', bookingAgent.x, .032, vipDeck.north - 3.61, .51, .44, 1);
  wet.rotation.x = -Math.PI / 2;
  drops.frustumCulled = splash.frustumCulled = false;
  deck.add(drops, splash);
  function stream(time, shake) {
    const vy = 1.72, gravity = 4.24, y = height + 1.16, reach = 3.95;
    const duration = (vy + Math.sqrt(vy * vy + 4 * gravity * y)) / (2 * gravity);
    const baseZ = bookingAgent.z - .34;
    wet.position.z = baseZ - duration * reach;
    for (let i = 0; i < drops.count; i++) {
      const t = ((i / drops.count + time * .79) % 1) * duration;
      const flutter = .05 * Math.sin(time * 7 - t * 6) * t + shake * .08 * (1 - t / duration);
      drip.position.set(bookingAgent.x + flutter, y + vy * t - gravity * t * t, baseZ - t * reach);
      drip.scale.set(.73, 1.15 + t * .65, 1.05);
      drip.rotation.x = -.62 + t;
      drip.updateMatrix();
      drops.setMatrixAt(i, drip.matrix);
    }
    for (let i = 0; i < splash.count; i++) {
      const phase = (time * 2.0 + i * .117) % 1;
      const dir = i * 2.39;
      drip.position.set(wet.position.x + Math.sin(dir) * phase * .64,
        .035 + .53 * phase * (1 - phase), wet.position.z + Math.cos(dir) * phase * .53);
      drip.scale.setScalar(1 - phase * .67);
      drip.updateMatrix();
      splash.setMatrixAt(i, drip.matrix);
    }
    drops.instanceMatrix.needsUpdate = splash.instanceMatrix.needsUpdate = true;
  }

  return function update(player, overview, time, dt, reaction) {
    const visible = !overview && inVip(player.x, player.z);
    const changed = deck.visible !== visible;
    deck.visible = visible;
    entrance.visible = !overview && player.x < -42 && player.z > 31;
    forest.visible = !visible;
    if (!visible) return changed;
    if (!requested) {
      requested = true;
      new THREE.ImageLoader().load(new URL('./avatars/booking-agent-source.png', import.meta.url).href, image => {
        const width = 1250, height = 1430;
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 40, 594, width, height, 0, 0, width, height);
        const pixels = ctx.getImageData(0, 0, width, height);
        for (let i = 0; i < pixels.data.length; i += 4) {
          const white = Math.min(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]);
          if (white > 240) pixels.data[i + 3] = Math.round(255 * (255 - white) / 15);
        }
        ctx.putImageData(pixels, 0, 0);
        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        photo.material.map = map;
        photo.material.needsUpdate = true;
        photo.scale.set(.72 * width / height, .72, 1);
        photo.visible = true;
        fallback.visible = false;
      });
    }
    const strength = reaction.react / managerReactionTime;
    const twitch = reduceMotion ? 0 : strength * Math.sin((managerReactionTime - reaction.react) * 67);
    pelvis.rotation.set(twitch * .26, twitch * .19, twitch * .15);
    pelvis.position.y = 1.04 - Math.abs(twitch) * .09;
    legs[0].rotation.z = .18 * twitch;
    legs[1].rotation.z = -.16 * twitch;
    head.rotation.set(.17 * twitch, .23 * twitch, -.20 * twitch);
    photo.material.rotation = -.12 * twitch;
    walkGuests(dt);
    animateCrowd(time);
    stream(reduceMotion ? 0 : time, twitch);
    return changed;
  };
}
