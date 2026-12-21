import {icon} from './icons.js';
import {audio,sound} from './audio.js';
import {controls} from './controls.js';
import {CHARACTERS} from './uniforms.js';
import {preloadAthletes} from './athletes.js';
import {preloadMaterials} from './arena-kit.js';
import {preloadLighting} from './light.js';
import {match,preview,makeRenderer} from './render.js';

const $ = id => document.getElementById(id);
const arenas = {
  neon:'Distrito Neon', porto:'Porto de Contêineres', floresta:'Floresta Tática', castelo:'Castelo',
  baseaerea:'Base Aérea', oeste:'Vila do Oeste', arena:'Arena Speedball',
  galpao:'Galpão Industrial', favela:'Comunidade Urbana', ferro:'Pátio Ferroviário',
  cidade:'Cidade Abandonada', apocalipse:'Zona Zero',
};
const levels = new Map([['0.65','Fácil'],['1','Normal'],['1.4','Difícil']]);
const mobile = matchMedia('(pointer:coarse)').matches;
const options = {
  character:'bravo', arena:'neon', difficulty:'1', view:'first',
  quality:mobile?'low':'high', sensitivity:100, music:true,
};
const storage = 'splat-arena-2-options';
try {
  const saved = JSON.parse(localStorage.getItem(storage));
  if (saved) {
    for (const [key,values] of Object.entries({
      character:Object.keys(CHARACTERS), arena:Object.keys(arenas), difficulty:[...levels.keys()],
      view:['first','third'], quality:['high','medium','low'], music:[true,false],
    })) if (values.includes(saved[key])) options[key] = saved[key];
    if (Number.isFinite(saved.sensitivity)) options.sensitivity = saved.sensitivity;
  }
} catch {} // O modo privado pode desativar o armazenamento.
// Um link direto permite conhecer a nova arena mesmo com outra arena salva.
const linkedArena = new URLSearchParams(location.search).get('arena');
if (Object.hasOwn(arenas,linkedArena)) {
  options.arena=linkedArena;
  const url=new URL(location.href);
  url.searchParams.delete('arena');
  history.replaceState(null,'',url);
}
function refresh() {
  $('who').textContent = CHARACTERS[options.character].name;
  $('where').textContent = arenas[options.arena];
  $('how').textContent = levels.get(options.difficulty);
  $('sound').innerHTML = icon(options.music ? 'sound':'mute');
  $('sound').setAttribute('aria-pressed',options.music);
  $('music').checked = options.music;
  for (const id of ['quality','sensitivity','view']) $(id).value = options[id];
  try { localStorage.setItem(storage,JSON.stringify(options)); } catch {}
}
refresh();
let renderer, session, fitting, selection, running=false, busy=false;
const panel = $('panel');
const input = controls(options,{pause, changeCamera, active:()=>running});
function changeCamera() {
  if (!running) return;
  options.view = options.view==='first' ? 'third' : 'first';
  refresh();
}
function show(id,label) {
  $('heading').textContent = label;
  for (const el of panel.querySelectorAll('section')) el.hidden = el.id!==id;
  panel.showModal();
  panel.scrollTop = 0;
}
function closePanel() {
  fitting?.dispose();
  fitting = null;
  if (session) {
    if (session.sim.roundTime>0) resume();
    else quit();
  } else panel.close();
}
panel.oncancel = e => {e.preventDefault(); closePanel();};
$('close').onclick = closePanel;
panel.onclick = e => {
  if (e.target!==panel) return;
  const r=panel.getBoundingClientRect();
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closePanel();
};
function report(message,error) {
  console.error(error);
  $('error').textContent = message;
  $('error').hidden = false;
}
async function prepare(fn,arena) {
  if (busy) return;
  busy = true;
  $('error').hidden = true;
  $('wait').hidden = false;
  try {
    renderer ??= makeRenderer($('game'));
    await Promise.all([
      preloadAthletes(), document.fonts.ready,
      preloadLighting(renderer,arena),
      arena && preloadMaterials(renderer,options.quality==='low',arena),
      new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    ]);
    fn();
  } catch (e) {
    if (fitting) { fitting.dispose(); fitting = null; }
    if (session) quit();
    panel.close();
    document.exitPointerLock?.();
    report(renderer?'Não foi possível carregar a arena ou o atleta. Recarregue a página.':'Ative o WebGL 2 e a aceleração gráfica para jogar.',e);
  } finally {
    busy = false;
    $('wait').hidden = true;
  }
}

