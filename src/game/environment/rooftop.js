// The mirror uses the reflected camera, then perturbs its projection in world space.
// Keeping the tile pattern on the roof makes it stay put during an orbit.
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const mirror = {
  name: 'Rain on the roof',
  uniforms: {
    ...Reflector.ReflectorShader.uniforms,
    primary: { value: new T.Color() },
    secondary: { value: new T.Color() },
    runner: { value: new T.Vector2() },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec3 world;
    void main() {
      projected = textureMatrix * vec4(position,1.);
      world = (modelMatrix * vec4(position,1.)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 primary, secondary;
    uniform vec2 runner;
    varying vec4 projected;
    varying vec3 world;

    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx)*.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 cell=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
                 mix(hash(cell+vec2(0,1)),hash(cell+vec2(1)),f.x),f.y);
    }

    void main(){
      vec2 p=world.xz;
      vec2 uv=projected.xy/projected.w;
      vec2 sampleWidth=fwidth(p);
      float grit=mix(noise(p*vec2(17.,57.)),.5,smoothstep(.017,.052,sampleWidth.y));
      float fine=mix(noise(p*vec2(65.,180.)),.5,smoothstep(.004,.017,sampleWidth.y));
      // Small pools retain a crisp silhouette. Break up the drier reflections
      // with directional grain and fade subpixel ripples at grazing angles.
      float wet=smoothstep(.39,.61,noise(p*vec2(1.1,1.93))*.78+grit*.17+fine*.11);
      vec2 warp=vec2(grit-.5,fine-.5)*vec2(.006,.022)*(1.23-1.02*wet);
      vec3 refl=texture2D(tDiffuse,uv+warp).rgb;
      float fresnel=pow(1.-abs(normalize(cameraPosition-world).y),3.);
      vec2 edge=abs(fract(p*vec2(.47,.82)+.5)-.5);
      float joint=smoothstep(.486,.499,max(edge.x,edge.y));
      vec3 pavement=vec3(.016,.018,.038)*(.52+grit+fine*.27)*(1.-.52*wet);
      vec3 surface=pavement+refl*(.104+.46*wet+.14*fresnel);
      // Cyan door posts and warm desk light spread into the wet tile.
      vec2 post=vec2(abs(p.x)-1.71,p.y+4.74);
      vec2 desk=p-vec2(-4.1,-1.82);
      float gloss=(.25+.52*wet+grit*.46);
      surface+=secondary*.39*gloss*exp(-dot(post*vec2(3.1,.68),post));
      surface+=vec3(.13,.055,.017)*gloss*exp(-dot(desk,desk)*.79);
      surface*=1.-joint*.81;
      float tape=1.-smoothstep(.055,.069,abs(abs(p.x)-2.6));
      float stripe=smoothstep(.4,.46,fract((p.y+p.x)*3.5));
      surface=mix(surface,secondary*.46,tape*stripe*grit);
      surface+=primary*.2*exp(-abs(p.y+3.94)*16.);
      float ao=exp(-dot(p-runner,p-runner)*3.);
      surface*=1.-ao*.72;
      gl_FragColor=vec4(surface,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function createRooftop({ compact, hdr }) {
  const size = compact ? 256 : 512;
  const root = new Reflector(new T.PlaneGeometry(11, 9), {
    shader: mirror,
    textureWidth: size,
    textureHeight: size,
    multisample: 0,
    clipBias: 0.002,
  });
  if (!hdr) root.getRenderTarget().texture.type = T.UnsignedByteType;
  root.position.set(0, -0.012, -0.3);
  root.rotation.x = -Math.PI / 2;
  const uniforms = root.material.uniforms;
  return {
    root,
    setRole(role) {
      uniforms.primary.value.set(role.primary);
      uniforms.secondary.value.set(role.secondary);
    },
    update(state) {
      uniforms.runner.value.set(state.x, state.z);
    },
    dispose() {
      root.geometry.dispose();
      root.dispose();
    },
  };
}
