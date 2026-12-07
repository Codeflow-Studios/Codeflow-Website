import { barServingTime, barSides, benches, drinkAnimationTime, drinkLift, drinkPickupTime, retchDuration, sicknessPose, festivalBar, festivalFences, grounds, inTown, lanterns, mainGateFence, paths, sideStands, stagePad, trees, venues } from './layout.js';
import { merchCanopy, merchFoot, merchNeonPower, merchStand } from './merch-layout.js';
import { drawMarquee } from './stage-murals.js';
import { markerGrip, markerTip, paintballHover, paintDots, paintFlashTime, paintTrailStart } from './paintball.js';
import { createFlatArtistSprites, createFlatWalkerSprites } from './characters.js';
import { makeFestivalSurfaceCanvas } from './terrain.js';
import { festivalLights, puddles } from './ground-light.js';
import { cityBlocks, parkFixtures, sidewalkWidth, streets, townBounds, townBuildings, townCrossings, townFurniture } from './surroundings.js';
import { dollLimbs } from './ragdoll.js';
import { flowerPatches, picnicLawns } from './lawns.js';
import { constructionFencePanelWidth } from './construction-fence.js';

const { dark, purple, pink, yellow } = festivalLights;
const cityParkFixtures = new Map(cityBlocks.filter(block => block.type === 'park').map(block => [block, parkFixtures(block)]));

