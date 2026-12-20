// Equipamento esportivo articulado, em metros. Os acessórios opacos de
// cada osso dividem uma geometria com cores por vértice.
import * as T from './vendor/three.module.min.js';
import { markerFinishes } from './marker-finishes.js';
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
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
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
    const y = v * height + (1 - v) * Math.max(0, 1 - Math.abs(u * 3.7)) * .033
      + u * u * (.023 - v * .033);
    p.setXYZ(i, Math.sin(1.42 * u) * width, y, -Math.cos(1.42 * u) * (depth - .018 * (v-.5)**2));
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
  // As faixas luminosas longas e os reflexos verticais ganham cores
  // do visor metalizado. O gradiente escurece nas extremidades.
  for (let i=0; i<70; i++) {
    const x=(i*23.73)%256;
    const w=.6+Math.sin(i*3.1)**4*8;
    const a=.12+Math.sin(i*12.3)*.078;
    g.fillStyle= i%6 ? '#08000c47' : '#ffffff9a';
    g.beginPath();
    g.moveTo(x,0); g.lineTo(x+w,0); g.lineTo(x+w+a*76,96); g.lineTo(x+a*100,96);
    g.fill();
  }
  g.rotate(.15);
  for (const x of [10, 48, 53, 155, 172, 175, 230]) {
    g.fillStyle = '#ffffffa0';
    g.fillRect(x, -42, 3, 120);
    g.fillStyle = '#06001580';
    g.fillRect(x + 3, -42, 10, 120);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.userData.kit = true;
  // A cor da película aparece inclusive nos cantos escuros. O reflexo da
  // cena se desloca sobre a lente conforme a câmera gira.
  return new T.MeshPhysicalMaterial({
    map, metalness: .72, roughness: .155, clearcoat: .8, clearcoatRoughness: .11,
    envMapIntensity: 1.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .74, side: T.DoubleSide,
  });
}

