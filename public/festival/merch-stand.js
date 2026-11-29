import { merchCanopy, merchCounter, merchDisplay, merchFoot, merchNeonPower, merchStand } from './merch-layout.js';

// Lettering is built from round tubes, including the dot over the i.
const letters = [
  [1.05, [[[.95,1.27],[.75,1.53,.29,1.52,.13,1.30],[.01,1.12,.17,.92,.50,.83],
    [.82,.75,1.04,.64,.96,.33],[.87,.06,.35,-.04,.08,.22]]]],
  [.93, [[[.11,.04],[.11,1.42]], [[.84,.96],[.13,.49],[.86,.04]]]],
  [1, [[[.12,1],[.12,.37],[.12,-.09,.76,-.02,.84,.39],[.84,1]], [[.84,.39],[.84,.04]]]],
  [1.50, [[[.10,.04],[.10,1]], [[.10,.67],[.18,1.13,.71,1.16,.74,.68],[.74,.04]],
    [[.74,.68],[.86,1.14,1.41,1.13,1.41,.62],[1.41,.04]]]],
  [.25, [[[.13,.04],[.13,.99]], [[.13,1.33]]]],
  [.97, [[[.87,.82],[.72,1.11,.23,1.13,.12,.74],[.01,.51,.10,.16,.34,.07],[.56,-.03,.76,.04,.89,.23]]]],
];

