/* Sonnet Dash app: state machine, input (remote / keyboard / touch / phone pad), UI, audio, save. */
(function () {
  'use strict';
  var SD = window.SD, RN = window.RN, Net = window.Net;
  var W = 960, H = 540;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), stage = $('stage');
  RN.init(cv);
  var ctx = RN.ctx;
  var params = new URLSearchParams(location.search);

  /* ---------------- save ---------------- */
  var KEY = 'sonnetdash.v1';
  function load() {
    var s = SD.newSave();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var o = JSON.parse(raw); for (var k in s) if (typeof o[k] === typeof s[k]) s[k] = o[k]; }
    } catch (e) {}
    s.L = SD.clamp(Math.floor(s.L) || 1, 1, SD.MAX_LEVEL);
    s.C = SD.clamp(Math.floor(s.C) || 1, 1, SD.MAX_LEVEL);
    s.I = SD.clamp(Math.floor(s.I) || 1, 1, SD.MAX_LEVEL);
    if (!(s.coins >= 0)) s.coins = 0;
    return s;
  }
  var save = load();
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }
  // test helpers: ?coins=5000&C=10&L=5&I=5
  if (params.has('coins')) save.coins += Math.max(0, parseInt(params.get('coins'), 10) || 0);
  ['L', 'C', 'I'].forEach(function (k) { if (params.has(k)) save[k] = SD.clamp(parseInt(params.get(k), 10) || 1, 1, SD.MAX_LEVEL); });

  function fmt(n) { return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* ---------------- audio (tiny WebAudio blips) ---------------- */
  var AC = null;
  function audio() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = false; } }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    if (save.muted) return;
    var a = audio(); if (!a) return;
    var t0 = a.currentTime + (delay || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(vol || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  var SFX = {
    click: function () { tone(520, 520, 0.05, 'square', 0.05); },
    launch: function () { tone(180, 700, 0.35, 'sawtooth', 0.09); },
    coin: function () { tone(880, 880, 0.06, 'square', 0.06); tone(1320, 1320, 0.09, 'square', 0.06, 0.06); },
    land: function () { tone(120, 60, 0.12, 'triangle', 0.14); },
    perfect: function () { tone(660, 660, 0.08, 'triangle', 0.1); tone(990, 990, 0.12, 'triangle', 0.1, 0.08); },
    flip: function () { tone(500, 900, 0.15, 'triangle', 0.08); },
    oof: function () { tone(200, 90, 0.25, 'sawtooth', 0.1); },
    buy: function () { tone(660, 660, 0.07, 'square', 0.07); tone(880, 880, 0.1, 'square', 0.07, 0.07); },
    deny: function () { tone(160, 140, 0.18, 'square', 0.07); },
    evolve: function () { [392, 494, 587, 784, 988].forEach(function (f, i) { tone(f, f, 0.18, 'triangle', 0.1, i * 0.12); }); },
    done: function () { tone(440, 330, 0.25, 'triangle', 0.1); }
  };
  function sfx(n) { try { SFX[n](); } catch (e) {} }

  /* ---------------- toast ---------------- */
  var toastT = 0;
  function toast(msg, secs) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); toastT = secs || 1.6; }

  /* ---------------- screens & menu focus ---------------- */
  var SCREENS = ['garage', 'results', 'evolve', 'padinfo', 'pause'];
  function showScreen(name) { SCREENS.forEach(function (s) { $(s).classList.toggle('on', s === name); }); }
  var menu = { rows: [], r: 0, c: 0, back: null, lockUntil: 0 };
  function setMenu(rows, r, c, back) { menu.rows = rows; menu.r = r || 0; menu.c = c || 0; menu.back = back || null; refreshSel(); }
  function refreshSel() {
    var all = document.querySelectorAll('.btn.sel');
    for (var i = 0; i < all.length; i++) all[i].classList.remove('sel');
    var row = menu.rows[menu.r];
    if (row && row[menu.c]) row[menu.c].classList.add('sel');
  }
  function menuNav(k) {
    var rows = menu.rows; if (!rows.length) return;
    if (k === 'up' && menu.r > 0) menu.r--;
    else if (k === 'down' && menu.r < rows.length - 1) menu.r++;
    else if (k === 'left' && menu.c > 0) menu.c--;
    else if (k === 'right' && menu.c < rows[menu.r].length - 1) menu.c++;
    else if (k === 'ok') { if (performance.now() < menu.lockUntil) return; var el = rows[menu.r][menu.c]; if (el) el.click(); return; }
    else if (k === 'back') { if (menu.back) menu.back(); return; }
    else return;
    menu.c = Math.min(menu.c, rows[menu.r].length - 1);
    sfx('click'); refreshSel();
  }
  // hover/touch also moves the focus ring
  document.addEventListener('pointerover', function (e) {
    var el = e.target.closest ? e.target.closest('.btn') : null;
    if (!el) return;
    for (var r = 0; r < menu.rows.length; r++) { var c = menu.rows[r].indexOf(el); if (c >= 0) { menu.r = r; menu.c = c; refreshSel(); return; } }
  });

  /* ---------------- input ---------------- */
  var KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', ' ': 'ok', Escape: 'back', Backspace: 'back', GoBack: 'back', BrowserBack: 'back',
    w: 'up', s: 'down', a: 'left', d: 'right' };
  var CODEMAP = { 19: 'up', 20: 'down', 21: 'left', 22: 'right', 23: 'ok', 66: 'ok', 13: 'ok', 32: 'ok', 4: 'back', 27: 'back', 8: 'back' };
  var src = { kb: {}, pad: {} };
  var touchTilt = 0, usedTouch = false;
  function isHeld(k) { return !!(src.kb[k] || src.pad[k]); }
  function setKey(source, k, down) {
    var was = isHeld(k);
    if (down) src[source][k] = true; else delete src[source][k];
    if (down && !was) onPress(k);
  }
  function keyOf(e) { return KEYMAP[e.key] || (e.key && KEYMAP[e.key.toLowerCase()]) || CODEMAP[e.keyCode]; }
  window.addEventListener('keydown', function (e) {
    var k = keyOf(e);
    if (!k) return;
    e.preventDefault(); usedTouch = false;
    if (e.repeat) { if (state === 'garage' && (k === 'up' || k === 'down' || k === 'left' || k === 'right')) menuNav(k); return; }
    setKey('kb', k, true);
  });
  window.addEventListener('keyup', function (e) { var k = keyOf(e); if (k) { e.preventDefault(); setKey('kb', k, false); } });
  window.addEventListener('blur', function () { src.kb = {}; touchTilt = 0; });
  Net.onKey = function (k, down) { if (/^(up|down|left|right|ok|back)$/.test(k)) { usedTouch = false; setKey('pad', k, down); } };

  function tiltInput() {
    var t = 0;
    if (isHeld('up') || isHeld('left')) t += 1;
    if (isHeld('down') || isHeld('right')) t -= 1;
    if (t === 0) t = touchTilt;
    return t;
  }

  function onPress(k) {
    audio();
    if (state === 'sling') {
      if (k === 'ok') slingOk();
      else if (k === 'back') toGarage();
    } else if (state === 'run') {
      if (k === 'back') pauseGame();
    } else if (state === 'ending') {
      if (k === 'ok') finishRun();
    } else {
      menuNav(k);
    }
  }

  // pointer (touch / mouse) on the canvas for sling dragging and run steering
  var ptr = { down: false, id: -1, x: 0, y: 0 };
  function stagePos(e) {
    var r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  stage.addEventListener('pointerdown', function (e) {
    audio();
    if (state !== 'sling' && state !== 'run') return;
    if (e.target.closest && e.target.closest('.btn')) return;
    usedTouch = true;
    var p = stagePos(e); ptr.down = true; ptr.id = e.pointerId; ptr.x = p.x; ptr.y = p.y;
    if (state === 'run') touchTilt = p.x < W / 2 ? 1 : -1;
    else if (state === 'sling') { sling.pulling = true; slingDrag(p); }
    try { stage.setPointerCapture(e.pointerId); } catch (er) {}
  });
  stage.addEventListener('pointermove', function (e) {
    if (!ptr.down || e.pointerId !== ptr.id) return;
    var p = stagePos(e); ptr.x = p.x; ptr.y = p.y;
    if (state === 'run') touchTilt = p.x < W / 2 ? 1 : -1;
    else if (state === 'sling' && sling.pulling) slingDrag(p);
  });
  function pointerEnd(e) {
    if (!ptr.down || e.pointerId !== ptr.id) return;
    ptr.down = false; touchTilt = 0;
    if (state === 'sling' && sling.pulling) { sling.pulling = false; if (sling.power > 0.2) doLaunch(); else sling.power = 0; }
  }
  stage.addEventListener('pointerup', pointerEnd);
  stage.addEventListener('pointercancel', pointerEnd);

  /* ---------------- layout ---------------- */
  function resize() {
    var k = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.transform = 'scale(' + k + ')';
  }
  window.addEventListener('resize', resize); resize();

  /* ---------------- game state ---------------- */
  var state = 'garage';     // garage | sling | run | ending | results | evolve | padinfo | pause
  var run = null, sling = null, evo = null, endT = 0, lastRes = null;
  var ANCHOR_X = 200, ANCHOR_Y = -110;
  var hudT = 0, dustT = 0, sparkT = 0, netT = 0;
  var tGlobal = 0;

  function carCount() { return SD.CARS.length; }

  function nextEvolveLevel() {
    var idx = SD.carIndex(save.C);
    return idx >= carCount() - 1 ? null : (idx + 1) * SD.LEVELS_PER_CAR + 1;
  }

  function refreshGarage() {
    var st = SD.stats(save);
    $('coinsBadge').textContent = fmt(save.coins) + ' coins';
    $('bestTxt').textContent = 'BEST ' + fmt(save.best) + ' m';
    $('carName').textContent = SD.CARS[st.carIdx].name;
    var nx = nextEvolveLevel();
    $('carLv').textContent = nx ? 'Next car: ' + SD.CARS[st.carIdx + 1].name + ' in ' + (nx - save.C) + ' Car level' + (nx - save.C > 1 ? 's' : '') : 'Fully evolved!';
    var defs = {
      L: { el: 'upL', lv: save.L, ef: 'Launch power ' + Math.round(st.launchSpeed / 10) },
      C: { el: 'upC', lv: save.C, ef: 'Top speed ' + Math.round(st.top / SD.PX_PER_M * 3.6) + ' km/h' },
      I: { el: 'upI', lv: save.I, ef: 'Coins per meter x' + st.income.toFixed(2) }
    };
    ['L', 'C', 'I'].forEach(function (k) {
      var d = defs[k], el = $(d.el), max = d.lv >= SD.MAX_LEVEL, cost = SD.cost(k, d.lv);
      el.querySelector('.ef').textContent = d.ef;
      el.querySelector('.lv').textContent = 'Lv ' + d.lv;
      el.querySelector('.pr').textContent = max ? 'MAX' : fmt(cost);
      el.classList.toggle('max', max);
      el.classList.toggle('cant', !max && save.coins < cost);
    });
    $('sndBtn').textContent = 'SOUND: ' + (save.muted ? 'OFF' : 'ON');
  }

  function buy(k) {
    var lv = save[k];
    if (lv >= SD.MAX_LEVEL) { sfx('deny'); toast('Maxed out!'); return; }
    var cost = SD.cost(k, lv);
    if (save.coins < cost) { sfx('deny'); toast('Need ' + fmt(cost - save.coins) + ' more coins'); return; }
    var before = SD.carIndex(save.C);
    save.coins -= cost; save[k] = lv + 1; persist();
    var after = SD.carIndex(save.C);
    refreshGarage();
    if (after !== before) startEvolve(before, after); else { sfx('buy'); toast(({ L: 'Launcher', C: 'Car', I: 'Income' })[k] + ' level ' + save[k] + '!', 1.1); }
  }

  function toGarage() {
    state = 'garage'; run = null; RN.clearPopups(); touchTilt = 0;
    refreshGarage(); showScreen('garage');
    setMenu([[$('upL')], [$('upC')], [$('upI')], [$('goBtn'), $('padBtn'), $('sndBtn')]], 3, 0);
  }

  /* ---- sling ---- */
  function startSling() {
    var seed = ((Date.now() ^ (save.runs * 7919)) & 0x7fffffff) || 1;
    run = SD.newRun(seed, SD.stats(save)); run.bestM = save.best; run.bestHit = false;
    run.car.x = ANCHOR_X - 60; run.car.y = ANCHOR_Y + 30;
    sling = { angle: 0.7, power: 0, swinging: false, t: 0, pulling: false };
    state = 'sling'; showScreen('none'); menu.rows = []; refreshSel();
    RN.clearPopups(); RN.setSlingCamera(ANCHOR_X); positionSlingCar(); resetAdapt();
    sfx('click');
  }
  function slingCarPos() {
    var d = 40 + sling.power * 80;
    var cx = ANCHOR_X - Math.cos(sling.angle) * d;
    var cy = Math.min(ANCHOR_Y + Math.sin(sling.angle) * d, run.terrain.h(cx) - SD.R - 8);
    return { x: cx, y: cy };
  }
  function positionSlingCar() { var p = slingCarPos(); run.car.x = p.x; run.car.y = p.y; run.car.a = -sling.angle; }
  function slingOk() {
    if (!sling.swinging) { sling.swinging = true; sling.t = 0; sfx('click'); }
    else doLaunch();
  }
  function slingDrag(p) {
    // pointer in stage px -> pull vector relative to the anchor's on-screen position
    var z = RN.cam.zoom;
    var ax = (ANCHOR_X - RN.cam.x) * z, ay = (ANCHOR_Y - RN.cam.y) * z;
    var px = p.x - ax, py = p.y - ay, len = Math.sqrt(px * px + py * py);
    sling.power = SD.clamp(len / 140, 0, 1);
    sling.angle = SD.clamp(Math.atan2(py, -px), 0.18, 1.2);
    positionSlingCar();
  }
  function doLaunch() {
    if (state !== 'sling') return;
    var power = Math.max(0.15, sling.power);
    positionSlingCar();
    SD.launch(run, sling.angle, power);
    state = 'run'; sfx('launch'); hudT = 0;
  }

  /* ---- run ---- */
  var fixedAcc = 0;
  function stepRun(dt) {
    fixedAcc += dt;
    var n = 0, tilt = tiltInput();
    while (fixedAcc >= 1 / 60 && n < 5) {
      SD.step(run, 1 / 60, tilt); fixedAcc -= 1 / 60; n++;
      handleEvents();
      if (run.state === 'done') break;
    }
    if (n === 5) fixedAcc = 0;
    var c = run.car;
    // dust and trail effects
    dustT -= dt; sparkT -= dt;
    var ca = Math.cos(c.a), sa = Math.sin(c.a);
    if (c.ground && c.v > 150 && dustT <= 0) {
      dustT = 0.05;
      RN.spawn(c.x - ca * 32 - sa * 14, c.y + SD.R - 2, -c.v * 0.1, -20 - Math.random() * 20, 0.45, 5, '#D8C9A8', 0);
    }
    if (run.st.carIdx === 4 && sparkT <= 0 && (c.v > 200 || !c.ground)) {
      sparkT = 0.04;
      RN.spawn(c.x - ca * 56, c.y - sa * 56, -60 - Math.random() * 40, (Math.random() - 0.5) * 60, 0.5, 5, Math.random() < 0.5 ? RN.C.sky : RN.C.yellow, 2);
    }
    if (run.st.carIdx === 5 && sparkT <= 0 && !c.ground) {
      sparkT = 0.05;
      RN.spawn(c.x - ca * 70, c.y - sa * 70, -80, (Math.random() - 0.5) * 40, 0.6, 6, '#E8E8E8', 0);
    }
    var mNow = Math.floor((run.maxX - SD.START_X) / SD.PX_PER_M);
    if (run.bestM > 20 && !run.bestHit && mNow > run.bestM) { run.bestHit = true; RN.popup('NEW BEST!', RN.C.orange); sfx('evolve'); }
    RN.updateParticles(dt);
    if (run.state === 'done') { state = 'ending'; endT = 0; sfx('done'); }
  }
  function handleEvents() {
    var ev = run.events;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type === 'land') {
        var c = run.car;
        if (e.wipe) { RN.popup('OOF!', RN.C.red); sfx('oof'); }
        else if (e.perfect) { RN.popup('PERFECT' + (e.streak > 1 ? ' x' + Math.min(4, e.streak) : '') + '! +' + 3 * Math.min(4, e.streak), RN.C.yellow); sfx('perfect'); }
        else if (e.air > 0.6) { RN.popup('Nice landing', '#FFFFFF'); sfx('land'); }
        else sfx('land');
        if (e.big) { RN.popup('BIG AIR! +5', RN.C.green); sfx('flip'); }
        for (var j = 0; j < 5; j++) RN.spawn(c.x + (j - 2) * 8, c.y + SD.R - 2, (j - 2) * 40, -40 - Math.random() * 40, 0.5, 6, '#D8C9A8', 0);
      } else if (e.type === 'flip') { RN.popup('FLIP! +5', RN.C.sky); sfx('flip'); }
      else if (e.type === 'coin') sfx('coin');
    }
    ev.length = 0;
  }

  function canBuyAny() { return ['L', 'C', 'I'].some(function (k) { return save[k] < SD.MAX_LEVEL && save.coins >= SD.cost(k, save[k]); }); }
  function buyHint() {          // name the cheapest affordable upgrade
    var best = null;
    [['L', 'Launcher'], ['C', 'Car'], ['I', 'Income']].forEach(function (u) {
      if (save[u[0]] >= SD.MAX_LEVEL) return;
      var cost = SD.cost(u[0], save[u[0]]);
      if (save.coins >= cost && (!best || cost < best.cost)) best = { cost: cost, name: u[1], lv: save[u[0]] + 1 };
    });
    return best ? ['You can buy ' + best.name + ' level ' + best.lv + '!'] : [];
  }
  function finishRun() {
    if (state !== 'ending') return;
    var res = SD.result(run); lastRes = res;
    save.coins += res.coins; save.runs++;
    var newBest = res.meters > save.best; if (newBest) save.best = res.meters;
    persist();
    $('resTitle').textContent = res.meters >= 400 ? 'AMAZING RUN!' : (res.meters >= 150 ? 'GREAT RUN!' : 'NICE RUN!');
    $('resMeters').textContent = fmt(res.meters) + ' m';
    $('resBest').textContent = newBest ? 'NEW BEST!' : '';
    $('resLines').textContent = '';
    ['Distance ' + fmt(res.distCoins) + '  ·  Bonus ' + fmt(res.bonus) + ' coins',
     'Stars ' + res.pickups + '  ·  Flips ' + res.flips + '  ·  Perfect ' + res.perfect + (res.bigAir ? '  ·  Big air ' + res.bigAir : '')]
      .concat(buyHint())
      .forEach(function (line) { var d = document.createElement('div'); d.textContent = line; $('resLines').appendChild(d); });
    $('resTotal').textContent = '+' + fmt(res.coins) + ' coins';
    state = 'results'; showScreen('results');
    setMenu([[$('resGarage'), $('resAgain')]], 0, canBuyAny() ? 0 : 1, toGarage);   // point at GARAGE when there is something to buy
    menu.lockUntil = performance.now() + 700;
  }

  function pauseGame() { if (state !== 'run') return; state = 'pause'; showScreen('pause'); setMenu([[$('pResume')], [$('pGarage')]], 0, 0, resumeGame); }
  function resumeGame() { if (state !== 'pause') return; state = 'run'; showScreen('none'); menu.rows = []; refreshSel(); fixedAcc = 0; }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseGame(); });

  /* ---- evolve ---- */
  function startEvolve(oldIdx, newIdx) {
    evo = { t: 0, from: oldIdx, to: newIdx, flashed: false };
    state = 'evolve'; showScreen('evolve');
    $('evName').textContent = ''; $('evBlurb').textContent = ''; $('evTitle').style.opacity = 0; $('evOk').style.visibility = 'hidden';
    setMenu([[$('evOk')]], 0, 0, endEvolve);
    sfx('evolve');
  }
  function endEvolve() { if (evo.t < 1.1) return; evo = null; toGarage(); }

  /* ---- phone pad window ---- */
  function openPad() {
    state = 'padinfo'; showScreen('padinfo');
    $('padUrl').textContent = location.host.replace(/^www\./, '') + location.pathname.replace(/[^/]*$/, '') + 'pad.html';
    Net.onChange = refreshPad; Net.start(); refreshPad();
    setMenu([[$('padClose')]], 0, 0, closePad);
  }
  function refreshPad() {
    $('padCode').textContent = Net.code || '----';
    var s = Net.phones > 0 ? Net.phones + ' phone' + (Net.phones > 1 ? 's' : '') + ' connected!' :
      Net.status === 'error' ? Net.error :
      Net.status === 'ready' ? 'Waiting for a phone...' : 'Starting...';
    $('padStatus').textContent = s;
  }
  function closePad() { Net.onChange = null; toGarage(); }

  /* ---------------- button wiring ---------------- */
  $('upL').onclick = function () { buy('L'); };
  $('upC').onclick = function () { buy('C'); };
  $('upI').onclick = function () { buy('I'); };
  $('goBtn').onclick = function () { startSling(); };
  $('padBtn').onclick = openPad;
  $('sndBtn').onclick = function () { save.muted = !save.muted; persist(); refreshGarage(); sfx('click'); };
  $('resGarage').onclick = toGarage;
  $('resAgain').onclick = startSling;
  $('padClose').onclick = closePad;
  $('pResume').onclick = resumeGame;
  $('pGarage').onclick = function () { toGarage(); };
  $('evOk').onclick = endEvolve;

  /* ---------------- drawing for menu screens ---------------- */
  function drawEvolve() {
    var c = ctx, e = evo, t = e.t;
    RN.drawBackdrop(tGlobal, 470);
    // spinning rays
    c.save(); c.translate(480, 310);
    var rayA = Math.min(1, t * 1.5) * 0.35;
    c.globalAlpha = rayA; c.fillStyle = RN.C.yellow;
    for (var i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(520, -36); c.lineTo(520, 36); c.closePath(); c.fill(); }
    c.restore(); c.globalAlpha = 1;
    var spin = tGlobal * 6;
    if (t < 1.0) {
      var s = 2.6 + Math.sin(t * 28) * 0.08 * t;
      RN.drawCar(c, e.from, 480, 310, 0, s, spin, false);
    } else {
      if (!e.flashed) {
        e.flashed = true;
        $('evTitle').style.opacity = 1; $('evName').textContent = SD.CARS[e.to].name; $('evBlurb').textContent = SD.CARS[e.to].blurb;
        $('evOk').style.visibility = 'visible';
        for (var k = 0; k < 28; k++) { var a = Math.random() * 6.283, sp = 150 + Math.random() * 300; RN.spawn(480, 310, Math.cos(a) * sp, Math.sin(a) * sp, 0.9, 7, k % 2 ? RN.C.yellow : RN.C.sky, 2); }
      }
      var u = Math.min(1, (t - 1.0) * 2.2), bounce = 1 + Math.sin(u * Math.PI) * 0.25;
      RN.drawCar(c, e.to, 480, 310, 0, (1.2 + 1.6 * u) * bounce, spin, true);
    }
    RN.drawParticlesPublic();
    if (t > 0.85 && t < 1.15) { c.globalAlpha = 1 - Math.abs(t - 1.0) / 0.15; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  }

  /* ---------------- main loop ----------------
     Simulation advances every display frame. Drawing is paced by TIME (not by odd/even frames), so a 30 Hz
     display is not halved again. Adaptation uses the real gap between drawn frames, because on a TV the GPU
     backs up and the JS time alone (workEma) looks fine while the picture is slow. */
  var last = 0, frameN = 0, workEma = 4, renderEvery = 1, fpsEma = 60, showFps = params.has('fps');
  var drawAcc = 0, drawEma = 16.7, refMs = 16.7, winMin = 1, winN = 0, adaptN = 0, adaptHold = 0, calm = 0, retries = 0;
  function resetAdapt() { drawEma = renderEvery === 2 ? 33.3 : refMs; adaptN = 0; adaptHold = 1; }
  function adapt() {
    if (adaptHold > 0) { adaptHold--; return; }
    if (renderEvery === 1) {
      if (drawEma > Math.max(26, refMs * 1.45)) { renderEvery = 2; drawEma = 33.3; adaptHold = 2; calm = 0; }
    } else if (drawEma > 40 && RN.quality < 2) {            // even a locked 30 fps is missed: drop background layers
      RN.quality++; drawEma = 33.3; adaptHold = 2; calm = 0;
    } else if (drawEma < 35 && workEma < 3 && RN.quality === 0 && retries < 2) {   // 30 s of easy 30 fps: try 60 again (twice at most)
      if (++calm > 20) { renderEvery = 1; retries++; calm = 0; adaptHold = 2; drawEma = refMs; }
    } else calm = 0;
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    var now = ts / 1000, dt = Math.min(0.1, now - last); last = now;
    if (dt <= 0) return;
    tGlobal += dt; frameN++;
    fpsEma += (1 / dt - fpsEma) * 0.05;
    if (dt < winMin) winMin = dt;
    if (++winN >= 90) { refMs = Math.min(50, Math.max(8, winMin * 1000)); winMin = 1; winN = 0; }   // display refresh estimate
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }

    var w0 = performance.now();
    update(dt);
    var menuState = state !== 'sling' && state !== 'run' && state !== 'ending';
    drawAcc += dt;
    if ((menuState || renderEvery === 2) && drawAcc < 0.029) return;     // hold 30 fps: draw about every other frame
    var dd = drawAcc; drawAcc = 0;
    draw(dd);
    var work = performance.now() - w0;
    workEma += (work - workEma) * 0.05;
    if (!menuState) {
      drawEma += (Math.min(dd, 0.2) * 1000 - drawEma) * 0.06;
      if (++adaptN >= 45) { adaptN = 0; adapt(); }
    }
  }

  function update(dt) {
    if (state === 'sling') {
      var s = sling;
      if (!s.pulling) {
        var da = 0;
        if (isHeld('up')) da += 1;             // UP / DOWN only: Left and Right steer the nose in flight
        if (isHeld('down')) da -= 1;
        if (da) { s.angle = SD.clamp(s.angle + da * 0.9 * dt, 0.18, 1.2); }
        if (s.swinging) { s.t += dt; var ph = (s.t * 0.85) % 2; s.power = ph < 1 ? ph : 2 - ph; }
        positionSlingCar();
      }
      RN.setSlingCamera(ANCHOR_X);
    } else if (state === 'run') {
      stepRun(dt);
      RN.setCamera(run, dt, false);
    } else if (state === 'ending') {
      endT += dt; stepEnding(dt);
      RN.setCamera(run, dt, false);
      if (endT > 0.9) finishRun();
    } else if (state === 'evolve') {
      evo.t += dt; RN.updateParticles(dt);
    }
    // push a little state to connected phones
    netT += dt;
    if (netT > 0.3 && Net.phones > 0) {
      netT = 0;
      Net.send({ p: state, m: run ? Math.max(0, Math.floor((run.maxX - SD.START_X) / SD.PX_PER_M)) : 0, c: Math.floor(save.coins) });
    }
  }
  function stepEnding(dt) { RN.updateParticles(dt); }

  function draw(dt) {
    if (state === 'sling') {
      RN.drawScene(run, tGlobal, 'sling', { angle: sling.angle, power: sling.power, anchorX: ANCHOR_X, anchorY: ANCHOR_Y, launchSpeed: run.st.launchSpeed });
      var msg = usedTouch ? 'Drag back and let go to launch!' : (sling.swinging ? 'OK again to LAUNCH!' : 'UP / DOWN: aim      OK: set power');
      RN.drawSlingHud({ angle: sling.angle, power: sling.power, msg: msg });
    } else if (state === 'run' || state === 'ending') {
      RN.drawScene(run, tGlobal, 'run');
      RN.drawHud(run, dt);
      if (save.runs < 3 && run.t < 5 && state === 'run') RN.outlined(ctx, 'UP = nose up, DOWN = nose down. Land flat!', W / 2, 230, 30, '#FFFFFF', 'center');
    } else if (state === 'evolve') {
      drawEvolve();
    } else {
      RN.drawBackdrop(tGlobal, state === 'garage' ? 340 : 470);
      var idx = SD.carIndex(save.C);
      if (state === 'garage' || state === 'results' || state === 'pause' || state === 'padinfo') {
        if (state === 'garage') RN.drawCar(ctx, idx, 175, 340 - 16 * 2.4 - 2, Math.sin(tGlobal * 1.6) * 0.02, 2.4, tGlobal * 3, false);
      }
    }
    if (showFps) RN.outlined(ctx, Math.round(1000 / drawEma) + ' fps  q' + RN.quality + '  e' + renderEvery + '  w' + workEma.toFixed(1), W / 2, H - 12, 24, '#fff', 'center');
  }

  // boot
  toGarage();
  requestAnimationFrame(function (ts) { last = ts / 1000; requestAnimationFrame(frame); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  window.SDG = { get state() { return state; }, perf: function () { return { work: workEma, fps: fpsEma, drawMs: drawEma, refMs: refMs, q: RN.quality, every: renderEvery }; }, save: save, get run() { return run; }, RN: RN, SD: SD, press: onPress };
})();
