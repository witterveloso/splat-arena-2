import * as T from './vendor/three.module.min.js';
import {rng} from './arena-kit.js';

// Uma janela por módulo de 16 × 32 px. Unidades contíguas compartilham
// temperatura de cor e persiana, como salas de um mesmo andar.
function windows() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d'), random = rng(258);
  function rect(x,y,w,h,color) {
    g.fillStyle = color;
    g.fillRect(x,y,w,h);
  }
  const colors = ['#98e5ff','#dbf6ff','#ffe7b5','#ffc781','#d1dffa'];
  rect(0,0,1024,1024,'#101627');
  for (const side of [0,1]) {
    // Escritórios envidraçados e apartamentos recuados.
    const glass = !side, pad = glass ? 1 : 3;
    const [w,h] = glass ? [15,23] : [10,17];
    for (let y=96; y<1024; y+=32) {
      let end=0, blind, color, power;
      const occupancy = .12 + random()*(glass ? .52 : .32);
      rect(side*512,y,512,2,'#324052');
      rect(side*512,y+29,512,2,'#070d1e');
      for (let i=0; i<32; i++) {
        const x=side*512+i*16+pad, top=y+(glass ? 3 : 6);
        if (i>=end) {
          end = i+1+Math.floor(random()*(glass ? 6 : 2));
          blind = random()>.63 ? random()*.86 : 0;
          power = random()<occupancy ? .62+random()*.38 : .065+random()*.13;
          color = power<.3 ? '#69afe0' : colors[Math.floor(random()*colors.length)];
        }
        rect(x-1,top-1,w+1,h+2,'#080f1b');
        g.globalAlpha = power*(.83+random()*.17);
        rect(x,top,w,h,color);
        g.globalAlpha = 1;
        rect(x,top,w,2,'#ffffff25');
        rect(x,top+3,w,h-3,'#0611203d');
        rect(x,top+h*.7,w,h*.3,'#060d2090');
        rect(x,top,w,h*blind,'#101629b5');
        if (random()>.4) rect(x+random()*w,top+h*.48,3+random()*3,h*.52,'#090f25b5');
        rect(x+Math.floor(w*.46),top,1,h,'#091222ae');
        if (!glass) rect(x-3,top+h,16,3,'#303648');
      }
    }
  }
  // Faixa superior do atlas reservada para LEDs, letreiros e balizadores.
  rect(0,0,32,32,'white');
  const line=g.createLinearGradient(0,0,0,80);
  for (const [t,c] of [[0,'#030407'],[.4,'#394974'],[.48,'white'],[.52,'white'],[.6,'#394974'],[1,'#030407']]) line.addColorStop(t,c);
  rect(40,0,40,80,line);
  const beacon=g.createRadialGradient(122,40,0,122,40,39);
  beacon.addColorStop(0,'#fff2d1');
  beacon.addColorStop(.12,'#ff2820');
  beacon.addColorStop(.4,'#51080e');
  beacon.addColorStop(.84,'#300407');
  beacon.addColorStop(1,'#30040700');
  g.clearRect(82,0,80,80);
  rect(82,0,80,80,beacon);
  g.font='bold 45px Montserrat, sans-serif';
  g.textBaseline='middle';
  for (const [i,label] of ['ARCO','NEO','V O X','NEXO'].entries()) {
    g.shadowBlur=9;
    g.shadowColor='#829bff';
    g.fillStyle='#ecfbff';
    g.fillText(label,180+208*i,43,190);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

// Três fileiras de edifícios com paralaxe, todas além dos muros. As
// fachadas, molduras, coroamentos e antenas saem em uma só chamada.
export function skyline({group}) {
  const random=rng(1605), roof=rng(2581), positions=[], colors=[], uvs=[], indices=[];
  const glass = [0x9abcdc,0xcedaf4,0xa1b4ea,0xb9a9b1,0x88b5ba];
  const neon = [0x49e9ff,0xff9b50,0xb3f7ff,0xef5758,0x7d95ff];
  const solid = [10,10,20,20], edge = [46,1,72,79];
  const color = new T.Color();
  function quad(a,b,y,h,tint,power,[x0,y0,x1,y1]=solid) {
    const i=positions.length/3;
    positions.push(a[0],y,a[1], b[0],y,b[1], b[0],y+h,b[1], a[0],y+h,a[1]);
    indices.push(i,i+1,i+2,i,i+2,i+3);
    color.set(tint).multiplyScalar(power);
    for (let k=0;k<4;k++) colors.push(color.r,color.g,color.b);
    uvs.push(x0/1024,1-y1/1024,x1/1024,1-y1/1024,x1/1024,1-y0/1024,x0/1024,1-y0/1024);
  }
  function block(x,z,width,depth,floors,hero) {
    const tint=glass[Math.floor(random()*glass.length)];
    const light=hero ? neon[0] : neon[Math.floor(random()*neon.length)];
    const residential=!hero && random()<.43;
    const LED=hero || random()<.38;
    const chamfer=hero ? 2.7 : .25+random()*1.25;
    const tiers=hero ? 3 : floors>12 && random()<.54 ? 2 : 1;
    const crown=hero || random()<.24 ? Math.floor(random()*4) : -1;
    const base = 3.2;
    let top=0;
    for (let tier=0;tier<tiers;tier++) {
      const w=width/2-tier*1.6,d=depth/2-tier*1.5,b=chamfer;
      const points=[[-w+b,d],[w-b,d],[w,d-b],[w,-d+b],[w-b,-d],[-w+b,-d],[-w,-d+b],[-w,d-b]]
        .map(([u,v])=>[u+x,v+z]);
      const levels=tier ? 3 : floors-3*(tiers-1);
      const h=levels*base;
      for (let i=0;i<8;i++) {
        const a=points[i], c=points[(i+1)%8];
        const dx=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dx,dz);
        // A câmera nunca atravessa o perímetro, nem nas reflexões do chão.
        if (Math.min(a[0],c[0])>51 && dz<0 || Math.max(a[0],c[0])<-51 && dz>0 ||
            Math.min(a[1],c[1])>51 && dx>0 || Math.max(a[1],c[1])<-51 && dx<0) continue;
        const intensity=[1.95,.72,1.2,.86,1.5,.76,1.36,.84][i];
        const columns=Math.max(1,Math.round(length/(residential ? 2.3 : 1.55)));
        const u=512*Number(residential)+16*Math.floor(random()*(32-columns));
        const v=96+32*Math.floor(random()*(29-levels));
        quad(a,c,top,h,tint,intensity,[u,v,u+16*columns,v+32*levels]);
        const point=(along,out)=>[a[0]+(along*dx-out*dz)/length,a[1]+(along*dz+out*dx)/length];
        const stripe=(y,height,tone,strength,atlas)=>{
          quad(point(0,.04),point(length,.04),y,height,tone,strength,atlas);
        };
        stripe(top+h-.38,.42,0x263b58,1);
        if (LED) stripe(top+h-.42,1.65,light,3,edge);
        if (i%2===1 || length<5) continue;
        if (hero || residential) {
          const div=Math.ceil(length/5);
          for (let n=0;n<=div;n++) {
            const t=length*n/div;
            quad(point(t-.12,.08),point(t+.12,.08),top,h,0x1b2c45,1.05);
          }
        }
        if (LED && !tier) {
          quad(point(.3,.11),point(.5,.11),top+3,h-4,light,hero ? 1.5 : .62);
        }
        if (tier===tiers-1 && crown>=0 && length>7) {
          const u0=170+208*crown;
          quad(point(length*.2,.18),point(length*.8,.18),top+h-3.1,2.48,light,2,[u0,4,u0+202,76]);
        }
      }
      top+=h;
    }
    if (floors>8 && !hero) {
      // Local técnico recuado e chaminés de exaustão, visíveis contra o céu.
      const dx=width*(.12+roof()*.18), dz=depth*(.12+roof()*.18);
      const height=1.5+roof()*2.8;
      const corners=[[x-dx,z+dz],[x+dx,z+dz],[x+dx,z-dz],[x-dx,z-dz]];
      for (const [i,a] of corners.entries()) {
        const b=corners[(i+1)%4];
        quad(a,b,top,height,0x131c30,i%2 ? .8 : 1.4);
        quad(a,b,top+height,.19,0x2a3e5b,1);
      }
      top+=height;
      for(let n=0;n<3;n++) {
        const tx=x+dx*.33*(n+1), h=roof()*1.9;
        quad([tx-.16,z],[tx+.16,z],top,h,0x17223b,1);
        quad([tx+.16,z],[tx-.16,z],top,h,0x17223b,1);
      }
    }
    if (floors>12) {
      const mast=hero ? 11 : 2+random()*5;
      for (const [dx,dz] of [[1,0],[0,1]]) {
        for (const sign of [-1,1]) {
          const offset=(d,y=0)=>[x+sign*(dx*d-dz*y),z+sign*(dz*d+dx*y)];
          quad(offset(-.14),offset(.14),top,mast,0x121e35,1);
          quad(offset(-.72,.03),offset(.72,.03),top+mast-.69,1.44,0xffffff,5,[83,1,161,79]);
        }
      }
    }
  }

  for (const side of [-1,1]) {
    for (const axis of ['x','z']) {
      for (const [distance,count,span] of [[62,2,20],[84,3,21],[109,4,22]]) {
        for (let j=-count;j<=count;j++) {
          if (!j && distance===62) continue;
          const hero=axis==='z' && side===-1 && distance===84 && !j;
          const along=hero ? -2 : j*span+(random()-.5)*2.5;
          const out=side*(distance+random()*2);
          const width=span-3-random()*4;
          const depth=13+random()*5;
          const floors=hero ? 21 : Math.floor(distance===62 ? 5+random()*9 : distance===84 ? 10+random()*11 : 15+random()*14);
          if (axis==='x') block(out,along,depth,width,floors,hero);
          else block(along,out,width,depth,floors,hero);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map:windows(),vertexColors:true,alphaTest:.5}));
  mesh.name='Horizonte noturno';
  group.add(mesh);
}
