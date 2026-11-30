import * as THREE from './vendor/three.module.min.js';

const messageDuration = 4500;
const storageKey = 'skumic.festival.quests';
const quests = [
  { id: 'manager', name: 'Manager', model: 'Seated manager' },
  { id: 'tour', name: 'Tourmanager', model: 'Tourmanager' },
  { id: 'booking', name: 'Bookingsagent', model: 'VIP bookingsagent' },
  { id: 'pr', name: 'PR-agent', model: 'PR-agent' },
  { id: 'digital', name: 'Head of Digital', model: 'Head of Digital' },
  { id: 'groupie', name: 'Groupie', model: 'GROUPIE' },
];

function writesDepth(material) {
  return material?.visible && material.depthWrite && material.opacity > 0;
}

function isVisibleSurface(object) {
  return (object.isMesh || object.isSprite) && (Array.isArray(object.material)
    ? object.material.some(writesDepth) : writesDepth(object.material));
}

export function createQuestSight(scene, camera) {
  const targets = new Map(quests.flatMap(({ id, model }) => {
    const target = scene.getObjectByName(model);
    return target ? [[target, id]] : [];
  }));
  const ray = new THREE.Raycaster();
  const aim = new THREE.Vector2();
  const meshes = [];
  const hits = [];
  const alphaMasks = new WeakMap();
  const texturePoint = new THREE.Vector2();

  function collect(object) {
    if (isVisibleSurface(object)) meshes.push(object);
  }

  function visibleHit({ object, face, uv }) {
    const material = Array.isArray(object.material) ? object.material[face?.materialIndex] : object.material;
    if (!writesDepth(material)) return false;
    const texture = material.map;
    const image = texture?.image;
    if (!material.alphaTest || !image?.width || !image.height || !uv) return true;

    // Portrait billboards have transparent pixels around the person.
    if (!alphaMasks.has(image)) {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      let pixels;
      try {
        ctx.drawImage(image, 0, 0);
        pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      } catch { /* Unreadable textures still have their geometric hit surface. */ }
      alphaMasks.set(image, pixels);
    }
    const pixels = alphaMasks.get(image);
    if (!pixels) return true;
    texture.transformUv(texturePoint.copy(uv));
    const x = Math.min(image.width - 1, Math.floor(texturePoint.x * image.width));
    const y = Math.min(image.height - 1, Math.floor(texturePoint.y * image.height));
    return material.opacity * pixels[(y * image.width + x) * 4 + 3] / 255 >= material.alphaTest;
  }

  return function sight(x, y, isPending) {
    meshes.length = 0;
    for (const [target, id] of targets) {
      if (!isPending(id)) continue;
      let ancestor = target.parent;
      while (ancestor?.visible) ancestor = ancestor.parent;
      if (!ancestor) target.traverseVisible(collect);
    }
    if (!meshes.length) return;

    ray.setFromCamera(aim.set(x, y), camera);
    ray.near = camera.near;
    ray.far = camera.far;
    hits.length = 0;
    const targetHit = ray.intersectObjects(meshes, false, hits).find(visibleHit);
    if (!targetHit) return;

    // Look for depth-writing scenery and characters between the camera and the quest mesh.
    meshes.length = 0;
    scene.traverseVisible(collect);
    hits.length = 0;
    ray.far = targetHit.distance;
    const first = ray.intersectObjects(meshes, false, hits).find(visibleHit);
    if (first && first.distance < targetHit.distance) return;

    for (let object = targetHit.object; object; object = object.parent) {
      if (targets.has(object)) return targets.get(object);
    }
  };
}

export function createQuests(list, notification) {
  let previous;
  try { previous = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Progress still works for this visit. */ }
  const found = new Set(Array.isArray(previous) ? previous : []);
  const rows = new Map();
  for (const { id, name } of quests) {
    const row = document.createElement('li');
    const square = document.createElement('span');
    square.className = 'quest-square';
    square.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = 'Vind de ' + (name === 'PR-agent' ? name : name.toLowerCase());
    row.append(square, text);
    list.append(row);
    rows.set(id, { row, text });
    if (found.has(id)) completeRow(id);
  }

  function completeRow(id) {
    const { row, text } = rows.get(id);
    row.classList.add('quest-complete');
    row.setAttribute('aria-label', text.textContent + ' · voltooid');
  }

  let audio;
  const activationEvents = ['pointerdown', 'pointerup', 'keydown'];
  function unlockAudio() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audio ??= new Audio();
      if (audio.state === 'running') {
        for (const event of activationEvents) removeEventListener(event, unlockAudio, true);
        return;
      }
      audio.resume().catch(() => {});
    } catch { /* The discovery is also announced on screen. */ }
  }
  for (const event of activationEvents) addEventListener(event, unlockAudio, true);

  function partyHorn() {
    if (audio?.state !== 'running') return;
    const start = audio.currentTime;
    const horn = audio.createOscillator(), reed = audio.createBiquadFilter(), volume = audio.createGain();
    horn.type = 'sawtooth';
    horn.frequency.setValueAtTime(385, start);
    horn.frequency.exponentialRampToValueAtTime(645, start + .08);
    horn.frequency.setValueAtTime(645, start + .23);
    horn.frequency.exponentialRampToValueAtTime(480, start + .38);
    reed.type = 'bandpass';
    reed.frequency.value = 1290;
    reed.Q.value = .9;
    volume.gain.setValueAtTime(.001, start);
    volume.gain.exponentialRampToValueAtTime(.19, start + .043);
    volume.gain.exponentialRampToValueAtTime(.13, start + .27);
    volume.gain.exponentialRampToValueAtTime(.001, start + .44);
    horn.connect(reed).connect(volume).connect(audio.destination);
    horn.start(start);
    horn.stop(start + .45);
  }

  const queue = [];
  let announcing = false;
  function announce() {
    if (!queue.length) {
      announcing = false;
      return;
    }
    announcing = true;
    notification.hidden = false;
    notification.textContent = queue.shift() + ' gevonden!';
    notification.classList.remove('quest-reveal');
    void notification.offsetWidth;
    notification.classList.add('quest-reveal');
    partyHorn();
    setTimeout(() => {
      notification.hidden = true;
      notification.textContent = '';
      announce();
    }, messageDuration);
  }

  function discover(id) {
    if (found.has(id)) return;
    found.add(id);
    completeRow(id);
    try { localStorage.setItem(storageKey, JSON.stringify([...found])); } catch { /* Progress still works for this visit. */ }
    queue.push(quests.find(quest => quest.id === id).name);
    if (!announcing) announce();
  }

  return { discover, isPending: id => !found.has(id) };
}
