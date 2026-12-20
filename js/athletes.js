// Oito visuais sobre a base humanoide Vanguard do Splat Arena original.
// A simulação controla o grupo raiz. Malha, esqueleto e marcador ficam abaixo
// dele para que as animações nunca movam a posição usada para colisões.
import * as T from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { clone } from './vendor/utils/SkeletonUtils.js';
import { charOf, charTexture, fitSuit } from './uniforms.js';
import { buildMarker } from './marker.js';
import { equip, preloadKit } from './gear.js';
import { dress, preloadReferences } from './suit-reference.js';

const { Vector3, Quaternion, Matrix4 } = T;
const teams = { red: 0xff243e, blue: 0x00d4ff };
const actors = new WeakMap();
const shared = new Set();
let template;
let loading;

async function loadRig() {
  const url = new URL('../assets/soldier.glb', import.meta.url);
  const { scene, animations } = await new GLTFLoader().loadAsync(url.href);
  const head = scene.getObjectByName('mixamorigHeadTop_End');
  scene.scale.setScalar(1.8 / head.getWorldPosition(new Vector3()).y);
  scene.updateMatrixWorld(true);
  const rest = {};
  scene.traverse(o => {
    if (o.isBone) rest[o.name] = o.getWorldQuaternion(new Quaternion());
    if (o.isMesh) shared.add(o.geometry);
  });
  const clips = Object.fromEntries(animations.map(a => [a.name, a]));
  template = { scene, clips, rest };
}

export function preloadAthletes() {
  return loading ??= Promise.all([loadRig(), preloadKit(), preloadReferences()]).catch(error => {
    loading = null;
    throw error;
  });
}

export function createAthlete(id, team = null) {
  if (!template) throw new Error('Carregue os atletas antes de iniciar a partida.');
  const character = charOf(id);
  const band = teams[team] ?? character.accent;
  const root = new T.Group();
  const figure = new T.Group();
  const model = clone(template.scene);
  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.material = o.material.clone();
    if (o.material.name === 'VanguardBodyMat') {
      o.geometry = fitSuit(o.geometry, character);
      o.material.vertexColors = true;
      o.material.map = charTexture(character, o.material.map);
      o.material.color.set(0xffffff);
      o.material.roughness = .78;
      dress(o,character.id);
    } else {
      o.visible = false; // A viseira esportiva substitui o visor da malha original.
    }
  });
  model.updateMatrixWorld(true);
  equip(model, character, band, template.rest);
  const marker = buildMarker(character.accent, true, character.skin);
  figure.add(model, marker);
  root.add(figure);

  const mixer = new T.AnimationMixer(model);
  const action = name => mixer.clipAction(template.clips[name]).play();
  const bone = name => model.getObjectByName('mixamorig' + name);
  const arms = [1, -1].map(side => {
    const which = side === 1 ? 'Right' : 'Left';
    const upper = bone(which + 'Arm');
    const lower = bone(which + 'ForeArm');
    const wrist = bone(which + 'Hand');
    const fingers = [];
    for (const name of ['Index', 'Middle', 'Ring', 'Pinky']) {
      for (let i = 1; i <= 3; i++) {
        const joint = bone(which + 'Hand' + name + i);
        if (joint) fingers.push({ joint, bend: [0, .93, 1.07, .55][i] });
      }
    }
    const length = b => b.position.length() * b.parent.getWorldScale(new Vector3()).y;
    return {
      side, upper, lower, wrist, fingers, start: new Vector3(),
      a: length(lower), b: length(wrist),
      grip: new Quaternion().setFromAxisAngle(zAxis, -side * Math.PI / 2)
        .multiply(new Quaternion().setFromAxisAngle(yAxis, side * Math.PI / 2)),
    };
  });
  figure.scale.set(character.w, character.h, character.w);
  actors.set(root, {
    figure, marker, mixer, arms, preview: !team, head: bone('Head'),
    idle: action('Idle'), walk: action('Walk'), run: action('Run'),
  });
  updateAthlete(root, 0);
  return root;
}

const yAxis = new Vector3(0, 1, 0);
const zAxis = new Vector3(0, 0, 1);
const forward = new Vector3(0, 0, -1);
const inverse = new Matrix4();
const local = new Matrix4();
const relative = new Quaternion();
const orient = new Quaternion();
const aim = new Quaternion();
const xAxis = new Vector3(1, 0, 0);
const dest = new Vector3();
const direction = new Vector3();
const pole = new Vector3();
const elbow = new Vector3();
const axis = new Vector3();

// Rotação absoluta no espaço do atleta. O inverso do grupo exclui a escala
// do biotipo e permite girar a prévia livremente sem desalinhamento.
function pose(bone, rotation) {
  local.multiplyMatrices(inverse, bone.parent.matrixWorld);
  relative.setFromRotationMatrix(local.extractRotation(local)).invert();
  bone.quaternion.copy(relative).multiply(rotation).multiply(template.rest[bone.name]);
  bone.updateMatrixWorld(true);
}

