/* Headless physics + economy check. Run: node tests/sim.js [skill 0..1] */
const SD = require('../js/core.js');
const skill = process.argv[2] === undefined ? 1 : parseFloat(process.argv[2]);

function playRun(seed, st, rnd) {
  const run = SD.newRun(seed, st);
  const ang = skill >= 0.5 ? 0.62 : 0.4 + rnd() * 0.6;
  const pow = skill >= 0.5 ? 0.95 : 0.55 + rnd() * 0.45;
  SD.launch(run, ang, pow);
  let steps = 0;
  while (run.state === 'run' && steps < 60 * 200) {
    const c = run.car;
    let tilt = 0;
    if (!c.ground && skill >= 0.5) {
      const desired = run.terrain.slope(c.x + c.vx * 0.25);
      tilt = SD.clamp(-SD.wrap(desired - c.a) * 4, -1, 1);
    }
    SD.step(run, 1 / 60, tilt);
    if (!isFinite(c.x) || !isFinite(c.y) || !isFinite(c.a)) throw new Error('NaN in sim at seed ' + seed);
    steps++;
  }
  if (run.state === 'run') throw new Error('run did not finish, seed ' + seed);
  return SD.result(run);
}

// determinism
{
  const st = SD.stats(SD.newSave());
  const a = playRun(7, st, () => 0.5), b = playRun(7, st, () => 0.5);
  if (a.meters !== b.meters) throw new Error('not deterministic');
}

// economy: greedy cheapest-upgrade bot, 6s menu overhead per run
const rnd = SD.rng(1234);
const save = SD.newSave();
let t = 0, seed = 1, lastIdx = 0;
const marks = [];
while (t < 60 * 90 && save.C < SD.MAX_LEVEL) {
  const st = SD.stats(save);
  const r = playRun(seed++, st, rnd);
  t += r.time + 6; save.coins += r.coins; save.runs++;
  if (r.meters > save.best) save.best = r.meters;
  let bought = true;
  while (bought) {
    bought = false;
    const opts = [['C', SD.cost('C', save.C)], ['L', SD.cost('L', save.L)], ['I', SD.cost('I', save.I)]]
      .sort((x, y) => x[1] - y[1]);
    if (save.coins >= opts[0][1]) { save.coins -= opts[0][1]; save[opts[0][0]]++; bought = true; }
  }
  const idx = SD.carIndex(save.C);
  if (idx > lastIdx) { lastIdx = idx; marks.push(`car ${idx} (${SD.CARS[idx].name}) after ${(t / 60).toFixed(1)} min, run ${save.runs}, last run ${r.meters} m, L${save.L} C${save.C} I${save.I}`); }
  if (save.runs % 15 === 1 || save.runs < 6) console.log(`run ${String(save.runs).padStart(3)} t=${(t / 60).toFixed(1)}m dist=${String(r.meters).padStart(5)}m coins+${String(r.coins).padStart(5)} lv L${save.L} C${save.C} I${save.I} air flips=${r.flips} perfect=${r.perfect}`);
}
console.log('skill', skill);
console.log(marks.join('\n') || 'no evolutions');
console.log(`final: L${save.L} C${save.C} I${save.I}, best ${save.best} m, runs ${save.runs}, ${(t / 60).toFixed(1)} min`);
