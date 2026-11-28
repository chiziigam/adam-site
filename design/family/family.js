// Adam as a family: one main speaker plus small pieces around the home.
// Every piece shares the same three things: the light line, the mute button, and the materials.
// Units are millimetres. Sketch-level model for shape and family review, not a product spec.
import * as THREE from '../../new-direction/vendor/three.module.js';

const Q = new URLSearchParams(location.search);
const WAY = Q.get('colour') || 'sand';
const RES = Q.get('portrait') ? [1536, 2048] : [2048, 1536];

const COLOURWAYS = {
  sand:     { fabric: 0xcfc2ab, wood: 0xc08f5e, base: 0x8a7a66 },
  charcoal: { fabric: 0x4b4a48, wood: 0x5a4130, base: 0x2e2c2a },
  chalk:    { fabric: 0xe9e5dc, wood: 0xdcc39c, base: 0xb9b2a6 },
};
const C = COLOURWAYS[WAY] || COLOURWAYS.sand;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(RES[0], RES[1], false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xece8e1);

// ---------- procedural textures ----------
function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// tight plain weave, used as a bump map
const weave = canvasTex(512, (g, s) => {
  const n = 64, p = s / n;
  g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const over = (i + j) % 2 === 0;
    const v = 110 + Math.random() * 40;
    g.fillStyle = `rgb(${v},${v},${v})`;
    if (over) g.fillRect(i * p + 0.5, j * p + 1.5, p - 1, p - 3);
    else g.fillRect(i * p + 1.5, j * p + 0.5, p - 3, p - 1);
  }
});
// straight fine grain, used as a colour map multiplied by the wood tone
const grain = canvasTex(1024, (g, s) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * s, a = 0.04 + Math.random() * 0.1, w = 0.5 + Math.random() * 2.5;
    g.strokeStyle = `rgba(80,50,25,${a})`; g.lineWidth = w;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= s; x += 64) g.lineTo(x, y + Math.sin(x / 140 + i) * 2.5);
    g.stroke();
  }
});
function tex(base, rx, ry) { const t = base.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; }

// ---------- shared materials ----------
const PERIOD = 30; // mm per fabric tile
function fabricMat(rx = 1 / PERIOD, ry = 1 / PERIOD) {
  return new THREE.MeshStandardMaterial({ color: C.fabric, roughness: 1, bumpMap: tex(weave, rx, ry), bumpScale: 1.2 });
}
function woodMat(rx = 1 / 220, ry = 1 / 220) {
  const m = tex(grain, rx, ry); m.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ color: C.wood, map: m, roughness: 0.55 });
}
const mBase = new THREE.MeshStandardMaterial({ color: C.base, roughness: 0.7 });
const mLight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e6, emissiveIntensity: 2.2, side: THREE.DoubleSide });
const mMute = new THREE.MeshStandardMaterial({ color: C.base, roughness: 0.5 }); // tone-on-tone, never looks like an on button
const MUTED = !!Q.get('muted'), LISTEN = Q.get('touch') === 'glow' || !!Q.get('listen');
const mSeam = MUTED ? new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xd9673f, emissiveIntensity: 2.0 })
  : LISTEN ? new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1de, emissiveIntensity: 2.2 })
  : new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.9 });
const mWall = new THREE.MeshStandardMaterial({ color: 0xf0ece5, roughness: 0.95 });

function cast(m) { m.castShadow = true; m.receiveShadow = true; return m; }

function rrect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// a vertical block from a plan-view footprint (w across, d deep), from y0 up by h
function prism(w, d, r, h, mats, bevel = 1, holes = []) {
  const shape = rrect(w - 2 * bevel, d - 2 * bevel, Math.max(r - bevel, 0.5));
  for (const o of holes) shape.holes.push(new THREE.Path().absarc(o.x, -o.z, o.r + bevel, 0, Math.PI * 2, true));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: h - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24,
  });
  g.translate(0, 0, bevel);
  g.rotateX(-Math.PI / 2); // extrusion now runs up the y axis; footprint y becomes -z
  return cast(new THREE.Mesh(g, mats));
}

