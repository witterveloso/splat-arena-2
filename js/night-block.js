import * as T from './vendor/three.module.min.js';
import {rng} from './arena-kit.js';

// Uma vitrine por loja, com luz e mobiliário atrás do vidro. Os caixilhos,
// marquises e placas salientes são geometria para também aparecerem no reflexo.
const stores = [
  ['FARMÁCIA','24 HORAS','#12efce'], ['NORI','SUSHI BAR','#ff2856'],
  ['CAFÉ CENTRAL','TORREFAÇÃO','#ff972c'], ['HOTEL','AURORA','#23bfff'],
  ['REPÚBLICA','LIVRARIA','#ffd881'], ['PULSO','MÚSICA','#9869ff'],
  ['MERCADO','EXPRESS','#44cd87'], ['OFICINA','NORTE','#f99646'],
  ['ÓTICA','NOVA VISÃO','#349fea'], ['SPLAT ARENA','PAINTBALL','#ffb400'],
  ['METRÓPOLE','CINEMA','#ee437e'], ['VIA SUL','VIAGENS','#75cafe']
];
const stacks=['24H','NORI','CAFÉ','HOTEL'];
const sign = i=>[i%2*768,Math.floor(i/2)*128,768,128];
const tower = i=>[1536+i*128,0,128,768];
const shop = i=>[i%2*1024,768+Math.floor(i/2)*288,1024,288];
const office = i=>[i*512,1920,512,128];

