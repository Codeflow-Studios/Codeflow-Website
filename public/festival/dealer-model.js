import { magicVisitor } from './camping-layout.js';

export function addDealer(THREE, parent, reduceMotion) {
  const dealer = new THREE.Group();
  dealer.name = 'Camping dealer';
  dealer.position.set(magicVisitor.x, .066, magicVisitor.z);
  dealer.rotation.y = magicVisitor.heading;
  parent.add(dealer);

  const oval = new THREE.SphereGeometry(.5, 12, 8);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const nylon = new THREE.MeshStandardMaterial({ color: '#202832', roughness: .36 });
  const seams = new THREE.MeshStandardMaterial({ color: '#141b22', roughness: .75 });
  const fabric = new THREE.MeshStandardMaterial({ color: '#141819', roughness: .93 });
  const denim = new THREE.MeshStandardMaterial({ color: '#252a2b', roughness: .87 });
  const shoe = new THREE.MeshStandardMaterial({ color: '#243c47', roughness: .66 });
  const laces = new THREE.MeshStandardMaterial({ color: '#406779', roughness: .8 });
  const skin = new THREE.MeshStandardMaterial({ color: '#ad795c', roughness: .75 });
  const eyes = new THREE.MeshStandardMaterial({ color: '#201719', roughness: .61 });
  const stitching = new THREE.MeshStandardMaterial({ color: '#414b55', roughness: .83 });

  function piece(group, geometry, material, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  const pad = (group, material, x, y, z, width, height, depth) =>
    piece(group, oval, material, x, y, z, width, height, depth);
  const patch = (group, material, x, y, z, width, height, depth) =>
    piece(group, box, material, x, y, z, width, height, depth);

  for (const side of [-1, 1]) {
    const leg = pad(dealer, denim, side * .139, .83, -.018, .286, .66, .32);
    leg.rotation.z = side * .105;
    pad(dealer, denim, side * .165, .446, .006, .227, .64, .245);
    pad(dealer, fabric, side * .17, .216, .012, .218, .12, .23);
    const trainer = pad(dealer, shoe, side * .181, .111, .094, .238, .21, .416);
    trainer.rotation.y = side * .19;
    pad(dealer, seams, side * .181, .042, .098, .249, .077, .425).rotation.y = side * .19;
    for (let row = 0; row < 3; row++) {
      patch(dealer, laces, side * (.181 + .008 * row), .198 - .018 * row, .136 + .035 * row, .090, .012, .017)
        .rotation.y = side * .19;
    }
  }

  const upper = new THREE.Group();
  upper.position.y = 1.10;
  dealer.add(upper);
  pad(upper, fabric, 0, .315, .016, .62, .685, .372);
  pad(upper, seams, 0, .073, .005, .665, .128, .394);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const width = [.296, .32, .345, .36, .34][row];
      const baffle = pad(upper, nylon, side * .172, .13 + .113 * row, .011, width, .151, .445);
      baffle.rotation.z = side * (.095 - row * .027);
    }
    pad(upper, nylon, side * .131, .635, -.041, .254, .22, .356).rotation.z = side * .34;
  }
  pad(upper, fabric, 0, .652, .064, .334, .164, .295);
  patch(upper, stitching, -.042, .314, .202, .022, .508, .015).rotation.z = -.025;
  patch(upper, seams, .105, .365, .225, .063, .541, .037).rotation.z = .52;
  pad(upper, fabric, .238, .139, .23, .241, .191, .128).rotation.z = -.25;

  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * .329, .554, -.004);
    arm.rotation.z = side * .23;
    upper.add(arm);
    for (let row = 0; row < 3; row++) pad(arm, nylon, 0, -.024 - row * .099, 0, .235 - row * .018, .147, .252);
    const elbow = new THREE.Group();
    elbow.position.y = -.276;
    if (side === 1) elbow.rotation.set(-.56, 0, -.94);
    arm.add(elbow);
    for (let row = 0; row < 3; row++) pad(elbow, nylon, 0, -.036 - row * .078, 0, .200 - row * .014, .12, .201);
    pad(elbow, seams, 0, -.228, 0, .149, .074, .161);
    if (side === -1) pad(elbow, skin, .003, -.308, .016, .136, .166, .095).rotation.z = .16;
  }

  const head = new THREE.Group();
  head.position.set(0, .723, .056);
  upper.add(head);
  pad(head, fabric, 0, .198, -.015, .363, .495, .361);
  pad(head, fabric, 0, .058, .042, .299, .210, .292);
  pad(head, skin, 0, .230, .144, .274, .134, .106);
  pad(head, skin, 0, .207, .196, .059, .063, .045);
  for (const side of [-1, 1]) {
    pad(head, eyes, side * .060, .239, .186, .055, .025, .017);
    patch(head, eyes, side * .061, .261, .181, .074, .016, .016).rotation.z = side * .13;
  }
  pad(head, seams, 0, .143, .143, .294, .113, .124);
  pad(head, seams, 0, .343, -.006, .384, .177, .369);
  pad(head, nylon, 0, .389, -.022, .366, .235, .368);
  pad(head, seams, 0, .341, -.174, .267, .036, .233);
  patch(head, stitching, 0, .358, .162, .101, .025, .020);

  return time => {
    if (reduceMotion) return;
    upper.position.y = 1.10 + Math.sin(time * 1.9) * .011;
    upper.rotation.z = Math.sin(time * .82) * .016;
    head.rotation.y = Math.sin(time * .77) * .092;
  };
}
