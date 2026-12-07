import { createCrowd } from './crowd-models.js';
import { hiddenAreaAt } from './layout.js';
import { merchCounter, merchDisplay, merchStand } from './merch-layout.js';

const W = 36, H = 52;
const ink = '#202334';
const boots = ['#454651', '#bcbaab', '#f0e5c6'];
const skinTones = [
  ['#835555', '#bf8069', '#edaa84'],
  ['#70484b', '#a36955', '#ce8967'],
  ['#503943', '#7f5148', '#aa7060'],
  ['#a77066', '#d6987e', '#edc2a0'],
];
const outfits = [
  // Base, shade and lit fabric, trousers, headwear, hat colour and skin palette.
  ['#303346', '#232232', '#566072', '#323344', 'gauthier', '#513b3a', 0],
  ['#cf7570', '#864e61', '#edaa8e', '#413b51', 'beanie', '#bb9ad2', 2],
  ['#5f9da4', '#48737e', '#9ccac1', '#37435e', 'cap', '#d18e57', 0],
  ['#947aad', '#685a84', '#cab3d3', '#384f60', 'long', '#493d4c', 3],
  ['#d19a59', '#886953', '#f2bf70', '#495851', 'curls', '#422e43', 2],
  ['#63a480', '#4a796a', '#afcca1', '#484458', 'bucket', '#a7bfc2', 1],
  ['#69749a', '#4c526d', '#a6a1c2', '#65574d', 'beanie', '#ce806d', 3],
  ['#bd705b', '#874e54', '#e5a57d', '#3c4a58', 'long', '#40303c', 1],
  ['#a3a56a', '#6d7b5c', '#d5d29b', '#3d4155', 'cap', '#656081', 0],
  ['#66c6bb', '#438b90', '#a5edde', '#34374c', 'mic', '#555076', 2],
  ['#dc8277', '#96596a', '#edbaa2', '#353d58', 'guitar', '#573e45', 3],
  ['#692843', '#2d1932', '#efa865', '#252333', 'mic', '#412939', 2],
  ['#242730', '#1b1b29', '#cc7997', '#343345', 'guitar', '#4b3546', 3],
  ['#a8b7d2', '#3b3a56', '#f5e5f5', '#525475', 'mic', '#8d5d90', 1],
  ['#266e69', '#242e42', '#e69aa6', '#303549', 'guitar', '#473649', 1],
  ['#4e3267', '#2d203d', '#efc07d', '#29263e', 'mic', '#252740', 0],
  ['#6b466d', '#2a2036', '#a8f3dc', '#2d2c49', 'curls', '#433054', 3],
  ['#2d303c', '#232330', '#525563', '#323440', 'matar', '#252733', 3],
];
const artistRows = { gauthier: 0, matar: outfits.length - 1 };
export const backstageOutfits = [11, 12, 13, 14, 15, 16];

const palette = new Map();
const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
function rgba(hex) {
  if (!palette.has(hex)) {
    const value = Number.parseInt(hex.slice(1), 16);
    const r = value >>> 16, g = value >>> 8 & 255, b = value & 255;
    palette.set(hex, (littleEndian ? 0xff000000 | b << 16 | g << 8 | r : value << 8 | 255) >>> 0);
  }
  return palette.get(hex);
}

