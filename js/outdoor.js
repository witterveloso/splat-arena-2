// As quatro arenas externas usam o mesmo lote de materiais e colisores de arenas.js.
import * as THREE from './vendor/three.module.min.js';
import {rng} from './arena-kit.js';

const PI = Math.PI;
const SIDES = [-1, 1];
const GOLD = 0xffba16, CYAN = 0x00cafa, PINK = 0xff116c, INK = 0x19283c;
const OAK = 0x995d34, SAND = 0xe3bb7b, WHITE = 0xfff1ca;

export function buildOutdoor(id, kit) {
  const layouts = { floresta: forest, castelo: castle, baseaerea: airfield, oeste: western };
  layouts[id](kit);
}

// A mesma folhagem recortada é distribuída nos planos dos galhos, em várias
// inclinações. Recorte alfa mantém a profundidade dos tiros e das sombras.
export function vegetation({group, low}, tree = false) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const n = tree ? 512 : 256, random = rng(723);
  canvas.width = canvas.height = n;
  if (tree) {
    for (let i=0; i<58; i++) {
      const a = i*2.4, d = Math.sqrt(random());
      const cx = 256+194*d*Math.sin(a), cy = 204+153*d*Math.cos(a);
      g.strokeStyle = '#524032';
      g.lineWidth = 1.3+random()*2;
      g.beginPath();
      g.moveTo(256,512);
      g.quadraticCurveTo(236+random()*40,315,cx,cy);
      g.stroke();
    }
    for (let j=0;j<105;j++) {
      const a = j*2.4, d = Math.sqrt(random());
      const cx = 256+194*d*Math.sin(a), cy = 210+151*d*Math.cos(a);
      for (let k=0;k<112;k++) {
        const r = random()*50;
        g.fillStyle = 'hsl('+(50+random()*45)+',37%,'+(17+random()*32+10*d)+'%)';
        g.beginPath();
        g.ellipse(cx+r*Math.sin(k), cy+r*Math.cos(k), 2+random()*4, 5+random()*8, random()*PI,0,PI*2);
        g.fill();
      }
    }
  } else {
    for (let i=0;i<170;i++) {
      const x = 33+random()*190, end = x+(x-128)*.29+(random()-.5)*58;
      const h = 255-random()*random()*192-34;
      g.fillStyle='hsl('+(46+random()*39)+',46%,'+(26+random()*47)+'%)';
      g.beginPath();
      g.moveTo(x,256);
      g.quadraticCurveTo(x-3, h, end, h);
      g.quadraticCurveTo(x+5,h,x+3,256);
      g.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const positions=[],colors=[],uv=[],indices=[];
  const p = new THREE.Vector3();
  return {
    add(x,y,z,width,h,angle,tilt,tint) {
      const offset=positions.length/3;
      const rot = new THREE.Euler(tilt,angle,0,'YXZ');
      for (const [u,v] of [[0,0],[1,0],[0,1],[1,1]]) {
        p.set((u-.5)*width,h*v,0).applyEuler(rot);
        positions.push(p.x+x,p.y+y,p.z+z);
        const c = v ? tint : tint*.3;
        colors.push(c,c,c);
        uv.push(u,v);
      }
      indices.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3);
    },
    flush() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({map, vertexColors:true, side:THREE.DoubleSide, alphaTest:.34});
      const foliage = new THREE.Mesh(geometry,mat);
      foliage.castShadow = !low && tree;
      foliage.receiveShadow = !low;
      group.add(foliage);
      return foliage;
    }
  };
}

