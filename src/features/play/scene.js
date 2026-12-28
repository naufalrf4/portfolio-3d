import { knotPreview } from '../portfolio/reader-art.js';

export function scene() {
  return `<div class="scene">
    <div class="fallback" role="img" aria-label="An eight-sided tube woven into a three-lobed torus knot">
      ${knotPreview()}<small>Ink knot · Static view</small>
    </div>
    <canvas tabindex="0" aria-label="Rotate the knot with the left and right arrow keys"></canvas>
    <div class="controls"><small>Ink knot / Drag or use arrow keys</small><button type="button">Rotate ↻</button></div>
  </div>`;
}

// Each mount renders on demand. Context loss and route changes release the
// observers, controls and GPU resources together, leaving the ink print visible.
export async function mount(host, signal) {
  if (signal.aborted) return;
  const canvas = host.querySelector('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return;
  const T = await import('three');
  if (signal.aborted || gl.isContextLost()) {
    if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    return;
  }
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 50);
  const group = new T.Group();
  scene.add(group);
  const geometry = new T.TorusKnotGeometry(1, 0.32, 100, 8);
  const material = new T.MeshNormalMaterial({ flatShading: true });
  const knot = new T.Mesh(geometry, material);
  const edges = new T.LineSegments(
    new T.WireframeGeometry(geometry),
    new T.LineBasicMaterial({ color: 0x121018 })
  );
  group.add(knot, edges);
  const life = new AbortController();
  const options = { signal: life.signal };
  function draw() {
    if (document.hidden || life.signal.aborted) return;
    renderer.render(scene, camera);
    host.classList.add('ready');
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h || life.signal.aborted) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = 6.2 / Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    draw();
  }
  const observer = new ResizeObserver(resize);
  function dispose() {
    life.abort();
    host.classList.remove('ready');
    observer.disconnect();
    geometry.dispose();
    material.dispose();
    edges.geometry.dispose();
    edges.material.dispose();
    renderer.dispose();
    if (!gl.isContextLost()) renderer.forceContextLoss();
  }
  signal.addEventListener('abort', dispose, options);
  canvas.addEventListener('webglcontextlost', dispose, options);
  document.addEventListener('visibilitychange', resize, options);
  let pointer;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = e;
    },
    options
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!pointer || pointer.pointerId !== e.pointerId || !canvas.hasPointerCapture(e.pointerId))
        return;
      group.rotation.y += (e.clientX - pointer.clientX) * 0.013;
      group.rotation.x += (e.clientY - pointer.clientY) * 0.013;
      pointer = e;
      draw();
    },
    options
  );
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      pointer = null;
    },
    options
  );
  function rotate(delta) {
    group.rotation.y += delta;
    draw();
  }
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        rotate(e.key === 'ArrowRight' ? 0.3 : -0.3);
      }
    },
    options
  );
  host.querySelector('button').addEventListener('click', () => rotate(0.5), options);
  observer.observe(canvas);
  resize();
}
