// Shared three.js setup: renderer sized to its box, orbit controls, theme colours, render only while visible.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { css } from './svg.js';

export { THREE };

export function stage(box, { height = 440, camera = [0.6, 0.45, 0.7], target = [0, 0, 0], fov = 40 } = {}) {
  const canvasBox = document.createElement('div');
  canvasBox.className = 'viz-3d';
  canvasBox.style.height = `${height}px`;
  box.prepend(canvasBox);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  canvasBox.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.01, 50);
  cam.position.set(...camera);
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.target.set(...target);
  controls.enableDamping = true;
  controls.enableZoom = false; // page scroll stays page scroll
  scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(1, 2, 1.5);
  scene.add(sun);
  const resize = () => {
    const w = canvasBox.clientWidth, h = canvasBox.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvasBox);
  resize();
  let visible = false, tick = () => {};
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvasBox);
  renderer.setAnimationLoop((ms) => {
    if (!visible) return;
    tick(ms);
    controls.update();
    renderer.render(scene, cam);
  });
  return { scene, cam, controls, renderer, onTick: (f) => { tick = f; } };
}

export const color = (name) => new THREE.Color(css(name) || '#888');

// A text label as a sprite (canvas texture), size in scene units.
export function label(str, { size = 0.035, colorName = '--fg' } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 48;
  g.font = `600 ${px}px system-ui, sans-serif`;
  c.width = Math.ceil(g.measureText(str).width) + 16;
  c.height = px + 16;
  g.font = `600 ${px}px system-ui, sans-serif`;
  g.fillStyle = css(colorName) || '#888';
  g.textBaseline = 'middle';
  g.fillText(str, 8, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(size * c.width / c.height, size, 1);
  return s;
}

// Robot frame (x forward, y left, z up) to three.js (y up).
export const v3 = (x, y, z) => new THREE.Vector3(x, z, -y);