function forest(kit) {
  const { box, cyl, solid, beam, barrel, crate, sign, splash, rand, low, append } = kit;
  const leaves = vegetation(kit,true), grass = vegetation(kit), detail = rng(909);
  const trunk = new THREE.CylinderGeometry(.23,1,1,low ? 8 : 14,4,true);
  const uv = trunk.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setXY(i, uv.getY(i)*4, uv.getX(i)*2);
  function pine(x, z, h, distant = false) {
    const radius = Math.min(.65, h * .04);
    const tint = .59+rand()*.59;
    append(trunk,x,h*.41,z,radius,h*.82,radius,0x756053,'wood');
    const count = distant ? (low ? 6 : 10) : (low ? 18 : 35);
    for (let i=0; i<count; i++) {
      const p=i/count, angle=i*2.4+detail()*.5;
      const y=h*(.28+p*.49), length=h*(.26+detail()*.14)*(1-p*.3);
      const tilt = 1.45 - p*1.09 + (detail()-.5)*.64;
      leaves.add(x,y,z,length*(distant ? 1.56 : 1),length,angle,tilt,tint*(.63+p*.58));
      if (!distant && i%3===0) {
        const r = length*Math.sin(tilt)*.51;
        beam([x,y,z], [x+r*Math.sin(angle), y+length*Math.cos(tilt)*.48, z+r*Math.cos(angle)], .073, 0x614838, 'wood');
      }
    }
    if (!distant) {
      solid(x,z,radius*2,radius*2,h*.6);
      cyl(x, 2.18, z, radius*(1-2.12/h), radius*(1-1.88/h), .18, GOLD, 'fabric', false);
      for (let i = 0; i < 3; i++) {
        const a = i * PI * 2 / 3 + rand();
        beam([x,1,z],[x+1.04*Math.sin(a),0,z+1.04*Math.cos(a)],.24,0x685141,'wood');
        for(let j=0;j<5;j++)
          grass.add(x+detail()*2-1,0,z+detail()*2-1,1.34,.29+detail()*.62,detail()*PI,.03,.87);
      }
    }
  }

  // A sede elevada marca o cruzamento das rotas entre as torres.
  function lookout(x, z, name) {
    for (const i of SIDES) for (const j of SIDES) {
      box(x + i * 3, 3.2, z + j * 2, .4, 6.4, .4, OAK, 'wood');
      beam([x + i * 3, 1.7, z + j * 2], [x + i * 1.4, 3.3, z + j * 2], .25, OAK, 'wood');
    }
    box(x, 3.5, z, 7.9, .45, 5.9, 0x713f24, 'wood', false);
    solid(x, z, 7.9, 5.9, .45, 3.275);
    solid(x, z, 6.6, 4.65, 2.56, 3.725);
    box(x, 4.32, z, 6.6, 1.2, 4.65, 0xa07d4e, 'wood', false);
    box(x, 5.42, z, 6, 1.04, 4, 0x667182, 'glass', false);
    for (const s of SIDES) {
      for (let i = -2; i <= 2; i++)
        box(x + i, 5.42, z + s * 2.04, .12, 1, .14, INK, 'steel', false);
      box(x, 6.32, z + s * 1.37, 8, .18, 3.1, 0x315652, 'steel', false, [s * .29, 0, 0]);
      sign(x, 4.31, z + s * 2.36, 5, 1.06, name, 0x173d36, s < 0 ? PI : 0);
    }
    flag({ box, cyl }, x - 2.6, 6.45, z, GOLD);
    box(x, .66, z, 3.8, 1.32, 1.8, 0x738451, 'fabric');
    splash(x, .72, z + .92, 1.4);
  }

  for (let i = 0; i < 84; i++) {
    const a = i * 2 * PI / 84, r = 53 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) + rand() * 9;
    pine(r * Math.cos(a), r * Math.sin(a), 9 + rand() * 17, true);
  }
  lookout(0, 7, 'BASE • 01');
  lookout(-29, -15, 'BASE • 02');
  lookout(29, -15, 'BASE • 03');

  for (const s of SIDES) {
    for (const [x, z] of [[5, 29], [13, 37], [19, 29], [30, 34], [42, 23],
      [11, 15], [32, 11], [20, 6], [43, 0], [10, -5], [17, -15],
      [4, -23], [17, -31], [27, -40], [43, -35], [39, -16], [5, -42]]) {
      pine(s * x + rand() - .5, z + rand() - .5, 11 + rand() * 7);
    }
    for (const [x,z] of [[8, 20], [23, 18], [35, 27], [23, -3], [7, -14], [32, -29], [13, -39]]) {
      // Pilhas de toras travadas por estacas nas laterais.
      for (let j = 0; j < 4; j++)
        cyl(s*x, .24 + j*.47, z, .24, .24, 5, OAK, 'wood', false, [0, 0, PI/2]);
      for (const side of SIDES)
        box(s*x + side*1.9, 1, z+.26, .2, 2, .18, 0x693f24, 'wood', false);
      solid(s*x, z, 5, .62, 1.89);
      splash(s*x, 1.18, z+.36, 1);
    }
    for (const [x,z] of [[26, 39], [40, 13], [4, -5], [40, -25], [16, -23]]) {
      crate(s*x, z, 1.68);
      barrel(s*(x+1.55), z, s < 0 ? PINK : CYAN);
    }
    // Sacos de areia e a sinalização na trilha para a primeira torre.
    for (let y=0; y<5; y++) {
      for (let j=-1; j<=1; j++)
        box(s*(4.54+j*1.2+.12*(y%2)), .16+y*.32, 27, 1.19, .326, .78, y%2 ? 0xa69c67 : 0x908450, 'fabric', false, [0,rand()*.08,0]);
    }
    solid(s*4.6, 27, 3.68, .78, 1.6);
    splash(s*3.68, .82, 27.46, 1.48);
    for (let i=0; i<9; i++) {
      const x = s*(3.6+rand()*1.9), z = 27.7 + rand()*.54, height = .24+rand()*.54;
      grass.add(x,0,z,1.16,height,rand()*PI,rand()*.25,.85);
    }
    barrel(s*2.11, 26.67, s<0 ? PINK : CYAN);
  }
  for (let i=0;i<(low?430:1360);i++) {
    const x=detail()*96-48, z=detail()*96-48;
    grass.add(x,0,z,.47+detail(),.09+detail()*.37,detail()*PI,.03,.73+detail()*.4);
  }
  leaves.flush();
  grass.flush();
}

