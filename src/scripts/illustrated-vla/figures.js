// The post's 2D figures. Every number here is copied from the experiment's result files (exp-005, Gates 1 to 3).
import { el, text, tip, root, bars, lines, fmt, css } from './svg.js';

const C = () => ({ flick: css('--c1'), blind: css('--c2'), oracle: css('--c3'), reg: css('--c4'), muted: css('--muted') });
const FIG = '/figures/illustrated-vla/';

// ---------- 1. The pipeline: one decision, clickable stages ----------
const STAGES = [
  { id: 'cams', title: 'Two cameras', body: 'A front camera and a wrist camera, 256 by 256 pixels each. The robot looks once per decision. Here that is every 5 actions, a quarter of a second at 20 actions per second.' },
  { id: 'text', title: 'Sentence and state', body: 'The instruction ("put the bowl on the plate") and the robot\'s own state written as text. Like pi0.5, each of the 8 state numbers is scaled to -1 to 1 and cut into 256 bins, so the state becomes 8 small integers in the prompt.' },
  { id: 'eyes', title: 'Eyes: SmolVLM-256M, frozen', body: 'A pretrained vision-language model reads both views and the prompt. Each view becomes one 512 px tile and 64 image tokens, so a moment is about 186 tokens of 576 numbers each. Flick never trains these weights. It only reads their last layer. 89 ms on an L4, 144 ms on a Mac GPU.' },
  { id: 'cache', title: 'Prefix cache', body: 'Each of the hands\' 6 layers turns the 186 tokens into keys and values once per decision. Every denoising step reuses them. On an L4 this saves 6%, in a browser on 8 threads 55%.' },
  { id: 'hands', title: 'Hands: action expert, 23.4M', body: 'A small transformer (6 layers, width 384) starts from random noise shaped like the answer, 10 actions by 7 numbers, and removes the noise in N steps. Every step asks the same question: from here, which way is the clean chunk? Time enters each layer through adaRMS, the way pi0.5 does it.' },
  { id: 'chunk', title: 'Action chunk', body: '10 future actions, each 7 numbers: a small move of the hand (3), a small turn (3), and the gripper (1, open or close). The robot runs the first 5, then looks again.' },
];

