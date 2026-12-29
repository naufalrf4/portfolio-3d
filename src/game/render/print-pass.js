// Render into linear HDR. Bloom is added before the final print and film grade.
import * as T from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const vertexShader = `
  varying vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

const fragmentShader = `
  varying vec2 vUv;
  uniform sampler2D colorMap, depthMap;
  uniform vec2 texel;
  uniform vec3 accent, fillLight, eye;
  uniform mat4 inverseVP;
  uniform float beat, tick;
  uniform bool shafts;
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }

  // Integrate haze along the view ray up to the closest visible surface.
  // A jittered first step breaks up bands in the two crossing shafts of light.
  vec3 scatter(vec2 uv,float seed) {
    float depth=texture2D(depthMap,uv).x;
    vec4 end=inverseVP*vec4(uv*2.-1.,depth*2.-1.,1.);
    vec3 ray=end.xyz/end.w-eye;
    float span=min(length(ray),19.);
    vec3 stepVector=normalize(ray)*span/float(SAMPLES);
    vec3 p=eye+stepVector*seed;
    vec2 sum=vec2(0.);
    for(int i=0;i<SAMPLES;i++){
      float h=clamp(7.-p.y,.01,8.);
      vec2 v=p.xz-vec2(-5.5,-2.)-vec2(.54,.04)*h;
      vec2 w=p.xz-vec2(4.,-3.)-vec2(-.29,.25)*h;
      vec2 r=vec2(.105,.068)*h+.045;
      vec2 d=vec2(dot(v,v),dot(w,w))/(r*r);
      sum+=max(vec2(0.),1.-d)*smoothstep(0.,.6,h)*(1.-smoothstep(7.1,8.,h));
      p+=stepVector;
    }
    sum*=span/float(SAMPLES);
    float doorway=1.-smoothstep(5.45,7.,max(abs(eye.x),abs(eye.z)));
    return (accent*sum.x*.054 + fillLight*sum.y*.06)*doorway*(1.-smoothstep(4.6,5.5,eye.y));
  }

  void main() {
    vec2 uv=vUv;
    vec2 fromCenter=uv-.5;
    float seed=hash(gl_FragCoord.xy);
    vec3 c;
    if(beat>.001){
      float band=hash(vec2(floor(uv.y*27.),floor(tick*18.)));
      uv.x+=step(.73,band)*(band-.82)*beat*.19;
      vec2 offset=(1.1*fromCenter+vec2(6.,1.5))*beat*texel;
      c=vec3(texture2D(colorMap,uv+offset).r,texture2D(colorMap,uv).g,texture2D(colorMap,uv-offset).b);
    } else {
      c=texture2D(colorMap,uv).rgb;
    }
    if(shafts)c+=scatter(uv,seed);
    float vignette=1.-.7*dot(fromCenter,fromCenter);
    c*=vignette;
    float light=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(light),c,1.12)+vec3(.004,.001,.012)*exp(-light*4.);
    // Halftone is locked to print space. It never flashes at rest.
    vec2 dots=mat2(.866,-.5,.5,.866)*gl_FragCoord.xy/4.;
    float ink=1.-smoothstep(.15,.34,length(fract(dots)-.5));
    c*=1.-ink*(.085+beat*.15);
    gl_FragColor=vec4(max(c,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb+=.013*(seed-.5);
  }
`;

export function createPrintPass(renderer, { compact, hdr }) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  // Compact screens keep the ink grade in Full mode but never allocate an
  // additional bloom pyramid. Direct modes bypass this pass altogether.
  const bloom =
    hdr && !compact ? new UnrealBloomPass(new T.Vector2(64, 64), 0.135, 0.24, 1.18) : null;
  // A softer highlight knee keeps small lamps from blinking across the threshold.
  if (bloom) bloom.highPassUniforms.smoothWidth.value = 0.28;
  let full = false;
  let cold = !compact && hdr;
  const screen = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    colorMap: { value: target.texture },
    depthMap: { value: target.depthTexture },
    accent: { value: new T.Color() },
    fillLight: { value: new T.Color() },
    texel: { value: new T.Vector2() },
    inverseVP: { value: new T.Matrix4() },
    eye: { value: new T.Vector3() },
    beat: { value: 0 },
    tick: { value: 0 },
    shafts: { value: false },
  };
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      name: 'Comic ink and light',
      defines: { SAMPLES: 8 },
      uniforms,
      vertexShader,
      fragmentShader,
      depthWrite: false,
      depthTest: false,
    })
  );
  quad.frustumCulled = false;
  screen.add(quad);
  return {
    resize(w, h, mode = 'full') {
      const direct = mode === 'lite' || mode === 'economy';
      full = mode === 'full' && !compact;
      target.setSize(direct ? 1 : w, direct ? 1 : h);
      uniforms.texel.value.set(1 / w, 1 / h);
      bloom?.setSize(
        full ? Math.max(64, Math.floor(w * 0.32)) : 64,
        full ? Math.max(64, Math.floor(h * 0.32)) : 64
      );
    },
    setRole(role) {
      uniforms.accent.value.set(role.primary);
      uniforms.fillLight.value.set(role.secondary);
    },
    draw(scene, view, seconds, pulse, warm) {
      renderer.setRenderTarget(target);
      // Queue links together before the first draw asks for shader locations.
      // A late environment keeps the usual progressive loading path.
      if (cold) {
        cold = false;
        if (scene.environment) renderer.compile(scene, view);
      }
      renderer.render(scene, view);
      warm?.();
      if (bloom && full) {
        bloom.strength = 0.135 + pulse * 0.055;
        bloom.render(renderer, null, target);
      }
      // Both light shafts are inside the studio. Skip the per-pixel depth
      // integration on distant rooftops, including high overhead transfers.
      const eye = view.position;
      uniforms.shafts.value = full && Math.abs(eye.x) < 7 && Math.abs(eye.z) < 7 && eye.y < 5.5;
      if (uniforms.shafts.value) {
        uniforms.inverseVP.value.multiplyMatrices(view.matrixWorld, view.projectionMatrixInverse);
        uniforms.eye.value.copy(eye);
      }
      uniforms.beat.value = pulse;
      uniforms.tick.value = seconds;
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    },
    dispose() {
      bloom?.materialHighPassFilter.dispose();
      bloom?.dispose();
      target.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}
