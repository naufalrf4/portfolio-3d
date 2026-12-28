import * as T from 'three';
import { paths, stops } from '../../shared/paths.js';

// A single shell for all the spans. Local u runs across each span and v
// increases from its first landing to its second, both in metres.
function buildSpans() {
  const vertices = [],
    profiles = [],
    indices = [],
    ranges = [];
  for (const { x1, z1, x2, z2, width } of paths) {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const dx = (x2 - x1) / length,
      dz = (z2 - z1) / length,
      half = width / 2;
    const start = vertices.length / 3;
    function ring(depth, inset) {
      const r = half - inset;
      for (const [u, v] of [
        [-r, 0],
        [r, 0],
        [r, length],
        [-r, length],
      ]) {
        vertices.push(x1 - dz * u + dx * v, -depth, z1 + dx * u + dz * v);
        profiles.push(u, v, half, length);
      }
    }
    ring(0, 0);
    ring(0.067, 0);
    ring(0.18, 0.19);
    function quad(a, b, c, d) {
      indices.push(start + a, start + b, start + c, start + a, start + c, start + d);
    }
    quad(0, 1, 2, 3);
    for (const offset of [0, 4]) {
      for (let i = 0; i < 4; i++) {
        const a = offset + i,
          b = offset + ((i + 1) % 4);
        quad(b, a, a + 4, b + 4);
      }
    }
    quad(11, 10, 9, 8);
    ranges.push([start, vertices.length / 3]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('profile', new T.Float32BufferAttribute(profiles, 4));
  const direction = new T.BufferAttribute(new Float32Array(vertices.length / 3), 1);
  geometry.setAttribute('direction', direction.setUsage(T.DynamicDrawUsage));
  geometry.setIndex(indices);
  return { geometry, direction, ranges };
}

const vertexShader = `
  attribute vec4 profile;
  attribute float direction;
  varying vec4 span;
  varying vec3 travel;
  void main() {
    span=profile;
    vec4 p=modelViewMatrix*vec4(position,1.);
    travel=vec3(direction,-position.y,-p.z);
    gl_Position=projectionMatrix*p;
  }`;

const fragmentShader = `
  uniform vec3 primary, secondary;
  uniform int pilot;
  uniform float clock;
  varying vec4 span;
  varying vec3 travel;

  float repeatDist(float x,float spacing) {
    return abs(fract(x/spacing+.5)-.5)*spacing;
  }
  float line(float distanceToLine,float radius,float aa) {
    return 1.-smoothstep(radius-aa,radius+aa,abs(distanceToLine));
  }
  void main() {
    float x=span.x,u=abs(x),v=span.y,edge=span.z-u;
    float depth=travel.y, activePath=abs(travel.x);
    float along=travel.x<0.?span.w-v:v;
    vec2 pixel=max(fwidth(span.xy)*.62,vec2(.001));
    float aa=max(pixel.x,pixel.y);
    float detail=1.-smoothstep(.035,.18,aa);
    vec3 rim=mix(primary,secondary,.2+.57*activePath);
    vec3 base=vec3(.018,.021,.049)+primary*.026;
    if(depth>.00001) {
      float filament=line(depth-.035,.017,.006);
      float joint=line(repeatDist(v,.78),.024,pixel.y);
      base=base*.56+rim*(.064+filament*(.55+activePath))*(1.-joint*.78);
    } else {
      // Pilot-specific inlays, from offset ink and ice to willow and cut glass.
      float motif;
      if(pilot==0) {
        motif=line(repeatDist(v+u*.5,.73),.012,aa);
        motif+=line(edge-.235,.055,pixel.x)*step(.49,fract((v+u)*3.));
      } else if(pilot==1) {
        motif=max(line(repeatDist(v,.4),.009,pixel.y),line(repeatDist(x,.4),.009,pixel.x));
        base+=vec3(.005,.029,.048);
      } else if(pilot==2) {
        float seam=repeatDist(v,.315);
        base+=vec3(.043,.021,.003)*smoothstep(.015,.09,seam);
        motif=line(seam-.038,.012,pixel.y)+line(edge-.235,.065,pixel.x)*step(.48,fract(2.8*(v-u)));
      } else if(pilot==3) {
        motif=line(edge-.27,.018,pixel.x)+line(edge-.375,.02,pixel.x);
        motif+=line(repeatDist(v,.95),.014,pixel.y)*.5;
      } else if(pilot==4) {
        float vein=edge-.24-.097*sin(v*4.);
        motif=line(vein,.015,aa)+line(edge-.235+.096*sin(v*4.),.009,aa);
        base+=vec3(.007,.027,.01)*(.64+.36*cos(v*10.+.48*sin(x*6.)));
      } else {
        float crystal=repeatDist(v+u*.72,.89);
        motif=line(crystal,.012,aa)+line(repeatDist(v-u*.72,.89),.008,aa);
        base+=vec3(.06,.019,.014)*crystal;
      }
      base+=secondary*(.095*motif*detail);
      base+=rim*(.15*exp(-edge*9.)+(.61+.82*activePath)*line(edge-.059,.029,pixel.x));
      float end=min(v,span.w-v);
      base+=secondary*.32*line(end-.26,.026,pixel.y);
      if(activePath>.5) {
        float period=span.w/max(1.,floor(span.w/1.23));
        // Keep one complete arrow on the shortest crossing at all times.
        float drift=step(2.46,span.w)*clock*.38;
        float tip=repeatDist(along-.61*period-drift+u*.74,period);
        float arrow=line(tip,.087,aa)*(1.-smoothstep(.32,.375,u))*smoothstep(.14,.4,end);
        float sweep=.5+.5*cos((along-clock*1.45)*3.55);
        base+=rim*(.047+.09*sweep);
        base+=(vec3(.74)+rim*.82)*arrow*(.72+.63*sweep);
      }
    }
    base=mix(base,vec3(.064,.072,.14),smoothstep(12.,56.,travel.z)*.46);
    gl_FragColor=vec4(base,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Small floor marks bridge the gap between two spans on the same roof.
// The shortest route can cross a roof without passing through its centre.
function floorMarkers(compact) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, -0.13, -0.21, 0, 0.04, -0.21, 0, 0.13, 0, 0, -0.04, 0.21, 0, 0.13, 0.21, 0, 0.04],
      3
    )
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  const material = new T.MeshBasicMaterial({ transparent: true, opacity: 0.46, depthWrite: false });
  const mesh = new T.InstancedMesh(geometry, material, stops.length * 12);
  mesh.count = 0;
  mesh.frustumCulled = false;
  const frame = new T.Matrix4();
  function mark(a, b) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const count = Math.floor(Math.hypot(dx, dz) / (compact ? 1.6 : 1.35));
    frame.makeRotationY(Math.atan2(-dx, -dz));
    for (let i = 0; i < count && mesh.count < mesh.instanceMatrix.count; i++) {
      const t = (i + 0.5) / count;
      frame.setPosition(a.x + t * dx, 0.019, a.z + t * dz);
      mesh.setMatrixAt(mesh.count++, frame);
    }
  }
  return { mesh, mark };
}

export function createSkyways({ compact }) {
  const { geometry, direction, ranges } = buildSpans();
  const uniforms = {
    primary: { value: new T.Color('#ff493e') },
    secondary: { value: new T.Color('#6efff6') },
    pilot: { value: 0 },
    clock: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    // Each landing overlaps the roof by 26 cm, exactly at the collision plane.
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const root = new T.Group();
  const { mesh, mark } = floorMarkers(compact);
  mesh.visible = false;
  root.add(new T.Mesh(geometry, material), mesh);
  const previous = [];
  function guide(route, bridge) {
    // When a target changes mid-span the walker first returns to its original
    // landing. That partial span is absent from the new stop-to-stop route.
    const start = route?.[0]?.area ?? route?.[0];
    const next = route?.[1]?.area ?? route?.[1];
    const backtrack = bridge && start === bridge.from && next !== bridge.to ? 1 : 0;
    const count = (route?.length ?? 0) + backtrack;
    let changed = count !== previous.length;
    for (let i = 0; i < count; i++) {
      const node = i < backtrack ? bridge.to : route[i - backtrack];
      const id = node?.area ?? node;
      if (previous[i] !== id) changed = true;
      previous[i] = id;
    }
    if (!changed) return;
    previous.length = count;
    direction.array.fill(0);
    mesh.count = 0;
    let from = previous[0],
      point = stops[from];
    for (let i = 1; i < count; i++) {
      const to = previous[i];
      if (to === from) continue;
      const index = paths.findIndex(
        (p) => (p.from === from && p.to === to) || (p.to === from && p.from === to)
      );
      if (index < 0) {
        direction.array.fill(0);
        mesh.count = 0;
        point = null;
        break;
      }
      const path = paths[index],
        forward = path.from === from;
      direction.array.fill(forward ? 1 : -1, ...ranges[index]);
      const a = { x: path.x1, z: path.z1 },
        b = { x: path.x2, z: path.z2 };
      if (i > backtrack) mark(point, forward ? a : b);
      point = forward ? b : a;
      from = to;
    }
    if (point && count > 1) mark(point, stops[from]);
    direction.needsUpdate = true;
    mesh.visible = mesh.count > 0;
    if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    root,
    setRole(role) {
      const index = role.id;
      uniforms.pilot.value = index;
      uniforms.primary.value.set(role.primary);
      uniforms.secondary.value.set(role.secondary);
      mesh.material.color.copy(uniforms.secondary.value).lerp(new T.Color(0xffffff), 0.46);
    },
    update(state, time, reduced, route) {
      root.visible = state.paths && !state.cyber;
      if (!root.visible) return;
      uniforms.clock.value = reduced ? 0 : time;
      guide(route, state.bridge);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
