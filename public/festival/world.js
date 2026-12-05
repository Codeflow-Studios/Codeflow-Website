import * as THREE from './vendor/three.module.min.js';
import { barSides, benches, clearOfTravelRoutes, drinkReady, festivalBar, festivalFences, hiddenAreaAt, lanterns, sideStands, stagePad, trees, venues, visibleInArea } from './layout.js';

import { createCameraRig } from './camera.js';
import { addTerrain, makeDeckMaterial } from './terrain.js';
import { addSkyline } from './skyline.js';
import { addNightSky } from './night-sky.js';
import { addSurroundings, developedGround } from './surroundings.js';
import { addGroundLight, festivalLights } from './ground-light.js';
import { addStageArt } from './stage-art.js';
import { addScenery } from './scenery.js';
import { addCharacters, addTownPedestrians } from './characters.js';
import { spruceCrown, festoonGlow } from './forest.js';
import { createPixelRenderer } from './pixel-renderer.js';
import { stageMural } from './stage-murals.js';
import { paintballHover } from './paintball.js';
import { addPaintballEffects } from './paintball-visuals.js';
import { createPerformer } from './performer-model.js';
import { createFestivalAtmosphere } from './console-lighting.js';
import { managerSeat, onBackstageGround } from './backstage-layout.js';
import { addBackstage } from './backstage.js';
import { onParkingGround, parkingGate, tourManagerAnchor } from './parking-layout.js';
import { addLawnDetails } from './lawns.js';
import { addParking } from './parking.js';
import { addVip } from './vip.js';
import { bookingAgent, onVipGround, vipDeck } from './vip-layout.js';
import { barberChair, barberDeck, barberGate } from './barber-layout.js';
import { groupieTent } from './camping-layout.js';
import { addBarberTent } from './barber.js';
import { addCamping } from './camping.js';
import { createWheelCabin } from './wheel-cabin.js';
import { addSecurityModels } from './security-model.js';
import { merchStand } from './merch-layout.js';
import { addMerchStand } from './merch-stand.js';

