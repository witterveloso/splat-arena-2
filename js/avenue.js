// Mobiliário viário do cruzamento. Cada braço usa um referencial local em
// que a pista chega pelo +Z e o condutor segue à direita do canteiro central.
import * as T from './vendor/three.module.min.js';
import {rng} from './arena-kit.js';
import {vegetation} from './outdoor.js';

function texture(width,height,draw) {
  const c=document.createElement('canvas');
  c.width=width; c.height=height;
  draw(c.getContext('2d'),width,height);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// Um único atlas reúne as quatro chapas retrorrefletivas.
function directions(g,w,h) {
  for (const [i,[destination,exit]] of [
    ['Centro','Porto'],['Estação','Arena'],['Distrito Sul','Centro'],['Aeroporto','Estação']
  ].entries()) {
    g.save();
    g.translate(0,i*h/4);
    const blue=g.createLinearGradient(0,0,0,h/4);
    blue.addColorStop(0,'#116cc5'); blue.addColorStop(.7,'#06448b'); blue.addColorStop(1,'#093971');
    g.fillStyle=blue;
    g.fillRect(0,0,w,h/4);
    g.strokeStyle=g.fillStyle='#f5fdff';g.lineWidth=6;
    g.beginPath();g.roundRect(8,8,w-16,h/4-16,16);g.stroke();
    g.font='700 70px Montserrat, Arial, sans-serif';
    g.fillText(destination,136,104,w-310);
    g.fillText(exit,136,209,w-310);
    g.lineWidth=13;
    g.stroke(new Path2D('M75 108 V39 M41 73 L75 39 L109 73 M40 180 H110 M78 148 L110 180 L78 212'));
    g.lineWidth=4;
    g.beginPath();g.roundRect(w-141,34,107,74,12);g.stroke();
    g.font='700 54px Montserrat, Arial,sans-serif';
    g.fillText('0'+(i+1),w-124,90);
    g.restore();
  }
}

function weathering(g,w,h) {
  const rand=rng(127), pixels=g.createImageData(w,h);
  for(let i=0;i<pixels.data.length;i+=4) {
    const value=rand()<.07 ? 65 : 189+rand()*66;
    pixels.data.set([value,value,value,255],i);
  }
  g.putImageData(pixels,0,0);
  g.globalCompositeOperation='destination-out';
  for(let i=0;i<1800;i++) {
    g.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()**6*11);
  }
}

