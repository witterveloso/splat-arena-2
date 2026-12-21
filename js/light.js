import * as T from './vendor/three.module.min.js';

// A mesma captura ilumina o equipamento na prévia, nas mãos e na arena.
// Pré-filtrar uma única vez evita recalcular o reflexo a cada troca de mapa.
const environments = new WeakMap();
const skies = new Map();
const hour = id => ['oeste','ferro','apocalipse'].includes(id) ? 'evening' : 'noon';
const file = name => new URL('../assets/light/'+name,import.meta.url).href;
// Atlas CubeUV calculado com PMREMGenerator do Three.js r170. Ele já
// contém os níveis de rugosidade, inclusive o reflexo difuso do tecido.
async function reflection(renderer) {
  const response = await fetch(file('reflections.bin'));
  if (!response.ok) throw new Error('Mapa de reflexos indisponível');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const rgb = new Uint8Array(await new Response(stream).arrayBuffer());
  const width = 768, height = 1024;
  if (rgb.length !== width*height*3) throw new Error('Atlas CubeUV incompleto');
  const unpack = Uint16Array.from({length:256},(_,c)=>T.DataUtils.toHalfFloat(20*(c/255)**3));
  const rgba = new Uint16Array(width*height*4);
  for (let i=0,j=0;i<rgb.length;i+=3,j+=4) {
    rgba[j] = unpack[rgb[i]];
    rgba[j+1] = unpack[rgb[i+1]];
    rgba[j+2] = unpack[rgb[i+2]];
    rgba[j+3] = 0x3c00; // 1,0 em ponto flutuante de 16 bits.
  }
  const map = new T.DataTexture(rgba,width,height,T.RGBAFormat,T.HalfFloatType);
  map.mapping = T.CubeUVReflectionMapping;
  map.colorSpace = T.LinearSRGBColorSpace;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  environments.get(renderer).map = map;
}
export async function preloadLighting(renderer,id) {
  if (!environments.has(renderer)) {
    const data = {};
    environments.set(renderer,data);
    data.ready = reflection(renderer).catch(e=>console.warn('Reflexos em modo simples',e.message));
  }
  const key = hour(id);
  if (id && id!=='neon' && !skies.has(key)) {
    const item = {};
    skies.set(key,item);
    item.ready = new T.TextureLoader().loadAsync(file(key+'.webp')).then(map=>{
      map.colorSpace = T.SRGBColorSpace;
      map.wrapS = T.RepeatWrapping;
      item.map = map;
    }).catch(e=>console.warn('Céu em modo simples',e.message));
  }
  await Promise.all([environments.get(renderer).ready,skies.get(key)?.ready]);
}
export function reflect(renderer,scene,strength=1) {
  scene.environment = environments.get(renderer)?.map ?? null;
  scene.environmentIntensity = strength;
  scene.environmentRotation.y = -1.17;
}

export function atmosphere(id,group,scene,low) {
  const dusk = id==='apocalipse', indoor = id==='galpao', warm = hour(id)==='evening';
  const horizon = new T.Color(dusk ? 0xf48954 : warm ? 0xffcfad : 0xc8dcf3);
  const glow = new T.Color(dusk ? 0xff9961 : warm ? 0xffce90 : 0xffebcd);
  const sun = new T.DirectionalLight(glow, indoor ? 4.3 : dusk ? 3.6 : 3.95);
  const elevation = indoor ? 1.1 : dusk ? .29 : warm ? .39 : .663;
  const azimuth = id==='floresta' ? -2.48 : id==='baseaerea' ? -1.2 : -2.17;
  sun.position.set(Math.cos(azimuth),Math.tan(elevation),Math.sin(azimuth)).normalize().multiplyScalar(103);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-68,right:68,top:68,bottom:-68,near:1,far:195});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.026;
  sun.shadow.bias=-.00017;
  const skyLight = new T.HemisphereLight(dusk?0xffaa8c:0xc9e2ff,indoor?0x57555e:0x826d63,
    (scene.environment ? .67 : 1.55) + (low ? .1 : 0));
  group.add(sun,skyLight);
  scene.fog = new T.FogExp2(indoor ? 0x909fb1 : horizon, dusk ? .019 : indoor ? .011 : .009);
  scene.background = horizon;
  if (indoor) {
    // Bandas de luminárias acima dos corredores.
    for (const z of [-23,23]) {
      const overhead = new T.PointLight(0xffdeac,115,35,1.8);
      overhead.position.set(0,9,z);
      group.add(overhead);
    }
  }
  const map = skies.get(hour(id))?.map;
  if (!map) return;
  // Somente o céu fica no infinito. O campo, as torres e a linha
  // do horizonte continuam sendo geometria em escala de jogo.
  const sky = new T.Mesh(new T.SphereGeometry(1,24,12),new T.ShaderMaterial({
    uniforms: {
      panorama:{value:map}, sun:{value:sun.position.clone().normalize()},
      azimuth:{value:azimuth},
      horizon:{value:horizon}, tint:{value:new T.Color(dusk ? 0xf67850 : warm ? 0xffd3af : 0xffffff)},
      warmSky:{value:warm ? 1 : 0},
    },
    side:T.BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position,1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader:`
      uniform sampler2D panorama;
      uniform vec3 horizon, tint, sun;
      uniform float azimuth, warmSky;
      varying vec3 vDir;
      void main(){
        vec3 d=normalize(vDir);
        float shift = atan(d.z,d.x)-azimuth;
        // Evita esticar o brilho do sol de fim de tarde sobre o horizonte.
        float latitude = max(warmSky*.092,asin(d.y));
        vec2 uv = vec2(.6+shift/6.2831853,.5+latitude/3.14159265);
        vec3 clouds=texture2D(panorama,uv).rgb;
        vec3 sky=clouds*tint;
        sky = mix(horizon,sky,smoothstep(-.035,.18,d.y));
        float angle=max(0.,dot(d,sun));
        sky+=tint*(.22*pow(angle,40.)+.49*pow(angle,1300.))+vec3(1.,.75,.34)*warmSky*pow(angle,12500.);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  group.add(sky);
}