// An integer scanline painter keeps the silhouette, seams and highlights on the same pixel grid.
function drawCharacter(outfit, direction, frame, index, running = false) {
  const pixels = new Uint32Array(W * H);
  const [coat, shade, light, denim, hat, hatColor, skinIndex] = outfit;
  const [skinShade, skin, skinLight] = skinTones[skinIndex];
  const artist = hat === 'gauthier' || hat === 'matar';
  const side = direction === 1 || direction === 3;
  const back = direction === 2;
  const moving = frame !== 4;
  const stage = hat === 'mic' || hat === 'guitar';
  const stride = moving ? [1, 0, -1, 0][frame] : 0;
  const passing = frame === 1 ? 1 : frame === 3 ? -1 : 0;
  const bounce = moving && frame % 2 === 1 ? (running ? -2 : -1) : 0;
  const cheers = !artist && !stage && index % 3 === 1;
  let oy = 0;
  function dot(x, y, color) {
    x = Math.round(x); y = Math.round(y) + oy;
    if (x >= 0 && x < W && y >= 0 && y < H) pixels[y * W + x] = rgba(color);
  }
  function rect(x, y, w, h, color) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) dot(x + xx, y + yy, color);
  }
  function line(x0, y0, x1, y1, color, thick = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      rect(Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), thick, thick, color);
    }
  }
  function poly(points, color) {
    const ys = points.map(p => p[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const cuts = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) cuts.push(ax + (y - ay) * (bx - ax) / (by - ay));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i < cuts.length; i += 2) {
        for (let x = Math.ceil(cuts[i]); x <= Math.floor(cuts[i + 1]); x++) dot(x, y, color);
      }
    }
  }
  function shoe(x, y, far) {
    const toe = side ? 5 : 3;
    poly([[x - 3,y - 2],[x + 2,y - 2],[x + 3,y],[x + toe,y],[x + toe,y + 3],[x - 3,y + 3]], artist ? '#323443' : far ? '#686977' : boots[1]);
    rect(x - 3, y + 2, toe + 4, 1, artist ? '#62626d' : far ? '#85848a' : boots[2]);
    rect(x - 2, y - 1, 3, 2, artist ? '#454750' : far ? '#4c515f' : '#738a86');
    if (!far) dot(x + 1, y, artist ? '#8c8290' : '#f7eecd');
  }
  function leg(sign, far) {
    const hip = side ? 17 + sign : 18 + sign * 4;
    const lifted = passing === sign;
    const knee = hip + (side ? sign * stride * 3 + (lifted ? 2 : 0) : sign + (running ? sign * stride * 3 : 0));
    const foot = knee + (side ? sign * stride * 3 - (lifted ? 4 : 0) : 0);
    const lift = lifted ? 3 : side ? (sign * stride < 0 ? 2 : 0) : Math.max(0, sign * stride) * 3;
    const footY = 47 - lift * (running ? 2 : 1);
    poly([[hip - 3,29],[hip + 3,29],[knee + 3,36],[foot + 2,footY - 1],[foot - 2,footY - 1],[knee - 3,39]], far ? '#343949' : denim);
    line(hip - 1, 32, knee - 2, 38, far ? '#434857' : '#63717c');
    line(knee - 2, 40, foot - 2, footY - 3, '#535b68');
    rect(knee - 2, 37, 4, 1, '#3c4656');
    if (hat === 'gauthier') { rect(knee - 3, 34, 4, 3, '#39394a'); rect(knee - 3, 34, 4, 1, '#646477'); }
    shoe(foot, footY, far);
  }
  leg(-1, side || stride > 0);
  leg(1, !side && stride < 0);
  oy = bounce;
  function arm(s, far) {
    const shoulderX = side ? 17 : 18 + s * 7;
    const cheer = cheers && (s > 0 || index === 4);
    const mic = hat === 'mic' && s > 0;
    const guitar = hat === 'guitar';
    const elbowX = shoulderX + (side ? -s * stride * 3 : s * (cheer ? 4 : 2));
    const handX = elbowX + (side ? -s * stride * 2 + (mic ? 5 : 1) : s * (cheer ? 2 : -1));
    const elbowY = cheer ? 17 : 24 + (side ? 0 : stride * s);
    const handY = cheer ? 11 + stride : mic ? 17 : guitar ? 27 : 29 + (side ? 0 : stride * s);
    line(shoulderX - 2, 17, elbowX - 2, elbowY, far ? shade : coat, 5);
    line(elbowX - 2, elbowY, handX - 1, handY, far ? shade : coat, 4);
    if (!far) line(shoulderX - 2, 17, elbowX - 2, elbowY - 1, light);
    rect(handX - 1, handY, 4, 2, shade);
    rect(handX, handY + (cheer ? -2 : 2), 3, 3, skin);
    dot(handX, handY + (cheer ? -2 : 2), skinLight);
    if (hat === 'matar') {
      line(elbowX - 2, elbowY - 2, handX - 1, handY + 1, skin, 4);
      line(elbowX - 2, elbowY - 1, elbowX, elbowY + 1, '#574b55');
      line(elbowX + 1, elbowY + 1, handX - 1, handY, '#654e55');
      line(handX + 1, handY - 2, handX + 2, handY, '#4a424e');
      dot(elbowX + 1, elbowY - 2, skinLight);
    }
    if (hat === 'gauthier') line(shoulderX - 2, 17, elbowX - 2, elbowY - 2, s < 0 ? '#9d555b' : '#508694');
    if (mic) { line(handX + 1, handY + 3, handX - 1, handY - 1, ink, 2); rect(handX - 2, handY - 2, 3, 2, '#c1cac4'); }
  }
  if (side) arm(-1, true);
  const l = side ? 12 : 11, r = side ? 23 : 25;
  poly([[l + 1,17],[16,15],[22,15],[r,17],[r + 1,23],[r,30],[22,31],[l,31],[l - 1,25]], shade);
  poly([[l + 3,16],[21,15],[r - 1,17],[r,23],[r - 2,28],[l + 2,29],[l,23]], coat);
  line(l + 2, 18, l, 22, light, 2);
  line(l + 2, 16, 17, 15, light, 1);
  rect(l + 1, 29, r - l - 1, 2, shade);
  rect(l + 2, 30, r - l - 3, 1, '#384d55');
  rect(16, 14, side ? 5 : 6, 3, skinShade);
  if (back) {
    poly([[12,17],[17,16],[22,16],[25,18],[22,20],[15,20]], shade);
    line(13, 17, 16, 19, coat);
    line(14, 25, 17, 27, shade);
    if (hat === 'gauthier') {
      line(13, 17, 18, 20, '#636473'); line(18, 20, 23, 17, '#454e5c');
      line(15, 25, 22, 23, '#48505e'); line(16, 27, 19, 26, '#383e4c');
    }
  } else {
    const zip = side ? 22 : 18;
    line(zip, 18, zip, 28, shade);
    if (!artist) line(zip + 1, 18, zip + 1, 26, light);
    if (hat === 'gauthier') {
      line(l + 2, 17, zip, 20, '#4c4e5e');
      line(zip, 20, r, 17, '#636673');
      line(l + 2, 24, r - 2, 26, '#444b5b');
    } else if (!artist) {
      rect(l + 2, 21, 3, 1, light);
      dot(l + 3, 22, shade);
    }
  }
  if (hat === 'guitar') {
    poly([[14,23],[18,23],[19,25],[21,27],[20,30],[15,31],[12,29],[12,26]], '#dc9158');
    rect(16, 25, 3, 2, '#6c4443');
    line(19, 25, 27, 20, '#79534a', 2); line(20, 25, 27, 20, '#ecc48c');
    rect(26, 19, 4, 2, '#c88763');
  }
  if (!side) arm(-1, false);
  arm(1, false);

  // Hair, cheeks, caps and headphones are separate colour clusters, readable from every heading.
  poly([[13,5],[16,3],[21,3],[24,6],[24,12],[21,15],[17,16],[13,13]], skinShade);
  if (!back) {
    poly([[15,6],[21,5],[23,7],[23,12],[20,14],[16,13],[15,11]], skin);
    line(16, 8, 17, 7, skinLight);
    if (side) { rect(23, 9, 2, 2, skin); rect(21, 8, 2, 1, ink); dot(22, 12, skinShade); }
    else { rect(15, 8, 2, 1, ink); rect(21, 8, 2, 1, ink); dot(19, 10, skinLight); rect(18, 12, 3, 1, skinShade); }
  }
  if (back) {
    poly([[13,5],[16,3],[22,4],[24,6],[24,12],[21,14],[17,14],[13,12]], '#433746');
    rect(15, 13, 5, 1, '#57404a');
  }
  if (hat === 'gauthier') {
    // Fringe, close fade, beard and contrasting stage rims from Gauthier's portrait.
    poly([[12,7],[12,4],[14,4],[14,2],[17,2],[18,1],[22,2],[24,3],[25,6],[24,9],[22,7],[20,6],[19,8],[18,6],[16,8],[15,6],[13,9]], '#48353b');
    line(14, 4, 18, 2, '#8d6251'); line(19, 3, 21, 4, '#a47b5e');
    line(20, 5, 22, 4, '#715044'); dot(13, 5, '#a45453');
    if (back) {
      rect(14, 7, 10, 3, '#654b48'); rect(15, 10, 8, 2, '#876657');
      rect(17, 12, 5, 2, skinShade); dot(23, 8, '#a07a65');
    } else {
      line(side ? 15 : 14, 11, side ? 17 : 16, 14, '#674843', 2);
      rect(17, 14, 5, 1, '#664541'); rect(18, 12, 3, 1, '#77514c');
      if (!side) { dot(16, 9, '#9aced0'); dot(21, 9, '#9aced0'); }
      else dot(22, 9, '#9aced0');
    }
  } else if (hat === 'matar') {
    // Flat reverse peak, snapback strap and neck ink match Matar's stage outfit.
    poly([[12,7],[13,4],[16,2],[21,2],[24,4],[25,7],[24,9],[13,9]], '#282a35');
    line(14, 4, 18, 3, '#4e5059'); line(20, 3, 22, 4, '#3b3d48');
    if (side) { rect(8, 7, 8, 2, '#262836'); rect(9, 7, 4, 1, '#50515d'); }
    else if (back) { rect(11, 7, 15, 3, '#262836'); rect(13, 8, 11, 1, '#565963'); }
    else { rect(14, 7, 9, 2, '#55545c'); rect(17, 7, 3, 1, '#a88b78'); dot(21, 8, '#a28e80'); }
    if (!back) {
      rect(side ? 21 : 15, 9, 2, 1, '#493c40');
      if (!side) rect(21, 9, 2, 1, '#493c40');
      dot(side ? 24 : 19, 11, skinLight);
      rect(side ? 22 : 18, 12, 3, 1, '#916151');
    }
    rect(16, 14, 6, 3, skin); line(16, 14, 18, 16, '#51424d');
    line(20, 14, 19, 16, '#674e55'); dot(21, 16, '#53444b');
  } else if (hat === 'long' || hat === 'curls' || hat === 'guitar') {
    poly([[12,7],[14,4],[17,3],[21,3],[24,5],[25,8],[22,7],[19,6],[16,8],[14,11],[12,11]], hatColor);
    if (back || hat === 'long') {
      const x = side ? 12 : 13;
      poly([[x,6],[x + 5,6],[x + 3,12],[x + 4,17],[x,18],[x - 1,14]], hatColor);
      if (back) rect(x + 4, 9, 5, 6, hatColor);
    }
    rect(14, 5, 3, 1, '#75585e'); dot(19, 4, '#776261');
  } else {
    poly([[12,6],[13,4],[15,2],[20,2],[23,4],[24,7],[22,8],[13,8]], hatColor);
    rect(15, 3, 4, 1, light);
    rect(12, 7, 12, 2, shade);
    if (hat === 'beanie') rect(17, 1, 3, 2, hatColor);
    else if (hat === 'bucket') { rect(11, 7, 15, 2, hatColor); rect(11, 8, 5, 1, light); }
    else if (!back) { rect(side ? 19 : 15, 7, side ? 8 : 10, 1, hatColor); rect(side ? 20 : 16, 8, side ? 7 : 8, 1, '#4e414a'); }
    if (hat === 'headset' || hat === 'mic') {
      if (back) { line(12, 7, 16, 4, '#384955'); line(16, 4, 21, 4, '#64878a'); }
      const x = side ? 14 : 12;
      rect(x, 8, 3, 5, '#253643'); rect(x, 9, 2, 3, '#e4a858'); dot(x, 9, '#ffdb83');
      if (!side) { rect(23, 8, 2, 4, '#344e54'); dot(24, 9, '#efc563'); }
    }
  }

  // A single dark outline separates adjacent fans, even when the stage lights are bright.
  const outlined = pixels.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (!pixels[i] && (pixels[i - 1] || pixels[i + 1] || pixels[i - W] || pixels[i + W])) outlined[i] = rgba(ink);
  }
  return outlined;
}

