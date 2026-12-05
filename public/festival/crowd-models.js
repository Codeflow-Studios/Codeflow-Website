import { paintDots } from './paintball.js';
import { dollLimbs } from './ragdoll.js';
import { barServingTime } from './layout.js';

// Fans share geometry and draw calls, while their poses and clothes vary by person.
export function createCrowd(THREE, scene, actors, outfits, skinTones, reduceMotion) {
  const round = new THREE.SphereGeometry(1, 10, 7);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
  const sleeve = new THREE.CylinderGeometry(.95, .76, 1, 9);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const shirt = new THREE.LatheGeometry([
    [.75, -.5], [.91, -.47], [.86, -.25], [1, .21], [.88, .37], [.52, .49], [.32, .5],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  const fabric = new THREE.MeshLambertMaterial();
  const batches = new Map();
  const pose = [];
  function joint(parent, x, y, z) {
    const pivot = new THREE.Object3D();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    return pivot;
  }
  function part(parent, geometry, tint, x, y, z, w, h, d) {
    const piece = joint(parent, x, y, z);
    piece.scale.set(w, h, d);
    if (!batches.has(geometry)) batches.set(geometry, { pieces: [], mesh: null });
    batches.get(geometry).pieces.push({ piece, tint });
    return piece;
  }

  function stageJacket(chest, style, hem, trim) {
    part(chest, box, hem, 0, .159, .100, .092, .195, .012);
    const tailored = style === 'velvet' || style === 'brocade';
    for (const side of [-1, 1]) {
      const lapel = part(chest, box, trim, side * .051, .217, .107, tailored ? .030 : .015, .104, .013);
      lapel.rotation.z = side * -.38;
    }
    if (tailored) {
      part(chest, box, trim, .076, .192, .105, .055, .019, .011);
      for (let i = 0; i < 3; i++) part(chest, round, trim, .019, .129 - i * .039, .107, .008, .008, .005);
    } else {
      part(chest, box, trim, 0, .134, .111, .012, .21, .009);
    }
    if (style === 'silver' || style === 'brocade') {
      for (const side of [-1, 1]) for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
        const sequin = part(chest, box, trim, side * (.074 + col * .034), .223 - row * .047, .092 - col * .017,
          .016, .014, .012);
        sequin.rotation.z = Math.PI / 4;
      }
    }
    if (style === 'bomber' || style === 'dj') {
      const badge = part(chest, box, trim, .081, .173, .1, .055, .057, .013);
      badge.rotation.z = .12;
      part(chest, box, trim, 0, .18, -.104, .125, .073, .014).rotation.z = -.24;
    }
  }

  for (const [index, actor] of actors.entries()) {
    const [coat, hem, trim, denim, hat, hair, skinID] = outfits[actor.outfit];
    const skin = skinTones[skinID][1], dark = '#33333f', sole = '#bbbab2';
    const root = new THREE.Object3D();
    root.position.set(actor.x, actor.y, actor.z);
    root.rotation.order = 'YXZ';
    root.rotation.y = actor.heading;
    root.scale.setScalar(actor.size);
    const body = joint(root, 0, .48, 0);
    const chest = joint(body, 0, .011, 0);
    part(chest, shirt, coat, 0, .142, 0, .15, .32, .099);
    part(chest, cylinder, hem, 0, .008, 0, .133, .024, .092);
    part(chest, cylinder, trim, 0, .283, 0, .072, .018, .060);
    const stageStyle = actor.musician;
    if (stageStyle) stageJacket(chest, stageStyle, hem, trim);
    else if (actor.town && index % 4 === 1) {
      const strap = part(chest, box, '#5e5263', 0, .144, .106, .020, .264, .013);
      strap.rotation.z = .59;
      part(chest, box, '#725e71', .11, -.002, .106, .133, .092, .066);
      part(chest, box, '#bc9a86', .111, .012, .145, .105, .021, .009);
    } else if (index % 3 === 0) part(chest, box, trim, 0, .19, .095, .125, .035, .009);
    const head = joint(chest, 0, .305, .004);
    part(head, cylinder, skin, 0, .008, 0, .039, .07, .038);
    part(head, round, skin, 0, .085, 0, .081, .106, .075);
    part(head, round, skin, 0, .081, .070, .021, .026, .021);
    for (const side of [-1, 1]) part(head, box, dark, side * .032, .102, .067, .017, .014, .011);
    part(head, round, hair, 0, .144, -.006, .084, .060, .079);
    if (hat === 'long' || hat === 'guitar') {
      part(head, round, hair, 0, .066, -.046, .084, .108, .056);
    } else if (hat === 'curls') {
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        part(head, round, hair, .066 * Math.sin(a), .14, .056 * Math.cos(a), .037, .039, .038);
      }
    } else if (hat === 'beanie') {
      part(head, cylinder, hair, 0, .13, 0, .087, .032, .082);
      part(head, round, hair, 0, .196, -.018, .026, .023, .024);
    } else {
      part(head, cylinder, hair, 0, .138, hat === 'bucket' ? 0 : .053, .096, .013, .09);
    }
    if (stageStyle === 'leather' || stageStyle === 'dj') {
      part(head, box, trim, 0, .110, .081, .138, .031, .019);
      for (const side of [-1, 1]) {
        part(head, box, '#251e37', side * .037, .106, .093, .057, .026, .016);
        if (stageStyle === 'dj') part(head, round, trim, side * .085, .092, -.003, .026, .046, .044);
      }
    }
    const shoulders = [], elbows = [], hips = [], knees = [];
    const paint = [];
    if (actor.barSide) {
      part(chest, box, '#3b4447', 0, .115, .101, .224, .224, .019);
      part(chest, box, '#8fd9ba', 0, .159, .116, .072, .034, .013);
    }
    if (actor.route) {
      for (const side of [-1, 1]) for (const [x, y, size] of paintDots) {
        const mark = part(chest, box, actor.color, x * .55, .15 + y * .6, side * .102,
          size * .45, size * .45, .014);
        mark.rotation.z = .35;
        batches.get(box).pieces.at(-1).paintActor = actor;
        paint.push({ mark, size });
      }
    }
    for (const side of [-1, 1]) {
      const hip = joint(body, side * .064, -.016, 0);
      hips.push(hip);
      part(hip, sleeve, denim, 0, -.103, 0, .069, .232, .071);
      const knee = joint(hip, 0, -.228, 0);
      knees.push(knee);
      part(knee, sleeve, denim, 0, -.066, 0, .060, .199, .060);
      part(knee, round, dark, 0, -.170, .024, .065, .049, .090);
      part(knee, cylinder, sole, 0, -.216, .021, .065, .017, .087);
      const shoulder = joint(chest, side * .128, .23, 0);
      const elbow = joint(shoulder, 0, -.14, 0);
      shoulders.push(shoulder);
      elbows.push(elbow);
      part(shoulder, round, coat, 0, -.012, 0, .063, .06, .06);
      part(shoulder, sleeve, coat, 0, -.072, 0, .061, .14, .056);
      if (stageStyle) {
        part(shoulder, round, stageStyle === 'leather' ? hem : trim, side * .020, .010, 0, .062, .034, .065);
        part(elbow, sleeve, stageStyle === 'silver' ? coat : hem, 0, -.046, 0, .044, .111, .044);
        part(knee, sleeve, hem, 0, -.127, 0, .065, .145, .066);
        part(knee, cylinder, trim, 0, -.063, 0, .061, .014, .062);
      }
      part(elbow, sleeve, skin, 0, -.055, 0, .04, .145, .04);
      part(elbow, cylinder, actor.route ? '#b4ff95' : trim, 0, -.10, 0, .042, .025, .042);
      part(elbow, round, skin, 0, -.142, .004, .043, .052, .041);
      if (hat === 'mic' && side === 1) {
        const mic = joint(elbow, 0, -.14, .022);
        mic.rotation.x = 1.1;
        part(mic, cylinder, dark, 0, -.018, 0, .019, .10, .019);
        part(mic, round, '#c8d4d5', 0, -.078, 0, .029, .03, .029);
      }
    }
    let guestCup;
    if (actor.barStop >= 0) {
      guestCup = joint(elbows[0], 0, -.142, .045);
      guestCup.rotation.x = 1.15;
      part(guestCup, cylinder, '#d89951', 0, -.014, 0, .041, .096, .041);
      part(guestCup, cylinder, '#ffe4ba', 0, .036, 0, .042, .014, .042);
    }
    if (actor.barSide) {
      const cup = joint(elbows[0], 0, -.148, .034);
      cup.rotation.x = 1.30;
      part(cup, cylinder, '#e3bf82', 0, -.018, 0, .047, .105, .047);
      part(cup, cylinder, '#eee2c7', 0, .027, 0, .049, .017, .049);
      const bottle = joint(elbows[1], .012, -.149, .028);
      bottle.rotation.x = 1.16;
      part(bottle, cylinder, '#68ad9b', 0, -.023, 0, .032, .112, .032);
      part(bottle, cylinder, '#9acaaf', 0, .048, 0, .015, .063, .015);
    }
    if (hat === 'guitar') {
      const guitar = joint(chest, -.022, .08, .13);
      guitar.rotation.z = -.87;
      part(guitar, round, '#e78b45', 0, -.022, 0, .105, .15, .034);
      part(guitar, round, '#573722', 0, .012, .033, .036, .036, .005);
      part(guitar, box, '#977159', 0, .204, .010, .035, .29, .029);
      part(guitar, box, '#e1ae79', 0, .371, .009, .053, .055, .035);
    }
    const bones = [[hips[0], knees[0]], [hips[1], knees[1]],
      [shoulders[0], elbows[0]], [shoulders[1], elbows[1]]];
    pose.push({ root, body, chest, head, shoulders, elbows, hips, knees, bones, actor, hat, index, paint, guestCup });
  }
  const color = new THREE.Color();
  for (const [geometry, batch] of batches) {
    const mesh = new THREE.InstancedMesh(geometry, fabric, batch.pieces.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    batch.pieces.forEach(({ tint }, i) => mesh.setColorAt(i, color.set(tint)));
    batch.mesh = mesh;
    scene.add(mesh);
  }
  let lastFrame = -1;
  const across = new THREE.Vector3(), spine = new THREE.Vector3(), forward = new THREE.Vector3();
  const limb = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0);
  const pivot = new THREE.Vector3(), offset = new THREE.Vector3();
  const torso = new THREE.Matrix4(), turn = new THREE.Quaternion(), parentRotation = new THREE.Quaternion();
  function boneDirection(from, to, result) {
    return result.set(to.x - from.x, to.y - from.y, to.z - from.z).normalize();
  }
  function alignJoint(joint, from, to, axis, weight) {
    joint.parent.getWorldQuaternion(parentRotation).invert();
    boneDirection(from, to, limb).applyQuaternion(parentRotation);
    joint.quaternion.slerp(turn.setFromUnitVectors(axis, limb), weight);
  }
  function poseRagdoll({ root, body, chest, head, bones, actor }, weight) {
    const points = actor.doll.points;
    boneDirection(points.leftShoulder, points.rightShoulder, across);
    boneDirection(points.pelvis, points.neck, spine);
    forward.crossVectors(across, spine).normalize();
    across.crossVectors(spine, forward).normalize();
    turn.setFromRotationMatrix(torso.makeBasis(across, spine, forward));
    offset.set(0, body.position.y * actor.size, 0).applyQuaternion(turn);
    pivot.set(points.pelvis.x, points.pelvis.y, points.pelvis.z).sub(offset);
    root.position.lerp(pivot, weight);
    root.quaternion.slerp(turn, weight);
    chest.quaternion.slerp(turn.identity(), weight);
    alignJoint(head, points.neck, points.head, up, weight);
    dollLimbs.forEach(([start, joint, end], index) => {
      const [upper, lower] = bones[index];
      alignJoint(upper, points[start], points[joint], down, weight);
      alignJoint(lower, points[joint], points[end], down, weight);
    });
  }
  return function animate(time) {
    const frame = Math.floor(time * 24);
    if (frame === lastFrame) return;
    lastFrame = frame;
    for (const rig of pose) {
      const { root, body, chest, head, shoulders, elbows, hips, knees, actor, hat, index, paint, guestCup } = rig;
      const beat = (reduceMotion ? 0 : frame / 24) * (3.5 + index % 4 * .17) + actor.phase;
      const sway = Math.sin(beat), step = Math.cos(beat * .5);
      body.position.y = .48 + .015 * (1 + sway);
      chest.rotation.set(.026 + .048 * sway, .12 * step, .043 * step);
      head.rotation.set(.11 * sway, .18 * Math.sin(beat * .4), -.04 * step);
      for (let k = 0; k < 2; k++) {
        const sign = k === 0 ? -1 : 1;
        const cheer = hat === 'mic' ? (k ? 1.3 : .6)
          : hat === 'guitar' ? .6 : (index + k) % 4 === 0 ? 2.6 : .32;
        shoulders[k].rotation.set(-.25 + .20 * sway * sign, 0, sign * (cheer + .18 * step));
        elbows[k].rotation.x = hat === 'mic' || hat === 'guitar' ? -1.22 : -.55 + .23 * step;
        hips[k].rotation.set(.035 * sway * sign, 0, sign * (.023 + .03 * step));
      }
      if (actor.barSide) {
        const since = time - actor.barService.started;
        const serving = actor.barSide === actor.barService.side && since < barServingTime;
        const cycle = serving ? Math.max(0, since / barServingTime) : (time / 4.4 + actor.phase) % 1;
        const pour = Math.sin(Math.PI * Math.max(0, Math.min(1, (cycle - .09) / .63))) ** 2;
        const place = Math.sin(Math.PI * Math.max(0, Math.min(1, (cycle - .65) / .35))) ** 2;
        const motion = reduceMotion ? .42 : 1;
        body.position.y = .48;
        chest.rotation.set((.08 + .19 * place) * motion, .10 * pour * motion, 0);
        head.rotation.set((.13 + .32 * pour) * motion, -.10 * pour * motion, 0);
        shoulders[0].rotation.set(-.54 - (.44 * pour + .77 * place) * motion, 0, -.22 + .39 * pour * motion);
        shoulders[1].rotation.set(-.59 - .66 * pour * motion, 0, .34 - .59 * pour * motion);
        elbows[0].rotation.set(-.72 + .42 * place * motion, 0, 0);
        elbows[1].rotation.set(-.85, 0, -.68 * pour * motion);
        hips[0].rotation.set(0, 0, -.09);
        hips[1].rotation.set(0, 0, .09);
      }
      if (actor.route || actor.strolling) {
        root.position.set(actor.x, actor.y, actor.z);
        root.rotation.set(0, actor.heading, 0);
        const gait = Math.sin(time * actor.pace * 5.2 + actor.phase) *
          (actor.walking && !reduceMotion ? .54 : 0);
        const reaction = (actor.react || 0) / .42;
        chest.rotation.set(-reaction * .32, 0, reaction * .12);
        body.position.y = .48 + Math.abs(gait) * .034;
        for (let k = 0; k < 2; k++) {
          const sign = k === 0 ? -1 : 1;
          hips[k].rotation.set(sign * gait, 0, sign * .055);
          knees[k].rotation.set(0, 0, 0);
          shoulders[k].rotation.set(-sign * gait - reaction * .38, 0, sign * (.15 + reaction * 1.3));
          elbows[k].rotation.set(-.33 - reaction * .67, 0, 0);
        }
        if (actor.lawnPause > 0 && !actor.downed && !reaction) {
          const gesture = reduceMotion ? .2 : .35 + .35 * Math.sin(beat);
          chest.rotation.set(.04, .13 * gesture, 0);
          head.rotation.set(.09 + .13 * gesture, .24 * step, 0);
          shoulders[0].rotation.x = -.21 - .67 * gesture;
          elbows[0].rotation.x = -.35 - .69 * gesture;
        }
        if (actor.musician && hat === 'guitar') {
          shoulders[0].rotation.set(-.43, 0, -.40);
          shoulders[1].rotation.set(-.51, 0, .34);
          elbows[0].rotation.x = -.72;
          elbows[1].rotation.x = -.83;
        }
        if (guestCup) {
          const sipping = actor.wait > 0 && actor.wait <= actor.sipTime;
          guestCup.scale.setScalar(Number(sipping));
          if (sipping) {
            const lift = reduceMotion ? .6 : Math.sin(Math.PI * actor.wait / actor.sipTime);
            shoulders[0].rotation.set(-.35 - lift * .86, 0, -.22);
            elbows[0].rotation.x = -.52 - lift * .92;
          }
        }
        const fall = actor.downed ? Math.min(1, actor.fall * 3) : (actor.fall || 0);
        const weight = reduceMotion ? Number(actor.downed) : THREE.MathUtils.smootherstep(fall, 0, 1);
        if (actor.doll && weight > 0) poseRagdoll(rig, weight);
        const fade = Math.min(1, actor.paintTime);
        for (const { mark, size } of paint) mark.scale.set(size * .45 * fade, size * .45 * fade, .014 * fade);
      }
      root.updateMatrixWorld(true);
    }
    for (const { pieces, mesh } of batches.values()) {
      pieces.forEach(({ piece, paintActor }, i) => {
        mesh.setMatrixAt(i, piece.matrixWorld);
        if (paintActor) mesh.setColorAt(i, color.set(paintActor.color).multiplyScalar(2.3));
      });
      if (mesh.geometry === box) mesh.instanceColor.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