function flag({ box, cyl }, x, y, z, color) {
  cyl(x, y+1.65, z, .055, .073, 3.3, INK, 'steel', false);
  box(x+.77, y+2.63, z, 1.55, 1.04, .05, color, 'fabric', false);
  box(x+1.96, y+2.6, z+.16, .94, .98, .05, color, 'fabric', false, [.035, -.37, 0]);
}

function castle({ box, cyl, beam, crate, sign, splash, solid, rand }) {
  const STONE = 0xc5b8a1, ROOF = 0x355176, TRIM = 0xe6d9ba;
  const kit = { box, cyl };

  function battlements(x, z, length, height, alongX) {
    box(x, height/2, z, alongX ? length : 1.45, height, alongX ? 1.45 : length, STONE, 'brick');
    box(x, height-.34, z, alongX ? length : 1.88, .36, alongX ? 1.88 : length, TRIM, 'rock', false);
    for (let l = 1; l < length; l += 2) {
      box(x+(alongX ? l-length/2 : 0), height+.56, z+(alongX ? 0 : l-length/2), 1.12, 1.12, 1.12, STONE, 'brick', false);
    }
  }
  function tower(x, z, height, color, roof = true) {
    const half = 2.35;
    box(x, height/2, z, half*2, height, half*2, STONE, 'brick');
    for (const y of [.44, height*.52, height-.75])
      box(x, y, z, 4.95, .45, 4.95, TRIM, 'rock', false);
    for (const s of SIDES) {
      for (const i of [-1.8, 0, 1.8]) {
        box(x+i, height+.46, z+s*1.99, 1, .92, .85, STONE, 'brick', false);
        if (!i) box(x+s*1.99, height+.46, z, .85, .92, 1, STONE, 'brick', false);
      }
      for (const i of [-1.35, 1.35]) {
        box(x+i, height-2.12, z+s*2.37, .34, 1.45, .06, INK, 'flat', false);
        box(x+s*2.37, height-2.12, z+i, .06, 1.45, .34, INK, 'flat', false);
      }
      box(x, height-2.92, z+s*2.52, 1.58, 4.4, .1, color, 'fabric', false);
      for (const dx of SIDES) beam([x, height-4.83, z+s*2.61],
        [x+.75*dx, height-4, z+s*2.61], .1, GOLD, 'fabric');
    }
    if (roof) {
      cyl(x, height+2.78, z, .14, 3.46, 6.15, ROOF, 'steel', false);
      flag(kit, x, height+5.6, z, color);
    } else flag(kit, x, height, z, color);
    splash(x-.8, 1.1, z+2.37, 1.7);
  }
  function gateway(z, color, name) {
    for (const s of SIDES) tower(5.5*s, z, 9.5, color, false);
    box(0, 7, z, 6.4, 4.8, 2, STONE, 'brick', false);
    solid(0, z, 6.4, 2, 4.8, 4.6);
    for (let i=-3; i<=3; i++)
      box(i, 4.08, z, .18, 1.28, .2, INK, 'steel', false);
    for (const s of SIDES)
      sign(0, 6.78, z+s*1.04, 5.85, 1.9, name, INK, s < 0 ? PI : 0);
    for (let i = -2; i <= 2; i += 2)
      box(i, 9.9, z, .95, 1.1, 1.15, STONE, 'brick', false);
  }

  for (let i=0; i<30; i++) {
    const a = i*2*PI/30;
    cyl(Math.cos(a)*86, 0, Math.sin(a)*86, rand()*4, 21, 22+rand()*39, 0x687d7e, 'rock', false);
  }
  gateway(17, CYAN, 'FORTALEZA');
  gateway(-17, PINK, 'FORTALEZA');
  tower(0, 0, 16, GOLD);
  box(0, .002, 0, 5.8, .012, 83, 0xc9b595, 'brick', false);
  for (const s of SIDES) {
    box(s*2.93, .006, 0, .16, .012, 83, TRIM, 'rock', false);
    for (let j = -5; j <= 5; j++) {
      const z=j*7, x=s*2.42;
      box(x, .009, z, .51, .011, .51, 0x8f6645, 'brick', false, [0, PI/4, 0]);
    }
    for (const t of SIDES) {
      tower(s*29, t*17, 12, t > 0 ? CYAN : PINK);
      battlements(15*s, 17*t, 14, 5, true);
      battlements(29*s, 8.5*t, 12, 5, false);
      battlements(14*s, 7*t, 8, 1.95, false);
      battlements(39*s, 30*t, 10, 2.45, true);
      battlements(24*s, 37*t, 8, 2.8, false);
      tower(40*s, 4*t, 7.1, t > 0 ? CYAN : PINK, false);
      for (const [x,z] of [[5,29],[17,34],[24,9],[34,14],[37,23],[9,4]]) {
        crate(s*x, t*z, 1.84);
        if (x < 20) crate(s*(x+1.72), t*z, 1.35);
        if (x===5) splash(s*x, 1.06, t*(z+1.05), 1.65, t<0 ? PI : 0);
      }
    }
    battlements(0, 43*s, 22, 3.8, true);
    battlements(21*s, 0, 8, 1.27, true);
    battlements(0, 9*s, 4, 1.31, true);
  }
}

