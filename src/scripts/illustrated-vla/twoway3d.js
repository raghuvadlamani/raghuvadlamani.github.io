// 3D: the two-way scene (E4b). Geometry from the scene file (table frame, metres): robot base at x = -0.66, bowl at
// x = -0.28, wine bottle (4.5 cm wide, 16 cm tall) at x = -0.12, plate at x = 0.06, all on y = 0. The detours pass
// 22.5 cm beside the bottle. Paths are drawn from the scripted waypoints. The share of left and right paths and of
// failures in each mode are the measured ones (1,000 test episodes per mode, 10 training seeds).
import { THREE, stage, color, label, v3 } from './three-common.js';

const BOWL = [-0.28, 0], BOTTLE = [-0.12, 0], PLATE = [0.06, 0], OFF = 0.225, CARRY = 0.13;
const MODES = {
  demos: { name: 'Demos', left: 0.5, failL: 0, failR: 0, text: '100 scripted demos, side drawn at random, 50 left and 50 right. Both ways are right, and nothing the robot sees says which one a demo will take.' },
  flow: { name: 'Flow matching', left: 0.42, failL: 1 - 401 / 419, failR: 1 - 474 / 580, text: 'Flow matching, 10 steps, 1,000 episodes: 42% pass left, 58% right, none through the middle. Success 96% on the left route, 82% on the right. Failures (red) come after the bottle: the hand misses the plate, keeps reaching, and the forearm comes down on the bottle.' },
  reg: { name: 'Regression', left: 0.29, failL: 1 - 279 / 290, failR: 1 - 530 / 709, text: 'Regression, one answer per moment, 1,000 episodes: 29% left, 71% right, none through the middle. It does not average into the bottle. It commits to a side and keeps it. Success 96% left, 75% right.' },
  mean: { name: 'The average', left: 0, failL: 0, failR: 0, middle: true, text: 'What the textbook says regression should do: average left and right into one path straight ahead, into the bottle. It happened in 0 of 4,200 episodes, for every model.' },
};

function route(side, fail, jitter) {
  const [bx] = BOTTLE, j = () => (Math.random() - 0.5) * jitter;
  const pts = side === 0
    ? [[BOWL[0], 0, 0.03], [BOWL[0], 0, CARRY], [BOTTLE[0] - 0.02, 0, CARRY]]
    : [[BOWL[0], 0, 0.03], [BOWL[0], 0, CARRY], [bx - 0.08, side * OFF + j(), CARRY + j() / 3], [bx + 0.08, side * OFF + j(), CARRY + j() / 3],
       [PLATE[0] + j(), j(), CARRY], fail ? [PLATE[0] + 0.12 + j(), j() * 2, 0.06] : [PLATE[0], 0, 0.03]];
  return new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)), false, 'centripetal');
}

export function twoway3d(box) {
  const ctrl = document.createElement('div');
  ctrl.className = 'viz-ctrl';
  ctrl.innerHTML = Object.entries(MODES).map(([k, m]) => `<button type="button" data-m="${k}">${m.name}</button>`).join('');
  const read = document.createElement('div');
  read.className = 'viz-info';
  box.append(ctrl, read);
  const { scene, onTick } = stage(box, { height: 460, camera: [-0.95, 0.62, 0.42], target: [-0.12, 0.04, 0], fov: 34 });
  const mat = (name, extra = {}) => new THREE.MeshStandardMaterial({ color: color(name), roughness: 0.7, ...extra });
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.8), new THREE.MeshStandardMaterial({ color: 0xc8b48f, roughness: 0.9 }));
  table.position.set(-0.25, -0.01, 0);
  scene.add(table);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 32), mat('--muted'));
  base.position.copy(v3(-0.66 + 0.1, 0, 0.06));
  scene.add(base);
  const bottle = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.11, 24), mat('--c2', { roughness: 0.3 }));
  body.position.y = 0.055;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, 0.05, 16), mat('--c2', { roughness: 0.3 }));
  neck.position.y = 0.135;
  bottle.add(body, neck);
  bottle.position.copy(v3(BOTTLE[0], BOTTLE[1], 0));
  scene.add(bottle);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.012, 40), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.5 }));
  plate.position.copy(v3(PLATE[0], PLATE[1], 0.006));
  scene.add(plate);
  const bowlGeo = new THREE.SphereGeometry(0.079, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2.6);
  const bowl = new THREE.Mesh(bowlGeo, new THREE.MeshStandardMaterial({ color: 0x2b2d31, side: THREE.DoubleSide, roughness: 0.4 }));
  scene.add(bowl);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.21), mat('--fg', { roughness: 0.5 }));
  scene.add(grip);
  for (const [txt, p] of [['robot', [-0.56, 0, 0.17]], ['bottle', [BOTTLE[0], 0, 0.21]], ['plate', [PLATE[0], 0, 0.06]], ['bowl start', [BOWL[0], 0, -0.0]], ['left', [BOTTLE[0], OFF + 0.06, 0.2]], ['right', [BOTTLE[0], -OFF - 0.06, 0.2]]]) {
    const l = label(txt, { size: 0.03 });
    l.position.copy(v3(...p));
    scene.add(l);
  }
  let lines = [], curves = [], mode = 'demos', t0 = 0;
  const show = (k) => {
    mode = k;
    ctrl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === k));
    lines.forEach((l) => scene.remove(l));
    lines = [];
    curves = [];
    const m = MODES[k], n = 24;
    if (m.middle) curves.push({ c: route(0, false, 0), fail: true });
    else {
      const nl = Math.round(n * m.left);
      for (let i = 0; i < n; i++) {
        const side = i < nl ? 1 : -1, rate = side > 0 ? m.failL : m.failR, idx = side > 0 ? i : i - nl, cnt = side > 0 ? nl : n - nl;
        curves.push({ c: route(side, idx < Math.round(cnt * rate), 0.05), fail: idx < Math.round(cnt * rate) });
      }
    }
    for (const { c, fail } of curves) {
      const l = new THREE.Mesh(new THREE.TubeGeometry(c, 80, m.middle ? 0.005 : 0.0028, 6),
        new THREE.MeshStandardMaterial({ color: color(fail ? '--c2' : '--c1'), transparent: true, opacity: m.middle ? 1 : 0.55 }));
      scene.add(l);
      lines.push(l);
    }
    read.textContent = m.text;
    t0 = performance.now();
  };
  ctrl.addEventListener('click', (e) => e.target.dataset.m && show(e.target.dataset.m));
  onTick((ms) => {
    // a frame's timestamp can be slightly earlier than t0 (set by performance.now() on a click), so clamp at 0
    const dt = Math.max(0, ms - t0), per = 2600, i = Math.floor(dt / per) % curves.length, f = (dt % per) / per;
    const p = curves[i].c.getPointAt(Math.min(f * 1.1, 1));
    bowl.position.set(p.x, p.y + 0.06, p.z); // the bowl's rim sits at its centre, its bottom 7.4 cm lower
    grip.position.set(p.x, p.y + 0.09, p.z);
  });
  show('demos');
}
