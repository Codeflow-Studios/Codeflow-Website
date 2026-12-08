import { canTownResidentWalk, canWalk, entrance, hiddenAreaAt, playerFloorHeight, solids } from './layout.js';
import { dropWalker, stepRagdoll } from './ragdoll.js';
import { managerSeat } from './backstage-layout.js';
import { createTourManager } from './tour-manager-motion.js';
import { barberFloorAt, barberPatient, hitsBarberDeck } from './barber-layout.js';
import { campingRoutes, hitGroupie } from './camping-layout.js';
import { bookingAgent as agentPosition, hitsVipFloor, vipDeck, vipFloorHeight } from './vip-layout.js';
import { townRoutes } from './town-routes.js';
import { picnicLawns } from './lawns.js';

const routes = [
  [[-4, 16], [4, 16], [4, 21], [-4, 21]],
  [[3, 7], [-4, 7], [-4, 13], [3, 13]],
  [[-5, -18], [4, -18], [4, -8], [-5, -8]],
  [[-13, 12], [-21, 12], [-21, 19], [-13, 19]],
  [[22, 14], [34, 14], [34, 20], [22, 20]],
  [[-30, 16], [-40, 16], [-40, 22], [-30, 22]],
  [[10, 27], [16, 27], [16, 34], [10, 34]],
  [[-6, 35], [5, 35], [5, 29], [-6, 29]],
  [[16, -8], [10, -8], [10, 1], [16, 1]],
  [[-9, -1], [-17, -1], [-17, 5], [-9, 5]],
];

export const paintColors = ['#72ff92', '#ff80db', '#88edff', '#ffe06e'];
export const maxPaintDistance = 23;
export const paintDots = [[0, 0, .14], [-.13, .04, .07], [.12, .11, .065], [.06, -.14, .045], [-.16, -.14, .04]];
const speed = 32;
const flightTime = maxPaintDistance / speed;
const sampleTime = .23 / speed;
const drop = 1.15;
const hitsToFall = 4;
const recoveryDelay = 2;
const fallDuration = .28;
const riseDuration = .36;
export const managerReactionTime = .7;
export const markerGrip = { x: -.35, y: 1.68, z: .37 };
export const maxPaintCapsules = 36;
export const paintballPickup = { x: entrance.x, z: entrance.z - 2.5, radius: 3 };
export function paintballHover(time, reduceMotion) {
  return reduceMotion ? 1.45 : 1.45 + Math.sin(time * 2.8) * .18;
}

export const paintFlashTime = .115;
export const markerTip = { y: .14, z: .72 };
export const limitPaintElevation = elevation => Math.max(-.68, Math.min(.64, elevation));

function launch(player, heading, elevation) {
  const dx = Math.sin(heading), dz = Math.cos(heading);
  const raised = Math.sin(elevation), forward = Math.cos(elevation);
  const length = markerGrip.z + markerTip.z * forward - markerTip.y * raised;
  const height = markerGrip.y + markerTip.y * forward + markerTip.z * raised;
  return {
    originX: player.x + markerGrip.x * dz + length * dx,
    originY: .024 + playerFloorHeight(player) + player.jumpHeight + height,
    originZ: player.z - markerGrip.x * dx + length * dz,
    vx: dx * forward * speed, vy: raised * speed, vz: dz * forward * speed,
    area: hiddenAreaAt(player.x, player.z, player.barberElevation),
  };
}

function placeBall(ball, time, point = ball) {
  point.x = ball.originX + ball.vx * time;
  point.y = ball.originY + ball.vy * time - drop * time * time;
  point.z = ball.originZ + ball.vz * time;
  return point;
}

export function paintTrailStart(ball, point) {
  return placeBall(ball, Math.max(0, ball.age - .094), point);
}

function hitsScenery(point) {
  const { x, y, z } = point;
  return y < .08 || hitsVipFloor(point) || hitsBarberDeck(point) || solids.some(({ left, right, back, front, bottom = 0, top }) =>
    y >= bottom && y < top && x > left && x < right && z > back && z < front);
}

