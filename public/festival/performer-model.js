import { addArtistHead } from './artist-head.js';
import { sculptGauthierOutfit } from './gauthier-outfit.js';
import { sculptMatarOutfit } from './matar-outfit.js';
import { markerGrip, markerTip } from './paintball.js';
import { drinkAnimationTime, drinkLift, drinkPickupTime, playerFloorHeight, retchDuration, sicknessPose } from './layout.js';

const supportGrip = { x: .10, y: -.005, z: .22 };

// The sculpt is assembled in joint-local space. Every rigid section shares
// one vertex-coloured surface for its fabric, skin, seams and accessories.
export function createPerformerModels(THREE, scene, withMarker, pickupGroup = null, loading) {
  const surface = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .035 });
  // Keep dark fabric and facial features readable in the long shadows across the midway.
  surface.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 garmentPosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngarmentPosition = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 garmentPosition;')
      .replace('#include <opaque_fragment>', `
        float pitch = length(fwidth(garmentPosition)) * 160.;
        float weave = cos(garmentPosition.y*155. + garmentPosition.x*101.) *
                      cos(garmentPosition.z*159. - garmentPosition.x*113.);
        float grain = weave * (1. - smoothstep(.35,1.4,pitch));
        float darkFabric = 1. - smoothstep(.105,.27,diffuseColor.r);
        outgoingLight = (outgoingLight + diffuseColor.rgb * .35) * (1. + grain * darkFabric * .09);
        #include <opaque_fragment>`);
  };
  const tau = Math.PI * 2;
  const position = new THREE.Vector3(), normal = new THREE.Vector3(), color = new THREE.Color();
  function joint(parent, x, y, z) {
    const node = new THREE.Group();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  function sculpt(node) {
    const points = [], normals = [], colors = [];
    function place(geometry, tint, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      const mesh = geometry.index ? geometry.toNonIndexed() : geometry;
      const pose = new THREE.Object3D();
      pose.position.set(x,y,z); pose.rotation.set(rx,ry,rz); pose.scale.set(sx,sy,sz); pose.updateMatrix();
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(pose.matrix);
      color.set(tint);
      for (let i=0; i<mesh.attributes.position.count; i++) {
        position.fromBufferAttribute(mesh.attributes.position,i).applyMatrix4(pose.matrix);
        normal.fromBufferAttribute(mesh.attributes.normal,i).applyNormalMatrix(normalMatrix);
        points.push(position.x,position.y,position.z);
        normals.push(normal.x,normal.y,normal.z);
        colors.push(color.r,color.g,color.b);
      }
      if (mesh !== geometry) mesh.dispose();
      geometry.dispose();
    }
    function shell(rows, tint, count = 16, drape = 0) {
      const verts = [], indices = [];
      for (const [y, rx, rz, dz = 0, dx = 0] of rows) {
        for (let i=0; i<count; i++) {
          const angle=(i+.5)*tau/count;
          const fold = 1 + drape * (Math.cos(angle*5 + y*8)*.56 + Math.sin(angle*3 - y*6)*.44);
          verts.push(dx + Math.sin(angle)*rx*fold,y,dz + Math.cos(angle)*rz*fold);
        }
      }
      for(let r=1;r<rows.length;r++) for(let i=0;i<count;i++) {
        const a=(r-1)*count+i,b=(r-1)*count+(i+1)%count,c=a+count,d=b+count;
        indices.push(a,b,c,b,d,c);
      }
      const last=(rows.length-1)*count;
      for(let i=1;i<count-1;i++) indices.push(0,i+1,i,last,last+i,last+i+1);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
      g.setIndex(indices);g.computeVertexNormals();
      place(g,tint,0,0,0);
    }
    function slab(t,x,y,z,w,h,d,roll=0,yaw=0,pitch=0) {
      place(new THREE.BoxGeometry(),t,x,y,z,w,h,d,pitch,yaw,roll);
    }
    function facet(t,x,y,z,w,h,d,roll=0,detail=0) {
      place(new THREE.IcosahedronGeometry(1,detail),t,x,y,z,w,h,d,0,0,roll);
    }
    // Tapered seams follow the volume instead of projecting a square tab through it.
    function seam(tint, path, radius) {
      const curve = new THREE.CatmullRomCurve3(path.map(v => new THREE.Vector3(...v)));
      const segments = Math.max(4, path.length * 2);
      const tube = new THREE.TubeGeometry(curve, segments, radius, 4, false);
      const coords = tube.attributes.position;
      const point = new THREE.Vector3();
      for (let row = 0; row <= segments; row++) {
        const along = row / segments;
        const center = curve.getPointAt(along);
        const taper = .22 + .78 * Math.sin(along * Math.PI);
        for (let side = 0; side <= 4; side++) {
          const index = row * 5 + side;
          point.fromBufferAttribute(coords, index).sub(center).multiplyScalar(taper).add(center);
          coords.setXYZ(index, point.x, point.y, point.z);
        }
      }
      place(tube, tint, 0, 0, 0);
    }
    // Tailored leather follows a series of cut edges. Narrow bevels catch the
    // stage light, while a painted ridge gives even black cloth a readable fold.
    function tailored(rows, outward, palette, relief = .012) {
      const vertices = [], tints = [], indices = [];
      const direction = new THREE.Vector3(...outward).normalize();
      for (const [ax, ay, az, bx, by, bz] of rows) {
        for (const [u, fold, shade] of [[0,0,0],[.12,.5,1],[.46,1,2],[.89,.38,1],[1,0,0]]) {
          vertices.push(ax+(bx-ax)*u+direction.x*relief*fold,
            ay+(by-ay)*u+direction.y*relief*fold,
            az+(bz-az)*u+direction.z*relief*fold);
          color.set(palette[shade]);
          tints.push(color.r,color.g,color.b);
        }
      }
      const across = new THREE.Vector3().fromArray(vertices,12).sub(new THREE.Vector3().fromArray(vertices));
      const along = new THREE.Vector3().fromArray(vertices,15).sub(new THREE.Vector3().fromArray(vertices));
      const reverse = across.cross(along).dot(direction) < 0;
      for (let row=1; row<rows.length; row++) for (let col=0; col<4; col++) {
        const a=(row-1)*5+col, b=a+1, c=a+5, d=c+1;
        indices.push(...(reverse ? [a,c,b,b,c,d] : [a,b,c,b,d,c]));
      }
      const patch = new THREE.BufferGeometry();
      patch.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      patch.setIndex(indices);
      patch.computeVertexNormals();
      const axes = patch.getAttribute('normal');
      for (const index of indices) {
        const offset=index*3;
        points.push(vertices[offset],vertices[offset+1],vertices[offset+2]);
        normals.push(axes.getX(index),axes.getY(index),axes.getZ(index));
        colors.push(tints[offset],tints[offset+1],tints[offset+2]);
      }
      patch.dispose();
    }
    function finish() {
      const g=new THREE.BufferGeometry();
      for (const [name,data] of [['position',points],['normal',normals],['color',colors]]) {
        g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
      }
      const mesh=new THREE.Mesh(g,surface);mesh.castShadow=true;mesh.receiveShadow=true;
      node.add(mesh);
      return mesh;
    }
    return { shell, slab, facet, seam, tailored, finish };
  }

  function buildGauthier() {
    const root = joint(scene, 0, 0, 0), pelvis = joint(root, 0, 1.20, 0), chest = joint(pelvis, 0, .04, 0);
    const head = joint(chest, 0, .958, .01);
    const arms = [-1, 1].map(side => {
      const shoulder = joint(chest, side * .315, .68, 0);
      const elbow = joint(shoulder, side * .045, -.34, 0);
      elbow.name = side < 0 ? 'Marker grip wrist' : 'Marker support wrist';
      return { side, shoulder, elbow };
    });
    const legs = [-1, 1].map(side => {
      const hip = joint(pelvis, side * .146, -.10, 0);
      const knee = joint(hip, 0, -.55, 0);
      const foot = joint(knee, 0, -.43, 0);
      return { side, hip, knee, foot };
    });
    const marker = withMarker ? buildMarker(root) : null;
    if (marker) marker.name = 'Right-hand paintball marker';
    root.name = 'Gauthier model';
    const model = { root, pelvis, chest, head, arms, legs, marker };
    sculptGauthierOutfit(model, sculpt);
    head.scale.set(.86, .83, .86);
    addArtistHead(THREE, head, false, sculpt, loading);
    return model;
  }

  function buildMatar() {
    const root = joint(scene, 0, 0, 0), pelvis = joint(root, 0, 1.20, 0), chest = joint(pelvis, 0, .04, 0);
    const head = joint(chest, 0, .91, .01);
    const arms = [-1, 1].map(side => {
      const shoulder = joint(chest, side * .343, .68, 0);
      const elbow = joint(shoulder, side * .045, -.34, 0);
      elbow.name = side < 0 ? 'Marker grip wrist' : 'Marker support wrist';
      return { side, shoulder, elbow };
    });
    const legs = [-1, 1].map(side => {
      const hip = joint(pelvis, side * .181, -.10, 0);
      const knee = joint(hip, 0, -.55, 0);
      const foot = joint(knee, 0, -.43, 0);
      return { side, hip, knee, foot };
    });
    const marker = withMarker ? buildMarker(root) : null;
    if (marker) marker.name = 'Right-hand paintball marker';
    root.name = 'Matar model';
    const model = { root, pelvis, chest, head, arms, legs, marker };
    sculptMatarOutfit(THREE, sculpt, model);
    addArtistHead(THREE, head, true, sculpt, loading);
    return model;
  }

  function buildMarker(parent) {
    const marker=joint(parent,0,0,0);
    const gear=sculpt(marker);
    const shell='#532657', pink='#fa2d82', yellow='#dcf105', alloy='#a578ad';
    gear.slab(shell,0,.095,.015,.15,.225,.46);
    gear.slab(pink,0,.155,.066,.186,.124,.44);
    gear.slab('#ff87b6',0,.225,.061,.136,.026,.39);
    gear.slab('#2e2137',0,-.008,-.066,.105,.211,.133,0,0,-.23);
    for(let i=0;i<4;i++){
      gear.slab('#775575',-.055,-.071+i*.028,-.077,.016,.011,.086);
      gear.slab('#775575',.055,-.071+i*.028,-.077,.016,.011,.086);
    }
    gear.slab(yellow,0,-.114,-.079,.114,.035,.139,0,0,-.23);
    gear.seam(alloy,[[0,.033,.146],[0,-.052,.140],[0,-.058,.072],[0,-.034,.047]],.014);
    gear.slab('#54334e', .052, .02, supportGrip.z, .117, .119, .129);
    gear.slab('#a77d9d', .096, .031, supportGrip.z, .031, .116, .103);
    // The hopper, bright tip band and air tank give the marker a readable shape from behind.
    gear.facet('#68426e',0,.329,.066,.281,.204,.308,0,1);
    gear.facet('#916286',0,.394,.059,.267,.116,.291,0,1);
    gear.slab(pink,0,.463,.054,.176,.025,.191);
    gear.slab('#f9c6d3',0,.475,.042,.101,.012,.105);
    gear.slab(shell,0,.283,.103,.126,.101,.120);
    for(const side of [-1,1]){
      gear.slab(yellow,side*.078,.165,.039,.020,.035,.167);
      for(let i=0;i<3;i++)gear.slab('#b3a1b8',side*.083,.156,.19+i*.027,.021,.058,.012);
    }
    gear.facet('#413144',0,-.022,-.226,.168,.151,.213,0,1);
    gear.slab(alloy,0,.018,-.132,.089,.070,.108);
    gear.slab('#ba5391',0,.002,-.224,.172,.049,.039);
    gear.finish();

    const barrel=joint(marker,0,markerTip.y,markerTip.z);
    barrel.name='Marker muzzle';
    barrel.rotation.x=Math.PI/2;
    const muzzle=sculpt(barrel);
    muzzle.shell([[-.476,.072,.072],[-.443,.080,.080],[-.355,.080,.080],
      [-.333,.052,.052],[-.10,.047,.047],[-.088,.061,.061],[-.064,.061,.061]],'#51405d',16);
    muzzle.shell([[-.089,.062,.062],[-.047,.062,.062],[-.037,.053,.053],
      [-.013,.053,.053],[0,.046,.046],[0,.028,.028],[-.023,.028,.028]],yellow,20);
    muzzle.slab('#2a192e',0,-.024,0,.041,.009,.039);
    muzzle.finish();
    return marker;
  }

  function buildDrinkCup(parent) {
    const cup = joint(parent, 0, 0, 0);
    cup.name = 'Player drink cup';
    const shape = sculpt(cup);
    shape.shell([[-.106,.054,.054],[-.091,.060,.060],[.076,.084,.084],[.101,.088,.088]], '#b75e42', 12);
    shape.shell([[-.013,.071,.071],[.018,.076,.076]], '#f5cb73', 12);
    shape.shell([[.085,.087,.087],[.106,.091,.091],[.107,.073,.073],[.084,.071,.071]], '#faf0cf', 12);
    shape.shell([[.087,.072,.072],[.088,0,0]], '#653a2c', 12);
    shape.finish();
    cup.visible = false;
    return cup;
  }

  if (pickupGroup) buildMarker(pickupGroup);
  const models = { gauthier: buildGauthier(), matar: buildMatar() };
  if (withMarker) for (const model of Object.values(models)) model.cup = buildDrinkCup(model.chest);
  return models;
}

