// Mounts the figures of "The Illustrated VLA" and "Regression did not average" on their placeholders (each post has
// only some of them). 3D figures load three.js only when they scroll near.
import * as F from './figures.js';
import * as K from './fork.js';

const now = {
  'fig-pipeline': F.pipeline, 'fig-toy': F.toyFlow, 'fig-loss': F.loss, 'fig-e1': F.e1, 'fig-e3': F.e3, 'fig-seeds': F.seeds, 'fig-e5': F.e5, 'fig-e6': F.e6, 'fig-e7': F.e7,
  'fig-fork': K.fork, 'fig-nudge': K.nudge, 'fig-fooled': K.fooled, 'fig-subsets': K.subsets,
};
const later = {
  'fig-denoise3d': () => import('./denoise3d.js').then((m) => m.denoise3d),
  'fig-twoway3d': () => import('./twoway3d.js').then((m) => m.twoway3d),
  'fig-play': () => import('./play.js').then((m) => m.play),
};

function run(id, f, box) {
  Promise.resolve(f(box)).catch((e) => { box.textContent = `This figure did not load (${e.message}).`; console.error(e); });
}

function mount() {
  for (const [id, f] of Object.entries(now)) { const box = document.getElementById(id); if (box) run(id, f, box); }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    later[e.target.id]().then((f) => run(e.target.id, f, e.target));
  }), { rootMargin: '600px' });
  for (const id of Object.keys(later)) { const box = document.getElementById(id); if (box) io.observe(box); }
}

// Redraw the 2D charts when the colour scheme changes, so they pick up the new colours.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  for (const [id, f] of Object.entries(now)) { const box = document.getElementById(id); if (box) run(id, f, box); }
});
mount();