function airfield({ box, cyl, beam, barrel, crate, container, splash, sign, solid }) {
  const BLUE = 0x2564a1, SILVER = 0xc9d6df;
  function marking(x, z, w, d, color = WHITE) {
    box(x, .012, z, w, .016, d, color, 'concrete', false);
  }

  // Avião de exibição no pátio, alinhado à pista.
  function airplane(x, z, color) {
    const wheel = [0, 0, PI/2], axis = [PI/2, 0, 0];
    cyl(x, 1.88, z, .99, .4, 8, color, 'steel', false, axis);
    solid(x, z, 1.6, 8.1, 1.67, 1);
    cyl(x, 1.88, z+4.1, 1, 1, .66, GOLD, 'steel', false, axis);
    cyl(x, 1.88, z+4.46, .85, .85, .16, INK, 'steel', false, axis);
    cyl(x, 1.88, z+4.92, .03, .39, .61, SILVER, 'steel', false, axis);
    for (let i=0; i<3; i++) {
      const a = (i/3)*2*PI+.18;
      const blade = (d) => [x+Math.sin(a)*d, 1.88+Math.cos(a)*d, z+4.65];
      beam(blade(.2), blade(1.49), .155, INK);
      beam(blade(1.49), blade(1.74), .155, GOLD);
    }
    box(x, 2.77, z+.55, 1.17, .84, 2.2, 0x668cbd, 'glass', false);
    box(x, 2.68, z+1.95, 1.12, .25, 1.29, 0x799ecc, 'glass', false, [.84,0,0]);
    for (const dz of [-.59,.41,1.6])
      box(x, 2.75, z+dz, 1.19, .94, .08, INK, 'steel', false);
    box(x, 2.66, z-3.4, .28, 2.6, 1.68, color, 'steel', false, [-.32,0,0]);
    box(x, 3.8, z-3.76, .31, .23, 1.58, GOLD, 'steel', false);
    box(x, 1.89, z-3.17, 5, .18, 1.4, color, 'steel', false);
    for (const s of SIDES) {
      box(x+4*s, 1.43, z+1.6, 7.6, .32, 2.44, color, 'steel', false);
      box(x+7.55*s, 1.43, z+1.6, .58, .33, 2.46, GOLD, 'steel', false);
      solid(x+4*s, z+1.6, 7.68, 2.44, .32, 1.27);
      beam([x+1.4*s, 1.35, z+1.72], [x+2*s, .37, z+1.72], .16, SILVER);
      cyl(x+2*s, .49, z+1.72, .49, .49, .38, INK, 'flat', false, wheel);
      cyl(x+2*s, .49, z+1.72, .22, .22, .42, SILVER, 'steel', false, wheel);
    }
    box(x, .96, z-3.32, .16, 1.59, .18, SILVER, 'steel', false);
    cyl(x, .32, z-3.32, .32, .32, .24, INK, 'flat', false, wheel);
  }

  function hangar(x,z,color,number) {
    // Telhados em arco e portões metálicos com portas de serviço.
    box(x, 3, z, 14, 6, 10, SILVER, 'steel');
    cyl(x, 5.98, z, 7, 7, 10, 0x637589, 'steel', false, [PI/2,0,0]);
    solid(x, z, 12, 10, 6, 6);
    for (const s of SIDES) {
      box(x, 2.96, z+5.04*s, 12, 5.9, .12, 0x566371, 'steel', false);
      box(x, 5.07, z+5.16*s, 12, .74, .15, 0x71869b, 'glass', false);
      for (let i=-5; i<=5; i++)
        box(x+i, 2.95, z+5.25*s, .09, 5.9, .1, 0x92a4b3, 'steel', false);
      box(x, 6.25, z+5.12*s, 13.96, .44, .28, color, 'steel', false);
      sign(x, 8.51, z+5.04*s, 8, 2.6, 'HANGAR 0'+number, INK, s<0 ? PI : 0);
      splash(x-3, 1.55, z+5.32*s, 2.53, s<0 ? PI : 0);
    }
  }

  for (let i=-40; i<45; i+=8) marking(0, i, .37, 4);
  for (const s of SIDES) {
    marking(7*s, 0, .28, 97);
    marking(8*s, 0, .12, 97, GOLD);
    for (const t of SIDES) {
      for (let i=1; i<6; i++) marking(s*(i+.2), 35*t, .67, 7);
      for (let i=0; i<7; i++) marking(29*s, (3+7*i)*t, 39, .13, GOLD);
      hangar(29*s, 23*t, t>0 ? CYAN : PINK, (s>0 ? 1:2)+(t>0 ? 0:2));
      container(15*s, 26*t, t>0 ? BLUE : 0xb93252, false);
      container(38*s, 8*t, GOLD, true);
      container(30*s, 39*t, BLUE, true, 2);
      for (const [x,z] of [[11,14], [18,38], [21,7], [42,32], [41,16]]) {
        crate(s*x, t*z, 1.72);
        barrel(s*(x+1.6), t*z, t>0 ? CYAN : PINK);
      }
      const x = s*5.32, z = t*28;
      box(x, .72, z, 4.23, 1.44, 1.2, GOLD, 'concrete');
      for (let i=-3; i<=3; i++)
        box(x+i*.53, .72, z+t*.62, .28, 1.45, .04, INK, 'steel', false, [0, 0, -.36]);
      splash(x-s*1.12,.65,z+t*.68,1.26,t<0 ? PI : 0);
      for (const side of SIDES) {
        cyl(x+side*1.67,1.49,z,.18,.22,.1,INK,'steel',false);
        cyl(x+side*1.67,1.7,z,.12,.15,.32,0xff6300,'light',false);
      }
    }
    // Torres de controle nas duas extremidades.
    const x = 13*s, z = 44*s;
    cyl(x, 7, z, 2.4, 3, 14, SILVER, 'concrete');
    cyl(x, 14, z, 5.3, 3, 2.6, INK, 'steel', false);
    cyl(x, 16.7, z, 5.8, 5.2, 3, 0x6887ad, 'glass', false);
    cyl(x, 18.45, z, 5.95, 5.95, .55, WHITE, 'steel', false);
    for (let i=0; i<14; i++) {
      const a = i*2*PI/14;
      beam([x+5.1*Math.sin(a), 15, z+5.1*Math.cos(a)], [x+5.9*Math.sin(a), 18.35, z+5.9*Math.cos(a)], .19, INK);
    }
    for (let i=0; i<6; i++)
      cyl(x, 19.26+i, z, .18, .22, 1, i%2 ? PINK : WHITE, 'steel', false);
  }
  airplane(0, 12, BLUE);
  container(0,-16, 0xd43757);
  airplane(25, -2.5, 0xb03848);
  airplane(-25, -2.5, 0xb03848);
}

