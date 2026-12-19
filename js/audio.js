// Efeitos sintetizados localmente, sem arquivos de áudio externos.
let ctx, noise, enabled;
export function audio(on) {
  enabled = on;
  if (!enabled || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1,ctx.sampleRate * .2,ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
function pulse(freq,end,duration,amp,delay=0) {
  const t = ctx.currentTime + delay, gain = ctx.createGain();
  const source = freq ? ctx.createOscillator() : ctx.createBufferSource();
  if (freq) {
    source.frequency.setValueAtTime(freq,t);
    source.frequency.exponentialRampToValueAtTime(end,t+duration);
  } else source.buffer = noise;
  source.connect(gain).connect(ctx.destination);
  gain.gain.setValueAtTime(amp,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  source.start(t);
  source.stop(t+duration);
}
export function sound(type,team) {
  if (!ctx || !enabled) return;
  if (type==='click') pulse(650,320,.075,.09);
  if (type==='shot') {
    const v = team==='blue' ? 1 : .15;
    pulse(330,54,.14,.31*v);
    pulse(0,0,.09,.22*v);
  }
  if (type==='hit') pulse(730,1210,.16,.12);
  if (type==='hurt') pulse(138,42,.4,.4);
  if (type==='reload' || type==='loaded') {
    pulse(0,0,.12,.17); pulse(680,140,.095,.14,.08);
  }
  if (type==='kill' && team==='blue') {
    pulse(660,660,.17,.1); pulse(990,990,.32,.12,.08);
  }
}
