/* Interactive Cue speaker (placeholder 3D model). Drag to turn it; a long swipe changes colourway. */
(function () {
  var host = document.getElementById('s2-3d');
  if (!host || !window.THREE) return;
  var THREE = window.THREE;
  var canvas = document.createElement('canvas');
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true }); } catch (e) { return; }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  host.insertBefore(canvas, host.firstChild);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(24, 1, 10, 5000);
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0xb5a794, 0.7));
  var key = new THREE.DirectionalLight(0xffffff, 0.8); key.position.set(-300, 520, 620); scene.add(key);
  var rim = new THREE.DirectionalLight(0xffe9d2, 0.4); rim.position.set(420, 180, -320); scene.add(rim);

  function col(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
  /* textures drawn in code */
  function tex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function rnd(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  var fabricTex = tex(256, 256, function (g, w, h) {
    g.fillStyle = '#f1f1f1'; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 70; i++) { g.fillStyle = 'rgba(120,110,95,' + (0.012 + rnd(i) * 0.02) + ')'; g.beginPath(); g.arc(rnd(i + 9) * w, rnd(i + 31) * h, 20 + rnd(i + 5) * 50, 0, 7); g.fill(); }
    for (var y = 0; y < h; y += 3) { g.fillStyle = 'rgba(0,0,0,' + (0.04 + rnd(y) * 0.05) + ')'; g.fillRect(0, y, w, 1); }
    for (var x = 0; x < w; x += 3) { g.fillStyle = 'rgba(255,255,255,' + (0.05 + rnd(x + 7) * 0.06) + ')'; g.fillRect(x, 0, 1, h); }
  });
  fabricTex.repeat.set(1 / 110, 1 / 110);
  var woodTex = tex(512, 256, function (g, w, h) {
    g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 160; i++) { var y = rnd(i) * h, l = 120 + rnd(i + 3) * 380, x = rnd(i + 8) * w; g.strokeStyle = 'rgba(80,45,15,' + (0.04 + rnd(i + 2) * 0.16) + ')'; g.lineWidth = 0.6 + rnd(i + 4) * 1.6; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y + (rnd(i + 6) - 0.5) * 6, x + l * 0.7, y + (rnd(i + 7) - 0.5) * 6, x + l, y); g.stroke(); }
  });
  woodTex.repeat.set(1 / 300, 1 / 100);

  var WAYS = [
    { name: 'Sand', fabric: 0xcdbf9f, oak: 0xc68c52 },
    { name: 'Chalk', fabric: 0xece8df, oak: 0xcf9d68 },
    { name: 'Charcoal', fabric: 0x3e3d3b, oak: 0xb97c46 }
  ];
  var mFabric = new THREE.MeshStandardMaterial({ map: fabricTex, color: col(WAYS[0].fabric), roughness: 1, metalness: 0 });
  var mOak = new THREE.MeshStandardMaterial({ map: woodTex, color: col(WAYS[0].oak), roughness: 0.55, metalness: 0 });
  var mDark = new THREE.MeshStandardMaterial({ color: col(0x2c2a28), roughness: 0.8 });
  var mDish = new THREE.MeshStandardMaterial({ color: col(0x8a5a2e), roughness: 0.7 });
  var mGlow = new THREE.MeshBasicMaterial({ color: 0xfff3e2 });

  function rr(w, h, r) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function ext(shape, depth, bevel) {
    var g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 20 });
    return g;
  }
  var speaker = new THREE.Group(); scene.add(speaker);
  var body = new THREE.Mesh(ext(rr(280, 148, 28), 86, 2), mFabric); body.geometry.translate(0, 0, -43); body.position.y = -11; speaker.add(body);
  var oak = new THREE.Mesh(ext(rr(280, 90, 30), 20, 2), mOak); oak.rotation.x = -Math.PI / 2; oak.position.set(0, 63, 0); speaker.add(oak);
  var oakG = oak.geometry; oakG.translate(0, 0, 0);
  var seam = new THREE.Mesh(new THREE.BoxGeometry(270, 2.2, 95.6), mGlow); seam.position.y = 62.4; speaker.add(seam);
  var line = new THREE.Mesh(new THREE.BoxGeometry(76, 2, 1), mGlow); line.position.set(0, -58, 45.4); speaker.add(line);
  var plinth = new THREE.Mesh(new THREE.BoxGeometry(240, 5, 66), mDark); plinth.position.y = -87.5; speaker.add(plinth);
  var dishRing = new THREE.Mesh(new THREE.RingGeometry(21, 23, 48), mDish); dishRing.rotation.x = -Math.PI / 2; dishRing.position.set(86, 85.15, 0); speaker.add(dishRing);
  var dishDot = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), mDish); dishDot.rotation.x = -Math.PI / 2; dishDot.position.set(86, 85.2, 0); speaker.add(dishDot);

  var plug = new THREE.Group(); plug.position.set(160, 128, -30); scene.add(plug);
  var pf = new THREE.Mesh(ext(rr(64, 64, 15), 18, 1.5), mOak); pf.geometry.translate(0, 0, -9); plug.add(pf);
  var pface = new THREE.Mesh(ext(rr(54, 54, 11), 1.2, 0.5), mFabric); pface.position.z = 10.6; plug.add(pface);
  var pline = new THREE.Mesh(new THREE.BoxGeometry(18, 1.6, 0.6), mGlow); pline.position.set(0, -17, 12.6); plug.add(pline);

  var shadowTex = tex(256, 128, function (g, w, h) {
    var r = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(60,44,30,0.42)'); r.addColorStop(1, 'rgba(60,44,30,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  shadowTex.wrapS = shadowTex.wrapT = THREE.ClampToEdgeWrapping; shadowTex.repeat.set(1, 1);
  var shadow = new THREE.Mesh(new THREE.PlaneGeometry(470, 190), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, -91, 0); scene.add(shadow);

  scene.position.x = -22;

  /* colourways */
  var idx = 0, curF = col(WAYS[0].fabric), curO = col(WAYS[0].oak);
  var dotsWrap = host.querySelector('.dots'), dotEls = [];
  function setWay(i) {
    idx = (i + WAYS.length) % WAYS.length;
    dotEls.forEach(function (d, k) { d.setAttribute('aria-pressed', k === idx ? 'true' : 'false'); });
    flash = 1;
  }
  if (dotsWrap) {
    WAYS.forEach(function (w, k) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', w.name); b.setAttribute('aria-pressed', k === 0 ? 'true' : 'false');
      b.style.background = '#' + ('000000' + w.fabric.toString(16)).slice(-6);
      b.addEventListener('click', function () { setWay(k); idle = 0; });
      dotsWrap.appendChild(b); dotEls.push(b);
    });
  }
  var flash = 0;

  /* sizing */
  function resize() {
    var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    var need = 430, d = Math.max(860, need / (2 * Math.tan(12 * Math.PI / 180) * camera.aspect));
    camera.position.set(0, 60, d); camera.lookAt(0, 22, 0);
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(host); else window.addEventListener('resize', resize);
  resize();

  /* interaction: drag turns it, a long swipe changes colour */
  var rot = 0, vel = 0, dragging = false, lastX = 0, total = 0, idle = 0, px = 0, py = 0, tx = 0, ty = 0, clock = 0;
  host.addEventListener('pointerdown', function (e) {
    if (e.target.tagName === 'BUTTON') return;
    dragging = true; lastX = e.clientX; total = 0; vel = 0; host.setPointerCapture(e.pointerId); host.classList.add('grab');
  });
  host.addEventListener('pointermove', function (e) {
    var r = host.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5;
    if (!dragging) return;
    var dx = e.clientX - lastX; lastX = e.clientX; total += dx; rot += dx * 0.012; vel = dx * 0.012; idle = 0;
  });
  function end() {
    if (!dragging) return; dragging = false; host.classList.remove('grab');
    if (Math.abs(total) > host.clientWidth * 0.45) setWay(idx + (total < 0 ? 1 : -1));
  }
  host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
  host.addEventListener('pointerleave', function () { tx = 0; ty = 0; });

  function frame() {
    clock += 0.016; idle += 0.016;
    if (!dragging) {
      rot += vel; vel *= 0.94;
      if (idle > 1.6 && Math.abs(vel) < 0.004) { var target = Math.round(rot / (Math.PI * 2)) * Math.PI * 2; rot += (target - rot) * 0.05; }
    }
    var sway = reduce ? 0 : Math.sin(clock * 0.8) * 0.05 * Math.min(1, Math.max(0, 1 - Math.abs(vel) * 40));
    speaker.rotation.y = rot + sway;
    px += (tx - px) * 0.08; py += (ty - py) * 0.08;
    speaker.rotation.x = -0.04 + py * 0.08;
    plug.rotation.y = px * 0.35; plug.rotation.x = py * 0.15;
    var tf = col(WAYS[idx].fabric), to = col(WAYS[idx].oak);
    curF.lerp(tf, 0.12); curO.lerp(to, 0.12); mFabric.color.copy(curF); mOak.color.copy(curO);
    flash *= 0.9; mGlow.color.setRGB(1, 0.95 + 0.05 * flash, 0.88 + 0.12 * flash);
    line.scale.x = 1 + flash * 0.25; pline.scale.x = 1 + flash * 0.25;
    renderer.render(scene, camera);
  }
  var running = false, raf = 0;
  function loop() { frame(); raf = requestAnimationFrame(loop); }
  function start() { if (!running) { running = true; loop(); } }
  function stop() { running = false; cancelAnimationFrame(raf); }
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { es[0].isIntersecting ? start() : stop(); }).observe(host); else start();
  frame();
  host.classList.add('on');
})();