function western({ box, cyl, beam, crate, barrel, solid, sign, splash, rand }) {
  const RED = 0xb95436, TEAL = 0x397d7a, BRASS = 0xd7ae57;

  function storefront(x, z, color, name, tall) {
    const h = tall ? 7.6 : 5.25;
    box(x, h/2, z, 10, h, 8, color, 'wood');
    box(x, h+.1, z, 10.35, .28, 8.4, 0x684332, 'wood', false);
    for (const s of SIDES) {
      const front = z+s*4;
      if (tall) {
        for (const y of [.43, 3.02, 6.47])
          box(x+s*5.06, y, z, .16, .18, 8.1, OAK, 'wood', false);
        for (const offset of [-2.5, 0, 2.5]) {
          box(x+s*5.05, 4.72, z+offset, .16, 1.89, 1.45, 0x698595, 'glass', false);
          box(x+s*5.17, 4.72, z+offset, .13, 1.98, .12, SAND, 'wood', false);
          box(x+s*5.17, 3.73, z+offset, .19, .13, 1.66, SAND, 'wood', false);
        }
      }
      box(x, h-.7, front, 8.9, 2.76, .32, color, 'wood', false);
      box(x, h+.71, front, 9.3, .24, .47, SAND, 'wood', false);
      sign(x, h-.43, front+s*.19, 7.6, 1.68, name, 0x412c21, s<0 ? PI : 0);
      box(x, 1.31, front+s*.05, 2.3, 2.62, .16, 0x392219, 'wood', false);
      for (const i of SIDES) {
        box(x+i*.53, 1.43, front+s*.16, .98, 1.4, .18, SAND, 'wood', false);
        box(x+i*4.85, h/2, front, .26, h, .35, OAK, 'wood', false);
        for (const y of tall ? [1.45,4.55] : [1.45]) {
          box(x+i*3, y, front+s*.05, 1.95, 1.84, .17, 0x647089, 'glass', false);
          for (const j of [-1,0,1]) {
            box(x+i*3+j, y, front+s*.17, .14, 2.04, .19, SAND, 'wood', false);
            box(x+i*3, y+.92*j, front+s*.17, 2.26, .12, .19, SAND, 'wood', false);
          }
        }
      }
      // Varandas abertas com tirantes acima da zona de movimento.
      box(x, 3.09, front+1.04*s, 10.5, .23, 2.42, OAK, 'wood', false, [.19*s,0,0]);
      for (const i of [-4, -1.4, 1.4, 4])
        beam([x+i,2.24,front], [x+i,2.89,front+1.91*s], .18, OAK, 'wood');
      splash(x-1.65, 1.42, front+.21*s, 1.48, s<0 ? PI : 0);
    }
  }

  function windmill(x, z) {
    for (const i of SIDES) for (const j of SIDES) {
      beam([x+2*i,0,z+2*j], [x+.22*i,12,z+.22*j], .24, OAK, 'wood');
      box(x+1.8*i, 1, z+1.8*j, .5, 2, .5, OAK, 'wood');
    }
    for (let k=0; k<3; k++)
      box(x, 3+k*3, z, 3.66-.84*k, .29, 3.66-.84*k, OAK, 'wood', false);
    for (let k=0; k<12; k++) {
      const a=k*PI/6;
      const point = r => [x+Math.sin(a)*r, 12+Math.cos(a)*r, z+.84];
      beam(point(0), point(4.95), .12, INK);
      box(...point(3.73), .95, 2.48, .12, k%3 ? 0xc4bcab : RED, 'steel', false, [0,.36,-a]);
    }
    cyl(x, 12, z+.65, .48, .48, 1.53, RED, 'steel', false, [PI/2,0,0]);
  }

  function wagon(x, z) {
    box(x, 1.08, z, 4.54, 1.14, 1.89, OAK, 'wood', false);
    solid(x, z, 4.54, 2.33, 1.65);
    for (const s of SIDES) {
      for (const t of SIDES) {
        cyl(x+1.59*t, .65, z+s, .65, .65, .28, 0x523522, 'wood', false, [PI/2,0,0]);
        cyl(x+1.59*t, .65, z+1.17*s, .19, .19, .2, BRASS, 'steel', false, [PI/2,0,0]);
      }
      for (const i of [-2,0,2]) box(x+i, 1.18, z+.98*s, .16, 1.21, .16, INK, 'steel', false);
      splash(x+.7, 1.33, z+1.01*s, 1, s<0 ? PI : 0);
    }
  }

  for (let i=0; i<34; i++) {
    const a = i*PI/17, h = rand()*24 + 7, r = 3+rand()*8;
    const x = 85*Math.sin(a), z = 85*Math.cos(a);
    cyl(x, h/2, z, r, r+8, h, 0xc26e4a, 'rock', false);
    cyl(x, h, z, r+.5, r+1, 1.5, 0xc58554, 'rock', false);
  }
  for (const s of SIDES) {
    storefront(s*12, s*17, TEAL, 'HOTEL', true);
    storefront(-s*12, s*17, RED, 'SALOON', true);
    storefront(s*15, 0, BRASS, 'BANCO', false);
    storefront(s*29, s*30, OAK, 'ESTAÇÃO', false);
    storefront(-s*29, s*30, TEAL, 'XERIFE', false);
    storefront(s*33, 0, RED, 'ARMAZÉM', true);
    windmill(s*4.6, s*8);
    for (const [x,z] of [[4,28], [15,37], [24,10], [32,16], [43,28], [42,4], [3,21]]) {
      crate(s*x, s*z, 1.76);
      barrel(s*(x+1.51), s*z, s>0 ? CYAN : PINK);
      if (x===4) splash(s*x, .86, s*(z+1.01), 1.24, s<0 ? PI : 0);
    }
    for (const [x,z] of [[27,16],[39,38],[18,30],[5,43],[42,12],[25,2]]) {
      const h = 3.5 + rand()*2;
      cyl(s*x, h/2, s*z, .28, .43, h, 0x497143, 'leaf');
      for (const side of SIDES) {
        const y = 1.75+side*.49;
        beam([s*x,y,s*z], [s*x+side*.88,y+.3,s*z], .4, 0x497143, 'leaf');
        cyl(s*x+side*.88, y+.82, s*z, .18, .21, 1.35, 0x497143, 'leaf', false);
      }
    }
    wagon(-s*4, s*25);
    wagon(-s*5, s*9);
    wagon(s*22, -s*16);
    wagon(s*38, s*20);
  }
  wagon(0,0);
}
