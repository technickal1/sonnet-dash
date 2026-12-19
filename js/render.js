/* Sonnet Dash renderer: all art is drawn in code (no image files).
   Cheap on purpose: flat colours, pre-rendered cars/backgrounds, one terrain path per frame. */
(function (root) {
  'use strict';
  var SD = root.SD;
  var W = 960, H = 540;
  var TAU = Math.PI * 2;

  // Okabe-Ito colorblind-safe palette
  var C = {
    orange: '#E69F00', sky: '#56B4E9', green: '#009E73', yellow: '#F0E442',
    blue: '#0072B2', red: '#D55E00', purple: '#CC79A7', ink: '#1b1b1b', white: '#ffffff'
  };

  var RN = { W: W, H: H, C: C, quality: 0 };
  var ctx, canvas;
  var bg = {};               // pre-rendered backgrounds
  var carImgs = [];          // pre-rendered car bodies (2x)
  var cam = { x: 0, y: -330, zoom: 1 };
  RN.cam = cam;

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function fillStroke(c, fill) { c.fillStyle = fill; c.fill(); c.stroke(); }
  function circle(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
  function pmod(v, m) { return ((v % m) + m) % m; }   // always 0..m, even for negative camera x
  function mk(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }

  /* ---------------- car bodies (drawn facing right, centre at 0,0) ---------------- */
  var BODY = [
    function rustbucket(c) {
      rr(c, -46, -12, 92, 24, 6); fillStroke(c, '#B8651B');
      rr(c, -28, -32, 48, 22, 5); fillStroke(c, '#9A5214');
      rr(c, -22, -28, 17, 13, 2); fillStroke(c, '#CBE7F6');
      rr(c, 0, -28, 14, 13, 2); fillStroke(c, '#CBE7F6');
      c.beginPath(); c.moveTo(-20, -27); c.lineTo(-12, -17); c.moveTo(-14, -28); c.lineTo(-9, -20); c.stroke();
      rr(c, -6, -8, 26, 16, 2); fillStroke(c, '#8795A1');          // mismatched door
      circle(c, -34, -2, 3.5, '#6B3A0E'); circle(c, 30, 4, 3, '#6B3A0E'); circle(c, -14, 6, 2.5, '#6B3A0E');
      rr(c, -52, 2, 8, 6, 2); fillStroke(c, '#555');               // exhaust
      circle(c, 44, -4, 4.5, C.yellow); c.stroke();
      c.beginPath(); c.moveTo(-30, -32); c.lineTo(-38, -46); c.lineTo(-34, -52); c.stroke(); // bent antenna
    },
    function wagon(c) {
      rr(c, -46, -14, 92, 26, 7); fillStroke(c, C.red);
      rr(c, -36, -34, 68, 24, 7); fillStroke(c, C.red);
      for (var i = 0; i < 3; i++) { rr(c, -30 + i * 21, -30, 17, 14, 3); fillStroke(c, '#CBE7F6'); }
      rr(c, -46, -4, 92, 6, 0); fillStroke(c, '#FFF4D6');          // cream stripe
      c.beginPath(); c.moveTo(-32, -38); c.lineTo(28, -38); c.moveTo(-26, -38); c.lineTo(-26, -34); c.moveTo(22, -38); c.lineTo(22, -34); c.lineWidth = 3; c.stroke(); c.lineWidth = 2.5;
      circle(c, 44, -4, 4.5, C.yellow); c.stroke();
      rr(c, 40, 6, 10, 5, 2); fillStroke(c, '#FFF4D6');
    },
    function bug(c) {
      rr(c, -42, -14, 84, 26, 13); fillStroke(c, C.yellow);
      c.beginPath(); c.ellipse(-2, -16, 30, 20, 0, Math.PI, 0); c.closePath(); fillStroke(c, C.yellow);
      c.beginPath(); c.ellipse(-2, -16, 22, 13, 0, Math.PI, 0); c.closePath(); fillStroke(c, '#CBE7F6');
      c.beginPath(); c.moveTo(-2, -29); c.lineTo(-2, -16); c.stroke();
      circle(c, -26, 2, 4, C.ink); circle(c, -8, 5, 4, C.ink); circle(c, 10, 2, 4, C.ink); // polka dots = pattern, not just colour
      circle(c, 40, -4, 5, C.white); c.stroke();
      c.beginPath(); c.moveTo(8, -34); c.lineTo(14, -48); c.stroke(); circle(c, 14, -49, 3.5, C.red); c.stroke();
    },
    function dasher(c) {
      rr(c, -46, -16, 92, 28, 5); fillStroke(c, C.blue);
      rr(c, -26, -32, 48, 18, 4); fillStroke(c, '#0A5C8F');
      rr(c, -20, -29, 16, 12, 2); fillStroke(c, '#CBE7F6'); rr(c, 2, -29, 15, 12, 2); fillStroke(c, '#CBE7F6');
      c.beginPath(); c.moveTo(-28, -32); c.lineTo(-28, -44); c.lineTo(24, -44); c.lineTo(24, -32); c.lineWidth = 3.5; c.stroke(); c.lineWidth = 2.5; // roll cage
      rr(c, -14, -50, 28, 7, 2); fillStroke(c, C.yellow);          // light bar
      circle(c, -54, -4, 11, '#2b2b2b'); circle(c, -54, -4, 5, '#888'); c.stroke(); // spare tyre
      c.beginPath(); c.moveTo(-40, 10); c.lineTo(-18, -14); c.lineTo(-6, -14); c.lineTo(-28, 10); c.closePath(); fillStroke(c, C.orange);
      rr(c, 42, 4, 8, 8, 2); fillStroke(c, C.ink);
      circle(c, 44, -6, 4.5, C.yellow); c.stroke();
    },
    function comet(c) {
      c.beginPath(); c.moveTo(-50, 12); c.lineTo(-50, -8); c.lineTo(-24, -14); c.lineTo(-8, -28); c.lineTo(18, -28);
      c.lineTo(34, -10); c.lineTo(54, -2); c.lineTo(54, 12); c.closePath(); fillStroke(c, C.purple);
      c.beginPath(); c.moveTo(-6, -24); c.lineTo(16, -24); c.lineTo(28, -10); c.lineTo(-14, -12); c.closePath(); fillStroke(c, '#CBE7F6');
      c.beginPath(); c.moveTo(-50, -8); c.lineTo(-58, -24); c.lineTo(-34, -22); c.lineTo(-30, -12); c.closePath(); fillStroke(c, '#8E3F73'); // fin
      c.beginPath(); c.moveTo(-48, 2); c.lineTo(50, 2); c.lineWidth = 4; c.strokeStyle = C.sky; c.stroke(); c.strokeStyle = C.ink; c.lineWidth = 2.5; // neon stripe
      circle(c, 50, 0, 3.5, C.yellow); c.stroke();
    },
    function rocket(c) {
      c.beginPath(); c.moveTo(-46, 12); c.lineTo(-46, -16); c.quadraticCurveTo(-46, -22, -38, -22); c.lineTo(30, -22);
      c.quadraticCurveTo(52, -18, 66, -3); c.quadraticCurveTo(52, 10, 30, 12); c.closePath(); fillStroke(c, '#F4F7FA');
      c.beginPath(); c.moveTo(34, -21); c.quadraticCurveTo(52, -18, 66, -3); c.quadraticCurveTo(52, 10, 34, 12); c.closePath(); fillStroke(c, C.red); // nose
      rr(c, -14, -20, 10, 30, 0); fillStroke(c, C.red);
      circle(c, 14, -6, 10, C.sky); c.lineWidth = 3; c.stroke(); c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-40, -22); c.lineTo(-58, -46); c.lineTo(-22, -22); c.closePath(); fillStroke(c, C.orange);
      c.beginPath(); c.moveTo(-40, 12); c.lineTo(-54, 24); c.lineTo(-20, 12); c.closePath(); fillStroke(c, C.orange);
      rr(c, -54, -12, 10, 18, 2); fillStroke(c, '#555');
    }
  ];

  function buildCars() {
    for (var i = 0; i < BODY.length; i++) {
      var cv = mk(260, 170), c = cv.getContext('2d');
      c.scale(2, 2); c.translate(65, 62);
      c.lineWidth = 2.5; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = C.ink;
      BODY[i](c);
      carImgs[i] = cv;
    }
  }

  function wheel(c, x, y, r, spin) {
    circle(c, x, y, r, '#2b2b2b'); c.lineWidth = 2; c.stroke();
    circle(c, x, y, r * 0.55, '#D9DEE3'); c.stroke();
    c.beginPath();
    for (var k = 0; k < 3; k++) { var a = spin + k * Math.PI / 1.5; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); }
    c.strokeStyle = '#555'; c.lineWidth = 2; c.stroke(); c.strokeStyle = C.ink;
  }

  /* Draw a car at (x,y) with angle a and scale s. Used in-game and for previews. */
  RN.drawCar = function (c, idx, x, y, a, s, spin, flame) {
    c.save();
    c.translate(x, y); c.rotate(a); c.scale(s, s);
    if (idx === 5 && flame) {                     // rocket flame
      var fl = 18 + Math.random() * 14;
      c.beginPath(); c.moveTo(-54, -10); c.lineTo(-54 - fl, -3); c.lineTo(-54, 4); c.closePath();
      c.fillStyle = C.orange; c.fill();
      c.beginPath(); c.moveTo(-54, -6); c.lineTo(-54 - fl * 0.55, -3); c.lineTo(-54, 0); c.closePath();
      c.fillStyle = C.yellow; c.fill();
    }
    c.drawImage(carImgs[idx], -65, -62, 130, 85);   // 2x image drawn at 1x
    wheel(c, -30, 2, 14, spin); wheel(c, 30, 2, 14, spin);   // wheels in front so they read clearly
    c.restore();
  };

  /* ---------------- backgrounds ---------------- */
  function buildBackgrounds() {
    var sky = mk(W, H), c = sky.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#9ED3F2'); g.addColorStop(0.65, '#DDF1FB'); g.addColorStop(1, '#F6FBFE');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // sun: ring + disc (shape, not just colour)
    circle(c, 800, 90, 38, C.yellow); c.fill();
    c.lineWidth = 4; c.strokeStyle = C.orange; c.stroke();
    bg.sky = sky;

    function ridge(color, base, amp, f1, f2, ph) {
      var cv = mk(1920, 320), g2 = cv.getContext('2d');
      g2.fillStyle = color; g2.beginPath(); g2.moveTo(0, 320);
      for (var x = 0; x <= 1920; x += 16) {
        var u = x / 1920 * TAU;
        var y = base - amp * (0.55 * Math.sin(u * f1 + ph) + 0.3 * Math.sin(u * f2 + ph * 2) + 0.15 * Math.sin(u * f2 * 3));
        g2.lineTo(x, y);
      }
      g2.lineTo(1920, 320); g2.closePath(); g2.fill();
      return cv;
    }
    bg.far = ridge('#A7CBE6', 180, 90, 2, 5, 0.7);
    bg.near = ridge('#8CC3A4', 220, 60, 3, 7, 2.1);
    var cl = mk(1920, 180); c = cl.getContext('2d'); c.fillStyle = '#FFFFFF';
    var xs = [120, 520, 880, 1250, 1600, 1800], ys = [50, 100, 40, 90, 55, 110], ws = [70, 90, 60, 80, 75, 55];
    for (var i = 0; i < xs.length; i++) {
      c.beginPath(); c.ellipse(xs[i], ys[i], ws[i], 22, 0, 0, TAU); c.ellipse(xs[i] - ws[i] * 0.5, ys[i] + 6, ws[i] * 0.55, 17, 0, 0, TAU); c.ellipse(xs[i] + ws[i] * 0.5, ys[i] + 8, ws[i] * 0.5, 16, 0, 0, TAU); c.fill();
    }
    bg.clouds = cl;
  }

  /* ---------------- particles (fixed pool) ---------------- */
  var NP = 56, P = [];
  for (var pi = 0; pi < NP; pi++) P.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, col: '#fff', kind: 0 });
  var pn = 0;
  RN.spawn = function (x, y, vx, vy, life, size, col, kind) {
    if (RN.quality >= 2) return;
    var p = P[pn]; pn = (pn + 1) % NP;
    p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.size = size; p.col = col; p.kind = kind || 0;
  };
  RN.updateParticles = function (dt) {
    for (var i = 0; i < NP; i++) {
      var p = P[i]; if (!p.on) continue;
      p.life -= dt; if (p.life <= 0) { p.on = false; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 0) p.vy -= 30 * dt;
    }
  };
  function drawParticles(c) {
    for (var i = 0; i < NP; i++) {
      var p = P[i]; if (!p.on) continue;
      var f = p.life / p.max;
      c.globalAlpha = f; c.fillStyle = p.col;
      var sz = p.size * (p.kind === 0 ? (2 - f) : f);
      if (p.kind === 2) { c.fillRect(p.x - sz, p.y - 1, sz * 2, 2); c.fillRect(p.x - 1, p.y - sz, 2, sz * 2); }
      else { c.fillRect(p.x - sz, p.y - sz, sz * 2, sz * 2); }
    }
    c.globalAlpha = 1;
  }

  /* ---------------- popups ---------------- */
  var pops = [];
  RN.popup = function (text, col) { pops.push({ text: text, col: col || C.yellow, t: 0 }); if (pops.length > 3) pops.shift(); };
  RN.clearPopups = function () { pops.length = 0; };

  function outlined(c, text, x, y, size, fill, align) {
    c.font = '800 ' + size + 'px system-ui, Arial, sans-serif';
    c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    c.lineWidth = Math.max(4, size / 6); c.strokeStyle = C.ink; c.lineJoin = 'round';
    c.strokeText(text, x, y); c.fillStyle = fill; c.fillText(text, x, y);
  }
  RN.outlined = outlined;

  /* ---------------- scene ---------------- */
  var carSpin = 0, spinT = 0;
  function terrainPath(T, x0, x1, bottom, step) {
    var p = new Path2D();
    p.moveTo(x0, bottom);
    for (var x = x0; x <= x1 + step; x += step) p.lineTo(x, T.h(x));
    p.lineTo(x1 + step, bottom);
    p.closePath();
    return p;
  }

  function strokeAlong(c, T, a, b, off) {
    c.beginPath();
    for (var x = a; x <= b; x += 10) { var y = T.h(x) + off; if (x === a) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }

  /* mode: 'sling' | 'run' | 'done'. opts: { angle, power, pulling } for sling. */
  RN.setCamera = function (run, dt, snap) {
    var car = run.car;
    var speed = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
    if (car.ground) speed = car.v;
    var tz = SD.zoomFor(run.state === 'run' ? speed : 0);
    cam.zoom += (tz - cam.zoom) * (snap ? 1 : Math.min(1, 1.6 * dt));
    var z = cam.zoom;
    cam.x = car.x - 270 / z;
    var ty = car.y - 330 / z;
    cam.y += (ty - cam.y) * (snap ? 1 : Math.min(1, 4 * dt));
  };

  RN.drawScene = function (run, t, mode, opts) {
    var c = ctx, T = run.terrain, car = run.car, z = cam.zoom, q = RN.quality;
    c.drawImage(bg.sky, 0, 0);
    var g0 = (0 - cam.y) * z;                       // screen y of world y=0
    if (q < 2) {
      if (q < 1) {
        var cxo = -pmod(cam.x * 0.04 + t * 6, 1920), cyo = 10 + (g0 - 346) * 0.1;
        c.drawImage(bg.clouds, cxo, cyo); c.drawImage(bg.clouds, cxo + 1920, cyo);
      }
      var fy = g0 * 0.55 + 20, fx = -pmod(cam.x * 0.08, 1920);
      c.drawImage(bg.far, fx, fy - 130); c.drawImage(bg.far, fx + 1920, fy - 130);
      var ny = g0 * 0.75 + 40, nx = -pmod(cam.x * 0.2, 1920);
      c.drawImage(bg.near, nx, ny - 130); c.drawImage(bg.near, nx + 1920, ny - 130);
    }
    c.save();
    c.setTransform(z, 0, 0, z, -cam.x * z, -cam.y * z);
    var xl = cam.x - 20, xr = cam.x + W / z + 20, bottom = cam.y + H / z + 60;
    var step = z < 0.8 ? 16 : 8;
    xl = Math.floor(xl / step) * step;
    var path = terrainPath(T, xl, xr, bottom, step);
    c.fillStyle = '#7A5230'; c.fill(path);
    if (q < 2) {   // darker dirt band for depth
      c.save(); c.translate(0, 70); c.globalAlpha = 0.35; c.fillStyle = '#4A2F16'; c.fill(path); c.restore();
    }
    c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = '#4CB36B'; c.stroke(path);

    // features
    var i, f;
    c.lineCap = 'butt';
    for (i = Math.max(0, T.ramps.length - 12); i < T.ramps.length; i++) {
      f = T.ramps[i]; if (f[1] < xl || f[0] > xr) continue;
      c.beginPath(); c.moveTo(f[0], T.h(f[0]));                    // solid orange wedge under the ramp surface
      for (var wx = f[0]; wx <= f[1]; wx += 10) c.lineTo(wx, T.h(wx));
      c.lineTo(f[1], T.h(f[0])); c.closePath(); c.fillStyle = C.orange; c.fill();
      c.lineWidth = 9; c.strokeStyle = C.orange; strokeAlong(c, T, f[0], f[1], -2);
      c.lineWidth = 3; c.strokeStyle = C.ink;
      c.beginPath(); for (var rx = f[0] + 8; rx < f[1]; rx += 20) { var ry = T.h(rx); c.moveTo(rx - 4, ry - 8); c.lineTo(rx + 4, ry + 4); } c.stroke();
    }
    for (i = Math.max(0, T.pads.length - 14); i < T.pads.length; i++) {
      f = T.pads[i]; if (f[1] < xl || f[0] > xr) continue;
      c.lineWidth = 10; c.strokeStyle = C.yellow; strokeAlong(c, T, f[0], f[1], -3);
      c.lineWidth = 3; c.strokeStyle = C.ink; c.beginPath();
      for (var px = f[0] + 12; px < f[1] - 8; px += 26) { var py = T.h(px) - 3; c.moveTo(px - 5, py - 6); c.lineTo(px + 3, py); c.lineTo(px - 5, py + 6); }
      c.stroke();
    }
    for (i = Math.max(0, T.muds.length - 14); i < T.muds.length; i++) {
      f = T.muds[i]; if (f[1] < xl || f[0] > xr) continue;
      c.lineWidth = 12; c.strokeStyle = '#3B2610'; strokeAlong(c, T, f[0], f[1], -2);
      c.fillStyle = '#C79B62';
      for (var mx = f[0] + 8; mx < f[1]; mx += 20) { c.beginPath(); c.arc(mx, T.h(mx) - 3 + ((mx / 20 | 0) % 2) * 3, 3.2, 0, TAU); c.fill(); }
    }

    // distance signs every 100 m and the flag at the player's best
    if (q < 2) {
      var m0 = Math.max(1, Math.ceil((xl - SD.START_X) / (100 * SD.PX_PER_M))), m1 = Math.floor((xr - SD.START_X) / (100 * SD.PX_PER_M));
      for (var mm = m0; mm <= m1; mm++) {
        var sgx = SD.START_X + mm * 100 * SD.PX_PER_M, sgy = T.h(sgx);
        c.lineWidth = 6; c.strokeStyle = '#6B4423'; c.beginPath(); c.moveTo(sgx, sgy); c.lineTo(sgx, sgy - 70); c.stroke();
        outlined(c, mm * 100 + ' m', sgx, sgy - 80, 30, C.white, 'center');
      }
      if (run.bestM > 0) {
        var bx = SD.START_X + run.bestM * SD.PX_PER_M;
        if (bx > xl - 40 && bx < xr + 40) {
          var by = T.h(bx);
          c.lineWidth = 7; c.strokeStyle = C.ink; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - 150); c.stroke();
          c.beginPath(); c.moveTo(bx, by - 150); c.lineTo(bx + 84, by - 128); c.lineTo(bx, by - 106); c.closePath(); c.fillStyle = C.red; c.fill(); c.lineWidth = 3; c.stroke();
          outlined(c, 'BEST', bx + 6, by - 164, 30, C.yellow, 'left');
        }
      }
    }

    // coins
    var b0 = Math.floor(xl / 256), b1 = Math.floor(xr / 256);
    c.lineWidth = 3; c.strokeStyle = '#5a4300';
    for (var bi = b0; bi <= b1; bi++) {
      var list = T.coins[bi]; if (!list) continue;
      for (i = 0; i < list.length; i++) {
        var co = list[i]; if (co.taken) continue;
        var sx = Math.abs(Math.cos(t * 4 + co.x * 0.02)) * 0.7 + 0.3;
        c.beginPath(); c.ellipse(co.x, co.y, 13 * sx, 13, 0, 0, TAU); c.fillStyle = C.yellow; c.fill(); c.stroke();
        c.fillStyle = '#B88700'; c.fillRect(co.x - 2 * sx, co.y - 6, 4 * sx, 12);
      }
    }

    // sling (only before launch)
    var ang = 0;
    if (mode === 'sling') {
      var pw = opts.power || 0, d = 40 + pw * 80;
      ang = opts.angle;
      var ax = opts.anchorX, ay = opts.anchorY;
      var cx = car.x, cy = car.y;           // app.js positions the car in the pouch
      // posts
      c.lineCap = 'round'; c.lineWidth = 14; c.strokeStyle = '#6B4423';
      c.beginPath(); c.moveTo(ax, 0); c.lineTo(ax, ay + 40); c.lineTo(ax - 22, ay); c.moveTo(ax, ay + 40); c.lineTo(ax + 22, ay - 4); c.stroke();
      c.lineWidth = 6; c.strokeStyle = C.red;
      c.beginPath(); c.moveTo(ax - 22, ay); c.lineTo(cx, cy - 4); c.lineTo(ax + 22, ay - 4); c.stroke();
      // aim dots
      c.fillStyle = C.ink;
      var sp = opts.launchSpeed * (0.3 + 0.7 * Math.max(0.15, pw));      // the real launch speed (app.js launches with at least 15% power)
      for (i = 1; i <= 9; i++) {
        var tt = i * 0.1, ddx = Math.cos(ang) * sp * tt * (1 - 0.015 * tt), ddy = -Math.sin(ang) * sp * tt + 0.5 * SD.G * tt * tt;
        c.globalAlpha = 1 - i / 11; c.beginPath(); c.arc(cx + ddx, cy + ddy, 7 - i * 0.35, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    }

    drawParticles(c);

    // car
    var spinDt = Math.min(0.1, Math.max(0, t - spinT)); spinT = t;     // wheel spin follows real time, not the draw rate
    carSpin += (car.ground ? car.v : 120) * 0.04 * spinDt;
    var inAir = !car.ground && run.state === 'run';
    RN.drawCar(c, run.st.carIdx, car.x, car.y, car.a, 1.25, carSpin * 16, inAir && run.st.carIdx === 5);
    c.restore();
  };

  /* ---------------- HUD ---------------- */
  RN.drawHud = function (run, dt) {
    var c = ctx, car = run.car;
    var m = Math.max(0, Math.floor((run.maxX - SD.START_X) / SD.PX_PER_M));
    outlined(c, m + ' m', 24, 56, 44, C.white);
    outlined(c, '★ ' + run.pickups, 24, 100, 30, C.yellow);
    // fuel bar with label and border (not colour-only)
    var f = SD.clamp(car.fuel / run.st.fuel, 0, 1);
    c.lineWidth = 4; c.strokeStyle = C.ink; c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillRect(24, H - 52, 220, 26); c.fillStyle = C.sky; c.fillRect(24, H - 52, 220 * f, 26); c.strokeRect(24, H - 52, 220, 26);
    outlined(c, 'BOOST', 24, H - 62, 28, C.white);
    var sp = Math.round((car.ground ? car.v : Math.sqrt(car.vx * car.vx + car.vy * car.vy)) / SD.PX_PER_M * 3.6);
    outlined(c, sp + ' km/h', W - 24, 56, 32, C.white, 'right');
    // popups
    for (var i = pops.length - 1; i >= 0; i--) {
      var p = pops[i]; p.t += dt;
      if (p.t > 1.4) { pops.splice(i, 1); continue; }
      c.globalAlpha = Math.min(1, (1.4 - p.t) * 2.5);
      outlined(c, p.text, W / 2, 150 - p.t * 30 - (pops.length - 1 - i) * 52, 48, p.col, 'center');
    }
    c.globalAlpha = 1;
  };

  RN.drawSlingHud = function (opts) {
    var c = ctx;
    var deg = Math.round(opts.angle * 180 / Math.PI);
    outlined(c, opts.msg, W / 2, 76, 36, C.white, 'center');
    outlined(c, 'Angle ' + deg + '°', 24, H - 40, 30, C.white);
    c.lineWidth = 4; c.strokeStyle = C.ink; c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillRect(W - 284, H - 66, 260, 30);
    c.fillStyle = opts.power > 0.85 ? C.orange : C.green;
    c.fillRect(W - 284, H - 66, 260 * opts.power, 30);
    c.strokeRect(W - 284, H - 66, 260, 30);
    outlined(c, 'POWER', W - 24, H - 76, 28, C.white, 'right');
  };

  RN.drawParticlesPublic = function () { drawParticles(ctx); };

  /* Menu backdrop: sky, slow-scrolling ridges, and a ground strip at screen y=groundY (0 = default 470). */
  RN.drawBackdrop = function (t, groundY) {
    var c = ctx, gy = groundY || 470;
    c.drawImage(bg.sky, 0, 0);
    c.drawImage(bg.clouds, -((t * 10) % 1920), 10); c.drawImage(bg.clouds, 1920 - ((t * 10) % 1920), 10);
    c.drawImage(bg.far, -((t * 12) % 1920), gy - 250); c.drawImage(bg.far, 1920 - ((t * 12) % 1920), gy - 250);
    c.drawImage(bg.near, -((t * 30) % 1920), gy - 210); c.drawImage(bg.near, 1920 - ((t * 30) % 1920), gy - 210);
    c.fillStyle = '#7A5230'; c.fillRect(0, gy, W, H - gy);
    c.fillStyle = '#4CB36B'; c.fillRect(0, gy - 6, W, 14);
  };

  RN.init = function (cv) {
    canvas = cv; ctx = cv.getContext('2d', { alpha: false });
    buildCars(); buildBackgrounds();
    RN.ctx = ctx;
  };

  /* While aiming the camera stays put (the anchor must not slide under the player's finger).
     Values chosen so the hand-off to the run camera at launch is a small nudge. */
  RN.setSlingCamera = function (anchorX) { cam.zoom = 1; cam.x = anchorX - 334; cam.y = -400; };

  root.RN = RN;
})(window);
