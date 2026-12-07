export const constructionFenceHeight = 2;
export const constructionFencePanelWidth = 3.5;

function windscreenTexture(THREE) {
  const width = 128, height = 72;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const edge = Math.min(x, width - x - 1, y, height - y - 1);
    const weave = ((x * 53 + y * 97 + x * y * 13) % 17) - 8;
    const folds = 8 * Math.sin(x * .085 + y * .21) + 4 * Math.cos(x * .37 - y * .31);
    const weld = (x % 8 === 0 || y % 13 === 0) ? -6 : 0;
    const value = Math.round((edge < 3 ? 105 : 76) + weave + folds + weld);
    const offset = (y * width + x) * 4;
    pixels.set([value, value + 2, value + 7, 255], offset);
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function addConstructionFence(THREE, parent, runs, { name, covered = false }) {
  const baseHeight = .13, lowerRail = .20, upperRail = constructionFenceHeight - .07;
  const frame = [], feet = [], mesh = [], screens = [];
  const transform = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  function tube(parts, x, y, z, endX, endY, endZ, diameter) {
    direction.set(endX - x, endY - y, endZ - z);
    transform.position.set((x + endX) / 2, (y + endY) / 2, (z + endZ) / 2);
    transform.scale.set(diameter, direction.length(), diameter);
    transform.quaternion.setFromUnitVectors(up, direction.normalize());
    transform.updateMatrix();
    parts.push(transform.matrix.clone());
  }

  function part(parts, x, y, z, width, height, depth, yaw) {
    transform.position.set(x, y, z);
    transform.rotation.set(0, yaw, 0);
    transform.scale.set(width, height, depth);
    transform.updateMatrix();
    parts.push(transform.matrix.clone());
  }

  for (const [x, z, endX, endZ] of runs) {
    const length = Math.hypot(endX - x, endZ - z);
    const count = Math.ceil(length / constructionFencePanelWidth);
    const width = length / count;
    const dx = (endX - x) / length, dz = (endZ - z) / length;
    const yaw = Math.atan2(-dz, dx);

    for (let index = 0; index <= count; index++) {
      const step = index * width;
      part(feet, x + dx * step, baseHeight / 2, z + dz * step, .31, baseHeight, .48, yaw);
    }
    for (let index = 0; index < count; index++) {
      const start = index * width + .043;
      const finish = (index + 1) * width - .043;
      const ax = x + dx * start, az = z + dz * start;
      const bx = x + dx * finish, bz = z + dz * finish;
      tube(frame, ax, .085, az, ax, constructionFenceHeight, az, .055);
      tube(frame, bx, .085, bz, bx, constructionFenceHeight, bz, .055);
      for (const y of [lowerRail, upperRail]) tube(frame, ax, y, az, bx, y, bz, .05);

      if (covered) {
        part(screens, (ax + bx) / 2, (lowerRail + upperRail) / 2, (az + bz) / 2,
          finish - start, upperRail - lowerRail, 1, yaw);
      } else {
        const columns = Math.ceil((finish - start) / .145);
        for (let col = 1; col < columns; col++) {
          const d = start + (finish - start) * col / columns;
          tube(mesh, x + dx * d, lowerRail, z + dz * d, x + dx * d, upperRail, z + dz * d, .017);
        }
        for (let row = 1; row < 7; row++) {
          const y = lowerRail + (upperRail - lowerRail) * row / 7;
          tube(mesh, ax, y, az, bx, y, bz, .016);
        }
      }
    }
  }

  const fence = new THREE.Group();
  fence.name = name;
  parent.add(fence);
  const tubeShape = new THREE.CylinderGeometry(.5, .5, 1, 6);
  const metal = new THREE.MeshStandardMaterial({ color: '#9299a1', metalness: .48, roughness: .56 });
  function addBatch(geometry, material, matrices, name) {
    const batch = new THREE.InstancedMesh(geometry, material, matrices.length);
    batch.name = name;
    matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
    fence.add(batch);
  }
  addBatch(tubeShape, metal, frame, 'Galvanised frame');
  addBatch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#353640', roughness: .96 }), feet, 'Fence feet');
  if (covered) {
    const fabric = new THREE.MeshStandardMaterial({ map: windscreenTexture(THREE), roughness: .97,
      side: THREE.DoubleSide, emissive: '#292733', emissiveIntensity: .16 });
    addBatch(new THREE.PlaneGeometry(1, 1), fabric, screens, 'Dark privacy screens');
  } else addBatch(tubeShape, metal, mesh, 'Welded wire grid');
}