// the shared signature parts
function lightLine(len) { return new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, 0.5), mLight); }
function curvedLight(radius, len) {
  const t = len / radius;
  return new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.3, radius + 0.3, 1.6, 48, 1, true, -t / 2, t), mLight);
}
function muteButton() {
  const m = cast(new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1.4, 32), mMute));
  return m;
}

const pieces = {};

// 1. MAIN SPEAKER: soft lozenge footprint, fabric wrap, oak top, quiet dark base
{
  const g = new THREE.Group(), W = 230, Dp = 112, R = 46, BASE = 6, BODY = 118, TOP = 10;
  const base = prism(W - 16, Dp - 16, R - 8, BASE, mBase); g.add(base);
  const body = prism(W, Dp, R, BODY, [woodMat(), fabricMat()]); body.position.y = BASE; g.add(body);
  const DX = W / 2 - 54, DZ = 6, DR = 20; // touch dish position and radius
  const GAP = 3; // light seam between fabric body and wood top
  const seam = prism(W - 4, Dp - 4, R - 2, GAP, mSeam, 0.5); seam.castShadow = false; seam.position.y = BASE + BODY; g.add(seam);
  const top = prism(W, Dp, R, TOP, [woodMat(), woodMat()], 1.5, [{ x: DX, z: DZ, r: DR }]); top.position.y = BASE + BODY + GAP; g.add(top);
  const l = new THREE.Mesh(new THREE.BoxGeometry(44, 1.6, 0.5), MUTED ? mSeam : mLight); l.position.set(0, BASE + 14, Dp / 2 + 0.3); g.add(l);
  // mute: small tone-on-tone button set into the back edge of the wood top
  const b = cast(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 1.2, 32), mMute));
  b.rotation.x = Math.PI / 2; b.position.set(W / 2 - 50, BASE + BODY + GAP + TOP / 2, -Dp / 2 - 0.4); g.add(b);
  // TOUCH DISH carved into the wood top: circle a finger round it for volume, tap the middle to play or pause.
  // NFC sits under the dish, so you also lay your phone here. No moving parts.
  // ?touch=glow shows it in use: a ring of light round the rim shows the volume.
  {
    const glow = Q.get('touch') === 'glow', TOPY = BASE + BODY + GAP + TOP, DEPTH = 2.6;
    const pts = [];
    for (let i = 0; i <= 24; i++) { const r = (DR + 1.6) * i / 24; pts.push(new THREE.Vector2(r, -DEPTH * (1 - Math.min(1, (r / DR) ** 2)))); }
    const bowlMat = woodMat(1 / 60, 1 / 60); bowlMat.side = THREE.DoubleSide; bowlMat.color.multiplyScalar(0.93);
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), bowlMat);
    bowl.receiveShadow = true; bowl.position.set(DX, TOPY, DZ); g.add(bowl);
    const eng = canvasTex(1024, (c, n) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.strokeStyle = '#fff'; c.lineCap = 'round';
      const cx = n / 2, k = n / 2 / (DR + 8); // px per mm
      c.lineWidth = 0.45 * k;
      for (let i = 0; i < 40; i++) {
        const a = i / 40 * Math.PI * 2, r0 = (DR + 3) * k, r1 = (DR + (i % 5 ? 4.6 : 6)) * k;
        c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cx + Math.sin(a) * r1); c.stroke();
      }
    });
    const engM = new THREE.MeshStandardMaterial({ color: 0x2a1d12, transparent: true, alphaMap: eng, opacity: glow ? 0.25 : 0.55, depthWrite: false });
    const ep = new THREE.Mesh(new THREE.PlaneGeometry(2 * (DR + 8), 2 * (DR + 8)), engM);
    ep.rotation.x = -Math.PI / 2; ep.position.set(DX, TOPY + 0.05, DZ); g.add(ep);
    const pp = canvasTex(256, (c, n) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(n * 0.22, n * 0.28); c.lineTo(n * 0.52, n * 0.5); c.lineTo(n * 0.22, n * 0.72); c.fill();
      c.fillRect(n * 0.6, n * 0.28, n * 0.07, n * 0.44); c.fillRect(n * 0.74, n * 0.28, n * 0.07, n * 0.44);
    });
    const ppM = new THREE.MeshStandardMaterial({ color: glow ? 0xffffff : 0x2a1d12, emissive: glow ? 0xfff1de : 0x000000, emissiveIntensity: glow ? 1.6 : 0, transparent: true, alphaMap: pp, opacity: glow ? 1 : 0.6, depthWrite: false });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), ppM);
    pm.rotation.x = -Math.PI / 2; pm.position.set(DX, TOPY - DEPTH + 0.08, DZ); g.add(pm);
    if (glow) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(DR + 1.4, DR + 2.6, 96, 1, Math.PI * 0.75, Math.PI * 1.1), mLight);
      ring.rotation.x = -Math.PI / 2; ring.position.set(DX, TOPY + 0.06, DZ); g.add(ring);
    }
  }
  pieces.main = g;
}

