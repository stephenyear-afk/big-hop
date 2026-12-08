// The renderer, the scene, the sky, and the kit every model is built from (toon materials, ink outlines, shapes).
import * as THREE from 'three';
import { $, TAU, srand } from './util.js';

export let renderer;
try { renderer = new THREE.WebGLRenderer({canvas: $('c'), antialias: true, powerPreference: 'high-performance'}); }
catch (e) { $('loading').textContent = 'This device could not start WebGL, which the game needs.'; window.__bhReady = true; throw e; }
export let dpr = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(dpr);
renderer.setClearColor(0x3f86e0);
export function setDpr(v) { dpr = v; renderer.setPixelRatio(v); }

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
const HORIZON = 0xe2f2ff;
scene.fog = new THREE.Fog(HORIZON, 140, 650);
const v3 = h => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {cTop: {value: v3(0x2f6fd0)}, cMid: {value: v3(0x86c3f2)}, cBot: {value: v3(HORIZON)}},
  vertexShader: 'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cBot; varying float vY; void main(){ float h = vY; vec3 c = mix(cBot, cMid, smoothstep(-0.15, 0.25, h)); c = mix(c, cTop, smoothstep(0.25, 0.9, h)); gl_FragColor = vec4(c, 1.0); }'
}));
sky.renderOrder = -2; scene.add(sky);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(26, 48), new THREE.MeshBasicMaterial({color: 0xfffbe6, fog: false}));
sunDisc.renderOrder = -1; scene.add(sunDisc);
const SUNDIR = new THREE.Vector3(0.5, 0.42, -0.75).normalize();
scene.add(new THREE.HemisphereLight(0xe6f3ff, 0x6c8a4a, 1.8));
const sun = new THREE.DirectionalLight(0xfff1d8, 2.6); sun.position.copy(SUNDIR).multiplyScalar(60); scene.add(sun);
export function updateSky() { sky.position.copy(camera.position); sunDisc.position.copy(camera.position).addScaledVector(SUNDIR, 700); sunDisc.lookAt(camera.position); }

// ---------- materials and shapes ----------
// a three-step light ramp gives the flat cartoon shading
export const grad = new THREE.DataTexture(new Uint8Array([96, 96, 96, 255, 178, 178, 178, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const MAT = new Map();
export const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); let m = MAT.get(k); if (!m) { m = new THREE.MeshToonMaterial(Object.assign({color: c, gradientMap: grad}, o)); MAT.set(k, m); } return m; };
export const toon = (c, o) => new THREE.MeshToonMaterial(Object.assign({color: c, gradientMap: grad}, o));
// the ink outline: a slightly bigger copy of a shape drawn inside out in dark purple
export const INK = new THREE.MeshBasicMaterial({color: 0x251a38, side: THREE.BackSide});
export const decal = (color, op) => new THREE.MeshBasicMaterial({color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
export function add(parent, geo, color, p, s, line, r) {
  const m = new THREE.Mesh(geo, typeof color === 'number' ? mat(color) : color);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (s) m.scale.set(s[0], s[1], s[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  if (line) { const o = new THREE.Mesh(geo, INK); o.scale.setScalar(1 + line); m.add(o); }
  parent.add(m);
  return m;
}
export const GEO = {
  ball: new THREE.SphereGeometry(1, 20, 14), ballLo: new THREE.SphereGeometry(1, 10, 8),
  ear: new THREE.CapsuleGeometry(0.07, 0.28, 4, 10), leg: new THREE.CapsuleGeometry(0.095, 0.38, 4, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16), col: new THREE.CylinderGeometry(1, 1.07, 1, 18),
  beam: new THREE.CylinderGeometry(0.04, 0.04, 1, 6, 1, true),
  cone: new THREE.ConeGeometry(1, 1, 10), cone6: new THREE.ConeGeometry(1, 1, 6), box: new THREE.BoxGeometry(1, 1, 1),
  band: new THREE.TorusGeometry(1, 0.11, 8, 28), disc: new THREE.CircleGeometry(1, 40), ring: new THREE.RingGeometry(0.88, 1, 56),
  ico1: new THREE.IcosahedronGeometry(1, 1)
};
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const radial = stops => (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, w, w); };
export const blobTex = canvasTex(64, 64, radial([[0, 'rgba(28,18,48,.72)'], [0.55, 'rgba(28,18,48,.38)'], [1, 'rgba(28,18,48,0)']]));
export const glowTex = canvasTex(64, 64, radial([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]));
export function grassTex(rep) {
  const t = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#86c45c'; g.fillRect(0, 0, w, w);
    const cols = ['#95d168', '#78b450', '#a6da7a', '#6ea84a']; g.globalAlpha = 0.6;
    for (let i = 0; i < 1600; i++) { g.fillStyle = cols[i & 3]; g.beginPath(); g.ellipse(srand() * w, srand() * w, 1 + srand() * 2, 2.5 + srand() * 4, srand() * 3, 0, TAU); g.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}
// a soft round shadow lying on the ground
export function blob(r) { const m = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})); m.rotation.x = -Math.PI / 2; m.scale.set(r, r, 1); scene.add(m); return m; }
export const tmpCol = new THREE.Color();
const dummy = new THREE.Object3D();
// many copies of one shape in a single draw call (grass tufts, flowers, clouds)
export function instanced(geo, list, fn, material) {
  const m = new THREE.InstancedMesh(geo, material || new THREE.MeshToonMaterial({color: 0xffffff, gradientMap: grad}), list.length);
  list.forEach((it, i) => { dummy.rotation.set(0, 0, 0); const c = fn(it, dummy, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tmpCol.setHex(c)); });
  scene.add(m); return m;
}
const stoneTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#b9b2a8'; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.35; for (let i = 0; i < 500; i++) { g.fillStyle = srand() < 0.5 ? '#9d968c' : '#d3cdc4'; g.fillRect(srand() * w, srand() * h, 2 + srand() * 6, 2 + srand() * 4); }
  g.globalAlpha = 0.5; g.strokeStyle = '#8a8378'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
});
stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
// each stone piece gets its own tiling so the blocks stay about 0.6 m tall whatever its size
export const stoneM = (rx, ry) => { const t = stoneTex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return toon(0xffffff, {map: t}); };
export const soilTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#9b6b45'; g.fillRect(0, 0, w, h);
  let y = 0; while (y < h) { const bh = 6 + srand() * 16; g.fillStyle = ['#8a5c3a', '#a8774f', '#7d5233', '#b38257'][Math.floor(srand() * 4)]; g.fillRect(0, y, w, bh + 1); y += bh; }
  g.globalAlpha = 0.3; for (let i = 0; i < 300; i++) { g.fillStyle = '#5e3c24'; g.fillRect(srand() * w, srand() * h, 2, 2); }
});
soilTex.wrapS = soilTex.wrapT = THREE.RepeatWrapping; soilTex.repeat.set(10, 2);
