import { addArtistHead } from './artist-head.js';
import { sculptGauthierOutfit } from './gauthier-outfit.js';
import { markerGrip, markerTip } from './paintball.js';
import { playerFloorHeight } from './layout.js';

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
    const root=joint(scene,0,0,0), pelvis=joint(root,0,1.20,0), chest=joint(pelvis,0,.04,0);
    const head=joint(chest,0,.91,.01);
    const skin='#df986e', skinLight='#efad81';
    const shirt='#26242b';
    const leather = ['#342a2c','#614638','#956844'];
    const steel = ['#534047','#886950','#c39a69'];
    const lining = '#66464b';
    let s=sculpt(pelvis);
    s.shell([[-.18,.265,.185],[.00,.29,.194],[.14,.255,.177]],'#373849');
    s.shell([[-.093,.281,.202],[-.074,.293,.211],[-.010,.302,.215],[.008,.291,.208]],leather[1],20);
    s.shell([[-.075,.295,.214],[-.062,.297,.216]],leather[2],20);
    s.slab(steel[1],0,-.035,.216,.121,.079,.023);
    s.slab(leather[0],0,-.035,.231,.084,.045,.012);
    s.slab(steel[2],-.002,-.031,.240,.064,.011,.009);
    for (const side of [-1,1]) {
      s.slab(steel[1],side*.182,-.031,-.170,.036,.080,.018,0,side*.55);
      s.slab(leather[2],side*.199,-.038,.158,.035,.081,.028,0,side*.65);
    }
    s.finish();
    s=sculpt(chest);
    const hem=.318;
    s.shell([[-.046,hem,.202],[.01,hem+.011,.209],[.10,hem,.203],[.33,hem-.014,.189],[.56,.325,.207],[.69,.373,.202],[.747,.356,.180],[.79,.257,.146],[.816,.177,.127]],shirt,24,.039);
    s.shell([[-.046,hem+.004,.204],[-.024,hem+.01,.211]],'#292d38',24,.039);
    s.shell([[.762,.173,.144],[.797,.156,.132]],'#242630');
    for(let i=0;i<7;i++) {
      const a=i*.81;
      s.slab('#514953',Math.sin(a)*.13,.85+(i%3)*.024,Math.cos(a)*.11,.063,.022,.025,.54-i%2,a);
    }
    s.seam('#424551',[[.236,.07,-.126],[.131,.093,-.183],[-.078,.14,-.197]],.017);
    s.seam('#272b35',[[-.249,.18,.103],[-.155,.142,.168],[-.043,.128,.191]],.014);
    for(const side of [-1,1]) {
      s.seam('#484a55',[[side*.134,.777,-.10],[side*.218,.764,-.105],[side*.318,.719,-.086]],.011);
    }
    // A broad crossed harness sits over the tour shirt and follows the spine.
    for (const side of [-1,1]) {
      s.tailored([
        [side*.215,.757,-.134, side*.307,.712,-.125],
        [side*.123,.597,-.205, side*.204,.574,-.178],
        [side*.012,.427,-.216, side*.084,.410,-.209],
        [-side*.096,.278,-.196, -side*.032,.245,-.203],
        [-side*.201,.113,-.159, -side*.132,.086,-.190],
      ],[0,0,-1],leather,.013);
      s.tailored([
        [side*.307,.712,-.125, side*.338,.679,-.073],
        [side*.298,.768,-.047, side*.349,.727,-.014],
        [side*.283,.763,.063, side*.332,.726,.094],
        [side*.237,.688,.149, side*.303,.663,.123],
        [side*.233,.61,.158, side*.285,.602,.137],
      ],[side,.75,0],leather,.009);
      s.slab(steel[1],side*.176,.59,-.198,.095,.029,.026,-side*.55,-side*.30);
      s.slab(steel[2],side*.230,.685,.151,.053,.017,.013,-side*.24,side*.45);
    }
    s.facet(steel[2],0,.403,-.238,.070,.061,.021,.78);
    s.facet(leather[0],0,.403,-.253,.038,.033,.010,.78);
    s.tailored([[-.227,.141,-.140,.227,.141,-.140],
      [-.235,.089,-.139,.235,.089,-.139],
      [-.183,.014,-.174,.183,.014,-.174]], [0,0,-1],leather,.085);
    s.tailored([[.177,.732,.173,.249,.701,.158],[.094,.632,.200,.175,.603,.185],
      [-.026,.491,.219,.045,.461,.217],[-.140,.354,.178,-.069,.326,.204],
      [-.225,.198,.144,-.168,.161,.175],[-.266,.079,.122,-.201,.048,.163]],
      [0,0,1],leather,.016);
    s.slab(steel[1],.079,.566,.220,.081,.055,.019,.76);
    s.slab(leather[0],.079,.566,.230,.050,.030,.010,.76);
    for (const side of [-1,1]) {
      s.tailored([[side*.270,.640,.154,side*.320,.648,.105],
        [side*.255,.452,.133,side*.310,.463,.082],
        [side*.236,.267,.139,side*.295,.248,.073],
        [side*.251,.075,.148,side*.302,.066,.095]], [side*.55,0,1],leather,.012);
    }
    // Embossed cuff hems and a laminated festival pass add shape under side lighting.
    const passColor = '#c580ad';
    s.seam(passColor,[[-.105,.76,.170],[-.062,.63,.215],[0,.515,.221],[.062,.63,.215],[.105,.76,.170]],.011);
    s.slab('#292732',0,.471,.229,.118,.142,.020);
    s.slab(passColor,0,.473,.244,.095,.116,.012);
    s.slab('#3c3548',0,.502,.253,.067,.020,.008);
    s.slab('#ece0bc',0,.454,.253,.060,.030,.008);
    // Artist-specific embroidery stays readable from the follow camera.
    const patchZ = -.274;
    const trim = '#f0a4d2';
    s.slab('#262333',0,.52,patchZ,.282,.173,.013);
    s.seam('#92567d',[
      [-.145,.434,patchZ-.009],[-.145,.607,patchZ-.009],[.145,.607,patchZ-.009],
      [.145,.434,patchZ-.009],[-.145,.434,patchZ-.009],
    ],.012);
    const insignia = [[-.087,.519],[-.068,.519],[-.057,.539],[-.045,.497],[-.028,.552],
      [-.012,.485],[.007,.564],[.023,.494],[.041,.542],[.060,.505],[.072,.526],[.087,.519]];
    s.seam(trim,insignia.map(([x,y])=>[x,y,patchZ-.016]),.015);
    for (const side of [-1,1]) {
      s.seam('#8c6284',[
        [side*.275,.735,-.182],[side*.303,.690,-.161],[side*.284,.65,-.177],
      ],.013);
    }
    s.finish();
    addArtistHead(THREE,head,true,sculpt,loading);
    const arms=[],legs=[];
    for (const side of [-1,1]) {
      const shoulder=joint(chest,side*.343,.68,.0), elbow=joint(shoulder,side*.045,-.34,0);
      s=sculpt(shoulder);
      const cuff=.114;
      s.shell([[-.362,cuff,cuff+.006,0,side*.046],[-.316,cuff+.006,cuff+.010,0,side*.043],[-.213,.122,.125,0,side*.03],[-.074,.139,.132,0,side*.012],[.026,.119,.111],[.072,.061,.064]],shirt,16,.04);
      s.shell([[-.363,cuff+.002,cuff+.008,0,side*.047],[-.342,cuff+.006,cuff+.011,0,side*.044]],'#42434f',16,.036);
      s.shell([[-.311,.123,.125,0,side*.035],[-.292,.124,.127,0,side*.035],
        [-.269,.124,.126,0,side*.034]],'#35303a',16);
      s.seam('#493a45',[[side*.104,.036,-.055],[side*.119,-.097,-.079],
        [side*.134,-.216,-.026]],.009);
      s.finish();
      s=sculpt(elbow);
      s.shell([[-.325,.061,.068,.055],[-.24,.083,.086,.045],[-.11,.097,.102,.025],[.019,.092,.102]],skin);
      // Curved ink follows the taper of each forearm and shows from the rear.
      for(let i=0;i<6;i++) {
        const y=-.044-i*.042, r=.10-i*.005, z=.018+i*.006;
        const twist=(i%2?-1:1)*(side<0?.14:.27);
        const arc=[-.46,.02,.64,1.28,1.87,2.48].map((a,j)=>[
          side*Math.cos(a+twist)*r,y+Math.sin(j*1.5+i)*.016,z+Math.sin(a+twist)*r
        ]);
        s.seam(i%2?'#635057':'#554951',arc,.012);
        s.seam('#6c5556',[[side*r*.61,y+.015,z-r*.72],[side*r*.83,y+.006,z-r*.54],[side*r*.96,y-.012,z-r*.20]],.009);
      }
      // The open inner edge leaves Matar's sleeve tattoos visible.
      if (side>0) {
        s.tailored([[side*.050,-.052,-.063, side*.100,-.067,.062],
          [side*.047,-.119,-.066, side*.102,-.121,.065],
          [side*.041,-.235,-.035, side*.080,-.246,.087],
          [side*.026,-.282,-.023, side*.065,-.271,.076]],
          [side,0,-.29],leather,.025);
        for (const [y,r,z] of [[-.115,.101,.026],[-.252,.083,.047]]) {
          s.shell([[y-.013,r,r+.006,z],[y+.014,r+.003,r+.009,z]],leather[1],14);
          s.slab(steel[1],side*(r+.005),y,z-.012,.016,.026,.052);
        }
        s.seam(steel[1],[[side*.086,-.078,-.042],[side*.086,-.15,-.047],
          [side*.069,-.232,-.021]],.008);
      } else {
        s.shell([[-.307,.071,.075,.053],[-.273,.078,.082,.05]],leather[0],14);
        s.shell([[-.287,.076,.081,.052],[-.279,.079,.084,.052]],steel[1],14);
      }
      s.facet(skinLight,0,-.353,.063,.061,.078,.067,0,1);
      s.facet(skin,-side*.045,-.356,.107,.028,.048,.029,side*.31,1);
      for(let finger=0;finger<4;finger++) {
        const z=.025+finger*.025;
        s.facet(finger%2?skinLight:skin,-side*.008,-.397+.006*Math.abs(finger-2),z,.042,.048-.006*Math.abs(finger-2),.017,side*-.20,1);
      }
      const wrist = side<0?'#b673b1':'#626d8d';
      s.shell([[-.317,.072,.080,.055],[-.304,.076,.084,.053],[-.287,.079,.087,.050]],wrist,18);
      s.slab('#dfd1b2',side*.078,-.301,.061,.018,.017,.035);
      s.finish();arms.push({side,shoulder,elbow});
      elbow.name = side < 0 ? 'Marker grip wrist' : 'Marker support wrist';
      const hip=joint(pelvis,side*.154,-.10,0), knee=joint(hip,0,-.55,0), foot=joint(knee,0,-.43,0);
      s=sculpt(hip);
      s.shell([[-.558,.119,.134,.010],[-.485,.122,.142,.012],[-.419,.135,.143,-.006],[-.252,.147,.163],[.02,.141,.153]],'#393b48',16,.049);
      s.seam('#51525d',[[side*.10,-.037,-.101],[side*.136,-.120,-.073],[side*.15,-.20,-.044]],.009);
      s.seam('#494b57',[[side*.107,-.451,-.069],[side*.076,-.423,-.121],[-side*.038,-.396,-.144]],.012);
      if (side<0) {
        s.shell([[-.237,.151,.164],[-.215,.154,.168]],leather[1],16);
        s.tailored([[side*.074,-.065,-.150,side*.130,-.060,-.088],
          [side*.090,-.117,-.158,side*.154,-.102,-.081],
          [side*.093,-.248,-.154,side*.156,-.236,-.073],
          [side*.085,-.276,-.145,side*.143,-.263,-.080]], [side,0,-.75],leather,.030);
        s.slab(steel[1],side*.123,-.135,-.154,.037,.029,.023,0,side*.65);
      }
      s.finish();
      s=sculpt(knee);
      s.shell([[-.439,.102,.117,-.018],[-.358,.116,.125,-.024],[-.307,.112,.126,-.031],[-.174,.128,.132,-.021],[-.072,.119,.126],[.012,.12,.137,.007]],'#323541',16,.044);
      s.shell([[-.418,.108,.120,-.016],[-.386,.112,.124,-.016]],'#464854');
      s.shell([[-.430,.104,.123,-.018],[-.375,.119,.136,-.022],
        [-.286,.120,.138,-.027],[-.197,.132,.143,-.021]],leather[0],16);
      s.shell([[-.226,.135,.146,-.022],[-.198,.136,.149,-.021]],leather[1],16);
      s.tailored([[-.077,-.155,-.136,.079,-.155,-.136],
        [-.115,-.201,-.105,.116,-.201,-.109],
        [-.082,-.300,-.143,.086,-.296,-.140],
        [-.048,-.401,-.143,.053,-.397,-.140]], [0,0,-1],leather,.064);
      s.tailored([[-.073,-.143,.097,.075,-.143,.097],
        [-.104,-.193,.081,.103,-.193,.082],
        [-.063,-.284,.094,.066,-.279,.094],
        [-.039,-.342,.106,.040,-.337,.105]], [0,0,1],leather,.045);
      s.seam(lining,[[side*.071,-.169,-.149],[side*.088,-.214,-.145],
        [side*.057,-.308,-.171]],.010);
      s.slab(steel[1],side*.121,-.219,-.043,.021,.035,.066);
      s.finish();
      s=sculpt(foot);
      s.shell([[-.109,.119,.214,.055],[-.074,.127,.219,.056],[-.033,.122,.213,.057],[.028,.104,.172,.030],[.071,.087,.105,-.015]],'#323641',18);
      s.shell([[-.115,.119,.214,.055],[-.098,.124,.219,.055],[-.086,.125,.22,.055]],'#797982',18);
      s.seam('#5b5d66',[[side*.108,-.043,.159],[side*.122,-.036,.059],[side*.107,-.008,-.029],[side*.08,-.001,-.085]],.013);
      s.seam('#5c5c69',[[-.052,.019,-.108],[0,.012,-.126],[.052,.019,-.108]],.011);
      s.seam('#aa6b99', [
        [-.076,-.064,-.132],[0,-.064,-.142],[.076,-.064,-.132],
      ],.013);
      for (let tread=0;tread<4;tread++){
        s.slab('#242735',side*.112,-.107,-.075+tread*.068,.021,.012,.025);
      }
      s.tailored([[-.069,.013,-.101,.069,.013,-.101],
        [-.099,-.049,-.116,.099,-.049,-.116],
        [-.103,-.084,-.116,.103,-.084,-.116]], [0,0,-1],leather,.048);
      for(let lace=0;lace<3;lace++) {
        const y=.020+lace*.014,z=.161-lace*.032;
        s.seam('#72717c',[[-.048,y-.009,z-.008],[0,y+.005,z],[.048,y-.009,z+.008]],.006);
      }
      s.finish();
      legs.push({side,hip,knee,foot});
    }
    const marker = withMarker ? buildMarker(root) : null;
    if (marker) marker.name = 'Right-hand paintball marker';
    root.name = 'Matar model';
    return {root,pelvis,chest,head,arms,legs,marker};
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

  if (pickupGroup) buildMarker(pickupGroup);
  return { gauthier: buildGauthier(), matar: buildMatar() };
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
    const { side, shoulder, elbow } = arm;
    model.marker.localToWorld(target.set(x,y,z));
    model.chest.worldToLocal(target);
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

  let active='',phase=0,weight=0,facing=0, lateral=0,longitudinal=0;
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
    const compression=reduceMotion?0:(player.crouch || 0);
    model.root.rotation.y=facing;
    weight+=(Math.min(1,player.speed/6)-weight)*(1-Math.exp(-14*dt));
    phase+=Math.min(15,player.speed*1.38)*dt;
    const gaitBlend=1-Math.exp(-12*dt);
    lateral+=(-(player.strafe || 0)-lateral)*gaitBlend;
    longitudinal+=((player.forward || 0)-longitudinal)*gaitBlend;
    const motion=reduceMotion?0:weight*(1-airborne*.9);
    const idle=reduceMotion?0:Math.sin(time*2.1)*(1-weight);
    const run=THREE.MathUtils.clamp((player.speed-6)/6,0,1);
    const stride=Math.sin(phase), swing=Math.cos(phase);
    model.pelvis.position.y=1.17+(.012-.036*stride*stride-.037*run)*motion+idle*.004-compression*.14;
    model.pelvis.rotation.y=stride*.045*motion*longitudinal;
    model.pelvis.rotation.z=-lateral*.035*motion;
    const equipped = player.hasPaintball;
    model.marker.visible = equipped;
    model.chest.rotation.set((equipped ? .08 : 0)+(.055+.072*run)*motion*longitudinal,
      (equipped ? -.55 : 0)-stride*.06*motion*longitudinal,
      (swing*.025-lateral*.11)*motion);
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
        shoulder.rotation.set(-.07 + side * stride * motion * .36 * longitudinal - airborne * .42,
          0, side * (.19 + airborne * .12));
        elbow.rotation.set(-.28 - motion * .24 - airborne * .28, 0, 0);
      }
    }
    for(const {side,hip,knee,foot} of model.legs){
      // Target the sole first so the planted foot sits flat while the pelvis moves.
      const forward=side*stride*(.26+.13*run)*motion*longitudinal+airborne*(side<0?.16:-.046);
      const outward=side*(.035+Math.abs(lateral)*.1)*motion;
      const sideStep=outward+lateral*side*stride*(.16+.065*run)*motion;
      const lift=Math.max(0,side*swing)**1.6*(.145+.11*run)*motion+airborne*(side<0?.27:.16);
      const down=model.pelvis.position.y-.10-.115-lift;
      const reachSquared=down*down+forward*forward+sideStep*sideStep;
      const bend=Math.acos(THREE.MathUtils.clamp((reachSquared-.55**2-.43**2)/(2*.55*.43),-1,1));
      const thigh=-Math.atan2(forward,down)-Math.atan2(.43*Math.sin(bend),.55+.43*Math.cos(bend));
      hip.rotation.x=thigh;
      hip.rotation.z=Math.atan2(sideStep,down);
      knee.rotation.x=bend;
      foot.rotation.x=-thigh-bend+.18*side*stride*lift;
      foot.rotation.z=-hip.rotation.z;
    }
  };
}
