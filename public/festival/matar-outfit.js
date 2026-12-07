function printOnShirt(THREE, chest, profile, { width, height, x, y, rear = false, draw }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 192, height: 224 });
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const geometry = new THREE.PlaneGeometry(width, height, 12, 12);
  if (rear) geometry.rotateY(Math.PI);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const px = x + points.getX(i), py = y + points.getY(i);
    const row = profile.findIndex(([level]) => level > py);
    const lo = profile[row - 1], hi = profile[row];
    const blend = (py - lo[0]) / (hi[0] - lo[0]);
    const halfWidth = THREE.MathUtils.lerp(lo[1], hi[1], blend);
    const halfDepth = THREE.MathUtils.lerp(lo[2], hi[2], blend);
    const depth = halfDepth * Math.sqrt(1 - (px / halfWidth) ** 2) + .011;
    points.setXYZ(i, px, py, (rear ? -1 : 1) * depth);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,
    new THREE.MeshStandardMaterial({ map: texture, alphaTest: .14, roughness: .97 }));
  mesh.name = rear ? 'Matar shirt back print' : 'Matar shirt chest print';
  mesh.receiveShadow = true;
  chest.add(mesh);
}

function drawBackPrint(ctx, width, height) {
  ctx.fillStyle = '#cbc7c5';
  ctx.fillRect(0, 0, width, height);
  let seed = 2279;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = i % 2 ? '#20202817' : '#f7f2ef33';
    ctx.fillRect(random() * width, random() * height, 1 + random() * 4, 1);
  }
  // Layer charcoal swirls over the square cream print.
  const swirls = [[51, 61, 43], [75, 38, 37], [92, 83, 37], [120, 111, 32], [137, 147, 41], [99, 164, 24]];
  for (const [x, y, radius] of swirls) {
    for (let i = 0; i < 16; i++) {
      const px = x + (random() - .5) * radius * 1.4;
      const py = y + (random() - .5) * radius * 1.7;
      const r = radius * (.26 + random() * .56);
      const shading = ctx.createRadialGradient(px, py, 1, px, py, r);
      shading.addColorStop(0, i % 4 === 0 ? '#3d393ada' : '#27252ca0');
      shading.addColorStop(.62, '#302d3472');
      shading.addColorStop(1, '#302d3400');
      ctx.fillStyle = shading;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  ctx.strokeStyle = '#302e32';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(68, 202);
  ctx.bezierCurveTo(84, 177, 108, 173, 112, 137);
  ctx.bezierCurveTo(117, 110, 80, 107, 73, 70);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (const [x, y, radius] of swirls) {
    ctx.strokeStyle = '#a4a0a065';
    ctx.beginPath();
    ctx.ellipse(x, y, radius * .55, radius * .29, -.55, .4, 4.12);
    ctx.stroke();
  }
}

function tattooForearm(THREE, elbow, side) {
  const profile = [[-.334,.066,.071,.061],[-.241,.086,.091,.044],[-.11,.099,.106,.023],[.023,.102,.107,.006]];
  const positions = [], uv = [], indices = [], segments = 32;
  for (const [row, [level, width, depth, shift]] of profile.entries()) {
    for (let col = 0; col <= segments; col++) {
      const t = col / segments, angle = t * Math.PI * 2;
      positions.push(Math.sin(angle) * width, level, Math.cos(angle) * depth + shift);
      uv.push(t, row / (profile.length - 1));
      if (row && col) {
        const i = row * (segments + 1) + col;
        indices.push(i - segments - 2, i - segments - 1, i, i - segments - 2, i, i - 1);
      }
    }
  }
  const canvas = Object.assign(document.createElement('canvas'), { width: 384, height: 224 });
  const ctx = canvas.getContext('2d');
  const skinTone = ctx.createLinearGradient(0, 0, canvas.width, 0);
  skinTone.addColorStop(0, '#c3947f');
  skinTone.addColorStop(.24, '#aa796e');
  skinTone.addColorStop(.56, '#ae8071');
  skinTone.addColorStop(.79, '#bb8c78');
  skinTone.addColorStop(1, '#c3947f');
  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = 'round';
  let seed = side > 0 ? 5311 : 2029;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let mark = 0; mark < 33; mark++) {
    const x = 26 + random() * 331, y = 11 + random() * 198;
    const turn = (random() - .5) * 2.8;
    const length = 19 + random() * 53, width = 8 + random() * 13;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.moveTo(-width, length / 2);
    ctx.bezierCurveTo(width * 2, length * .31, -width * 2, -length * .24, width * .54, -length / 2);
    ctx.bezierCurveTo(-width * .53, -length * .05, width * 2.2, length * .33, -width, length / 2);
    ctx.fillStyle = ['#322f34a6','#55464cc0','#6f555bd6'][mark % 3];
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-width * .72, length * .42);
    ctx.bezierCurveTo(width * 1.7, length * .19, -width * 1.3, -length * .19, width * .61, -length * .41);
    ctx.lineWidth = 1.4 + random() * 2.4;
    ctx.strokeStyle = mark % 4 ? '#382f33c7' : '#99716da6';
    ctx.stroke();
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const arm = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, roughness: .91 }));
  arm.name = 'Matar forearm tattoos';
  arm.castShadow = arm.receiveShadow = true;
  elbow.add(arm);
}

