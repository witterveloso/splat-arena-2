// Oito variações de equipamento e estampa sobre a malha Vanguard.
import * as THREE from './vendor/three.module.min.js';

export const CHARACTERS = {
  bravo: {
    skin: 0xb36842, waist: 1.05, legs: 1.0, arms: 1.04, shortSleeve: true,
    id: 'bravo', name: 'Bravo', accent: '#ffc300', role: 'Atleta robusto · equipamento reforçado',
    h: 1.03, w: 1.08, hair: 0x1d1510, head: 'short',
    kit: ['plate', 'pads', 'belt'], pattern: 'blotch', seed: 11,
  },
  luna: {
    skin: 0xde9672, waist: 0.84, legs: 0.85, arms: 0.83, shortSleeve: false,
    id: 'luna', name: 'Luna', accent: '#a335ff', role: 'Ágil · roupa esportiva tática',
    h: 0.98, w: 0.95, hair: 0x2a1a14, head: 'bun',
    kit: ['bracelet', 'belt'], pattern: 'drips', seed: 23,
  },
  nex: {
    skin: 0x834930, waist: 0.94, legs: 0.94, arms: 0.94, shortSleeve: true,
    id: 'nex', name: 'Nex', accent: '#7cff00', role: 'Jovem adulto · visual urbano',
    h: 1.01, w: 1.0, hair: 0x1a120d, head: 'afro',
    kit: ['pouch', 'bracelet'], pattern: 'dots', seed: 37,
  },
  zara: {
    skin: 0xba7053, waist: 0.89, legs: 0.94, arms: 0.87, shortSleeve: true,
    id: 'zara', name: 'Zara', accent: '#ff6a00', role: 'Aventureira · roupa tática',
    h: 0.99, w: 0.96, hair: 0x3a2216, head: 'braid',
    kit: ['pouch', 'belt'], pattern: 'stripes', seed: 41,
  },
  falcon: {
    skin: 0xb37a60, waist: 0.98, legs: 1.0, arms: 0.99, shortSleeve: false,
    id: 'falcon', name: 'Falcon', accent: '#1f7bff', role: 'Experiente · equipamento profissional',
    h: 1.02, w: 1.04, hair: 0x2b2b2d, head: 'cap',
    kit: ['radio', 'gaiter', 'plate'], pattern: 'brush', seed: 53,
  },
  kira: {
    skin: 0xf3b792, waist: 0.82, legs: 0.9, arms: 0.8, shortSleeve: false,
    id: 'kira', name: 'Kira', accent: '#ff1fa8', role: 'Atlética · visual moderno',
    h: 0.98, w: 0.95, hair: 0xc9a35b, head: 'pony',
    kit: ['bracelet', 'belt'], pattern: 'splat', seed: 67,
  },
  rok: {
    skin: 0x9b5b42, waist: 1.11, legs: 1.04, arms: 1.11, shortSleeve: false,
    id: 'rok', name: 'Rok', accent: '#e0261f', role: 'Robusto · proteção reforçada',
    h: 1.04, w: 1.13, hair: 0x1c1410, head: 'helmet',
    kit: ['plate', 'pads', 'pouch'], pattern: 'camo', seed: 79,
  },
  yuri: {
    skin: 0xb07858, waist: 0.95, legs: 0.91, arms: 0.87, shortSleeve: false,
    id: 'yuri', name: 'Yuri', accent: '#00d4ff', role: 'Jovem adulto · visual tecnológico',
    h: 1.0, w: 0.98, hair: 0x1b1411, head: 'curly',
    kit: ['tech', 'radio'], pattern: 'pixels', seed: 91,
  },
};
export const charOf = id => Object.hasOwn(CHARACTERS, id) ? CHARACTERS[id] : CHARACTERS.bravo;