function hitWalker({ x, y, z, area }, walkers) {
  return walkers.find(walker =>
    walker.area === area && !walker.downed && walker.fall === 0 &&
    y < walker.size && (x - walker.x)**2 + (z - walker.z)**2 < .53**2);
}

function hitManager({ x, y, z, area }) {
  if (area !== 'backstage' || y <= .84 || y >= 2.56) return false;
  const radius = y < 2.12 ? .48 : .29;
  return ((x - managerSeat.x) / radius) ** 2 + ((z - managerSeat.z - .15) / .46) ** 2 < 1;
}

function hitBookingAgent({ x, y, z, area }) {
  const height = y - vipDeck.height;
  if (area !== 'vip' || height <= .12 || height >= 2.32) return false;
  const dx = x - agentPosition.x, dz = z - agentPosition.z;
  const side = dx * Math.cos(agentPosition.heading) - dz * Math.sin(agentPosition.heading);
  const forward = dx * Math.sin(agentPosition.heading) + dz * Math.cos(agentPosition.heading);
  const head = height > 1.78;
  const width = head ? .29 : .43, depth = head ? .29 : .33;
  return (side / width) ** 2 + ((forward - (head ? .08 : .02)) / depth) ** 2 < 1;
}

function hitPrAgent({ x, y, z, area }) {
  if (area !== 'barber') return false;
  const dx = x - barberPatient.x, dy = y - barberPatient.y, dz = z - barberPatient.z;
  const head = (dx / .27) ** 2 + ((dy - .20) / .33) ** 2 + (dz / .28) ** 2;
  const chest = ((dx - .42) / .48) ** 2 + ((dy + .23) / .34) ** 2 + (dz / .37) ** 2;
  return head < 1 || chest < 1;
}

