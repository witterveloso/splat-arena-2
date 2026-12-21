import * as T from './vendor/three.module.min.js';
import {createAthlete, updateAthlete, disposeAthlete, createMarker, updateMarker, disposeMarker} from './athletes.js';
import {CHARACTERS} from './uniforms.js';
import {buildArena} from './arenas.js';
import {footShadows} from './contact.js';
import {wetRoad} from './wet-road.js';
import {glare} from './glare.js';
import {streetLights,gearLights,nightUniform} from './storm.js';
import {reflect} from './light.js';
import {createPaint} from './paint.js';
import {createSimulation} from './simulation.js';

export function makeRenderer(canvas) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  return renderer;
}

function studio(scene) {
  const key = new T.DirectionalLight(0xffe5c7,3.65);
  key.position.set(3,4,-4);
  const rim = new T.DirectionalLight(0x88cfff,5.5);
  rim.position.set(-2,2,3);
  scene.add(key,rim,new T.HemisphereLight(0xe5f3ff,0x9a8b8b,.62));
}

// Reutiliza o mesmo contexto WebGL para o vestiário e a partida.
export function preview(renderer,container) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30,1,.02,15);
  studio(scene);
  reflect(renderer,scene,1.13);
  const edge = new T.DirectionalLight(0xffb36a,4.2);
  edge.position.set(2,1,4);
  scene.add(edge);
  const zoomButton = container.querySelector('button');
  container.append(renderer.domElement);
  renderer.domElement.hidden = false;
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  let model, drag, angle = .38, idle = 0, close = true, fraction = 1;
  container.onpointerdown = e => {
    if (e.target.closest('button')) return;
    container.setPointerCapture(e.pointerId);
    drag = e.clientX;
  };
  container.onpointermove = e => {
    if (!container.hasPointerCapture(e.pointerId)) return;
    angle -= (e.clientX-drag)*.016;
    drag = e.clientX;
    idle = 3;
  };
  container.onlostpointercapture = () => drag = undefined;
  function select(id) {
    if (model) disposeAthlete(model);
    model = createAthlete(id,null);
    scene.add(model);
    angle = .38;
    idle = 1;
  }
  function resize() {
    const {clientWidth:w,clientHeight:h} = container;
    renderer.setSize(w,h,false);
    camera.aspect = w/h;

    camera.updateProjectionMatrix();
  }
  function draw(dt) {
    if (!model) return;
    fraction = T.MathUtils.damp(fraction,Number(close),12,dt);
    camera.position.set(0,1.1+.27*fraction,-Math.max(4.55-2.35*fraction,2.6/camera.aspect-1.2*fraction));
    camera.lookAt(0,.94+.45*fraction,0);
    if (drag === undefined && (idle -= dt) < 0) angle += .32*dt;
    model.rotation.y = angle;
    updateAthlete(model,dt,{speed:0,fire:0,pitch:0});
    renderer.render(scene,camera);
  }
  function dispose() {
    if (model) disposeAthlete(model);
    renderer.domElement.hidden = true;
    document.body.prepend(renderer.domElement);
    container.onpointerdown = container.onpointermove = container.onlostpointercapture = null;
  }
  function zoom() {
    close = !close;
    zoomButton.textContent = close ? 'Corpo inteiro' : 'Ver detalhes';
    idle = 3;
  }
  zoomButton.textContent = 'Corpo inteiro';
  resize();
  return {select,resize,zoom,draw,dispose};
}

// Encurta a distância até o ombro antes de alcançar uma parede.
// A mira usa o mesmo raio de saída do disparo nas duas câmeras.
function followCamera(solids) {
  const boxes = solids.map(({x,z,w,d,h,y0=0}) => new T.Box3(
    new T.Vector3(x-w/2,y0,z-d/2),new T.Vector3(x+w/2,y0+h,z+d/2)));
  const expanded = boxes.map(box=>box.clone().expandByScalar(.16));
  expanded.push(new T.Box3(new T.Vector3(-51,-2,-51),new T.Vector3(51,.18,51)));
  const ray = new T.Ray(), point = new T.Vector3(), target = new T.Vector3();
  const body = new T.Sphere();
  return (cam,player,bots) => {
    ray.origin.copy(player.pos);
    cam.getWorldDirection(ray.direction);
    let distance = 80;
    for (const box of boxes) {
      if (ray.intersectBox(box,point)) distance = Math.min(distance,point.distanceTo(ray.origin));
    }
    for (const bot of bots) {
      if (!bot.alive) continue;
      body.radius = .48;
      for (const y of [.4,1,1.5]) {
        body.center.copy(bot.pos).y = y;
        if (ray.intersectSphere(body,point)) distance = Math.min(distance,point.distanceTo(ray.origin));
      }
    }
    ray.at(distance,target);
    ray.direction.set(.62,.38,2.22).applyQuaternion(cam.quaternion);
    let offset = ray.direction.length();
    ray.direction.normalize();
    for (const box of expanded) {
      if (ray.intersectBox(box,point)) offset = Math.min(offset,point.distanceTo(ray.origin));
    }
    if (offset < 1 || distance < .7) return false;
    ray.at(offset,cam.position);
    cam.lookAt(target);
    return true;
  };
}

