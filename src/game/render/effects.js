import * as T from 'three';

// Full-height apertures are real, world-space surfaces. The outer arc sweeps
// before the player disappears; the inner edge contracts on the new rooftop.
const aperture = `
  varying vec2 vUv;
  uniform vec3 a,b;
  uniform float dial,clock,shape;
  void main(){
    vec2 p = (vUv - .5) * 2.;
    float angle = atan(p.y,p.x);
    float sides = 3. + shape;
    float sector = 6.2831853 / sides;
    float polygon = cos(mod(angle+.5*sector + clock*.39,sector)-sector*.5);
    float facet = mix(polygon,1.,.35+.55*step(3.5,shape));
    float r = length(p)*facet;
    float edge = .29+.43*dial;
    float d = r-edge;
    float ring = 1.-smoothstep(.012,.024,abs(d));
    float fire = exp(-abs(d)*18.);
    float t = fract(angle*2.55-clock*1.3);
    float segments = (1.-smoothstep(.012,.018,abs(d-.082)))*step(.18,t);
    float ticks = step(.65,fract(angle*12.+clock))*step(.11,d)*step(d,.15);
    float inside=1.-smoothstep(-.04,.02,d);
    float vortex = fract(-r*6. + .32*sin(angle*3.-clock*6.) + clock*2.);
    vec3 field = mix(a,b,vortex)*(.15+pow(vortex,6.)*.9);
    vec3 rgb= mix(a,b,.5+.5*cos(angle*3.-clock*4.)) * (ring*2.8+fire+segments*2.1+ticks*1.2) + field*inside*dial;
    float alpha = max(max(fire,ring),max(segments,ticks)) + inside * smoothstep(.45,.94,dial);
    gl_FragColor=vec4(rgb,clamp(alpha,0.,1.)*smoothstep(.0,.28,dial));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
export function createEffects() {
  const root = new T.Group();
  const uniforms = {
    a: { value: new T.Color() },
    b: { value: new T.Color() },
    dial: { value: 0 },
    clock: { value: 0 },
    shape: { value: 0 },
  };
  const gate = new T.Mesh(
    new T.PlaneGeometry(4.32, 4.32),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader:
        'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: aperture,
    })
  );
  const rim = new T.MeshBasicMaterial({ color: 0xff493e, side: T.DoubleSide });
  const touchdown = new T.Mesh(new T.RingGeometry(0.76, 0.82, 32), rim);
  touchdown.rotation.x = -Math.PI / 2;
  const chips = new T.InstancedMesh(new T.BoxGeometry(0.04, 0.16, 0.035), rim, 34);
  chips.frustumCulled = false;
  const pen = new T.Object3D();
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.42, 0.98),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;void main(){float f=length((v-.5)*2.);gl_FragColor=vec4(.007,.003,.025,.83*(1.-smoothstep(.18,1.,f)));}',
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.order = 'YXZ';
  root.add(shadow, gate, touchdown, chips);
  return {
    root,
    setRole(role) {
      const index = role.id;
      uniforms.a.value.set(role.primary);
      uniforms.b.value.set(role.secondary);
      uniforms.shape.value = index;
      rim.color.set(role.secondary).multiplyScalar(1.8);
    },
    update(view, state, time, reduced) {
      const { x, y, z, flight, landing, falling } = state;
      const floor = falling?.floorY ?? 0;
      const contact = falling?.phase === 'impact';
      const impact = contact && !reduced && falling.impactTime < 0.39;
      const power = flight?.via === 'gate' && !reduced ? Math.sin(Math.PI * flight.t) : 0;
      // Nau's scanner can preview a valid landing without altering the arc.
      const scan = state.powerPilot === 0 && state.power > 0 && state.jumpHint?.ready;
      touchdown.visible =
        !reduced &&
        (!!scan || power > 0.08 || landing > 0.02 || (impact && falling.impactTime < 0.235));
      if (touchdown.visible && scan) {
        const { dx, dz, range } = state.jumpHint;
        touchdown.position.set(x + dx * range, 0.028, z + dz * range);
        touchdown.scale.setScalar(0.53 + 0.08 * Math.sin(state.power * Math.PI));
      } else if (touchdown.visible) {
        touchdown.position.set(x, floor + 0.028, z);
        touchdown.scale.setScalar(
          impact
            ? 0.27 + falling.impactTime * 6.37
            : flight
              ? 0.42 + power
              : 0.42 + 1.31 * (1 - landing)
        );
      }
      shadow.position.set(x, floor + 0.023, z);
      shadow.visible = !state.leap?.overGap && y - floor < 2;
      shadow.rotation.y = state.heading;
      const settling =
        contact && !reduced ? T.MathUtils.smoothstep(falling.impactTime, 0.025, 0.39) : 0;
      const shade = 1 / (1 + Math.max(0, y - floor) * 0.5);
      shadow.scale.set(shade + 0.36 * settling, shade + 1.32 * settling, 1);
      gate.visible = power > 0.005;
      chips.visible = gate.visible || impact;
      if (impact) {
        const t = falling.impactTime;
        chips.position.set(x, floor, z);
        chips.quaternion.identity();
        for (let i = 0; i < chips.count; i++) {
          const a = i * 2.4;
          const radius = 0.17 + t * (1.91 + (i % 7) * 0.62);
          const height = 0.044 + Math.max(0, t * (1.65 + (i % 5) * 0.57) - 11 * t * t);
          pen.position.set(radius * Math.cos(a), height, radius * Math.sin(a));
          pen.rotation.set(0.43 + t * 7, -a, 1.1 + i * 0.8);
          pen.scale.setScalar((1 - t / 0.39) * (0.64 + (i % 4) * 0.18));
          pen.updateMatrix();
          chips.setMatrixAt(i, pen.matrix);
        }
        chips.instanceMatrix.needsUpdate = true;
        return;
      }
      if (!gate.visible) return;
      uniforms.dial.value = power;
      uniforms.clock.value = time;
      gate.position.set(x, 1.08 + y, z);
      gate.quaternion.copy(view.quaternion);
      gate.translateZ(flight.t < 0.5 ? 0.54 : -0.56);
      chips.position.copy(gate.position);
      chips.quaternion.copy(view.quaternion);
      for (let i = 0; i < chips.count; i++) {
        const a = i * 2.4 + time * (i % 2 ? 2.1 : -1.6);
        const r = 0.35 + (1.3 + (i % 7) * 0.094) * power;
        pen.position.set(r * Math.cos(a), r * Math.sin(a), 0.17 * Math.sin(i));
        pen.rotation.set(0, 0, a - 0.36);
        pen.scale.set(0.75, power * (0.5 + (i % 4) * 0.48), 1);
        pen.updateMatrix();
        chips.setMatrixAt(i, pen.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const m of root.children) m.geometry.dispose();
      gate.material.dispose();
      chips.dispose();
      shadow.material.dispose();
      rim.dispose();
    },
  };
}
