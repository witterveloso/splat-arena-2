// Equipamento esportivo articulado, em metros. Os acessórios opacos de
// cada osso dividem uma geometria com cores por vértice.
import * as T from './vendor/three.module.min.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const rubber = 0x101116;
const graphite = 0x292d36;
const plate = 0x3c434c;
const metal = 0x8995a5;
const halfPi = Math.PI / 2;

function equipment(bone, rest, material) {
  const parts = [];
  function add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const tint = new T.Color(color);
    const rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    parts.push(geo);
  }
  function sphere(c, rx, ry, rz, ...pose) {
    add(new T.SphereGeometry(1, 14, 9).scale(rx, ry, rz), c, ...pose);
  }
  function box(c, w, h, d, ...pose) {
    add(new T.BoxGeometry(w, h, d), c, ...pose);
  }
  const group = new T.Group();
  group.quaternion.copy(rest[bone.name]).invert();
  group.scale.setScalar(1 / bone.getWorldScale(new T.Vector3()).y);
  bone.add(group);
  function finish() {
    if (!parts.length) return;
    group.add(new T.Mesh(mergeGeometries(parts), material));
    for (const part of parts) part.dispose();
  }
  return { add, sphere, box, group, finish };
}

// Viseira curva com bordas moldadas sobre a ponte do nariz.
function glass(width, height, depth) {
  const geometry = new T.PlaneGeometry(1, 1, 28, 6);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const v = p.getY(i) + .5;
    const y = v * height + (1 - v) * Math.max(0, 1 - Math.abs(u * 3.5)) * .024
      + u * u * (.023 - v * .033);
    p.setXYZ(i, Math.sin(1.27 * u) * width, y, -Math.cos(1.27 * u) * depth);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function mirroredLens(color) {
  // Reflexo de arquibancada no visor, mesmo sem mapa de ambiente na cena.
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const g = canvas.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 96);
  const tint = f => new T.Color(color).multiplyScalar(f).getStyle();
  v.addColorStop(0, tint(.07));
  v.addColorStop(.19, '#fff');
  v.addColorStop(.21, color);
  v.addColorStop(.53, tint(.16));
  v.addColorStop(.59, tint(.07));
  v.addColorStop(.84, color);
  v.addColorStop(1, tint(.45));
  g.fillStyle = v;
  g.fillRect(0, 0, 256, 96);
  g.rotate(.15);
  for (const x of [10, 48, 53, 155, 172, 175, 230]) {
    g.fillStyle = '#ffffffa0';
    g.fillRect(x, -42, 3, 120);
    g.fillStyle = '#06001580';
    g.fillRect(x + 3, -42, 10, 120);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide });
}

function headgear(model, character, band, rest, material) {
  const { head, hair, accent } = character;
  const { add, sphere, box, group, finish } = equipment(model.getObjectByName('mixamorigHead'), rest, material);
  // Cabelo, boné ou capacete. Distinções visíveis inclusive na silhueta.
  sphere(head === 'helmet' ? graphite : hair, .115, .097, .121, 0, .18, .018);
  if (head === 'afro' || head === 'curly' || head === 'short') {
    for (let i = 0; i < 38; i++) {
      const angle = i * 2.4;
      const r = Math.sqrt((i + .5) / 38);
      const radius = (head === 'afro' ? .048 : head === 'curly' ? .039 : .021) * (1 + .17 * Math.cos(i));
      sphere(hair, radius, radius, radius, .108 * r * Math.cos(angle), .265 - r * r * .058, .021 + .105 * r * Math.sin(angle));
    }
  } else if (head === 'bun') {
    sphere(hair, .066, .061, .073, 0, .288, .065);
    add(new T.TorusGeometry(.047, .007, 6, 18), accent, 0, .251, .055, halfPi);
  } else if (head === 'braid' || head === 'pony') {
    const n = head === 'pony' ? 8 : 13;
    for (let i = 0; i < n; i++) {
      const radius = .041 - i * .0014;
      sphere(hair, radius, .054, radius, .01 * Math.sin(4.6 * i), .209 - i * .031, .122 + Math.min(i * .021, .091));
    }
    add(new T.TorusGeometry(.039, .009, 6, 18), accent, 0, .177, .15, halfPi + .8);
  } else if (head === 'cap') {
    sphere(accent, .123, .099, .126, 0, .19, .017);
    sphere(graphite, .099, .01, .092, 0, .185, .128, -.16);
  } else {
    sphere(graphite, .13, .115, .144, 0, .186, .009);
    box(accent, .032, .011, .135, 0, .298, .015);
  }
  add(new T.CylinderGeometry(.12, .122, .044, 24).scale(1, 1, 1.16), band, 0, .19, -.005);
  add(new T.CylinderGeometry(.114, .123, .019, 24).scale(1, 1, 1.16), rubber, 0, .212, -.005);
  sphere(graphite, .118, .098, .121, 0, .093, -.027);
  sphere(rubber, .079, .061, .064, 0, .045, -.107);
  for (const s of [-1, 1]) {
    add(new T.CylinderGeometry(.051, .051, .019, 14), rubber, s * .119, .113, -.006, 0, 0, halfPi);
    add(new T.CylinderGeometry(.028, .028, .021, 12), accent, s * .121, .113, -.006, 0, 0, halfPi);
    add(new T.CylinderGeometry(.021, .021, .024, 12), graphite, s * .121, .113, -.006, 0, 0, halfPi);
    box(plate, .015, .117, .019, s * .078, .052, -.106, -.62, 0, s * -.5);
    box(accent, .007, .105, .017, s * .066, .045, -.122, -.58, 0, s * -.5);
    for (let i = 0; i < 4; i++) {
      box(plate, .005, .057 - i * .007, .007, s * (.009 + i * .011), .04, -.171 + i * i * .001, .025, 0, s * -.19);
    }
  }
  add(glass(.141, .113, .155), rubber, 0, .069, -.003);
  add(glass(.137, .103, .158), accent, 0, .074, -.003);
  const lens = new T.Mesh(glass(.133, .095, .162), mirroredLens(accent));
  lens.position.set(0, .078, -.003);
  group.add(lens);
  finish();
}

