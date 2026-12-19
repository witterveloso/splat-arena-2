import {markerFinishes} from './marker-finishes.js';
import * as THREE from './vendor/three.module.min.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

// Marcador esportivo de paintball inspirado no Splat Arena original.
// Eixo do cano = -Z. A origem do marcador é o centro do corpo.
// Os pontos de empunhadura são usados também pela cinemática de athletes.js.
export function buildMarker(paint, lite = false, skin = 0xb36842, shortSleeve = true) {
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    ...markerFinishes(paint, lite, skin),
    poly: M({ color: 0x1c1e23, roughness: 0.5, metalness: 0.3 }),
    metal: M({ color: 0xa3a9b1, roughness: 0.26, metalness: 0.57 }),
    dark: M({ color: 0x0c0d10, roughness: 0.7, metalness: 0.2 }),
    rubber: M({ color: 0x131418, roughness: 0.96 }),
    carbon: M({ color: 0x15171b, roughness: 0.32, metalness: 0.55 }),
    accent: M({ color: paint, roughness: 0.32, metalness: 0.7, emissive: paint, emissiveIntensity: 0.32 }),
    glass: M({ color: 0xcfe6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.35, envMapIntensity: 1.6, depthWrite: false }),
    balls: M({ color: paint, emissive: paint, emissiveIntensity: 0.09, roughness: 0.36 }),
    led: new THREE.MeshBasicMaterial({ color: 0x4dff7a }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
    lens: M({ color: 0x0b1a2a, roughness: 0.05, metalness: 0.7, envMapIntensity: 1.5 }),
  };
  const parts = {};
  const q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const add = (key, geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    geo.applyMatrix4(m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz)));
    (parts[key] || (parts[key] = [])).push(geo);
  };
  // Arredondamento das peças usinadas, com normais suaves nos chanfros.
  const box = (w, h, d) => {
    if (lite || Math.min(w,h,d) < .005) return new THREE.BoxGeometry(w,h,d);
    const radius = Math.min(.009, w*.32, h*.32, d*.32);
    const geo = new THREE.BoxGeometry(w,h,d,3,3,3);
    const p = geo.attributes.position, n = geo.attributes.normal;
    const core = [w,h,d].map(length => length*.5-radius);
    for (let i=0; i<p.count; i++) {
      const v = [p.getX(i),p.getY(i),p.getZ(i)];
      const outward = v.map((c,j) => Math.abs(c)>core[j] ? Math.sign(c) : 0);
      const r = 1 / Math.hypot(...outward);
      p.setXYZ(i,...v.map((c,j) => Math.sign(c)*core[j] + outward[j]*radius*r));
      n.setXYZ(i,...outward.map(a=>a*r));
    }
    return geo;
  };
  const SEG = lite ? 8 : 32;
  const cylZ = (r1, r2, len, seg = SEG) => { const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.rotateX(Math.PI / 2); return g; };
  const cylY = (r1, r2, len, seg = SEG) => new THREE.CylinderGeometry(r1, r2, len, seg);

  // Corpo e placas laterais
  add('dye', box(.059,.089,.25),0,-.004,0);
  add('dye', cylZ(.034,.034,.267),0,.019,-.006);
  add('metal', cylZ(.035,.035,.009),0,.019,.125);
  add('dark', cylZ(.031,.029,.007),0,.019,.133);
  add('dark', box(.062,.05,.09),0,.012,.015);
  add('dye', box(0.006, 0.07, 0.15), 0.031, 0.0, 0.015);
  add('dye', box(0.006, 0.07, 0.15), -0.031, 0.0, 0.015);
  add('accent', box(0.007, 0.012, 0.15), 0.032, 0.036, 0.015);
  add('accent', box(0.007, 0.012, 0.15), -0.032, 0.036, 0.015);
  add('led', new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 10), 0.0325, -0.02, 0.07, 0, 0, Math.PI / 2);
  // Trilho superior com ranhuras
  add('steel', box(.026,.012,.256),0,.052,-.002);
  for (let z = -.12; z <= .12; z += 0.0185) add('dark', box(0.028, 0.0045, 0.006), 0, 0.0625, z);
  // cano ventilado + capa (shroud) + ponta
  add('accent', cylZ(.017, .017, .036), 0, .006, -.516);
  add('dark', cylZ(.0135, .0135, .004), 0, .006, -.535);
  add('metal', cylZ(0.0135, 0.0135, 0.46), 0, 0.006, -0.3);
  add('dye', cylZ(0.027, 0.027, 0.24), 0, 0.006, -0.25);
  add('metal', cylZ(0.029, 0.029, 0.012), 0, 0.006, -0.372);
  add('accent', cylZ(0.0295, 0.0295, 0.008), 0, 0.006, -0.135);
  add('accent', cylZ(0.0165, 0.0165, 0.012), 0, 0.006, -0.48);
  for (let i = 0; i < 5; i++) add('dark', cylZ(0.0168, 0.0168, 0.004), 0, 0.006, -0.425 - i * 0.0125);   // furos/ranhuras do cano
  // trilhos laterais/inferior + empunhadura vertical
  add('metal', box(0.02, 0.01, 0.17), 0, -0.037, -0.27);
  for (let z = -0.34; z <= -0.2; z += 0.017) add('dark', box(0.022, 0.0045, 0.006), 0, -0.0425, z);
  add('poly', box(0.034, 0.02, 0.05), 0, -0.05, -0.27);
  add('rubber', cylY(0.0155, 0.0185, 0.095), 0, -0.1, -0.27);
  add('accent', cylY(0.0188, 0.0188, 0.006), 0, -0.147, -0.27);
  // punho + guarda-mato + gatilho
  add('rubber', box(0.036, 0.115, 0.052), 0, -0.1, 0.07, 0.28, 0, 0);
  add('poly', box(0.014, 0.008, 0.085), 0, -0.07, -0.005);
  add('poly', box(0.014, 0.045, 0.008), 0, -0.058, -0.047);
  add('metal', box(0.008, 0.034, 0.012), 0, -0.052, -0.012, -0.25, 0, 0);
  // alimentador (loader) com bolinhas visíveis
  add('poly', cylY(0.021, 0.026, 0.05), 0, 0.083, -0.045);
  add('metal', cylY(0.03, 0.03, 0.012), 0, 0.11, -0.045);
  // Carcaça aerodinâmica do reservatório. Uma coordenada UV contínua
  // atravessa a junção das duas metades, preservando a estampa.
  const hopper = (key, start, end, radius = .074) => {
    const geo = new THREE.SphereGeometry(radius, lite ? 16 : 44, Math.max(1, Math.ceil((end-start)*(lite ? 2 : 8))), 0, Math.PI*2, start, end-start);
    const uv = geo.attributes.uv;
    for (let i=0; i<uv.count; i++) {
      uv.setXY(i,uv.getX(i)+.29,1-(start+(1-uv.getY(i))*(end-start))/Math.PI);
    }
    add(key, geo, 0,.171,-.046,.11,0,0,1,.87,1.54);
  };
  hopper('hopper', 0,1.84);
  hopper('accent',1.84,1.9,.0744);
  hopper(lite?'hopper':'glass',1.9,2.25);
  hopper('rubber',2.25,2.32,.0745);
  hopper('hopper',2.32,Math.PI);
  add('rubber', cylY(.046,.051,.027),0,.218,-.011,.23);
  add('accent', cylY(.046,.047,.003),0,.232,-.008,.23);
  add('carbon', cylY(.042,.046,.009),0,.237,-.007,.23);
  add('rubber', cylY(.034,.038,.002),0,.242,-.006,.23);
  add('accent', cylY(.026,.026,.001),0,.243,-.006,.23);
  add('poly', cylY(.022,.022,.001),0,.244,-.006,.23);
  if (!lite) {
    // O visor mostra a fileira externa. Distribua a remoção das esferas
    // por todo o perímetro, sem precisar de uma malha por bolinha.
    for (let i=0; i<21; i++) {
      const a = ((i*8+4)%21)*Math.PI*2/21;
      add('balls', new THREE.SphereGeometry(.0098,10,8), Math.cos(a)*.053, .14-.009*Math.sin(a), -.046+Math.sin(a)*.081);
    }
    add('rubber',new THREE.SphereGeometry(.044,18,10),0,.163,-.046,.11,0,0,1,.95,1.65);
    for (let i=0; i<24; i++) {
      const a = i*Math.PI/12;
      add('rubber',box(.004,.011,.005),.047*Math.cos(a),.223-.01*Math.sin(a),-.01+.047*Math.sin(a),.23,-a,0);
    }
    for (const side of [-1,1]) {
      for (let i=0;i<8;i++) {
        add('rubber',box(.002,.01,.006), side*.027,.014,-.209-.017*i,-.43);
        add('dark', cylY(.003,.003,.002,10), side*.012,.014,-.386-.014*i,0,0,side*.81);
      }
      for (const z of [-.056,.079]) {
        add('steel',cylY(.005,.005,.002,12),side*.035,.018,z,0,0,Math.PI/2);
        add('dark',cylY(.003,.003,.002,6),side*.0355,.018,z,0,0,Math.PI/2);
      }
    }
    add('steel',cylY(.025,.025,.006),0,.08,-.045);
    add('accent',cylY(.026,.026,.004),0,.086,-.045);
    add('carbon',box(.06,.015,.022),0,.082,-.045);
    // Acabamento do suporte e da tampa.
    add('poly', box(.037,.014,.018),0,.226,.034,.23);
    add('metal', cylY(.004,.004,.039,16),0,.223,.042,0,0,Math.PI/2);
    add('rubber', box(.018,.008,.02),.001,.226,.046,.23);

    // Luva esquerda e manga com costuras. As pontas dos dedos envolvem o apoio.
    const palm = (key, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) =>
      add(key, new THREE.SphereGeometry(1, 12, 9), x, y, z, rx, ry, rz, sx, sy, sz);
    palm('fabric', -.034, -.101, -.251, .03, .054, .055, 0, -.41, .3);
    palm('fabric', -.054, -.098, -.245, .016, .047, .044, 0, -.41, .3);
    // Polegar em oposição às falanges, fixo ao apoio durante o recuo.
    palm('fabric',-.044,-.078,-.227,.018,.023,.045,-.65,-.4,.16);
    palm('skin', -.025,-.063,-.223,.013,.014,.037,-.35,.62,-.13);
    palm('skin', -.011,-.058,-.203,.015,.013,.022,-.3,.98,-.12);
    palm('fabric', -.007, -.088, -.226, .017, .021, .059, -.39, .48, -.2);
    for (let i = 0; i < 4; i++) {
      const y = -.065 - .022 * i;
      palm('skin', -.01, y, -.296, .038 - i * .002, .013, .016, 0, .07);
      palm('fabric', -.046, y, -.278, .014, .012, .027, 0, -.87);
      palm('carbon',-.059,y,-.263,.012,.01,.017,0,-.66);
      palm('accent',-.065,y,-.26,.007,.003,.014,0,-.66);
      palm('skin', .018, y, -.277, .011, .012, .027, 0, -.18);
    }
    const sleeve = (key, distance, near, far, length) => {
      const wrist = new THREE.Vector3(-.063, -.124, -.212);
      const dir = new THREE.Vector3(-.266, -.138, .257).normalize();
      const pos = wrist.addScaledVector(dir, distance);
      const geo = cylY(far, near, length);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      add(key, geo, pos.x, pos.y, pos.z);
    };
    // O antebraço arredondado aumenta de diâmetro até o cotovelo.
    sleeve(shortSleeve ? 'skin' : 'fabric', .16, .041, .073, .37);
    sleeve('fabric', .025, .049, .054, .072);
    palm('fabric',-.064,-.115,-.22,.041,.049,.047,.34,-.49,.2);
    // Proteção no dorso e nervuras paralelas da junta do pulso.
    palm('rubber',-.086,-.112,-.213,.015,.028,.031,.12,-.58,.56);
    for (let i=0; i<3; i++) {
      palm('carbon',-.098+i*.006,-.113+i*.011,-.204,.008,.004,.024,.09,-.69,.48);
    }
    sleeve('accent', .045, .054, .054, .004);
    sleeve('rubber',.056,.055,.056,.013);
    sleeve('fabric', .083, .053, .057, .051);
    sleeve('carbon', .1, .058, .059, .02);
    sleeve('accent', .095, .059, .06, .002);
    sleeve('fabric', .25, .072, .087, .107);
    sleeve('accent', .075, .056, .057, .006);
    sleeve('rubber', .064,.055,.055,.004);
    sleeve('rubber', .072,.056,.056,.002);
    sleeve('fabric',.089,.058,.059,.006);
    // Frisos, pontas e indicadores visíveis por trás.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) add('accent', box(.003, .037, .011), side * .035, -.009, .067 - i * .022, -.32);
      for (let i = 0; i < 2; i++) add('dark', cylY(.004, .004, .004, 8), side * .035, .013, .077 - i * .127, 0, 0, Math.PI / 2);
    }
    // Emendas em metal escovado entre a câmara e a tampa traseira.
    for (let i=0; i<4;i++) {
      add('dark', box(.003,.009,.018),-.032,-.02,.06-i*.026,-.32);
      add('steel', box(.004,.001,.018),-.033,-.018,.06-i*.026,-.32);
    }
    add('metal', box(.039, .017, .035), 0, .063, .094);
    add('poly', box(.038, .021, .031), 0, .068, .094);
    add('dark', box(.033,.007,.006),0,.071,.108);
    add('steel', box(.017,.001,.019),0,.079,.093);
    add('rubber', box(.008,.001,.016),0,.08,.093);
    for (let i = 0; i < 3; i++) add('led', box(.007, .005, .003), -.009 + i * .009, .073, .11);
  }
  // cilindro de ar (HPA) + regulador + manômetro
  add('carbon', cylZ(0.031, 0.031, 0.26, lite ? 8 : 20), 0, -0.134, 0.19);
  add('accent', cylZ(0.0318, 0.0318, 0.02, lite ? 8 : 20), 0, -0.134, 0.1);
  add('metal', cylZ(0.022, 0.022, 0.03, lite ? 8 : 16), 0, -0.134, 0.07);
  add('poly', box(0.05, 0.05, 0.06), 0, -0.095, 0.03);
  add('metal', new THREE.CylinderGeometry(0.0125, 0.0125, 0.012, 16), 0.035, -0.1, 0.03, 0, 0, Math.PI / 2);
  add('lens', new THREE.CylinderGeometry(0.0105, 0.0105, 0.004, 16), 0.042, -0.1, 0.03, 0, 0, Math.PI / 2);
  add('led', new THREE.CylinderGeometry(0.0015, 0.0015, 0.0042, 6), 0.0443, -0.1, 0.03, 0, 0, Math.PI / 2);
  // coronha retrátil + apoio
  add('metal', cylZ(0.013, 0.013, 0.14), 0, 0.012, 0.19);
  add('poly', box(0.034, 0.05, 0.1), 0, 0.012, 0.275);
  add('rubber', box(0.046, 0.115, 0.03), 0, -0.01, 0.34);
  // mira red-dot sobre o trilho
  add('poly', box(0.034, 0.038, 0.062), 0, 0.083, -0.12);
  add('lens', cylZ(0.0145, 0.0145, 0.004), 0, 0.087, -0.153);
  add('metal', box(0.04, 0.006, 0.07), 0, 0.064, -0.12);
  add('dot', new THREE.CylinderGeometry(0.0018, 0.0018, 0.0042, 8), 0, 0.087, -0.1528, Math.PI / 2, 0, 0);

  const g = new THREE.Group();
  // O marcador dos atletas em campo usa apenas quatro materiais.
  const LITE = { hopper:'hopper', steel:'metal', dye:'poly', poly: 'poly', dark: 'poly', rubber: 'poly', carbon: 'poly', led: 'poly', metal: 'metal', lens: 'metal', accent: 'accent', balls: 'accent', glass: 'accent', dot: 'accent' };
  const groups = {};
  for (const [key, geos] of Object.entries(parts)) (groups[lite ? LITE[key] : key] ||= []).push(...geos);
  for (const [key, geos] of Object.entries(groups)) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mats[key]);
    mesh.castShadow = !lite && key !== 'glass' && key !== 'balls';
    if (key === 'glass') mesh.renderOrder = 2;
    if (key === 'balls') {
      const total = mesh.geometry.index.count;
      g.userData.setAmmo = remaining => {
        const visible = Math.max(0, Math.min(21, Math.ceil(remaining*21/40)));
        mesh.geometry.setDrawRange(0, visible*(total/21));
      };
    }
    g.add(mesh);
    geos.forEach((geo) => geo.dispose());
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.006, -0.545);
  g.add(muzzle);
  g.userData.muzzle = muzzle;
  return g;
}
