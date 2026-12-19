import * as T from './vendor/three.module.min.js';

// Na qualidade móvel, projetar as coberturas estáticas uma vez no
// carregamento evita renderizar a cena inteira do ponto de vista do sol.
export function groundShade(group,solids,low) {
  const size = low ? 768 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  const sunlight = group.children.find(o=>o.isDirectionalLight).position;
  const scale=size/100;
  ctx.translate(size/2,size/2);
  ctx.scale(scale,scale);
  if (low) {
    ctx.fillStyle = '#100f24';
    ctx.beginPath();
    for (const {x,z,w,d,h,y0} of solids) {
      if (y0>.15 || h<.35) continue;
      const height = Math.min(h,10);
      const dx = -sunlight.x/sunlight.y*height, dz = -sunlight.z/sunlight.y*height;
      const sx = Math.sign(dx)*w/2, sz = Math.sign(dz)*d/2;
      ctx.moveTo(x-sx,z-sz);
      ctx.lineTo(x+sx,z-sz);
      ctx.lineTo(x+sx+dx,z-sz+dz);
      ctx.lineTo(x+sx+dx,z+sz+dz);
      ctx.lineTo(x-sx+dx,z+sz+dz);
      ctx.lineTo(x-sx,z+sz);
      ctx.closePath();
    }
    ctx.globalAlpha = .4;
    ctx.fill();
  }
  // Duas escalas para a penumbra na base das coberturas. Os quadrados
  // maiores recebem uma transição mais larga que os barris pequenos.
  const mask = document.createElement('canvas');
  mask.width=mask.height=size;
  const ink=mask.getContext('2d');
  ink.fillStyle='#070915';
  ink.translate(size/2,size/2);
  ink.scale(scale,scale);
  ctx.resetTransform();
  for (const [spread,opacity] of [[.75,.24],[.28,.34]]) {
    ink.clearRect(-50,-50,100,100);
    for (const {x,z,w,d,h,y0} of solids) {
      if (y0>.15 || h<.22) continue;
      const r = spread*Math.min(2,Math.sqrt(h));
      ink.fillRect(x-w/2-r*.25,z-d/2-r*.25,w+r*.5,d+r*.5);
    }
    ctx.globalAlpha=opacity;
    ctx.filter='blur('+Math.max(1,.76*spread*scale)+'px)';
    ctx.drawImage(mask,0,0);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const shade = new T.Mesh(new T.PlaneGeometry(100,100),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  shade.rotation.x = -Math.PI/2;
  shade.position.y = .022;
  group.add(shade);
}

// Contato entre as botas e o piso. As sete manchas usam uma única chamada.
export function footShadows(scene, actors) {
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d'), fade=ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#070914bd');
  fade.addColorStop(.42,'#0609146a');
  fade.addColorStop(1,'#06091400');
  ctx.fillStyle=fade;
  ctx.fillRect(0,0,128,128);
  const map = new T.CanvasTexture(c);
  const mat = new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1.05,1.37),mat,actors.length);
  mesh.frustumCulled = false;
  const obj = new T.Object3D();
  scene.add(mesh);
  return {
    update(visible) {
      mesh.count = 0;
      for (const actor of actors) {
        if (!actor.alive || (actor===actors[0] && !visible)) continue;
        obj.position.set(actor.pos.x,.028,actor.pos.z);
        obj.rotation.set(-Math.PI/2,actor.yaw,0,'YXZ');
        obj.updateMatrix();
        mesh.setMatrixAt(mesh.count++,obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      map.dispose();
      mat.dispose();
      mesh.geometry.dispose();
      mesh.dispose();
    }
  };
}
