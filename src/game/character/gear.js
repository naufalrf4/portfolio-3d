import * as T from 'three';
import { assembly } from '../environment/terminal-model.js';
import { toolGrips } from './outfits.js';

// Offsets from the palm socket to each instrument's centre. A small joint
// lets the display swivel toward the viewer without sliding out of the hand.
const anchors = [
  null,
  [-0.237, 0.031, 0.037, -0.12, 'digistar-club'],
  [-0.145, 0.087, 0.027, 0.25, 'simonair-4-hardware-sensors'],
  [0.196, 0.038, 0.021, -0.27, 'photobon-id-web-cloud-platform'],
  [0.167, 0.072, 0, 0.08, 'monevhub'],
  [0, 0, 0, 0, 'thesis-final-project-showcase'],
];
const axial = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);

export function createGear() {
  const root = new T.Group();
  const ink = new T.MeshStandardMaterial({ color: 0x141126, roughness: 0.49, metalness: 0.21 });
  const metal = new T.MeshStandardMaterial({ color: 0xb8c4d3, roughness: 0.36, metalness: 0.71 });
  const glow = new T.MeshBasicMaterial();
  const dye = new T.MeshStandardMaterial({
    roughness: 0.32,
    metalness: 0.4,
    emissiveIntensity: 0.29,
  });
  const cache = new Map();
  let selected = 0;
  function build(index) {
    const shape = assembly(root, false, true);
    const { box, disc, cable } = shape;
    const [x, y, z] = anchors[index];
    shape.group.position.set(x, y, z);
    if (index < 4) {
      const mount = [-x, -y, -z];
      shape.add(ink, new T.IcosahedronGeometry(0.032, 1), mount);
      cable(metal, 0.016, [mount, [-x * 0.83, -y, -z * 0.6], [-x * 0.66, -y * 0.89, 0]]);
      box(ink, [0.064, 0.135, 0.044], [-x * 0.78, -y, -0.012], 0.012);
      box(glow, [0.026, 0.064, 0.012], [-x * 0.78, -y, 0.014]);
    }
    if (index === 1) {
      // A miniature terminal window.
      box(ink, [0.41, 0.235, 0.027], [0, 0, 0], 0.014);
      box(dye, [0.4, 0.045, 0.014], [0, 0.086, 0.016]);
      for (let i = 0; i < 3; i++)
        disc(ink, 0.009, 0.005, [-0.171 + i * 0.029, 0.086, 0.025], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 4; i++) {
        const length = [0.19, 0.25, 0.16, 0.1][i];
        box(
          i === 2 ? dye : glow,
          [length, 0.012, 0.012],
          [-0.167 + length * 0.5 + (i % 2) * 0.026, 0.037 - i * 0.038, 0.019]
        );
      }
    } else if (index === 2) {
      // A sensor board with a shield, contacts, pin headers and USB socket.
      box(ink, [0.248, 0.32, 0.024], [0, 0, 0], 0.014);
      box(dye, [0.225, 0.3, 0.012], [0, 0, 0.014]);
      box(ink, [0.133, 0.15, 0.02], [0, 0.037, 0.036]);
      box(metal, [0.11, 0.112, 0.018], [0, 0.028, 0.051]);
      box(metal, [0.083, 0.058, 0.054], [0, -0.136, 0.04]);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          box(ink, [0.037, 0.023, 0.036], [side * 0.105, 0.122 - i * 0.03, 0.027]);
          box(metal, [0.014, 0.014, 0.025], [side * 0.105, 0.122 - i * 0.03, 0.054]);
        }
        box(glow, [0.028, 0.039, 0.02], [side * 0.061, -0.071, 0.031]);
      }
    } else if (index === 3) {
      for (let r = 0; r < 3; r++) {
        const y = (r - 1) * 0.097;
        box(ink, [0.315, 0.083, 0.162], [0, y, 0], 0.01);
        box(dye, [0.298, 0.068, 0.004], [0, y, 0.082]);
        for (let i = 0; i < 6; i++) box(ink, [0.01, 0.038, 0.004], [-0.12 + i * 0.022, y, 0.087]);
        for (let i = 0; i < 2; i++)
          disc(glow, 0.01, 0.006, [0.111 - i * 0.033, y, 0.086], [Math.PI / 2, 0, 0]);
      }
    } else if (index === 4) {
      // Connected layers, rather than a screen-space icon.
      const layers = [2, 3, 2].map((n, i) =>
        Array.from({ length: n }, (_, j) => [
          (i - 1) * 0.167,
          (j - (n - 1) * 0.5) * 0.144,
          (i % 2) * 0.07,
        ])
      );
      layers.forEach((layer, i) =>
        layer.forEach((point) => {
          shape.add(i === 1 ? glow : dye, new T.OctahedronGeometry(0.048), point);
          if (i) for (const from of layers[i - 1]) cable(metal, 0.004, [from, point]);
        })
      );
    } else {
      // A physical stylus with a rubber grip, pocket clip and printed nib.
      disc(ink, 0.027, 0.56, [0, 0, 0], [0, 0, 0]);
      disc(dye, 0.03, 0.18, [0, -0.14, 0], [0, 0, 0]);
      disc(glow, 0.029, 0.03, [0, 0.24, 0], [0, 0, 0]);
      box(metal, [0.012, 0.13, 0.011], [0.023, 0.16, 0.017]);
      for (const y of [-0.067, 0.067]) disc(metal, 0.029, 0.014, [0, y, 0], [0, 0, 0]);
      shape.add(glow, new T.ConeGeometry(0.027, 0.1, 8), [0, 0.33, 0]);
      disc(metal, 0.028, 0.044, [0, -0.276, 0], [0, 0, 0]);
    }
    shape.build();
    cache.set(index, shape.group);
  }
  return {
    root,
    setRole(role) {
      const index = role.id;
      selected = index;
      glow.color.set(role.secondary).multiplyScalar(1.65);
      dye.color.set(role.primary);
      dye.emissive.copy(dye.color);
      if (index && !cache.has(index)) build(index);
      for (const [key, part] of cache) part.visible = index === key;
    },
    hit(ray) {
      if (!selected || !root.visible || !ray.intersectObject(cache.get(selected), true).length)
        return;
      return '/projects/' + anchors[selected][4];
    },
    update(actor, state, time, pulse, reading) {
      root.visible = !!selected && !state.travelling && !reading && actor.root.visible;
      if (!root.visible) return;
      const grip = toolGrips[selected];
      const hand = actor.bones[grip.hand];
      hand.localToWorld(root.position.fromArray(grip.center));
      if (selected === 5) hand.getWorldQuaternion(root.quaternion).multiply(axial);
      else {
        root.rotation.set(
          -0.074,
          anchors[selected][3] + 0.062 * Math.sin(time * 2.6) + pulse * 0.18,
          selected === 2 ? -0.083 : 0.086
        );
        root.quaternion.premultiply(actor.root.quaternion);
      }
    },
    dispose() {
      root.traverse((node) => node.geometry?.dispose());
      for (const material of [ink, metal, glow, dye]) material.dispose();
    },
  };
}
