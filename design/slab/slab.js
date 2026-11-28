// Adam slab, plain clay model for shape review and as structure input for image models.
// Units are millimetres. Dimensions from PLAN.md: 280 w x 170 h x 90 d.
import * as THREE from '../../new-direction/vendor/three.module.js';

const Q = new URLSearchParams(location.search);
const W = +(Q.get('w') || 280), H = +(Q.get('h') || 170), D = +(Q.get('d') || 90);
const TAG = Q.get('tag') || 'plan';
const FRAME = 6;          // top and side frame thickness
const BEVEL = 1.2;        // edge softening
const PLINTH = 5;         // recessed base that lifts the slab
const RECESS = 0.6;       // fabric sits just behind the frame face

const RES = [2048, 1536];
const BG = 0xefeeeb;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(RES[0], RES[1], false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);

// materials: tones differ only so the parts read apart
const mFrame = new THREE.MeshStandardMaterial({ color: 0xe6e3de, roughness: 0.45 });
const mFabric = new THREE.MeshStandardMaterial({ color: 0xb9b6b0, roughness: 1 });
const mDark = new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.8 });
const mPlinth = new THREE.MeshStandardMaterial({ color: 0x7a7874, roughness: 0.7 });
const mLight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.6 });
const mDot = new THREE.MeshStandardMaterial({ color: 0xf6f5f2, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.15 });

const slab = new THREE.Group();
slab.position.y = PLINTH;
scene.add(slab);

function cast(m) { m.castShadow = true; m.receiveShadow = true; return m; }

// frame: one U piece (top + both sides), open at the bottom, extruded front to back
{
  const b = BEVEL, r = 3;
  const x0 = -W / 2 + b, x1 = W / 2 - b, y1 = H - b, ix = W / 2 - FRAME + b, iy = H - FRAME + b;
  const s = new THREE.Shape();
  s.moveTo(x0, 0);
  s.lineTo(x0, y1 - r); s.quadraticCurveTo(x0, y1, x0 + r, y1);
  s.lineTo(x1 - r, y1); s.quadraticCurveTo(x1, y1, x1, y1 - r);
  s.lineTo(x1, 0); s.lineTo(ix, 0); s.lineTo(ix, iy); s.lineTo(-ix, iy); s.lineTo(-ix, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: D - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 12 });
  g.translate(0, 0, -(D - 2 * b) / 2);
  slab.add(cast(new THREE.Mesh(g, mFrame)));
}

// body: fabric front, frame-coloured back, dark underside
{
  const w = W - 2 * FRAME, h = H - FRAME, d = D - RECESS - 0.4;
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, D / 2 - RECESS - d / 2);
  // BoxGeometry groups: +x, -x, +y, -y, +z (front), -z (back)
  slab.add(cast(new THREE.Mesh(g, [mFrame, mFrame, mFrame, mDark, mFabric, mFrame])));
}

// four microphone holes in the top, one near each corner
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.5, 24), mDark);
  m.position.set(sx * (W / 2 - 16), H + 0.02, sz * (D / 2 - 14));
  slab.add(m);
}

// light line along the bottom of the front
{
  const m = new THREE.Mesh(new THREE.BoxGeometry(56, 1.6, 0.5), mLight);
  m.position.set(0, 9, D / 2 - RECESS + 0.25);
  slab.add(m);
}

// light-sensor dot, top right of the fabric
{
  const m = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), mDot);
  m.position.set(W / 2 - FRAME - 16, H - FRAME - 14, D / 2 - RECESS + 0.05);
  slab.add(m);
}

// back: sensor vent slot near the top, cable notch at the bottom centre
{
  const v = new THREE.Mesh(new THREE.BoxGeometry(48, 2, 0.6), mDark);
  v.position.set(0, H - 16, -D / 2 - 0.1);
  slab.add(v);
  const n = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 0.6), mDark);
  n.position.set(0, 3.5, -D / 2 - 0.1);
  slab.add(n);
}

// recessed plinth
{
  const m = new THREE.Mesh(new THREE.BoxGeometry(W - 30, PLINTH, D - 20), mPlinth);
  m.position.y = PLINTH / 2;
  scene.add(cast(m));
}

// seamless floor that only shows shadow
{
  const g = new THREE.PlaneGeometry(8000, 8000);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShadowMaterial({ opacity: 0.18 }));
  m.receiveShadow = true;
  scene.add(m);
}

// soft studio light: big key from front-left above, gentle fill, faint rim
scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d5cd, 1.25));
{
  const k = new THREE.DirectionalLight(0xffffff, 2.1);
  k.position.set(-380, 950, 520);
  k.castShadow = true;
  k.shadow.mapSize.set(4096, 4096);
  Object.assign(k.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400, near: 10, far: 2500 });
  k.shadow.radius = 14; k.shadow.blurSamples = 25; k.shadow.bias = -0.0004;
  scene.add(k);
  const f = new THREE.DirectionalLight(0xffffff, 0.55);
  f.position.set(650, 200, 350);
  scene.add(f);
  const r = new THREE.DirectionalLight(0xffffff, 0.7);
  r.position.set(100, 400, -700);
  scene.add(r);
}

const camera = new THREE.PerspectiveCamera(20, RES[0] / RES[1], 10, 6000);

// fixed views: direction from target, distance, target
const VIEWS = {
  hero:   { dir: [-0.55, 0.30, 0.78], dist: 1150, target: [0, 85, 0] },
  front:  { dir: [0, 0.06, 1],        dist: 1150, target: [0, 88, 0] },
  top:    { dir: [0.40, 0.62, 0.68],  dist: 1350, target: [0, 60, 0] },
  side:   { dir: [1, 0.10, 0.04],     dist: 1150, target: [0, 85, 0] },
  back:   { dir: [0.6, 0.32, -0.74],  dist: 1150, target: [0, 85, 0] },
  detail: { dir: [-0.55, 0.28, 0.79], dist: 560,  target: [-W / 2 + 50, 40, D / 2 - 20] },
};

function show(name) {
  const v = VIEWS[name];
  const d = new THREE.Vector3(...v.dir).normalize().multiplyScalar(v.dist);
  const t = new THREE.Vector3(...v.target);
  camera.position.copy(t).add(d);
  camera.lookAt(t);
  renderer.render(scene, camera);
}

async function save(name) {
  show(name);
  const url = renderer.domElement.toDataURL('image/png');
  const r = await fetch('/save?name=clay-' + TAG + '-' + name, { method: 'POST', body: url });
  return name + ':' + r.status;
}

window.renderAll = async () => {
  const out = [];
  for (const n of Object.keys(VIEWS)) out.push(await save(n));
  show('hero');
  return out;
};

const bar = document.getElementById('bar');
for (const n of Object.keys(VIEWS)) {
  const b = document.createElement('button');
  b.textContent = n; b.onclick = () => show(n);
  bar.appendChild(b);
}
show('hero');
