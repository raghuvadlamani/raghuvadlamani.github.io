// Small SVG helpers for the post's 2D charts. Colours come from the site's CSS variables, so charts follow dark mode.
const NS = 'http://www.w3.org/2000/svg';

export const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function el(tag, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

export function text(parent, x, y, str, attrs = {}) {
  const t = el('text', { x, y, 'font-size': 15, ...attrs }, parent);
  t.textContent = str;
  return t;
}

export function tip(node, str) {
  el('title', {}, node).textContent = str;
  return node;
}

export function root(container, w, h, label) {
  container.replaceChildren();
  return el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': label }, container);
}

export const fmt = (v, d = 1) => (v === null || v === undefined ? '' : Number(v).toFixed(d));

// Grouped vertical bars with 95% interval whiskers.
// groups: [{ label, items: [{ label, v, lo, hi, color, note }] }], refs: [{ v, label }] dashed horizontal lines.
export function bars(container, { groups, max = 100, unit = '%', label, height = 360, refs = [], legend = [] }) {
  const W = 1000, H = height, L = 60, R = refs.length ? 190 : 20, T = legend.length ? 46 : 20, B = 54;
  const svg = root(container, W, H, label);
  const y = (v) => T + (H - T - B) * (1 - v / max);
  for (let g = 0; g <= max; g += max / 5) {
    el('line', { x1: L, x2: W - R, y1: y(g), y2: y(g), stroke: 'var(--line)' }, svg);
    text(svg, L - 10, y(g) + 5, `${g}${unit}`, { 'text-anchor': 'end', class: 'm', 'font-size': 13 });
  }
  legend.reduce((lx, l) => {
    el('rect', { x: lx, y: 12, width: 14, height: 14, rx: 3, fill: l.color }, svg);
    text(svg, lx + 22, 24, l.label, { 'font-size': 14 });
    return lx + 50 + l.label.length * 7.4;
  }, L);
  const gw = (W - L - R) / groups.length;
  groups.forEach((g, gi) => {
    const n = g.items.length, bw = Math.min(64, (gw - 24) / n), x0 = L + gi * gw + (gw - bw * n) / 2;
    g.items.forEach((it, i) => {
      const x = x0 + i * bw;
      const r = el('rect', { x: x + 3, y: y(it.v), width: bw - 6, height: y(0) - y(it.v), rx: 3, fill: it.color, opacity: 0.88 }, svg);
      tip(r, `${g.label}, ${it.label}: ${fmt(it.v)}${unit}${it.lo !== undefined ? ` (95%: ${fmt(it.lo)} to ${fmt(it.hi)})` : ''}${it.note ? `. ${it.note}` : ''}`);
      if (it.lo !== undefined) {
        const cx = x + bw / 2;
        el('line', { x1: cx, x2: cx, y1: y(it.lo), y2: y(it.hi), stroke: 'var(--fg)', 'stroke-width': 1.6 }, svg);
        el('line', { x1: cx - 6, x2: cx + 6, y1: y(it.lo), y2: y(it.lo), stroke: 'var(--fg)', 'stroke-width': 1.6 }, svg);
        el('line', { x1: cx - 6, x2: cx + 6, y1: y(it.hi), y2: y(it.hi), stroke: 'var(--fg)', 'stroke-width': 1.6 }, svg);
      }
      if (n <= 4 || bw > 40) text(svg, x + bw / 2, y(it.hi ?? it.v) - 8, fmt(it.v), { 'text-anchor': 'middle', 'font-size': 13 });
    });
    text(svg, L + gi * gw + gw / 2, H - B + 24, g.label, { 'text-anchor': 'middle', 'font-size': 15 });
    if (g.sub) text(svg, L + gi * gw + gw / 2, H - B + 43, g.sub, { 'text-anchor': 'middle', class: 'm', 'font-size': 13 });
  });
  refs.forEach((r) => {
    el('line', { x1: L, x2: W - R, y1: y(r.v), y2: y(r.v), stroke: 'var(--muted)', 'stroke-dasharray': '5 5' }, svg);
    text(svg, W - R + 8, y(r.v) + 5, r.label, { class: 'm', 'font-size': 13 });
  });
  return svg;
}

// Lines over a numeric x axis. series: [{ label, color, pts: [[x, y, lo?, hi?]], dash }]
export function lines(container, { series, xTicks, xLabel, yMax, yMin = 0, yUnit = '', yLabel, label, height = 340, logY = false, xLog = false, ends = true }) {
  const W = 1000, H = height, L = 70, R = ends ? 210 : 30, T = 20, B = 58;
  const svg = root(container, W, H, label);
  const xs = series.flatMap((s) => s.pts.map((p) => p[0]));
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const fx = xLog ? Math.log10 : (v) => v;
  const fy = logY ? Math.log10 : (v) => v;
  const x = (v) => L + (W - L - R) * (fx(v) - fx(xmin)) / (fx(xmax) - fx(xmin));
  const y = (v) => T + (H - T - B) * (1 - (fy(v) - fy(yMin)) / (fy(yMax) - fy(yMin)));
  const yt = logY ? [0.03, 0.1, 0.3, 1, 3].filter((v) => v >= yMin && v <= yMax) : Array.from({ length: 6 }, (_, i) => yMin + (yMax - yMin) * i / 5);
  yt.forEach((v) => {
    el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--line)' }, svg);
    text(svg, L - 10, y(v) + 5, `${+v.toFixed(2)}${yUnit}`, { 'text-anchor': 'end', class: 'm', 'font-size': 13 });
  });
  (xTicks || []).forEach((v) => text(svg, x(v), H - B + 22, String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','), { 'text-anchor': 'middle', class: 'm', 'font-size': 13 }));
  if (xLabel) text(svg, L + (W - L - R) / 2, H - 10, xLabel, { 'text-anchor': 'middle', 'font-size': 14 });
  if (yLabel) text(svg, 16, T + (H - T - B) / 2, yLabel, { 'text-anchor': 'middle', 'font-size': 14, transform: `rotate(-90 16 ${T + (H - T - B) / 2})` });
  series.forEach((s) => {
    if (s.pts[0].length > 2) {
      const up = s.pts.map((p) => `${x(p[0])},${y(p[3])}`), dn = s.pts.map((p) => `${x(p[0])},${y(p[2])}`).reverse();
      el('polygon', { points: [...up, ...dn].join(' '), fill: s.color, opacity: 0.13 }, svg);
    }
    el('polyline', { points: s.pts.map((p) => `${x(p[0])},${y(p[1])}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': s.width || 2.5, 'stroke-dasharray': s.dash, opacity: s.opacity ?? 1 }, svg);
    if (s.dots !== false) s.pts.forEach((p) => tip(el('circle', { cx: x(p[0]), cy: y(p[1]), r: 4.5, fill: s.color }, svg), `${s.label}: ${p[1]}${yUnit} at ${p[0]}${p.length > 2 ? ` (95%: ${p[2]} to ${p[3]})` : ''}`));
    if (ends && s.label) { const p = s.pts.at(-1); text(svg, x(p[0]) + 10, y(p[1]) + 5 + (s.nudge || 0), s.label, { fill: s.color, 'font-size': 14, 'font-weight': 600 }); }
  });
  return svg;
}
