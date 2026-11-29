// Keep the cutout in front of the neck and shoulders from either side of the model.
// Leave depth testing on so nearby scenery can still hide it.
export function foregroundPortrait(THREE, sprite, distance) {
  const anchor = sprite.position.clone();
  const viewpoint = new THREE.Vector3();
  return camera => {
    camera.getWorldPosition(viewpoint);
    sprite.parent.worldToLocal(viewpoint);
    sprite.position.copy(viewpoint).sub(anchor).normalize().multiplyScalar(distance).add(anchor);
  };
}