function headgear(model, character, band, rest, material) {
  const { head, hair, accent } = character;
  const { add, sphere, box, group, finish } = equipment(model.getObjectByName('mixamorigHead'), rest, material);
  // Cabelo, boné ou capacete. Distinções visíveis inclusive na silhueta.
  sphere(head === 'helmet' ? graphite : hair, .115, .097, .121, 0, .18, .018);
  if (head === 'short' || head === 'helmet') {
    // Casco moldado em uma peça com a mesma pintura do reservatório.
    const shell = new T.SphereGeometry(1,36,15,0,Math.PI*2,0,1.47);
    shell.scale(.134,.107,.158);
    shell.rotateX(.08);
    const cover = markerFinishes(accent, true).hopper;
    cover.map.repeat.set(1,.5);
    cover.map.offset.set(.13,.44);
    cover.roughness = .53;
    const helmet = new T.Mesh(shell,cover);
    helmet.position.set(0,.17,-.009);
    helmet.castShadow=true;
    group.add(helmet);
    for (const s of [-1,1]) {
      for (let i=0;i<4;i++) {
        const x=.063+i*.013;
        add(new T.SphereGeometry(1,10,6).scale(.003,.003,.021),rubber,s*x,.176+.099*Math.sqrt(1-(x/.134)**2),-.014,.01,0,-s*x*7);
      }
    }
  } else if (head === 'afro' || head === 'curly') {
    for (let i = 0; i < 82; i++) {
      const angle = i * 2.4;
      const r = Math.sqrt((i + .5) / 82);
      const radius = (head === 'afro' ? .034 : .026) * (1 + .26 * Math.cos(i));
      const curl = new T.SphereGeometry(1,7,5);
      const v = curl.attributes.position;
      for (let j=0; j<v.count; j++) {
        let f = radius * (.92+.21*Math.sin(v.getX(j)*13+v.getY(j)*4+i*8));
        v.setXYZ(j,v.getX(j)*f,v.getY(j)*f*1.13,v.getZ(j)*f);
      }
      curl.computeVertexNormals();
      add(curl, new T.Color(hair).multiplyScalar(1+Math.sin(i)*.45),.121*r*Math.cos(angle),.28-r*r*.069,.013+.123*r*Math.sin(angle));
    }
  } else if (head === 'bun') {
    sphere(hair, .063, .061, .071, 0, .288, .065);
    for (let i=0;i<15;i++) {
      const strand = new T.TorusGeometry(.057,.008,5,14);
      add(strand,new T.Color(hair).multiplyScalar(1.3+Math.sin(i)*.45),0,.288,.065,.06*i,.27*i,.51*i);
    }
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
  // A moldura do filtro e a janela de ventilação seguem o maxilar.
  sphere(plate, .1, .063, .083, 0, .046, -.092);
  sphere(graphite, .092, .06, .064, 0, .045, -.116);
  sphere(rubber, .077, .053, .052, 0, .04, -.133);
  sphere(rubber, .079, .061, .064, 0, .045, -.107);
  for (const s of [-1, 1]) {
    add(new T.CylinderGeometry(.051, .051, .019, 14), rubber, s * .119, .113, -.006, 0, 0, halfPi);
    add(new T.CylinderGeometry(.028, .028, .021, 12), accent, s * .121, .113, -.006, 0, 0, halfPi);
    add(new T.CylinderGeometry(.021, .021, .024, 12), graphite, s * .121, .113, -.006, 0, 0, halfPi);
    box(plate, .015, .117, .019, s * .078, .052, -.106, -.62, 0, s * -.5);
    box(accent, .007, .105, .017, s * .066, .045, -.122, -.58, 0, s * -.5);
    for (let i = 0; i < 5; i++) {
      const u = i / 4;
      box(plate, .005, .072 - u * .03, .008, s * (.008 + u * .052), .047, -.185 + .018 * u*u, .034, s * -.62*u, s * -.4*u);
      box(graphite, .007, .05, .008, s * (.012+u*.05), .049, -.184 + .019*u*u, .034, s * -.62*u, s * -.4*u);
      box(plate, .012, .004, .064, s * (.13-u*.006), .127-u*.039, -.038, .1, 0, 0);
    }
    box(rubber, .016, .027, .063, s*.13, .14,-.029, .1);
    box(accent, .018,.008,.055, s*.13,.142,-.03,.1);
    for (const y of [.092,.15]) add(new T.CylinderGeometry(.004,.004,.012,8),metal,s*.135,y,-.031,0,0,halfPi);
  }
  add(new T.CylinderGeometry(.09,.098,.136,24),graphite,0,-.021,.013,-.13);
  for (let i=0;i<4;i++) {
    add(new T.TorusGeometry(.094,.009,6,20),i===2 ? accent : rubber,0,-.02-.017*i,.013,halfPi+.04*i,-.07*i);
  }
  // Faixas inferiores de proteção e canais de ventilação.
  for (let j=0;j<4;j++) {
    const rail = new T.TorusGeometry(.082+j*.003,.0028,5,16,1.91);
    rail.rotateZ(-.955 + halfPi);
    rail.rotateX(-halfPi);
    add(rail,plate,0,.018+j*.014,-.106+j*.001);
  }
  add(glass(.136, .119, .166), rubber, 0, .065, -.01);
  add(glass(.1365, .107, .169), accent, 0, .071, -.01);
  const lens = new T.Mesh(glass(.137, .096, .173), mirroredLens(accent));
  lens.position.set(0, .077, -.01);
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
  map.userData.kit = true;
  const label = new T.Mesh(new T.PlaneGeometry(.225, .075), new T.MeshBasicMaterial({ map }));
  label.position.set(0, .057, .185);
  chest.box(graphite, .24, .088, .064, 0, .057, .152);
  chest.group.add(label);
}

export function equip(model, character, band, rest) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: .91, metalness: .14,
    normalMap: fabric.normal, normalScale: new T.Vector2(.32, .32), roughnessMap: fabric.rough
  });
  const { kit, accent } = character;
  const slot = name => equipment(model.getObjectByName('mixamorig' + name), rest, material);
  headgear(model, character, band, rest, material);
  const chest = slot('Spine2');
  // Colar acolchoado apoia a máscara, independente do giro da cabeça.
  chest.add(new T.TorusGeometry(.115,.029,8,28).scale(1,1.18,1),graphite,0,.142,-.023,halfPi-.1);
  const hips = slot('Hips');
  namePatch(chest, character.name, band);
  for (const s of [-1, 1]) {
    const forearm = slot(s > 0 ? 'RightForeArm' : 'LeftForeArm');
    const size = character.arms;
    // Perfil anatômico do cotovelo ao pulso, incluindo o volume do braquiorradial.
    const sleeve = [
      [.002,-.041],[.046,-.022],[.061,.013],[.063,.055],[.057,.085],
      [.05,.117],[.044,.157],[.037,.19],[.033,.229],[.002,.238]
    ].map(([r,d])=>new T.Vector2(r*size,d));
    const tone = character.shortSleeve ? character.skin : 0x242532;
    forearm.add(new T.LatheGeometry(sleeve,18).scale(.94,1,1),tone,0,0,0,0,0,-s*halfPi);
    const cuff = (distance,radius,len,tint) => forearm.add(
      new T.CylinderGeometry(radius*size,radius*size*1.04,len,18), tint, s*distance,0,0,0,0,-s*halfPi);
    cuff(.011,.064,.046,graphite);
    cuff(.021,.066,.007,accent);
    cuff(.117,.054,.018,graphite);
    cuff(.207,.049,.064,rubber);
    cuff(.193,.05,.017,plate);
    cuff(.185,.052,.004,accent);
    cuff(.219,.05,.011,graphite);
    for (let i=0;i<4;i++) {
      forearm.box(metal,.004,.015,.004,s*(.185+i*.011),.048*size,0);
    }
    if (!character.shortSleeve) {
      cuff(.079,.06,.013,accent);
      cuff(.094,.057,.008,0x696772);
      cuff(.135,.051,.032,graphite);
    }
    forearm.finish();
    const arm = slot(s > 0 ? 'RightArm' : 'LeftArm');
    arm.sphere(graphite,.083,.088,.093,.012*s,.004,0);
    arm.add(new T.CylinderGeometry(.09,.09,.014,20),rubber,.17*s,0,0,0,0,halfPi);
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
    hips.box(rubber,.102,.058,.046,.049*s,.019,-.133);
    hips.box(graphite,.043,.052,.01,.024*s,.019,-.16);
    hips.box(accent,.027,.009,.012,.017*s,.019,-.166);
    chest.box(rubber, .062, .216, .024, .112 * s, .064, -.151, -.18, 0, -.11 * s);
    // Bolsas de recarga no peito e fechos de retenção.
    for (let i = 0; i < 2; i++) {
      const x = s * (.042 + .075*i);
      chest.box(rubber, .071,.116,.058,x,-.05,-.149);
      chest.box(graphite,.065,.055,.017,x,-.022,-.186);
      chest.box(plate,.027,.108,.006,x,-.054,-.187);
      chest.add(new T.CylinderGeometry(.008,.008,.004,8),metal,x,-.033,-.197,halfPi);
      chest.box(i===0 ? accent : metal,.023,.004,.009,x,-.01,-.198);
    }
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
    chest.box(graphite, .23, .11, .056, 0, .05, -.158);
    for (let i = 0; i < 3; i++) chest.box(i ? rubber : band, .2, .014, .01, 0, .087 - i * .032, -.19);
  }
  chest.finish();
  hips.finish();
}

const fabric = {};
export async function preloadKit() {
  const loader = new T.TextureLoader();
  await Promise.all(['normal', 'rough'].map(async id => {
    const map = await loader.loadAsync(new URL('../assets/surfaces/fabric-' + id + '.webp', import.meta.url).href);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(1.2, 1.2);
    map.anisotropy = 4;
    fabric[id] = map;
  }));
}
