// Fotografias CC0 da Poly Haven. Créditos e originais em assets/surfaces/README.md.
import * as THREE from './vendor/three.module.min.js';

// O albedo fotografado já traz pigmento. Compensamos a cor média para manter
// as tintas das equipes e permitir que as manchas e os veios continuem visíveis.
// Valores em luz linear, seguidos por rugosidade, metalicidade e relevo.
const profiles = {
  asphalt:  [[2.45,2.52,2.60], .84, .01, 1.4],
  concrete: [[3.45,3.52,3.62], .98, .01, 1.45],
  brick:    [[1.93,2.94,3.10], .97, .01, .95],
  fabric:   [[2.55,2.72,3.34], .59, .02, 1.3],
  floor:    [[6.25,7.88,9.00], .70, .02, 1.6],
  grass:    [[4.08,6.95,6.95], .96, .00, .62],
  plaster:  [[3.06,3.44,4.24], .92, .00, 1.5],
  rock:     [[2.43,2.86,3.71], .99, .00, .82],
  rust:     [[4.55,4.40,4.15], .95, .36, .88],
  sand:     [[2.20,2.37,2.46], .99, .00, .77],
  steel:    [[8.02,10.2,13.8], .76, .25, 1.25],
  wood:     [[5.28,7.47,9.50], .98, .00, .84],
};
const byArena = {
  porto: ['asphalt','rust','wood'],
  floresta: ['grass','wood','fabric'],
  castelo: ['brick','grass','rock','fabric','wood'],
  baseaerea: ['asphalt','wood'],
  oeste: ['wood','sand','rock'],
  arena: ['grass','fabric'],
  galpao: ['floor','wood','rust'],
  favela: ['concrete','brick','plaster','fabric','wood'],
  ferro: ['rock','wood','rust'],
  neon: ['asphalt','wood'],
  cidade: ['asphalt','plaster','wood'],
  apocalipse: ['asphalt','wood','rust']
};
let sources = new Map();
let anisotropy = 1;

// Só imagens do campo atual ficam em memória. Criamos as texturas junto
// com os lotes para que possam ser descartadas em dispose() a cada troca.
export async function preloadMaterials(renderer, low=false, id) {
  const queue = new Set(['concrete','steel',...(byArena[id] || Object.keys(profiles))]);
  const next = new Map();
  const loader = new THREE.ImageLoader();
  anisotropy = Math.min(low ? 2 : 8,renderer.capabilities.getMaxAnisotropy());
  const jobs = [];
  for (const kind of queue) {
    for (const suffix of (low ? [''] : ['', '-normal', '-rough'])) {
      const file = kind+suffix;
      jobs.push((async () => {
        const path = new URL('../assets/surfaces/'+file+'.webp',import.meta.url);
        const image = await loader.loadAsync(path.href);
        if (low && image.width > 512) {
          const c = document.createElement('canvas');
          c.width = c.height = 512;
          c.getContext('2d').drawImage(image,0,0,512,512);
          next.set(file,c);
        } else next.set(file,image);
      })());
    }
  }
  // O material procedural continua disponível se uma textura não carregar.
  await Promise.allSettled(jobs);
  sources = next;
}

function texture(file, color=false) {
  const src = sources.get(file);
  if (!src) return null;
  const map = new THREE.Texture(src);
  map.name = file;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  // O normal de gravel_ground_01 veio codificado em sRGB.
  if (color || file==='rock-normal') map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

export function measuredSurface(kind,low) {
  if (!sources.has(kind)) return null;
  const [gain,roughness,metalness,scale] = profiles[kind];
  const normalMap = low ? null : texture(kind+'-normal');
  const roughnessMap = low ? null : texture(kind+'-rough');
  return new THREE.MeshStandardMaterial({
    vertexColors:true, color:new THREE.Color(...gain), map:texture(kind,true),
    normalMap, normalScale:new THREE.Vector2(scale,scale), roughnessMap, metalness,
    roughness:roughnessMap ? roughness : roughness * .84
  });
}