const up = new THREE.Vector3(0, 1, 0);
const tau = Math.PI * 2;
const halfPi = Math.PI / 2;
const { dark, purple, pink, yellow } = festivalLights;
const ink = '#202634';
const shell = '#303847';

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeTexture(width, height, paint) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createWorld(container, reduceMotion, paintball, service, security) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(dark, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.append(renderer.domElement);
  const pixelRenderer = createPixelRenderer(THREE, renderer, dark);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color(dark).lerp(new THREE.Color(purple), .29), .0084);
  addNightSky(THREE, scene);
  const lilac = new THREE.Color(purple).lerp(new THREE.Color('#fff'), .48);
  scene.add(new THREE.HemisphereLight(lilac, purple, .80));
  const fill = new THREE.DirectionalLight(purple, .50);
  fill.position.set(19,26,36);
  scene.add(fill);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const moon = new THREE.DirectionalLight(lilac, .68);
  moon.position.set(-6, 39, -55);
  moon.castShadow = true;
  Object.assign(moon.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: .5, far: 162 });
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.normalBias = .05;
  moon.shadow.bias = -.00025;
  scene.add(moon);
  for (const stage of venues) {
    const wash = new THREE.PointLight(pink, 180, 27, 2);
    wash.position.set(stage.x, 3.6, stage.z + 3.5);
    scene.add(wash);
  }

  const rig = createCameraRig(THREE, container, reduceMotion);
  const camera = rig.camera;
  let width = 1, height = 1;
  const point = new THREE.Vector3();
  const transform = new THREE.Object3D();
  const random = seededRandom(204);

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const post = new THREE.CylinderGeometry(.5, .5, 1, 8);
  const tube = new THREE.CylinderGeometry(.5, .5, 1, 12);
  const round = new THREE.IcosahedronGeometry(.5, 1);
  const rock = new THREE.IcosahedronGeometry(.5, 0);
  const cone = new THREE.ConeGeometry(.5, 1, 8);
  const canopy = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
  const shaftShape = new THREE.CylinderGeometry(.012, .5, 1, 32, 1, true);
  const plate = new THREE.PlaneGeometry(1, 1);
  const fence = new THREE.CylinderGeometry(.5, .5, 1, 5);
  const staticLit = new THREE.MeshStandardMaterial({ roughness: .62, metalness: .18 });
  const staticGlow = new THREE.MeshBasicMaterial();
  const evergreen = spruceCrown(THREE);
  const needles = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: THREE.DoubleSide });
  const batches = new Map();
  const movingLights = [];
  // One moving spot lights the nearest audience and player as its visible beam sweeps past.
  const followSpot = new THREE.SpotLight('#ffffff', 0, 32, .35, .72, 2);
  scene.add(followSpot, followSpot.target);
  const beamDirection = new THREE.Vector3();
  const lanternFill = Array.from({ length: 2 }, () => new THREE.PointLight(yellow, 51, 13, 2));
  scene.add(...lanternFill);
  const shadowTexture = makeTexture(64, 64, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, w * .1, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, '#ffffffd9');
    gradient.addColorStop(.52, '#ffffff65');
    gradient.addColorStop(1, '#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });

  function register(geometry, color, light = false) {
    const material = geometry === evergreen ? needles : light ? staticGlow : staticLit;
    if (!batches.has(geometry)) batches.set(geometry, new Map());
    const batch = batches.get(geometry);
    if (!batch.has(material)) batch.set(material, []);
    transform.updateMatrix();
    batch.get(material).push([transform.matrix.clone(), new THREE.Color(color)]);
  }

  function prop(geometry, color, x, y, z, sx, sy, sz, rotation = 0, pitch = 0, light = false) {
    transform.position.set(x, y, z);
    transform.rotation.set(pitch, rotation, 0);
    transform.scale.set(sx, sy, sz);
    register(geometry, color, light);
  }

  function box(color, x, y, z, w, h, d, light = false) {
    prop(cube, color, x, y, z, w, h, d, 0, 0, light);
  }

  function beam(color, x, y, z, endX, endY, endZ, diameter = .16, light = false) {
    const direction = new THREE.Vector3(endX - x, endY - y, endZ - z);
    transform.position.set((endX + x) / 2, (endY + y) / 2, (endZ + z) / 2);
    transform.scale.set(diameter, direction.length(), diameter);
    transform.quaternion.setFromUnitVectors(up, direction.normalize());
    register(fence, color, light);
  }

  function floorSpot(color, x, z, w, d, opacity, glow = false) {
    const mat = new THREE.MeshBasicMaterial({
      map: shadowTexture, color, opacity, transparent: true, depthWrite: false, polygonOffset: true,
      polygonOffsetFactor: -2, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(plate, mat);
    mesh.position.set(x, .048, z);
    mesh.rotation.x = -halfPi;
    mesh.scale.set(w, d, 1);
    scene.add(mesh);
    return mesh;
  }

  function spotlight(color, origin, aim, spread, phase) {
    const [x, y, z] = origin;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: shadowTexture, color, opacity: .66, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    glow.position.set(x, y, z);
    glow.scale.set(1.9, 1.9, 1);
    scene.add(glow);
    prop(tube, '#252c3c', x, y, z - .19, .6, .45, .58, 0, halfPi);
    prop(tube, color, x, y, z + .06, .37, .16, .37, 0, halfPi, true);

    const material = new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(color) } },
      vertexShader: `
        varying vec3 viewNormal;
        varying vec3 viewRay;
        varying float heightInCone;
        void main() {
          vec4 positionInView = modelViewMatrix * vec4(position, 1.0);
          viewNormal = normalize(normalMatrix * normal);
          viewRay = -positionInView.xyz;
          heightInCone = uv.y;
          gl_Position = projectionMatrix * positionInView;
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        varying vec3 viewNormal;
        varying vec3 viewRay;
        varying float heightInCone;
        void main() {
          float edge = abs(dot(normalize(viewNormal), normalize(viewRay)));
          float fade = smoothstep(0.03, 0.45, heightInCone);
          float alpha = 0.095 * fade * pow(edge, 1.2);
          gl_FragColor = vec4(tint, alpha);
          #include <colorspace_fragment>
        }
      `,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const shaft = new THREE.Mesh(shaftShape, material);
    const pool = floorSpot(color, aim[0], aim[1], spread * 1.72, spread * 1.45, .23, true);
    pool.position.y = .054;
    scene.add(shaft);
    movingLights.push({ origin: new THREE.Vector3(...origin), aim, spread, phase, shaft, pool });
  }

  function animateLights(time, player) {
    let nearest = Infinity;
    const nearbyLanterns = lanterns.map(([x, z]) => [x, z, (x - player.x)**2 + (z - player.z)**2]);
    nearbyLanterns.sort((a, b) => a[2] - b[2]);
    for (const [i, lamp] of lanternFill.entries()) {
      const [x, z] = nearbyLanterns[i];
      lamp.position.set(x, 5.32, z);
    }
    for (const { origin, aim, spread, phase, shaft, pool } of movingLights) {
      const endX = aim[0] + Math.sin(time * .67 + phase) * 2.8;
      const endZ = aim[1] + Math.cos(time * .48 + phase) * 1.65;
      beamDirection.set(origin.x - endX, origin.y, origin.z - endZ);
      shaft.position.set((origin.x + endX) / 2, origin.y / 2, (origin.z + endZ) / 2);
      shaft.scale.set(spread, beamDirection.length(), spread);
      shaft.quaternion.setFromUnitVectors(up, beamDirection.normalize());
      pool.position.x = endX;
      pool.position.z = endZ;
      const distance = Math.hypot(endX - player.x, endZ - player.z);
      if (distance < nearest) {
        nearest = distance;
        followSpot.color.copy(shaft.material.uniforms.tint.value);
        followSpot.position.copy(origin);
        followSpot.target.position.set(endX, .15, endZ);
      }
    }
    followSpot.intensity = 210 * (1 - THREE.MathUtils.smoothstep(nearest, 4, 10));
  }

  function panel(texture, x, y, z, w, h, { ground = false, color = '#fff' } = {}) {
    const material = new THREE.MeshBasicMaterial({ map: texture, color, transparent: ground, alphaTest: .02 });
    const mesh = new THREE.Mesh(plate, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 1);
    if (ground) mesh.rotation.x = -halfPi;
    scene.add(mesh);
    return mesh;
  }

  function sign(text, x, y, z, w, h, background, foreground = '#141a23', ground = false, yaw = 0, density = 1) {
    const width = text.length * 8 + 12, height = 12;
    const texture = makeTexture(width * density, height * density, ctx => {
      ctx.scale(density, density);
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = foreground;
        for (const side of [0, width - 5]) for (let row = 0; row < height; row++)
          ctx.fillRect(side + 3 - Math.floor(row / 4), row, 2, 1);
      }
      ctx.fillStyle = foreground;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '400 8px "Press Start 2P", monospace';
      ctx.fillText(text, width / 2, 10);
    });
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    panel(texture, x, y, z, w, h, { ground }).rotation.y = yaw;
  }

  function cover(venue, x, y, z, w, h) {
    box('#171e2c', x, y, z - .12, w + .6, h + .6, .48);
    box(venue.color, x, y - h / 2 - .27, z + .1, w + .7, .09, .12, true);
    panel(stageMural(THREE, venue.id), x, y, z + .16, w, h);
  }

  addTerrain(THREE, scene);
  const animateTown = addSurroundings(THREE, scene, seededRandom(726));
  addLawnDetails(THREE, scene);
  addSkyline(THREE, scene, seededRandom(916));
  const animateGroundLight = addGroundLight(THREE, scene);

  function strip(x, z, width, depth, color, light = true) {
    box(color, x, .056, z, width, .025, depth, light);
  }

  for (const x of [-4.95, 4.95]) {
    for (let z = -13; z < 38; z += 2.6) strip(x, z, .075, 1.1, '#b8baa5', false);
  }
  for (const side of [-1, 1]) {
    for (let x = 6; x < 27; x += 2.5) strip(x * side, 13.95, 1.15, .075, '#c7ada0', false);
  }
  function pine(x, z, size, variant) {
    prop(post, '#343b3b', x, size * .18, z, size * .14, size * .36, size * .14);
    prop(evergreen, variant < .5 ? '#798b78' : '#697e75', x, 0, z, size, size, size, variant * tau);
  }

  for (const [x, z, size] of trees) {
    floorSpot('#121d21', x, z, size * 1.4, size * 1.06, .68);
    pine(x, z, size, random());
    for (let i = 0; i < 6; i++) {
      const t = random() * tau;
      const radius = size * (.30 + random() * .24);
      const shrubX = x + Math.cos(t) * radius, shrubZ = z + Math.sin(t) * radius;
      const width = .8 + random() * .66;
      if (clearOfTravelRoutes(shrubX, shrubZ, Math.max(width, 1.2) / 2)) {
        prop(round, '#375c54', shrubX, .32, shrubZ, width, .66, 1.2);
      }
    }
  }

  for (let i = 0; i < 143; i++) {
    const x = -100 + random() * 200;
    const z = -73 + random() * 132;
    if (Math.abs(x) < 55 && z > -47 && z < 48) continue;
    if (Math.abs(x) < 9 && z > 40) continue;
    const size = 3.8 + random() * 9, variant = random();
    if (x > 3 && x < 42 && z < -43 && z > -72) continue;
    if (onParkingGround(x, z, size * .5) || onVipGround(x, z, size * .43)) continue;
    if (developedGround(x, z, size * .43) || !clearOfTravelRoutes(x, z, size * .43)) continue;
    pine(x, z, size, variant);
  }
  for (let i = 0; i < 42; i++) {
    const x = -65 + random() * 130;
    const z = -49 + random() * 105;
    if (Math.abs(x) <= 50 && z > -43 && z < 43) continue;
    const size = 1 + random() * 3, variant = random() * tau;
    if (onBackstageGround(x, z) || onParkingGround(x, z, size * .5) || onVipGround(x, z, size * .48)) continue;
    const footprint = Math.max(size, 1.4) * .52;
    if (developedGround(x, z, footprint) || !clearOfTravelRoutes(x, z, footprint)) continue;
    prop(rock, '#3c4e52', x, .35, z, size, 1.2, 1.4, variant);
  }

  function railing(startX, startZ, endX, endZ, color, segments) {
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = THREE.MathUtils.lerp(startX, endX, t);
      const z = THREE.MathUtils.lerp(startZ, endZ, t);
      prop(post, '#424b54', x, .89, z, .21, 1.78, .21);
      prop(post, color, x, 1.82, z, .27, .09, .27, 0, 0, true);
    }
    beam(color, startX, 1.45, startZ, endX, 1.45, endZ, .10);
    beam('#44565b', startX, .49, startZ, endX, .49, endZ, .09);
  }

  for (const [x, z, endX, endZ, spans] of festivalFences) {
    railing(x, z, endX, endZ, z === 43 && endZ === 43 ? '#7b827e' : '#65797b', spans);
  }
  prop(post, '#424b54', parkingGate.right, .89, 43, .21, 1.78, .21);
  prop(post, '#b9be91', parkingGate.right, 1.82, 43, .27, .09, .27, 0, 0, true);

  const bulbs = [];
  for (const [x, z] of lanterns) {
    bulbs.push(x, 5.38, z);
    prop(tube, '#414b53', x, .18, z, .65, .36, .65);
    prop(post, '#5d6570', x, 2.74, z, .17, 5.3, .17);
    prop(tube, yellow, x, 5.36, z, .36, .43, .36, 0, 0, true);
    prop(cone, ink, x, 5.62, z, .65, .23, .65);
    floorSpot(yellow, x, z, 12, 12, .30, true);
  }
  for (const z of [-12, 3, 23, 39]) {
    const sag = x => z === 39 ? 3.03 + (x / 8) ** 2 * 2.39 : 4.50 + (x / 8) ** 2 * .92;
    for (let x = -8; x < 8; x += 1) {
      beam('#645a57', x, sag(x), z, x + 1, sag(x + 1), z, .027);
      prop(round, yellow, x + .5, sag(x + .5) - .07, z, .102, .144, .102, 0, 0, true);
      bulbs.push(x + .5, sag(x + .5) - .07, z);
    }
  }

  const resizeGlow = festoonGlow(THREE, scene, bulbs, yellow);
  const pennant = new THREE.BufferGeometry();
  pennant.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .52, -.89, 0, 1, 0, 0], 3));
  pennant.computeVertexNormals();
  const flagColors = ['#ebb592', '#cdeda1', '#9cbada', '#c496cb'];
  const flagMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const pennants = new THREE.InstancedMesh(pennant, flagMaterial, 27);
  box('#6b6865', barberGate.right, 2.39, barberGate.z, .14, 4.74, .14);
  let flag = 0;
  for (const x of [-26, 26]) {
    // Merch keeps its rear bunting so the front strand cannot cross the new wordmark.
    const rows = x < 0 ? [25, 34] : [34];
    for (const z of rows) {
      box('#6b6865', x - 9, 2.39, z, .14, 4.74, .14);
      beam('#716d68', x - 9, 4.65, z, x, 4.23, z, .04);
      beam('#716d68', x, 4.23, z, x + 9, 4.65, z, .04);
      box('#6b6865', x + 9, 2.39, z, .14, 4.74, .14);
      for (let i = -4; i <= 4; i++) {
        transform.position.set(x + i * 1.87 - .42, 4.24 + Math.abs(i) * .091, z);
        transform.rotation.set(0, .15 * i, .028 * i);
        transform.scale.set(.88, .84, 1);
        transform.updateMatrix();
        pennants.setMatrixAt(flag, transform.matrix);
        pennants.setColorAt(flag, new THREE.Color(flagColors[flag % flagColors.length]));
        flag++;
      }
    }
  }
  scene.add(pennants);

  for (const [x, z] of benches) {
    floorSpot('#14212a', x, z, 4.5, 2.4, .55);
    box('#87675b', x, .75, z, 3.4, .20, 1.10);
    box('#79594e', x, 1.17, z - .45, 3.4, .64, .18);
    for (const d of [-1.2, 1.2]) box(ink, x + d, .34, z, .18, .63, .88);
  }

  function market({ x, z, width: w, depth: d, color, label }) {
    floorSpot('#15212c', x, z, w + 3, d + 2, .62);
    prop(canopy, color, x, 3.65, z, w + .5, 1.5, d + 1.25);
    box(ink, x, 2.92, z - d / 2, w, .26, .17);
    box(color, x, 2.87, z + d / 2 + .15, w, .22, .22);
    for (const lateral of [-1, 1]) {
      for (const longitudinal of [-1, 1]) box('#6d656a', x + lateral * (w / 2 - .18), 1.5, z + longitudinal * (d / 2 - .18), .19, 3, .19);
    }
    box('#42444f', x, .62, z + d / 2 - .44, w - .46, 1.24, .69);
    box('#aa8a71', x, 1.29, z + d / 2 - .44, w - .26, .12, .92);
    for (let i = -3; i <= 3; i++) {
      prop(post, i % 2 ? '#9b97a5' : '#67606b', x + i * .75, 1.53, z + 1.45, .27, .37, .27);
      box('#ffdeac', x + i * 1.05, 2.64, z + d / 2 + .05, .24, .14, .16, true);
    }
    sign(label, x, 3.29, z + d / 2 + .26, w * .61, .82, color);
  }
  sideStands.filter(stand => stand !== merchStand).forEach(market);
  const animateMerchStand = addMerchStand(THREE, scene, floorSpot, reduceMotion);

  function addBar() {
    const { x, z, width, depth } = festivalBar;
    const shell = '#2c393f', wood = '#826455', edge = '#282833', accent = '#9ce6cc', copper = '#e3b46c';
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width + 1.5, depth + 1.5), makeDeckMaterial(THREE, width, depth));
    floor.rotation.x = -halfPi;
    floor.position.set(x, .053, z);
    floor.receiveShadow = true;
    scene.add(floor);
    floorSpot('#19252d', x, z, width + 4, depth + 3, .58);
    for (const sideX of [-1, 1]) for (const sideZ of [-1, 1]) {
      const px = x + sideX * (width / 2 - .24), pz = z + sideZ * (depth / 2 - .24);
      box(edge, px, 1.55, pz, .22, 3.10, .22);
      box(wood, px, 1.81, pz, .26, 1.09, .26);
      box(copper, px, 2.65, pz, .24, .10, .24, true);
    }
    box(edge, x, .60, z, 4.7, 1.05, 1.04);
    box(wood, x, 1.15, z, 4.94, .14, 1.19);
    for (const side of [-1, 1]) for (const offset of [-1.45, -.48, .48, 1.45]) {
      box('#657481', x + offset, .62, z + side * .527, .85, .68, .048);
      box('#bbb1a1', x + offset, .83, z + side * .563, .29, .041, .031);
    }
    for (let n = 0; n < 14; n++) {
      const tint = ['#905f47', '#6fb09b', '#ab6687', '#e2ae5e'][n % 4];
      const bx = x - 1.96 + Math.floor(n / 2) * .43;
      const bz = z + (n % 2 ? .22 : -.24);
      const height = .29 + (n % 3) * .075;
      prop(tube, tint, bx, 1.22 + height / 2, bz, .19, height, .19);
      prop(tube, tint, bx, 1.26 + height, bz, .082, .12, .082);
      prop(tube, '#e5d9be', bx, 1.29 + height, bz, .088, .034, .088, 0, 0, true);
    }
    const staff = [], drinks = [];
    for (const [index, side] of barSides.entries()) {
      const { direction, heading, normalX: dx, normalZ: dz, offset } = side;
      const reach = (dx ? width : depth) / 2;
      const span = dx ? depth : width;
      const tx = dz, tz = dx;
      const at = (across, out) => [x + tx * across + dx * out, z + tz * across + dz * out];
      const rail = (tint, y, across, out, span, tall, thick, light = false) => {
        const [px, pz] = at(across, out);
        box(tint, px, y, pz, dx ? thick : span, tall, dx ? span : thick, light);
      };
      rail(shell, .56, 0, reach - .38, span - .23, 1.0, .65);
      rail('#302c40', .20, 0, reach - .033, span - .57, .19, .045);
      for (let across = -span / 2 + .35; across < span / 2 - .3; across += .47) {
        rail('#52605d', .63, across, reach - .029, .06, .64, .035);
      }
      rail(wood, 1.124, 0, reach - .32, span - .04, .19, .72);
      rail(accent, .991, 0, reach + .024, span - .43, .036, .018, true);
      rail(edge, 2.98, 0, reach - .20, span, .22, .39);
      rail('#415358', 2.81, 0, reach - .39, span -.20, .10, .85);
      for (const across of [-span * .32, span * .32]) rail(copper, 2.73, across, reach - .11, .3, .065, .19, true);
      const [sx, sz] = at(0, reach + .018);
      sign('BAR', sx, 3.13, sz, 1.53, .51, '#d5f6d8', '#26363e', false, heading);
      const [ax, az] = at(offset, reach - 1.025);
      staff.push({ x: ax, y: .054, z: az, heading, size: 2.28 + index * .044, outfit: [3, 6, 2, 5][index],
        phase: index * 1.36, barSide: direction, barService: service });
      for (const across of [offset - .46, offset + .39]) {
        const [px, pz] = at(across, reach - .29);
        prop(tube, '#d9d7c0', px, 1.33, pz, .19, .22, .19);
        prop(tube, '#d3aa68', px, 1.43, pz, .16, .035, .16);
      }
      const [cx, cz] = at(offset, reach - .16);
      const glass = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: '#ffe0a2' }));
      glass.position.set(cx, 1.36, cz);
      glass.scale.set(.235, .258, .235);
      glass.visible = false;
      scene.add(glass);
      drinks.push([direction, glass]);
    }
    const lantern = new THREE.PointLight('#ffcf94', 67, 10, 2);
    lantern.position.set(x, 3.4, z);
    scene.add(lantern);
    return { staff, update(time, upstairs) {
      lantern.intensity = upstairs ? 18 : 67;
      for (const [direction, drink] of drinks) {
        drink.visible = drinkReady(service, direction, time);
      }
    } };
  }
  const bar = addBar();

  for (const x of [-6, 6]) {
    tower(x, 41.42, 4.88, '#ccea95');
    floorSpot(pink, x, 39.3, 4.3, 4.9, .16, true);
  }
  box(ink, 0, 4.92, 41.42, 13, 1.24, .74);
  box('#212438', 1.75, 5.0, 41.42, 9.28, 1.03, .80);
  box('#303d37', -4.75, 5.0, 41.42, 3.37, 1.03, .80);
  for (const side of [-1, 1]) {
    const z = 41.42 + side * .411;
    const yaw = side < 0 ? Math.PI : 0;
    sign(side < 0 ? 'UITGANG' : 'INGANG', 1.75, 5.02, z, 6.15, .92, '#171624', '#f5ffd0', false, yaw, 4);
    sign('PARKING', -4.72, 5.02, z, 3.21, .90, '#202521', '#f5ffd0', false, yaw, 4);
  }
  sign('SKUMIC', 0, .063, 24.9, 8.9, 2, null, '#dbd4be', true);

  function deck(venue) {
    const { x, z, width: w, depth: d, color } = venue;
    floorSpot('#18212a', x, z, w + 10, d + 6, .95);
    floorSpot(pink, x, z + d / 2 + 6, w * 1.14, 17, .32, true);
    box(ink, x, .36, z, w, .72, d);
    box('#51566a', x, .76, z, w - .12, .13, d - .16);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - .15,d - .19),makeDeckMaterial(THREE,w,d));
    floor.rotation.x = -halfPi;
    floor.position.set(x,.826,z);
    floor.receiveShadow = true;
    scene.add(floor);
    box(color, x, .66, z + d / 2 + .018, w + .08, .13, .04, true);
    // Vented fascia and small flanking LEDs reinforce the depth of the front lip.
    box('#293043',x,.31,z+d/2+.012,w-.12,.37,.028);
    for (let xOffset = -w/2+.65; xOffset < w/2-.43; xOffset += .93) {
      box('#55576c',x+xOffset,.31,z+d/2+.035,.041,.29,.016);
    }
    for (const side of [-1,1]) {
      box(yellow,venue.doorX+side*2.5,.11,venue.doorZ,.21,.15,.23,true);
    }
    for (const contact of [-1, 1]) {
      box(pink, x + contact * w / 2, .64, z, .075, .10, d, true);
      box('#303747', x + contact * (w / 2 - .68), .25, z + d / 2 + .61, 1.12, .5, 1.17);
    }
    for (let i = 0; i < 3; i++) box('#56596c', x, .30 - .10 * i, z + d / 2 + .3 + .32 * i, 6, .52 - .14 * i, .59);
    for (const dx of [-stagePad.halfWidth, stagePad.halfWidth]) {
      strip(venue.doorX + dx, venue.doorZ, .13, stagePad.halfDepth * 2 - .08, yellow);
      strip(venue.doorX + dx * .81, venue.doorZ + stagePad.halfDepth, .91, .13, yellow);
    }
  }

  function tower(x, z, height, color) {
    for (const side of [-1, 1]) {
      box(shell, x + side * .57, height / 2, z, .21, height, .24);
      box('#434b56', x + side * .57, height / 2, z - .86, .21, height, .21);
      box(color, x + side * .57, height * .59, z + .13, .09, height * .69, .08, true);
    }
    for (let y = .7; y < height; y += 1.3) {
      beam('#65707a', x - .53, y, z, x + .53, y + 1, z, .076);
      beam('#65707a', x + .53, y, z, x - .53, y + 1, z, .076);
      beam('#58606d', x - .57, y, z - .83, x + .57, y, z - .83, .11);
    }
  }

  function speaker(x, z, height, color) {
    box(ink, x, height / 2 + .78, z, 1.58, height, 1.31);
    for (let y = 1.39; y < height + .41; y += 1.18) {
      prop(tube, '#555965', x, y, z + .668, .96, .06, .96, 0, halfPi);
      prop(tube, '#222733', x, y, z + .704, .74, .07, .74, 0, halfPi);
      prop(tube, color, x, y, z + .749, .25, .06, .25, 0, halfPi);
    }
  }

  function mainStage(venue) {
    const { x, z, color } = venue;
    deck(venue);
    box('#282d3d', x, 3.7, z - 4.8, 20.5, 6, 1.13);
    for (const side of [-1, 1]) {
      tower(x + 10.8 * side, z + 4.11, 8.45, pink);
      tower(x + 10.8 * side, z - 4.13, 8.45, yellow);
      speaker(x + 8.4 * side, z + 3.48, 4.95, color);
      box('#556f69', x + 8.1 * side, 4.75, z - 4.01, 3.4, 4.58, .14);
      for (let i = 0; i < 8; i++) box(pink, x + side * (8.1 + (i % 2 ? .42 : -.42)), 2.98 + i * .49, z - 3.92, 1.74, .12, .035, true);
      for (let i = 0; i < 5; i++) {
        const sign = side * (11.1 + .24 * i);
        beam('#526a66', sign, 7.5 + .16 * i, z - 4, sign, 7.5 + .16 * i, z + 4.4, .14);
      }
    }
    box('#32394b', x, 8.01, z - 4.20, 22.6, .42, 2.14);
    beam('#778486', x - 10.8, 8.15, z + 4.11, x + 10.8, 8.15, z + 4.11, .18);
    box(pink, x, 7.88, z + 5.25, 22.6, .13, .18, true);
    box(ink, x, 7.7, z + 5.28, 15.3, 1.55, .18);
    sign('CROWD SURFING', x, 7.77, z + 5.39, 14.7, 1.37, color);
    cover(venue, x, 3.96, z - 3.48, 11.7, 5.1);
    for (let i = -6; i <= 6; i++) box(i % 2 ? pink : yellow, x + i * 1.25, 1.05, z + 5.61, .52, .105, .16, true);
    spotlight(pink, [x - 9.4, 7.58, z + 5.56], [x + 2.8, z + 11.9], 4.8, 0);
    spotlight(yellow, [x + 9.4, 7.58, z + 5.56], [x - 2.8, z + 11.2], 4.9, 2.6);
  }

  function fightingTent(venue) {
    const { x, z, color } = venue;
    deck(venue);
    for (const side of [-1, 1]) {
      const wallX = x + side * 8.22;
      box('#6a4d55', wallX, 2.2, z, 2.7, 2.94, 11.8);
      box('#8c5c61', wallX, 3.83, z, 2.75, .30, 11.95);
      for (let i = 0; i < 9; i++) {
        box('#4a424f', wallX + side * 1.39, 2.17, z - 5.25 + i * 1.29, .15, 2.50, .18);
      }
      tower(x + side * 9.05, z + 4.9, 6.87, pink);
      speaker(x + side * 6.53, z + 4.10, 2.82, color);
    }
    box('#3e3646', x, 3.6, z - 5.58, 16.3, 5.68, .72);
    box('#4e4251', x, 6.61, z - 5.35, 19.6, .47, 1.36);
    for (const side of [-1, 1]) beam('#7a666e', x + side * 9.05, 6.82, z - 5.8, x + side * 9.05, 6.82, z + 5.5, .21);
    box('#563c49', x, 6.42, z + 5.47, 16.6, 1.36, .48);
    sign('STAGE FIGHTERS', x, 6.44, z + 5.74, 15.37, 1.22, color);
    cover(venue, x, 3.86, z - 4.98, 10.72, 4.32);
    const ringWidth = 9.2;
    const ringDepth = 4;
    box('#a77776', x, .92, z + 2.2, ringWidth, .27, ringDepth);
    for (const side of [-1, 1]) {
      box(yellow, x + ringWidth / 2 * side, .98, z + 2.2, .11, .15, ringDepth, true);
      for (const corner of [.2, 4.2]) box(ink, x + ringWidth / 2 * side, 1.43, z + corner, .26, 1.24, .26);
      for (let y = 1.22; y < 1.95; y += .32) beam(color, x + ringWidth / 2 * side, y, z + .2, x + ringWidth / 2 * side, y, z + 4.2, .062, true);
    }
    spotlight(pink, [x - 7.9, 6.2, z + 5.87], [x + .9, z + 11.6], 3.75, 1.1);
    spotlight(yellow, [x + 7.9, 6.2, z + 5.87], [x - 2.6, z + 9.4], 3.3, 3.7);
  }

  function raveClub(venue) {
    const { x, z, color } = venue;
    deck(venue);
    box('#373a59', x, 3.72, z - 4.95, 18.6, 5.9, 1.1);
    for (const side of [-1, 1]) {
      const w = x + side * 6.7;
      box('#474263', w, 2.44, z + .19, 2.48, 3.23, 10.4);
      speaker(x + side * 8.45, z + 3.65, 3.25, '#ab9fe8');
      for (let i = 0; i < 5; i++) {
        const postX = w + side * (i - 2) * .49;
        box(i % 2 ? pink : purple, postX, 4.52 - i * .24, z + 4.93, .20, 3.7 - i * .51, .19, true);
      }
      beam(pink, x, 7.36, z + 3.9, x + side * 9.25, 4.63, z + 3.9, .24, true);
      beam('#7674b7', x, 7.36, z - 4.7, x + side * 9.25, 4.63, z - 4.7, .22);
    }
    cover(venue, x, 4.17, z - 4.28, 11.7, 4.72);
    const tunnel = new THREE.TorusGeometry(3.27, .16, 8, 12, Math.PI);
    for (let i = 0; i < 4; i++) prop(tunnel, i % 2 ? pink : purple, x, 1.0, z + 4.1 - i, 1.23, 1, 1, 0, 0, true);
    box(ink, x, 6.77, z + 4.03, 13.28, 1.03, .48);
    sign('RAVE RUSH', x, 6.77, z + 4.29, 12.9, .93, color);
    for (let i = -4; i <= 4; i++) strip(x + i * .74, z + 4.75, .37, 1.52, i % 2 ? purple : yellow);
    spotlight(pink, [x - 7.1, 6.05, z + 4.63], [x + 3.6, z + 12.7], 4.05, 4.1);
    spotlight(yellow, [x + 7.1, 6.05, z + 4.63], [x - 3.7, z + 12], 4.3, 2.1);
  }

  function dixieDash(venue) {
    const { x, z, color } = venue;
    deck(venue);
    for (let index = -2; index <= 2; index++) {
      const column = x + index * 2.4;
      box(index % 2 ? '#52526e' : '#614364', column, 2.6, z - 1.4, 2.2, 3.7, 2.5);
      box('#212034', column, 4.5, z - 1.4, 2.25, .25, 2.55);
      box('#372d46', column, 2.45, z - .12, 1.82, 2.98, .12);
      box(yellow, column, 3.37, z - .045, .63, .16, .05);
      box(yellow, column + .5, 2.45, z - .045, .18, .24, .05, true);
    }
    box('#21162c', x, 5.25, z + .85, 12.25, 1.08, .3);
    sign('DIXIE DASH', x, 5.25, z + 1.02, 11.8, .92, color);
    cover(venue, x, 2.42, z + .75, 5.2, 2.92);
    for (const side of [-1, 1]) {
      box(pink, x + side * 5.9, 3.65, z + 1, .12, 2.45, .15, true);
      spotlight(side < 0 ? pink : yellow, [x + side * 5.35, 4.9, z + 1.2], [x + side * 2.2, z + 7], 2.7, side);
    }
  }

  const buildVenue = { crowd: mainStage, fighters: fightingTent, rave: raveClub, dixie: dixieDash };
  for (const venue of venues) buildVenue[venue.id](venue);

  for (const [geometry, materials] of batches) {
    for (const [material, instances] of materials) {
      const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
      instances.forEach(([matrix, color], index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color);
      });
      mesh.castShadow = mesh.receiveShadow = material !== staticGlow;
      scene.add(mesh);
    }
  }

  const animateStage = addStageArt(THREE, scene, venues, reduceMotion);
  const animateScenery = addScenery(THREE, scene, reduceMotion);
  const festivalWalkers = paintball.walkers.filter(walker => walker.area === null && !walker.town);
  const animateTownPedestrians = addTownPedestrians(THREE, scene, paintball.walkers.filter(walker => walker.town), reduceMotion);
  const campingWalkers = paintball.walkers.filter(walker => walker.area === 'camping');
  const animateCharacters = addCharacters(THREE, scene, reduceMotion, festivalWalkers, bar.staff);
  const animatePaintball = addPaintballEffects(THREE, scene, paintball, reduceMotion);
  const loading = new THREE.LoadingManager();
  const portraitsReady = new Promise(resolve => { loading.onLoad = resolve; });
  const updateBackstage = addBackstage(THREE, scene, evergreen, reduceMotion, loading, service);
  const updateParking = addParking(THREE, scene, evergreen, loading);
  const updateCamping = addCamping(THREE, scene, evergreen, reduceMotion, loading, campingWalkers);
  const updateVip = addVip(THREE, scene, evergreen, reduceMotion, loading, service);
  const updateBarber = addBarberTent(THREE, scene, reduceMotion, loading);
  const wheelCabin = createWheelCabin(THREE, reduceMotion, loading);
  const animateSecurity = addSecurityModels(THREE, scene, security.guards, loading);
  const pickup = new THREE.Group();
  pickup.scale.setScalar(1.24);
  scene.add(pickup);
  const pickupGlow = floorSpot(pink, paintball.pickup.x, paintball.pickup.z, 3.9, 3.9, .49, true);
  const playerModels = new THREE.Group();
  scene.add(playerModels);
  const animatePlayer = createPerformer(THREE, playerModels, pickup, loading);
  const animateAtmosphere = createFestivalAtmosphere(THREE, scene, venues, reduceMotion);
  const gateRing = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.68, 36),
    new THREE.MeshBasicMaterial({ color: yellow, transparent: true, depthWrite: false }));
  gateRing.rotation.x = -halfPi;
  scene.add(gateRing);

  let lastShadow = -Infinity;

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    rig.resize(width / height);
    resizeGlow(pixelRenderer.resize(width, height));
  }

  function setSecretAreas(player, overview, time, elapsed, view) {
    const backstageChanged = updateBackstage(player, overview, paintball.manager, time, elapsed);
    const parkingChanged = updateParking(player, overview, paintball.tourManager);
    const campingChanged = updateCamping(player, overview, paintball.groupie, time);
    const vipChanged = updateVip(player, overview, time, elapsed, paintball.bookingAgent, view);
    const barberChanged = updateBarber(player, overview, time, paintball.prAgent, view);
    return backstageChanged || parkingChanged || campingChanged || vipChanged || barberChanged;
  }

  async function prepare(player) {
    await portraitsReady;
    const textures = new Set();
    for (const source of [scene, wheelCabin.scene]) source.traverse(({ material }) => {
      for (const surface of [].concat(material || [])) if (surface.map) textures.add(surface.map);
    });
    for (const texture of textures) renderer.initTexture(texture);

    // Prepare each lighting configuration and upload nearby geometry offscreen while the game loads.
    const target = new THREE.WebGLRenderTarget(2, 2);
    const view = new THREE.PerspectiveCamera(94, 1.5, .1, 140);
    const spots = [
      { ...managerSeat, y: 0 },
      { ...tourManagerAnchor, y: 0 },
      { ...groupieTent, y: 0 },
      { ...bookingAgent, y: vipDeck.height },
      { ...barberChair, y: barberDeck.height, barberElevation: barberDeck.height },
      { ...player, y: 0 },
    ];
    async function warm(source, viewCamera) {
      await renderer.compileAsync(source, viewCamera);
      renderer.setRenderTarget(target);
      try { renderer.render(source, viewCamera); }
      finally { renderer.setRenderTarget(null); }
    }
    try {
      for (const spot of spots) {
        const { x, y, z } = spot;
        view.position.set(x + 6, y + 13, z + 13);
        view.lookAt(x, y + 1, z);
        view.updateMatrixWorld();
        setSecretAreas({ barberElevation: null, ...spot }, false, 0, 0, view);
        await warm(scene, view);
      }
      wheelCabin.resize(width / height);
      for (const artist of ['gauthier', 'matar']) {
        wheelCabin.reset(artist);
        wheelCabin.update(0);
        await warm(wheelCabin.scene, wheelCabin.camera);
      }
    } finally {
      setSecretAreas(player, rig.overview, 0, 0, camera);
      target.dispose();
    }
  }

  function frame(player, elapsed, time, marked, nearby) {
    rig.update(player, elapsed);
    scene.fog.density = rig.overview ? .0065 : .0084;
    const areasChanged = setSecretAreas(player, rig.overview, time, elapsed, camera);
    const privatePosition = hiddenAreaAt(player.x, player.z, player.barberElevation);
    const visibleArea = rig.overview ? null : privatePosition;
    playerModels.visible = !rig.overview || !privatePosition;
    animateCharacters(player, elapsed, time, rig.overview);
    animateTownPedestrians(player, time, rig.overview);
    animateSecurity(player, rig.overview, elapsed, reduceMotion);
    bar.update(time, visibleArea === 'barber');
    animatePlayer(player, elapsed, time, rig.overview, reduceMotion);
    animatePaintball(visibleArea);
    const marker = paintball.pickup;
    const canSeePickup = visibleInArea(marker.x, marker.z, visibleArea, marker.area);
    pickup.visible = pickupGlow.visible = Boolean(player.artist) && !player.hasPaintball && canSeePickup;
    if (pickup.visible) {
      const floor = marker.floor;
      pickup.position.set(marker.x, floor + (marker.dropped ? .26 : paintballHover(time, reduceMotion)), marker.z);
      pickup.rotation.set(marker.dropped ? 0 : -.13, marker.dropped || reduceMotion ? marker.heading : time * .93,
        marker.dropped ? Math.PI / 2 : .06);
      pickupGlow.position.set(marker.x, floor + .048, marker.z);
    }
    animateAtmosphere(time);
    animateScenery(time);
    animateTown(reduceMotion ? 0 : time);
    animateStage(time);
    animateMerchStand(time);
    const gate = nearby || marked;
    gateRing.visible = Boolean(gate);
    if (gate) {
      gateRing.position.set(gate.doorX, .079, gate.doorZ);
      gateRing.material.color.set(gate.color);
      gateRing.material.opacity = reduceMotion ? .88 : .75 + Math.sin(time * 3.6) * .2;
    }
    animateLights(reduceMotion ? 0 : time, player);
    animateGroundLight(reduceMotion ? 0 : time);
    if (areasChanged || time - lastShadow >= 1 / 18) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = time;
    }
    const previousHeight = pixelRenderer.height;
    pixelRenderer.draw(scene, camera, elapsed);
    if (previousHeight !== pixelRenderer.height) resizeGlow(pixelRenderer.height);
  }

  function project(x, y, z) {
    point.set(x, y, z).project(camera);
    return { inFront: point.z >= -1 && point.z <= 1, x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2 };
  }

  function openWheelCabin(artist) {
    wheelCabin.reset(artist);
    return wheelCabin;
  }

  function frameWheelCabin(elapsed) {
    wheelCabin.update(elapsed);
    pixelRenderer.draw(wheelCabin.scene, wheelCabin.camera, elapsed);
  }

  resize();
  return { resize, frame, project, rig, prepare, openWheelCabin, frameWheelCabin };
}