export function createPaintball(onHit, reduceMotion = false, security, onSound = () => {}) {
  function walkerOnRoute(route, i, area, start = 0, town = false) {
    const [x, z] = route[start];
    const stop = (start + 1) % route.length;
    return {
      x, z, y: town ? .106 : .066, route, stop, area, town, size: 2.25 + i % 4 * .09,
      outfit: 1 + i % 8, phase: i * 1.9, walking: true, pace: 1.35 + (i % 5) * .18,
      heading: Math.atan2(route[stop][0] - x, route[stop][1] - z),
      paintTime: 0, react: 0, color: paintColors[0], hits: 0, downed: false, fall: 0, doll: null,
    };
  }
  const walkers = [
    ...routes.map((route, i) => walkerOnRoute(route, i, null)),
    ...routes.map((route, i) => walkerOnRoute(route, i + routes.length, null, 2)),
    ...campingRoutes.map((route, i) => walkerOnRoute(route, i + routes.length * 2, 'camping')),
    ...townRoutes.flatMap((route, i) => [
      walkerOnRoute(route, i + 37, null, 0, true),
      walkerOnRoute(route, i + 88, null, 2, true),
    ]),
    ...picnicLawns.flatMap((picnic, index) => [1, 4].map((start, guest) => ({
      ...walkerOnRoute(picnic.route, 124 + index * 2 + guest, null, start, picnic.town),
      picnic,
      lawnPause: 0,
    }))),
  ];
  const canWalkHere = (walker, x, z) => walker.town ? canTownResidentWalk(x, z) :
    hiddenAreaAt(x, z) === walker.area && canWalk(x, z, walker.area !== null);
  const balls = [];
  const bursts = [];
  const capsules = [];
  const flashes = [];
  const manager = { react: 0, paintTime: 0, color: paintColors[0] };
  const tourManager = createTourManager(reduceMotion);
  const bookingAgent = { react: 0, paintTime: 0, color: paintColors[0] };
  const prAgent = { react: 0, paintTime: 0, color: paintColors[0] };
  const groupie = { react: 0, paintTime: 0, color: paintColors[0] };
  const stationary = [manager, bookingAgent, prAgent, groupie];
  const hiddenCharacters = new Map([
    [manager, 'manager'], [tourManager, 'tour'], [bookingAgent, 'booking'],
    [prAgent, 'pr'], [groupie, 'groupie'],
  ]);
  const startingPickup = { ...paintballPickup, dropped: false, heading: -.85, floor: 0, area: null };
  const pickup = { ...startingPickup };
  let cooldown = 0, fired = 0, hits = 0, timeSinceShot = Infinity;

  function resetPickup() {
    Object.assign(pickup, startingPickup);
  }

  function targetAt(trace, travelTime = 0) {
    if (hitManager(trace)) return manager;
    if (tourManager.contains(trace, travelTime)) return tourManager;
    if (hitBookingAgent(trace)) return bookingAgent;
    if (hitPrAgent(trace)) return prAgent;
    if (hitGroupie(trace)) return groupie;
    return security?.hitAt(trace) ?? hitWalker(trace, walkers);
  }

  function preview(player, heading, elevation) {
    const trace = launch(player, heading, elevation);
    const steps = Math.ceil(flightTime / sampleTime);
    for (let i = 0; i <= steps; i++) {
      const travelTime = i * flightTime / steps;
      placeBall(trace, travelTime);
      if (hitsScenery(trace)) {
        trace.y = Math.max(.08, trace.y);
        return trace;
      }
      if (targetAt(trace, travelTime)) {
        trace.onTarget = true;
        return trace;
      }
    }
    return trace;
  }

  function fire(player, heading, elevation) {
    if (cooldown > 0) return;
    const ball = launch(player, heading, elevation);
    ball.age = 0;
    ball.color = paintColors[fired++ % paintColors.length];
    placeBall(ball, 0);
    balls.push(ball);
    flashes.push({ x: ball.x, y: ball.y, z: ball.z, color: ball.color, age: 0, area: ball.area });
    const sideX = -Math.cos(heading), sideZ = Math.sin(heading);
    const scatter = Math.random();
    capsules.push({
      x: player.x + sideX * .54 + Math.sin(heading) * markerGrip.z,
      y: markerGrip.y + playerFloorHeight(player) + player.jumpHeight, z: player.z + sideZ * .54 + Math.cos(heading) * markerGrip.z,
      vx: sideX * (1.45 + scatter * .8), vy: .68 + scatter * .6, vz: sideZ * (1.45 + scatter * .8),
      rotation: heading + scatter, spin: 6 + scatter * 5, age: 0, color: ball.color, grounded: false, area: ball.area,
    });
    if (capsules.length > maxPaintCapsules) capsules.shift();
    timeSinceShot = 0;
    player.markerKick = 0;
    player.heading = heading;
    cooldown = .19;
    onSound('shot', ball);
  }

  function update(player, dt, firing, heading, elevation = 0) {
    cooldown = Math.max(0, cooldown - dt);
    timeSinceShot += dt;
    const recoil = timeSinceShot / .034;
    player.markerKick = recoil < 9 ? recoil * Math.exp(1 - recoil) : 0;
    if (firing) fire(player, heading, elevation);
    tourManager.update(dt);
    for (const stillActor of stationary) {
      stillActor.react = Math.max(0, stillActor.react - dt);
      stillActor.paintTime = Math.max(0, stillActor.paintTime - dt);
    }
    for (const walker of walkers) {
      walker.paintTime = Math.max(0, walker.paintTime - dt);
      walker.react = Math.max(0, walker.react - dt);
      if (walker.downed && timeSinceShot >= recoveryDelay) {
        walker.downed = false;
        walker.hits = 0;
        const { x, z } = walker.doll.points.pelvis;
        if (canWalkHere(walker, x, z)) {
          walker.x = x;
          walker.z = z;
        }
      }
      if (walker.downed && stepRagdoll(walker.doll, dt)) onSound('fall', walker);
      walker.fall = walker.downed
        ? Math.min(1, walker.fall + dt / fallDuration)
        : Math.max(0, walker.fall - dt / riseDuration);
      if (!walker.downed && walker.fall === 0) walker.doll = null;
      if (walker.lawnPause > 0) walker.lawnPause = Math.max(0, walker.lawnPause - dt);
      walker.walking = !walker.downed && walker.fall === 0 && walker.react === 0 && !walker.lawnPause;
      if (!walker.walking) continue;
      const [destX, destZ] = walker.route[walker.stop];
      const dx = destX - walker.x, dz = destZ - walker.z;
      const distance = Math.hypot(dx, dz);
      const step = walker.pace * dt;
      const nextX = distance <= step ? destX : walker.x + dx * step / distance;
      const nextZ = distance <= step ? destZ : walker.z + dz * step / distance;
      if (canWalkHere(walker, nextX, nextZ)) {
        const turn = Math.atan2(dx, dz) - walker.heading;
        walker.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 9));
        walker.x = nextX;
        walker.z = nextZ;
      }
      if (distance <= step || walker.x !== nextX || walker.z !== nextZ) {
        if (walker.picnic && distance <= step && walker.x === destX && walker.z === destZ &&
          (walker.stop === 0 || walker.stop === walker.route.length - 1)) {
          const { x, z } = walker.picnic;
          walker.heading = Math.atan2(x - walker.x, z - walker.z);
          walker.lawnPause = 2.4 + (walker.phase % 3) * .65;
          walker.walking = false;
        }
        walker.stop = (walker.stop + 1) % walker.route.length;
      }
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const ball = balls[i];
      const steps = Math.max(1, Math.ceil(dt / sampleTime));
      for (let step = 0; step <= steps; step++) {
        const time = Math.min(flightTime, ball.age + (step === 0 ? 0 : dt / steps));
        placeBall(ball, time);
        ball.age = time;
        const blocked = hitsScenery(ball);
        const target = blocked ? null : targetAt(ball);
        if (blocked || target) {
          bursts.push({ x: ball.x, y: Math.max(.08, ball.y), z: ball.z,
            color: ball.color, age: 0, area: ball.area, surface: blocked ? .5 : 1 });
          if (target) {
            if (target.security) {
              security.provoke(target, ball.color);
            } else if (target === tourManager) {
              tourManager.hit(ball);
            } else {
              target.color = ball.color;
              target.paintTime = 6;
              if (stationary.includes(target)) {
                target.react = managerReactionTime;
              } else if (++target.hits >= hitsToFall) {
                target.downed = true;
                target.doll = dropWalker(target, ball);
                target.walking = false;
                target.react = 0;
              } else {
                target.react = .42;
              }
            }
            onSound('splat', ball);
            onHit(++hits, { x: ball.x, y: ball.y, z: ball.z, area: ball.area,
              characterId: hiddenCharacters.get(target) });
          }
        }
        if (blocked || target || ball.age >= flightTime) {
          balls.splice(i, 1);
          break;
        }
      }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      bursts[i].age += dt;
      if (bursts[i].age >= .38) bursts.splice(i, 1);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].age += dt;
      if (flashes[i].age >= paintFlashTime) flashes.splice(i, 1);
    }
    for (let i = capsules.length - 1; i >= 0; i--) {
      const capsule = capsules[i];
      capsule.age += dt;
      if (capsule.age >= 6) {
        capsules.splice(i, 1);
        continue;
      }
      if (capsule.grounded) continue;
      capsule.rotation += capsule.spin * dt;
      capsule.vy -= 9.2 * dt;
      const floor = capsule.area === 'barber' ? (barberFloorAt(capsule.x, capsule.z, true) ?? 0) :
        vipFloorHeight(capsule.x, capsule.z);
      const landing = capsule.y >= floor - .016 ? floor + .075 : .075;
      capsule.y += capsule.vy * dt;
      const nextX = capsule.x + capsule.vx * dt, nextZ = capsule.z + capsule.vz * dt;
      if (hitsScenery({ x: nextX, y: Math.max(.08, capsule.y), z: capsule.z })) capsule.vx *= -.43;
      else capsule.x = nextX;
      if (hitsScenery({ x: capsule.x, y: Math.max(.08, capsule.y), z: nextZ })) capsule.vz *= -.43;
      else capsule.z = nextZ;
      if (capsule.y <= landing) {
        capsule.y = landing;
        if (capsule.vy > -1.1) capsule.grounded = true;
        else {
          capsule.vy *= -.36;
          capsule.vx *= .55;
          capsule.vz *= .55;
          capsule.spin *= .57;
        }
      }
    }
  }

  return { walkers, balls, bursts, capsules, flashes, manager, tourManager, bookingAgent, prAgent, groupie, pickup, resetPickup, update, preview };
}