export function pipeline(box) {
  const W = 1000, H = 350, svg = root(box, W, H, 'One Flick decision: two camera views, the sentence and the state go into the frozen eyes, their tokens are cached, the hands remove noise in steps to produce a chunk of 10 actions, the robot runs 5 and looks again.');
  const info = document.createElement('div');
  info.className = 'viz-info';
  box.appendChild(info);
  const c = C();
  const node = (id, x, y, w, h, label, sub, color) => {
    const g = el('g', { class: 'viz-node', 'data-id': id, tabindex: 0, role: 'button' }, svg);
    el('rect', { x, y, width: w, height: h, rx: 10, fill: 'var(--bg)', stroke: color, 'stroke-width': 2.2 }, g);
    text(g, x + w / 2, y + h / 2 - (sub ? 4 : -5), label, { 'text-anchor': 'middle', 'font-weight': 650, 'font-size': 16 });
    if (sub) text(g, x + w / 2, y + h / 2 + 17, sub, { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
    return g;
  };
  // inputs
  const cams = el('g', { class: 'viz-node', 'data-id': 'cams', tabindex: 0, role: 'button' }, svg);
  el('image', { href: FIG + 'task0_t40_front.png', x: 20, y: 30, width: 92, height: 92 }, cams);
  el('image', { href: FIG + 'task0_t40_wrist.png', x: 118, y: 30, width: 92, height: 92 }, cams);
  el('rect', { x: 16, y: 26, width: 198, height: 100, rx: 8, fill: 'none', stroke: c.flick, 'stroke-width': 2 }, cams);
  text(cams, 115, 145, 'front and wrist, 256 px', { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  node('text', 16, 172, 198, 70, 'Sentence + state', '"put the bowl on the plate"', c.flick);
  node('eyes', 275, 70, 170, 120, 'Eyes', 'SmolVLM-256M, frozen', c.oracle);
  text(svg, 360, 214, '~186 tokens x 576', { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  node('cache', 495, 95, 120, 70, 'Cache', 'keys, values', c.muted);
  node('hands', 665, 70, 160, 120, 'Hands', '23.4M, N steps', c.blind);
  node('chunk', 865, 95, 120, 70, 'Chunk', '10 x 7', c.reg);
  const arrow = (d, anim) => {
    const p = el('path', { d, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.8, 'marker-end': 'url(#ivla-arrow)' }, svg);
    if (anim) {
      const dot = el('circle', { r: 5, fill: anim }, svg);
      el('animateMotion', { dur: '2.4s', repeatCount: 'indefinite', path: d }, dot);
    }
    return p;
  };
  const defs = el('defs', {}, svg);
  const m = el('marker', { id: 'ivla-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
  el('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--muted)' }, m);
  arrow('M214,76 C245,76 245,110 275,110', c.flick);
  arrow('M214,207 C245,207 245,150 275,150', c.flick);
  arrow('M445,130 L495,130', c.oracle);
  arrow('M615,130 L665,130', c.muted);
  arrow('M825,130 L865,130', c.blind);
  // the denoising loop on the hands
  arrow('M705,70 C705,22 785,22 785,70', c.blind);
  text(svg, 745, 18, 'repeat N times (N = 1 to 10)', { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  // execute and look again: new pictures and a new state go back in. The sentence stays the same, so the loop feeds
  // both input boxes from the left, not the sentence box alone.
  svg.setAttribute('viewBox', `-40 0 ${W + 40} ${H}`);
  el('path', { d: 'M925,165 L925,280 Q925,300 905,300 L-6,300 Q-26,300 -26,280 L-26,96 Q-26,76 -6,76', fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.8 }, svg);
  arrow('M-6,76 L16,76', null);
  arrow('M-26,207 L16,207', null);
  text(svg, 470, 322, 'the robot runs 5 of the 10 actions (0.25 s), then takes new pictures and a new state', { 'text-anchor': 'middle', class: 'm', 'font-size': 14 });
  const show = (id) => {
    const s = STAGES.find((v) => v.id === id);
    info.innerHTML = `<strong>${s.title}.</strong> ${s.body}`;
    svg.querySelectorAll('.viz-node').forEach((n) => n.classList.toggle('on', n.dataset.id === id));
  };
  svg.querySelectorAll('.viz-node').forEach((n) => {
    n.addEventListener('click', () => show(n.dataset.id));
    n.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && show(n.dataset.id));
  });
  show('eyes');
}

// ---------- 2. Toy flow matching: two valid ways, exact math ----------
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function gauss(r) { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
// Best possible velocity for data at +1 or -1 (spread s), noise N(0, 1), x_t = t * noise + (1 - t) * data.
function velocity(x, t, s = 0.08) {
  const V = t * t + (1 - t) * (1 - t) * s * s;
  let num = 0, den = 0;
  for (const m of [-1, 1]) {
    const d = x - (1 - t) * m, w = Math.exp(-d * d / (2 * V));
    num += w * ((t - (1 - t) * s * s) * d / V - m);
    den += w;
  }
  return num / den;
}

export function toyFlow(box) {
  const ctrl = document.createElement('div');
  ctrl.className = 'viz-ctrl';
  ctrl.innerHTML = `<label>Hands <select data-k="mode"><option value="flow">flow matching</option><option value="reg">regression (one answer)</option></select></label>
    <label>Denoising steps <select data-k="steps"><option>1</option><option>2</option><option>5</option><option selected>10</option><option>50</option></select></label>
    <button type="button" data-k="again">New noise</button><span class="viz-read"></span>`;
  const host = document.createElement('div');
  box.append(ctrl, host);
  let seed = 7;
  const draw = () => {
    const mode = ctrl.querySelector('[data-k=mode]').value, steps = +ctrl.querySelector('[data-k=steps]').value;
    const W = 1000, H = 360, L = 40, R = 150, T = 20, B = 40, c = C();
    const svg = root(host, W, H, 'Toy flow matching: samples start as noise on the left and move right toward two valid ways, left and right of a bottle. Regression sends every sample to the middle.');
    const X = (t) => L + (W - L - R) * (1 - t), Y = (v) => T + (H - T - B) * (0.5 - v / 5);
    el('line', { x1: L, x2: W - R, y1: Y(0), y2: Y(0), stroke: 'var(--line)', 'stroke-dasharray': '4 6' }, svg);
    el('rect', { x: W - R - 4, y: Y(0.35), width: 26, height: Y(-0.35) - Y(0.35), rx: 6, fill: c.blind, opacity: 0.85 }, svg);
    text(svg, W - R + 30, Y(0) + 5, 'bottle', { fill: c.blind, 'font-size': 14 });
    text(svg, W - R + 30, Y(1) + 5, 'way 1 (left)', { class: 'm', 'font-size': 14 });
    text(svg, W - R + 30, Y(-1) + 5, 'way 2 (right)', { class: 'm', 'font-size': 14 });
    text(svg, L, H - 12, 'noise (t = 1)', { class: 'm', 'font-size': 13 });
    text(svg, W - R, H - 12, 'answer (t = 0)', { class: 'm', 'font-size': 13, 'text-anchor': 'end' });
    const r = rng(seed), n = 60;
    let left = 0, right = 0, mid = 0;
    for (let i = 0; i < n; i++) {
      let x = gauss(r) * 1.0, t = 1;
      const pts = [[X(1), Y(x)]];
      if (mode === 'reg') { x = 0; pts.push([X(0), Y(x)]); }
      else for (let k = 0; k < steps; k++) { x -= velocity(x, t) / steps; t -= 1 / steps; pts.push([X(Math.max(t, 0)), Y(x)]); }
      const where = Math.abs(x) < 0.4 ? 'mid' : x > 0 ? 'left' : 'right';
      where === 'mid' ? mid++ : where === 'left' ? left++ : right++;
      el('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: where === 'mid' ? c.blind : c.flick, 'stroke-width': 1.4, opacity: 0.55 }, svg);
      el('circle', { cx: pts.at(-1)[0], cy: pts.at(-1)[1], r: 3.2, fill: where === 'mid' ? c.blind : c.flick }, svg);
    }
    ctrl.querySelector('.viz-read').textContent = `left ${left}, right ${right}, into the bottle ${mid} of ${n}`;
  };
  ctrl.addEventListener('change', draw);
  ctrl.querySelector('[data-k=again]').addEventListener('click', () => { seed = (seed * 31 + 11) >>> 0; draw(); });
  draw();
}

// ---------- 3. Training loss ----------
export async function loss(box) {
  const d = await (await fetch(FIG + 'loss.json')).json();
  const c = C(), col = { d10: c.reg, d25: c.oracle, d50: c.flick };
  const series = Object.entries(d).map(([k, pts]) => {
    const [dn, s] = k.split('_');
    return { label: s === 's0' ? `${dn.slice(1)} demos per task` : '', color: col[dn], pts: pts.map((p) => [p[0], Math.max(p[1], 0.03)]), dots: false, width: 1.8, opacity: s === 's0' ? 1 : 0.5, nudge: dn === 'd25' ? 12 : dn === 'd10' ? -4 : 0 };
  });
  lines(box, { series, xTicks: [1, 5000, 10000, 15000, 20000], xLabel: 'training step (batch of 64 moments)', yMin: 0.03, yMax: 3, logY: true, yLabel: 'flow-matching loss', label: 'Training loss of the Goal models falls from about 2.5 to under 0.1, three seeds per demo count.' });
}

// ---------- 4. E1 ----------
export function e1(box) {
  const c = C();
  const rows = [
    ['Spatial', [39.3, 34.0, 45.0], [62.7, 57.1, 67.9], [74.0, 68.8, 78.6]],
    ['Object', [16.0, 12.3, 20.6], [32.3, 27.3, 37.8], [45.0, 39.5, 50.7]],
    ['Goal', [62.3, 56.7, 67.6], [79.7, 74.8, 83.8], [81.7, 76.9, 85.6]],
    ['Long', [14.3, 10.8, 18.8], [30.0, 25.1, 35.4], [46.7, 41.1, 52.3]],
    ['Average', [33.0, 30.4, 35.7], [51.2, 48.3, 54.0], [61.8, 59.1, 64.5]],
  ];
  const cols = [c.reg, c.oracle, c.flick], names = ['10 demos', '25 demos', '50 demos'];
  bars(box, {
    label: 'Flick success on the four LIBERO suites at 10, 25 and 50 demos per task, with 95% intervals. Average 61.8% at 50.',
    legend: names.map((n, i) => ({ label: `${n} per task`, color: cols[i] })),
    groups: rows.map(([g, ...v]) => ({ label: g, items: v.map((x, i) => ({ label: names[i], v: x[0], lo: x[1], hi: x[2], color: cols[i] })) })),
    refs: [{ v: 96.85, label: 'pi0.5 (reported)' }, { v: 87.3, label: 'SmolVLA (reported)' }, { v: 76.5, label: 'OpenVLA (reported)' }],
  });
}

// ---------- 5. E3: what the camera buys ----------
export function e3(box) {
  const c = C(), it = (label, v, lo, hi, color) => ({ label, v, lo, hi, color });
  bars(box, {
    label: 'Blind, Flick and Oracle on Goal and Spatial with 95% intervals. On Goal all three overlap. On Spatial Flick sits between Blind and Oracle.',
    legend: [{ label: 'Blind: state + task id', color: c.blind }, { label: 'Flick: cameras + sentence', color: c.flick }, { label: 'Oracle: exact object poses', color: c.oracle }],
    groups: [
      { label: 'Goal', items: [it('Blind', 85.3, 80.9, 88.9, c.blind), it('Flick', 81.7, 76.9, 85.6, c.flick), it('Oracle', 87.0, 82.7, 90.3, c.oracle)] },
      { label: 'Spatial', items: [it('Blind', 69.7, 64.2, 74.6, c.blind), it('Flick', 74.0, 68.8, 78.6, c.flick), it('Oracle', 80.0, 75.1, 84.1, c.oracle)] },
    ],
    height: 330,
  });
}

// ---------- 6. E4b per seed ----------
export function seeds(box) {
  const c = C();
  const rows = [
    { label: 'Flow matching, 10 steps', color: c.flick, s: [80, 95, 89, 78, 97, 85, 79, 85, 90, 97], m: 87.5, lo: 82.3, hi: 92.7 },
    { label: 'Flow matching, 1 step', color: c.oracle, s: [65, 97, 79, 59, 95, 90, 71, 83, 96, 96], m: 83.1, lo: 73.0, hi: 93.2 },
    { label: 'Regression', color: c.reg, s: [67, 34, 91, 95, 79, 79, 93, 80, 94, 97], m: 80.9, lo: 67.2, hi: 94.6 },
  ];
  const W = 1000, H = 300, L = 230, R = 170, T = 30, B = 50;
  const svg = root(box, W, H, 'Success per training seed on the two-way scene, 10 seeds per row, 100 episodes per seed. Means 87.5, 83.1 and 80.9 with overlapping intervals.');
  const x = (v) => L + (W - L - R) * (v - 30) / 70;
  for (let v = 30; v <= 100; v += 10) {
    el('line', { x1: x(v), x2: x(v), y1: T - 10, y2: H - B, stroke: 'var(--line)' }, svg);
    text(svg, x(v), H - B + 22, `${v}%`, { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  }
  const rh = (H - T - B) / rows.length;
  rows.forEach((r, i) => {
    const yc = T + rh * i + rh / 2;
    text(svg, L - 14, yc + 5, r.label, { 'text-anchor': 'end', 'font-size': 15 });
    el('rect', { x: x(r.lo), y: yc - 13, width: x(r.hi) - x(r.lo), height: 26, rx: 6, fill: r.color, opacity: 0.16 }, svg);
    el('line', { x1: x(r.m), x2: x(r.m), y1: yc - 17, y2: yc + 17, stroke: r.color, 'stroke-width': 3 }, svg);
    r.s.forEach((v, k) => tip(el('circle', { cx: x(v), cy: yc + ((k % 3) - 1) * 6, r: 6, fill: r.color, opacity: 0.85, stroke: 'var(--bg)', 'stroke-width': 1.5 }, svg), `seed ${k}: ${v}%`));
    text(svg, x(100) + 14, yc + 5, `${r.m} (${r.lo} to ${r.hi})`, { 'font-size': 13, fill: r.color });
  });
  text(svg, L + (W - L - R) / 2, H - 8, 'success per training seed (100 test episodes each). Band: 95% interval across the 10 seeds', { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
}

// ---------- 7. E5: steps against success and time ----------
export function e5(box) {
  const c = C();
  const tabs = document.createElement('div');
  tabs.className = 'viz-ctrl';
  tabs.innerHTML = '<button type="button" data-v="succ" class="on">Success</button><button type="button" data-v="ms">Milliseconds for the hands</button>';
  const host = document.createElement('div');
  box.append(tabs, host);
  const draw = (v) => {
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    if (v === 'succ') lines(host, {
      label: 'Success against denoising steps is flat on Goal and Spatial.', xTicks: [1, 2, 5, 10], xLabel: 'denoising steps at inference (trained for 10)', yMin: 50, yMax: 100, yUnit: '%',
      series: [
        { label: 'Goal', color: c.flick, pts: [[1, 81.0, 76.2, 85.0], [2, 80.3, 75.5, 84.4], [5, 82.3, 77.6, 86.2], [10, 81.7, 76.9, 85.6]] },
        { label: 'Spatial', color: c.oracle, pts: [[1, 74.7, 69.5, 79.3], [2, 75.3, 70.2, 79.9], [5, 74.3, 69.1, 78.9], [10, 74.0, 68.8, 78.6]] },
      ] });
    else lines(host, {
      label: 'Milliseconds for the hands against denoising steps on six runtimes. The L4 in eager PyTorch is the slowest.', xTicks: [1, 2, 5, 10], xLabel: 'denoising steps', yMax: 80, yUnit: ' ms',
      series: [
        { label: 'L4, PyTorch', color: c.blind, pts: [[1, 9.0], [2, 15.5], [5, 34.7], [10, 67.3]] },
        { label: 'Chrome, WebGPU', color: c.reg, pts: [[1, 4.3], [2, 7.7], [5, 18.2], [10, 35.7]], nudge: -4 },
        { label: 'Mac GPU, PyTorch', color: c.muted, pts: [[1, 4.1], [2, 6.9], [5, 15.0], [10, 28.4]], nudge: -2 },
        { label: 'Chrome, 8 threads', color: c.flick, pts: [[1, 4.9], [2, 7.1], [5, 13.1], [10, 22.4]], nudge: 2 },
        { label: 'Native ONNX, 8 thr.', color: c.oracle, pts: [[1, 2.5], [2, 3.7], [5, 8.4], [10, 13.5]], nudge: 4 },
      ] });
  };
  tabs.addEventListener('click', (e) => e.target.dataset.v && draw(e.target.dataset.v));
  draw('succ');
}

// ---------- 8. E6: how often to look again ----------
export function e6(box) {
  const c = C();
  const host1 = document.createElement('div'), host2 = document.createElement('div');
  box.append(host1, host2);
  lines(host1, {
    label: 'Without a fix, success falls as the robot looks more often. Chunk 10.', height: 300, xTicks: [1, 2, 5, 10], xLabel: 'actions run per look (chunk of 10, no fix)', yMin: 50, yMax: 100, yUnit: '%',
    series: [
      { label: 'Goal', color: c.flick, pts: [[1, 71.0, 65.6, 75.8], [2, 79.0, 74.0, 83.2], [5, 81.3, 76.5, 85.3], [10, 85.0, 80.5, 88.6]] },
      { label: 'Spatial', color: c.oracle, pts: [[1, 70.3, 64.9, 75.2], [2, 71.7, 66.3, 76.5], [5, 74.0, 68.8, 78.6], [10, 78.7, 73.7, 82.9]] },
    ] });
  const it = (label, v, lo, hi, color, note) => ({ label, v, lo, hi, color, note });
  bars(host2, {
    label: 'Three ways to join chunks. ACT averaging at every step is best on both suites.', height: 320,
    legend: [{ label: 'none, run 5 per look', color: c.muted }, { label: 'ACT averaging, look every step', color: c.flick }, { label: 'real-time chunking, run 5', color: c.oracle }],
    groups: [
      { label: 'Goal', items: [it('none', 81.3, 76.5, 85.3, c.muted, 'jerk 0.103'), it('ACT averaging', 88.0, 83.8, 91.2, c.flick, 'jerk 0.031'), it('real-time chunking', 87.0, 82.7, 90.3, c.oracle, 'jerk 0.071')] },
      { label: 'Spatial', items: [it('none', 74.0, 68.8, 78.6, c.muted, 'jerk 0.124'), it('ACT averaging', 83.7, 79.1, 87.4, c.flick, 'jerk 0.035'), it('real-time chunking', 75.7, 70.5, 80.2, c.oracle, 'jerk 0.084')] },
      { label: 'Two-way scene', sub: '3 seeds', items: [it('none', 88.0, 83.8, 91.2, c.muted), it('ACT averaging', 97.0, 94.4, 98.4, c.flick), it('real-time chunking', 93.3, 89.9, 95.6, c.oracle)] },
    ],
  });
}

// ---------- 9. E7: where the time of one decision goes ----------
export function e7(box) {
  const c = C();
  const ctrl = document.createElement('div');
  ctrl.className = 'viz-ctrl';
  ctrl.innerHTML = '<button type="button" data-s="1">Hands at 1 step</button><button type="button" data-s="10" class="on">Hands at 10 steps</button>';
  const host = document.createElement('div');
  box.append(ctrl, host);
  const rows = [
    { label: 'L4, PyTorch bf16', eyes: [[89.3, 'eyes (not split)']], h1: 9.0, h10: 67.3 },
    { label: 'Mac GPU, PyTorch', eyes: [[74.6, 'preprocessing'], [69.6, 'eyes model']], h1: 4.1, h10: 28.4 },
    { label: 'Mac CPU, PyTorch', eyes: [[74.7, 'preprocessing'], [252.0, 'eyes model']], h1: 4.2, h10: 29.8 },
    { label: 'Chrome, WebGPU fp16', eyes: [[265.7, 'preprocessing'], [142.6, 'eyes model']], h1: 4.9, h10: 22.4 },
    { label: 'Chrome, WebAssembly', eyes: [[277.7, 'preprocessing'], [1355.2, 'eyes model']], h1: 4.9, h10: 22.4 },
  ];
  const draw = (s) => {
    ctrl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.s === String(s)));
    const W = 1000, H = 330, L = 200, R = 40, T = 46, B = 40, MAX = 700;
    const svg = root(host, W, H, 'Milliseconds per decision split into image preprocessing, the eyes model and the hands, on five platforms.');
    const x = (v) => L + (W - L - R) * Math.min(v, MAX) / MAX;
    const colors = { 'eyes (not split)': c.oracle, preprocessing: c.reg, 'eyes model': c.oracle, hands: c.blind };
    [['preprocessing (CPU, resize and prompt)', c.reg], ['eyes model', c.oracle], ['hands', c.blind]].reduce((lx, [n, col]) => {
      el('rect', { x: lx, y: 12, width: 14, height: 14, rx: 3, fill: col }, svg);
      text(svg, lx + 22, 24, n, { 'font-size': 14 });
      return lx + 50 + n.length * 7.4;
    }, L);
    for (let v = 0; v <= MAX; v += 100) {
      el('line', { x1: x(v), x2: x(v), y1: T, y2: H - B, stroke: 'var(--line)' }, svg);
      text(svg, x(v), H - B + 20, `${v} ms`, { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
    }
    const rh = (H - T - B) / rows.length;
    rows.forEach((r, i) => {
      const y0 = T + rh * i + 8, h = rh - 16;
      text(svg, L - 12, y0 + h / 2 + 5, r.label, { 'text-anchor': 'end', 'font-size': 14 });
      let acc = 0;
      for (const [v, n] of [...r.eyes, [s === 1 ? r.h1 : r.h10, 'hands']]) {
        const w = x(acc + v) - x(acc);
        if (w > 0) tip(el('rect', { x: x(acc), y: y0, width: w, height: h, fill: colors[n], opacity: n === 'eyes (not split)' ? 0.55 : 0.88 }, svg), `${r.label}, ${n}: ${fmt(v)} ms`);
        acc += v;
      }
      const label = `${fmt(acc, 0)} ms`;
      text(svg, Math.min(x(acc), W - R) + (acc > MAX ? -8 : 8), y0 + h / 2 + 5, acc > MAX ? `${label} (cut)` : label, { 'font-size': 13, 'text-anchor': acc > MAX ? 'end' : 'start', 'font-weight': 600, fill: acc > MAX ? 'var(--bg)' : 'var(--fg)' });
    });
  };
  ctrl.addEventListener('click', (e) => e.target.dataset.s && draw(+e.target.dataset.s));
  draw(10);
}
