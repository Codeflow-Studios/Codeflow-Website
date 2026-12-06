import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../public/festival/vendor/three.module.min.js';
import { canTownResidentWalk, canWalk, canWalkBetween, clearOfTravelRoutes, inTown, mainGate, movePlayer } from '../public/festival/layout.js';
import { campingGate } from '../public/festival/camping-layout.js';
import { parkingGate } from '../public/festival/parking-layout.js';
import { addLawnDetails, flowerPatches, picnicLawns } from '../public/festival/lawns.js';
import { createPaintball } from '../public/festival/paintball.js';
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

test('flowers and plants fill festival lawns and town parks without covering travel routes', () => {
  const scene = new THREE.Scene();
  addLawnDetails(THREE, scene);
  scene.updateMatrixWorld(true);
  assert.ok(flowerPatches.filter(patch => inTown(patch.x, patch.z)).length >= 24);
  assert.ok(flowerPatches.filter(patch => !inTown(patch.x, patch.z)).length >= 12);
  assert.equal(scene.getObjectByName('Wildflowers').count, flowerPatches.length * 14);
  assert.equal(scene.getObjectByName('Picnic blankets').count, picnicLawns.length);

  const matrix = new THREE.Matrix4();
  const footprint = new THREE.Box3();
  const center = new THREE.Vector3();
  scene.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      footprint.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.premultiply(mesh.matrixWorld));
      footprint.getCenter(center);
      const radius = Math.max(footprint.max.x - center.x, footprint.max.z - center.z);
      assert.ok(clearOfTravelRoutes(center.x, center.z, radius), mesh.name + ' crosses a route');
    }
  });
});

test('picnic visitors move, stop to gather, and leave again across clear grass', () => {
  const game = createPaintball(() => {});
  const visitors = game.walkers.filter(walker => walker.picnic);
  assert.equal(visitors.length, picnicLawns.length * 2);
  for (const { route, town } of picnicLawns) {
    route.forEach(([x, z], i) => {
      const [nextX, nextZ] = route[(i + 1) % route.length];
      if (town) {
        for (let step = 0; step <= 20; step++) {
          assert.ok(canTownResidentWalk(x + (nextX - x) * step / 20, z + (nextZ - z) * step / 20));
        }
      } else assert.ok(canWalkBetween({ x, z }, { x: nextX, z: nextZ }, false));
    });
  }
  const paused = new Set(), resumed = new Set();
  for (let frame = 0; frame < 60 * 35; frame++) {
    game.update({}, 1 / 60, false, 0);
    for (const actor of visitors) {
      assert.ok(clearOfTravelRoutes(actor.x, actor.z, .32));
      if (actor.lawnPause > 0) {
        assert.equal(actor.walking, false);
        paused.add(actor);
      } else if (actor.walking && paused.has(actor)) resumed.add(actor);
    }
  }
  assert.equal(resumed.size, visitors.length);
});

test('the city gate blocks player movement while the parking and camping passages stay open', () => {
  const { z } = mainGate;
  const x = (mainGate.left + mainGate.right) / 2;
  assert.ok(canTownResidentWalk(x, z + 1.5));
  for (const hiddenAreas of [false, true]) {
    const player = { x, z: z - 1.5 };
    assert.ok(canWalk(player.x, player.z, hiddenAreas));
    assert.equal(canWalkBetween(player, { x, z: z + 1.5 }, hiddenAreas), false);
    for (let step = 0; step < 20; step++) movePlayer(player, x, player.z + .16, hiddenAreas);
    assert.ok(player.z < z);
    for (const [cityX, cityZ] of [[-60, -26], [60, 12], [0, -50], [24, 76]]) {
      assert.equal(canWalk(cityX, cityZ, hiddenAreas), false);
    }
  }
  for (const [gate, gateZ] of [[parkingGate, z], [campingGate, campingGate.z]]) {
    const x = (gate.left + gate.right) / 2;
    assert.ok(canWalkBetween({ x, z: gateZ - 1.5 }, { x, z: gateZ + 1.5 }, true));
  }
});
