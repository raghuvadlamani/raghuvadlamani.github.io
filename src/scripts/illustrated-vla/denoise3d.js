// 3D: real denoising paths from Flick's Goal model. 24 noise draws per scene, each drawn as the hand path its chunk
// commands (sum of the 10 move commands, 5 cm per action unit), from pure noise (step 0) to the final chunk (step 10).
import { THREE, stage, color, label, v3 } from './three-common.js';

const FIG = '/figures/illustrated-vla/';

export async function denoise3d(box) {
  const data = await (await fetch(FIG + 'denoise.json')).json();
  const ctrl = document.createElement('div');
  ctrl.className = 'viz-ctrl';
  ctrl.innerHTML = `<label>Scene <select data-k="scene">${data.scenes.map((s, i) => `<option value="${i}">${s.task}</option>`).join('')}</select></label>
    <label>Denoising step <input data-k="step" type="range" min="0" max="10" step="0.02" value="0"><output>0</output></label>
    <button type="button" data-k="play">Play</button>
    <label><input data-k="one" type="checkbox"> show the 1-step answer</label>`;
  const views = document.createElement('div');
  views.className = 'viz-views';
  const read = document.createElement('div');
  read.className = 'viz-info';
  box.append(ctrl, views, read);
  const S = 0.01; // centimetres to scene units (1 unit = 1 m)
  const { scene, cam, controls, onTick } = stage(box, { height: 300, camera: [0.55, 0.35, 0.65], target: [-0.05, -0.12, -0.1] });
  const grid = new THREE.GridHelper(1.2, 24, color('--line'), color('--line'));
  grid.position.y = -0.45;
  scene.add(grid);
  const axes = [[[0.12, 0, 0], 'forward', '--c1'], [[0, 0.12, 0], 'left', '--c3'], [[0, 0, 0.12], 'up', '--c2']];
  for (const [d, name, col] of axes) {
    const dir = v3(...d).normalize();
    scene.add(new THREE.ArrowHelper(dir, new THREE.Vector3(), 0.12, color(col), 0.02, 0.012));
    const l = label(name, { size: 0.025, colorName: col });
    l.position.copy(v3(...d).multiplyScalar(1.25));
    scene.add(l);
  }
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.012, 20, 14), new THREE.MeshStandardMaterial({ color: color('--fg') }));
  scene.add(hand);
  const now = label('hand now', { size: 0.02 });
  now.position.set(0, 0.03, 0);
  scene.add(now);
  const N = 24, P = 11;
  const mkLine = (col, opacity) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P * 3), 3));
    const ln = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity }));
    scene.add(ln);
    return ln;
  };
  const paths = Array.from({ length: N }, () => mkLine(color('--c1'), 0.55));
  const tips = Array.from({ length: N }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshStandardMaterial({ color: color('--c1') }));
    scene.add(m);
    return m;
  });
  const demoMat = new THREE.MeshStandardMaterial({ color: color('--c2'), transparent: true, opacity: 0.85 });
  let demoTube = null;
  const ones = Array.from({ length: N }, () => mkLine(color('--c4'), 0.0));
  let sc = data.scenes[0], step = 0, playing = false, t0 = 0;
  const setLine = (ln, pts) => {
    const a = ln.geometry.attributes.position;
    pts.forEach((p, i) => { const v = v3(p[0] * S, p[1] * S, p[2] * S); a.setXYZ(i, v.x, v.y, v.z); });
    a.needsUpdate = true;
    ln.geometry.computeBoundingSphere();
  };
  const pickScene = (i) => {
    sc = data.scenes[i];
    views.innerHTML = `<img src="${FIG}${sc.front}" alt="front camera, ${sc.task}" width="128" height="128"><img src="${FIG}${sc.wrist}" alt="wrist camera" width="128" height="128"><span>What Flick sees at this moment (frame ${sc.frame} of the first demo). Task: <em>${sc.task}</em>.</span>`;
    if (demoTube) scene.remove(demoTube);
    const curve = new THREE.CatmullRomCurve3(sc.demo.map((p) => v3(p[0] * S, p[1] * S, p[2] * S)));
    demoTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.004, 8), demoMat);
    scene.add(demoTube);
    sc.one_step.forEach((p, k) => setLine(ones[k], p));
    // frame the final chunks and the demo: centre the view on them, distance from their size
    const box3 = new THREE.Box3().setFromPoints([new THREE.Vector3(), ...[...sc.steps[10].flat(), ...sc.demo].map((p) => v3(p[0] * S, p[1] * S, p[2] * S))]);
    const centre = box3.getCenter(new THREE.Vector3()), size = Math.max(box3.getSize(new THREE.Vector3()).length(), 0.15);
    controls.target.copy(centre);
    cam.position.copy(centre).add(new THREE.Vector3(0.75, 0.5, 0.9).normalize().multiplyScalar(size * 1.9));
    grid.position.y = box3.min.y - 0.03;
    grid.position.x = centre.x;
    grid.position.z = centre.z;
    update();
  };
  const update = () => {
    const k = Math.min(Math.floor(step), 9), f = step - k;
    for (let n = 0; n < N; n++) {
      const a = sc.steps[k][n], b = sc.steps[Math.min(k + 1, 10)][n];
      const pts = a.map((p, i) => p.map((v, j) => v + (b[i][j] - v) * f));
      setLine(paths[n], pts);
      const e = pts.at(-1);
      tips[n].position.copy(v3(e[0] * S, e[1] * S, e[2] * S));
    }
    const ends = sc.steps[10].map((p) => p.at(-1));
    const mean = [0, 1, 2].map((j) => ends.reduce((s, e) => s + e[j], 0) / ends.length);
    const d = sc.demo.at(-1);
    ctrl.querySelector('output').textContent = step.toFixed(step % 1 ? 1 : 0);
    read.innerHTML = step < 10
      ? `Step ${step.toFixed(1)} of 10. Blue: 24 chunks being denoised from different random noise. Orange tube: what the human demo did next. At step 0 each blue line is pure noise, a random walk.`
      : `Done. The 24 chunks end ${sc.spread_cm} cm apart on average, after a commanded motion of about ${Math.hypot(...d).toFixed(0)} cm. Their average end point is ${Math.hypot(mean[0] - d[0], mean[1] - d[1], mean[2] - d[2]).toFixed(1)} cm from the demo's. The gripper command averages ${sc.gripper[0] > 0 ? 'close' : 'open'} (${sc.gripper[0]}).`;
  };
  ctrl.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k === 'scene') pickScene(+e.target.value);
    if (k === 'step') { step = +e.target.value; playing = false; update(); }
    if (k === 'one') ones.forEach((l) => { l.material.opacity = e.target.checked ? 0.8 : 0; });
  });
  ctrl.querySelector('[data-k=play]').addEventListener('click', () => { playing = true; t0 = performance.now(); step = 0; });
  // Autoplay on a loop once the figure is half in view, so readers who never touch a control still see noise become a
  // motion. Stops looping when the reader drags the slider. With reduced motion, show the finished answer instead.
  let auto = !matchMedia('(prefers-reduced-motion: reduce)').matches, restartAt = 0;
  ctrl.querySelector('[data-k=step]').addEventListener('pointerdown', () => { auto = false; });
  if (auto) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      playing = true; t0 = performance.now(); step = 0;
    }, { threshold: 0.5 });
    io.observe(box);
  }
  onTick((ms) => {
    if (playing) {
      step = Math.min(10, (ms - t0) / 400);
      ctrl.querySelector('[data-k=step]').value = step;
      update();
      if (step >= 10) { playing = false; restartAt = auto ? ms + 2500 : 0; }
    } else if (auto && restartAt && ms > restartAt) {
      restartAt = 0; playing = true; t0 = ms; step = 0;
    }
    hand.position.set(0, 0, 0);
  });
  pickScene(0);
  if (!auto) { step = 10; ctrl.querySelector('[data-k=step]').value = 10; update(); }
}