// 2. TABLETOP ADD-ON: low quiet disc, not a speaker (mics, light, mute only)
{
  const g = new THREE.Group(), R = 34, BASE = 3, BODY = 15, TOP = 6;
  const base = cast(new THREE.Mesh(new THREE.CylinderGeometry(R - 4, R - 4, BASE, 64), mBase)); base.position.y = BASE / 2; g.add(base);
  const sides = cast(new THREE.Mesh(new THREE.CylinderGeometry(R, R, BODY, 96, 1, false), [fabricMat(2 * Math.PI * R / PERIOD, BODY / PERIOD), woodMat(), woodMat()]));
  sides.position.y = BASE + BODY / 2; g.add(sides);
  const top = cast(new THREE.Mesh(new THREE.CylinderGeometry(R, R, TOP, 96), woodMat(1 / 120, 1 / 120))); top.position.y = BASE + BODY + TOP / 2; g.add(top);
  const l = curvedLight(R, 18); l.position.y = BASE + 6; g.add(l);
  const b = muteButton(); b.position.set(R - 14, BASE + BODY + TOP + 0.5, -8); g.add(b);
  pieces.tabletop = g;
}

// 4. PLUG-IN: rounded square on the wall socket, oak rim, fabric face
{
  const g = new THREE.Group(), S = 64, R = 16, DEPTH = 26;
  const geo = new THREE.ExtrudeGeometry(rrect(S - 2, S - 2, R - 1), { depth: DEPTH - 2, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, 1);
  const body = cast(new THREE.Mesh(geo, [fabricMat(), woodMat(1 / 120, 1 / 120)])); g.add(body);
  const l = lightLine(18); l.position.set(0, -S / 2 + 11, DEPTH + 0.3); g.add(l);
  const b = muteButton(); b.position.set(S / 2 - 18, S / 2 + 0.5, DEPTH / 2); g.add(b);
  pieces.plug = g;
}

// ---------- the room ----------
const WALLZ = Q.get('explode') ? -1200 : -190;
{
  const f = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0xe4ddd2, roughness: 0.9 }));
  f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), mWall);
  w.position.set(0, 1500, WALLZ); w.receiveShadow = true; scene.add(w);
}
pieces.main.position.set(-80, 0, 0);
if (Q.get('disc')) pieces.tabletop.position.set(150, 0, 60); else delete pieces.tabletop;
pieces.plug.position.set(170, 230, WALLZ);
// ---------- EXPLODED VIEW (?explode=1&portrait=1): one vertical column in assembly order, parts from inside.js ----------
// bottom to top: feet, base, weight plate, fabric, grille frame, enclosure (baffle + driver + radar pulled forward),
// ribbons, main board, LED flex, diffuser, touch/NFC coil, gasket, oak top. Screws float between layers.
if (Q.get('explode')) {
  delete pieces.main; delete pieces.plug;
  const g = new THREE.Group(), W = 230, Dp = 112, R = 46;
  const DX = W / 2 - 54, DZ = 6, DR = 20;
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const pcb = M({ color: 0x1d3b2b, roughness: 0.5 }), chip = M({ color: 0x141414, roughness: 0.3 });
  const can = M({ color: 0xc4c6c8, metalness: 0.5, roughness: 0.3 }), gold = M({ color: 0xc9a24a, metalness: 0.6, roughness: 0.3 });
  const plastic = M({ color: 0x5e5a55, roughness: 0.55 }), dark = M({ color: 0x2a2826, roughness: 0.6 });
  const steel = M({ color: 0x9fa2a4, metalness: 0.7, roughness: 0.35 }), rubber = M({ color: 0x1f1e1d, roughness: 0.95 });
  const flex = M({ color: 0xc58a3c, roughness: 0.45, metalness: 0.2 }), ribbonM = M({ color: 0xd9d4c8, roughness: 0.7 });
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const add = (m, x, y, z, parent = g) => { m.position.set(x, y, z); parent.add(cast(m)); return m; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (r, h, m, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  const screw = (x, y, z) => { add(cyl(1.6, 7, steel, 12), x, y, z); add(cyl(2.8, 1.4, steel, 16), x, y + 4, z); };

  // feet, base, steel weight plate
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(cyl(6, 3, rubber), sx * (W / 2 - 40), 1.5, sz * (Dp / 2 - 24));
  add(prism(W - 16, Dp - 16, R - 8, 6, mBase), 0, 12, 0);
  add(box(14, 6, 3, chip), 0, 15, -Dp / 2 + 9);
  add(prism(W - 60, Dp - 50, R - 24, 5, steel), 0, 44, 0);

  // fabric, stretched taut (a sleeve), then the rigid perforated grille frame it wraps
  { const fm = fabricMat(); fm.side = THREE.DoubleSide; add(prism(W, Dp, R, 118, [hidden, fm]), 0, 82, 0); }
  {
    const perf = canvasTex(256, (c, n) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, n, n); c.fillStyle = '#000';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.beginPath(); c.arc((i + 0.5 + (j % 2) * 0.5) * n / 8, (j + 0.5) * n / 8, n / 26, 0, Math.PI * 2); c.fill(); }
    });
    perf.repeat.set(1 / 12, 1 / 12);
    const gm = M({ color: 0x3b3936, roughness: 0.5, alphaMap: perf, alphaTest: 0.5, side: THREE.DoubleSide });
    add(prism(W - 3, Dp - 3, R - 1.5, 116, [hidden, gm], 0.6), 0, 236, 0);
  }

  // rear housing with bass port and screw bosses
  const EY = 400, EH = 100, EW = W - 20, ED = Dp - 20;
  add(prism(EW, ED, R - 10, EH, plastic), 0, EY, 0);
  add(new THREE.Mesh(new THREE.TorusGeometry(11, 2.2, 12, 40), dark), 60, EY + 50, -ED / 2 - 1);
  for (const sx of [-1, 1]) add(cyl(3.5, 6, plastic), sx * (EW / 2 - 18), EY + EH + 3, 0);
  // front baffle, pulled forward, with screws
  const BZ = ED / 2 + 36;
  {
    const sh = rrect(EW - 30, EH - 14, 18); sh.holes.push(new THREE.Path().absarc(-38, 0, 36, 0, Math.PI * 2, true));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 32 });
    add(new THREE.Mesh(geo, plastic), 0, EY + EH / 2, BZ);
    for (const [x, y] of [[-70, 30], [-6, 30], [-70, -30], [-6, -30]]) { const sc = add(cyl(1.4, 7, steel, 12), x, EY + EH / 2 + y, BZ + 18); sc.rotation.x = Math.PI / 2; }
  }
  // 3" driver, further forward
  {
    const d = new THREE.Group();
    const sur = cast(new THREE.Mesh(new THREE.TorusGeometry(34, 2.6, 16, 72), M({ color: 0x1e1e1e, roughness: 0.9 }))); sur.rotation.x = Math.PI / 2; d.add(sur);
    const ring = cast(new THREE.Mesh(new THREE.RingGeometry(36, 41, 72), M({ color: 0x2b2a28, roughness: 0.5, side: THREE.DoubleSide }))); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.5; d.add(ring);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, h = cast(cyl(1.3, 1.2, steel, 10)); h.position.set(Math.cos(a) * 39, 0.4, Math.sin(a) * 39); d.add(h); }
    const cone = cast(new THREE.Mesh(new THREE.ConeGeometry(32, 15, 72, 1, true), M({ color: 0x9a958c, roughness: 0.95, side: THREE.DoubleSide }))); cone.rotation.x = Math.PI; cone.position.y = -7.5; d.add(cone);
    const capd = cast(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), chip)); capd.position.y = -11; d.add(capd);
    const basket = cast(new THREE.Mesh(new THREE.CylinderGeometry(20, 30, 16, 6, 1, true), M({ color: 0x3a3836, roughness: 0.5, side: THREE.DoubleSide, wireframe: false }))); basket.position.y = -14; d.add(basket);
    const mag = cast(cyl(19, 12, can, 48)); mag.position.y = -27; d.add(mag);
    d.rotation.x = Math.PI / 2; d.position.set(-38, EY + EH / 2, BZ + 52); g.add(d);
  }
  // radar board on an L bracket, with a ribbon back to the housing
  {
    const r = new THREE.Group();
    add(box(42, 30, 1.6, pcb), 0, 0, 0, r);
    for (let i = 0; i < 4; i++) add(box(5.5, 5.5, 0.4, gold), -12 + i * 8, 6, 1, r);
    add(box(9, 9, 1.4, chip), 0, -7, 1.4, r);
    add(box(42, 2, 14, steel), 0, -16, -7, r);
    add(box(10, 0.4, 34, ribbonM), 14, -16, -26, r);
    r.position.set(66, EY + 66, BZ + 22); g.add(r);
  }
  // sensor board on the back
  add(box(26, 14, 1.6, pcb), -70, EY + 72, -ED / 2 - 10);

  // ribbons from housing up to the main board, and screws
  const BY = 560, BW = W - 40, BD = Dp - 30;
  add(box(12, BY - EY - EH - 2, 0.4, ribbonM), 40, (EY + EH + BY) / 2, -BD / 2 + 12);
  add(box(8, BY - EY - EH - 2, 0.4, ribbonM), -30, (EY + EH + BY) / 2, BD / 2 - 10);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) screw(sx * (BW / 2 - 6), BY - 22, sz * (BD / 2 - 6));
  // main circuit board
  add(box(BW, 1.6, BD, pcb), 0, BY, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(cyl(2.2, 1.8, M({ color: 0xd9c07a, metalness: 0.6, roughness: 0.3 }), 16), sx * (BW / 2 - 6), BY + 0.2, sz * (BD / 2 - 6));
  add(box(17, 2.2, 17, chip), -22, BY + 1.9, -6);
  add(box(12, 1.6, 9, chip), 4, BY + 1.6, -14);
  add(box(12, 1.6, 9, chip), 4, BY + 1.6, 1);
  add(box(9, 1.4, 12, chip), 22, BY + 1.5, -8);
  add(box(16, 3, 13, can), -58, BY + 2.3, 8);
  add(box(22, 3.5, 7, M({ color: 0xe8e4dc, roughness: 0.6 })), 52, BY + 2.5, 22);
  for (let i = 0; i < 10; i++) add(box(2, 1, 1.2, chip), -40 + i * 7, BY + 1.3, 24);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(cyl(2.4, 1.4, can), sx * (BW / 2 - 16), BY + 1.5, sz * (BD / 2 - 14));

  // LED flex strip with LEDs, then the frosted diffuser that makes the seam
  {
    const sh = rrect(W - 10, Dp - 10, R - 5); sh.holes.push(rrect(W - 18, Dp - 18, R - 9));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false, curveSegments: 32 }); geo.rotateX(-Math.PI / 2);
    add(new THREE.Mesh(geo, flex), 0, 606, 0);
    const led = M({ color: 0xffffff, emissive: 0xfff1de, emissiveIntensity: 2.2 });
    const pts = sh.getSpacedPoints(48);
    for (const pt of pts.slice(0, 48)) add(box(2.6, 1, 2.6, led), pt.x * (W - 14) / (W - 10), 607, -pt.y * (Dp - 14) / (Dp - 10));
    const sh2 = rrect(W - 4, Dp - 4, R - 2); sh2.holes.push(rrect(W - 16, Dp - 16, R - 8));
    const g2 = new THREE.ExtrudeGeometry(sh2, { depth: 3, bevelEnabled: false, curveSegments: 32 }); g2.rotateX(-Math.PI / 2);
    add(new THREE.Mesh(g2, M({ color: 0xf6f3ee, roughness: 0.25, transparent: true, opacity: 0.75, emissive: 0xfff1de, emissiveIntensity: 0.35 })), 0, 636, 0);
  }
  // touch sensor and NFC coil on an amber flex, with its tail
  {
    const coil = canvasTex(512, (c, n) => {
      c.fillStyle = '#b8782e'; c.fillRect(0, 0, n, n); c.strokeStyle = '#efc27a'; c.lineWidth = 5;
      for (let r = 50; r < n / 2 - 8; r += 15) { c.beginPath(); c.arc(n / 2, n / 2, r, 0, Math.PI * 2); c.stroke(); }
    });
    coil.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.Mesh(new THREE.CylinderGeometry(DR + 10, DR + 10, 0.6, 72), M({ color: 0xffffff, map: coil, roughness: 0.4, metalness: 0.3 })), DX, 664, DZ);
    add(box(40, 0.4, 7, flex), DX - 48, 664, DZ);
  }
  // foam gasket, then the oak top
  {
    const sh = rrect(W - 6, Dp - 6, R - 3); sh.holes.push(rrect(W - 14, Dp - 14, R - 7));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false, curveSegments: 32 }); geo.rotateX(-Math.PI / 2);
    add(new THREE.Mesh(geo, rubber), 0, 690, 0);
  }
  add(prism(W, Dp, R, 10, [woodMat(), woodMat()], 1.5, [{ x: DX, z: DZ, r: DR }]), 0, 716, 0);
  for (const x of [-W / 2 + 30, W / 2 - 30]) {
    const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 740, 6), new THREE.MeshBasicMaterial({ color: 0x9c968c, transparent: true, opacity: 0.45 }));
    ln.position.set(x, 370, -Dp / 2 + 20); g.add(ln);
  }
  // THE PLUG, exploded front to back beside the speaker (parts from inside.js):
  // front cover (fabric face, oak rim, light line, mic pinhole), sensor board (radio, radar, sensors),
  // power module (isolated AC to DC), back shell with UK three-pin
  {
    const pg = new THREE.Group(), S = 64, RR = 16;
    const ext = (w, h, r, d, mats) => { const ge = new THREE.ExtrudeGeometry(rrect(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 24 }); return new THREE.Mesh(ge, mats); };
    add(ext(S - 2, S - 2, RR - 1, 16, mBase), 0, 0, 0, pg);
    const brass = M({ color: 0xc8a75a, metalness: 0.75, roughness: 0.3 });
    add(new THREE.Mesh(new THREE.BoxGeometry(4, 8, 18), brass), 0, 12, -9, pg);
    for (const sx of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(8, 4, 16), brass), sx * 11, -10, -8, pg);
    // power module
    add(box(44, 34, 1.6, pcb), 0, 0, 50, pg);
    add(box(18, 16, 13, M({ color: 0xd9c98e, roughness: 0.6 })), -8, 2, 57.5, pg);
    for (const [x, y] of [[13, 8], [13, -8]]) { const c = add(cyl(4, 11, chip, 20), x, y, 56.5, pg); c.rotation.x = Math.PI / 2; }
    // sensor board: radio, radar patches, sensors
    add(box(54, 54, 1.6, pcb), 0, 0, 100, pg);
    for (let i = 0; i < 4; i++) add(box(5.5, 5.5, 0.4, gold), -12 + i * 8, 12, 101, pg);
    add(box(10, 10, 1.6, chip), -10, -10, 101.4, pg);
    add(box(11, 9, 2.4, can), 12, -10, 101.8, pg);
    add(box(4, 4, 1.2, chip), 18, 16, 101.2, pg);
    // front cover: oak rim, fabric face, light line, mic pinhole
    const fc = add(ext(S - 2, S - 2, RR - 1, 8, [fabricMat(), woodMat(1 / 120, 1 / 120)]), 0, 0, 150, pg);
    add(new THREE.Mesh(new THREE.BoxGeometry(18, 1.6, 0.5), mLight), 0, -S / 2 + 11, 159.6, pg);
    add(new THREE.Mesh(new THREE.CircleGeometry(0.9, 16), chip), S / 2 - 12, S / 2 - 12, 159.5, pg);
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 220, 6), new THREE.MeshBasicMaterial({ color: 0x9c968c, transparent: true, opacity: 0.45 }));
    ax.rotation.x = Math.PI / 2; ax.position.set(-S / 2 + 8, -S / 2 + 8, 70); pg.add(ax);
    pg.rotation.y = -1.05; pg.scale.setScalar(1.25); pg.position.set(-210, 330, 40); g.add(pg);
  }
  pieces.exploded = g;
}
for (const p of Object.values(pieces)) scene.add(p);

