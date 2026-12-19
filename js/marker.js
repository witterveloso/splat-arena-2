import * as THREE from './vendor/three.module.min.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

// Marcador esportivo de paintball inspirado no Splat Arena original.
// Eixo do cano = -Z. A origem do marcador é o centro do corpo.
// Os pontos de empunhadura são usados também pela cinemática de athletes.js.
export function buildMarker(paint, lite = false) {
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    poly: M({ color: 0x1c1e23, roughness: 0.5, metalness: 0.3 }),
    metal: M({ color: 0xa3a9b1, roughness: 0.26, metalness: 0.57 }),
    dark: M({ color: 0x0c0d10, roughness: 0.7, metalness: 0.2 }),
    rubber: M({ color: 0x131418, roughness: 0.96 }),
    carbon: M({ color: 0x15171b, roughness: 0.32, metalness: 0.55 }),
    accent: M({ color: paint, roughness: 0.32, metalness: 0.7, emissive: paint, emissiveIntensity: 0.32 }),
    glass: M({ color: 0xcfe6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.18, envMapIntensity: 1.6, depthWrite: false }),
    balls: M({ color: paint, emissive: paint, emissiveIntensity: 0.45, roughness: 0.3 }),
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
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const SEG = lite ? 8 : 18;
  const cylZ = (r1, r2, len, seg = SEG) => { const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.rotateX(Math.PI / 2); return g; };
  const cylY = (r1, r2, len, seg = SEG) => new THREE.CylinderGeometry(r1, r2, len, seg);

  // corpo (receiver) + janela de ejeção/placa lateral
  add('poly', box(0.058, 0.104, 0.25), 0, 0, 0);
  add('dark', box(0.062, 0.05, 0.09), 0, 0.012, 0.015);
  add('metal', box(0.006, 0.07, 0.15), 0.031, 0.0, 0.015);
  add('metal', box(0.006, 0.07, 0.15), -0.031, 0.0, 0.015);
  add('accent', box(0.007, 0.012, 0.15), 0.032, 0.036, 0.015);
  add('accent', box(0.007, 0.012, 0.15), -0.032, 0.036, 0.015);
  add('led', new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 10), 0.0325, -0.02, 0.07, 0, 0, Math.PI / 2);
  // trilho Picatinny superior (com ranhuras)
  add('metal', box(0.026, 0.01, 0.42), 0, 0.057, -0.05);
  for (let z = -0.24; z <= 0.14; z += 0.0185) add('dark', box(0.028, 0.0045, 0.006), 0, 0.0625, z);
  // cano ventilado + capa (shroud) + ponta
  add('accent', cylZ(.017, .017, .036), 0, .006, -.516);
  add('dark', cylZ(.0135, .0135, .004), 0, .006, -.535);
  add('metal', cylZ(0.0135, 0.0135, 0.46), 0, 0.006, -0.3);
  add('poly', cylZ(0.027, 0.027, 0.24), 0, 0.006, -0.25);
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
  // Hopper alongado com duas carenagens, janela translúcida e tampa de recarga.
  const hopper = (key, start, end, radius = .074) => {
    const geo = new THREE.SphereGeometry(radius, lite ? 12 : 24, lite ? 4 : 8, 0, Math.PI * 2, start, end - start);
    add(key, geo, 0, .171, -.046, .11, 0, 0, 1, .87, 1.54);
  };
  hopper('poly', 0, 1.05);
  hopper('accent', 1.05, 1.18);
  hopper(lite ? 'accent' : 'glass', 1.18, 1.87);
  hopper('accent', 1.87, 1.95);
  hopper('poly', 1.95, Math.PI);
  add('rubber', cylY(.047, .05, .021), 0, .22, -.013, .23);
  add('accent', cylY(.046, .047, .004), 0, .233, -.01, .23);
  add('poly', cylY(.04, .042, .007), 0, .236, -.009, .23);
  if (!lite) {
    for (let row = -1; row <= 1; row++) {
      for (let i = 0; i < 18; i++) {
        const a = (i + row * .5) * Math.PI / 9;
        const r = .055 - Math.abs(row) * .004;
        add('balls', new THREE.SphereGeometry(.0115, 8, 6), Math.cos(a) * r, .17 + row * .019 - .01 * Math.sin(a), -.046 + Math.sin(a) * r * 1.56);
      }
    }
    // Luva esquerda e manga com costuras. As pontas dos dedos envolvem o apoio.
    const palm = (key, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) =>
      add(key, new THREE.SphereGeometry(1, 12, 9), x, y, z, rx, ry, rz, sx, sy, sz);
    palm('rubber', -.034, -.101, -.251, .03, .054, .055, 0, -.41, .3);
    palm('carbon', -.057, -.097, -.247, .014, .047, .044, 0, -.41, .3);
    palm('rubber', -.007, -.088, -.226, .017, .021, .059, -.39, .48, -.2);
    for (let i = 0; i < 4; i++) {
      const y = -.065 - .022 * i;
      palm('rubber', -.01, y, -.296, .038 - i * .002, .013, .016, 0, .07);
      palm('poly', -.046, y, -.278, .014, .012, .027, 0, -.87);
      palm('rubber', .018, y, -.277, .011, .012, .027, 0, -.18);
    }
    const sleeve = (key, distance, near, far, length) => {
      const wrist = new THREE.Vector3(-.063, -.124, -.212);
      const dir = new THREE.Vector3(-.266, -.138, .257).normalize();
      const pos = wrist.addScaledVector(dir, distance);
      const geo = cylY(far, near, length);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      add(key, geo, pos.x, pos.y, pos.z);
    };
    sleeve('rubber', .16, .039, .078, .37);
    sleeve('carbon', .037, .048, .05, .056);
    sleeve('accent', .045, .051, .051, .009);
    sleeve('poly', .111, .052, .064, .078);
    sleeve('accent', .094, .058, .06, .012);
    sleeve('accent', .075, .056, .057, .006);
    // Frisos, pontas e indicadores visíveis por trás.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) add('accent', box(.003, .037, .011), side * .035, -.009, .067 - i * .022, -.32);
      for (let i = 0; i < 2; i++) add('dark', cylY(.004, .004, .004, 8), side * .035, .013, .077 - i * .127, 0, 0, Math.PI / 2);
    }
    add('metal', box(.039, .017, .035), 0, .063, .094);
    add('poly', box(.038, .021, .031), 0, .068, .094);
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
  // O marcador dos atletas em campo reúne os materiais em três malhas.
  const LITE = { poly: 'poly', dark: 'poly', rubber: 'poly', carbon: 'poly', led: 'poly', metal: 'metal', lens: 'metal', accent: 'accent', balls: 'accent', glass: 'accent', dot: 'accent' };
  const groups = {};
  for (const [key, geos] of Object.entries(parts)) (groups[lite ? LITE[key] : key] ||= []).push(...geos);
  for (const [key, geos] of Object.entries(groups)) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mats[key]);
    mesh.castShadow = !lite && key !== 'glass' && key !== 'balls';
    if (key === 'glass') mesh.renderOrder = 2;
    g.add(mesh);
    geos.forEach((geo) => geo.dispose());
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.006, -0.545);
  g.add(muzzle);
  g.userData.muzzle = muzzle;
  return g;
}