export function match(renderer,options) {
  const low = options.quality==='low';
  renderer.shadowMap.enabled = !low;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75,1,.055,260);
  const night = options.arena==='neon';
  reflect(renderer,scene,night ? .15 : options.arena==='galpao' ? .72 : .81);
  const field = buildArena(options.arena,scene,low);
  const follow = followCamera(field.solids);
  const sim = createSimulation(field.solids,Number(options.difficulty));
  const {player,bots} = sim;
  const color = parseInt(CHARACTERS[options.character].accent.slice(1),16);
  const feet = footShadows(scene,[player,...bots]);
  const paint = createPaint(scene,color,low);
  const athlete = createAthlete(options.character,'blue');
  const names = Object.keys(CHARACTERS).filter(id=>id!==options.character);
  const enemies = bots.map((_,i)=>createAthlete(names[i],'red'));
  scene.add(athlete,...enemies);
  // Uma passada separada evita que a ponta do marcador atravesse obstáculos.
  const hands = new T.Scene(), eye = new T.PerspectiveCamera(75,1,.008,5);
  const marker = createMarker(options.character);
  hands.add(marker);
  if(night) gearLights(hands);
  else studio(hands);
  reflect(renderer,hands,night ? .32 : 1);
  if (night) for (const body of [athlete,...enemies]) {
    body.userData.actor=true;
    nightUniform(body);
  }
  const lamps=night ? streetLights(scene,low) : null;
  const hdr=night && renderer.extensions.has('EXT_color_buffer_float');
  const bloom=hdr && !low ? glare(renderer) : null;
  const road=night ? wetRoad(renderer,scene,field,low,hdr) : null;
  function resize() {
    const scale = {low:night ? 1 : .85,medium:1,high:1.6}[options.quality];
    const budget = low ? 800000 : 2750000;
    renderer.setPixelRatio(Math.min(devicePixelRatio,scale,Math.sqrt(budget/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    bloom?.resize(renderer.domElement.width,renderer.domElement.height);
    road?.resize(renderer.domElement.width,renderer.domElement.height);
    camera.aspect = eye.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    eye.updateProjectionMatrix();
  }
  function draw(dt) {
    camera.position.copy(player.pos);
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
    athlete.visible = player.alive && options.view==='third' && follow(camera,player,bots);
    if (athlete.visible) {
      athlete.position.copy(player.pos).y=0;
      athlete.rotation.y = player.yaw;
      updateAthlete(athlete,dt,player);
    }
    enemies.forEach((model,i)=>{
      const bot = bots[i];
      model.visible = bot.alive;
      if (!bot.alive) return;
      model.position.copy(bot.pos);
      model.rotation.y = bot.yaw;
      updateAthlete(model,dt,bot);
    });
    feet.update(athlete.visible);
    field.update(dt);
    paint.update(dt,sim.shots);
    lamps?.(camera.position);
    road?.draw(camera,dt);
    bloom?.begin();
    renderer.render(scene,camera);
    if (player.alive && !athlete.visible) {
      updateMarker(marker,dt,{...player,aspect:eye.aspect});
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(hands,eye);
      renderer.autoClear = true;
    }
    bloom?.end();
  }
  function dispose() {
    bloom?.dispose();
    road?.dispose();
    field.dispose();
    paint.dispose();
    feet.dispose();
    disposeAthlete(athlete);
    enemies.forEach(disposeAthlete);
    disposeMarker(marker);
    renderer.renderLists.dispose();
  }
  resize();
  return {sim,draw,resize,dispose,impact:paint.impact};
}