export function createFlatArtistSprites() {
  const result = {};
  for (const [artist, index] of Object.entries(artistRows)) {
    const render = (frame, running) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
      const ctx = canvas.getContext('2d');
      const pose = ctx.createImageData(W, H);
      new Uint32Array(pose.data.buffer).set(drawCharacter(outfits[index], 0, frame, index, running));
      ctx.putImageData(pose, 0, 0);
      return canvas;
    };
    result[artist] = { idle: render(4, false), sprint: [0, 1, 2, 3].map(frame => render(frame, true)) };
  }
  return result;
}

function createAudience() {
  const actors = [];
  let seed = 12176;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  function fans(x, z, rows, cols, offset) {
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      actors.push({
        x: x + (col - (cols - 1) / 2) * 1.35 + (random() - .5) * .56,
        z: z + row * 1.44 + (random() - .5) * .63, y: .066,
        size: 2.18 + random() * .345, heading: Math.PI + (random() - .5) * 1.02,
        outfit: 1 + ((actors.length * 5 + offset) % 8), phase: random() * 4,
      });
    }
  }
  fans(-8.7, -21.7, 3, 5, 2); fans(8.2, -22.1, 3, 5, 0);
  fans(-25.2, 8.2, 2, 3, 1); fans(-40.3, 8.6, 2, 3, 3);
  fans(25.3, 8.2, 2, 3, 5); fans(40.2, 9, 2, 3, 6);
  fans(-24.5, 24.4, 1, 3, 3);
  const staffStart = actors.length;
  const counterBack = merchCounter.z - merchCounter.depth / 2;
  const displayFront = merchDisplay.z + merchDisplay.depth / 2;
  fans(merchStand.x, merchStand.z - (counterBack + displayFront) / 2, 1, 3, 2);
  actors.slice(staffStart).forEach((actor, index) => {
    actor.x = merchStand.x + (index - 1) * 1.86;
    actor.y = .10;
    actor.heading = Math.PI;
  });
  for (const [x, z, outfit] of [[-4.6, -28.1, 9], [4.4, -29, 10], [33, -1.3, 9]]) {
    actors.push({ x, z, y: .855, heading: -.1, size: 2.65, outfit, phase: random() * 4 });
  }
  return actors;
}

