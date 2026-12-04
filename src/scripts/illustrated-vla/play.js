// Playground: both trained heads run in the browser (onnxruntime-web, WebAssembly, CPU) on the moments around the
// fork. The eyes' output for each moment is precomputed (float16 tokens), so the page needs no VLM and no GPU.
// Paths: where the bowl is sent by the 5 commanded moves the robot would execute (5 cm per action unit), drawn from
// the centre of the bowl's rim.
import { THREE, stage, color, label } from './three-common.js';

const DIR = '/figures/regression-commits/play/';
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const TABLE_Z = 0.9; // table top in the simulator's frame, metres
const SAMPLES = 16;

// scene frame (x forward, y left, z up, metres) to three.js (y up), relative to the table top
const w3 = (p) => new THREE.Vector3(p[0], p[2] - TABLE_Z, -p[1]);

function half(buf) {
  // float16 to float32
  const h = new Uint16Array(buf), f = new Float32Array(h.length);
  for (let i = 0; i < h.length; i++) {
    const s = h[i] >> 15 ? -1 : 1, e = (h[i] >> 10) & 31, m = h[i] & 1023;
    f[i] = e === 0 ? s * 2 ** -14 * (m / 1024) : e === 31 ? (m ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + m / 1024);
  }
  return f;
}

