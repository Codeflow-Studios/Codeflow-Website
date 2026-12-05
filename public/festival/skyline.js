export function addSkyline(THREE, scene, random) {
  const skyline = new THREE.Group();
  skyline.name = 'City skyline';
  scene.add(skyline);

  const city = [
    { z: 185, x: -187, light: '#25263e', shadow: '#1b1b31',
      heights: [17, 26, 22, 38, 34, 20, 28, 43, 40, 25, 30, 48, 23, 36, 20, 32, 29, 15, 25, 18, 30, 14, 32, 27, 35, 20, 28, 40, 21, 19, 28, 35, 22, 31] },
    { z: 150, x: -165, light: '#1c2034', shadow: '#121527',
      heights: [16, 20, 31, 24, 35, 21, 28, 39, 29, 36, 47, 29, 33, 25, 37, 22, 26, 18, 24, 15, 19, 38, 32, 28, 45, 37, 22, 20, 34, 20] },
  ];
  const solids = [], lamps = [];
  const windowTints = ['#74616f', '#4b5571', '#82705e', '#506271'];
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false });

  for (const [layer, row] of city.entries()) {
    let edge = row.x;
    for (const [i, height] of row.heights.entries()) {
      const width = 6.4 + random() * 5.3;
      const depth = 4.5 + random() * 6.5;
      const x = edge + width / 2;
      const z = row.z + (random() - .5) * 9;
      edge += width + 1.4 + random() * 1.75;
      const tint = i % 3 ? row.light : row.shadow;
      solids.push([x, height / 2, z, width, height, depth, tint]);
      solids.push([x, height + .33, z, width + .58, .66, depth + .38, row.shadow]);
      if ((i + layer) % 4 === 1 || height > 42) {
        solids.push([x + width * .09, height + 1.7, z + .55, width * .57, 3.4, depth * .62, tint]);
        if (height > 37) {
          solids.push([x + width * .09, height + 5.5, z + .55, .54, 4.2, .54, row.shadow]);
          lamps.push([x + width * .09, height + 7.7, z + .55, .78, .54, .7, '#ac5f78']);
        }
      }
      const cols = Math.max(2, Math.floor(width / 2.15));
      const spacing = width / cols;
      for (let y = height - 2.2; y > 5.2; y -= 3.3) {
        for (let col = 0; col < cols; col++) {
          const lit = random();
          if (lit < .49 || (layer === 0 && lit < .67)) continue;
          const windowColor = windowTints[Math.floor(random() * windowTints.length)];
          const column = x + (col + .5 - cols / 2) * spacing;
          lamps.push([column, y, z - depth / 2 - .025, spacing * .47, 1.01, .045, windowColor]);
        }
      }
    }
  }

  for (const [name, parts] of [['Buildings', solids], ['City windows', lamps]]) {
    const mesh = new THREE.InstancedMesh(cube, material, parts.length * 4);
    mesh.name = name;
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI / 2;
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      const height = [1, .83, 1.15, .95][side];
      pose.rotation.y = yaw;
      parts.forEach(([x, y, z, sx, sy, sz, tint], index) => {
        pose.position.set(x * cos + z * sin, y * height, z * cos - x * sin);
        pose.scale.set(sx, sy * height, sz);
        pose.updateMatrix();
        mesh.setMatrixAt(side * parts.length + index, pose.matrix);
        mesh.setColorAt(side * parts.length + index, color.set(tint));
      });
    }
    skyline.add(mesh);
  }
  return skyline;
}
