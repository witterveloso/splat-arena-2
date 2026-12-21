// Brilho difuso da garoa. A pirâmide de intensidade fica em um quarto
// da resolução da cena. Apenas os pixels luminosos alimentam os halos.
import * as T from './vendor/three.module.min.js';

export function glare(renderer) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,0,1);
  const frame = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const light = new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType, depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  });
  const vertex = `
    varying vec2 tex;
    void main(){
      tex=uv;
      gl_Position=vec4(position.xy,0.,1.);
    }`;
  const extract = new T.ShaderMaterial({
    vertexShader:vertex, depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:{image:{value:frame.texture},pixel:{value:new T.Vector2()}},
    fragmentShader:`
      uniform sampler2D image;
      uniform vec2 pixel;
      varying vec2 tex;
      vec3 highlight(vec2 v) {
        vec3 c = min(texture2D(image,v).rgb,vec3(7.));
        float hot = max(c.r,max(c.g,c.b));
        return c*smoothstep(.18,.64,hot);
      }
      void main(){
        vec2 d = pixel*vec2(1.,-1.);
        gl_FragColor=vec4(.25*(highlight(tex+pixel)+highlight(tex-pixel)+highlight(tex+d)+highlight(tex-d)),1.);
      }`
  });
  const compose = new T.ShaderMaterial({
    vertexShader:vertex, depthWrite:false,depthTest:false,
    uniforms:{image:{value:frame.texture},beam:{value:light.texture}},
    fragmentShader:`
      varying vec2 tex;
      uniform sampler2D image, beam;
      vec3 haze(float level){
        vec2 a = .49*exp2(level)/vec2(textureSize(beam,0)), b=a*vec2(1.,-1.);
        return .25*(textureLod(beam,tex+a,level).rgb+textureLod(beam,tex-a,level).rgb+
                   textureLod(beam,tex+b,level).rgb+textureLod(beam,tex-b,level).rgb);
      }
      void main(){
        vec2 p = tex-.5;
        vec3 c = texture2D(image,tex).rgb;
        c += .12*haze(.8) + .24*haze(2.4) + .34*haze(4.2);
        c *= 1.04 - .64*dot(p,p);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=gl_FragColor.rgb*.975+vec3(.013,.016,.024);
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),extract);
  quad.frustumCulled=false;
  scene.add(quad);
  return {
    resize(w,h){
      frame.setSize(w,h);
      light.setSize(Math.max(1,w>>2),Math.max(1,h>>2));
      extract.uniforms.pixel.value.set(1/w,1/h);
    },
    begin(){renderer.setRenderTarget(frame);},
    end(){
      renderer.setRenderTarget(light);
      quad.material=extract;
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      quad.material=compose;
      renderer.render(scene,camera);
    },
    dispose(){
      frame.dispose(); light.dispose();
      quad.geometry.dispose();
      extract.dispose(); compose.dispose();
    }
  };
}