function randn() {
  const u = 1 - Math.random(), v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function play(box) {
  const intro = document.createElement('div');
  intro.className = 'viz-ctrl';
  intro.innerHTML = '<button type="button" data-k="load">Load the playground (about 60 MB, runs on your CPU)</button>';
  const status = document.createElement('div');
  status.className = 'viz-info';
  status.textContent = 'Both trained heads run in this page. Nothing is sent anywhere.';
  box.append(intro, status);
  intro.querySelector('button').addEventListener('click', () => start(box, intro, status).catch((e) => {
    status.textContent = `The playground did not load (${e.message}).`;
    console.error(e);
  }), { once: true });
}

async function start(box, intro, status) {
  intro.querySelector('button').disabled = true;
  status.textContent = 'Loading the runtime and both heads...';
  const ort = await import(/* @vite-ignore */ `${ORT}ort.wasm.min.mjs`);
  ort.env.wasm.wasmPaths = ORT;
  ort.env.wasm.numThreads = 1; // threads need cross-origin isolation, which this site does not have
  const meta = await (await fetch(DIR + 'meta.json')).json();
  const heads = {};
  for (const name of ['regression', 'flow']) {
    heads[name] = {
      kv: await ort.InferenceSession.create(`${DIR}${name}/prefix_kv.int8.onnx`),
      step: await ort.InferenceSession.create(`${DIR}${name}/denoise_step.int8.onnx`),
      ...meta.heads[name],
    };
  }
  intro.remove();
  const H = meta.horizon, D = 7, S = meta.pos_scale;

  async function chunks(head, tok, n, steps) {
    const feeds = await head.kv.run({ prefix: tok });
    const kv = Object.fromEntries(head.kv_names.map((k) => [k, feeds[k]]));
    const out = [];
    for (let s = 0; s < n; s++) {
      let x;
      if (head.head === 'regression') {
        const r = await head.step.run({ x_t: new ort.Tensor('float32', new Float32Array(H * D), [1, H, D]), t: new ort.Tensor('float32', new Float32Array([0]), [1]), ...kv });
        x = r.velocity.data;
      } else {
        x = Float32Array.from({ length: H * D }, randn);
        let t = 1;
        for (let k = 0; k < steps; k++) {
          const v = (await head.step.run({ x_t: new ort.Tensor('float32', x, [1, H, D]), t: new ort.Tensor('float32', new Float32Array([t]), [1]), ...kv })).velocity.data;
          for (let i = 0; i < x.length; i++) x[i] -= v[i] / steps;
          t -= 1 / steps;
        }
      }
      out.push(Array.from({ length: H }, (_, i) => Array.from({ length: D }, (_, j) => x[i * D + j] * head.std[j] + head.mean[j])));
    }
    return out;
  }

  // controls
  const ctrl = document.createElement('div');
  ctrl.className = 'viz-ctrl';
  const seeds = meta.scenes.map((s) => s.seed);
  const T = [-6, -3, -1, 0, 1, 2, 4, 8];
  ctrl.innerHTML = `<label>Scene <select data-k="scene">${seeds.map((s, i) => `<option value="${s}">${'ABCD'[i]}</option>`).join('')}</select></label>
    <label>Moment <input data-k="t" type="range" min="0" max="${T.length - 1}" step="1" value="2"><output></output></label>
    <label>Turning <select data-k="run"><option value="left">left</option><option value="right">right</option></select></label>
    <label>Steps <select data-k="steps"><option>1</option><option>2</option><option>5</option><option selected>10</option></select></label>
    <button type="button" data-k="again">Sample again</button>`;
  const views = document.createElement('div');
  views.className = 'viz-views';
  const read = document.createElement('div');
  read.className = 'viz-info';
  box.append(ctrl, views, read);
  status.remove();

  // the 3D scene
  const { scene } = stage(box, { height: 440, camera: [-0.66, 0.7, 0.0], target: [-0.08, 0.02, 0], fov: 40 }) // above and behind the robot, left on the left;
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.7), new THREE.MeshStandardMaterial({ color: 0xc8b48f, roughness: 0.9 }));
  table.position.set(-0.15, -0.01, 0);
  scene.add(table);
  const glass = new THREE.MeshStandardMaterial({ color: color('--c2'), roughness: 0.3 });
  const bottle = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.11, 24), glass);
  body.position.y = 0.055;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, 0.05, 16), glass);
  neck.position.y = 0.135;
  bottle.add(body, neck);
  scene.add(bottle);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.012, 40), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.5 }));
  scene.add(plate);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.079, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2.6),
    new THREE.MeshStandardMaterial({ color: 0x2b2d31, side: THREE.DoubleSide, roughness: 0.4, transparent: true, opacity: 0.35, depthWrite: false }));
  scene.add(bowl);
  for (const [txt, p] of [['left', [-0.12, 0.25, 1.1]], ['right', [-0.12, -0.25, 1.1]]]) {
    const l = label(txt, { size: 0.03 });
    l.position.copy(w3(p));
    scene.add(l);
  }
  let drawn = [];
  const line = (pts, col, opacity, width) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, width, 6),
      new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity }));
    scene.add(m);
    drawn.push(m);
  };
  const path = (start, moves) => {
    // moves are in the scene frame (x, y, z), summed into an offset and converted to three.js at each point
    const pts = [start.clone()], cur = [0, 0, 0];
    for (const a of moves.slice(0, meta.execute)) {
      for (let j = 0; j < 3; j++) cur[j] += a[j] * S;
      pts.push(start.clone().add(new THREE.Vector3(cur[0], cur[2], -cur[1])));
    }
    return pts;
  };

  let busy = false;
  async function update() {
    if (busy) return;
    busy = true;
    const seed = +ctrl.querySelector('[data-k=scene]').value, t = T[+ctrl.querySelector('[data-k=t]').value];
    const runSel = ctrl.querySelector('[data-k=run]');
    runSel.disabled = t < 0;
    const run = t < 0 ? 'both' : runSel.value, steps = +ctrl.querySelector('[data-k=steps]').value;
    const m = meta.moments.find((q) => q.scene === seed && q.t === t && q.run === run);
    ctrl.querySelector('output').textContent = t < 0 ? `${-t} step${t === -1 ? '' : 's'} before the turn` : `${t} step${t === 1 ? '' : 's'} into the turn`;
    views.innerHTML = `<img src="${DIR}${m.front}" alt="front camera" width="128" height="128"><img src="${DIR}${m.wrist}" alt="wrist camera" width="128" height="128"><span>What both models see. The hand has moved ${Math.abs(m.offset_mm).toFixed(0)} mm ${m.offset_mm > 0.5 ? 'left' : m.offset_mm < -0.5 ? 'right' : ''} since the two runs split.</span>`;
    read.textContent = 'Running both heads in your browser...';
    bottle.position.copy(w3([m.bottle[0], m.bottle[1], TABLE_Z]));
    plate.position.copy(w3([m.plate[0], m.plate[1], TABLE_Z + 0.006]));
    const b = w3(m.bowl).add(new THREE.Vector3(0, 0.06, 0)); // the rim sits about 6 cm above the bowl's origin
    bowl.position.copy(b);
    drawn.forEach((d) => scene.remove(d));
    drawn = [];
    const tok = new ort.Tensor('float32', half(await (await fetch(DIR + m.file)).arrayBuffer()), [1, m.tokens, meta.prefix_dim]);
    const t0 = performance.now();
    const [reg] = await chunks(heads.regression, tok, 1, steps);
    const flow = await chunks(heads.flow, tok, SAMPLES, steps);
    const ms = performance.now() - t0;
    line(path(b, m.demo), color('--c3'), 0.9, 0.003);
    flow.forEach((c) => line(path(b, c), color('--c1'), 0.55, 0.0022));
    line(path(b, reg), color('--c4'), 1, 0.0045);
    const side = (c) => c.slice(0, meta.execute).reduce((s, a) => s + a[1], 0) * S * 100; // cm, + is left
    const r = side(reg), f = flow.map(side);
    const nl = f.filter((v) => v > 5).length, nr = f.filter((v) => v < -5).length;
    read.innerHTML = `<b style="color:var(--c4)">Regression</b>: ${Math.abs(r).toFixed(1)} cm ${r > 0 ? 'left' : 'right'} over the next ${meta.execute} moves. `
      + `<b style="color:var(--c1)">Flow matching</b> (${SAMPLES} samples, ${steps} step${steps > 1 ? 's' : ''}): ${nl} left, ${nr} right, ${SAMPLES - nl - nr} within 5 cm of straight. `
      + `<b style="color:var(--c3)">Green</b>: what the ${t < 0 ? 'left-turning ' : ''}demo did next. ${ms.toFixed(0)} ms on your CPU.`;
    busy = false;
  }
  ctrl.addEventListener('input', update);
  ctrl.querySelector('[data-k=again]').addEventListener('click', update);
  await update();
}