// Billboards de intensidade variável. A profundidade do centro respeita
// a oclusão pelo poste, pelo semáforo e pelos obstáculos da arena.
function halos(group,lights) {
  const geo=new T.BufferGeometry();
  const positions=[],colors=[],offsets=[],indices=[];
  for(const [point,w,h,tint] of lights) {
    const index=positions.length/3;
    const color=new T.Color(tint);
    for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      positions.push(...point);
      colors.push(color.r,color.g,color.b);
      offsets.push(w*s,h*t,s,t);
    }
    indices.push(index,index+1,index+2,index,index+2,index+3);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('offset',new T.Float32BufferAttribute(offsets,4));
  geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 offset;
      attribute vec3 tint;
      varying vec2 vPos;
      varying vec3 vLight;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vLight=tint*(1.-smoothstep(32.,100.,-p.z));
        vPos=offset.zw;
        p.xy+=offset.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 vPos;
      varying vec3 vLight;
      void main(){
        float d=dot(vPos,vPos);
        float a=.91*exp(-88.*d)+.26*exp(-13.*d)+.09*exp(-4.*d);
        a+=.25*exp(-16.*vPos.x*vPos.x-2600.*vPos.y*vPos.y);
        gl_FragColor=vec4(vLight,1.);
        #include <colorspace_fragment>
        gl_FragColor.a=a;
      }`
  });
  const mesh=new T.Mesh(geo,material);
  group.add(mesh);
}

// Os vasos ficam junto ao meio-fio, preservando a passagem até as lojas.
// As raízes e os troncos têm colisões distintas, a copa é permeável à tinta.
function trees(kit) {
  const {box,cyl,beam,low,solid}=kit;
  const leaves=vegetation(kit,true), random=rng(5831);
  for(const a of [-1,1]) for(const b of [-1,1]) {
    for(const [u,v] of [[7.75,24.7],[7.75,13.4],[7.75,42],[13.3,7.68],[25,7.68],[40.9,7.68]]) {
      const x=u*a,z=v*b,side=u>v;
      const w=side?1.17:.83,d=side?.83:1.17;
      box(x,.255,z,w-.05,.405,d-.05,0x9ba2a9,'concrete',false);
      box(x,.479,z,w,.08,d,0x525867,'steel',false);
      box(x,.524,z,w-.105,.026,d-.105,0x342a21,'wood',false);
      solid(x,z,w,d,.54);
      const fork=1.76+random()*.36,size=.88+.25*random(),bark=0x93745a;
      cyl(x,(fork+.63)*.5,z,.07,.128,fork-.41,bark,'wood',false);
      solid(x,z,.211,.211,fork-.43,.54);
      const n=low?23:32,angle=random()*6.28;
      for(let j=0;j<n;j++) {
        const t=j/(n-1),turn=angle+j*2.4;
        const tilt=.48-.39*t+(random()-.5)*.22;
        const spread=(.31+.31*Math.sin(3.9*t))*size, dy=(.16+1.07*t)*size;
        const dx=spread*Math.sin(turn),dz=spread*Math.cos(turn);
        const start=[x+dx,fork+dy,z+dz];
        if(j%3===0) beam([x,fork-.13,z],start,.048+random()*.02,bark,'wood');
        leaves.add(...start,(.91+random()*.53)*size,(1.02+random()*.59)*size,
          turn+.86*Math.sin(j*2.84),tilt,(.82+t*.64)*(.76+random()*.42));
      }
    }
  }
  // Um pouco de luz difusa nas folhas suaviza as diferenças entre os
  // dois lados dos galhos e mantém o verde embaixo das luzes coloridas.
  const foliage=leaves.flush().material;
  foliage.color.setRGB(.22,.67,.58);
  foliage.emissiveMap=foliage.map;
  foliage.emissive.setRGB(.046,.158,.157);
}

export function avenue(kit) {
  const {group,box,beam,cyl,low}=kit;
  trees(kit);
  const dark=0x28323d,aluminum=0x92a3ab,caseColor=0x10151d;
  const white=0xe1e1da, amber=0xffb63d, green=0x00ffd7, red=0xff2817;
  const lamps=[], boards=[], stripes=[];
  const halfTurn=Math.PI/2;
  for(let i=0;i<4;i++) {
    const cos=[1,0,-1,0][i],sin=[0,1,0,-1][i];
    const at=(x,y,z)=>[x*cos+z*sin,y,z*cos-x*sin];
    const block=(x,y,z,w,h,d,c,mat='steel')=>
      box(...at(x,y,z),w,h,d,c,mat,false,[0,i*halfTurn,0]);
    const round=(x,y,z,r,base,len,c)=>cyl(...at(x,y,z),r,base,len,c,'steel',false);
    const rod=(a,b,w,c)=>beam(at(...a),at(...b),w,c);
    const stripe=(x,z,w,d,color=white,angle=0)=>
      stripes.push([at(x,.009,z),w,d,color,i*halfTurn+angle]);
    // Faixas de pedestre, linhas de retenção, eixo duplo e setas.
    for(let j=-6;j<=6;j++) {
      stripe(j*.96,8.45,.5,2.48);
      stripe(j*.96,28.41,.51,2.3);
    }
    stripe(3.29,10.42,6.16,.32);
    stripe(3.29,30.2,6.16,.25);
    stripe(-3.29,26.62,6.16,.25);
    for(const s of [-1,1]) {
      stripe(.16*s,18.11,.095,16.31,amber);
      stripe(.16*s,39.95,.095,18.76,amber);
      stripe(6.45*s,29.65,.145,39.36);
      for(const z of [12.4,17.9,23.4,32.3,37.8,43.3,48]) stripe(s*3.28,z,.114,2.8);
      for(let j=0;j<20;j++) {
        // Bordo baixo, junto ao passeio. Os vãos coincidem com os becos.
        const z=10.5+j*2;
        if((z>18&&z<23)||(z>33&&z<38)) continue;
        block(7.52*s,.035,z,1.05,.07,1.98,0x8e8c88,'concrete');
        block(6.9*s,.069,z,.21,.138,1.98,0xc9c3b7,'concrete');
        if(!low && j%4===0) {
          block(6.68*s,.01,z,.2,.012,.73,dark);
          for(let g=-3;g<=3;g++) block(6.68*s,.02,z+.09*g,.196,.007,.03,aluminum);
        }
      }
    }
    for(const x of [1.66,4.91]) {
      stripe(x,19.1,.2,2.74);
      for(const s of [-1,1]) stripe(x+.235*s,18.05,.205,1.24,white,.41*s);
    }
    // Mastros das luminárias. No eixo transversal o suporte sai da calçada.
    for(const s of [-1,1]) {
      const pole=s*(i%2 ? 8.08 : 7), tip=s*(i%2 ? 6 : 4.9);
      round(pole,3.24,20,.069,.119,6.48,aluminum);
      round(pole,.44,20,.152,.195,.88,dark);
      round(pole,.83,20,.16,.16,.05,amber);
      rod([pole,6.43,20],[pole-.63*s,6.78,20],.104,aluminum);
      rod([pole-.63*s,6.78,20],[tip,6.78,20],.104,aluminum);
      block(tip,6.78,20,.99,.142,.32,dark);
      block(tip,6.695,20,.84,.046,.27,new T.Color(4.5,4.9,5.2),'light');
      lamps.push([at(tip,6.635,20),3.85,2.73,0xc2e0ff]);
    }
    // Placa em balanço. Atravessa só as faixas de sentido oposto.
    const left=i%2 ? -8.08 : -7;
    for(const h of [4.7,5.61]) rod([left,h,20],[-1.08,h,20],.098,aluminum);
    for(const x of [-5.08,-1.64]) block(x,5.17,20,.1,1.54,.12,aluminum);
    block(-3.36,5.17,20.098,4.84,1.54,.081,dark);
    boards.push([at(-3.36,5.17,20.15),4.78,1.49,white,i*halfTurn]);
    // Sinais suspensos em frente à esquina. O semáforo verde fica no
    // eixo norte-sul. A rua transversal recebe o sinal vermelho.
    rod([9.57,5.79,9.57],[4.34,5.79,9.3],.102,aluminum);
    rod([9.57,6.43,9.57],[7.45,5.79,9.47],.061,aluminum);
    for(const x of [4.34,5.16]) block(x,5.57,9.31,.05,.46,.06,dark);
    block(4.73,5.34,9.3,1.59,.61,.18,aluminum);
    block(4.73,5.34,9.39,1.53,.55,.14,caseColor);
    for(let j=-1;j<=1;j++) {
      const x=4.73+j*.48;
      const lit=j===(i%2 ? 1 : -1), color=i%2 ? red : green;
      const axis=[halfTurn,0,-i*halfTurn];
      cyl(...at(x,5.34,9.49),.21,.21,.106,caseColor,'steel',false,axis);
      cyl(...at(x,5.34,9.55),.155,.155,.032,lit ? color : 0x282c30,lit?'light':'glass',false,axis);
      block(x,5.544,9.53,.39,.03,.23,caseColor);
      if(lit) lamps.push([at(x,5.34,9.596),2.25,1.59,color]);
    }
  }
  // Os desenhos e as placas são reunidos em dois lotes, inclusive em
  // qualidade alta. As decalcomanias deixam transparecer o asfalto molhado.
  function planes(items,material,road) {
    const pos=[],uv=[],normals=[],colors=[],indices=[];
    items.forEach(([[x,y,z],w,h,tint,a],index)=>{
      const start=pos.length/3,c=Math.cos(a),s=Math.sin(a);
      const color=new T.Color(tint);
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
        const dx=(u-.5)*w,dy=(v-.5)*h;
        if(road) {
          pos.push(x+c*dx-s*dy,y,z-s*dx-c*dy);
          normals.push(0,1,0);
          uv.push(u*w*.72,v*h*.72);
        } else {
          pos.push(x+c*dx,y+dy,z-s*dx);
          normals.push(s,0,c);
          uv.push(u,(3-index+v)*.25);
        }
        colors.push(color.r,color.g,color.b);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    const mesh=new T.Mesh(geo,material);
    mesh.userData.road=road;
    group.add(mesh);
  }
  const paint=texture(384,384,weathering);
  paint.wrapS=paint.wrapT=T.RepeatWrapping;
  planes(stripes,new T.MeshStandardMaterial({
    map:paint,vertexColors:true,roughness:.46,transparent:true,opacity:.8,depthWrite:false
  }),true);
  planes(boards,new T.MeshBasicMaterial({map:texture(832,1024,directions),toneMapped:false}),false);
  halos(group,lamps);
}
