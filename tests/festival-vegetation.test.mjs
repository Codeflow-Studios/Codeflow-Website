import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../public/festival/vendor/three.module.min.js';
import { clearOfTravelRoutes } from '../public/festival/layout.js';
import { addScenery } from '../public/festival/scenery.js';
import { addSurroundings } from '../public/festival/surroundings.js';

test('rendered deciduous and park canopies stay off roads and paths', () => {
  const documentBefore = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const scene = new THREE.Scene();
  const noDraw = () => {};
  const context = {
    fillRect: noDraw, strokeRect: noDraw, fillText: noDraw, beginPath: noDraw,
    moveTo: noDraw, lineTo: noDraw, stroke: noDraw,
    save: noDraw, translate: noDraw, rotate: noDraw, restore: noDraw,
  };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => ({ getContext: () => context }),
  } });
  try {
    addScenery(THREE, scene, false);
    addSurroundings(THREE, scene, () => .5);
  } finally {
    if (documentBefore) Object.defineProperty(globalThis, 'document', documentBefore);
    else delete globalThis.document;
  }

  const labels = new Map([
    ['Deciduous canopy', 0], ['Deciduous trunk', 0], ['Park foliage', 0], ['Park trees', 0],
    ['Woodland beyond the city', 0], ['Outer tree trunks', 0],
  ]);
  const matrix = new THREE.Matrix4();
  const center = new THREE.Vector3();
  const scale = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse(mesh => {
    const label = mesh.geometry?.name || mesh.name;
    if (!mesh.isInstancedMesh || !labels.has(label)) return;
    labels.set(label, labels.get(label) + mesh.count);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      matrix.premultiply(mesh.matrixWorld);
      center.setFromMatrixPosition(matrix);
      scale.setFromMatrixScale(matrix);
      const radius = Math.max(scale.x, scale.z) / 2;
      assert.ok(clearOfTravelRoutes(center.x, center.z, radius), `${label} crosses a route at ${center.x}, ${center.z}`);
    }
  });
  for (const [label, count] of labels) assert.ok(count > 0, label + ' must still render');
});
