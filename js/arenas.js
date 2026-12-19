// Todos os campos têm 100 × 100 m. A base azul fica em (0, 34), voltada para -Z.
import * as THREE from './vendor/three.module.min.js';
import { createKit } from './arena-kit.js';
import { buildOutdoor } from './outdoor.js';

const PI = Math.PI, SIDES = [-1, 1];
const BLUE = 0x0076cd, RED = 0xd92b3a, YELLOW = 0xffba11, CYAN = 0x00caff;
const INK = 0x192538, STEEL = 0x596775, WHITE = 0xebe8d9, PINK = 0xf10b75;
const FIELDS = {
  porto: [port, 'asphalt', 0x9a9da0],
  floresta: [null, 'grass', 0x88a54b],
  castelo: [null, 'grass', 0xc4b773],
  baseaerea: [null, 'asphalt', 0x80868f],
  oeste: [null, 'sand', 0xfacf7f],
  arena: [speedball, 'grass', 0x5ba175],
  galpao: [warehouse, 'concrete', 0x9a9a93],
  favela: [neighborhood, 'concrete', 0xc8b6a2],
  ferro: [railway, 'rock', 0xaa9080],
  cidade: [city, 'asphalt', 0x777e83],
  apocalipse: [ruins, 'asphalt', 0x755a53]
};