export function addMerchStand(THREE, scene, floorSpot, reduceMotion) {
  const { x, z } = merchStand;
  const root = new THREE.Group();
  root.name = 'Skumic merch stand';
  root.position.set(x, 0, z);
  root.rotation.y = Math.PI;
  scene.add(root);

  const ink = new THREE.MeshStandardMaterial({ color: '#242236', metalness: .48, roughness: .47 });
  const roof = new THREE.MeshStandardMaterial({ color: '#332849', metalness: .4, roughness: .57, side: THREE.DoubleSide });
  const soffit = new THREE.MeshStandardMaterial({ color: '#504558', metalness: .27, roughness: .69, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: '#b28a72', metalness: .65, roughness: .34 });
  const signFace = new THREE.MeshStandardMaterial({ color: '#211a31', metalness: .15, roughness: .91 });
  const teal = new THREE.MeshStandardMaterial({ color: '#223e46', metalness: .32, roughness: .52 });
  const darkTeal = new THREE.MeshStandardMaterial({ color: '#25313f', metalness: .43, roughness: .61 });
  const shelf = new THREE.MeshStandardMaterial({ color: '#905e55', metalness: .12, roughness: .61 });
  const pinkTrim = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff74d5').multiplyScalar(1.38) });
  const mintTrim = new THREE.MeshBasicMaterial({ color: new THREE.Color('#82f9db').multiplyScalar(1.38) });
  const warmTrim = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffda9e').multiplyScalar(1.22) });
  const neonMaterial = new THREE.MeshBasicMaterial();
  const box = new THREE.BoxGeometry();
  const drum = new THREE.CylinderGeometry(.5, .5, 1, 16);

  function part(shape, material, px, y, pz, w = 1, h = 1, d = 1, parent = root) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(px, y, pz);
    mesh.scale.set(w, h, d);
    mesh.castShadow = mesh.receiveShadow = material.isMeshStandardMaterial;
    parent.add(mesh);
    return mesh;
  }
  const boxAt = (material, ...args) => part(box, material, ...args);
  function tube(points, radius, material, parent = root) {
    const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    return part(new THREE.TubeGeometry(path, Math.max(12, points.length * 5), radius, 8, false), material,
      0, 0, 0, 1, 1, 1, parent);
  }

  floorSpot('#1a1828', x, z, 13.8, 9.1, .69);
  const lightPool = floorSpot('#fd62c3', x, z - .82, 13.9, 9.9, .33, true);
  const warmPool = floorSpot('#ffc18a', x, z - 1.94, 9.6, 5.4, .16, true);
  warmPool.position.y = .053;
  const baseW = merchStand.width + .50, baseD = merchStand.depth + .37;
  boxAt(ink, 0, .045, 0, baseW, .09, baseD);
  for (let i = 0; i < 19; i++) {
    boxAt(i % 3 ? darkTeal : teal, -baseW / 2 + .25 + i * .50, .085, 0, .47, .024, baseD - .14);
  }
  boxAt(metal, 0, .088, baseD / 2 - .07, baseW, .075, .13);
  boxAt(pinkTrim, 0, .093, baseD / 2 - .008, baseW - .29, .022, .028);

  let pillarIndex = 0;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const bx = side * merchFoot.x, bz = end * merchFoot.z;
      part(drum, ink, bx, .14, bz, .76, .23, .70);
      part(drum, metal, bx, .256, bz, .60, .091, .56);
      const points = [[bx,.25,bz], [side*3.55,1.11,end*1.63], [side*3.50,2.13,end*1.50],
        [side*3.80,3.02,end*1.74], [side*4.44,4.31,end*2.17]];
      const pillar = tube(points, .232, metal);
      pillar.name = 'Curved merch pillar ' + ++pillarIndex;
      tube(points.map(([px, y, pz]) => [px + side*.135, y + .036, pz + end*.162]), .085, ink);
      tube(points.map(([px, y, pz]) => [px + side*.187, y + .064, pz + end*.219]),
        .026, end > 0 ? mintTrim : pinkTrim);
    }
  }

  const halfWidth = merchCanopy.width / 2, halfDepth = merchCanopy.depth / 2;
  function canopyY(px, pz) {
    return 4.12 + .53 * (px / halfWidth) ** 2 + .114 * (pz / halfDepth) ** 2 - .055 * pz;
  }
  for (const [raise, material] of [[.12, roof], [-.064, soffit]]) {
    const shell = new THREE.PlaneGeometry(halfWidth * 2, halfDepth * 2, 32, 10);
    shell.rotateX(-Math.PI / 2);
    const vertices = shell.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      vertices.setY(i, canopyY(vertices.getX(i), vertices.getZ(i)) + raise);
    }
    shell.computeVertexNormals();
    part(shell, material, 0, 0, 0);
  }
  for (const end of [-1, 1]) {
    const pz = end * halfDepth;
    const edge = Array.from({ length: 17 }, (_, i) => {
      const px = (i / 8 - 1) * halfWidth;
      return [px, canopyY(px, pz) + .015, pz];
    });
    tube(edge, .14, ink);
    tube(edge.map(([px,y,pz]) => [px,y+.011,pz+end*.118]), .052, end > 0 ? pinkTrim : mintTrim);
    tube(edge.map(([px,y,pz]) => [px,y-.145,pz]), .021, warmTrim);
  }
  for (const side of [-1, 1]) {
    const px = side * halfWidth;
    const sideEdge = [-halfDepth, -1.5, 0, 1.5, halfDepth].map(pz => [px, canopyY(px,pz)+.016, pz]);
    tube(sideEdge, .106, ink);
    tube(sideEdge.map(([x,y,z]) => [x+side*.093,y,z]), .036, mintTrim);
  }
  for (const px of [-3.0, -1.5, 0, 1.5, 3.0]) {
    const underside = canopyY(px, 1.42) - .11;
    boxAt(ink, px, underside, 1.43, .42, .10, .32);
    boxAt(warmTrim, px, underside - .054, 1.43, .28, .021, .22);
  }

  const counter = merchCounter;
  boxAt(ink, 0, counter.height / 2, counter.z, counter.width, counter.height, counter.depth);
  boxAt(shelf, 0, 1.24, counter.z, counter.width + .15, .13, counter.depth + .14);
  const counterFront = counter.z + counter.depth / 2;
  for (let i = -6; i <= 6; i++) {
    boxAt(i % 2 ? teal : darkTeal, i * .462, .70, counterFront + .011, .415, .80, .061);
  }
  boxAt(mintTrim, 0, 1.127, counterFront + .056, counter.width - .16, .039, .036);
  boxAt(metal, 0, .22, counterFront + .058, counter.width - .19, .063, .078);
  for (const px of [-2.04, -1.27, 1.8, 2.27]) {
    boxAt(px > 0 ? teal : shelf, px, 1.34, counter.z, .52, .06, .41).rotation.y = px * .11;
    boxAt(ink, px + .055, 1.387, counter.z - .011, .44, .042, .35).rotation.y = px * .09;
  }
  boxAt(ink, .61, 1.45, counter.z - .246, .431, .299, .19).rotation.x = -.29;
  boxAt(mintTrim, .61, 1.50, counter.z - .137, .318, .163, .018).rotation.x = -.29;

  const display = merchDisplay;
  for (const px of [-3.16, -1.12, 1.12, 3.16]) boxAt(metal, px, 1.78, display.z, .071, 3.31, .083);
  for (const y of [.91, 1.87, 3.22]) boxAt(shelf, 0, y, display.z, display.width, .086, display.depth);
  boxAt(warmTrim, 0, 3.16, display.z + .19, display.width - .38, .031, .033);
  const tee = new THREE.Shape();
  tee.moveTo(-.26,.43);
  tee.lineTo(-.55,.25); tee.lineTo(-.40,-.02); tee.lineTo(-.27,.04);
  tee.lineTo(-.25,-.43); tee.lineTo(.25,-.43); tee.lineTo(.27,.04); tee.lineTo(.40,-.02);
  tee.lineTo(.55,.25); tee.lineTo(.26,.43);
  tee.quadraticCurveTo(0,.24,-.26,.43);
  const shirt = new THREE.ExtrudeGeometry(tee, { depth: .03, bevelEnabled: true, bevelSize: .04, bevelThickness: .037, bevelSegments: 2 });
  for (const [index, color] of ['#e9d8c9', '#695071', '#b14b6d', '#273c4a', '#e9d8c9'].entries()) {
    const px = (index - 2) * 1.23, pz = display.z + .19;
    part(shirt, new THREE.MeshStandardMaterial({ color, roughness: .95 }), px, 2.60, pz, .9, .91, .9);
    const mark = index % 2 ? mintTrim : pinkTrim;
    boxAt(mark, px, 2.66, pz+.066, .251, .061, .014).rotation.z = -.25;
    boxAt(mark, px, 2.59, pz+.064, .173, .027, .011).rotation.z = -.25;
  }
  for (let i = -5; i <= 5; i++) {
    const px = .51 * i;
    boxAt(i % 2 ? roof : teal, px, 1.205, display.z + .02, .41, .50, .068).rotation.x = -.12;
    boxAt(i % 2 ? pinkTrim : mintTrim, px + .01, 1.24, display.z + .08, .211, .022, .012);
  }

  const sign = new THREE.Group();
  sign.name = 'Skumic neon sign';
  sign.position.set(0, 4.87, .76);
  root.add(sign);
  const signScale = 1.21, gap = .205;
  const signWidth = (letters.reduce((width, [w]) => width + w, 0) + gap * (letters.length - 1)) * signScale;
  const borderW = signWidth + .61;
  const borderH = 2.16, centerY = .84;
  for (const px of [-3.02, 3.02]) {
    boxAt(ink, px, -.22, 0, .198, .72, .23, sign);
    boxAt(metal, px, -.47, .024, .39, .119, .43, sign);
  }
  boxAt(metal, 0, centerY, 0, borderW + .082, borderH + .092, .255, sign);
  boxAt(signFace, 0, centerY, 0, borderW, borderH, .30, sign);

  let left = -signWidth / 2;
  const pipes = [];
  for (const [width, strokes] of letters) {
    for (const [start, ...segments] of strokes) {
      const point = (px, y) => new THREE.Vector3(left + px * signScale, y * signScale, 0);
      let prev = point(...start);
      if (!segments.length) {
        pipes.push(new THREE.SphereGeometry(.079, 12, 8).translate(prev.x, prev.y, prev.z));
        continue;
      }
      const path = new THREE.CurvePath();
      for (const segment of segments) {
        const end = point(...segment.slice(-2));
        path.add(segment.length === 2 ? new THREE.LineCurve3(prev, end) :
          new THREE.CubicBezierCurve3(prev, point(segment[0],segment[1]), point(segment[2],segment[3]), end));
        prev = end;
      }
      pipes.push(new THREE.TubeGeometry(path, 12 + segments.length * 15, .075, 8, false));
    }
    left += (width + gap) * signScale;
  }
  for (const face of [-1, 1]) {
    const glyphs = new THREE.Group();
    glyphs.position.z = face * .237;
    glyphs.rotation.y = face < 0 ? Math.PI : 0;
    glyphs.name = face > 0 ? 'Skumic neon tubes' : 'Skumic neon tubes rear';
    sign.add(glyphs);
    for (const pipe of pipes) {
      part(pipe, ink, 0, 0, -.071, 1, 1.013, 1.29, glyphs);
      part(pipe, neonMaterial, 0, 0, 0, 1, 1, 1, glyphs);
    }
  }
  const neonLight = new THREE.PointLight('#ff83cf', 100, 13, 2);
  neonLight.name = 'Skumic neon spill';
  neonLight.position.set(.12, 5.68, 2.12);
  root.add(neonLight);
  const lamp = new THREE.PointLight('#ffdcb1', 22, 8, 2);
  lamp.position.set(0, 3.78, .48);
  root.add(lamp);
  const pink = new THREE.Color('#ff61c9');

  function update(time) {
    const power = merchNeonPower(time, reduceMotion);
    neonMaterial.color.copy(pink).multiplyScalar(.23 + power * 3.35);
    neonLight.intensity = 110 * power;
    lightPool.material.opacity = .31 * power;
  }
  update(0);
  return update;
}