export function sculptMatarOutfit(THREE, sculpt, { pelvis, chest, arms, legs }) {
  const shirt = '#19191c', trim = '#27262a', jeans = '#212126', denimSeam = '#414047';
  const skin = '#b98876', skinLight = '#cf9a85';
  let s = sculpt(pelvis);
  s.shell([[-.20,.271,.162],[-.10,.323,.187],[.002,.316,.169],[.094,.268,.150]], jeans, 22);
  s.finish();

  s = sculpt(chest);
  const profile = [
    [-.18,.337,.215], [-.153,.356,.223], [-.02,.360,.227],
    [.22,.342,.221], [.45,.362,.224], [.62,.383,.226],
    [.701,.372,.211], [.757,.303,.181], [.810,.187,.134], [.830,.147,.117],
  ];
  s.shell(profile, shirt, 28, .018);
  s.shell([[-.175,.343,.215],[-.145,.359,.225]], trim, 24, .017);
  s.shell([[.804,.171,.133],[.835,.148,.115]], trim, 24);
  for (const side of [-1, 1]) {
    s.seam('#2b292d', [[side * .305,.71,-.102],[side * .239,.758,-.12],[side * .176,.795,-.076]], .010);
    s.seam('#262528', [[side * .297,.343,.106],[side * .332,.209,.087],[side * .337,-.088,.083]], .010);
  }
  s.finish();
  printOnShirt(THREE, chest, profile, { x: 0, y: .333, width: .495, height: .498, rear: true, draw: drawBackPrint });
  printOnShirt(THREE, chest, profile, { x: -.185, y: .533, width: .158, height: .070,
    draw(ctx, width, height) {
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillStyle = '#e0dedb';
      for (const [i, line] of ['THE FUTURE OFTEN','STARTS FROM','A POWERFUL ALCHEMY','OF LIFE ITSELF'].entries()) {
        ctx.fillText(line, 2, height * .18 + 38 * i, width - 4);
      }
    },
  });
  for (const { side, shoulder, elbow } of arms) {
    s = sculpt(shoulder);
    s.shell([[-.345,.151,.146,0,side * .045],[-.312,.154,.150,0,side * .042],
      [-.175,.156,.151,0,side * .021],[-.057,.154,.141],[.020,.126,.112],[.061,.069,.061]], shirt, 18, .025);
    s.shell([[-.345,.154,.149,0,side * .045],[-.325,.157,.151,0,side * .042]], trim, 18);
    s.finish();
    s = sculpt(elbow);
    tattooForearm(THREE, elbow, side);
    s.facet(skinLight,0,-.353,.063,.061,.078,.067,0,1);
    s.facet(skin,-side * .045,-.355,.106,.028,.046,.027,side * .30,1);
    for (let finger = 0; finger < 4; finger++) {
      const z = .024 + finger * .025;
      s.facet(finger % 2 ? skinLight : skin,-side * .008,-.397 + .006 * Math.abs(finger - 2),z,
        .042,.048 - .006 * Math.abs(finger - 2),.017,side * -.20,1);
      s.seam('#59464b', [[.026,-.355,z],[-.010,-.375,z],[-.036,-.390,z]], .0045);
    }
    s.finish();
  }
  for (const { side, hip, knee, foot } of legs) {
    s = sculpt(hip);
    s.shell([[-.57,.150,.152,.013],[-.49,.160,.165,.010],[-.418,.176,.178,-.002],
      [-.248,.180,.184],[.028,.168,.168]], jeans, 22, .068);
    const sign = side;
    s.seam(denimSeam, [[sign * .149,.014,-.058],[sign * .174,-.108,-.038],
      [sign * .175,-.32,-.027],[sign * .158,-.51,-.034]], .007);
    s.seam('#545054',[[sign * .105,-.145,-.143],[sign * .106,-.261,-.157],[sign * .028,-.286,-.177],
      [-sign * .062,-.250,-.172],[-sign * .075,-.150,-.158]], .008);
    s.finish();
    s = sculpt(knee);
    s.shell([[-.442,.118,.128,-.013],[-.377,.129,.143,-.019],[-.303,.143,.151,-.025],
      [-.170,.151,.159,-.020],[-.068,.152,.155,.004],[.024,.152,.159,.010]], jeans, 20, .083);
    s.seam('#38363c', [[sign * .119,-.31,-.096],[sign * .057,-.356,-.140],[-sign * .073,-.372,-.117]], .009);
    s.shell([[-.434,.119,.130,-.013],[-.419,.121,.133,-.015]], '#37353b', 20, .035);
    s.finish();
    s = sculpt(foot);
    s.shell([[-.115,.133,.216,.063],[-.091,.139,.221,.062],[-.047,.138,.214,.057],
      [.014,.113,.177,.040],[.057,.084,.111,-.008]], '#19191d', 20);
    s.shell([[-.115,.135,.217,.063],[-.096,.140,.223,.061]], '#313038', 20);
    for (const turn of [-1, 1]) {
      s.seam('#3f3c43', [[turn * .098,-.056,-.110],[turn * .129,-.040,-.040],
        [turn * .122,-.031,.109],[turn * .088,-.049,.212]], .010);
    }
    for (let lace = 0; lace < 3; lace++) {
      const z = .123 + lace * .027, y = .036 - lace * .012;
      s.seam('#5b565d', [[-.049,y,z],[0,y+.004,z+.008],[.049,y,z]], .007);
    }
    s.finish();
  }
}