function atmosphere(id, group, scene, low) {
  const dusk = id==='apocalipse', indoor = id==='galpao', warm = id==='oeste' || id==='ferro';
  const horizon = new THREE.Color(dusk ? 0xff8651 : warm ? 0xffdec3 : 0xd9edf6);
  const zenith = new THREE.Color(dusk ? 0x461e3f : warm ? 0x506c9f : 0x1462cb);
  const glow = new THREE.Color(dusk ? 0xff9c60 : warm ? 0xffdcaf : 0xfff3db);
  const sun = new THREE.DirectionalLight(glow, indoor ? 1.85 : 2.45);
  sun.position.set(-41, dusk ? 35 : warm ? 49 : 65,28);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65,near:.5,far:170});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.035;
  sun.shadow.bias=-.00018;
  group.add(sun, new THREE.HemisphereLight(dusk ? 0xc9a1b7 : 0xe0eeff, dusk ? 0x965347 : 0x9298ab, indoor ? 2.14 : 1.86));
  scene.fog = new THREE.FogExp2(indoor ? 0xadc5dc : horizon, dusk ? .014 : .009);
  scene.background = horizon;

  // Domo de céu centrado na câmera, nuvens e brilho solar no infinito.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1,24,12),new THREE.ShaderMaterial({
    uniforms: {
      horizon:{value:horizon}, zenith:{value:zenith}, glow:{value:glow},
      sun:{value:sun.position.clone().normalize()}
    },
    side:THREE.BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position,1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader:`
      varying vec3 vDir;
      uniform vec3 horizon, zenith, sun, glow;
      float hash(vec2 p){
        vec3 p3 = fract(vec3(p.xyx) * .1031);
        p3 += dot(p3,p3.yzx + 33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), a=fract(p);
        a=a*a*(3.-2.*a);
        return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),a.x),a.y);
      }
      void main(){
        vec3 d=normalize(vDir);
        vec3 sky=mix(horizon,zenith,smoothstep(-.02,.73,d.y));
        vec2 p=d.xz*2.4/max(.09,d.y);
        float clouds=.56*noise(p)+.26*noise(p*2.7)+.12*noise(p*6.1)+.06*noise(p*14.);
        sky=mix(sky,glow,smoothstep(.5,.74,clouds)*.84*smoothstep(.08,.35,d.y));
        float angle=max(0.,dot(d,sun));
        sky+=glow*(.75*pow(angle,17.)+2.*pow(angle,1200.));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  group.add(sky);
}

function perimeter(id, {box,sign,splash}) {
  const h = id==='galpao' ? 12 : 2.5;
  const wall = ['floresta','oeste'].includes(id) ? 'wood' : ['castelo','favela'].includes(id) ? 'brick' : 'concrete';
  const color = wall==='wood' ? 0xaf8059 : wall==='brick' ? 0xc19478 : 0x8d96a3;
  for (const s of SIDES) {
    box(0,h/2,s*50,100,h,.8,color,wall);
    box(s*50,h/2,0,.8,h,100,color,wall);
    for (const x of [-36,-20,4,20,36]) {
      sign(x,1.35,s*49.58,5,1.5,'SPLAT ARENA',INK,s<0 ? 0 : PI);
      sign(s*49.58,1.35,x,5,1.5,'SPLAT ARENA',INK,-s*PI/2);
      splash(x+4,1.2,s*49.55,2.1,s<0 ? 0 : PI);
    }
    for (let j=-48;j<=48;j+=8) {
      box(j,h/2,s*49.6,.38,h+.6,.4,INK,'steel',false);
      box(s*49.6,h/2,j,.4,h+.6,.38,INK,'steel',false);
    }
    box(0,h,s*50,100,.16,1,s>0 ? BLUE : RED,'steel',false);
    box(s*50,h,0,1,.16,100,INK,'steel',false);
  }
}

export function buildArena(id,scene,lowQuality=false) {
  if (!Object.hasOwn(FIELDS,id)) throw new Error('Arena desconhecida: '+id);
  const [layout,kind,color] = FIELDS[id];
  const previous = {background:scene.background, fog:scene.fog};
  const group = new THREE.Group();
  group.name = 'arena-'+id;
  scene.add(group);
  atmosphere(id,group,scene,lowQuality);
  const kit = createKit(group,lowQuality,id.length*113);
  kit.box(0,-.2,0,100,.4,100,color,kind,false);
  perimeter(id, kit);
  if (layout) layout(kit);
  else buildOutdoor(id,kit);
  for (let i=0; i<64; i++) kit.splash(kit.rand()*94-47,.018,kit.rand()*94-47,.45+kit.rand()*1.1,0,true);
  kit.flush();
  const update = id==='apocalipse' ? embers(group,kit.rand,lowQuality) : () => {};
  return {
    solids:kit.solids,
    update,
    dispose() {
      scene.remove(group);
      Object.assign(scene,previous);
      group.traverse(obj=>{
        obj.geometry?.dispose();
        obj.material?.map?.dispose();
        obj.material?.dispose();
        obj.shadow?.dispose();
      });
      group.clear();
    }
  };
}

function crane({box,beam,sign},x,z,tone) {
  for (const i of SIDES) {
    for (const j of SIDES) {
      beam([x+i*7,0,z+j*5],[x+i*4,22,z+j*3],1.25,tone);
      beam([x+i*7,4,z+j*5],[x-i*4,20,z+j*3],.46,tone);
      beam([x+i*6,14,z+j*4],[x,31,z],.44,tone);
    }
    beam([x,31,z],[x+i*24,21,z],.18,INK);
    box(x,21,z+i*1.9,50,1.5,1.1,tone,'steel',false);
    beam([x+13+i,21,z],[x+13+i,11,z],.075,INK);
  }
  box(x+13,11,z,6,.84,2.8,YELLOW,'steel',false);
  box(x-19,22,z,6,4,5.5,INK,'steel',false);
  box(x-13,18.76,z,4,3,3.5,0x7f919e,'glass',false);
  sign(x-19,22,z+2.8,5.6,1.8,'SPLAT ARENA');
}

function stripes({box},x,z,w,d,color=YELLOW) {
  box(x,.006,z,w,.012,d,color,'steel',false);
}

function port(k) {
  const {box,beam,sign,crate,container,barrel,splash} = k;
  crane(k,-17,-57,0xff6a00);
  crane(k,34,-64,YELLOW);
  crane(k,8,57,0xff6a00);
  for (const s of SIDES) {
    for (const t of SIDES) {
      for (const z of [5,18,31,44]) {
        container(55*s,t*z,[RED,BLUE,YELLOW,INK][(z-5)/13],false,2);
      }
      for (const [x,z,alongX] of [[42,7,false],[29,4,true],[37,22,true],[40,37,false],[22,35,false],[19,17,true]]) {
        container(x*s,z*t,s===t ? YELLOW : RED,alongX,x>30 ? 2 : 1);
      }
      for (const [x,z] of [[16,8],[29,27],[29,36],[37,14],[8,40],[43,45]]) crate(x*s,z*t,1.95);
    }
    for (const x of [-23,-3.4,3.4,23]) stripes(k,x,s*24,.15,45);
    for (let z=2; z<47; z+=5) stripes(k,0,z*s,.1,2.4,WHITE);
    for (const x of [-10,10]) {
      container(x,27*s,x>0 ? YELLOW : BLUE,true);
      crate((x>0 ? 1 : -1)*6.8,29.48*s,1.82);
      barrel((x>0 ? 1 : -1)*5.29,29.77*s, x>0 ? PINK : YELLOW);
    }
    container(s*8,s*12,s>0 ? RED : BLUE,false,2);
    container(-s*7.8,s*9,0x00a8b5,false);
    crate(-s*2.6,17*s,1.95);
    barrel(-s*1.16,17*s,BLUE);
    for (const t of SIDES) {
      box(t*13,4.2,s*22,.38,8.4,.38,INK,'steel');
      beam([t*13,5,s*22],[t*10,8,s*22],.31,INK);
    }
    box(0,8,s*22,26,1,.33,INK,'steel');
    box(0,8,s*22,12,3,.42,INK,'steel');
    sign(0,8,s*22+.23,10.5,3,'SPLAT ARENA');
    sign(0,8,s*22-.23,10.5,3,'SPLAT ARENA',INK,PI);
    for (let x=-12; x<=12; x+=.62) {
      if (Math.abs(x)>6.4) box(x,8,s*22,.32,.97,.4,YELLOW,'steel',false,[0,0,-.4]);
    }
    splash(1.4,.022,s*29.7,2,0,true,CYAN);
    splash(-2,.022,s*30.35,1.3,0,true,PINK);
    splash(-4.07,.022,s*28,2.5,0,true,YELLOW);
    splash(-7,1.09,s*30.5,1.78,s<0 ? PI : 0,false,PINK);
    splash(7,.95,s*30.5,1.64,s<0 ? PI : 0,false,CYAN);
  }
  container(0,0,YELLOW);
  for (const s of SIDES) {
    crate(s*19,0,2.4);
    barrel(s*17.2,0,RED);
  }
}

function speedball({box,cyl,sign,splash,beam}) {
  const lane = (x,z,w,d) => box(x,.008,z,w,.012,d,WHITE,'flat',false);
  for (let z=-40; z<=40; z+=10) lane(0,z,86,.13);
  for (const s of SIDES) {
    lane(s*43,0,.15,80);
    for (let i=0; i<10; i++) {
      box(0,.35+i*.52,s*(51+i),100,.55,1.05,i%2 ? INK : STEEL,'steel',false);
      box(s*(51+i),.35+i*.52,0,1.05,.55,100,i%2 ? INK : STEEL,'steel',false);
    }
    box(0,8,s*57,100,.42,16,INK,'steel',false);
    box(s*57,8,0,16,.42,100,INK,'steel',false);
    for (const x of [-41,-20,0,20,41]) {
      box(x,4,s*56,.5,8,.5,INK,'steel',false);
      box(s*56,4,x,.5,8,.5,INK,'steel',false);
    }
    for (const t of SIDES) {
      const x = 46*s, z = 45*t;
      box(x,8,z,.6,16,.6,STEEL,'steel');
      box(x,16,z,6.5,3.4,.5,INK,'steel',false);
      for (let i=-3;i<=3;i++) for (let j=-1;j<=1;j++) {
        box(x+i*.9,16+j,z-.29*t,.78,.82,.13,0xfffbe4,'light',false);
      }
      beam([x,12,z],[x+3,16,z],.22,STEEL);
    }
    const c = s>0 ? BLUE : PINK;
    for (const t of SIDES) {
      for (const [x,z,h,taper] of [[7,28,3,0],[17,24,3.7,1],[29,29,3,1],[37,17,2.6,0],[29,7,3.2,1],[14,8,3,0],[38,35,2,0],[5,12,2.7,1],[21,13,2.4,0]]) {
        const top = taper ? .23 : 1.5;
        cyl(t*x,h/2,s*z,top,1.5,h,c,'fabric');
        cyl(t*x,.2,s*z,1.55,1.55,.4,INK,'fabric',false);
        cyl(t*x,h,s*z,top*.9,top,.18,YELLOW,'fabric',false);
        if (!taper) {
          cyl(t*x,h*.78,s*z,1.51,1.51,.32,YELLOW,'fabric',false);
          sign(t*x,h*.51,s*z+1.53,2.26,.75,'SPLAT ARENA');
        }
      }
      box(t*23,.66,s*25,2.2,1.32,9,c,'fabric');
      box(t*10,.66,s*18,8,1.32,2.2,c,'fabric');
    }
    for (const x of [9,21,36]) cyl(s*x,1.5,0,1.25,1.5,3,YELLOW,'fabric');
    box(0,.63,24*s,5,1.26,1.5,c,'fabric');
    splash(-1,.64,24.76*s,1.25,s<0 ? PI : 0,false,YELLOW);
    splash(-.6,1.2,s*1.92,2.3,s<0 ? PI : 0);
  }
  box(0,2.05,0,8,4.1,3.8,INK,'fabric');
  for (const s of SIDES) sign(0,2,s*1.93,7,2.25,'SPLAT ARENA',INK,s<0 ? PI : 0);
}

function warehouse(k) {
  const {box,beam,container,crate,barrel,sign,splash} = k;
  for (const x of [-42,-21,0,21,42]) {
    box(x,12,0,16,.45,100,STEEL,'steel');
    for (const i of SIDES) {
      box(x+8.14*i,11.5,0,.3,1,100,INK,'steel');
      for (let z=-45;z<=45;z+=10) {
        box(x+5*i,10.66,z,1.35,.18,6,0xfff2b0,'light',false);
      }
    }
  }
  for (let z=-40;z<=40;z+=10) {
    for (const h of [9.75,11.85]) box(0,h,z,100,.28,.3,INK,'steel');
    for (let x=-50;x<50;x+=5) beam([x,x%10 ? 9.75 : 11.85,z],[x+5,x%10 ? 11.85 : 9.75,z],.23,YELLOW);
  }
  for (const s of SIDES) {
    for (const x of [4,16,32]) stripes(k,s*x,0,.16,97);
    for (const t of SIDES) {
      for (const x of [14,32]) for (const z of [10,30]) {
        box(s*x,5,t*z,.88,10,.88,INK,'steel');
        box(s*x,1.05,t*z,1,2.1,1,YELLOW,'steel',false);
      }
      for (const [x,z] of [[25,8],[25,38],[41,25]]) {
        container(x*t,z*s,s*t>0 ? 0xcc5b19 : BLUE,false,2);
      }
      for (const [x,z] of [[32,2],[32,19],[12,4],[21,23],[40,39],[8,39],[17,34],[43,11]]) {
        crate(x*t,z*s,2.24);
        crate((x+1.95)*t,z*s,1.54);
      }
      container(t*9,s*25,s>0 ? BLUE : RED);
      for (let i=0;i<3;i++) barrel(t*(5+i*1.04),s*27,i===1 ? YELLOW : RED);
    }
    container(s*4.5,s*10,YELLOW,false);
    crate(-s*4,s*14,2.2);
    splash(-s*4,1,s*14+1.22,2);
    barrel(-s*2.38,s*14,BLUE);
    box(0,8.61,s*20,11,2.6,.45,INK,'steel');
    sign(0,8.61,s*20+.25,8.5,2.52,'GALPÃO 07');
    sign(0,8.61,s*20-.25,8.5,2.52,'GALPÃO 07',INK,PI);
  }
  for (const x of [-15,0,15]) crate(x,0,2.48);
}

// Fachadas de vários andares com reentrâncias, guarda-corpos e placas.
function facade(k,x,z,w,d,stories,tint,style,bg=false) {
  const {box,cyl,sign,splash,rand} = k;
  const h = stories*3, urban = style==='favela', material = urban && rand()<.45 ? 'brick' : 'concrete';
  box(x,h/2,z,w,h,d,tint,material,!bg);
  box(x,h+.1,z,w+.45,.2,d+.45,STEEL,'concrete',false);
  for (const s of SIDES) {
    for (let j=bg ? 1 : 0;j<stories;j++) {
      const y = 1.6+3*j;
      for (const side of SIDES) {
        const dx = x+side*w*.24;
        const face = z+s*(d/2+.06);
        box(dx,y,face,2,1.52,.14,INK,'steel',false);
        box(dx,y,face+s*.085,1.78,1.31,.04,j || urban ? 0x92b6d0 : 0x484b4d,'glass',false);
        if (!bg) {
          box(dx,y,face+s*.112,.08,1.4,.07,WHITE,'steel',false);
          box(dx,y-.81,face,2.2,.13,.35,0x737879,'concrete',false);
        }
        if (j && !bg) box(x+s*(w/2+.036),y,z+side*d*.21,.12,1.5,1.8,0x5b748b,'glass',false);
      }
    }
    if (!bg) {
      box(x,.98,z+s*(d/2+.11),1.34,1.96,.25,0x52392b,'wood',false);
      splash(x+w*.29,1.52,z+s*(d/2+.245),1.71,s<0 ? PI : 0);
      box(x,2.86,z+s*(d/2+.3),w,.2,.85,urban ? 0xec5340 : INK,'steel',false);
      sign(x,3.09,z+s*(d/2+.76),4.9,1.12,urban ? 'MERCADO' : 'OFICINA',INK,s<0 ? PI : 0);
    }
  }
  if (urban) {
    cyl(x+1,h+1,z,1.24,1,1.6,0x195a9c,'fabric',false);
    cyl(x+1,h+1.87,z,1.14,1.29,.14,0x0f2e5f,'steel',false);
  }
}

function neighborhood(k) {
  const {box,beam,crate,barrel,rand} = k;
  const colors = [0xd87856,0xedbe75,0x55bdb0,0xff996f,0x8ecae2,0xb55844];
  const paint = () => colors[Math.floor(rand()*colors.length)];
  for (const s of SIDES) {
    for (let i=-45;i<=45;i+=10) {
      facade(k,i,s*57,9.5,8,2+Math.floor(rand()*4),paint(),'favela',true);
      facade(k,s*57,i,8,9.5,2+Math.floor(rand()*4),paint(),'favela',true);
    }
    for (const t of SIDES) {
      for (const [x,z] of [[9,23],[25,12],[39,8],[35,30],[18,39],[42,42]]) {
        facade(k,x*s,z*t,8,8,2+Math.floor(rand()*2),paint(),'favela');
      }
      for (const [x,z] of [[16,11],[21,26],[28,38],[42,20],[7,41],[11,6]]) {
        box(x*s,.9,z*t,4,1.8,1,paint(),'brick');
        barrel((x+2.6)*s,z*t,BLUE);
      }
      crate(s*5,t*28,1.86);
      for (const z of [19,32]) {
        box(s*16,5.1,t*z,.25,10.2,.25,0x76695d);
        for (let i=0; i<3; i++) {
          const y = 9.9-i*.36;
          beam([s*16,y,t*z],[0,y-1.2,t*z],.047,INK);
        }
      }
    }
    facade(k,-s*6,s*7,6,6,2,paint(),'favela');
    crate(0,s*14,1.87);
    barrel(s*1.46,s*14,YELLOW);
    for (const x of [-32,-18,18,32]) {
      box(x,.72,s*3,6,1.44,1,paint(),'brick');
    }
    for (let i=-11;i<12;i++) {
      const y = 7.69+Math.abs(i)*.1;
      box(i*1.31,y,s*19,.82,.66,.04,[RED,YELLOW,CYAN,PINK][(i+12)%4],'fabric',false);
    }
  }
}

function railway(k) {
  const {box,beam,cyl,container,barrel,crate,sign,splash} = k;
  for (const x of [-32,-16,0,16,32]) {
    for (let z=-48;z<=48;z+=1.35) box(x,.035,z,3,.07,.32,0x60412b,'wood',false);
    for (const s of SIDES) box(x+s*.92,.112,0,.12,.15,99,STEEL,'steel',false);
  }
  function wagon(x,z,c) {
    box(x,.65,z,3.5,1.3,12,INK,'steel');
    box(x,2.92,z,3.8,3.24,12,c,'steel');
    for (const s of SIDES) {
      for (let i=-5.8;i<=6;i+=1.45) box(x+1.93*s,2.92,z+i,.14,3.24,.12,0x792619,'steel',false);
      for (const t of SIDES) {
        for (const n of [2.85,4.69]) cyl(x+1.72*s,.61,z+t*n,.58,.58,.38,0x414048,'steel',false,[0,0,PI/2]);
      }
      sign(x,3.49,z+s*6.04,3.4,1.1,'CARGA',INK,s<0 ? PI : 0);
      splash(x-.52,1.5,z+s*6.05,2.14,s<0 ? PI : 0);
    }
    box(x,4.59,z,4,.27,12.3,STEEL,'steel',false);
  }
  for (const s of SIDES) {
    for (const t of SIDES) {
      wagon(s*16,t*26,0xa94524);
      wagon(s*32,t*12,0x587c82);
      container(s*41,t*26,BLUE,false);
      container(s*27,t*36,YELLOW);
      for (const [x,z] of [[7,27],[8,12],[23,18],[9,40],[40,40],[39,4]]) {
        crate(s*x,t*z,2.1);
        barrel(s*(x-1.58),t*z,RED);
      }
    }
    container(s*16,0,RED,false);
    box(s*11,6,21,1,12,1,YELLOW,'steel');
    beam([s*11,7,21],[s*6,11,21],.45,YELLOW);
    crane(k,s*14,s*58,0xbb4915);
  }
  box(0,11,21,25,1.36,1.4,YELLOW,'steel');
  sign(0,10.8,21.74,6,1.74,'PÁTIO 03');
  wagon(0,0,0xb76a21);
}

function car(k,x,z,hue,burnt=false) {
  const {box,cyl,solid} = k;
  solid(x,z,4.7,2,1.03);
  solid(x-.2,z,2.65,1.8,.61,1.03);
  box(x,.69,z,4.7,.74,2,hue,'steel',false);
  box(x-.2,1.31,z,1.95,.62,1.8,0x90a0b2,'glass',false);
  box(x-.2,1.61,z,2.02,.1,1.84,hue,'steel',false);
  for (const s of SIDES) {
    box(x-.2+1.15*s,1.3,z,.15,.69,1.8,0x90a0b2,'glass',false,[0,0,s*.54]);
    for (const t of SIDES) {
      cyl(x+s*1.54,.41,z+t*.92,.44,.44,.32,0x1f2025,'flat',false,[PI/2,0,0]);
      cyl(x+s*1.54,.41,z+t*1.1,.24,.24,.05,burnt ? INK : 0xb5bbc0,'steel',false,[PI/2,0,0]);
      cyl(x+s*1.54,.41,z+t*1.13,.1,.1,.04,0x394252,'steel',false,[PI/2,0,0]);
      box(x+s*2.36,.85,z+t*.68,.05,.19,.42,s>0 ? WHITE : RED,'glass',false);
      box(x-.2+1.15*s,1.3,z+.907*t,.12,.71,.09,hue,'steel',false,[0,0,s*.54]);
      box(x-.53+.96*s,.96,z+t*1.01,.2,.05,.04,STEEL,'steel',false);
    }
    box(x-.2,1.32,z+s*.908,.095,.59,.09,hue,'steel',false);
    box(x,.63,z+s*1.015,4.58,.12,.03,INK,'steel',false);
    box(x+.78,1.13,z+s*1.03,.24,.12,.32,hue,'steel',false);
    box(x+s*2.38,.48,z,.16,.2,2.07,INK,'steel',false);
    box(x+s*2.47,.54,z,.04,.18,.57,WHITE,'steel',false);
  }
}

function city(k) {
  const {box,barrel,crate,rand} = k;
  for (const s of SIDES) {
    stripes(k,s*6.4,0,.18,98,WHITE);
    stripes(k,0,s*6.4,98,.18,WHITE);
    for (let i=10;i<=46;i+=4.2) {
      stripes(k,0,s*i,.15,2.4);
      stripes(k,s*i,0,2.4,.15);
    }
    for (let i=-5;i<=5;i+=1.2) {
      stripes(k,i,s*8,.56,2.1,WHITE);
      stripes(k,s*8,i,2.1,.56,WHITE);
    }
    for (const t of SIDES) {
      for (const x of [14,27,40]) {
        for (const z of [14,29,43]) {
          if (z===29 && x===27) continue;
          facade(k,x*s,z*t,9,9,2+Math.floor(rand()*5),[0xbca596,0xa7a7a1,0x707b91][Math.floor(rand()*3)],'cidade');
        }
      }
      box(s*7,3.5,t*20,.24,7,.24,STEEL,'steel');
      box(s*5.5,7,t*20,3.2,.22,.2,STEEL,'steel',false);
      box(s*4.4,6.86,t*20,1.3,.11,.43,0xfff0be,'light',false);
      crate(s*26,t*29,2.2);
      barrel(s*24,t*29,BLUE);
      car(k,s*19,t*3,t===s ? RED : STEEL);
      car(k,s*37,t*4,0xc0a37b);
    }
    car(k,s*4,s*25,0x287699);
    car(k,-s*2,s*13,0x915142);
    car(k,-s*4,s*39,0xbdbdba);
    barrel(-s*4,s*26,YELLOW);
    barrel(-s*5,s*26,RED);
    crate(-s*5,s*24,1.8);
  }
  crate(0,0,2.6);
}

function embers(group,rand,low) {
  const count = low ? 340 : 1100;
  const positions = new THREE.BufferAttribute(new Float32Array(3*count),3);
  for (let i=0; i<count; i++) positions.setXYZ(i,rand()*100-50,rand()*12,rand()*100-50);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',positions);
  const points = new THREE.Points(geo,new THREE.PointsMaterial({
    color:0xff8434, size:.095, opacity:.75, transparent:true, depthWrite:false,
    blending:THREE.AdditiveBlending
  }));
  group.add(points);
  return (dt=0) => {
    for (let i=0; i<count; i++) {
      const x = positions.getX(i) + dt * (1+i%7*.18);
      const y = positions.getY(i) + dt * (.7+i%5*.16);
      positions.setXY(i,x>50 ? -50 : x, y>12 ? 0 : y);
    }
    positions.needsUpdate = true;
  };
}

function ruins(k) {
  const {box,beam,cyl,container,barrel,crate,rand,sign} = k;
  function deadTree(x,z) {
    cyl(x,3,z,.15,.45,6,0x382d31,'wood');
    for (const s of SIDES) {
      beam([x,3,z],[x+1.5*s,4.9,z+s],.31,0x372524,'wood');
      beam([x+1.5*s,4.9,z+s],[x+1.1*s,6.3,z+s],.15,0x372524,'wood');
    }
  }
  for (const s of SIDES) {
    stripes(k,s*10,0,.22,98,WHITE);
    for (let i=3;i<49;i+=6) stripes(k,0,s*i,.17,3.8);
    for (const t of SIDES) {
      for (const x of [14,26,38]) {
        const z = 14+(x%4)*6;
        box(s*x,2,t*z,6,4,1,0x9e857e);
        box(s*(x+2.5),1,t*(z+2.5),1,2,5,0xa89a8b);
        box(s*(x-2.5),2.75,t*z,1,5.5,1,0x856c60);
        for (let i=-1; i<=2; i++) box(s*(x+i),4.33,t*z,.06,.75+rand()*.68,.06,INK,'steel',false);
        deadTree(s*x,t*(z+9));
      }
      container(s*39,t*9,0x863320,false);
      crate(s*21,t*7,2.15);
      for (const x of [4,12,20,28,36,44]) {
        const h = 9+rand()*28;
        box(s*x,h/2,t*58,7,h,10,0x493e47,'concrete',false);
        box(s*58,h/2,t*x,10,h,7,0x493e47,'concrete',false);
      }
      barrel(s*7,t*28,0xa43717);
      car(k,s*5,t*26,0x52302b,true);
      car(k,s*22,t*37,0x423633,true);
      deadTree(s*42,t*42);
    }
    container(s*12,0,0x645a46,false);
    car(k,s*2,s*12,0x552f27,true);
    car(k,-s*6,s*6,0x433734,true);
    for (const t of SIDES) box(s*8,3.8,t*18,2,7.6,2,0x766056);
    box(s*28,7.6,18,46,1.4,11,0x6c5a51);
    box(s*28,7.6,-18,46,1.4,11,0x6c5a51);
    sign(s*9,7.61,23.57,6,1.34,'ZONA ZERO');
  }
  crate(0,0,2.1);
}
