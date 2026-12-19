// A simulação usa metros e segundos, sem dependência da interface ou do renderizador.
import { Box3, Ray, Sphere, Vector3 } from './vendor/three.module.min.js';

const EDGE = 50, RADIUS = .43, HEIGHT = 1.8, EYE = 1.65;
const MAGAZINE = 40, RELOAD = 1.5, FIRE_INTERVAL = .12;
const BLUE = 'blue', RED = 'red';
const Y = new Vector3(0, 1, 0);

function obstacle({x, z, w, d, h, y0 = 0}) {
  return new Box3(new Vector3(x - w/2, y0, z - d/2), new Vector3(x + w/2, y0 + h, z + d/2));
}

function faceNormal(box, point) {
  let distance = Infinity;
  const normal = new Vector3();
  for (const axis of ['x', 'y', 'z']) {
    for (const sign of [-1, 1]) {
      const side = sign < 0 ? box.min : box.max;
      const delta = Math.abs(point[axis] - side[axis]);
      if (delta < distance) {
        distance = delta;
        normal.set(0, 0, 0)[axis] = sign;
      }
    }
  }
  return normal;
}

function createField(solids) {
  const obstacles = solids.map(obstacle);
  // O volume para andar inclui a largura do atleta. Os tiros usam a geometria original.
  const blockers = obstacles.filter(box => box.min.y < HEIGHT && box.max.y > 0).map(box =>
    new Box3(new Vector3(box.min.x - RADIUS, -1, box.min.z - RADIUS),
             new Vector3(box.max.x + RADIUS,  2, box.max.z + RADIUS)));
  const ground = new Box3(new Vector3(-EDGE, -1, -EDGE), new Vector3(EDGE, 0, EDGE));
  obstacles.push(ground);

  function canStand(x, z) {
    if (Math.max(Math.abs(x), Math.abs(z)) >= EDGE - RADIUS) return false;
    for (const {min, max} of blockers) {
      if (x >= min.x && x <= max.x && z >= min.z && z <= max.z) return false;
    }
    return true;
  }

  const ray = new Ray(), hit = new Vector3();
  function clear(from, to, boxes) {
    const lengthSq = from.distanceToSquared(to);
    if (lengthSq < 1e-8) return true;
    ray.origin.copy(from);
    ray.direction.subVectors(to, from).normalize();
    for (const box of boxes) {
      if (ray.intersectBox(box, hit) && from.distanceToSquared(hit) < lengthSq) return false;
    }
    return true;
  }
  const canWalk = (a, b) => clear(a, b, blockers);
  const canSee = (a, b) => clear(a, b, obstacles);

  // Uma única busca em largura a partir do jogador alimenta as rotas dos seis bots.
  // As células da borda são sempre vazias, para não ligar as extremidades das linhas.
  const size = EDGE * 2 + 1;
  const cells = new Array(size * size);
  const route = new Int32Array(cells.length).fill(-1);
  const queue = new Int32Array(cells.length);
  const index = (x, z) => (z + EDGE) * size + x + EDGE;
  for (let i = 0; i < cells.length; i++) {
    const x = i % size - EDGE, z = Math.floor(i / size) - EDGE;
    if (canStand(x, z)) cells[i] = new Vector3(x, 0, z);
  }

  function nearest(pos) {
    const center = index(Math.round(pos.x), Math.round(pos.z));
    if (cells[center] && canWalk(pos, cells[center])) return center;
    let best = -1, bestDistance = Infinity;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const i = center + dx + dz * size;
        if (!cells[i]) continue;
        const d = cells[i].distanceToSquared(pos);
        if (d < bestDistance && canWalk(pos, cells[i])) {
          bestDistance = d;
          best = i;
        }
      }
    }
    return best;
  }

  let goal = -1, count = 0;
  const directions = [size, -size, 1, -1];
  function navigate(playerPos) {
    const next = nearest(playerPos);
    if (next === goal || next < 0) return;
    goal = next;
    route.fill(-1);
    route[goal] = goal;
    queue[0] = goal;
    count = 1;
    for (let j = 0; j < count; j++) {
      const current = queue[j];
      for (const offset of directions) {
        const i = current + offset;
        if (cells[i] && route[i] === -1) {
          route[i] = current;
          queue[count++] = i;
        }
      }
    }
  }

  function waypoint(pos, target) {
    if (canWalk(pos, target)) return target;
    let i = nearest(pos);
    if (i < 0 || route[i] < 0) return pos;
    // Encurta a rota em linhas retas, sem atravessar quinas.
    for (let n = 0; n < 5 && i !== goal; n++) {
      const next = route[i];
      if (!canWalk(pos, cells[next])) break;
      i = next;
    }
    return cells[i];
  }

  const base = new Vector3(0, 0, 34);
  function playerSpawn(bots) {
    // Se a base estiver ocupada, retorna ao ponto livre mais próximo.
    let best = null, distance = Infinity;
    for (const p of cells) {
      if (!p) continue;
      const d = p.distanceToSquared(base);
      if (d >= distance || bots.some(bot => bot.alive && p.distanceToSquared(bot.pos) < 4)) continue;
      if (d === 0) return p;
      best = p;
      distance = d;
    }
    if (!best) throw new Error('Campo sem posição livre para o jogador.');
    return best;
  }

  function botSpawn(player, bots, random) {
    let best, highest = -Infinity;
    // Só usa posições alcançáveis a partir do jogador.
    for (let j = 0; j < 64; j++) {
      const p = cells[queue[Math.floor(random() * count)]];
      const distance = p.distanceTo(player.pos);
      let score = Math.min(distance, 20) - Math.max(0, p.z + 5) - Math.max(0, Math.abs(p.x) - 37);
      for (const bot of bots) {
        if (bot.alive) score -= Math.max(0, 6 - p.distanceTo(bot.pos)) * 3;
      }
      if (score > highest) {
        best = p;
        highest = score;
      }
      if (score >= 20) break;
    }
    return best;
  }
  return {obstacles, canStand, canSee, navigate, waypoint, playerSpawn, botSpawn};
}