function cards(id,entries,click) {
  for (const [key,name] of entries) {
    const el = document.createElement('button');
    el.dataset.key = key;
    if (id==='levels') {
      el.className = 'choice';
      el.innerHTML = '<span>'+name+'</span>';
    } else {
      el.className = 'tile';
      el.style.setProperty('--photo',`url(assets/${id==='players'?'players':'maps'}/${key}.webp)`);
      if (id==='players') el.style.setProperty('--accent',CHARACTERS[key].accent);
      el.textContent = name;
    }
    el.onclick = () => click(key);
    $(id).append(el);
  }
}
function highlight(id,value) {
  for (const el of $(id).children) el.setAttribute('aria-pressed',el.dataset.key===value);
}
function choose(key,value) {
  options[key] = value;
  refresh();
  closePanel();
}
function showAthlete(id) {
  selection = id;
  $('preview').style.setProperty('--accent',CHARACTERS[id].accent);
  $('preview').querySelector('strong').textContent = CHARACTERS[id].name;
  highlight('players',id);
  fitting.select(id);
}
cards('players',Object.entries(CHARACTERS).map(([id,c])=>[id,c.name]),showAthlete);
cards('arenas',Object.entries(arenas),key=>choose('arena',key));
cards('levels',levels,key=>choose('difficulty',key));
$('choose').onclick = () => choose('character',selection);
$('character').onclick = () => prepare(()=>{
  show('roster','Personagem');
  fitting = preview(renderer,$('preview'));
  $('zoom').onclick = () => fitting.zoom();
  showAthlete(options.character);
});
$('difficulty').onclick = () => {highlight('levels',options.difficulty); show('levels','Dificuldade');};
$('arena').onclick = () => {highlight('arenas',options.arena); show('arenas','Arena');};
$('help').onclick = () => show('guide','Como jogar');
$('settings').onclick = () => show('options','Configurações');
for (const id of ['view','quality','sensitivity','music']) {
  $(id).onchange = e => {
    options[id] = id==='music' ? e.target.checked : id==='sensitivity' ? +e.target.value : e.target.value;
    refresh();
    audio(options.music);
    sound('click');
  };
}
$('sound').onclick = () => {
  options.music = !options.music;
  audio(options.music);
  refresh();
};
document.addEventListener('click',e=>{
  if (e.target.closest('button')) {
    audio(options.music);
    sound('click');
  }
});
if (!document.fullscreenEnabled) $('fullscreen').hidden = true;
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (e) {report('Tela cheia indisponível neste navegador.',e);}
};
document.onfullscreenchange = () => {
  $('fullscreen').innerHTML = icon(document.fullscreenElement?'shrink':'expand');
};

let hurt=0, hit=0, streak=0, last=0;
$('health').innerHTML = '<i></i>'.repeat(5);
function hud(dt) {
  const {player,enemyScore,roundTime} = session.sim;
  const seconds = Math.ceil(roundTime);
  const info = {
    blue:player.score, red:enemyScore, ammo:player.ammo,
    time:[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':'),
    notice:!player.alive ? 'Retorno em '+Math.ceil(player.respawn)+' s' :
      player.reloadLeft>0 ? 'Recarregando…' : !player.ammo ? (mobile?'Toque em ↻ para recarregar':'Pressione R para recarregar') : '',
  };
  for (const [key,value] of Object.entries(info)) if ($(key).textContent!==String(value)) $(key).textContent=value;
  Array.from($('health').children).forEach((el,i)=>el.classList.toggle('lost',i>=player.hp));
  $('reloadBar').style.width = player.reload*100+'%';
  $('damage').style.opacity = hurt/.48;
  $('cross').classList.toggle('hit',hit>0);
  if (streak<=0) $('streak').textContent='';
  hit-=dt; streak-=dt; hurt=Math.max(0,hurt-dt);
}
function handle(event) {
  const {type,team} = event;
  if (type==='impact') {
    session.impact(event);
    if (event.target==='player') { hurt=.48; sound('hurt'); }
    else if (event.target) { hit=.16; sound('hit'); }
  } else if (type==='kill') {
    $('streak').textContent = team==='blue'?'Adversário eliminado  +1':'Você foi eliminado';
    streak = 1.5;
  } else if (type==='respawn') input.center();
  else if (type==='end') pause();
  sound(type,team);
}

function start() {
  if (busy || session) return;
  input.lock();
  prepare(()=>{
    session = match(renderer,options);
    $('athlete').textContent = CHARACTERS[options.character].name;
    $('game').hidden = $('hud').hidden = false;
    $('menu').hidden = true;
    hurt = hit = streak = 0;
    input.center();
    input.release();
    hud(0);
    session.draw(0);
    last = performance.now();
    running = true;
  },options.arena);
}
function pause() {
  if (!running) return;
  running = false;
  input.release();
  document.exitPointerLock?.();
  const {player,enemyScore,roundTime} = session.sim;
  const end = player.score>enemyScore?'Vitória':player.score===enemyScore?'Empate':'Derrota';
  $('result').textContent = 'Azul  '+player.score+'  ×  '+enemyScore+'  Vermelho';
  $('continue').querySelector('span').lastChild.textContent=roundTime?'Continuar':'Jogar novamente';
  show('interval',roundTime?'Pausa':end);
}
function resume() {
  panel.close();
  last = performance.now();
  running = true;
  input.lock();
}
function quit() {
  running = false;
  panel.close();
  session.dispose();
  session = null;
  $('hud').hidden = $('game').hidden = true;
  $('menu').hidden = false;
}
$('start').onclick = start;
$('continue').onclick = () => {
  if (session.sim.roundTime>0) resume();
  else { quit(); start(); }
};
$('quit').onclick = quit;
window.addEventListener('resize',()=>{fitting?.resize();session?.resize();});
function frame(now) {
  const dt = Math.max(0,Math.min((now-last)/1000,.2));
  last = now;
  if (fitting) fitting.draw(dt);
  if (running) {
    for (const event of session.sim.update(dt,input.sample())) handle(event);
    hud(dt);
    session.draw(dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
