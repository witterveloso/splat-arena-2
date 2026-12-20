// Texturas feitas com Canvas. O reservatório e o corpo usam as cores do
// uniforme, enquanto o punho e o cano recebem acabamentos neutros.
import * as T from './vendor/three.module.min.js';

function randomSequence() {
  let seed = 211;
  return () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
}

function surface(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  draw(g, width, height, randomSequence());
  const map = new T.CanvasTexture(canvas);
  map.userData.marker = true;
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function distress(g, w, h, rnd) {
  for (let i = 0; i < 350; i++) {
    const x = rnd() * w, y = rnd() * h;
    g.strokeStyle = rnd() > .5 ? '#f6f8ff30' : '#08071575';
    g.lineWidth = rnd() * 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rnd() ** 5 * 74, y + (rnd() - .5) * 9);
    g.stroke();
  }
  const pixels = g.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = (rnd() - .5) * 25;
    for (let c = i; c < i + 3; c++) pixels.data[c] += v;
  }
  g.putImageData(pixels, 0, 0);
}

function spray(g, rnd, x, y, radius, color) {
  g.fillStyle = color;
  // A borda ondulada se divide em fios finos seguidos de gotas.
  g.beginPath();
  for (let i = 0; i < 76; i++) {
    const a = i * Math.PI / 38;
    const r = radius * (.72 + rnd() * .38 + .19 * Math.sin(a * 6));
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .67);
  }
  g.fill();
  for (let i = 0; i < 155; i++) {
    const a = rnd() * Math.PI * 2;
    const d = (.64 + rnd() ** 2 * 2.7) * radius;
    const size = (.012 + rnd() ** 3 * .14) * radius / Math.max(1, d / radius);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
    if (i < 22) {
      g.beginPath();
      g.moveTo(x - Math.sin(a) * 4, y + Math.cos(a) * 5);
      g.quadraticCurveTo(x + dx * .42, y + dy * .5, x + dx, y + dy);
      g.lineTo(x + Math.sin(a) * 4, y - Math.cos(a) * 4);
      g.fill();
    }
    g.beginPath();
    g.ellipse(x + dx, y + dy, size * 1.55, size, a, 0, Math.PI * 2);
    g.fill();
  }
}

function graphic(accent, hopper, lite) {
  const width = lite ? 256 : 1024;
  return surface(width, width / 2, (g, w, h, rnd) => {
    g.scale(w / 1024, h / 512);
    g.fillStyle = '#20232d';
    g.fillRect(0, 0, 1024, 512);
    // Tecido de fibra de carbono sob o verniz.
    g.fillStyle = '#2d303b';
    for (let x = 0; x < 1024; x += 8) {
      for (let y = 0; y < 512; y += 8) g.fillRect(x + (y / 8 % 2) * 4, y, 4, 6);
    }
    for (const [x,y,r] of [[246,227,65],[322,78,66],[510,369,66],[798,218,72],[74,401,41],[540,95,34]]) {
      spray(g, rnd, x, y, r, accent);
      spray(g, rnd, x, y, r * .42, '#191924');
    }
    spray(g, rnd, 669, 339, 21, '#ff007a');
    if (hopper) {
      g.fillStyle = '#090a0c';
      g.fillRect(0, 312, 1024, 6);
      g.fillStyle = '#d2deef55';
      g.fillRect(0, 318, 1024, 2);
      // Acentos de tinta e mira em volta da marca no lado voltado ao jogador.
      spray(g,rnd,524,226,19,accent);
      spray(g,rnd,352,248,17,'#ff007a');
      spray(g,rnd,453,138,13,accent);
      spray(g,rnd,549,151,39,accent);
      g.save();
      g.translate(446, 222);
      g.scale(.83,.87);
      g.fillStyle = '#0b0d13';
      g.strokeStyle = '#ff8a00';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0,4,66,0,Math.PI*2);
      g.fill();
      g.stroke();
      g.fillStyle='#ff8a00';
      g.fillRect(-2,-78,4,32);
      g.fillRect(-2,55,4,29);
      g.rotate(-.17);
      g.transform(1, 0, -.14, 1, 0, 0);
      g.font = '900 60px Montserrat, Arial, sans-serif';
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.lineWidth = 9;
      g.strokeStyle = '#090910';
      for (const [label, y, color] of [['SPLAT', 1, '#fff'], ['ARENA', 49, accent]]) {
        g.strokeText(label, 0, y, 162);
        g.fillStyle = color;
        g.fillText(label, 0, y, 162);
      }
      g.restore();
    }
    if (!lite) distress(g, w, h, rnd);
  });
}

export function markerFinishes(paint, lite, skin) {
  const accent = new T.Color(paint).getStyle();
  const finish = (map, roughness, metalness, bumpScale = .00045) =>
    new T.MeshStandardMaterial({map, roughness, metalness, bumpMap: lite ? null : map, bumpScale});
  const hopper = finish(graphic(accent, true, lite), .36, .41, .00014);
  if (lite) return {hopper};
  const dye = finish(graphic(accent, false, false), .29, .57, .00012);
  const brushed = surface(256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#757986';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 380; i++) {
      g.fillStyle = rnd() < .5 ? '#ffffff1c' : '#0000001b';
      g.fillRect(rnd() * w, 0, rnd() * 1.4, h);
    }
    distress(g, w, h, rnd);
  });
  const textile = surface(256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#19181f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#36383f';
    for (let x = 0; x < w; x += 6) {
      for (let y = 0; y < h; y += 5) g.fillRect(x - (y / 5 % 2) * 3, y, 4, 3);
    }
    for (let i = 0; i < 2; i++) spray(g, rnd, 85 + 109 * i, 62 + 135 * i, 5, accent);
    distress(g, w, h, rnd);
  });
  const pores = surface(256, 256, (g, w, h, rnd) => {
    g.fillStyle = new T.Color(skin).getStyle();
    g.fillRect(0, 0, w, h);
    const light = g.createLinearGradient(0,0,w,0);
    light.addColorStop(0,'#37080626');
    light.addColorStop(.43,'#ffdbb728');
    light.addColorStop(.78,'#4e0f001b');
    light.addColorStop(1,'#37080626');
    g.fillStyle=light;
    g.fillRect(0,0,w,h);
    // Franja de oclusão junto à pulseira da luva.
    const shade = g.createLinearGradient(0,h*.55,0,h*.64);
    shade.addColorStop(0,'#421e1000');
    shade.addColorStop(1,'#17080566');
    g.fillStyle=shade;
    g.fillRect(0,0,w,h);
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = rnd() < .5 ? '#60000013' : '#fff4dd10';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    for (let i=0; i<260; i++) {
      g.strokeStyle = '#431c0b47';
      const x = rnd() * w, y = rnd() * h;
      g.lineWidth = .6;
      g.beginPath();
      g.moveTo(x,y);
      g.quadraticCurveTo(x+2, y-4, x+4+rnd()*4, y-7-rnd()*6);
      g.stroke();
    }
    for (let i = 0; i < 78; i++) {
      g.fillStyle = accent;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, .25 + rnd() ** 5 * 1.6, 0, Math.PI * 2);
      g.fill();
    }
  });
  return {
    hopper, dye,
    fabric: finish(textile, .8, .06, .0008),
    steel: finish(brushed, .31, .82, .00007),
    skin: finish(pores, .65, 0, .00043)
  };
}