function move(field, actor, dx, dz, dt) {
  const p = actor.pos, x = p.x, z = p.z;
  if (field.canStand(x + dx, z)) p.x += dx;
  if (field.canStand(p.x, z + dz)) p.z += dz;
  actor.speed = Math.hypot(p.x - x, p.z - z) / dt;
}

// Esferas sobrepostas acompanham pernas, colete e máscara. O jogador guarda
// a altura dos olhos em pos.y, enquanto os bots guardam a posição dos pés.
const body = [[.35, .34], [.85, .39], [1.23, .4], [1.63, .29]];
function createTrace(obstacles) {
  const ray = new Ray(), sphere = new Sphere(), p = new Vector3();
  return (shot, distance, targets) => {
    ray.origin.copy(shot.pos);
    ray.direction.copy(shot.velocity).normalize();
    const point = new Vector3();
    let closest = distance * distance, box = null, target = null;
    for (const wall of obstacles) {
      if (!ray.intersectBox(wall, p)) continue;
      const d = shot.pos.distanceToSquared(p);
      if (d <= closest) {
        closest = d;
        point.copy(p);
        box = wall;
      }
    }
    for (const actor of targets) {
      if (!actor.alive) continue;
      for (const [y, radius] of body) {
        sphere.center.set(actor.pos.x, y, actor.pos.z);
        sphere.radius = radius;
        if (!ray.intersectSphere(sphere, p)) continue;
        const d = shot.pos.distanceToSquared(p);
        if (d < closest) {
          closest = d;
          point.copy(p);
          target = actor;
        }
      }
    }
    if (!box && !target) return null;
    return {
      type: 'impact', team: shot.team, pos: point,
      normal: target ? ray.direction.clone().negate() : faceNormal(box, point),
      surface: target ? null : box,
      target: shot.team === RED && target ? 'player' : target
    };
  };
}