export function createPerformer(THREE, scene, pickupGroup, loading) {
  const models = createPerformerModels(THREE, scene, true, pickupGroup, loading);
  const target = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const bendDirection = new THREE.Vector3();
  const upper = new THREE.Vector3();
  const lower = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const upperAxis = new THREE.Vector3();
  const lowerAxis = new THREE.Vector3(0,-.37,.065);
  const lowerLength = lowerAxis.length();
  lowerAxis.normalize();

  function gripMarker(model, arm, x, y, z) {
    model.marker.localToWorld(target.set(x,y,z));
    model.chest.worldToLocal(target);
    reachHand(arm);
  }

  function reachHand({ side, shoulder, elbow }) {
    direction.subVectors(target, shoulder.position);
    const upperLength = elbow.position.length();
    const reach = THREE.MathUtils.clamp(direction.length(),
      Math.abs(upperLength - lowerLength) + .0001, upperLength + lowerLength - .0001);
    direction.normalize();
    bendDirection.set(side*.38,-1,-.15);
    bendDirection.addScaledVector(direction,-bendDirection.dot(direction)).normalize();
    const along = (reach**2 + upperLength**2 - lowerLength**2) / (2 * reach);
    upper.copy(direction).multiplyScalar(along)
      .addScaledVector(bendDirection, Math.sqrt(Math.max(0, upperLength**2 - along**2)));
    lower.copy(direction).multiplyScalar(reach).sub(upper);
    shoulder.quaternion.setFromUnitVectors(upperAxis.copy(elbow.position).normalize(), upper.normalize());
    lower.applyQuaternion(inverse.copy(shoulder.quaternion).invert()).normalize();
    elbow.quaternion.setFromUnitVectors(lowerAxis, lower);
  }

  const drops = new THREE.Group();
  drops.visible = false;
  scene.add(drops);
  const dropShape = new THREE.IcosahedronGeometry(.044, 0);
  const dropMaterial = new THREE.MeshStandardMaterial({ color: '#66764c', roughness: .64 });
  for (let i = 0; i < 10; i++) drops.add(new THREE.Mesh(dropShape, dropMaterial));

  let active='',phase=0,weight=0,facing=0, lateral=0,longitudinal=0, run=0;
  return (player,dt,time,overview,reduceMotion)=>{
    const id=player.artist==='matar'?'matar':'gauthier';
    const model=models[id];
    if(active!==id){
      for(const [name,rig] of Object.entries(models)) rig.root.visible=name===id;
      facing=player.heading;active=id;
    }
    const kick = reduceMotion ? 0 : player.markerKick;
    if (!overview || player.markerKick > .66) facing = player.heading;
    const delta=player.heading-facing;
    facing+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-18*dt));
    model.root.position.set(player.x,.024+playerFloorHeight(player)+(player.jumpHeight || 0),player.z);
    const airborne=reduceMotion?0:(player.liftPose || 0);
    const floating=player.floating || 0;
    const compression=reduceMotion?0:(player.crouch || 0);
    model.root.rotation.y=facing;
    weight+=(Math.min(1,player.speed/6)-weight)*(1-Math.exp(-14*dt));
    const runTarget = player.running && !reduceMotion ? (player.sprinting ? 1 : .53) : 0;
    run += (runTarget - run) * (1 - Math.exp(-34 * dt));
    phase += Math.min(19, player.speed * (1.29 + .20 * run)) * dt;
    const gaitBlend=1-Math.exp(-12*dt);
    lateral+=(-(player.strafe || 0)-lateral)*gaitBlend;
    longitudinal+=((player.forward || 0)-longitudinal)*gaitBlend;
    const motion=reduceMotion?0:weight*(1-airborne*.9)*(1-floating);
    const idle=reduceMotion?0:Math.sin(time*2.1)*(1-weight);
    const stride=Math.sin(phase), swing=Math.cos(phase);
    const stagger = reduceMotion || !player.drunk ? 0 :
      Math.sin(player.drunkPhase * 5.2) * player.drunk * (.035 + .13 * motion);
    model.pelvis.position.y=1.17+(.012-.036*stride*stride-.068*run)*motion+idle*.004-compression*.14;
    model.pelvis.rotation.y=stride*.045*motion*longitudinal;
    model.pelvis.rotation.z=-lateral*.035*motion+stagger;
    const drinking = player.drinking !== null && !overview;
    const sick = player.sickness != null && !overview;
    const equipped = player.hasPaintball && !drinking && !sick;
    model.marker.visible = equipped;
    model.cup.visible = drinking && player.drinking * drinkAnimationTime >= drinkPickupTime;
    model.chest.rotation.set((equipped ? .08 : 0)+(.055+.111*run)*motion*longitudinal,
      (equipped ? -.55 : 0)-stride*.06*motion*longitudinal,
      (swing*.025-lateral*.11)*motion+stagger*.55);
    model.chest.rotation.x+=compression*.17-airborne*.11;
    model.head.rotation.set(-(.048+.064*run)*motion,stride*.067*motion+idle*.022,-swing*.017*motion);
    if (equipped) {
      const elevation = player.paintElevation || 0;
      model.head.rotation.x -= elevation * .36 + kick * .11;
      model.head.rotation.y += .26;
      model.marker.position.set(markerGrip.x, markerGrip.y + kick * .028, markerGrip.z - kick * .19);
      model.marker.rotation.x = -elevation - kick * .15;
      model.chest.rotation.x += kick * .15;
      model.chest.rotation.y -= kick * .09;
      gripMarker(model, model.arms[0], 0, 0, 0);
      gripMarker(model, model.arms[1], supportGrip.x, supportGrip.y, supportGrip.z);
    } else {
      for (const { side, shoulder, elbow } of model.arms) {
        shoulder.rotation.set(-.07 + side * stride * motion * (.36 + .26 * run) * longitudinal - airborne * .42,
          0, side * (.19 + airborne * .12));
        elbow.rotation.set(-.28 - motion * (.24 + .38 * run) - airborne * .28, 0, 0);
      }
    }
    if (drinking) {
      const lift = drinkLift(player.drinking);
      const hand = model.arms[0];
      model.chest.rotation.y += .10 * lift;
      model.head.rotation.set(-.12 * lift, -.14 * lift, .025 * lift);
      model.cup.position.set(-.38 + .29 * lift, .57 + (model.head.position.y - .56) * lift, .34 - .08 * lift);
      model.cup.rotation.x = -.87 * lift;
      target.copy(model.cup.position);
      target.x -= .055;
      reachHand(hand);
    }
    drops.visible = false;
    if (sick) {
      const elapsed = player.sickness;
      const { bend, heave, wipe, wipeTravel } = sicknessPose(elapsed);
      model.pelvis.position.y -= .37 * bend;
      model.chest.rotation.set(bend + heave, 0, -.10 * wipe);
      model.head.rotation.set(-.34 * bend, -.20 * wipe, -.11 * wipe);
      const hand = model.arms[0];
      if (wipe > 0) {
        target.set(-.36 + .53 * wipeTravel * wipe, .39 + (model.head.position.y - .47) * wipe, .29);
        reachHand(hand);
      } else {
        for (const arm of model.arms) {
          target.set(arm.side * .28, -.16, .43);
          reachHand(arm);
        }
      }
      drops.visible = elapsed >= .22 && elapsed < retchDuration - .16;
      drops.position.copy(model.root.position);
      drops.rotation.y = facing;
      if (drops.visible) for (const [index, drop] of drops.children.entries()) {
        const age = reduceMotion ? .42 : (elapsed * 2.45 + index * .125) % 1;
        const spread = Math.sin(index * 2.4) * .17;
        drop.visible = index % 4 !== 0 || Math.sin(elapsed * 11) > -.35;
        drop.position.set(spread * age, Math.max(.035, 1.16 + .14 * age - 1.78 * age * age), .63 + age * .86);
        drop.scale.setScalar(1 - age * .53);
      }
    }
    for(const {side,hip,knee,foot} of model.legs){
      // Target the sole first so the planted foot sits flat while the pelvis moves.
      const forward=side*stride*(.29+.22*run)*motion*longitudinal+airborne*(side<0?.16:-.046);
      const outward=side*(.035+Math.abs(lateral)*.1)*motion;
      const sideStep=outward+lateral*side*stride*(.16+.16*run)*motion;
      const lift=Math.max(0,side*swing)**1.6*(.145+.22*run)*motion+airborne*(side<0?.27:.16);
      const down=model.pelvis.position.y-.10-.115-lift;
      const reachSquared=down*down+forward*forward+sideStep*sideStep;
      const bend=Math.acos(THREE.MathUtils.clamp((reachSquared-.55**2-.43**2)/(2*.55*.43),-1,1));
      const thigh=-Math.atan2(forward,down)-Math.atan2(.43*Math.sin(bend),.55+.43*Math.cos(bend));
      hip.rotation.x=thigh;
      hip.rotation.z=Math.atan2(sideStep,down);
      knee.rotation.x=bend;
      foot.rotation.x=-thigh-bend+.18*side*stride*lift;
      foot.rotation.z=-hip.rotation.z;
      if (floating) {
        const swing = reduceMotion ? 0 : Math.sin(time * 4.1 + side * 1.65);
        hip.rotation.x = THREE.MathUtils.lerp(hip.rotation.x, -.14 + swing * .24, floating);
        hip.rotation.z = THREE.MathUtils.lerp(hip.rotation.z, side * (.07 + swing * .05), floating);
        knee.rotation.x = THREE.MathUtils.lerp(knee.rotation.x, .28 - swing * .19, floating);
        foot.rotation.x = THREE.MathUtils.lerp(foot.rotation.x, .18 - swing * .11, floating);
        foot.rotation.z *= 1 - floating;
      }
    }
  };
}
