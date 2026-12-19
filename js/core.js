/* Sonnet Dash core: pure game logic (physics, terrain, economy). No DOM here,
   so it also runs under Node for tests/sim.js. */
(function (root) {
  'use strict';
  var SD = {};

  SD.G = 1500;          // air gravity, px/s^2
  SD.GS = 0.62 * 1500;  // gravity along slopes on the ground
  SD.R = 20;            // car centre height above ground (wheel radius 14 x 1.25 scale + body offset)
  SD.PX_PER_M = 30;     // 30 world px = 1 metre
  SD.START_X = 120;
  SD.STEP = 8;          // terrain sample spacing
  SD.MAX_LEVEL = 99;
  SD.MAX_RUN_TIME = 150;

  var PI = Math.PI;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function wrap(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  SD.clamp = clamp; SD.wrap = wrap;

  SD.rng = function (seed) {           // mulberry32
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------- Cars (art lives in render.js; stats come from levels) ---------- */
  SD.LEVELS_PER_CAR = 5;
  SD.CARS = [
    { name: 'Rustbucket',   blurb: 'Held together by hope.' },
    { name: 'Pepper Wagon', blurb: 'Spicy little family hauler.' },
    { name: 'Zippy Bug',    blurb: 'Small, quick, a bit smug.' },
    { name: 'Dune Dasher',  blurb: 'Loves hills and hates brakes.' },
    { name: 'Comet GT',     blurb: 'Leaves a tail of sparkles.' },
    { name: 'Rocket Rascal', blurb: 'Why drive when you can fly?' }
  ];
  SD.carIndex = function (carLevel) {
    return Math.min(SD.CARS.length - 1, Math.floor((carLevel - 1) / SD.LEVELS_PER_CAR));
  };

  /* ---------- Economy ---------- */
  var COST = { L: [30, 1.28], C: [40, 1.30], I: [45, 1.28] };
  SD.cost = function (kind, level) {         // price to go from `level` to level+1
    var c = COST[kind];
    return Math.round(c[0] * Math.pow(c[1], level - 1));
  };

  SD.newSave = function () { return { coins: 0, L: 1, C: 1, I: 1, best: 0, runs: 0, muted: false }; };

  SD.stats = function (save) {
    var L = save.L, C = save.C, I = save.I, c = C - 1, k = SD.carIndex(C);
    return {
      launchSpeed: Math.min(4200, 900 + 110 * (L - 1)),   // linear: every Launcher level adds real air time
      thrust: 110 + 7 * c + 45 * k,
      fuel: 0.8 + 0.06 * c + 0.3 * k,        // the engine helps on the ground; the sling decides the run
      top: 560 + 14 * c + 70 * k,
      tilt: 3.0 + 0.04 * c + 0.2 * k,
      assist: 0.45 + 0.015 * c + 0.06 * k,
      roll: Math.max(52, 90 - 0.9 * c - 3 * k),
      income: 1 + 0.25 * (I - 1),
      carIdx: k
    };
  };

  /* ---------- Terrain ---------- */
  function Terrain(seed) {
    this.r = SD.rng(seed);
    this.X0 = -400;
    this.H = [];
    this.coins = {};      // bucket -> [coin]
    this.pads = [];       // [x0,x1]
    this.muds = [];
    this.ramps = [];      // [x0,x1,rise]
    this.segX = this.X0;
    this.segY = 0;
    this.first = true;
    this.ensure(3000);
  }

  Terrain.prototype.addCoin = function (x, y) {
    var b = Math.floor(x / 256);
    (this.coins[b] || (this.coins[b] = [])).push({ x: x, y: y, taken: false });
  };

  Terrain.prototype.genSegment = function () {
    var r = this.r, x0 = this.segX, y0 = this.segY, STEP = SD.STEP, X0 = this.X0;
    var dx, y1, ramp = null, pad = null, mud = null;
    if (this.first) {              // flat launch pad
      dx = 920; y1 = 0; this.first = false;
    } else {
      dx = 380 + r() * 460;
      var amp = 50 + Math.min(170, x0 / 150);
      var dy = (r() * 2 - 1) * amp;
      var lim = 0.42 * dx;
      dy = clamp(dy, -lim, lim);
      y1 = y0 + dy;
      if (y1 > 240) y1 = y0 - Math.abs(dy);
      if (y1 < -520) y1 = y0 + Math.abs(dy);
      var roll = r();
      if (x0 > 1200 && roll < 0.38) {
        var rise = 55 + r() * 55;
        var rx = x0 + 100 + r() * (dx - 330);
        ramp = [rx, rx + 150, rise];
        if (r() < 0.5) pad = [rx - 260, rx - 110];     // a boost pad on the run-up to about half the ramps
      } else if (roll < 0.58) {
        var px = x0 + 80 + r() * (dx - 300);
        pad = [px, px + 150];
      } else if (roll < 0.72) {
        var mx = x0 + 80 + r() * (dx - 380);
        mud = [mx, mx + 230];
      }
    }
    // sample heights
    var n0 = Math.round((x0 - X0) / STEP);
    var n1 = Math.round((x0 + dx - X0) / STEP);
    for (var n = n0; n < n1; n++) {
      var x = X0 + n * STEP;
      var t = (x - x0) / dx;
      var h = y0 + (y1 - y0) * (1 - Math.cos(PI * t)) / 2;
      if (ramp && x >= ramp[0] && x < ramp[1]) h -= ramp[2] * (x - ramp[0]) / (ramp[1] - ramp[0]);
      this.H[n] = h;
    }
    var xEnd = X0 + n1 * STEP;
    // features and coins
    if (ramp) {
      this.ramps.push(ramp);
      var ax = ramp[1] + 60;
      for (var i = 0; i < 6; i++) {
        var cx = ax + i * 70;
        var gy = y0 + (y1 - y0) * (1 - Math.cos(PI * (cx - x0) / dx)) / 2;
        this.addCoin(cx, gy - 120 - 70 * Math.sin(PI * i / 5) - ramp[2] * 0.4);
      }
    }
    if (pad) this.pads.push(pad);
    if (mud) this.muds.push(mud);
    if (!ramp && x0 > 600 && r() < 0.5) {
      var sx = x0 + 60 + r() * Math.max(10, dx - 420);
      for (var j = 0; j < 6; j++) {
        var qx = sx + j * 56;
        var hy = y0 + (y1 - y0) * (1 - Math.cos(PI * clamp((qx - x0) / dx, 0, 1))) / 2;
        this.addCoin(qx, hy - 36);
      }
    }
    this.segX = xEnd; this.segY = y1;
    this.H[n1] = y1;       // closing vertex, overwritten by next segment's first sample
  };

  Terrain.prototype.ensure = function (x) {
    while (this.segX < x + 3000) this.genSegment();
  };

  Terrain.prototype.h = function (x) {
    var f = (x - this.X0) / SD.STEP;
    if (f < 0) return this.H[0];
    var i = Math.floor(f);
    if (i + 1 >= this.H.length) { this.ensure(x); }
    var fr = f - i;
    return this.H[i] + (this.H[i + 1] - this.H[i]) * fr;
  };

  Terrain.prototype.slope = function (x) {   // angle, + = downhill to the right
    return Math.atan2(this.h(x + 14) - this.h(x - 14), 28);
  };

  Terrain.prototype.rampAt = function (x) {      // the ramp whose surface covers x, or null
    var L = this.ramps;
    for (var i = L.length - 1; i >= 0 && i >= L.length - 60; i--) {
      if (x >= L[i][0] && x <= L[i][1]) return L[i];
      if (L[i][1] < x - 2000) break;
    }
    return null;
  };
  Terrain.prototype.rampLip = function (x0, x1) { // a ramp lip crossed while going from x0 to x1
    var L = this.ramps;
    for (var i = L.length - 1; i >= 0 && i >= L.length - 60; i--) {
      if (L[i][1] > x0 && L[i][1] <= x1) return L[i];
      if (L[i][1] < x0 - 2000) break;
    }
    return null;
  };

  function inAny(list, x) {
    for (var i = list.length - 1; i >= 0 && i >= list.length - 60; i--) {
      if (x >= list[i][0] && x <= list[i][1]) return true;
      if (list[i][1] < x - 2000) break;
    }
    return false;
  }
  Terrain.prototype.featureAt = function (x) {   // 0 none, 1 boost pad, 2 mud
    if (inAny(this.pads, x)) return 1;
    if (inAny(this.muds, x)) return 2;
    return 0;
  };

  SD.Terrain = Terrain;

  /* ---------- Run ---------- */
  SD.newRun = function (seed, st) {
    var terrain = new Terrain(seed);
    var car = {
      x: SD.START_X, y: terrain.h(SD.START_X) - SD.R,
      vx: 0, vy: 0, v: 0, a: 0, w: 0, ground: true,
      fuel: st.fuel, stall: 0, rot: 0
    };
    return {
      terrain: terrain, car: car, st: st, t: 0, state: 'ready',
      maxX: SD.START_X, pickups: 0, flips: 0, perfect: 0, events: [], airT: 0, padOn: false,
      flightFlips: 0, streak: 0, landBonus: 0, bigAir: 0
    };
  };

  SD.launch = function (run, angle, power) {
    var c = run.car, st = run.st;
    var sp = st.launchSpeed * (0.3 + 0.7 * clamp(power, 0, 1));
    c.ground = false;
    c.vx = Math.cos(angle) * sp; c.vy = -Math.sin(angle) * sp;
    c.a = -angle; c.w = 0; c.y -= 4; c.rot = 0;
    run.state = 'run';
    run.events.push({ type: 'launch' });
  };

  function land(run) {
    var c = run.car, T = run.terrain;
    var s = T.slope(c.x);
    var diff = Math.abs(wrap(c.a - s));
    var cs = Math.cos(s), sn = Math.sin(s);
    var vt = c.vx * cs + c.vy * sn;
    if (vt < 40) vt = 40;
    var q = clamp(1 - diff / 0.8, 0, 1);
    var keep = 0.38 + 0.62 * q;
    var wipe = diff > 1.45;
    if (wipe) keep = 0.3;
    var perfect = !wipe && diff < 0.3;
    var v = vt * keep;
    var streak = 0, big = false;
    if (perfect) { v *= 1.25; run.perfect++; streak = ++run.streak; run.landBonus += 3 * Math.min(4, streak) - 3; }
    else run.streak = 0;
    if (wipe) { run.flips -= run.flightFlips; }          // a flip that ends in a crash does not pay
    if (!wipe && run.airT > 1.5) { big = true; run.bigAir++; }
    run.flightFlips = 0;
    c.v = v; c.ground = true; c.y = T.h(c.x) - SD.R; c.w = 0;
    run.events.push({ type: 'land', q: q, perfect: perfect, wipe: wipe, air: run.airT, streak: streak, big: big });
    run.airT = 0;
  }

  /* tilt: -1..1, +1 = nose up. */
  SD.step = function (run, dt, tilt) {
    if (run.state !== 'run') return;
    var c = run.car, st = run.st, T = run.terrain, G = SD.G, R = SD.R;
    run.t += dt;
    T.ensure(c.x + 2500);

    if (c.ground) {
      var rp = T.rampAt(c.x);
      var s = rp ? -Math.atan(rp[2] / (rp[1] - rp[0])) : T.slope(c.x);   // on a ramp use its own angle (the centred slope sees the drop behind the lip)
      var v = c.v + SD.GS * Math.sin(s) * dt - st.roll * dt;
      var f = T.featureAt(c.x);
      run.padOn = f === 1;
      if (f === 1) v += 1300 * dt;
      else if (f === 2) v -= 450 * dt;
      if (c.fuel > 0 && v < st.top) { v += st.thrust * dt; c.fuel -= dt; }
      if (v < 0) v = 0;
      var cs = Math.cos(s), sn = Math.sin(s);
      var vx = v * cs, vy = v * sn;
      var nx = c.x + vx * dt;
      var gy = T.h(nx) - R;
      var fy = c.y + vy * dt + 0.5 * G * dt * dt;
      var lip = rp && v > 60 ? T.rampLip(c.x, nx) : null;
      if (lip) {                       // real take-off: leave the lip along the ramp's own angle
        var ra = -Math.atan(lip[2] / (lip[1] - lip[0]));
        c.ground = false; c.x = lip[1] - 1; c.y = T.h(lip[1] - 1) - R; c.vx = v * Math.cos(ra); c.vy = v * Math.sin(ra);
        c.a = ra; c.w = 0; c.rot = 0; run.airT = 0; run.flightFlips = 0;
        run.events.push({ type: 'air' }); run.events.push({ type: 'ramp' });
      } else if (fy < gy - 1.5 && v > 60) {
        c.ground = false; c.vx = vx; c.vy = vy; c.w = 0; c.rot = 0; run.airT = 0; run.flightFlips = 0;
        run.events.push({ type: 'air' });
      } else {
        c.x = nx; c.y = gy; c.v = v;
        c.a += wrap(s - c.a) * Math.min(1, 14 * dt);
        if (v < 25 && c.fuel <= 0) c.stall += dt; else c.stall = 0;
      }
    }
    if (!c.ground) {
      run.airT += dt;
      c.vy += G * dt;
      c.vx *= 1 - 0.03 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      var wt = -tilt * st.tilt;
      c.w += (wt - c.w) * Math.min(1, 12 * dt);
      if (tilt === 0) {
        var heading = Math.atan2(c.vy, c.vx);
        c.a += wrap(heading - c.a) * Math.min(1, st.assist * dt);
      }
      c.a = wrap(c.a + c.w * dt);
      c.rot += c.w * dt;
      if (c.rot > 2 * PI) { c.rot -= 2 * PI; run.flips++; run.flightFlips++; run.events.push({ type: 'flip' }); }
      else if (c.rot < -2 * PI) { c.rot += 2 * PI; run.flips++; run.flightFlips++; run.events.push({ type: 'flip' }); }
      if (c.y >= T.h(c.x) - R) land(run);
    }

    // coin pickups
    var b = Math.floor(c.x / 256);
    for (var bi = b - 1; bi <= b + 1; bi++) {
      var list = T.coins[bi];
      if (!list) continue;
      for (var i = 0; i < list.length; i++) {
        var co = list[i];
        if (co.taken) continue;
        var ddx = co.x - c.x, ddy = co.y - c.y;
        if (ddx * ddx + ddy * ddy < 1600) { co.taken = true; run.pickups++; run.events.push({ type: 'coin' }); }
      }
    }
    if (c.x > run.maxX) run.maxX = c.x;
    if (c.stall > 0.6 || run.t > SD.MAX_RUN_TIME) {
      run.state = 'done';
      run.events.push({ type: 'done' });
    }
  };

  SD.result = function (run) {
    var meters = Math.max(0, Math.floor((run.maxX - SD.START_X) / SD.PX_PER_M));
    var distCoins = Math.floor(meters * run.st.income);
    var bonus = run.pickups * 2 + run.flips * 5 + run.perfect * 3 + run.landBonus + run.bigAir * 5;
    return { meters: meters, distCoins: distCoins, bonus: bonus, coins: distCoins + bonus,
             pickups: run.pickups, flips: run.flips, perfect: run.perfect, bigAir: run.bigAir, time: run.t };
  };

  /* Zoom the camera out a little at speed. */
  SD.zoomFor = function (speed) { return clamp(1 / (1 + speed / 1800), 0.58, 1); };

  if (typeof module !== 'undefined' && module.exports) module.exports = SD;
  else root.SD = SD;
})(typeof window !== 'undefined' ? window : this);