function atlas(low) {
  const canvas=document.createElement('canvas'), size=low ? 1024 : 2048;
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'), rand=rng(33648);
  c.scale(size/2048,size/2048);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  function region([x,y,w,h],draw) {
    c.save();
    c.translate(x,y);
    c.beginPath(); c.rect(0,0,w,h); c.clip();
    rect(0,0,w,h,'#090f1a');
    draw();
    c.restore();
  }
  function glow(x,y,r,color) {
    const g=c.createRadialGradient(x,y,1,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    rect(x-r,y-r,r*2,r*2,g);
  }
  function letters(text,x,y,font,color,width) {
    c.font=font;
    c.fillStyle=color;
    c.textAlign='center'; c.textBaseline='middle';
    c.fillText(text,x,y,width);
  }
  stores.forEach(([name,detail,color],i)=>{
    region(sign(i),()=>{
      rect(0,0,768,128,color+(i%3===0?'56':'1d'));
      glow(366,65,330,color+'37');
      for(const y of [9,116]) rect(4,y,760,3,color);
      if(i===0) {
        rect(50,55,72,18,'#ebfff7'); rect(77,28,18,72,'#ebfff7');
      } else if(i%3===1) {
        c.beginPath();c.arc(87,64,36,0,2*Math.PI);c.fillStyle=color;c.fill();
        rect(44,70,84,5,'#13151d');
      } else for(let j=0;j<3;j++) rect(64+j*18,36+j*7,10,62-j*14,color);
      c.shadowBlur=low?5:11;
      c.shadowColor=color;
      letters(name,350,69,i%2?'800 68px Montserrat':'88px "Bebas Neue"',i%3===2?color:'#fdffff',410);
      letters(detail,651,67,'bold 26px Montserrat',color,175);
    });
    if(i>=4)return;
    region(tower(i),()=>{
      rect(0,0,128,768,color+'56');
      c.strokeStyle=color;c.lineWidth=8;c.strokeRect(10,10,108,748);
      c.shadowColor=color;c.shadowBlur=14;
      const t=stacks[i];
      for(let j=0;j<t.length;j++){
        letters(t[j],64,390+(j-(t.length-1)*.5)*131,'124px "Bebas Neue"','#ffffff',85);
      }
      for(const y of [46,712])rect(35,y,58,8,color);
    });
  });
  for(let i=0;i<8;i++) region(shop(i),()=>{
    const hue=stores[i][2], lamp=['#cbffff','#ffae83','#ffce93','#b3d7ff'][i%4];
    const wall=c.createLinearGradient(0,0,0,288);
    wall.addColorStop(0,'#0c1622');wall.addColorStop(.32,lamp+'ad');
    wall.addColorStop(.85,'#1c1e29');wall.addColorStop(1,lamp+'68');
    rect(0,0,1024,288,wall);
    for(let x=20;x<1024;x+=128) {
      const off=(512-x)*.08;
      rect(x+off,61,96,154,'#262734');rect(x+off,67,96,134,hue+'27');
      // Prateleiras, expositor e reflexos das luminárias.
      for(let y=96;y<218;y+=24) {
        for(let p=1;p<88;p+=7+rand()*4) {
          const h=7+rand()*13;
          rect(x+off+p,y-h,3+rand()*5,h,[lamp,hue,'#171821','#806761'][Math.floor(rand()*4)]);
        }
        rect(x+off,y,96,5,'#28242b');
        rect(x+off,y+5,96,2,lamp);
      }
      glow(x+42,46,101,lamp+'9d');
      rect(x+4,35,87,5,'#ffffee');
      rect(x+33,241,52,41,lamp+'2c');
    }
    for(let j=0;j<14;j++) {
      const x=rand()*1024;
      rect(x,0,8+rand()*39,288,'#03081f32');
      if(j%4===0) {
        rect(x,53,63,81,'#161c27');
        rect(x+3,56,57,75,hue+'bc');
        letters(['24h','50%','+','07'][j/4],x+31,96,'35px "Bebas Neue"','#fff',52);
      }
    }
    for(const x of [116,605,854]) {
      rect(x,0,12,218,'#22232a');
      rect(x-59,185,175,15,lamp);
      rect(x-59,200,175,57,'#161e23');
      rect(x-59,204,175,5,hue);
    }
    rect(0,0,1024,288,'#08112672');
    rect(0,0,1024,288,hue+'14');
    for(let q=0;q<24;q++) {
      const x=rand()*1024,y=rand()*228;
      glow(x,y,15+rand()*80,(q%3?hue:lamp)+'3b');
    }
    rect(0,7,1024,5,hue);
    for(let x=0;x<1024;x+=128){
      rect(x,0,6,288,'#141823');
      rect(x+6,0,2,288,'#8ca8b2');
    }
  });
  for(let i=0;i<4;i++)region(office(i),()=>{
    const color=['#f8be7a','#9ed3ff','#a8c6e1','#94b8d5'][i];
    for(let x=0;x<512;x+=128) {
      const lit=rand()>.42;
      rect(x+2,3,123,122,lit?color+'b9':'#1e3140');
      if(lit) {
        glow(x+60,39,76,color);
        rect(x+15,18,92,6,'#fffbe5');
        for(let y=0;y<rand()*80;y+=5) rect(x,y,128,3,'#0b102794');
      }
      for(let j=0;j<11;j++)rect(x+rand()*114,126,5+rand()*17,-rand()*55,'#0209177f');
      rect(x+62,0,2,128,'#161c23');
      rect(x,37,128,3,'#101823');
    }
  });
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=low?2:8;
  return map;
}

const batches=new WeakMap();
function panels(kit) {
  const geo=new T.BufferGeometry();
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:atlas(kit.low),vertexColors:true}));
  kit.group.add(mesh);
  // Um único lote por arena. A reserva cobre as quatro faces dos 32 prédios.
  let capacity=1024,count=0;
  function reserve() {
    for(const [name,size] of [['position',3],['uv',2],['color',3]]) {
      const attribute=new T.BufferAttribute(new Float32Array(capacity*4*size),size);
      if(geo.attributes[name])attribute.array.set(geo.attributes[name].array);
      geo.setAttribute(name,attribute);
    }
    const indices=new Uint16Array(capacity*6);
    for(let i=0;i<capacity;i++) {
      const j=i*4;
      indices.set([j,j+1,j+2,j,j+2,j+3],6*i);
    }
    geo.setIndex(new T.BufferAttribute(indices,1));
  }
  reserve();
  function panel([a,b,w,h],x,y,z,nx,nz,width,height,light=1) {
    if(count===capacity){capacity*=2;reserve()}
    const {position,color,uv}=geo.attributes;
    let n=count*4;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const dx=width*(u-.5);
      position.setXYZ(n,x+dx*nz,y+height*(v-.5),z-dx*nx);
      color.setXYZ(n,light,light,light);
      uv.setXY(n,(a+2+u*(w-4))/2048,1-(b+2+(1-v)*(h-4))/2048);
      n++;
    }
    geo.setDrawRange(0,6*++count);
  }
  return panel;
}

