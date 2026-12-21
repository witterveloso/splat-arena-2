// Construção procedural em metros. A geometria estática de cada material é
// enviada à GPU em um só lote, inclusive as cores e o sombreado dos objetos.
import * as THREE from './vendor/three.module.min.js';
import { measuredSurface } from './surfaces.js';
export { preloadMaterials } from './surfaces.js';

export function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}

function texture(ctx) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Ruído em várias escalas, com as bordas repetidas para evitar emendas.
function grain(ctx, random, scale, opacity, stretch = 1) {
  const n = canvas(scale+1, scale+1);
  const img = n.createImageData(scale+1,scale+1);
  for (let y = 0; y <= scale; y++) {
    for (let x = 0; x <= scale; x++) {
      const i = (y * (scale+1) + x) * 4;
      const value = (x === scale || y === scale)
        ? img.data[((y % scale) * (scale+1) + x % scale) * 4]
        : random() * 255;
      img.data[i] = img.data[i+1] = img.data[i+2] = value;
      img.data[i+3] = 255;
    }
  }
  n.putImageData(img, 0, 0);
  ctx.globalAlpha = opacity;
  const d = ctx.canvas.width;
  for (let i = 0; i < stretch; i++) {
    ctx.drawImage(n.canvas, .5,.5,scale,scale,0,i*d/stretch,d,d/stretch);
  }
  ctx.globalAlpha = 1;
}

function surface(kind, low) {
  const rnd = rng(34), s = low ? 256 : 512;
  const g = canvas(s);
  g.fillStyle = '#fff';
  g.fillRect(0,0,s,s);
  const organic = ['leaf','rock','grass','sand'].includes(kind);
  grain(g,rnd,4,organic ? .31 : .16);
  grain(g,rnd,17,organic ? .29 : .12,kind === 'wood' ? 12 : 1);
  if (kind === 'wood' || kind === 'brick') {
    const planks = kind === 'wood', rows = planks ? 6 : 9;
    const w = s / (planks ? 1 : 4), h = s/rows;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < (planks ? 1 : 5); i++) {
        const x = w * (i - (planks || j%2 === 0 ? 0 : .5)), y = j*h;
        g.fillStyle = 'rgba(0,0,0,' + rnd()*.2 + ')';
        g.fillRect(x,y,w,h);
        g.strokeStyle = planks ? '#210e0580' : '#392c2660';
        g.lineWidth = s/150;
        g.strokeRect(x,y,w,h);
        g.fillStyle = '#fff6';
        g.fillRect(x,y+s/280,w,s/320);
      }
    }
  }
  if (kind === 'glass') {
    const grad = g.createLinearGradient(0,0,0,s);
    grad.addColorStop(0,'#6284a4');
    grad.addColorStop(.52,'#d6f2ff');
    grad.addColorStop(.55,'#7395a4');
    grad.addColorStop(1,'#354a59');
    g.fillStyle = grad;
    g.fillRect(0,0,s,s);
  }
  if (kind === 'steel' || kind === 'asphalt' || kind === 'concrete') {
    const metal = kind === 'steel';
    g.strokeStyle = metal ? '#411c0040' : '#170c0733';
    g.lineWidth = s/460;
    for (let i=0; i<(metal ? 280 : 16); i++) {
      let x = rnd()*s, y = rnd()*s;
      g.beginPath();
      g.moveTo(x,y);
      for (let j=0; j<(metal ? 2 : 24); j++) {
        x += (rnd()-.54) * s/24;
        y += (rnd() - (metal ? .5 : .2)) * s/30;
        g.lineTo(x,y);
      }
      g.stroke();
    }
  }
  if (kind === 'grass') {
    for (let i=0; i<16000; i++) {
      g.fillStyle = rnd() > .4 ? '#20210b4d' : '#fffbca54';
      g.fillRect(rnd()*s,rnd()*s,1+rnd()*2,1+rnd()*6);
    }
  }
  grain(g,rnd,67,organic ? .24 : .09);
  grain(g,rnd,s,kind === 'asphalt' ? .4 : .16);
  return texture(g);
}

