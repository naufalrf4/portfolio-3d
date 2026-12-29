import * as T from 'three';

// All parts in a moving section share a finish. Bake transforms and pigments
// into one indexed geometry rather than adding a mesh for each rail or light.
export function studioBatch(compact) {
  const points = [],
    normals = [],
    colors = [],
    indices = [];
  const unit = new T.BoxGeometry();
  const sources = new Set([unit]);
  const color = new T.Color();
  const normal = new T.Vector3();
  const circle = compact ? 12 : 20;
  function add(tint, shape, [x, y, z], angle = 0, [w, h, d] = [1, 1, 1]) {
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    const { position, normal: direction } = shape.attributes;
    const offset = points.length / 3;
    color.set(tint);
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) * w,
        v = position.getY(i) * h;
      points.push(x + u * cos - v * sin, y + u * sin + v * cos, z + position.getZ(i) * d);
      normal.set(direction.getX(i) / w, direction.getY(i) / h, direction.getZ(i) / d).normalize();
      normals.push(normal.x * cos - normal.y * sin, normal.x * sin + normal.y * cos, normal.z);
      colors.push(color.r, color.g, color.b);
    }
    for (const i of shape.index.array) indices.push(i + offset);
    sources.add(shape);
  }
  function box(tint, size, at, angle) {
    add(tint, unit, at, angle, size);
  }
  function beam(tint, width, [x, y], [u, v], z, depth = width) {
    box(
      tint,
      [Math.hypot(u - x, v - y), width, depth],
      [(x + u) / 2, (y + v) / 2, z],
      Math.atan2(v - y, u - x)
    );
  }
  function disc(tint, radius, at, depth = 0.08) {
    add(
      tint,
      new T.CylinderGeometry(radius, radius, depth, radius > 0.14 ? circle : 8).rotateX(
        Math.PI / 2
      ),
      at
    );
  }
  function ring(tint, radius, thickness, at, start = 0, sweep = Math.PI * 2) {
    const segments = Math.max(5, Math.ceil((circle * sweep) / Math.PI));
    add(tint, new T.TorusGeometry(radius, thickness, compact ? 4 : 6, segments, sweep), at, start);
  }
  function finish() {
    for (const shape of sources) shape.dispose();
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    return geometry;
  }
  return { box, beam, disc, ring, add, finish, compact };
}