export function nightBlock(kit,x,z,w,d,stories,tint) {
  if(!batches.has(kit)) batches.set(kit,panels(kit));
  const panel=batches.get(kit);
  const {box,low}=kit;
  const h=3*stories, seed=(x+53)*997+(z+53)*613, rand=rng(seed);
  const frame=0x3d4657, graphite=0x19222e;
  const wall=new T.Color(tint).multiplyScalar(.52);
  box(x,h/2,z,w,h,d,wall,'concrete');
  box(x,h+.12,z,w+.3,.24,d+.3,frame,'steel',false);
  box(x+1,h+.65,z-1,2.7,1.3,3.5,0x697587,'steel',false);
  for(const [nx,nz] of [[0,1],[0,-1],[1,0],[-1,0]]) {
    const span=nx?d:w, depth=(nx?w:d)/2;
    const street=(nx*x===-14 || nz*z===-14);
    const facing=nx*x+nz*z<0;
    const bx=x+nx*depth,bz=z+nz*depth;
    function trim(u,y,v,width,height,thick,color=graphite,kind='steel') {
      box(bx+u*nz+v*nx,y,bz-u*nx+v*nz,nx?thick:width,height,nx?width:thick,color,kind,false);
    }
    // Edifícios da avenida têm testada dupla. Nos fundos ficam as portas de serviço.
    const main=nx*x===-14 && (Math.abs(z)===29||Math.abs(z)===14);
    const id=main ? (Math.abs(z)===29?0:2)+(x*z>0?1:0) : Math.floor(rand()*stores.length);
    const hue=stores[id][2];
    if(street || (facing && rand()<.6)){
      panel(shop(id%8),bx+.03*nx,1.36,bz+.03*nz,nx,nz,span-.56,2.48,street?1.2:.65);
      trim(0,.13,.047,span,.26,.13,frame,'concrete');
      for(const u of [-.46,-.23,-.06,.06,.23,.46])trim(span*u,1.35,.07,.085,2.6,.12);
      trim(0,2.56,.23,span,.15,.56);
      trim(0,2.48,.4,span-.32,.025,.063,hue,'light');
      trim(.4,1.1,.12,.045,.45,.1,0xcacbd0);
      trim(0,3.08,.18,span,.96,.38,frame);
      panel(sign(id),bx+.38*nx,3.06,bz+.38*nz,nx,nz,6.12,.94,street?2.1:1.1);
      if(main && h>=6) {
        const corner=Math.sign(x*z)*3.85, center=Math.min(h-1.4,6.18);
        trim(corner,center,.73,.24,4.35,.82);
        for(const s of [-1,1]) {
          const u=corner+s*.125;
          panel(tower(id),bx+u*nz+.73*nx,center,bz-u*nx+.73*nz,nz*s,-nx*s,.76,4.21,2.65);
          trim(corner,center+s*1.8,.21,.12,.12,.48);
        }
        trim(corner,center,1.15,.09,4.3,.03,hue,'light');
      }
    } else {
      trim(0,1.42,.045,4.25,2.85,.12,0x65707a);
      trim(0,2.88,.16,4.48,.19,.38);
      trim(0,2.78,.26,1.05,.045,.09,0xb2d5ed,'light');
      if(!low)for(let i=1;i<=12;i++)trim(0,i*.21,.11,4.2,.021,.018,frame);
    }
    const modern=seed%3!==0;
    for(let j=1;j<stories;j++){
      const y=j*3+1.75;
      const gain=rand()<.45?.10:.46+rand()*.52;
      panel(office(Math.floor(rand()*4)),bx+.027*nx,y,bz+.027*nz,nx,nz,span-.92,modern?1.96:1.6,gain);
      if(!low||street)trim(0,y-1,.065,span-.6,.09,.24,frame);
      if(!modern&&!low)trim(0,y,.064,span-.92,.075,.11);
    }
    if(!modern||street)for(const u of [-.225,0,.225])trim(u*span,(h+3.65)/2,.076,.16,h-3.65,.22,frame);
    if(street) {
      trim(-4.24,h*.5,.09,.14,h,.18,frame);
      trim(4.24,h*.5,.09,.14,h,.18,frame);
      if(stories>3)trim(0,h-.2,.11,span,.045,.08,0x89c4d4,'light');
    }
  }
}