function paintDrop() {
  const g = canvas(256), random = rng(15);
  g.translate(128,128);
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i=0; i<90; i++) {
    const a = Math.PI * 2 * i/90;
    const r = 54 + Math.sin(a*5)*9 + random()*15;
    g.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  g.fill();
  for (let i=0; i<68; i++) {
    g.rotate(random()*6.28);
    const d = random()*54+61, r = random()**3 * 8 + 1;
    g.beginPath();
    g.arc(d,0,r,0,6.29);
    if (i%3===0) {
      g.moveTo(d,r);
      g.lineTo(15,0);
      g.lineTo(d,-r);
    }
    g.fill();
  }
  for (const x of [-43,-11,18,25]) {
    const d = random()*58+59;
    g.fillRect(x,15,3,d-15);
    g.beginPath(); g.arc(x+1.5,d,2.5,0,6.29); g.fill();
  }
  return texture(g);
}

// Faixas serigrafadas no metal do tambor, com pingos secos e escorridos.
function paintStreaks() {
  const g=canvas(768,320), r=rng(41);
  for (const [x,y] of [[.1,.12],[.49,.16],[.69,.75],[.92,.94],[.25,.69]]) {
    g.beginPath();
    g.fillStyle='#fff';
    for (let j=0; j<70; j++) {
      const a=j*.09, rad=34+r()*20;
      g.lineTo(x*768+Math.cos(a)*rad,y*320+Math.sin(a)*rad);
    }
    g.fill();
    for (let j=0; j<95; j++) {
      const cx=x*768+(r()-.5)*216, cy=y*320+(r()-.5)*216;
      const drop=1+r()**3*5;
      if (j%23===0) g.fillRect(cx-drop,cy-56,2*drop,56);
      g.beginPath();
      g.arc(cx,cy,drop,0,2*Math.PI);
      g.fill();
    }
  }
  return texture(g);
}

function stencil() {
  const g=canvas(512,288);
  g.fillStyle='#ffffffef';
  g.font='bold 56px monospace';
  g.fillText('SAPU 812643 7', 0,52);
  g.fillText('42G1', 0,114);
  g.font='bold 28px monospace';
  for (const [i,label] of ['MAX.GROSS  30480 KG','TARE        3800 KG','NET        26680 KG','CU.CAP.     67.7 M³'].entries()) {
    g.fillText(label,0,166+i*34);
  }
  return texture(g);
}

function labelTexture(label,bgColor) {
  const g = canvas(1024,320), rnd = rng(18);
  g.scale(2,2);
  g.fillStyle = '#' + new THREE.Color(bgColor).getHexString();
  g.fillRect(0,0,512,160);
  const logo = label === 'SPLAT ARENA';
  for (let side=0; side<2; side++) {
    g.fillStyle = side ? '#00d4ff' : '#ff007a';
    if (logo) {
      for (let i=0;i<100;i++) {
        g.beginPath();
        g.arc((side ? 488 : 18) + (rnd()-.5)*132, rnd()*160, rnd()**4*20, 0, 6.29);
        g.fill();
      }
    } else {
      for (const x of [10,30,50]) {
        const offset = side ? 393 : 0;
        g.fillStyle = '#ffc300';
        g.beginPath();
        g.moveTo(x+offset,145);
        g.lineTo(x+offset+46,15);
        g.lineTo(x+offset+60,15);
        g.lineTo(x+offset+14,145);
        g.fill();
      }
    }
  }
  g.textBaseline='middle';
  g.font = logo ? 'italic 900 74px Montserrat, Arial, sans-serif' : 'bold 84px "Bebas Neue", sans-serif';
  g.translate(256,89);
  g.transform(1,-.06,-.14,1,0,0);
  const w = g.measureText(label).width;
  g.scale(Math.min(1,(logo ? 410 : 284)/w),1.33);
  g.fillStyle='#fff';
  g.lineWidth=12;
  g.strokeStyle='#131720';
  g.strokeText(label,-w/2,2);
  if (logo) {
    g.fillText('SPLAT',-w/2,0);
    g.fillStyle='#ffc300';
    g.fillText('ARENA',-w/2 + g.measureText('SPLAT ').width,0);
  } else g.fillText(label,-w/2,0);
  g.resetTransform();
  grain(g,rnd,80,.055);
  // Borda de chapa pintada e pequenos rebites de apoio.
  g.strokeStyle='#0007';
  g.lineWidth=9;
  g.strokeRect(0,0,1024,320);
  for (const x of [17,1007]) for (const y of [17,303]) {
    g.fillStyle='#141721';
    g.beginPath(); g.arc(x,y+1,8,0,2*Math.PI); g.fill();
    g.fillStyle='#d8e0e2';
    g.beginPath(); g.arc(x,y-1,5,0,2*Math.PI); g.fill();
  }
  return texture(g);
}

