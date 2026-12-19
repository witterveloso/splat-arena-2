import assert from 'node:assert/strict';
import test from 'node:test';
import { createSimulation } from '../js/simulation.js';

function round(solids = []) {
  let seed = 10;
  const sim = createSimulation(solids, 1, () => {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    return seed / 2 ** 32;
  });
  assert.equal(sim.bots.length, 6);
  return sim;
}
function stationaryTarget(sim, z = 25) {
  const [bot] = sim.bots.splice(0);
  sim.bots.push(bot);
  bot.pos.set(0, 0, z);
  bot.strafe = 0;
  bot.strafeTime = bot.cooldown = 100;
  return bot;
}
const wall = {x: 0, z: 30, w: 12, d: .05, h: 3};

test('WASD e diagonais respeitam o sentido da câmera e o limite de velocidade', () => {
  const s = round();
  s.update(1, {forward: 1});
  assert.ok(Math.abs(s.player.pos.z - 27.6) < 1e-6);
  s.update(1, {forward: 1, yaw: Math.PI / 2});
  assert.ok(Math.abs(s.player.pos.x + 6.4) < 1e-6);
  const p = s.player.pos.clone();
  s.update(.5, {forward: 1, strafe: -1, sprint: true});
  assert.ok(Math.abs(s.player.pos.distanceTo(p) - 5) < 1e-6);
});

test('uma parede fina bloqueia o atleta e recebe o disparo na face correta', () => {
  const s = round([wall]);
  const bot = stationaryTarget(s);
  const impact = s.update(.2, {fire: true}).find(e => e.type === 'impact');
  assert.equal(impact.target, null);
  assert.ok(Math.abs(impact.pos.z - 30.025) < 1e-6);
  assert.equal(impact.surface.max.z, 30.025);
  assert.deepEqual(impact.normal.toArray(), [0, 0, 1]);
  assert.equal(bot.hp, 3);
  s.update(1, {forward: 1, sprint: true});
  assert.ok(s.player.pos.z > 30 && s.player.pos.z < 31);
});

test('tiros passam sobre muretas e sob plataformas elevadas, com dano e pontuação', () => {
  const s = round([{...wall, h: 1.1}, {...wall, y0: 3, h: .25}]);
  const bot = stationaryTarget(s);
  const events = s.update(.36, {fire: true}).concat(s.update(.2));
  assert.equal(events.filter(e => e.target === bot).length, 3);
  assert.ok(events.every(e => !e.target || !e.surface));
  assert.equal(events.filter(e => e.type === 'kill').length, 1);
  assert.equal(s.player.score, 1);
  assert.equal(bot.alive, false);
  assert.ok(bot.respawn > 3);
  s.update(3.5);
  assert.equal(bot.hp, 3);
  assert.equal(bot.alive, true);
});

test('a tinta atinge o chão e a recarga interrompe o disparo por 1,5 s', () => {
  const s = round();
  const events = s.update(.1, {pitch: -1.2, fire: true});
  const impact = events.find(e => e.type === 'impact');
  assert.equal(impact.pos.y, 0);
  assert.deepEqual(impact.normal.toArray(), [0, 1, 0]);
  s.update(1.49, {reload: true, fire: true});
  assert.equal(s.player.ammo, 39);
  assert.ok(s.player.reload > .9 && s.player.reload < 1);
  assert.equal(s.update(.01)[0].type, 'loaded');
  assert.equal(s.player.ammo, 40);
  assert.equal(s.player.reload, 0);
});

test('bots contornam obstáculos e não disparam através da cobertura', () => {
  const s = round([wall]);
  const bot = stationaryTarget(s);
  bot.cooldown = 0;
  const first = s.update(1);
  assert.ok(!first.some(e => e.type === 'shot'));
  assert.ok(Math.abs(bot.pos.x) > .5);
  const events = s.update(8);
  assert.ok(events.some(e => e.type === 'shot'));
});

test('eliminação, retorno e fim de partida usam o relógio da simulação', () => {
  const s = round();
  const bot = stationaryTarget(s, 32);
  bot.cooldown = 0;
  s.player.hp = 1;
  const events = s.update(.5);
  assert.ok(events.some(e => e.type === 'impact' && e.target === 'player'));
  assert.equal(s.enemyScore, 1);
  assert.ok(!s.player.alive);
  assert.equal(s.update(0).length, 0);
  bot.cooldown = 100;
  assert.ok(s.update(3).some(e => e.type === 'respawn'));
  assert.equal(s.player.hp, 5);
  const final = s.update(176.5);
  assert.equal(s.roundTime, 0);
  assert.equal(final.at(-1).type, 'end');
  assert.deepEqual(s.update(1), []);
});

test('uma base bloqueada recebe uma posição de partida alternativa segura', () => {
  const s = round([{...wall, z: 34, d: 4}]);
  assert.ok(Math.abs(s.player.pos.z - 34) > 2);
  assert.equal(s.player.pos.y, 1.65);
  for (const bot of s.bots) assert.ok(bot.pos.distanceTo(s.player.pos) > 12);
});

test('o marcador consome 40 bolinhas e sinaliza o fim da carga uma vez', () => {
  const s = round();
  s.bots.length = 0;
  const events = s.update(10, {fire: true});
  assert.equal(s.player.ammo, 0);
  assert.equal(events.filter(e => e.type === 'shot').length, 40);
  assert.equal(events.filter(e => e.type === 'empty').length, 1);
  assert.equal(s.shots.length, 0);
});
