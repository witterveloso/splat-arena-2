// Landmarks nas poses de referência de 1024 px. A perna do modelo está
// vertical, enquanto a da referência se afasta do centro na altura dos pés.
// centro, linha do ombro, largura do peitoral/2, cinto, joelho, distância
// lateral do joelho e da bota ao centro, largura de uma coxa/2.
const landmarks = {
  bravo:  [520, 230, 91, 436, 711, 101, 134, 52],
  falcon: [526, 239, 94, 448, 728, 100, 125, 52],
  kira:   [507, 240, 65, 444, 738,  85, 108, 39],
  luna:   [519, 230, 65, 438, 704,  82, 102, 40],
  nex:    [512, 228, 79, 434, 697,  96, 115, 45],
  rok:    [500, 224, 92, 446, 730, 106, 133, 54],
  yuri:   [511, 225, 79, 432, 695,  84,  98, 42],
  zara:   [515, 232, 68, 443, 733,  89, 119, 42],
};
import * as T from './vendor/three.module.min.js';
const gallery = {};
export function preloadReferences() {
  const loader = new T.TextureLoader();
  return Promise.all(Object.keys(landmarks).map(async id => {
    const url = new URL('../assets/kits/' + id + '.webp', import.meta.url);
    const map = await loader.loadAsync(url.href);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    gallery[id] = map;
  }));
}

// Calcula as coordenadas antes da animação. Cada vértice carrega sua amostra
// ao dobrar joelhos e ombros. A parte de trás mantém as costuras do GLB.
export function dress(mesh, id) {
  const [cx,shoulder,halfWidth,waist,knee,gap,heel,thigh] = landmarks[id];
  const geom = mesh.geometry;
  const pos = geom.attributes.position;
  const coords = new Float32Array(pos.count*3);
  const {lerp, smoothstep} = T.MathUtils;
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    const w=Math.abs(x);
    let v, u, weight=smoothstep(y,-4,6);
    if (z>99) {
      v=lerp(waist,shoulder,(z-103)/45);
      u=Math.min(w,21)*halfWidth/24+Math.max(0,w-21)*5.1;
      weight *= (1-smoothstep(w,31,40))*(1-smoothstep(z,141,147));
    } else {
      const k=T.MathUtils.clamp((z-54)/49,0,1);
      const center=lerp(lerp(heel,gap,Math.min(1,z/54)),thigh,k);
      const radius=lerp(.68,1,k)*thigh;
      u=center+T.MathUtils.clamp((w-10)/10,-1,1)*radius;
      v=z>54 ? lerp(knee,waist,k) : lerp(981,knee,z/54);
      weight *= smoothstep(z,4,14);
    }
    coords[i*3]=(cx-Math.sign(x)*u)/1024;
    coords[i*3+1]=1-v/1024;
    coords[i*3+2]=weight;
  }
  geom.setAttribute('kitUV',new T.BufferAttribute(coords,3));
  mesh.material.onBeforeCompile = shader => {
    shader.uniforms.suitMap={value:gallery[id]};
    shader.vertexShader = 'attribute vec3 kitUV; varying vec3 vKit;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKit=kitUV;');
    shader.fragmentShader = 'uniform sampler2D suitMap; varying vec3 vKit;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 suit = texture2D(suitMap,vKit.xy).rgb;
        // Retira os tons neutros do fundo que entram nas bordas dos recortes.
        float chroma = max(max(suit.r,suit.g),suit.b) - min(min(suit.r,suit.g),suit.b);
        float mask = max(smoothstep(.013,.036,chroma), 1. - smoothstep(.09,.145,suit.g));
        diffuseColor.rgb = mix(diffuseColor.rgb, suit * 1.28, .92 * vKit.z * mask);
      `);
  };
}
