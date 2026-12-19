import * as T from './vendor/three.module.min.js';

const TAU = 2 * Math.PI;
const random = Math.random;

// Máscara única por partida. As bordas claras e a sombra interna simulam a
// película de tinta mesmo na qualidade baixa, sem texturas externas.
function splatter() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.translate(128, 128);
  ctx.fillStyle = 'white';
  ctx.beginPath();
  for (let i = 0; i < 120; i++) {
    const a = TAU * i / 120;
    const r = 51 + Math.sin(7*a)*6 + Math.cos(3*a)*7 + random()*7;
    ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
  }
  ctx.fill();
  for (let i = 0; i < 85; i++) {
    ctx.rotate(random()*TAU);
    const r = 1 + random()**3 * 8, d = 49 + random()*65;
    ctx.beginPath();
    ctx.ellipse(d, 0, r*1.3, r, 0, 0, TAU);
    if (i % 4 === 0) {
      ctx.moveTo(27, -15);
      ctx.quadraticCurveTo(55, 0, d, -r);
      ctx.lineTo(d, r);
      ctx.quadraticCurveTo(57, 1, 27, 18);
    }
    ctx.fill();
  }
  ctx.resetTransform();
  // Uma cópia deslocada escurece só a borda inferior de cada gota.
  if ('filter' in ctx) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = '#777';
    ctx.fillRect(0, 0, 256, 256);
    ctx.filter = 'brightness(230%) blur(1px)';
    ctx.drawImage(canvas, -1, -3);
  }
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

// Quatro vértices por marca, limitados à face atingida. Ao atingir o limite
// reusamos a posição mais antiga sem criar outro objeto ou material na GPU.
function createStamps(limit) {
  const geometry = new T.BufferGeometry();
  const indices = [];
  for (let i = 0; i < limit*4; i += 4) indices.push(i,i+1,i+2, i,i+2,i+3);
  geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);
  for (const name of ['position','normal','color','uv']) {
    const size = name === 'uv' ? 2 : 3;
    geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(limit*4*size), size));
  }
  const material = new T.MeshPhongMaterial({
    map: splatter(), vertexColors: true, alphaTest: .39, shininess: 55, specular: 0x999999,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const {position, normal, color, uv} = geometry.attributes;
  const p = new T.Vector3();
  let next = 0;
  function add(origin, n, tangent, up, surface, ink) {
    const size = .56 + random()*.3;
    const angle = random()*TAU, c = Math.cos(angle)/size, s = Math.sin(angle)/size;
    for (let i = 0; i < 4; i++) {
      const j = next*4 + i;
      p.copy(origin).addScaledVector(tangent, (i===1 || i===2 ? .5 : -.5)*size)
        .addScaledVector(up, (i>=2 ? .5 : -.5)*size);
      if (surface) p.clamp(surface.min, surface.max);
      p.sub(origin);
      const x = p.dot(tangent), y = p.dot(up);
      uv.setXY(j, .5 + x*c - y*s, .5 + x*s + y*c);
      // Pequeno afastamento para passar por cima da sinalização e das nervuras.
      p.add(origin).addScaledVector(n, .033);
      position.setXYZ(j, p.x, p.y, p.z);
      normal.setXYZ(j, n.x, n.y, n.z);
      color.setXYZ(j, ink.r, ink.g, ink.b);
    }
    for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true;
    geometry.drawRange.count = Math.max(geometry.drawRange.count, (next+1)*6);
    next = (next+1) % limit;
  }
  return {mesh, add};
}

export function createPaint(scene, color, low = false) {
  const inks = {blue: new T.Color(color), red: new T.Color(0xff1656)};
  const stamps = createStamps(low ? 64 : 180);
  const drops = Array.from({length: low ? 40 : 144}, () => ({
    pos: new T.Vector3(), velocity: new T.Vector3(), life: 0
  }));
  // Gotas, bolas e rastros usam a mesma malha instanciada.
  const balls = new T.InstancedMesh(new T.IcosahedronGeometry(1, low ? 0 : 1),
    new T.MeshPhongMaterial({shininess: 40, specular: 0xffffff}), drops.length + 80);
  balls.instanceMatrix.setUsage(T.DynamicDrawUsage);
  balls.frustumCulled = false;
  balls.count = 0;
  scene.add(stamps.mesh, balls);

  let next = 0;
  const tangent = new T.Vector3(), up = new T.Vector3();
  function impact({pos, normal, team, surface, target}) {
    if (target === 'player') return;
    if (Math.abs(normal.y) > .99) tangent.set(1,0,0);
    else tangent.set(normal.z,0,-normal.x).normalize();
    up.crossVectors(normal, tangent).normalize();
    // Em um atleta em movimento a tinta se dispersa, sem marca suspensa no ar.
    if (!target) stamps.add(pos, normal, tangent, up, surface, inks[team]);
    const count = (low ? 5 : 13) * (target ? 2 : 1);
    for (let i = 0; i < count; i++) {
      const drop = drops[next];
      next = (next + 1) % drops.length;
      const angle = (i + random()) * TAU / count, speed = .65 + random()*2.6;
      drop.pos.copy(pos);
      drop.velocity.copy(normal).multiplyScalar(.3 + random()*1.1)
        .addScaledVector(tangent, speed*Math.cos(angle)).addScaledVector(up, speed*Math.sin(angle));
      drop.life = .18 + random()*.22;
      drop.radius = .009 + random()*.025;
      drop.ink = inks[team];
    }
  }

  const transform = new T.Object3D(), forward = new T.Vector3(0,0,1);
  const dir = new T.Vector3(), tail = new T.Vector3();
  function put(position, ink, radius, length) {
    transform.position.copy(position);
    transform.scale.set(radius, radius, length);
    transform.quaternion.setFromUnitVectors(forward, dir);
    transform.updateMatrix();
    balls.setMatrixAt(balls.count, transform.matrix);
    balls.setColorAt(balls.count++, ink);
  }

  function update(dt, shots) {
    balls.count = 0;
    for (const shot of shots) {
      if (balls.count >= 80) break;
      // Deixa a bola passar pela ponta do marcador antes de exibi-la na mira.
      if (shot.team === 'blue' && shot.ttl > 1.96) continue;
      dir.copy(shot.velocity).normalize();
      const ink = inks[shot.team];
      put(shot.pos, ink, .05, .06);
      tail.copy(shot.pos).addScaledVector(dir, -.26);
      put(tail, ink, .018, .24);
    }
    for (const drop of drops) {
      if (drop.life <= 0) continue;
      drop.life -= dt;
      drop.velocity.y -= 9.8*dt;
      drop.pos.addScaledVector(drop.velocity, dt);
      if (drop.life <= 0 || drop.pos.y < 0) {
        drop.life = 0;
        continue;
      }
      dir.copy(drop.velocity).normalize();
      const r = drop.radius * Math.min(1, drop.life*9);
      put(drop.pos, drop.ink, r, r*(1 + drop.life*2));
    }
    if (balls.count) {
      balls.instanceMatrix.needsUpdate = true;
      balls.instanceColor.needsUpdate = true;
    }
  }

  function dispose() {
    scene.remove(stamps.mesh, balls);
    stamps.mesh.material.map.dispose();
    for (const mesh of [stamps.mesh, balls]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    balls.dispose();
  }
  return {impact, update, dispose};
}
