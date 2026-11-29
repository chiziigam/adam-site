(function () {
  var host = document.getElementById('s2-3d');
  if (!host || !window.HTMLCanvasElement) return;
  var N = 72;
  var WAYS = [
    { key: 'sand', name: 'Sand', swatch: '#cdbf9f' },
    { key: 'chalk', name: 'Chalk', swatch: '#ece8df' },
    { key: 'charcoal', name: 'Charcoal', swatch: '#3e3d3b' }
  ];
  var SP_ASPECT = 1600 / 1100, PLUG_SCALE = 0.3;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dots = host.querySelector('.dots');
  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.insertBefore(canvas, dots);
  var ctx = canvas.getContext('2d');
  var vw = window.innerWidth;
  var size = vw * (vw < 900 ? 0.45 : 0.5) * (window.devicePixelRatio || 1) > 800 ? 1600 : 800;
  var saveData = navigator.connection && navigator.connection.saveData;
  var sets = WAYS.map(function () { return { speaker: [], plug: [] }; });
  var idx = 0, frame = 0, prevIdx = -1, fade = 1, shown = false;

  function pad(i) { return (i < 10 ? '0' : '') + i; }
  function url(w, what, i) { return 'cue/turntable/' + WAYS[w].key + '/' + what + '-' + (what === 'plug' ? size / 2 : size) + '/' + pad(i) + '.webp'; }
  function order() {
    var out = [0], seen = { 0: 1 }, step = N;
    while (step > 1) {
      step = step / 2;
      for (var x = 0; x < N; x += step) { var i = Math.round(x) % N; if (!seen[i]) { seen[i] = 1; out.push(i); } }
    }
    for (var j = 0; j < N; j++) if (!seen[j]) out.push(j);
    return out;
  }
  var ORDER = order(), queue = [], active = 0;
  function enqueue(w, first) {
    var jobs = [];
    ORDER.forEach(function (i) { jobs.push([w, 'speaker', i]); if (i % 2 === 0) jobs.push([w, 'plug', i]); });
    ORDER.forEach(function (i) { if (i % 2) jobs.push([w, 'plug', i]); });
    queue = first ? jobs.concat(queue) : queue.concat(jobs);
    pump();
  }
  function pump() {
    while (active < 6 && queue.length) {
      var job = queue.shift(), list = sets[job[0]][job[1]];
      if (list[job[2]]) continue;
      load(job[0], job[1], job[2]);
    }
  }
  function load(w, what, i) {
    var im = new Image();
    active++;
    im.decoding = 'async';
    sets[w][what][i] = im;
    im.onload = function () {
      im.ok = true; active--; pump();
      if (w === idx || w === prevIdx) draw();
    };
    im.onerror = function () { active--; pump(); };
    im.src = url(w, what, i);
  }
  function nearest(list, i) {
    for (var d = 0; d <= N / 2; d++) {
      var a = list[(i + d) % N], b = list[(i - d + N) % N];
      if (a && a.ok) return a;
      if (b && b.ok) return b;
    }
    return null;
  }

  var W = 0, H = 0, good = -1;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = host.clientWidth; H = host.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function shadow(x, y, sw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.09);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, sw * 0.4);
    g.addColorStop(0, 'rgba(60, 44, 30, 0.34)');
    g.addColorStop(0.6, 'rgba(60, 44, 30, 0.14)');
    g.addColorStop(1, 'rgba(60, 44, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-sw * 0.4, -sw * 0.4, sw * 0.8, sw * 0.8);
    ctx.restore();
  }
  function paint(w, alpha) {
    var sp = nearest(sets[w].speaker, frame), pl = nearest(sets[w].plug, frame);
    if (!sp) return false;
    var narrow = W < 600 || W / H > 1.1;
    var sw = Math.min(W * (narrow ? 0.86 : 0.98), H * (narrow ? 0.78 : 0.62) * SP_ASPECT), sh = sw / SP_ASPECT;
    var cx = W * (narrow ? 0.44 : 0.47), by = H * (narrow ? 0.9 : 0.86);
    ctx.globalAlpha = alpha;
    shadow(cx, by - sh * 0.155, sw);
    ctx.drawImage(sp, cx - sw / 2, by - sh, sw, sh);
    if (pl) {
      var ps = sw * PLUG_SCALE;
      ctx.drawImage(pl, W * (narrow ? 0.86 : 0.8) - ps / 2, by - sh - ps * (narrow ? 0.62 : 1.05), ps, ps);
    }
    ctx.globalAlpha = 1;
    return true;
  }
  function draw() {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    if (fade < 1 && prevIdx >= 0) paint(prevIdx, 1 - fade);
    if (paint(idx, prevIdx >= 0 ? fade : 1)) {
      good = idx;
      if (!shown) { shown = true; host.classList.add('on'); }
    } else if (good >= 0) paint(good, 1);
  }

  WAYS.forEach(function (way, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.style.background = way.swatch;
    b.setAttribute('aria-label', way.name);
    b.addEventListener('click', function () { setWay(i); });
    b.addEventListener('pointerenter', function () { if (!sets[i].speaker[0]) enqueue(i, true); });
    dots.appendChild(b);
  });
  var buttons = dots.querySelectorAll('button');
  function mark() { for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', i === idx ? 'true' : 'false'); }
  function setWay(i) {
    i = (i + WAYS.length) % WAYS.length;
    if (i === idx) return;
    enqueue(i, true);
    prevIdx = idx; idx = i; mark();
    if (reduce) { fade = 1; prevIdx = -1; draw(); return; }
    fade = 0;
    var t0 = performance.now();
    (function step(t) {
      fade = Math.min(1, (t - t0) / 260); draw();
      if (fade < 1) requestAnimationFrame(step); else prevIdx = -1;
    })(t0);
  }
  mark();

  host.tabIndex = 0;
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Cue speaker. Drag or use the arrow keys to turn it.');
  var dragging = false, startX = 0, startFrame = 0, total = 0, lastX = 0, lastT = 0, vel = 0, spin = 0;
  function perPx() { return N / Math.max(320, W * 1.4); }
  function setFrame(f) { frame = ((Math.round(f) % N) + N) % N; draw(); }
  host.addEventListener('pointerdown', function (e) {
    if (e.target.tagName === 'BUTTON' || e.button > 0) return;
    dragging = true; startX = lastX = e.clientX; lastT = e.timeStamp; startFrame = frame; total = 0; vel = 0;
    cancelAnimationFrame(spin);
    host.setPointerCapture(e.pointerId); host.classList.add('grab');
  });
  host.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dt = Math.max(1, e.timeStamp - lastT);
    vel = (e.clientX - lastX) / dt; lastX = e.clientX; lastT = e.timeStamp;
    total = e.clientX - startX;
    setFrame(startFrame + total * perPx());
  });
  function end() {
    if (!dragging) return;
    dragging = false; host.classList.remove('grab');
    if (Math.abs(total) >= W * 0.45) { setWay(idx + (total < 0 ? 1 : -1)); return; }
    if (reduce || Math.abs(vel) < 0.2) return;
    var pos = frame, v = vel * 16 * perPx();
    (function coast() {
      v *= 0.92; pos += v; setFrame(pos);
      if (Math.abs(v) > 0.05) spin = requestAnimationFrame(coast);
    })();
  }
  host.addEventListener('pointerup', end);
  host.addEventListener('pointercancel', end);
  host.addEventListener('keydown', function (e) {
    if (e.target !== host) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setFrame(frame + (e.key === 'ArrowRight' ? 3 : -3)); }
  });

  load(0, 'speaker', 0);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(host); else window.addEventListener('resize', resize);
  resize();
  var started = false;
  function start() {
    if (started) return;
    started = true;
    enqueue(0);
    if (saveData) return;
    var rest = function () { enqueue(1); enqueue(2); };
    if (window.requestIdleCallback) window.requestIdleCallback(rest, { timeout: 4000 }); else setTimeout(rest, 2000);
  }
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '150% 0px' });
    io.observe(host);
  } else start();
})();
