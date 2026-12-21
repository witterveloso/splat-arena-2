import * as T from './vendor/three.module.min.js';

// Cada carro reutiliza a mesma carroceria e as luzes da avenida compartilham
// um lote aditivo. As peças menores entram nos lotes da própria arena.
const fleets = new WeakMap();
const sides = [-1,1];
const trim = 0x111622, rim = 0xb5bcc4;
const white = new T.Color(3.5,4.2,5), red = new T.Color(1.75,.009,.025);

// Superfície de seções transversais. As normais interpoladas dão continuidade
// aos reflexos nas quinas do capô, do para-choque e dos para-lamas.
function loft(rows) {
  const points = [], indices = [], n = rows[0].length;
  rows.forEach((row,i)=>row.forEach(([x,y,z],j)=>{
    const a = i*n+j;
    points.push(x,y,z);
    if (i && j) indices.push(a-n-1,a-n,a-1,a-1,a-n,a);
  }));
  for (const end of sides) {
    const start=points.length/3;
    const row=end<0 ? rows[0] : rows[rows.length-1];
    for (const p of row) points.push(...p);
    for (let i=1;i<n-1;i++) {
      const a=start+i;
      indices.push(start,end<0?a+1:a,end<0?a:a+1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function fleet({group,low}) {
  // Comprimento, topo do capô, meia largura, altura da saia.
  const chassis = loft([
    [-2.35,.85,.72,.43],[-2.33,.96,.81,.37],[-2.25,1.01,.9,.32],
    [-2.08,1.035,.958,.28],[-1.76,1.065,.985,.25],[-1.47,1.07,.986,.23],
    [-1,1.05,.955,.22],[.12,1.01,.949,.22],[1.05,1.01,.968,.22],
    [1.48,1.005,.985,.23],[1.77,.974,.982,.24],[2.06,.92,.94,.255],
    [2.26,.864,.861,.265],[2.34,.78,.769,.3],[2.35,.7,.72,.34]
  ].map(([x,h,w,b])=>[
    [x,b,-w*.89],[x,b+.08,-w*.95],[x,.7,-w],[x,h-.09,-w],
    [x,h-.022,-w*.955],[x,h,-w*.82],[x,h+.018,0],
    [x,h,w*.82],[x,h-.022,w*.955],[x,h-.09,w],[x,.7,w],
    [x,b+.08,w*.95],[x,b,w*.89]
  ]));
  const cabin = loft([
    [-1.83,1.074,.82],[-1.51,1.26,.805],[-.94,1.557,.758],
    [-.75,1.588,.74],[-.3,1.606,.735],[.19,1.58,.74],[.34,1.535,.745],
    [.855,1.235,.815],[1.155,1.018,.87]
  ].map(([x,y,w])=>[
    [x,.98,-.92],[x,y-.06,-w],[x,y-.02,-w*.92],[x,y,0],
    [x,y-.02,w*.92],[x,y-.06,w],[x,.98,.92]
  ]));
  const roof = loft([[-.99,1.55],[-.79,1.597],[-.45,1.62],[.18,1.598],[.352,1.55]]
    .map(([x,y])=>[[x,y-.084,-.757],[x,y-.015,-.694],[x,y+.007,0],[x,y-.015,.694],[x,y-.084,.757]]));
  function instances(geo,mat,capacity=32) {
    const mesh = new T.InstancedMesh(geo,mat,capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = !low && !mat.transparent;
    geo.addEventListener('dispose',()=>mesh.dispose());
    group.add(mesh);
    const t = new T.Object3D();
    return (x,y,z,color,w=1,h=1,ry=0,rx=0)=>{
      t.position.set(x,y,z);
      t.rotation.set(rx,ry,0,'YXZ');
      t.scale.set(w,h,1);
      t.updateMatrix();
      mesh.setMatrixAt(mesh.count,t.matrix);
      mesh.setColorAt(mesh.count++,color);
    };
  }
  const enamel = () => new T.MeshStandardMaterial({metalness:.49,roughness:.22});
  const body = instances(chassis,enamel());
  const top = instances(roof,enamel());
  const glass = instances(cabin,new T.MeshStandardMaterial({
    metalness:.5,roughness:.13,emissive:0x0f1c2c
  }));
  const wheel = new T.CylinderGeometry(1,1,1,low?20:32);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const bloom = ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [r,a] of [[0,.88],[.15,.44],[.35,.16],[.67,.035],[1,0]]) bloom.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle = bloom;
  ctx.fillRect(0,0,96,96);
  const halo = instances(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false
  }),32*12);
  return {body,top,glass,halo,wheel};
}

export function parked(kit,x,z,hue) {
  const {box,append,beam,solid,low} = kit;
  if (!fleets.has(kit)) fleets.set(kit,fleet(kit));
  const {body,top,glass,halo,wheel} = fleets.get(kit);
  const paint = new T.Color(hue);
  solid(x,z,4.7,2,1.03);
  solid(x-.2,z,2.65,1.8,.61,1.03);
  body(x,0,z,paint);
  top(x,0,z,paint);
  glass(x,0,z,new T.Color(0x384861));

  // Para-choques, difusor, grade e chapa.
  for(const end of sides) {
    const front = end>0;
    const lamp = front ? white : red;
    const spill = new T.Color(front ? 0x8bcfff : 0xff1707);
    const edge = x+end*2.351;
    box(edge,.625,z,.035,.48,1.47,trim,'flat',false);
    box(edge,.344,z,.064,.117,1.54,trim,'flat',false);
    box(edge+end*.026,.526,z,.03,.154,.47,0xc7d4d7,'flat',false);
    box(edge+end*.045,.536,z,.01,.051,.344,trim,'flat',false);
    if (!front) box(edge-end*.012,.882,z,.074,.028,1.45,red,'light',false);
    if (front && !low) for(let j=0;j<4;j++) {
      box(edge+.024,.632+j*.039,z,.014,.01,.84,0x63747d,'steel',false);
    }
    const height = front ? .794 : .895;
    for(const s of sides) {
      const side = z+s*.685;
      box(edge,height,side,.047,.096,.367,lamp,'light',false);
      // As lanternas contornam a quina e acompanham a lateral.
      beam([edge,height,side+s*.123],[x+2.19*end,height+.022,z+s*.927],.076,lamp,'light');
      beam([x+2.19*end,height+.022,z+s*.927],[x+1.975*end,height+.036,z+s*.977],.052,lamp,'light');
      halo(edge+end*.077,height,side,spill,1.53,.79,end*Math.PI/2);
      halo(x+end*2.135,height+.03,z+s*1.012,spill,.98,.59,s<0?Math.PI:0);
      halo(edge+end*(front?1.25:.48),.031,side,spill.clone().multiplyScalar(.4),
        front?5.25:2.1,front?2.1:1.45,0,-Math.PI/2);
    }
  }

  for(const s of sides) {
    // Molduras da cabine e espelho lateral.
    const edge = z+s*.93;
    const pillar = (a,b,width,col)=>beam([x+a[0],a[1],z+s*a[2]],[x+b[0],b[1],z+s*b[2]],width,col,'flat');
    pillar([-1.786,1.045,.878],[-.922,1.516,.748],.108,hue);
    pillar([-.94,1.495,.756],[-.71,1.544,.734],.052,hue);
    pillar([-.718,1.544,.734],[.18,1.529,.738],.051,hue);
    pillar([.169,1.529,.738],[.337,1.49,.754],.052,hue);
    pillar([.312,1.501,.753],[1.092,1.004,.906],.062,hue);
    pillar([-.19,1.021,.923],[-.23,1.52,.751],.077,trim);
    pillar([-1.63,1.049,.933],[1.06,1.004,.94],.018,rim);
    box(x+.795,1.075,edge,.086,.054,.255,trim,'flat',false);
    box(x+.79,1.118,z+s*1.073,.178,.112,.197,hue,'glass',false,[0,s*.21,0]);
    box(x,.265,z+s*.924,2.164,.086,.087,trim,'flat',false);
    for(const a of [-.898,.002]) {
      box(x+a,.915,z+s*.962,.202,.037,.034,rim,'steel',false);
    }
    if (!low) {
      for(const a of [-.187,.929]) {
        pillar([a,.355,.93],[a,.711,.965],.014,trim);
        pillar([a,.71,.965],[a,1.015,.954],.014,trim);
      }
    }
    for (const v of sides) {
      const ax = x+v*1.515;
      const disc = (radius,d,w,c,kind='flat')=>append(wheel,ax,.405,z+s*d,radius,w,radius,c,kind,[Math.PI/2,0,0]);
      disc(.456,.979,.044,0x101217);
      disc(.406,.937,.188,0x25272a);
      disc(.285,1.034,.014,rim,'steel');
      disc(.264,1.046,.012,0x161823);
      if (!low) disc(.205,1.054,.008,0x514e55,'steel');
      disc(.078,1.065,.03,rim,'steel');
      disc(.047,1.083,.01,trim);
      for(let j=0;j<8;j++) {
        const a = j*Math.PI/4;
        box(ax+.158*Math.cos(a),.405+.158*Math.sin(a),z+s*1.065,.221,.036,.018,rim,'steel',false,[0,0,a+s*.255]);
      }
    }
  }
}