export function createSimulation(solids, difficulty = 1, random = Math.random) {
  const field = createField(solids), trace = createTrace(field.obstacles);
  const player = {
    pos: new Vector3(), yaw: 0, pitch: 0, score: 0, alive: false
  };
  const bots = [], shots = [], blueTeam = [player];
  const state = {player, bots, shots, enemyScore: 0, roundTime: 180, update};
  const origin = new Vector3(), aim = new Vector3(), direction = new Vector3();

  function spawnPlayer() {
    player.pos.copy(field.playerSpawn(bots)).setY(EYE);
    // Evita uma salva simultânea dos seis bots no primeiro quadro do retorno.
    for (const bot of bots) bot.cooldown = Math.max(bot.cooldown, (.5 + random() * .6) / difficulty);
    Object.assign(player, {
      hp: 5, alive: true, ammo: MAGAZINE, reload: 0, reloadLeft: 0,
      speed: 0, respawn: 0, fire: 0, cooldown: 0
    });
    field.navigate(player.pos);
  }

  function spawnBot(bot) {
    bot.pos.copy(field.botSpawn(player, bots, random));
    Object.assign(bot, {
      hp: 3, alive: true, speed: 0, respawn: 0, fire: 0, cooldown: random() * 2,
      yaw: Math.atan2(bot.pos.x - player.pos.x, bot.pos.z - player.pos.z),
      pitch: 0, strafeTime: 0
    });
  }

  spawnPlayer();
  for (let i = 0; i < 6; i++) {
    const bot = {pos: new Vector3()};
    spawnBot(bot);
    bots.push(bot);
  }

  function shoot(actor, from, dir, team, events) {
    const velocity = dir.clone().multiplyScalar(team === BLUE ? 48 : 32);
    shots.push({pos: from.clone(), velocity, team, ttl: 2, initial: team === BLUE ? .65 : 0});
    actor.fire = 1;
    events.push({type: 'shot', team});
  }

  function controlPlayer(dt, input, events) {
    const {yaw = 0, pitch = 0, forward = 0, strafe = 0} = input;
    player.yaw = yaw;
    player.pitch = pitch;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const step = (input.sprint ? 10 : 6.4) * dt / Math.max(1, Math.hypot(forward, strafe));
    move(field, player, (cos * strafe - sin * forward) * step,
      (-cos * forward - sin * strafe) * step, dt);
    field.navigate(player.pos);

    if (input.reload && player.ammo < MAGAZINE && player.reloadLeft <= 0) {
      player.reloadLeft = RELOAD;
      events.push({type: 'reload'});
    }
    if (player.reloadLeft > 0) {
      player.reloadLeft -= dt;
      player.reload = 1 - player.reloadLeft / RELOAD;
      if (player.reloadLeft > 1e-9) return;
      player.ammo = MAGAZINE;
      player.reload = player.reloadLeft = 0;
      events.push({type: 'loaded'});
    }
    if (input.fire && player.ammo > 0 && player.cooldown <= 0) {
      direction.set(-sin * Math.cos(pitch), Math.sin(pitch), -cos * Math.cos(pitch));
      shoot(player, player.pos, direction, BLUE, events);
      player.cooldown = FIRE_INTERVAL;
      if (--player.ammo === 0) events.push({type: 'empty'});
    }
  }

  function controlBot(bot, dt, events) {
    const p = bot.pos, dx = player.pos.x - p.x, dz = player.pos.z - p.z;
    const distance = Math.max(.001, Math.hypot(dx, dz));
    origin.copy(p).addScaledVector(Y, 1.4);
    aim.copy(player.pos).setY(1.32);
    const visible = distance < 29 && field.canSee(origin, aim);
    bot.yaw = Math.atan2(-dx, -dz);
    bot.pitch = Math.atan2(aim.y - origin.y, distance);
    if (visible && bot.cooldown <= 0) {
      bot.cooldown = (1.1 + random() * 1.5) / difficulty;
      const spread = distance * .12;
      direction.set(dx + (random() - .5) * spread, aim.y - origin.y + (random() - .5) * .45,
                    dz + (random() - .5) * spread).normalize();
      shoot(bot, origin, direction, RED, events);
    }

    bot.strafeTime -= dt;
    if (bot.strafeTime <= 0) {
      bot.strafeTime = 1 + random() * 2;
      bot.strafe = random() * 2 - 1;
    }
    const goal = field.waypoint(p, player.pos);
    const vx = goal.x - p.x, vz = goal.z - p.z;
    const len = Math.max(.01, Math.hypot(vx, vz));
    const advance = !visible || distance > 12 ? 1 : distance < 7 ? -.6 : 0;
    const sidestep = visible ? bot.strafe * .65 : 0;
    let sx = vx / len * advance - dz / distance * sidestep;
    let sz = vz / len * advance + dx / distance * sidestep;
    for (const other of bots) {
      if (!other.alive || bot === other) continue;
      const d = p.distanceTo(other.pos);
      if (d < 1.3) {
        sx += (p.x - other.pos.x) * (1.3 - d);
        sz += (p.z - other.pos.z) * (1.3 - d);
      }
    }
    const step = dt * 2.4 / Math.max(1, Math.hypot(sx, sz));
    move(field, bot, sx * step, sz * step, dt);
  }

  function hit(impact, events) {
    const actor = impact.target === 'player' ? player : impact.target;
    if (--actor.hp > 0) return;
    actor.alive = false;
    actor.speed = actor.fire = 0;
    if (actor === player) {
      actor.reload = actor.reloadLeft = 0;
      actor.respawn = 3;
      state.enemyScore++;
    } else {
      actor.respawn = 3.5;
      player.score++;
    }
    events.push({type: 'kill', team: impact.team});
  }

  function projectiles(dt, events) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const shot = shots[i];
      const distance = Math.min(dt, shot.ttl) * shot.velocity.length() + shot.initial;
      shot.initial = 0;
      const impact = trace(shot, distance, shot.team === BLUE ? bots : blueTeam);
      if (impact) {
        events.push(impact);
        if (impact.target) hit(impact, events);
        shots.splice(i, 1);
      } else {
        shot.pos.addScaledVector(shot.velocity, distance / shot.velocity.length());
        shot.ttl -= dt;
        if (shot.ttl <= 0 || Math.max(Math.abs(shot.pos.x), Math.abs(shot.pos.z)) > EDGE) shots.splice(i, 1);
      }
    }
  }

  function tick(dt, input, events) {
    for (const actor of [player, ...bots]) {
      if (!actor.alive) {
        actor.respawn -= dt;
        if (actor.respawn <= 1e-9) {
          if (actor === player) {
            spawnPlayer();
            events.push({type: 'respawn', team: BLUE});
          } else spawnBot(actor);
        }
        continue;
      }
      actor.fire = Math.max(0, actor.fire - dt / FIRE_INTERVAL);
      actor.cooldown = Math.max(0, actor.cooldown - dt);
      if (actor === player) controlPlayer(dt, input, events);
      else if (player.alive) controlBot(actor, dt, events);
      else actor.speed = 0;
    }
    projectiles(dt, events);
  }

  function update(dt, input = {}) {
    const events = [];
    // Passos limitados evitam que uma queda de FPS permita atravessar uma parede.
    while (dt > 1e-9 && state.roundTime > 0) {
      const step = Math.min(dt, .04, state.roundTime);
      tick(step, input, events);
      dt -= step;
      state.roundTime -= step;
      if (state.roundTime <= 1e-9) {
        state.roundTime = 0;
        events.push({type: 'end'});
      }
    }
    return events;
  }
  return state;
}
