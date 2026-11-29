import { createPerformerModels } from './performer-model.js';
import { foregroundPortrait } from './portrait.js';

const contactAt = .19;
const counterContactAt = .58;
const actionDuration = 1.02;

export function createWheelCabin(THREE, reduceMotion, loading) {
  const scene = new THREE.Scene();
  scene.name = 'Cabin at the top of the wheel';
  scene.background = new THREE.Color('#080a16');
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 45);
  camera.position.set(0, 2.06, 8);
  camera.lookAt(0, 1.46, 0);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.SphereGeometry(1, 18, 12);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
  const up = new THREE.Vector3(0, 1, 0);
  const materials = new Map();
  const { smoothstep } = THREE.MathUtils;

  function mesh(parent, geometry, color, x, y, z, sx, sy, sz, luminous = false) {
    if (!materials.has(color)) {
      materials.set(color, luminous ? new THREE.MeshBasicMaterial({ color }) :
        new THREE.MeshStandardMaterial({ color, roughness: .72, metalness: .12 }));
    }
    const part = new THREE.Mesh(geometry, materials.get(color));
    part.position.set(x, y, z);
    part.scale.set(sx, sy, sz);
    parent.add(part);
    return part;
  }

  const box = (parent, color, ...shape) => mesh(parent, unitBox, color, ...shape);
  const oval = (parent, color, ...shape) => mesh(parent, sphere, color, ...shape);
  function joint(parent, x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }
  function link(parent, color, from, to, radius) {
    const axis = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const mid = from.map((value, i) => (value + to[i]) / 2);
    const part = mesh(parent, cylinder, color, ...mid, radius, axis.length(), radius);
    part.quaternion.setFromUnitVectors(up, axis.normalize());
    return part;
  }
  function light(color, intensity, x, y, z) {
    const source = new THREE.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }

  scene.add(new THREE.HemisphereLight('#dacfff', '#71607e', 1.12));
  light('#ffd2ab', 2.2, -3, 4, 4);
  light('#92dcff', 2, 3, 4, -2);
  light('#d78dc0', .65, 3, .3, 5);

  // The wheel stays behind the cabin while the hanger pivots around its crossbar.
  const axleHeight = 2.55;
  const metal = '#34354c', trim = '#93817b', wood = '#a5533d', darkWood = '#572e30';
  for (const side of [-1, 1]) {
    const samples = Array.from({ length: 15 }, (_, i) => {
      const f = i / 14;
      return new THREE.Vector3(side * (1.65 + .29 * Math.sqrt(f) + .26 * f), 2.67 - 4.2 * f, -.34 - f * .77);
    });
    for (const depth of [0, -.46]) {
      const path = new THREE.CatmullRomCurve3(samples.map(p => new THREE.Vector3(p.x, p.y, p.z + depth)));
      mesh(scene, new THREE.TubeGeometry(path, 40, .061, 8), '#57425f', 0, 0, 0, 1, 1, 1);
    }
    samples.forEach(({ x, y, z }, i) => {
      oval(scene, i % 4 ? '#b9eeef' : '#ffd498', x + side * .016, y, z + .056, .049, .051, .045, true);
      if (i % 3 === 0) link(scene, metal, [x, y, z], [x, y, z - .46], .028);
    });
  }
  link(scene, metal, [-2.01, axleHeight, -.57], [2.01, axleHeight, -.57], .076);
  link(scene, trim, [-1.61, axleHeight, -.57], [1.61, axleHeight, -.57], .041);

  const pivot = joint(scene, 0, axleHeight, -.57);
  const cabin = joint(pivot, 0, -axleHeight, .57);
  box(cabin, metal, 0, -.08, 0, 3.52, .24, 1.71);
  box(cabin, darkWood, 0, .04, 0, 3.4, .08, 1.65);
  for (const side of [-1, 1]) {
    const x = side * 1.70;
    link(cabin, metal, [side * 1.52, axleHeight, -.57], [x, 1.95, -.13], .058);
    link(cabin, metal, [x, 1.95, -.13], [x, .01, .72], .051);
    link(cabin, metal, [x, 1.95, -.13], [x, .01, -.74], .051);
    box(cabin, darkWood, x, .37, 0, .079, .73, 1.52);
    box(cabin, trim, x, .74, 0, .095, .083, 1.56);
    box(cabin, wood, side * 1.04, .42, 0, .80, .20, 1.30);
    box(cabin, '#413043', side * 1.04, .54, 0, .80, .10, 1.29);
    box(cabin, '#413043', side * 1.46, .83, 0, .105, .59, 1.29);
  }
  box(cabin, wood, 0, .38, -.79, 3.33, .72, .074);
  box(cabin, trim, 0, .74, -.79, 3.44, .075, .11);
  box(cabin, darkWood, 0, .38, .79, 3.37, .76, .080);
  for (let i = 0; i < 7; i++) {
    box(cabin, i % 2 ? '#9a4c39' : wood, 0, .10 + i * .095, .837, 3.21, .091, .023);
  }
  box(cabin, '#cb8770', 0, .77, .823, 3.45, .091, .135);
  box(cabin, metal, 0, .08, .847, 3.42, .087, .047);
  for (const x of [-1.56, -1.06, 1.06, 1.56]) {
    box(cabin, metal, x, .39, .855, .055, .66, .031);
    for (const y of [.15, .65]) oval(cabin, trim, x, y, .878, .018, .018, .012);
  }
  box(cabin, metal, 0, .42, .867, .44, .25, .035);
  box(cabin, trim, 0, .42, .893, .39, .21, .016);
  box(cabin, '#372935', 0, .42, .905, .34, .16, .013);
  for (const x of [-.08, 0, .08]) {
    box(cabin, '#d1ac82', x, .42, .918, .049, .049, .012).rotation.z = Math.PI / 4;
  }

  const digital = joint(cabin, -.90, .0, 0);
  digital.name = 'Head of Digital';
  digital.rotation.y = Math.PI / 2;
  const jacket = '#3c4659', cuff = '#292e3c', skin = '#cc9377', hair = '#332733';
  const slacks = '#34384d';
  oval(digital, slacks, 0, .60, .07, .29, .15, .20);
  const lean = joint(digital, 0, .60, .07);
  const torsoRig = joint(lean, 0, -.60, -.07);
  const torso = oval(torsoRig, jacket, 0, 1.02, .16, .30, .405, .185);
  torso.rotation.x = .31;
  const collar = oval(torsoRig, cuff, 0, 1.32, .265, .17, .091, .151);
  collar.rotation.x = .31;
  link(torsoRig, '#566377', [0, .79, .33], [0, 1.28, .414], .019);
  const head = joint(torsoRig, 0, 1.39, .275);
  head.name = 'Head of Digital head';
  oval(head, skin, -.025, .026, .024, .117, .116, .106);
  const faceModel = joint(head, 0, 0, 0);
  oval(faceModel, skin, 0, .23, .055, .183, .222, .167);
  oval(faceModel, '#bc816c', 0, .129, .105, .145, .123, .134);
  oval(faceModel, hair, 0, .355, .018, .192, .146, .172);
  oval(faceModel, '#5e4442', -.027, .414, .05, .152, .075, .136).rotation.z = -.19;
  oval(faceModel, skin, 0, .216, .220, .049, .054, .061);
  oval(faceModel, '#814b45', 0, .135, .219, .065, .012, .013);
  for (const side of [-1, 1]) {
    oval(faceModel, skin, side * .173, .229, .037, .037, .058, .039);
    link(digital, slacks, [side * .15, .65, .07], [side * .16, .68, .55], .136);
    link(digital, slacks, [side * .16, .68, .54], [side * .17, .15, .58], .101);
    oval(digital, '#242737', side * .17, .13, .67, .107, .101, .195);
  }
  let positionDigitalPortrait;
  new THREE.TextureLoader(loading).load('/festival/avatars/head-of-digital.png', texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    // The photo looks outward to the left. Turn its eyeline toward the laptop.
    texture.repeat.x = -1;
    texture.offset.x = 1;
    const height = .52;
    const width = height * texture.image.width / texture.image.height;
    const portrait = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, alphaTest: .14, toneMapped: false }));
    portrait.name = 'Head of Digital photo';
    portrait.position.set(-.117, .247, .016);
    portrait.rotation.set(0, -Math.PI / 2 + .39, -.08);
    faceModel.visible = false;
    head.add(portrait);
    positionDigitalPortrait = foregroundPortrait(THREE, portrait, .30);
  });

  const laptopStart = new THREE.Vector3(-.30, .87, 0);
  const laptop = joint(cabin, ...laptopStart.toArray());
  laptop.name = 'Digital laptop';
  box(laptop, '#3d5063', 0, 0, 0, .51, .040, .56);
  box(laptop, '#182331', -.04, .024, 0, .31, .013, .42);
  for (let row = 0; row < 4; row++) {
    for (let key = 0; key < 10; key++) {
      box(laptop, '#91abb9', -.153 + row * .065, .032, -.181 + key * .04, .038, .007, .026);
    }
  }
  const lid = joint(laptop, .245, .02, 0);
  lid.rotation.z = -.27;
  box(lid, '#4e677c', 0, .171, 0, .040, .36, .55);
  box(lid, '#b2e9fb', -.023, .175, 0, .010, .299, .489, true);
  box(lid, '#2d4b65', -.030, .291, 0, .010, .035, .489, true);
  for (let i = 0; i < 5; i++) {
    const length = .16 + (i % 3) * .052;
    box(lid, i % 2 ? '#5289a3' : '#706d9f', -.034, .247 - i * .035,
      -.205 + length / 2, .009, .009, length, true);
  }
  box(lid, '#8fa8bd', .026, .183, 0, .01, .062, .066).rotation.x = Math.PI / 4;

  const hands = [-1, 1].map(side => {
    const shoulder = joint(torsoRig, side * .236, 1.22, .19);
    const shoulderToElbow = new THREE.Vector3(side * .235, .935, .30).sub(shoulder.position);
    const elbow = joint(shoulder, ...shoulderToElbow.toArray());
    const wrist = joint(torsoRig, side * .143, .94, .545);
    const elbowToWrist = wrist.position.clone().sub(shoulder.position).sub(elbow.position);
    link(shoulder, jacket, [0, 0, 0], shoulderToElbow.toArray(), .099);
    oval(elbow, jacket, 0, 0, 0, .102, .104, .101);
    link(elbow, jacket, [0, 0, 0], elbowToWrist.clone().multiplyScalar(.88).toArray(), .075);
    link(elbow, cuff, elbowToWrist.clone().multiplyScalar(.72).toArray(),
      elbowToWrist.clone().multiplyScalar(.93).toArray(), .075);
    oval(wrist, skin, 0, 0, .023, .063, .027, .071);
    oval(wrist, skin, -side * .058, -.009, .046, .019, .018, .041);
    const fingers = [-.039, -.013, .013, .039].map((x, i) => {
      const finger = joint(wrist, x, 0, .060);
      oval(finger, skin, 0, -.005, .032, .015, .016, .044 - Math.abs(i - 1.4) * .007);
      return finger;
    });
    return { side, shoulder, elbow, wrist, fingers, elbowToWrist };
  });
  hands[0].wrist.name = 'Head of Digital striking wrist';

  const artists = createPerformerModels(THREE, cabin, false, null, loading);
  for (const [name, model] of Object.entries(artists)) {
    model.root.name = `Seated ${name}`;
    model.root.position.set(.97, 0, .14);
    model.root.rotation.y = -Math.PI / 2;
    model.pelvis.position.y = .59;
    model.head.rotation.set(.10, -.06, 0);
    for (const { hip, knee, foot } of model.legs) {
      hip.rotation.x = -1.63;
      knee.rotation.x = 1.52;
      foot.rotation.x = .11;
    }
    model.arms[0].shoulder.rotation.x = .11;
    model.arms[0].elbow.rotation.x = -.97;
  }

  // Position the visible wrist in cabin space so it can rest on the rail and reach the cheek.
  const handTarget = new THREE.Vector3();
  const ray = new THREE.Vector3(), bend = new THREE.Vector3();
  const upper = new THREE.Vector3(), lower = new THREE.Vector3(), axis = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const palm = new THREE.Vector3(0, -.375, .06);
  function poseArm(shoulder, elbow, elbowToHand, bendX, bendY, bendZ) {
    ray.subVectors(handTarget, shoulder.position);
    const upperArm = elbow.position.length(), forearm = elbowToHand.length();
    const reach = THREE.MathUtils.clamp(ray.length(), .05, upperArm + forearm - .001);
    ray.normalize();
    bend.set(bendX, bendY, bendZ).addScaledVector(ray, -bend.dot(ray)).normalize();
    const along = (reach * reach + upperArm * upperArm - forearm * forearm) / (2 * reach);
    upper.copy(ray).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, upperArm * upperArm - along * along)));
    lower.copy(ray).multiplyScalar(reach).sub(upper);
    shoulder.quaternion.setFromUnitVectors(axis.copy(elbow.position).normalize(), upper.normalize());
    lower.applyQuaternion(inverse.copy(shoulder.quaternion).invert()).normalize();
    elbow.quaternion.setFromUnitVectors(axis.copy(elbowToHand).normalize(), lower);
  }
  function poseHand(model, x, y, z) {
    const { shoulder, elbow } = model.arms[1];
    model.chest.worldToLocal(cabin.localToWorld(handTarget.set(x, y, z)));
    poseArm(shoulder, elbow, palm, .78, -.65, -.30);
  }

  const cheek = new THREE.Vector3();
  const armEnd = new THREE.Vector3();
  let selected, time, started, pendingActions, strikesLaptop, struck, countered, hits, looseAt;
  let audio, impactNoise;
  function unlockSound() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (!audio) {
        audio = new Context();
        impactNoise = audio.createBuffer(1, Math.round(audio.sampleRate * .095), audio.sampleRate);
        const samples = impactNoise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (audio.state !== 'running') audio.resume().catch(() => {});
    } catch { /* The scene can play silently if audio is unavailable. */ }
  }

  function thump() {
    if (audio?.state !== 'running' || !impactNoise) return;
    const t = audio.currentTime;
    const noise = audio.createBufferSource();
    noise.buffer = impactNoise;
    const lowpass = audio.createBiquadFilter();
    lowpass.frequency.setValueAtTime(1100, t);
    lowpass.frequency.exponentialRampToValueAtTime(175, t + .08);
    const crack = audio.createGain();
    crack.gain.setValueAtTime(.46, t);
    crack.gain.exponentialRampToValueAtTime(.001, t + .087);
    noise.connect(lowpass).connect(crack).connect(audio.destination);
    noise.start(t);
    const drum = audio.createOscillator();
    const decay = audio.createGain();
    drum.frequency.setValueAtTime(162, t);
    drum.frequency.exponentialRampToValueAtTime(48, t + .105);
    decay.gain.setValueAtTime(.26, t);
    decay.gain.exponentialRampToValueAtTime(.001, t + .118);
    drum.connect(decay).connect(audio.destination);
    drum.start(t);
    drum.stop(t + .12);
  }

  function reset(artist) {
    selected = artists[artist];
    for (const model of Object.values(artists)) model.root.visible = model === selected;
    time = 0;
    started = -Infinity;
    pendingActions = 0;
    strikesLaptop = false;
    struck = false;
    countered = false;
    hits = 0;
    looseAt = Infinity;
    laptop.visible = true;
    laptop.position.copy(laptopStart);
    laptop.rotation.set(0, 0, 0);
  }

  function slap() {
    unlockSound();
    pendingActions = Math.min(pendingActions + 1, 4);
  }

  function update(dt) {
    // Show each contact pose even when a slow frame would skip across it.
    const nextFrame = time + Math.min(dt, .065);
    const nextImpact = started + (struck ? counterContactAt : contactAt);
    time = Number.isFinite(started) && !countered ? Math.min(nextFrame, nextImpact) : nextFrame;
    if (pendingActions > 0 && time - started >= actionDuration) {
      pendingActions--;
      started = time;
      struck = false;
      countered = false;
      strikesLaptop = hits === 3;
    }
    const age = time - started;
    if (!struck && time >= started + contactAt && age <= actionDuration) {
      struck = true;
      hits++;
      thump();
      if (strikesLaptop) looseAt = time;
    }
    if (struck && !countered && time >= started + counterContactAt) {
      countered = true;
      thump();
    }
    const winding = smoothstep(age, 0, .094) * (1 - smoothstep(age, .094, .163));
    const striking = smoothstep(age, .094, contactAt) * (1 - smoothstep(age, .23, .44));
    const reaction = struck ? (1 - smoothstep(age, contactAt, .34)) : 0;
    const raise = smoothstep(age, .29, .44) * (1 - smoothstep(age, .44, counterContactAt));
    const swing = smoothstep(age, .43, counterContactAt) * (1 - smoothstep(age, .62, .97));
    const recoil = countered ? smoothstep(age, counterContactAt, .64) * (1 - smoothstep(age, .64, .87)) : 0;
    pivot.rotation.set(0, 0, reduceMotion ? 0 : .041 * Math.sin(time * 1.65));
    selected.root.position.x = .97 + winding * .06 - striking * .42 - swing * .19 + recoil * .08;
    selected.chest.rotation.set(.09 - winding * .15 + striking * .53 + swing * .35 - recoil * .13,
      -.05 + winding * .36 - striking * .12, -.17 + .17 * striking - recoil * .10);
    poseHand(selected,
      .83 + winding * .23 - striking * (strikesLaptop ? .95 : 1.16),
      .69 + winding * .65 + striking * (strikesLaptop ? .38 : .93),
      .97 + winding * .04 - striking * (strikesLaptop ? .78 : .86));
    digital.position.x = -.90 + swing * .22;
    lean.position.z = .07 + swing * .11;
    lean.rotation.x = swing * .46 - reaction * .09 - raise * .11;
    if (swing > 0) {
      selected.head.rotation.set(.10, -.06, 0);
      torsoRig.worldToLocal(selected.head.localToWorld(cheek.set(.11, .19, .145)));
    }
    selected.head.rotation.set(.10 - recoil * .46, -.06 + recoil * .38, -recoil * .31);
    head.rotation.set(.29 - .56 * reaction - swing * .43, -.033 + .32 * reaction, .16 * reaction - swing * .10);
    positionDigitalPortrait?.(camera);

    const elapsed = time - looseAt;
    for (const { side, shoulder, elbow, wrist, fingers, elbowToWrist } of hands) {
      const resting = smoothstep(elapsed, 0, .22);
      const near = side < 0;
      const windup = near ? raise : 0;
      const reach = near ? swing : 0;
      const typing = (1 - resting) * (1 - Math.max(windup, reach));
      handTarget.set(side * (.143 + windup * .19), .94 + typing * .013 * Math.sin(time * 20 + side * 2)
        - resting * .04 + windup * .35, .545 - windup * .38);
      wrist.rotation.set(resting * .57 - windup * .94 - reach * .78, 0, -.30 * reach);
      handTarget.lerp(armEnd.copy(cheek).sub(axis.set(0, 0, .072).applyEuler(wrist.rotation)), reach);
      poseArm(shoulder, elbow, elbowToWrist, side * (.03 + windup * .65 + reach * .47), -1, -.35);
      torsoRig.worldToLocal(elbow.localToWorld(wrist.position.copy(elbowToWrist)));
      for (let i = 0; i < fingers.length; i++) {
        fingers[i].rotation.x = typing * (.12 + .33 * Math.sin(time * 24 + side * 1.6 + i * 1.13));
      }
    }
    if (elapsed >= 0 && laptop.visible) {
      laptop.position.set(laptopStart.x + .84 * elapsed,
        laptopStart.y + 2.1 * elapsed - 6.0 * elapsed * elapsed, 2.5 * elapsed);
      laptop.rotation.set(4.5 * elapsed, 2.3 * elapsed, -3.7 * elapsed);
      laptop.visible = elapsed < 1.34;
    }
  }

  function resize(aspect) {
    const halfHeight = Math.max(1.72, 1.96 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = -camera.left;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return 50 * (1 - new THREE.Vector3(0, 2.66, .45).project(camera).y);
  }

  const labelAnchor = new THREE.Vector3();
  function projectLabel() {
    cabin.localToWorld(labelAnchor.set(-.63, .60, .92)).project(camera);
    return {
      x: 50 * (1 + labelAnchor.x),
      y: 50 * (1 - labelAnchor.y),
      roll: -pivot.rotation.z,
    };
  }

  return { scene, camera, reset, slap, update, resize, projectLabel };
}