// Cinemática inversa de dois segmentos. Cada cotovelo dobra para baixo e
// para fora, mantendo os punhos sobre o gatilho e o apoio do marcador.
function hold(arm, marker) {
  const { side, start, a, b } = arm;
  dest.set(side * .039, -.098, side > 0 ? .19 : -.112)
    .applyQuaternion(marker.quaternion).add(marker.position);
  direction.subVectors(dest, start);
  const reach = Math.min(a + b - .0001, Math.max(Math.abs(a - b) + .0001, direction.length()));
  direction.normalize();
  const proj = (a * a - b * b + reach * reach) / (2 * reach);
  pole.set(side * .62, -1, .2);
  pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  elbow.copy(direction).multiplyScalar(proj).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - proj * proj)));
  orient.setFromUnitVectors(axis.set(side, 0, 0), dest.copy(elbow).normalize());
  pose(arm.upper, orient);
  direction.multiplyScalar(reach).sub(elbow).normalize();
  orient.setFromUnitVectors(forward, direction).multiply(arm.grip);
  pose(arm.lower, orient);
  pose(arm.wrist, orient.copy(marker.quaternion).multiply(arm.grip));
  for (const { joint, bend } of arm.fingers) joint.rotation.z = -bend;
}

export function updateAthlete(root, dt, { speed = 0, fire = 0, pitch = 0, reload = 0 } = {}) {
  const state = actors.get(root);
  if (!state) return;
  const { figure, mixer, marker, arms, idle, walk, run, head, preview } = state;
  const sprint = T.MathUtils.smoothstep(speed, 2.7, 4.2);
  const moving = Math.min(1, speed / 1.5);
  walk.setEffectiveWeight(moving * (1 - sprint)).timeScale = Math.max(.35, speed / 1.6);
  run.setEffectiveWeight(sprint).timeScale = T.MathUtils.clamp(speed / 4.5, .5, 1.8);
  idle.setEffectiveWeight(1 - moving);
  mixer.update(dt);
  root.updateMatrixWorld(true);
  inverse.copy(figure.matrixWorld).invert();
  for (const arm of arms) arm.start.setFromMatrixPosition(arm.upper.matrixWorld).applyMatrix4(inverse);
  const lift = T.MathUtils.clamp(pitch, -.72, .72);
  aim.setFromAxisAngle(xAxis, lift * .48);
  pose(head, aim);
  const dip = Math.sin(Math.PI * reload);
  const ready = preview ? -.27 : -.03 - dip * .31;
  marker.rotation.set(ready + lift + fire * .048, preview ? .74 : dip * .46, dip * -.54, 'YXZ');
  marker.position.set(preview ? .042 : 0, preview ? -.106 : -.048 - dip * .059, (preview ? -.366 : -.314) + fire * .021);
  marker.position.applyAxisAngle(xAxis, lift);
  marker.position.addScaledVector(arms[0].start, .5).addScaledVector(arms[1].start, .5);
  // Se o ombro recuar durante uma passada, aproxima o marcador antes
  // de resolver a pose dos dois braços. O punho de apoio guia o alcance.
  const support = arms[1];
  dest.set(-.039, -.098, -.112).applyQuaternion(marker.quaternion).add(marker.position).sub(support.start);
  const limit = support.a + support.b - .009;
  const distance = dest.length();
  if (distance > limit) marker.position.addScaledVector(dest, limit / distance - 1);
  for (const arm of arms) hold(arm, marker);
}

export function createMarker(id) {
  const character = charOf(id);
  const marker = buildMarker(character.accent, false, character.skin, character.shortSleeve);
  marker.traverse(o => { o.castShadow = false; });
  marker.userData.phase = 0;
  updateMarker(marker, 0);
  return marker;
}

export function updateMarker(marker, dt, { speed = 0, fire = 0, reload = 0, ammo = 40, aspect = 1.6 } = {}) {
  marker.userData.setAmmo(ammo);
  const stride = Math.min(1, speed / 6);
  marker.userData.phase += dt * (2 + speed * 1.4);
  const phase = marker.userData.phase;
  const dip = Math.sin(Math.PI * reload);
  const x = Math.min(.22, aspect * .22);
  marker.position.set(
    x + Math.sin(phase) * stride * .012,
    -.241 + (.002 + stride * .008) * Math.sin(phase * 2) - .158 * dip,
    -.39 + fire * .022,
  );
  marker.rotation.set(.048 + .039 * fire - .22 * dip, .093 + dip * .37, -.12 - dip * .53, 'YXZ');
}

function disposeGroup(root) {
  root.removeFromParent();
  const resources = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    if (o.skeleton) resources.add(o.skeleton);
    if (!shared.has(o.geometry)) resources.add(o.geometry);
    for (const map of [o.material.map, o.material.roughnessMap, o.material.bumpMap, o.material.emissiveMap]) {
      if (map?.userData.marker || map?.userData.kit) resources.add(map);
    }
    resources.add(o.material);
  });
  for (const resource of resources) resource.dispose();
}

export function disposeAthlete(root) {
  const state = actors.get(root);
  if (!state) return;
  state.mixer.stopAllAction();
  state.mixer.uncacheRoot(state.mixer.getRoot());
  actors.delete(root);
  disposeGroup(root);
}

export const disposeMarker = disposeGroup;