// Identificação do colete em terceira pessoa. A faixa tem a cor da equipe.
function namePatch(chest, name, band) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 86;
  const g = canvas.getContext('2d');
  g.fillStyle = '#16171d';
  g.fillRect(0, 0, 256, 86);
  g.fillStyle = new T.Color(band).getStyle();
  g.fillRect(0, 76, 256, 10);
  g.fillStyle = '#fff';
  g.font = 'italic 900 62px Montserrat, sans-serif';
  g.textAlign = 'center';
  g.fillText(name.toUpperCase(), 128, 62, 230);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const label = new T.Mesh(new T.PlaneGeometry(.225, .075), new T.MeshBasicMaterial({ map }));
  label.position.set(0, .057, .185);
  chest.box(graphite, .24, .088, .064, 0, .057, .152);
  chest.group.add(label);
}

export function equip(model, character, band, rest) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .59, metalness: .12 });
  const { kit, accent } = character;
  const slot = name => equipment(model.getObjectByName('mixamorig' + name), rest, material);
  headgear(model, character, band, rest, material);
  const chest = slot('Spine2');
  const hips = slot('Hips');
  namePatch(chest, character.name, band);
  for (const s of [-1, 1]) {
    const arm = slot(s > 0 ? 'RightArm' : 'LeftArm');
    arm.add(new T.CylinderGeometry(.088, .084, .079, 16), band, .134 * s, 0, 0, 0, 0, halfPi);
    arm.add(new T.CylinderGeometry(.089, .089, .009, 16), rubber, .106 * s, 0, 0, 0, 0, halfPi);
    if (kit.includes('pads')) {
      arm.sphere(graphite, .093, .099, .11, .012 * s, .008, 0);
      arm.add(new T.TorusGeometry(.102, .006, 6, 16), accent, .023 * s, .005, 0, 0, halfPi);
    }
    arm.finish();
    if (kit.includes('bracelet') || kit.includes('tech')) {
      const wrist = slot(s > 0 ? 'RightForeArm' : 'LeftForeArm');
      wrist.add(new T.CylinderGeometry(.055, .055, .042, 16), accent, .202 * s, 0, 0, 0, 0, halfPi);
      wrist.finish();
    }
    if (kit.includes('pouch')) hips.box(graphite, .073, .11, .09, .202 * s, -.013, 0);
    if (kit.includes('belt')) hips.box(accent, .145, .023, .066, .075 * s, .028, -.105);
    chest.box(rubber, .062, .216, .024, .112 * s, .064, -.151, -.18, 0, -.11 * s);
    chest.box(metal, .065, .023, .029, .112 * s, .111, -.16, -.18, 0, -.11 * s);
    for (let i = 0; i < 2; i++) {
      const x = s * (.041 + i * .069);
      chest.add(new T.CylinderGeometry(.033, .033, .158, 12), rubber, x, -.092, .159);
      chest.add(new T.CylinderGeometry(.034, .034, .032, 12), band, x, -.016, .159);
    }
  }
  chest.box(graphite, .307, .054, .069, 0, -.11, .152);
  if (kit.includes('gaiter')) chest.add(new T.CylinderGeometry(.081, .095, .062, 18), accent, 0, .147, 0);
  if (kit.includes('tech')) chest.box(accent, .19, .018, .011, 0, .042, -.17);
  if (kit.includes('radio')) {
    chest.box(graphite, .065, .09, .047, -.096, .096, -.193);
    chest.add(new T.CylinderGeometry(.005, .005, .097, 6), rubber, -.122, .18, -.19);
  }
  if (kit.includes('plate')) {
    chest.box(graphite, .23, .163, .056, 0, .013, -.158);
    for (let i = 0; i < 4; i++) chest.box(i ? rubber : band, .2, .014, .01, 0, .069 - i * .035, -.19);
  }
  chest.finish();
  hips.finish();
}
