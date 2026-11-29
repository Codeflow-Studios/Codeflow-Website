import { hiddenAreaAt, playerFloorHeight, visibleInArea } from './layout.js';

export function addSecurityModels(THREE, scene, guards, loading) {
  const group = new THREE.Group();
  group.name = 'Festival security';
  scene.add(group);
  const sphere = new THREE.SphereGeometry(1, 18, 12);
  const cylinder = new THREE.CylinderGeometry(.81, 1, 1, 16);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const skin = new THREE.MeshStandardMaterial({ color: '#c78c69', roughness: .89 });
  const knit = new THREE.MeshStandardMaterial({ color: '#17181d', roughness: .98 });
  const hem = new THREE.MeshStandardMaterial({ color: '#29292e', roughness: .94 });
  const jeans = new THREE.MeshStandardMaterial({ color: '#394f70', roughness: .91 });
  const denimLight = new THREE.MeshStandardMaterial({ color: '#425b7a', roughness: 1 });
  const boot = new THREE.MeshStandardMaterial({ color: '#191a20', roughness: .58 });
  const tread = new THREE.MeshStandardMaterial({ color: '#2f2f33', roughness: .9 });
  const lens = new THREE.MeshStandardMaterial({ color: '#0c0d12', roughness: .23, metalness: .21 });
  const frame = new THREE.MeshStandardMaterial({ color: '#23232a', roughness: .47 });
  const neckInk = new THREE.MeshStandardMaterial({ color: '#654734', roughness: .95 });
  const metal = new THREE.MeshStandardMaterial({ color: '#777d83', roughness: .43, metalness: .3 });
  const axisY = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

  function shell(profile, depth) {
    const shape = new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), 28);
    shape.scale(1, 1, depth);
    return shape;
  }
  function mesh(root, shape, material, x, y, z, sx, sy, sz) {
    const part = new THREE.Mesh(shape, material);
    part.position.set(x, y, z);
    part.scale.set(sx, sy, sz);
    part.castShadow = part.receiveShadow = true;
    root.add(part);
    return part;
  }
  function between(part, start, end, thickness) {
    axis.subVectors(end, start);
    part.position.copy(start).addScaledVector(axis, .5);
    part.scale.set(thickness, axis.length(), thickness);
    part.quaternion.setFromUnitVectors(axisY, axis.normalize());
  }
  function joint(root, x, y, z) {
    const part = new THREE.Group();
    root.add(part);
    part.position.set(x, y, z);
    return part;
  }

  const shirtShape = shell([[0, 1.106], [.376, 1.106], [.408, 1.159], [.394, 1.33], [.416, 1.50],
    [.492, 1.68], [.536, 1.84], [.514, 1.943], [.438, 2.010], [.305, 2.057], [.159, 2.071], [0, 2.068]], .60);
  const skull = shell([[0, -.225], [.098, -.205], [.153, -.167], [.187, -.11], [.204, -.035], [.222, .035],
    [.226, .127], [.216, .198], [.187, .246], [.143, .278], [.085, .298], [0, .305]], .91);
  const photo = new THREE.TextureLoader(loading).load('/festival/avatars/security-face.webp');
  photo.colorSpace = THREE.SRGBColorSpace;
  const portrait = new THREE.MeshStandardMaterial({ map: photo, color: skin.color, roughness: .88 });
  portrait.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 headPoint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nheadPoint = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 headPoint;')
      .replace('#include <map_fragment>', `
        vec2 portraitUV = vec2(.48 + headPoint.x * 1.98, (headPoint.y + .225) / .530);
        vec4 facePixel = texture2D(map, clamp(portraitUV, .005, .995));
        float blend = smoothstep(.092, .187, headPoint.z) * facePixel.a;
        diffuseColor.rgb = mix(diffuseColor.rgb, facePixel.rgb, blend);
      `);
  };
  const label = Object.assign(document.createElement('canvas'), { width: 384, height: 96 });
  const ink = label.getContext('2d');
  ink.font = '900 78px Arial, sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillStyle = '#f1eee7';
  ink.fillText('SECURITY', 192, 51, 375);
  const labelMap = new THREE.CanvasTexture(label);
  labelMap.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.MeshStandardMaterial({ map: labelMap, alphaTest: .12, roughness: .96, emissive: '#333339', emissiveMap: labelMap });
  const lettering = new THREE.PlaneGeometry(.84, .197, 20, 4);
  const labelPoints = lettering.attributes.position;
  for (let i = 0; i < labelPoints.count; i++) {
    const x = labelPoints.getX(i);
    const y = labelPoints.getY(i);
    const width = y > .022 ? .53 - y * .70 : .532;
    labelPoints.setZ(i, width * .60 * Math.sqrt(1 - (x / width) ** 2) + .017);
  }
  lettering.computeVertexNormals();
  const thighShape = shell([[.108, -.57], [.118, -.48], [.132, -.39], [.147, -.234],
    [.172, -.087], [.159, .064], [0, .061]], 1.17);
  const calfShape = shell([[.119, -.474], [.111, -.424], [.116, -.379], [.103, -.343],
    [.119, -.246], [.142, -.117], [.126, .047]], .93);

  const models = guards.map((guard, index) => {
    const root = joint(group, guard.x, 0, guard.z);
    root.name = 'Security guard ' + (index + 1);
    const body = joint(root, 0, 0, 0);
    const hips = mesh(body, sphere, jeans, 0, 1.12, -.015, .357, .195, .223);
    hips.rotation.x = -.04;
    mesh(body, shirtShape, knit, 0, 0, 0, 1, 1, 1);
    const patch = mesh(body, lettering, badge, 0, 1.886, 0, 1, 1, 1);
    patch.castShadow = false;
    mesh(body, cylinder, hem, 0, 2.061, -.014, .166, .049, .144);
    mesh(body, cylinder, skin, 0, 2.124, -.007, .142, .106, .134);
    const head = joint(body, 0, 2.333, .008);
    mesh(head, skull, portrait, 0, 0, 0, 1, 1, 1);
    const jawHair = mesh(head, sphere, neckInk, 0, -.136, .105, .13, .074, .050);
    jawHair.rotation.x = .10;
    for (const side of [-1, 1]) {
      mesh(head, sphere, skin, side * .214, .005, -.009, .043, .078, .040);
      mesh(head, sphere, skin, side * .241, .008, .003, .018, .049, .010);
      // The wraparound frames and earpiece have thickness in profile.
      const temple = mesh(head, box, frame, side * .207, .071, .054, .022, .028, .257);
      temple.rotation.y = -side * .115;
      const rim = mesh(head, sphere, lens, side * .119, .063, .160, .096, .038, .045);
      rim.rotation.set(.04, side * .34, side * .105);
    }
    mesh(head, box, frame, 0, .066, .208, .062, .016, .031);
    mesh(head, box, boot, -.239, -.027, -.007, .044, .107, .049).rotation.z = -.13;
    mesh(head, box, metal, -.248, .034, -.002, .029, .013, .039);
    const paint = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .94 });
    const stain = mesh(body, sphere, paint, -.15, 1.45, .245, .12, .074, .018);
    stain.castShadow = false;

    const limbs = [-1, 1].map(side => {
      const hip = joint(body, side * .186, 1.142, 0);
      const knee = joint(hip, 0, -.542, 0);
      const foot = joint(knee, 0, -.466, 0);
      mesh(hip, thighShape, jeans, 0, 0, 0, 1, 1, 1);
      mesh(knee, calfShape, jeans, 0, 0, 0, 1, 1, 1);
      for (let fold = 0; fold < 3; fold++) {
        const pleat = mesh(knee, sphere, denimLight, side * .032, -.32 - fold * .044, .081, .089, .010, .025);
        pleat.rotation.z = (fold % 2 ? 1 : -1) * .16;
      }
      mesh(foot, sphere, boot, 0, -.022, .091, .126, .087, .228);
      mesh(foot, sphere, tread, 0, -.085, .094, .133, .036, .235);
      for (let lace = 0; lace < 3; lace++) {
        mesh(foot, box, hem, 0, .053 - lace * .006, .101 + lace * .037, .098, .016, .022).rotation.y = lace % 2 ? .12 : -.12;
      }
      const upper = mesh(body, sphere, skin, 0, 0, 0, 1, 1, 1);
      const shoulder = mesh(body, sphere, knit, 0, 0, 0, 1, 1, 1);
      const sleeve = mesh(body, cylinder, knit, 0, 0, 0, 1, 1, 1);
      const elbow = mesh(body, sphere, skin, 0, 0, 0, .145, .131, .138);
      const forearm = mesh(body, sphere, skin, 0, 0, 0, 1, 1, 1);
      const palm = mesh(body, sphere, skin, 0, 0, 0, .091, .108, .071);
      return { side, hip, knee, foot, upper, shoulder, sleeve, elbow, forearm, palm };
    });
    return { guard, root, body, head, stain, limbs, gait: 0 };
  });

  function update(player, overview, dt, reduceMotion) {
    const area = overview ? null : hiddenAreaAt(player.x, player.z, player.barberElevation);
    for (const model of models) {
      const { guard, root, body, head, stain, limbs } = model;
      root.visible = visibleInArea(guard.x, guard.z, area);
      if (!root.visible) continue;
      root.position.set(guard.x, playerFloorHeight(guard) + .024, guard.z);
      root.rotation.y = guard.heading;
      const desired = guard.remaining > 0 ? Math.min(1, guard.speed / 4.8) : 0;
      model.gait += (desired - model.gait) * (1 - Math.exp(-18 * dt));
      const gait = model.gait;
      const step = reduceMotion ? 0 : Math.sin(guard.stride);
      body.position.y = reduceMotion ? 0 : -.056 * gait * Math.abs(step);
      body.rotation.x = .092 * gait;
      head.rotation.x = -.045 * gait;
      for (const limb of limbs) {
        const { side, hip, knee, foot, upper, shoulder, sleeve, elbow, forearm, palm } = limb;
        hip.rotation.x = -.44 * side * step * gait;
        hip.rotation.z = side * (.07 - .036 * gait);
        knee.rotation.x = (.3 + Math.max(0, side * step) * .74) * gait;
        foot.rotation.x = -.48 * (hip.rotation.x + knee.rotation.x);
        a.set(side * .399, 1.918, .005);
        b.set(side * (.53 - gait * .015), 1.55 - gait * .064,
          THREE.MathUtils.lerp(.272, .016 + side * step * .27, gait));
        c.set(THREE.MathUtils.lerp(-side * .31, side * .433, gait),
          THREE.MathUtils.lerp(side > 0 ? 1.614 : 1.704, 1.724 - side * step * .075, gait),
          THREE.MathUtils.lerp(side > 0 ? .361 : .495, .288 + side * step * .35, gait));
        between(upper, a, b, .154);
        upper.scale.y *= .75;
        shoulder.position.copy(a).lerp(b, .16);
        shoulder.scale.set(.179, .17, .167);
        between(sleeve, a, elbow.position.copy(a).lerp(b, .44), .173);
        elbow.position.copy(b);
        between(forearm, b, c, .124);
        forearm.scale.y = forearm.scale.y * .56 + .052;
        palm.position.copy(c);
        axis.subVectors(c, b).normalize();
        palm.quaternion.setFromUnitVectors(axisY, axis);
      }
      stain.visible = guard.paintTime > 0;
      if (stain.visible) stain.material.color.set(guard.color);
    }
  }

  update({ x: 0, z: 0, barberElevation: null }, false, 0, false);
  return update;
}