const PAINT = [0xff007a,0xffc300,0x00d4ff,0x7cff00,0xff6a00];
const TILE = { steel: 3.8, wood: 2, brick: 3.5, grass: 4, concrete: 4, asphalt: 4.8,
  sand: 4.5, rock: 3.8, floor: 7, fabric: 1, rust: 2.3, plaster: 5 };

export function createKit(group,low,seed) {
  const rand = rng(seed), batches = new Map(), solids = [];
  const paintRand = rng(85);
  function batch(key, makeMap) {
    if (batches.has(key)) return batches.get(key);
    const pbr = measuredSurface(key,low);
    const map = pbr ? pbr.map : makeMap ? makeMap()
      : key==='flat' || key==='light' ? null : surface(key,low);
    const basic = key==='light';
    const mat = basic
      ? new THREE.MeshBasicMaterial({ map, vertexColors:true })
      : pbr || new THREE.MeshStandardMaterial({
        map, vertexColors:true,
        metalness:key==='steel' ? .23 : .025,
        roughness: ['glass','fabric'].includes(key) ? .24 : .77
      });
    if (key==='light' && group.name==='arena-neon') mat.color.multiplyScalar(1.6);
    if (key==='stencil') mat.alphaTest = .45;
    if (key==='splash' || key==='streaks') {
      mat.alphaTest = .4;
      mat.roughness = .42;
      mat.bumpMap = map;
      mat.bumpScale = .015;
    }
    if (key==='glass') { mat.metalness=.48; mat.roughness=.14; }
    if (key==='leaf') mat.side=THREE.DoubleSide;
    if (!pbr && !low && ['brick','wood','steel','asphalt'].includes(key)) {
      mat.bumpMap = map;
      mat.bumpScale = key==='asphalt' ? .012 : .022;
    }
    const b = { mat, positions:[], normals:[], uvs:[], colors:[], indices:[] };
    batches.set(key,b);
    return b;
  }

  const cube = new THREE.BoxGeometry(), plane = new THREE.PlaneGeometry();
  const rotation = new THREE.Euler(), matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3();
  const p = new THREE.Vector3(), n = new THREE.Vector3(), tint = new THREE.Color();
  function append(geo,x,y,z,w,h,d,color,key,rot=null,uvScale=0,makeMap) {
    const b = batch(key,makeMap), start = b.positions.length/3;
    rotation.set(...(rot || [0,0,0]));
    matrix.makeRotationFromEuler(rotation).scale(p.set(w,h,d)).setPosition(x,y,z);
    normalMatrix.getNormalMatrix(matrix);
    tint.set(color);
    const { position, normal, uv } = geo.attributes;
    for (let i=0; i<position.count; i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
      const shade = geo===plane ? 1 : (.76 + .24*Math.min(1,Math.max(0,p.y)*.85));
      b.positions.push(p.x,p.y,p.z);
      b.normals.push(n.x,n.y,n.z);
      b.colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      const du = Math.abs(normal.getX(i)) > .9 ? d : w;
      const dv = Math.abs(normal.getY(i)) > .9 ? d : h;
      b.uvs.push(uv.getX(i)*(uvScale ? du/uvScale : 1),uv.getY(i)*(uvScale ? dv/uvScale : 1));
    }
    for (const i of geo.index.array) b.indices.push(i+start);
  }

  function solid(x,z,w,d,h,y0=0) {
    solids.push({x,z,w,d,h,y0});
  }
  function box(x,y,z,w,h,d,color,kind='concrete',collide=true,rot) {
    // Separar a laje e o reboco do concreto estrutural.
    if (kind==='concrete' && group.name==='arena-galpao' && y<0) kind='floor';
    if (kind==='concrete' && h>=3 && Math.min(w,d)>3 &&
        ['arena-favela','arena-cidade'].includes(group.name)) kind='plaster';
    append(cube,x,y,z,w,h,d,color,kind,rot,TILE[kind]);
    if (collide) solid(x,z,w,d,h,Math.max(0,y-h/2));
  }
  function cyl(x,y,z,rt,rb,h,color,kind='concrete',collide=true,rot) {
    const r = Math.max(rt,rb);
    const sides = r<.12 ? 8 : low ? 12 : r>.4 ? 28 : 16;
    const geo = new THREE.CylinderGeometry(rt/r,rb/r,1,sides);
    // A largura do manto é a circunferência. Repetições inteiras fecham a costura.
    if (TILE[kind]) {
      const uv=geo.attributes.uv;
      const turns=Math.max(1,Math.round(Math.PI*(rt+rb)/TILE[kind]));
      for (let i=0; i<uv.count; i++) if (Math.abs(geo.attributes.normal.getY(i))<.999) {
        uv.setXY(i,uv.getX(i)*turns,uv.getY(i)*h/TILE[kind]);
      }
    }
    append(geo,x,y,z,r,h,r,color,kind,rot);
    if (collide) solid(x,z,2*r,2*r,h,Math.max(0,y-h/2));
  }
  function beam(a,b,w,color,kind='steel') {
    const delta = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const length = delta.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    const r = new THREE.Euler().setFromQuaternion(q);
    box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,length,w,color,kind,false,[r.x,r.y,r.z]);
  }
  function sign(x,y,z,w,h,label,bgColor=0x131720,ry=0) {
    append(plane,x,y,z,w,h,1,0xffffff,'sign'+label+bgColor,[0,ry,0],0,()=>labelTexture(label,bgColor));
  }
  function splash(x,y,z,size,ry=0,floor=false,tint) {
    const color = tint ?? PAINT[Math.floor(paintRand()*PAINT.length)];
    append(plane,x,y,z,size,size,1,color,'splash',[floor ? -Math.PI/2 : 0,ry,paintRand()*.4-.2],0,paintDrop);
  }
  // Uma única camada por tambor. A tinta acompanha a curvatura mesmo de perto.
  const sides = low ? 12 : 28;
  const paintSleeve = new THREE.CylinderGeometry(1,1,1,sides,1,true);
  function barrel(x,z,color) {
    cyl(x,.6,z,.46,.46,1.2,color,'steel');
    for (const y of (low ? [.37,.83] : [.026,.37,.83,1.184])) {
      cyl(x,y,z,.478,.478,.035,0x303138,'steel',false);
      if (!low) cyl(x,y+.018,z,.479,.479,.011,0x899198,'steel',false);
    }
    if (!low) {
      cyl(x,1.202,z,.42,.42,.01,0x888d91,'steel',false);
      cyl(x+.26,1.216,z,.064,.064,.025,0x363737,'steel',false);
      cyl(x+.26,1.227,z,.048,.048,.012,0xbdc1b5,'steel',false);
    }
    cyl(x,.6,z,.463,.463,.125,0xf3f1dc,'steel',false);
    const paint = color===0xffba11 ? 0xff007a : 0xffc300;
    append(paintSleeve,x,.6,z,.465,1.17,.465,paint,'streaks',
      [0,Math.floor(paintRand()*sides)*2*Math.PI/sides,0],0,paintStreaks);
  }
  function crate(x,z,s=1.6) {
    box(x,s/2,z,s,s,s,0xba8048,'wood');
    const r = s*.5;
    for (const sign of [-1,1]) {
      const t = s*.09;
      for (const y of [t/2,s-t/2]) {
        box(x,y,z+sign*r,s,t,t,0xe5b67c,'wood',false);
        box(x+sign*r,y,z,t,t,s,0xe5b67c,'wood',false);
      }
      for (const a of [-1,1]) box(x+sign*r,r,z+a*r,t,s,t,0x725034,'wood',false);
      beam([x-r,t,z+sign*r],[x+r,s-t,z+sign*r],t,0xe5b67c,'wood');
      beam([x+sign*r,t,z-r],[x+sign*r,s-t,z+r],t,0xe5b67c,'wood');
    }
  }
  function container(x,z,color,alongX=true,stack=1) {
    const w = alongX ? 9 : 3, d = alongX ? 3 : 9;
    const backdrop = Math.abs(x)>50 || Math.abs(z)>50;
    if (!backdrop) solid(x,z,w,d,stack*3);
    for (let row=0; row<stack; row++) {
      const base = row*3;
      const steel = (u,y,v,l,h,t,c,material='steel') => {
        const [a,b] = alongX ? [u,v] : [v,u];
        box(x+a,base+y,z+b,alongX?l:t,h,alongX?t:l,c,material,false);
      };
      const coat = row ? 0x345476 : color;
      if (low && backdrop) {
        steel(0,1.5,0,8.96,2.96,2.96,coat);
        continue;
      }
      steel(0,1.5,0,8.86,2.94,2.88,coat);
      const edge = new THREE.Color(coat).multiplyScalar(.56);
      for (const a of [-1,1]) {
        // Nervuras, trilhos e travas da porta.
        for (let i=0; i<19; i+=low ? 2 : 1) steel((i-9)*.46,1.5,a*1.466,.19,2.76,.07,coat);
        for (const y of [.09,2.91]) steel(0,y,a*1.45,9,.18,.12,edge);
        for (const v of [-1.43,1.43]) steel(a*4.4,1.5,v,.2,3,.15,edge);
        const front = (distance,v) => alongX ? [x+a*distance,z-a*v] : [x+a*v,z+a*distance];
        steel(a*4.445,1.5,0,.03,2.94,.04,0x20222a);
        if (!low && !backdrop) {
          // Travessas das folhas, vedações e dobradiças laterais.
          for (const y of [.075,2.925]) steel(a*4.45,y,0,.09,.15,2.9,edge);
          for (const side of [-1,1]) {
            for (const y of [.4,1.21,1.92,2.6]) {
              steel(a*4.454,y,side*1.34,.066,.121,.28,0x898375,'rust');
            }
            for (const y of [.6,1.52,2.4]) steel(a*4.436,y,side*.72,.018,.034,1.35,edge);
          }
          const [sx,sz]=front(4.451,.65);
          const angle = (alongX ? Math.PI/2 : 0)+(a<0 ? Math.PI : 0);
          append(plane,sx,base+2.01,sz,.68,.53,1,0xf4f3df,'stencil',[0,angle,0],0,stencil);
        }
        for (const v of (low || backdrop ? [-.78,.78] : [-1.09,-.224,.224,1.09])) {
          const [rx,rz]=front(4.48,v);
          if (low || backdrop) steel(a*4.46,1.5,v,.08,2.82,.068,0xb1b4b6);
          else {
            cyl(rx,base+1.5,rz,.029,.029,2.83,0xbbbdbe,'steel',false);
            for (const y of [.24,.85,1.88,2.76]) steel(a*4.47,y,v,.13,.084,.094,0x474952);
          }
          const handle = v-Math.sign(v)*.12;
          steel(a*4.513,.97,handle,.055,.07,.31,0x53555b);
          steel(a*4.53,.97,handle,.037,.038,.28,0xb5b6ad);
        }
        const ry = (alongX ? 0 : Math.PI/2) + (a>0 ? 0 : Math.PI);
        const face = v => alongX ? [x+v*a,z+1.525*a] : [x+1.525*a,z-v*a];
        const [sx,sz] = face(-.45);
        sign(sx,base+1.6,sz,3.75,1.18,'SPLAT ARENA',0x141823,ry);
        const [px,pz] = face(2.83);
        if (!row) splash(px,1.34,pz,2.58,ry);
      }
    }
  }

  function flush() {
    for (const [key,b] of batches) {
      const geo = new THREE.BufferGeometry();
      for (const [name,size,values] of [
        ['position',3,b.positions],['normal',3,b.normals],['color',3,b.colors],['uv',2,b.uvs]
      ]) geo.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
      geo.setIndex(b.indices);
      const mesh = new THREE.Mesh(geo,b.mat);
      mesh.name = key;
      const decal = ['splash','streaks','stencil'].includes(key) || key.startsWith('sign');
      mesh.castShadow = !low && !decal && key!=='light';
      mesh.receiveShadow = !low;
      group.add(mesh);
    }
    batches.clear();
  }

  return {box,cyl,beam,solid,barrel,crate,container,sign,splash,rand,solids,flush,group,low,append};
}