export function createFlatWalkerSprites(walkers) {
  const sprites = new Map();
  const palettes = new Map();
  for (const { outfit } of walkers) {
    if (sprites.has(outfit)) continue;
    const strip = Object.assign(document.createElement('canvas'), { width: W * 5, height: H * 4 });
    const ctx = strip.getContext('2d');
    const image = ctx.createImageData(W, H);
    for (let direction = 0; direction < 4; direction++) {
      for (let pose = 0; pose < 5; pose++) {
        new Uint32Array(image.data.buffer).set(drawCharacter(outfits[outfit], direction, pose, 0));
        ctx.putImageData(image, pose * W, direction * H);
      }
    }
    sprites.set(outfit, strip);
    const [coat, , , denim, , hair, skin] = outfits[outfit];
    palettes.set(outfit, { coat, denim, hair, skin: skinTones[skin][1] });
  }
  return { sprites, palettes, width: W, height: H };
}

export function addAreaCharacters(THREE, group, actors, reduceMotion) {
  return createCrowd(THREE, group, actors, outfits, skinTones, reduceMotion);
}

export function addTownPedestrians(THREE, scene, actors, reduceMotion) {
  const districts = new Map();
  for (const actor of actors) {
    const [x, z] = actor.route[0];
    const side = x < -55 ? 'west' : x > 55 ? 'east' : z < -40 ? 'north' : 'south';
    if (!districts.has(side)) districts.set(side, []);
    districts.get(side).push(actor);
  }
  const crowds = [...districts].map(([side, people]) => {
    const group = new THREE.Group();
    group.name = 'Town pedestrians (' + side + ')';
    scene.add(group);
    const animate = addAreaCharacters(THREE, group, people, reduceMotion);
    const points = people.flatMap(person => person.route);
    const xs = points.map(([x]) => x), zs = points.map(([, z]) => z);
    return { group, animate, left: Math.min(...xs), right: Math.max(...xs), back: Math.min(...zs), front: Math.max(...zs) };
  });
  return (player, time, overview) => {
    for (const { group, animate, left, right, back, front } of crowds) {
      group.visible = overview || (
        player.x >= left - 48 && player.x <= right + 48 && player.z >= back - 48 && player.z <= front + 48
      );
      if (group.visible) animate(time);
    }
  };
}

