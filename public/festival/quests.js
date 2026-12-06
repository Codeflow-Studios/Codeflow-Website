import { managerSeat } from './backstage-layout.js';
import { barberDeck, barberPatient } from './barber-layout.js';
import { groupieTent } from './camping-layout.js';
import { hiddenAreaAt, playerFloorHeight } from './layout.js';
import { tourManagerAnchor } from './parking-layout.js';
import { bookingAgent, vipDeck } from './vip-layout.js';

const discoveryDistance = 8;
const messageDuration = 4500;
const storageKey = 'skumic.festival.quests';
const bonusNoticeKey = 'skumic.festival.questBonusNotice';
const hiddenQuests = [
  { id: 'manager', name: 'Manager', area: 'backstage', point: { ...managerSeat, y: 1.58 } },
  { id: 'tour', name: 'Tourmanager', area: 'parking' },
  { id: 'booking', name: 'Bookingsagent', area: 'vip', point: { ...bookingAgent, y: vipDeck.height + 1.25 } },
  { id: 'pr', name: 'PR-agent', area: 'barber', point: barberPatient },
  { id: 'digital', name: 'Head of Digital' },
  { id: 'groupie', name: 'Groupie', area: 'camping', point: { ...groupieTent, y: .42 } },
];
const quests = [...hiddenQuests, { id: 'magic', name: 'Magic', label: 'Gebruik Magic' }];

function tourPosition({ pitch, roll }) {
  // The lower body is the closest part of the hanging character to the player.
  const y = -2.14, z = .18;
  return {
    x: tourManagerAnchor.x - y * Math.sin(roll),
    y: tourManagerAnchor.y + y * Math.cos(roll) * Math.cos(pitch) - z * Math.sin(pitch),
    z: tourManagerAnchor.z + y * Math.cos(roll) * Math.sin(pitch) + z * Math.cos(pitch),
  };
}

export function createQuests(list, notification, claimBonus, sound) {
  let previous, notified;
  try {
    previous = JSON.parse(localStorage.getItem(storageKey));
    notified = localStorage.getItem(bonusNoticeKey) === '1';
  } catch { /* Progress still works for this visit. */ }
  const found = new Set(Array.isArray(previous) ? previous : []);
  const rows = new Map();
  for (const { id, name, label } of quests) {
    const row = document.createElement('li');
    const square = document.createElement('span');
    square.className = 'quest-square';
    square.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = label ?? ('Vind de ' + (name === 'PR-agent' ? name : name.toLowerCase()));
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

  function partyHorn() {
    const audio = sound?.context;
    if (!sound?.active || audio?.state !== 'running') return;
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
    horn.connect(reed).connect(volume).connect(sound.output);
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
    const { message, finale } = queue.shift();
    notification.textContent = message;
    notification.classList.toggle('quest-finale', Boolean(finale));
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
    const quest = quests.find(entry => entry.id === id);
    if (!quest || found.has(id)) return;
    found.add(id);
    completeRow(id);
    try { localStorage.setItem(storageKey, JSON.stringify([...found])); } catch { /* Progress still works for this visit. */ }
    queue.push({ message: id === 'magic' ? 'Magic gebruikt!' : quest.name + ' gevonden!' });
    if (id === 'magic' && notified && hiddenQuests.every(quest => found.has(quest.id))) {
      queue.push({ message: 'Alle quests voltooid!', finale: true });
    }
    syncBonus();
    if (!announcing) announce();
  }

  function update(player, tourPose) {
    const area = hiddenAreaAt(player.x, player.z, player.barberElevation);
    if (!area || (area === 'barber' && player.barberElevation < barberDeck.height)) return;
    const y = playerFloorHeight(player) + player.jumpHeight + 1.15;
    for (const quest of hiddenQuests) {
      if (quest.area !== area || found.has(quest.id)) continue;
      const point = quest.point ?? tourPosition(tourPose);
      if (Math.hypot(player.x - point.x, y - point.y, player.z - point.z) <= discoveryDistance) discover(quest.id);
    }
  }

  function syncBonus() {
    const completed = hiddenQuests.map(quest => quest.id);
    if (!completed.every(id => found.has(id))) return;
    void claimBonus(completed);
    if (notified) return;
    notified = true;
    try { localStorage.setItem(bonusNoticeKey, '1'); } catch { /* The celebration still plays. */ }
    queue.push(
      { message: found.has('magic') ? 'Alle quests voltooid!' : 'Alle verborgen personages gevonden!', finale: true },
      { message: '+10% bonus op alle minigames', finale: true },
    );
    if (!announcing) announce();
  }

  return { update, discover, syncBonus };
}
