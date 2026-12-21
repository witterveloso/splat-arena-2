// A chuva cai em coordenadas do mundo. A célula acompanha a câmera sem
// prender as gotas à tela quando o jogador se move ou gira a cabeça.
import * as T from './vendor/three.module.min.js';
import {rng} from './arena-kit.js';

function rain(low) {
  const random = rng(491), n = low ? 1250 : 3000;
  const coords = new Float32Array(n*6);
  for (let i=0;i<n;i++) {
    const x = random()*32, y = random()*13, z = random()*32;
    coords.set([x,y,z,x,y,z], i*6);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(coords,3));
  const material = new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    transparent:true, blending:T.AdditiveBlending, depthWrite:false,
    vertexShader:`
      uniform float time;
      varying float fade;
      void main() {
        float end = mod(float(gl_VertexID),2.);
        float speed = 10. + 5.*fract(position.y*47.);
        vec3 velocity = vec3(1.6,-speed,.33);
        vec3 cell = vec3(32.,13.,32.);
        vec3 p = mod(position+velocity*time-cameraPosition+.5*cell,cell)-.5*cell;
        float distanceToEye = length(p);
        p += cameraPosition + velocity*(end-.5)*.018;
        fade = (.055+.065*fract(position.x*18.)) * smoothstep(.65,3.,distanceToEye)
          * (1.-smoothstep(6.,16.,distanceToEye))*smoothstep(-.08,.06,p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        gl_FragColor = vec4(.48,.69,.96,fade);
        #include <colorspace_fragment>
      }`
  });
  const lines = new T.LineSegments(geometry,material);
  lines.frustumCulled = false;
  lines.renderOrder = 15;
  lines.userData.road = true;
  return lines;
}

export function nightSky(group,scene,low) {
  const sky = new T.Mesh(new T.SphereGeometry(1,24,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec3 worldDir;
      void main(){
        worldDir=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec3 worldDir;
      uniform float time;
      float hash(vec2 p) {p=fract(p*vec2(.1031,.1307));p+=dot(p,p.yx+19.19);return fract(p.x*p.y);}
      float noise(vec2 p){
        vec2 u=fract(p), i=floor(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
      }
      void main(){
        vec3 d=normalize(worldDir);
        vec2 p=d.xz/(.18+max(.0,d.y))*2.+time*vec2(.004,.002);
        float cloud=.53*noise(p)+.24*noise(p*2.6)+.15*noise(p*5.3)+.08*noise(p*11.);
        vec3 sky=mix(vec3(.075,.119,.205),vec3(.009,.016,.043),smoothstep(-.06,.7,d.y));
        sky+=vec3(.026,.047,.09)*smoothstep(.2,.9,cloud);
        sky+=vec3(.04,.013,.025)*max(-d.x,0.)*(1.-smoothstep(0.,.5,d.y));
        gl_FragColor=vec4(sky*(.54+cloud),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=10;
  scene.background = new T.Color(0x536e99);
  scene.fog = new T.FogExp2(0x475e85,.009);
  const moon = new T.DirectionalLight(0x95baff,1.28);
  moon.position.set(-37,76,-24);
  moon.castShadow = !low;
  moon.shadow.mapSize.set(1536,1536);
  Object.assign(moon.shadow.camera,{left:-65,right:65,top:65,bottom:-65,near:1,far:180});
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.normalBias=.025;
  moon.shadow.bias=-.00017;
  const rim=new T.DirectionalLight(0xfd8299,.64);
  rim.position.set(35,19,11);
  const lines=rain(low);
  group.add(sky,moon,rim,lines,new T.HemisphereLight(0xa3c8ff,0x585782,.54));
  return dt=>{
    lines.material.uniforms.time.value+=dt;
    sky.material.uniforms.time.value+=dt;
  };
}

// Só as fontes próximas são luzes pontuais. As distantes continuam a
// aparecer no reflexo da rua e nos painéis emissivos das fachadas.
export function streetLights(scene,low) {
  const bulbs = [];
  for (const sign of [-1,1]) {
    for (const side of [-1,1]) {
      const left = side*sign<0;
      for (const [x,y,z,tint,power] of [
        [8.9,3.4,29,left?0x11cfff:0xff205f,41],
        [8.9,3.4,14,left?0xff903d:0x1baaef,32],
        [4.9,6.4,20,0xffebcd,67],
        [20,6.4,6,0xdfebff,71],
        [4.7,5.1,9.3,left?0x23ffb2:0xff2018,12],
        [8.9,3.5,43,left?0xdd4185:0x24aaff,29],
        [27,3.5,9.1,left?0x3bd7ff:0xff635a,29],
        [40,4,9.1,left?0xffce85:0x1ba2ff,32]
      ]) bulbs.push({x:x*side,y,z:z*sign,tint,power,d:0});
    }
  }
  const lights=Array.from({length:low?3:5},()=>new T.PointLight(0xffffff,0,15,2));
  scene.add(...lights);
  return pos=>{
    for (const b of bulbs) b.d=(b.x-pos.x)**2+(b.z-pos.z)**2;
    bulbs.sort((a,b)=>a.d-b.d);
    const limit=bulbs[lights.length].d;
    lights.forEach((l,i)=>{
      const b=bulbs[i];
      l.position.set(b.x,b.y,b.z);
      l.color.setHex(b.tint);
      l.intensity=b.power*T.MathUtils.smoothstep(limit-b.d,0,29);
    });
  };
}

export function gearLights(scene) {
  const key=new T.DirectionalLight(0xaacbff,2.3);
  const pink=new T.DirectionalLight(0xff3164,2.55);
  const cyan=new T.DirectionalLight(0x21c9ff,2.6);
  key.position.set(-1,5,2);
  pink.position.set(3,1,-2);
  cyan.position.set(-3,2,-3);
  scene.add(key,pink,cyan,new T.HemisphereLight(0x9fd1ff,0x735788,.4));
}

// Na chuva as superfícies escuras do colete e do capacete recebem o
// contraluz das vitrines. A máscara de Fresnel usa as normais animadas.
export function nightUniform(root) {
  const materials=new Set();
  root.traverse(o=>{if(o.isMesh && o.material?.isMeshStandardMaterial) materials.add(o.material);});
  for (const mat of materials) {
    const before=mat.onBeforeCompile;
    const key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-night-rim';
    mat.roughness*=.8;
    mat.onBeforeCompile=function(shader,renderer) {
      before.call(this,shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        vec3 sideLight = mix(vec3(.015,.36,.72),vec3(.65,.048,.17),smoothstep(-.1,.5,normal.x));
        outgoingLight+=.33*edge*edge*sideLight*(.3+.7*abs(normal.x));
        #include <opaque_fragment>
      `);
    };
  }
}