export function walkGuests(guests, routes, dt, onArrival) {
  for (const [index, actor] of guests.entries()) {
    if (actor.wait > 0) {
      actor.wait -= dt;
      continue;
    }
    const route = routes[index], [x, z] = route[actor.stop];
    const dx = x - actor.x, dz = z - actor.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .1) {
      onArrival?.(actor, actor.stop);
      actor.stop = (actor.stop + 1) % route.length;
      continue;
    }
    actor.walking = true;
    const stride = Math.min(distance, dt * actor.pace);
    actor.x += dx * stride / distance;
    actor.z += dz * stride / distance;
    const turn = Math.atan2(dx, dz) - actor.heading;
    actor.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
  }
}

export function addCharacters(THREE, scene, reduceMotion, walkers, bartenders) {
  const audience = createAudience();
  const actors = [...audience, ...walkers, ...bartenders];
  const animateCrowd = createCrowd(THREE, scene, actors, outfits, skinTones, reduceMotion);
  const plane = new THREE.PlaneGeometry(1, 1);
  const shadowTex = new Uint8Array(20 * 14 * 4);
  for (let y = 0; y < 14; y++) for (let x = 0; x < 20; x++) {
    const radius = ((x - 9.5) / 9.5) ** 2 + ((y - 6.5) / 6.5) ** 2;
    if (radius < 1) shadowTex.set([20, 25, 38, radius < .38 ? 118 : radius < .72 ? 78 : 38], (y * 20 + x) * 4);
  }
  const shadowMap = new THREE.DataTexture(shadowTex, 20, 14);
  shadowMap.needsUpdate = true;
  const shadows = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({
    map: shadowMap, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1,
  }), actors.length);
  const stamp = new THREE.Object3D();
  function placeShadow(i) {
    const a = actors[i];
    const fall = reduceMotion ? Number(Boolean(a.downed)) : THREE.MathUtils.smootherstep(a.fall || 0, 0, 1);
    let x = a.x + .11, z = a.z - .05, angle = -.2, depth = a.size * .30;
    if (a.doll && fall > 0) {
      const { leftFoot, rightFoot, head } = a.doll.points;
      const footX = (leftFoot.x + rightFoot.x) / 2, footZ = (leftFoot.z + rightFoot.z) / 2;
      x = THREE.MathUtils.lerp(x, (footX + head.x) / 2, fall);
      z = THREE.MathUtils.lerp(z, (footZ + head.z) / 2, fall);
      angle = Math.atan2(footX - head.x, footZ - head.z);
      depth += Math.hypot(footX - head.x, footZ - head.z) * fall;
    }
    stamp.position.set(x, a.y + .011, z);
    stamp.rotation.set(-Math.PI / 2, 0, angle);
    stamp.scale.set(a.size * .54, depth, 1);
    stamp.updateMatrix();
    shadows.setMatrixAt(i, stamp.matrix);
  }
  actors.forEach((a, i) => placeShadow(i));
  shadows.frustumCulled = false;
  shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(shadows);
  const halo = new THREE.Mesh(new THREE.RingGeometry(.82, .89, 12), new THREE.MeshBasicMaterial({
    color: '#d6fa8d', transparent: true, opacity: .87, toneMapped: false, depthWrite: false,
  }));
  halo.rotation.x = -Math.PI / 2;
  scene.add(halo);

  return function tick(player, dt, time, overview) {
    halo.position.set(player.x, .086, player.z);
    halo.visible = overview && !hiddenAreaAt(player.x, player.z, player.barberElevation);
    animateCrowd(time);
    for (let i = audience.length; i < actors.length; i++) placeShadow(i);
    shadows.instanceMatrix.needsUpdate = true;
  };
}