// Ajustes locais no espaço de repouso da malha (centímetros). Mantém o
// comprimento dos ossos, todas as influências do rig e as hitboxes.
export function fitSuit(source, character) {
  const geometry = new THREE.BufferGeometry();
  // Descarta o bracelete e a touca originais sob a nova proteção.
  const triangles = [];
  const rest = source.attributes.position;
  for (let i=0; i<source.index.count; i+=3) {
    const a=source.index.getX(i), b=source.index.getX(i+1), c=source.index.getX(i+2);
    const w=Math.abs(rest.getX(a)+rest.getX(b)+rest.getX(c))/3;
    const z=(rest.getZ(a)+rest.getZ(b)+rest.getZ(c))/3;
    if ((w>41 && w<67 && z>125) || (z>154 && w<18)) continue;
    triangles.push(a,b,c);
  }
  geometry.setIndex(triangles);
  const buffers = {};
  for (const attribute of ['position', 'normal', 'uv', 'skinWeight', 'skinIndex']) {
    geometry.setAttribute(attribute,source.getAttribute(attribute).clone(buffers));
  }
  const pos = geometry.attributes.position;
  const smooth = THREE.MathUtils.smoothstep;
  const tint = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const w = Math.abs(x);
    const side = Math.sign(x);
    const waist = 1 + (character.waist - 1) * (1 - smooth(Math.abs(z - 115), 5, 29));
    const leg = 1 + (character.legs - 1) * smooth(z, 14, 55) * (1 - smooth(z, 86, 102));
    tint.setScalar(1);
    x = (x - side * 10) * leg + side * 10;
    x *= waist;
    y *= waist * leg;
    if (z > 136 && w < 24) {
      // A proteção de paintball cobre o antigo capuz, recolhido sob a máscara.
      const crown = smooth(z, 153, 159) * (1 - smooth(w, 8, 12));
      const strap = smooth(w, 10, 13) * (1 - smooth(w, 19, 25));
      z -= Math.max(0, z - 146) * (.66 * crown + .89 * strap);
      if (z>149 && w<19) z=149+(z-149)*.2;
      y *= 1 - .35 * crown - .11 * strap;
      x *= 1 - .25 * crown;
    }
    if (w > 19 && z > 128) {
      // Reduz as placas rígidas da malha nos braços sob as novas mangas.
      const forearm = smooth(w, 40, 45) * (1 - smooth(w, 65, 69));
      const sleeve = smooth(w, 19, 24) * (1 - smooth(w, 62, 68));
      const radius = THREE.MathUtils.lerp(1, character.arms * (.82 - forearm * .66), sleeve);
      z = 148 + (z - 148) * radius;
      y = -5.9 + (y + 5.9) * radius;
      if (w > 68) tint.setScalar(.32);
    }
    // Escurece as botas e reforços de cintura, sem perder a textura original.
    if (z < 17) tint.setScalar(.29 + smooth(z, 5, 17) * .51);
    if (Math.abs(z - 104) < 8 && w > 8 && Math.abs(y) > 9) tint.setScalar(.23);
    pos.setXYZ(i, x, y, z);
    tint.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const cache = {};
let weave;

// Cada uniforme conserva o mesmo padrão entre partidas. A textura pertence
// ao cache, compartilhada por todas as instâncias do respectivo atleta.
export function charTexture(character, fabric) {
  const { id, pattern, accent } = character;
  if (cache[id]) return cache[id];
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  let seed = character.seed * 7919 + 13;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function blob(x, y, rx, ry, angle, color = accent) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    g.fill();
  }

  function splat(x, y, radius, color = accent) {
    blob(x, y, radius, radius, 0, color);
    const n = 7 + Math.floor(r() * 8);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28;
      const d = radius * (1 + r() * 1.4);
      const rr = radius * (.12 + r() * .3);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      blob(x + dx, y + dy, rr, rr, 0, color);
      blob(x + dx * .6, y + dy * .6, rr * 1.6, rr * .6, a, color);
    }
  }

  g.fillStyle = '#262830';
  g.fillRect(0, 0, S, S);
  g.fillStyle = accent;
  switch (pattern) {
    case 'blotch':
      for (let i = 0; i < 29; i++) blob(r() * S, r() * S, 40 + r() * 120, 26 + r() * 70, r() * 3);
      break;
    case 'drips':
      for (let i = 0; i < 34; i++) {
        const x = r() * S, y = r() * S;
        blob(x, y, 30 + r() * 60, 20 + r() * 40, r() * 3);
        g.fillRect(x - 4, y, 8, 60 + r() * 150);
      }
      break;
    case 'dots':
      for (let i = 0; i < 140; i++) {
        const x = r() * S, y = r() * S, radius = 10 + r() * 34;
        blob(x, y, radius, radius, 0);
      }
      break;
    case 'stripes':
      for (let i = 0; i < 52; i++) {
        g.save();
        g.translate(r() * S, r() * S);
        g.rotate(-.6 + r() * .5);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(70 + r() * 60, 20, 150 + r() * 160, 0);
        g.quadraticCurveTo(80, -22 - r() * 20, 0, 0);
        g.fill();
        g.restore();
      }
      break;
    case 'brush':
      for (let i = 0; i < 70; i++) {
        g.save();
        g.translate(r() * S, r() * S);
        g.rotate(r() * 3.14);
        g.fillRect(-20 - r() * 90, -6 - r() * 10, 70 + r() * 190, 12 + r() * 22);
        g.restore();
      }
      break;
    case 'splat':
      for (let i = 0; i < 20; i++) splat(r() * S, r() * S, 28 + r() * 60);
      break;
    case 'camo':
      for (const color of ['#3a1412', accent]) {
        for (let i = 0; i < 60; i++) {
          const x = r() * S, y = r() * S;
          const rx = 25 + r() * 80, ry = 15 + r() * 45, angle = r() * 3.14;
          blob(x, y, rx, ry, angle, color);
          blob(x + rx * .7, y + ry * .5, rx * .5, ry * .6, angle + .8, color);
        }
      }
      break;
    case 'pixels':
      for (let i = 0; i < 230; i++) {
        const sz = 22 + Math.floor(r() * 3) * 22;
        g.fillStyle = r() < .18 ? '#fff' : accent;
        g.fillRect(Math.floor(r() * S / 22) * 22, Math.floor(r() * S / 22) * 22, sz, sz);
      }
      break;
  }
  // Vapor e respingos menores nas bordas do desenho principal.
  for (let i = 0; i < 1100; i++) {
    const x = r() * S, y = r() * S, radius = r() ** 3 * 3.4 + .45;
    blob(x, y, radius, radius * (1 + r() * 1.8), -.5, r() < .42 ? accent : '#14141a');
  }
  for (let i = 0; i < 170; i++) splat(r() * S, r() * S, 3 + r() * 7, r() < .7 ? accent : '#e8e8e8');
  for (let i = 0; i < 30; i++) blob(r() * S, r() * S, 40 + r() * 80, 20 + r() * 50, r() * 3, 'rgba(0,0,0,.35)');

  // Preserva dobras, costuras, tiras e desgaste do material do GLB.
  const img = g.getImageData(0, 0, S, S);
  if (!weave) {
    g.drawImage(fabric.image, 0, 0, S, S);
    weave = g.getImageData(0, 0, S, S).data;
  }
  const tint = new THREE.Color(accent).convertLinearToSRGB();
  for (let i = 0; i < img.data.length; i += 4) {
    const light = weave[i], mid = weave[i + 1], edge = weave[i + 2];
    if (light > 110 && mid < 65) {
      img.data[i] = tint.r * 255;
      img.data[i + 1] = tint.g * 255;
      img.data[i + 2] = tint.b * 255;
    } else if (light < 115 || edge > light) {
      img.data[i] = mid * .67;
      img.data[i + 1] = mid * .72;
      img.data[i + 2] = mid * .82;
    } else {
      const n = (r() - .5) * 11;
      const k = (light + mid) / 372;
      img.data[i] = img.data[i] * k + n;
      img.data[i + 1] = img.data[i + 1] * k + n;
      img.data[i + 2] = img.data[i + 2] * k + n;
    }
  }
  g.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  cache[id] = texture;
  return texture;
}
