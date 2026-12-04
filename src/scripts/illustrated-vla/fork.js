// Figures for "Regression did not average": the open-loop probe at the fork, and what 3 seeds would have said.
// Data from the experiment's probe files (fork.json) and the per-seed success counts.
import { css, el, text, tip, root, lines, bars, fmt } from './svg.js';

const FIG = '/figures/illustrated-vla/';
const C = () => ({ flow: css('--c1'), reg: css('--c4'), muted: css('--muted'), mark: css('--c2') });
let data = null;
const load = async () => (data ??= await (await fetch(FIG + 'fork.json')).json());

// At the fork: what each model commands sideways at the last moment before the hand turns.
export async function fork(box) {
  const d = (await load()).fork, c = C();
  const W = 1000, H = 330, L = 200, R = 40, T = 46, B = 56;
  const svg = root(box, W, H, `Sideways motion commanded at the fork. Regression: ${d.reg_10plus} of 100 models-and-scenes command 10 cm or more to one side, ${d.reg_under5} under 5 cm. Flow matching samples: ${d.flow_under5}% under 5 cm.`);
  const x = (v) => L + (W - L - R) * (v + 24) / 48;
  for (let v = -20; v <= 20; v += 5) {
    el('line', { x1: x(v), x2: x(v), y1: T - 6, y2: H - B, stroke: 'var(--line)' }, svg);
    text(svg, x(v), H - B + 22, `${v > 0 ? '+' : ''}${v}`, { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  }
  text(svg, x(-d.demo_cm), T - 16, 'right detour', { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  text(svg, x(d.demo_cm), T - 16, 'left detour', { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  for (const v of [-d.demo_cm, d.demo_cm]) el('line', { x1: x(v), x2: x(v), y1: T - 8, y2: H - B, stroke: 'var(--muted)', 'stroke-dasharray': '4 4' }, svg);
  // the textbook's prediction for regression: the average of the two detours
  el('line', { x1: x(0), x2: x(0), y1: T - 8, y2: H - B, stroke: c.mark, 'stroke-width': 2.5 }, svg);
  text(svg, x(0), T - 16, 'average (textbook)', { 'text-anchor': 'middle', fill: c.mark, 'font-size': 13, 'font-weight': 600 });
  const rowH = (H - T - B) / 2, y1 = T + rowH * 0.5, y2 = T + rowH * 1.5;
  text(svg, L - 14, y1 + 5, 'Regression', { 'text-anchor': 'end', 'font-size': 15 });
  text(svg, L - 14, y1 + 23, '100 models × scenes', { 'text-anchor': 'end', class: 'm', 'font-size': 12 });
  text(svg, L - 14, y2 + 5, 'Flow matching', { 'text-anchor': 'end', 'font-size': 15 });
  text(svg, L - 14, y2 + 23, '1,600 samples', { 'text-anchor': 'end', class: 'm', 'font-size': 12 });
  // regression: one dot per model and scene, stacked in 1 cm columns, spaced so the tallest column fits its row
  const col = (v) => Math.round(v), tallest = Math.max(...Object.values(d.reg.reduce((m, v) => ({ ...m, [col(v)]: (m[col(v)] || 0) + 1 }), {})));
  const gap = Math.min(7.5, (rowH - 8) / tallest), stack = {};
  d.reg.forEach((v) => {
    const n = (stack[col(v)] = (stack[col(v)] || 0) + 1);
    tip(el('circle', { cx: x(v), cy: y1 + 32 - (n - 0.5) * gap, r: Math.min(3.4, gap / 2 + 0.6), fill: c.reg, opacity: 0.9 }, svg), `${fmt(v)} cm`);
  });
  // flow matching: histogram of samples
  const max = Math.max(...d.flow_counts);
  d.flow_counts.forEach((n, i) => {
    const a = d.flow_bins[i], b = d.flow_bins[i + 1];
    tip(el('rect', { x: x(a) + 1, width: x(b) - x(a) - 2, y: y2 + 32 - (n / max) * (rowH - 18), height: (n / max) * (rowH - 18), fill: c.flow, opacity: 0.85, rx: 2 }, svg), `${a} to ${b} cm: ${n} samples`);
  });
  text(svg, L + (W - L - R) / 2, H - 10, 'sideways motion the next 5 actions command, cm (+ is the robot\'s left)', { 'text-anchor': 'middle', 'font-size': 14 });
}

// The nudge: share of models heading left against how far the hand has already moved sideways.
export async function nudge(box) {
  const d = (await load()).nudge, c = C();
  const pts = d.filter((p) => p.mm > -25 && p.mm < 25);
  lines(box, {
    label: 'Share heading left against how far the hand has moved sideways. Both heads flip from mostly right to mostly left within about 1 cm.',
    xTicks: [-20, -10, 0, 10, 20], xLabel: 'how far the hand has already moved sideways, mm (+ is left)', yMin: 0, yMax: 100, yUnit: '%', yLabel: 'heading left',
    series: [
      { label: 'Regression', color: c.reg, pts: pts.map((p) => [p.mm, p.reg_left]) },
      { label: 'Flow matching', color: c.flow, pts: pts.map((p) => [p.mm, p.flow_left]), nudge: -14 },
    ],
  });
}

// How 3 seeds fooled me: episode intervals at 3 seeds against seed intervals at 10.
export function fooled(box) {
  const c = C();
  bars(box, {
    label: 'At 3 seeds with intervals over episodes, flow matching 88.0 against regression 64.0, intervals apart. At 10 seeds with intervals over seeds, 87.5 against 80.9, intervals overlapping.',
    max: 100, height: 340, legend: [{ label: 'Flow matching, 10 steps', color: c.flow }, { label: 'Regression', color: c.reg }],
    groups: [
      { label: '3 seeds, 300 episodes', sub: 'interval over episodes (Wilson)', items: [
        { label: 'Flow matching', v: 88.0, lo: 83.8, hi: 91.2, color: c.flow }, { label: 'Regression', v: 64.0, lo: 58.4, hi: 69.2, color: c.reg }] },
      { label: '10 seeds, 1,000 episodes', sub: 'interval over seeds (t)', items: [
        { label: 'Flow matching', v: 87.5, lo: 82.3, hi: 92.7, color: c.flow }, { label: 'Regression', v: 80.9, lo: 67.2, hi: 94.6, color: c.reg }] },
    ],
  });
}

// Every way to pick 3 of the 10 seeds, and the gap each pick would have reported.
export async function subsets(box) {
  const g = (await load()).subsets, c = C();
  const W = 1000, H = 300, L = 60, R = 30, T = 30, B = 56, lo = -15, hi = 35, step = 2.5;
  const svg = root(box, W, H, `The flow-minus-regression gap for all ${g.length} ways to pick 3 of 10 seeds: from ${g[0]} to ${g.at(-1)} points.`);
  const x = (v) => L + (W - L - R) * (v - lo) / (hi - lo);
  const counts = [];
  for (let a = lo; a < hi; a += step) counts.push([a, g.filter((v) => v >= a && v < a + step).length]);
  const max = Math.max(...counts.map((k) => k[1]));
  const y = (n) => H - B - (H - T - B) * n / max;
  for (let v = lo; v <= hi; v += 5) {
    el('line', { x1: x(v), x2: x(v), y1: T, y2: H - B, stroke: 'var(--line)' }, svg);
    text(svg, x(v), H - B + 22, `${v > 0 ? '+' : ''}${v}`, { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  }
  counts.forEach(([a, n]) => tip(el('rect', { x: x(a) + 1, y: y(n), width: x(a + step) - x(a) - 2, height: H - B - y(n), rx: 2, fill: a + step <= 0 ? c.reg : c.flow, opacity: 0.8 }, svg), `${a} to ${a + step} points: ${n} of ${g.length} picks`));
  const mark = (v, label, dy) => {
    el('line', { x1: x(v), x2: x(v), y1: T - 4, y2: H - B, stroke: 'var(--fg)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
    text(svg, x(v) + 6, T + dy, label, { 'font-size': 13, 'font-weight': 600 });
  };
  mark(24, 'my first 3 seeds: +24', 10);
  mark(6.6, 'all 10: +6.6', 10);
  text(svg, L + (W - L - R) / 2, H - 10, 'flow matching minus regression, points of success, for each of the 120 ways to pick 3 of the 10 seeds', { 'text-anchor': 'middle', 'font-size': 14 });
}
