// Uma segunda câmera espelhada no plano do asfalto captura apenas o que pode
// aparecer nas poças. A projeção usa as coordenadas do mundo, inclusive em
// terceira pessoa e ao olhar para baixo, sem depender de dados de profundidade.
import * as T from './vendor/three.module.min.js';

const surface = `
uniform sampler2D roadMirror;
uniform mat4 mirrorMatrix;
uniform float seconds;
varying vec3 vRoad;
float hash21(vec2 pt) {
  vec3 p=fract(vec3(pt.xyx)*vec3(.11369,.1031,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float wetNoise(vec2 pt) {
  vec2 i=floor(pt), f=fract(pt);
  f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
             mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
}
vec2 ripple(vec2 uv) {
  vec2 cell=floor(uv);
  float id=hash21(cell);
  vec2 rel=fract(uv)-.5+.21*(vec2(fract(id*28.),fract(id*42.))-.5);
  float age=fract(seconds*.93+id);
  float d=length(rel), front=d-.4*age;
  return rel*(cos(front*95.)*(1.-age)*(1.-smoothstep(0.,.1,abs(front)))*.14);
}
`;
const sampleRoad = `
  vec2 pos=vRoad.xz;
  vec3 eye=cameraPosition-vRoad;
  float dist=length(eye);
  float fresnel=pow(1.-clamp(eye.y/dist,0.,1.),3.);
  vec4 proj=mirrorMatrix*vec4(vRoad,1.);
  vec2 center=proj.xy/proj.w*.5+.5;
  float pool=wetNoise(pos*.59)*.46+wetNoise(pos*1.72)*.26+wetNoise(pos*.19)*.28;
  float puddle=smoothstep(.43,.58,pool);
  float grain=texture2D(map,vMapUv).g;
  vec2 uneven=vec2(wetNoise(pos*vec2(8.,32.)),wetNoise(pos*vec2(15.,40.)+3.))-.5;
  vec2 waves=ripple(pos*1.9)+ripple(pos*3.7+.17);
  vec2 jitter=(uneven+vec2(.0,(grain-.09)*4.))*mix(.044,.007,puddle);
  jitter+=waves*(1.-smoothstep(3.,12.,dist));
  center+=jitter*vec2(.38,1.)*min(1.,8./dist);
  float blur=mix(.016,.004,puddle)*min(1.,13./dist);
  vec2 dy=vec2(.0,blur);
  vec2 dx=vec2(blur*.42,.0);
  vec3 reflected=texture2D(roadMirror,center).rgb*.28;
  reflected+=(texture2D(roadMirror,center+dy).rgb+texture2D(roadMirror,center-dy).rgb)*.18;
  reflected+=(texture2D(roadMirror,center+dx).rgb+texture2D(roadMirror,center-dx).rgb)*.12;
  reflected+=(texture2D(roadMirror,center+dy*2.4).rgb+texture2D(roadMirror,center-dy*2.4).rgb)*.06;
  float strength=mix(.16,.62,puddle)*(.34+.66*fresnel);
  outgoingLight=outgoingLight*(.57-.27*puddle)+reflected*strength;
`;

export function wetRoad(renderer,scene,field,low,hdr) {
  const road=field.ground;
  const mat=road.material;
  const skip=[];
  scene.traverse(m=>{
    if(m.userData.road || m===road || (low && m.userData.actor)) skip.push(m);
  });
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(1,1,{type:hdr ? T.HalfFloatType : T.UnsignedByteType});
  const matrix=new T.Matrix4(), time={value:0};
  mat.roughness=.42;
  mat.roughnessMap?.dispose();
  mat.roughnessMap=null;
  mat.normalScale.set(.45,.45);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.roadMirror={value:target.texture};
    shader.uniforms.mirrorMatrix={value:matrix};
    shader.uniforms.seconds=time;
    shader.vertexShader='varying vec3 vRoad;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvRoad=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=surface+shader.fragmentShader.replace('#include <opaque_fragment>',sampleRoad+'\n#include <opaque_fragment>');
  };
  const prev=new T.Vector3(), prevQ=new T.Quaternion();
  const down=new T.Vector3(0,1,0);
  let dirty=true, elapsed=0;
  return {
    resize(w,h){
      const factor=Math.min(low ? .51 : .66,(low?480:930)/Math.max(w,h));
      target.setSize(Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)));
      dirty=true;
    },
    draw(camera,dt){
      time.value+=dt;
      elapsed+=dt;
      if (!dirty && low && elapsed<.5 && prev.distanceToSquared(camera.position)<.003 && prevQ.angleTo(camera.quaternion)<.004) return;
      if (!dirty && !low && elapsed<1/35 && prev.distanceToSquared(camera.position)<.001 && prevQ.angleTo(camera.quaternion)<.002) return;
      dirty=false; elapsed=0;
      prev.copy(camera.position);prevQ.copy(camera.quaternion);
      mirror.position.copy(camera.position).reflect(down);
      const q=camera.quaternion;
      mirror.quaternion.set(-q.x,q.y,-q.z,q.w);
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.projectionMatrix.elements[0]*=.92;
      mirror.projectionMatrix.elements[5]*=.92;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      mirror.updateMatrixWorld();
      matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      const oldTarget=renderer.getRenderTarget();
      const shadows=renderer.shadowMap.autoUpdate;
      const visible=skip.map(mesh=>mesh.visible);
      try {
        for(const mesh of skip) mesh.visible=false;
        renderer.shadowMap.autoUpdate=false;
        renderer.setRenderTarget(target);
        renderer.render(scene,mirror);
      } finally {
        renderer.setRenderTarget(oldTarget);
        renderer.shadowMap.autoUpdate=shadows;
        skip.forEach((m,i)=>m.visible=visible[i]);
      }
    },
    dispose(){target.dispose();}
  };
}
