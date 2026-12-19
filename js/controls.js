export function controls(options, {pause, changeCamera, active}) {
  const game = document.getElementById('game');
  const stick = document.getElementById('stick');
  const nub = stick.firstElementChild;
  const held = new Set();
  let yaw = 0, pitch = 0, x = 0, y = 0;
  let shooting = false, reload = false, tap = false, drag = false;
  const locked = () => document.pointerLockElement === game;
  function lock() {
    if (!matchMedia('(pointer:fine)').matches || locked()) return;
    // Em prévias incorporadas o navegador pode não permitir a captura do mouse.
    try { game.requestPointerLock?.()?.catch(() => {}); } catch {}
  }
  function aim(dx, dy, scale) {
    yaw -= dx * scale * options.sensitivity / 100;
    pitch = Math.max(-1.4,Math.min(1.4,pitch - dy * scale * options.sensitivity / 100));
  }
  function resetStick() {
    x = y = 0;
    nub.style.transform = '';
  }
  function release() {
    held.clear();
    shooting = reload = tap = drag = false;
    resetStick();
  }
  function center() { yaw = pitch = 0; }
  document.addEventListener('pointerlockchange', () => {
    if (!locked() && active()) pause();
  });
  window.addEventListener('blur', () => { if (active()) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active()) pause(); });
  window.addEventListener('keydown', e => {
    if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    if (e.code === 'KeyR') reload = true;
    if (e.code === 'KeyV') changeCamera();
    if (e.code === 'Escape') { e.preventDefault(); pause(); }
  });
  window.addEventListener('keyup', e => held.delete(e.code));
  game.addEventListener('mousedown', e => {
    if (!active() || e.button !== 0) return;
    shooting = tap = drag = true;
    lock();
  });
  window.addEventListener('mouseup', () => { shooting = drag = false; });
  window.addEventListener('mousemove', e => {
    if (active() && (locked() || drag)) aim(e.movementX,e.movementY,.0023);
  });
  function bind(id, down, move, up) {
    const el = document.getElementById(id);
    let pointer = null;
    el.onpointerdown = e => {
      if (pointer !== null || !active()) return;
      pointer = e.pointerId;
      el.setPointerCapture(pointer);
      down(e);
    };
    el.onpointermove = e => { if (e.pointerId === pointer) move?.(e); };
    el.onlostpointercapture = e => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      up?.();
    };
  }
  function steer(e) {
    const r = stick.getBoundingClientRect(), radius = r.width/2;
    const dx = (e.clientX - r.left)/radius - 1, dy = (e.clientY - r.top)/radius - 1;
    const len = Math.max(1,Math.hypot(dx,dy));
    x = dx/len;
    y = -dy/len;
    nub.style.transform = `translate(${x*radius*.65}px,${-y*radius*.65}px)`;
  }
  let lx, ly;
  bind('stick',steer,steer,resetStick);
  bind('look', e => { lx=e.clientX; ly=e.clientY; }, e => {
    aim(e.clientX-lx,e.clientY-ly,.005);
    lx=e.clientX;
    ly=e.clientY;
  });
  bind('fire', () => { shooting = tap = true; }, null, () => shooting = false);
  bind('refill', () => reload = true);
  document.getElementById('pause').onclick = pause;
  document.getElementById('camera').onclick = changeCamera;
  const key = (a,b) => Number(held.has(a) || held.has(b));
  function sample() {
    const input = {
      yaw, pitch, reload, fire: shooting || tap,
      sprint: held.has('ShiftLeft') || held.has('ShiftRight') || y > .94,
      forward: y + key('KeyW','ArrowUp') - key('KeyS','ArrowDown'),
      strafe: x + key('KeyD','ArrowRight') - key('KeyA','ArrowLeft'),
    };
    tap = reload = false;
    return input;
  }
  return {lock,center,release,sample};
}