// soft daylight from front-left, gentle fill, faint rim
scene.add(new THREE.HemisphereLight(0xffffff, 0xd6cfc3, 1.15));
{
  const k = new THREE.DirectionalLight(0xfff8ee, 2.2);
  k.position.set(-520, 900, 650); k.castShadow = true;
  k.shadow.mapSize.set(4096, 4096);
  Object.assign(k.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 10, far: 3000 });
  k.shadow.radius = 16; k.shadow.blurSamples = 25; k.shadow.bias = -0.0004;
  scene.add(k);
  const f = new THREE.DirectionalLight(0xffffff, 0.5); f.position.set(700, 250, 500); scene.add(f);
}

const camera = new THREE.PerspectiveCamera(22, RES[0] / RES[1], 10, 8000);
const VIEWS = {
  hero:  { dir: [-0.32, 0.30, 0.90], dist: 1250, target: [20, 110, 0] },
  front: { dir: [0, 0.10, 1],        dist: 1450, target: [20, 120, 0] },
  high:  { dir: [0.30, 0.62, 0.72],  dist: 1450, target: [20, 60, 0] },
  touch: { dir: [-0.16, 0.72, 0.68], dist: 480, target: [-80, 120, 30] },
  exploded: { dir: [-0.40, 0.26, 0.88], dist: 2450, target: [-110, 365, 30] },
  rear:  { dir: [0.55, 0.30, -0.78], dist: 700, target: [-80, 90, 0] },
  speaker:{ dir: [-0.30, 0.16, 0.94], dist: 760, target: [-80, 68, 0] },
  shared:{ dir: [-0.25, 0.45, 0.86], dist: 420,  target: [140, 20, 60] },
};
function show(name) {
  const v = VIEWS[name];
  const t = new THREE.Vector3(...v.target);
  camera.position.copy(t).add(new THREE.Vector3(...v.dir).normalize().multiplyScalar(v.dist));
  camera.lookAt(t);
  renderer.render(scene, camera);
}
window.renderAll = async (names = Object.keys(VIEWS)) => {
  const out = [];
  for (const n of names) {
    show(n);
    const r = await fetch(`/save?name=family-${WAY}${Q.get('touch') === 'glow' ? '-glow' : ''}${MUTED ? '-muted' : ''}${Q.get('explode') ? '-x' : ''}-${n}`, { method: 'POST', body: renderer.domElement.toDataURL('image/png') });
    out.push(n + ':' + r.status);
  }
  show('hero');
  return out;
};
const bar = document.getElementById('bar');
for (const n of Object.keys(VIEWS)) {
  const b = document.createElement('button'); b.textContent = n; b.onclick = () => show(n); bar.appendChild(b);
}
show('hero');