export function createFlatWorld(container, paintball, service, security) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);
  let width = 1;
  let height = 1;
  let scale = 1;
  let centerX = 0;
  let centerZ = 0;
  let firstFrame = true;
  let ratio = 1;
  const covers = venues.map(venue => drawMarquee(venue.id));
  const artists = createFlatArtistSprites();
  const festivalWalkers = paintball.walkers.filter(walker => walker.area === null);
  const walkers = createFlatWalkerSprites(festivalWalkers);
  function surface(kind, metres, shade) {
    const tile = makeFestivalSurfaceCanvas(kind);
    const tileContext = tile.getContext('2d');
    tileContext.fillStyle = shade;
    tileContext.fillRect(0, 0, tile.width, tile.height);
    const pattern = ctx.createPattern(tile,'repeat');
    pattern.setTransform(new DOMMatrix().scale(metres/tile.width));
    return pattern;
  }
  const grass = surface('grass', 9, `${dark}99`);
  const gravel = surface('earth', 7.5, `${purple}73`);
  const deck = surface('deck', 5, `${dark}80`);
  canvas.style.imageRendering = 'auto';

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    ratio = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(900_000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.imageSmoothingEnabled = false;
    scale = height / (width < height ? 77 : 108);
  }

  function project(x, _y, z) {
    return { x: width / 2 + (x - centerX) * scale, y: height / 2 + (z - centerZ) * scale };
  }

  function projectPaint(x, y, z) {
    return project(x, 0, z - y * 1.3);
  }

  function rectangle(x, z, w, d, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, z - d / 2, w, d);
  }

  function disc(x, z, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, z, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function lightPool(x,z,r,color,strength) {
    const glow = ctx.createRadialGradient(x,z,0,x,z,r);
    glow.addColorStop(0,color);
    glow.addColorStop(1,'#0000');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength;
    disc(x,z,r,glow);
    ctx.restore();
  }

  function frame(player, elapsed, time, marked, nearby) {
    const compact = width < height;
    const town = inTown(player.x, player.z);
    const targetX = player.x * (town ? 1 : compact ? .92 : .29);
    const targetZ = compact ? player.z - 7 : town ? player.z : player.z * .19 - 2;
    const follow = firstFrame ? 1 : 1 - Math.exp(-elapsed * 10);
    centerX += (targetX - centerX) * follow;
    centerZ += (targetZ - centerZ) * follow;
    firstFrame = false;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width / 2 - centerX * scale, height / 2 - centerZ * scale);
    ctx.scale(scale, scale);
    rectangle(centerX, centerZ, width / scale, height / scale, '#151c25');
    for (const [x, z, roadWidth, roadDepth] of streets) {
      rectangle(x, z, roadWidth + sidewalkWidth * 2, roadDepth + sidewalkWidth * 2, '#535064');
    }
    for (const [x, z, roadWidth, roadDepth] of streets) {
      rectangle(x, z, roadWidth, roadDepth, '#34384c');
    }
    for (const [x, z, roadWidth] of townCrossings) {
      for (let stripe = -2; stripe <= 2; stripe++) rectangle(x + stripe * .60, z, .28, roadWidth - .9, '#b4afab');
    }
    for (const block of cityBlocks) {
      const { x, z, w, d, type } = block;
      rectangle(x, z, w, d, type === 'park' ? '#284439' : '#3f394e');
      if (type === 'park') {
        rectangle(x, z, w - .8, 1.5, '#817266');
        rectangle(x, z, 1.5, d - .8, '#817266');
        const { fountain, benches, trees: parkTrees } = cityParkFixtures.get(block);
        disc(x, z, fountain.radius, '#568599');
        for (const tree of parkTrees) disc(tree.x, tree.z, tree.size * .5, '#4b6e5c');
        for (const bench of benches) rectangle(bench.x, bench.z, bench.length, .66, '#9d655e');
      }
    }
    for (const { x, z, width, depth } of townBuildings) rectangle(x, z, width, depth, '#70617e');
    for (const { x, z, width, depth, paint } of townFurniture) rectangle(x, z, width, depth, paint);
    for (const edge of [townBounds.minX, townBounds.maxX]) rectangle(edge, 0, 1, 261, '#797589');
    for (const edge of [townBounds.minZ, townBounds.maxZ]) rectangle(0, edge, 261, 1, '#797589');
    ctx.fillStyle = grass;
    ctx.beginPath();
    ctx.roundRect(grounds.minX, grounds.minZ, grounds.maxX - grounds.minX, grounds.maxZ - grounds.minZ, 1);
    ctx.fill();
    for (const path of paths) {
      ctx.fillStyle = gravel;
      ctx.beginPath();
      ctx.roundRect(path.x-path.width/2,path.z-path.depth/2,path.width,path.depth,Math.min(1.3,path.width/4,path.depth/4));
      ctx.fill();
    }
    for (const run of [...festivalFences, mainGateFence]) {
      const [x, z, endX, endZ] = run;
      const panels = Math.ceil(Math.hypot(endX - x, endZ - z) / constructionFencePanelWidth);
      const thickness = run === mainGateFence ? .18 : .35;
      rectangle((x + endX) / 2, (z + endZ) / 2, Math.abs(x - endX) + thickness, Math.abs(z - endZ) + thickness,
        run === mainGateFence ? '#89949f' : '#555866');
      for (let i = 0; i <= panels; i++) {
        const ratio = i / panels;
        disc(x + (endX - x) * ratio, z + (endZ - z) * ratio, .19, '#a7aeb7');
      }
    }
    const lawnInView = ({ x, z }) => Math.abs(x - centerX) < width / scale / 2 + 2 &&
      Math.abs(z - centerZ) < height / scale / 2 + 2;
    for (const patch of flowerPatches) {
      if (!lawnInView(patch)) continue;
      disc(patch.x, patch.z, patch.radius, '#46694e');
      for (const flower of patch.flowers) disc(flower.x, flower.z, .14, flower.color);
    }
    for (const picnic of picnicLawns) {
      if (!lawnInView(picnic)) continue;
      const { x, z, color } = picnic;
      rectangle(x, z, 2.18, 1.53, color);
      for (const stripe of [-.61, -.49, .49, .61]) rectangle(x, z + stripe, 2.13, .07, '#ebd4b8');
      rectangle(x + .59, z, .39, .29, '#dfb180');
      disc(x - .66, z, .12, '#ffd296');
    }
    for (const pool of puddles) {
      ctx.save();
      ctx.translate(pool.x,pool.z);
      ctx.rotate(-pool.angle);
      ctx.scale(pool.width*.5,pool.depth*.5);
      const sheen = ctx.createLinearGradient(-1,0,1,0);
      sheen.addColorStop(0,purple);
      sheen.addColorStop(.48,pool.tint);
      sheen.addColorStop(1,dark);
      ctx.globalAlpha = .40;
      disc(0,0,1,sheen);
      ctx.restore();
    }
    for (const zone of venues) lightPool(zone.doorX,zone.doorZ,9,pink,.32);
    for (const [x,z] of lanterns) lightPool(x,z,6,yellow,.28);
    for (const [x, z, size] of trees) {
      disc(x + .4, z + .43, size * .38, '#223231');
      rectangle(x, z + .5, .65, size * .74, '#523f4a');
      for (let tier = 0; tier < 3; tier++) {
        const span = size * (.78 - tier * .17);
        const top = z - tier * .74;
        rectangle(x, top, span, 1.2, '#233244');
        rectangle(x - .15, top - .48, span * .70, 1, '#30475a');
        rectangle(x - .32, top - .85, span * .39, .65, '#486377');
      }
    }
    for (const [x, z] of benches) rectangle(x, z, 3.4, 1.5, '#9b7668');
    for (const [x, z] of lanterns) {
      disc(x, z, 2.0, `${yellow}29`);
      disc(x, z, .4, yellow);
    }
    for (const stand of sideStands) {
      if (stand === merchStand) continue;
      rectangle(stand.x, stand.z, stand.width, stand.depth, '#3b3449');
      for (let i = 0; i < 7; i++) {
        rectangle(stand.x - stand.width / 2 + (i + .5) * stand.width / 7, stand.z - .45,
          stand.width / 7, stand.depth - .72, i % 2 ? '#efe1bd' : stand.color);
      }
    }
    const merch = merchStand;
    const neon = merchNeonPower(time, reduceMotion.matches);
    lightPool(merch.x, merch.z - .86, 7.6, '#f964cb64', neon);
    rectangle(merch.x, merch.z, merchCanopy.width, merchCanopy.depth, '#4f3b61');
    rectangle(merch.x, merch.z - .10, merchCanopy.width - .32, merchCanopy.depth - .42, '#272034');
    rectangle(merch.x, merch.z - merchCanopy.depth / 2 + .19, merchCanopy.width - .21, .13, '#fa8bd3');
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      disc(merch.x + side * merchFoot.x, merch.z + end * merchFoot.z, .31, '#c7a18c');
    }
    ctx.save();
    ctx.globalAlpha = neon;
    ctx.fillStyle = '#ffb5e7';
    ctx.font = '700 1.65px "Pixelify Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Skumic', merch.x, merch.z + .06);
    ctx.restore();

    const bar = festivalBar;
    rectangle(bar.x, bar.z, bar.width + .7, bar.depth + .7, deck);
    rectangle(bar.x, bar.z, bar.width, bar.depth, '#8eac9f');
    rectangle(bar.x, bar.z, bar.width - 1.21, bar.depth - 1.21, '#313544');
    rectangle(bar.x, bar.z, 4.5, 1.04, '#97705d');
    for (const side of barSides) {
      const { normalX: dx, normalZ: dz, offset, direction } = side;
      const reach = (dx ? bar.width : bar.depth) / 2;
      const wx = bar.x + dz * offset + dx * (reach - 1.03);
      const wz = bar.z + dx * offset + dz * (reach - 1.03);
      disc(wx, wz, .28, '#ddad8f');
      const elapsed = time - service.started;
      const active = direction === service.side && elapsed < barServingTime + 2;
      const move = reduceMotion.matches ? 0 : .13 * Math.sin(time * (active ? 9 : 3.6));
      disc(wx + dx * (.48 + move), wz + dz * (.48 + move), .15, '#ffe1ad');
    }

    for (const [i, zone] of venues.entries()) {
      rectangle(zone.x+.5,zone.z+.7,zone.width+.4,zone.depth+.55,'#17162ca8');
      rectangle(zone.x, zone.z, zone.width, zone.depth, zone.color);
      rectangle(zone.x, zone.z, zone.width - .55, zone.depth - .55, deck);
      const image = covers[i];
      ctx.drawImage(image, zone.x - zone.width * .41, zone.z - zone.depth * .36, zone.width * .82, zone.depth * .67);
      for (const dx of [-stagePad.halfWidth, stagePad.halfWidth]) {
        rectangle(zone.doorX + dx, zone.doorZ, .14, stagePad.halfDepth * 2, '#fff28b');
        rectangle(zone.doorX + dx * .81, zone.doorZ + stagePad.halfDepth, .92, .14, '#fff28b');
      }
    }
    const gate = nearby || marked;
    if (gate) {
      disc(gate.doorX, gate.doorZ, 1.55, gate.color);
      disc(gate.doorX, gate.doorZ, 1.34, '#645a56');
    }

    for (const capsule of paintball.capsules) {
      const fade = Math.min(1, (6 - capsule.age) * 2);
      ctx.save();
      ctx.translate(capsule.x, capsule.z - capsule.y * 1.3);
      ctx.rotate(capsule.rotation);
      rectangle(-.15 * fade, -.07 * fade, .30 * fade, .14 * fade, capsule.color);
      ctx.restore();
    }
    if (player.artist && !player.hasPaintball) {
      const marker = paintball.pickup;
      lightPool(marker.x, marker.z, 2.1, '#fa2d82', .58);
      const y = marker.dropped ? .18 : paintballHover(time, reduceMotion.matches);
      ctx.save();
      ctx.translate(marker.x, marker.z - y * 1.3);
      ctx.rotate(reduceMotion.matches ? -.45 : -.45 + .23 * Math.sin(time * 2));
      ctx.scale(1.4, 1.4);
      drawMarkerSprite(1.13);
      ctx.restore();
    }
    const actors = [...festivalWalkers, ...security.guards, player].sort((a, b) => a.z - b.z);
    for (const actor of actors) {
      if (actor === player) drawPlayer(player, time);
      else if (actor.security) drawSecurity(actor);
      else drawWalker(actor, time);
    }
    const trail = {};
    for (const ball of paintball.balls) {
      paintTrailStart(ball, trail);
      ctx.strokeStyle = '#fa2d82';
      ctx.lineWidth = reduceMotion.matches ? .095 : .17;
      ctx.beginPath();
      ctx.moveTo(trail.x, trail.z - trail.y * 1.3);
      ctx.lineTo(ball.x, ball.z - ball.y * 1.3);
      ctx.stroke();
      disc(ball.x, ball.z - ball.y * 1.3, .19, ball.color);
    }
    for (const flash of paintball.flashes) {
      const radius = (1 - flash.age / paintFlashTime) * (reduceMotion.matches ? .16 : .34);
      disc(flash.x, flash.z - flash.y * 1.3, radius, flash.color);
    }
    for (const burst of paintball.bursts) {
      const progress = burst.age / .38;
      const spread = burst.surface * (reduceMotion.matches ? 2 : 1 + progress * 4);
      for (const [x, y, size] of paintDots) {
        disc(burst.x + x * spread, burst.z - burst.y * 1.3 + y * spread,
          size * (1 - progress * .85), burst.color);
      }
    }
  }

  function drawSecurity(guard) {
    const { x, z } = guard;
    const moving = guard.speed > 0 && !reduceMotion.matches;
    const step = moving ? Math.sin(guard.stride) * .27 : 0;
    disc(x, z, .66, '#242339');
    for (const side of [-1, 1]) {
      rectangle(x + side * .21 - .14, z - 1.7 + step * side, .28, 1.36, '#465d7e');
      rectangle(x + side * .21 - .18, z - .49 + step * side, .36, .26, '#161821');
      const arm = moving ? -.25 + step * side : -.58;
      rectangle(x + side * .45 - .14, z - 2.6 + arm, .28, .58, '#be8d73');
    }
    rectangle(x - .56, z - 3.03, 1.12, 1.53, '#161821');
    disc(x, z - 3.36, .37, '#c99575');
    rectangle(x - .29, z - 3.44, .58, .14, '#08090e');
    if (!moving) {
      ctx.strokeStyle = '#c99575';
      ctx.lineWidth = .18;
      ctx.beginPath();
      ctx.moveTo(x - .42, z - 2.42);
      ctx.lineTo(x + .36, z - 2.64);
      ctx.moveTo(x + .42, z - 2.42);
      ctx.lineTo(x - .36, z - 2.65);
      ctx.stroke();
    }
  }

  function drawWalkerRagdoll(walker) {
    const { points } = walker.doll;
    const colors = walkers.palettes.get(walker.outfit);
    const size = walker.size;
    function line(a, b, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = size * width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.z - a.y * 1.3);
      ctx.lineTo(b.x, b.z - b.y * 1.3);
      ctx.stroke();
    }
    const { pelvis, neck, head } = points;
    line(pelvis, neck, .24, colors.coat);
    line(points.leftShoulder, points.rightShoulder, .13, colors.coat);
    for (const [start, joint, end, coat] of dollLimbs) {
      const a = points[start], b = points[joint], c = points[end];
      line(a, b, .115, colors[coat]);
      line(b, c, .085, coat === 'coat' ? colors.skin : colors[coat]);
      if (coat === 'denim') disc(c.x, c.z - c.y * 1.3, size * .064, '#2b2938');
    }
    disc(head.x, head.z - head.y * 1.3, size * .094, colors.skin);
    disc(head.x, head.z - head.y * 1.3 - .09, size * .078, colors.hair);
    if (walker.paintTime > 0) {
      const fade = Math.min(1, walker.paintTime);
      const x = (pelvis.x + neck.x) / 2;
      const z = (pelvis.z + neck.z - (pelvis.y + neck.y) * 1.3) / 2;
      for (const [dx, dy, radius] of paintDots) disc(x + dx, z + dy, radius * fade, walker.color);
    }
  }

  function drawWalker(walker, time) {
    const { sprites, width: w, height: h } = walkers;
    const direction = (Math.round(walker.heading / (Math.PI / 2)) + 4) & 3;
    const walking = !reduceMotion.matches && walker.walking;
    const pose = walking ? Math.floor(time * walker.pace * 4 + walker.phase) % 4 : 4;
    const size = walker.size * 1.7;
    const width = size * w / h;
    const fall = reduceMotion.matches ? Number(walker.downed) :
      (walker.downed ? Math.min(1, walker.fall * 3) : walker.fall);
    const pelvis = walker.doll?.points.pelvis;
    const shadowX = pelvis ? walker.x + (pelvis.x - walker.x) * fall : walker.x;
    const shadowZ = pelvis ? walker.z + (pelvis.z - walker.z) * fall : walker.z;
    rectangle(shadowX, shadowZ + .18, .98 + fall * .4, .40 + fall * .24, '#22283b');
    ctx.save();
    if (fall < 1) {
      ctx.globalAlpha = 1 - fall;
      ctx.drawImage(sprites.get(walker.outfit), pose * w, direction * h, w, h,
        walker.x - width / 2, walker.z + .30 - size, width, size);
      rectangle(walker.x + .48, walker.z - size * .47, .22, .12, '#b4ff95');
      if (walker.paintTime > 0) {
        const fade = Math.min(1, walker.paintTime);
        for (const [x, y, radius] of paintDots) {
          disc(walker.x + x * 1.7, walker.z - size * .51 + y * 1.7, radius * 1.6 * fade, walker.color);
        }
      }
    }
    if (walker.doll && fall > 0) {
      ctx.globalAlpha = fall;
      drawWalkerRagdoll(walker);
    }
    ctx.restore();
  }

  function drawMarkerSprite(length) {
    rectangle(-.29, -.17, .68, .34, '#fa2d82');
    rectangle(-.12, -.26, .40, .41, '#9b5f99');
    rectangle(.27, -.072, Math.max(.08,length-.24), .144, '#b082a6');
    rectangle(length-.09, -.094, .18, .188, '#dcf105');
  }

  function drawPlayer(player, time) {
    ctx.save();
    ctx.translate(player.x, player.z);
    const artist = artists[player.artist];
    if (artist) {
      const strideRate = player.sprinting ? 16 : 11;
      const sprite = player.running && !reduceMotion.matches ? artist.sprint[Math.floor(time * strideRate) % 4] : artist.idle;
      const height = player.jumpHeight || 0;
      const shadow = 1 - height * .15;
      rectangle(0, .4, 2.35*shadow, .78*shadow, '#293c48');
      const size = 4.8;
      const width = size * sprite.width / sprite.height;
      const side = (player.strafe || 0) * Math.min(1,player.speed/6);
      const sway = reduceMotion.matches ? 0 : side*Math.sin(time*12)*.12;
      ctx.translate(sway,0);
      const sick = player.sickness != null;
      const pose = sick ? sicknessPose(player.sickness) : null;
      ctx.save();
      if (pose) {
        ctx.translate(0, .68);
        ctx.rotate(-.43 * pose.bend);
        ctx.scale(1, 1 - .30 * pose.bend);
        ctx.translate(0, -.68);
      }
      ctx.drawImage(sprite, -width / 2, .68 - size - height*1.45, width, size);
      ctx.restore();
      if (sick) {
        if (pose.wipe > 0) {
          ctx.strokeStyle = '#363242';
          ctx.lineWidth = .30;
          ctx.beginPath();
          ctx.moveTo(-.55, -2.35);
          ctx.lineTo(-.72 + 1.18 * pose.wipeTravel, -3.08);
          ctx.stroke();
        } else if (player.sickness > .22 && player.sickness < retchDuration - .16) {
          for (let index = 0; index < 5; index++) {
            const age = (player.sickness * 2.1 + index * .2) % 1;
            rectangle(-1.1 - age * .32, -2.55 + age * age * 2.35, .13, .17, '#83915c');
          }
        }
      } else if (player.drinking !== null) {
        const lift = drinkLift(player.drinking);
        const x = -.97 + .78 * lift;
        const y = -2.40 - 1.07 * lift - height * 1.45;
        ctx.strokeStyle = '#bf896b';
        ctx.lineWidth = .23;
        ctx.beginPath();
        ctx.moveTo(-.69, -2.30 - height * 1.45);
        ctx.lineTo(-1.04, -2.14 - height * 1.45);
        ctx.lineTo(x, y);
        ctx.stroke();
        if (player.drinking * drinkAnimationTime >= drinkPickupTime) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(lift * .65);
          rectangle(0, -.12, .33, .49, '#c76542');
          rectangle(0, -.36, .40, .10, '#faf0cf');
          ctx.restore();
        }
      } else if (player.hasPaintball) {
        ctx.save();
        const dx = Math.sin(player.heading), dz = Math.cos(player.heading);
        const elevation = player.paintElevation || 0;
        const kick = reduceMotion.matches ? 0 : player.markerKick * .19;
        const gripZ = markerGrip.z - kick;
        const barrelZ = markerTip.z * Math.cos(elevation) - markerTip.y * Math.sin(elevation);
        const barrelY = markerTip.y * Math.cos(elevation) + markerTip.z * Math.sin(elevation);
        ctx.translate(markerGrip.x * dz + gripZ * dx,
          -markerGrip.x * dx + gripZ * dz - (markerGrip.y + height) * 1.3);
        const endX = dx * barrelZ, endY = dz * barrelZ - barrelY * 1.3;
        const length = Math.max(.12, Math.hypot(endX,endY));
        ctx.rotate(Math.atan2(endY,endX));
        drawMarkerSprite(length);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  resize();
  return { resize, frame, project, projectPaint };
}
