# Opus review: Sonnet Dash (round 1, 2D)

Read-only review by Opus 5.5 (high effort), 2026-12-19. No game code was changed. I read PLAN.md,
STATUS.md, CONTEXT-LOG.md and every file in the repo, ran `tests/sim.js`, wrote small headless
probes against `js/core.js` (300 seeded runs per case), and took screenshots of the live site at a
960x540 TV-sized viewport. Nothing here was measured on a Chromecast.

Numbers below marked "measured" come from those probes. px/s is world pixels per second
(30 px = 1 m).

## 1. Real bugs and perf risks, ranked

### Bugs

1. **Ramps almost never launch the car (measured).** `Terrain.slope(x)` samples 14 px each side. In
   the last 14 px before a ramp lip it already sees the drop behind the lip, so the slope reads about
   65 to 70 degrees downhill. The ground step turns speed into that direction, and the car leaves
   the lip falling. Over 300 runs per level, the car left a lip going up only 3 of 168 times at
   level 1, 14 of 557 at level 10 and 271 of 1,817 at level 25 (only very fast cars skip the bad
   frame). In play, a ramp is a step down, not a jump.
   *Fix:* in `SD.step`, when a grounded car crosses `ramp[1]` (keep the last ramp index on the run),
   set `ground = false` with velocity along the ramp's own angle `-atan(rise / 150)` at the current
   speed, then skip the normal ground step for that frame. Also use a one-sided slope
   (`h(x) - h(x - 14)`) for the take-off direction on any frame that goes airborne.
2. **The aim dots show the wrong flight.** `render.js` draws the trajectory with a fixed
   `300 + power * 600` px/s. The real launch speed is `st.launchSpeed * (0.3 + 0.7 * power)`:
   156 to 520 px/s at Launcher 1, and about 1,400 at Launcher 30. Early on the dots promise about
   twice the real distance. Late they promise less. Pass the real speed in `opts` and use it.
3. **The Launcher upgrade barely changes distance (measured).** Launcher 1 to 60 adds only 60 to
   80 m at any Car level (Car 10: 125 m at L1, 193 m at L60). Distance comes from the engine boost
   and rolling, not the sling. Air time is about 0.5 s per run at level 1, 1 s at level 10 and 2 s at
   level 25, in runs of 6 to 16 s. A third of the shop is close to useless, and the slingshot is not
   the star. (The fix is a tuning job; see fun item 1.)
4. **The sling and the flight use Right in opposite ways.** In the sling, Up or Right raises the
   angle. In flight, Right tilts the nose down. On a TV remote that is the same button meaning
   opposite things a second apart. Use only Up and Down for the angle in the sling, and say so on
   the pad page.
5. **Flip bonus is paid even when the car then crashes.** `run.flips` counts a full turn in the air.
   Landing upside down still keeps the +5. Count a flip only if the next landing is not a wipe.
6. **Popups stack exactly on top of each other.** `drawHud` uses `150 - p.t * 30 + i * 0`, so
   "PERFECT! +3" and "FLIP! +5" from one landing overlap and blur. Use `i * 52`.
7. **Wheel spin depends on the draw rate.** `carSpin` adds a fixed `1/60` per draw. When the game
   drops to 30 fps drawing, wheels spin at half speed. Pass `dt` into `drawScene`.
8. **The results screen focuses AGAIN, not the garage.** A kid mashing OK skips the shop every time,
   so upgrades sit unbought. Focus GARAGE when any upgrade is affordable, and AGAIN otherwise.
9. **The phone pad code changes every time the TV page loads.** After the TV app restarts,
   everyone must type a new code. Keep the last code in localStorage and try it first.

### Perf risks (unmeasured on the Chromecast)

1. **Canvas 2D fill cost per frame.** Each drawn frame blits the full-screen sky, 6 parallax layer
   draws, fills the terrain polygon twice (the second at 35% alpha for the dirt band), strokes it 14 px
   wide with round joins, allocates a new `Path2D`, and calls `strokeText` 5 to 8 times for the HUD.
   The adaptive drop to 30 fps and then to fewer layers is a good safety net, but it reacts only after
   about 45 drawn frames. Cheap wins: draw the dirt band as a second solid path built in the same
   loop (no alpha), use `lineJoin = 'bevel'`, and cache the HUD text in a small offscreen canvas that
   is redrawn only when the number changes. Check `?fps=1` on the TV first.
2. **Soft picture on the TV.** The canvas is 960x540 scaled up by CSS, so on a 1080p TV the car art
   and HUD are blown up 2x (4x on 4K). This is the cheap choice and probably right for the
   Chromecast. If `?fps=1` shows quality 0 holding 60 fps, try a 1280x720 backing store.
3. **Rays on the evolve screen** are 12 large alpha triangles over the whole screen. It is a menu at
   30 fps, so it is low risk.

## 2. Make it more fun, ranked

Each item names a target you can check with `node tests/sim.js` or a short probe.

1. **Make the flight the game.** Today a run is mostly rolling. Retune so the sling decides the run:
   - `launchSpeed = 900 + 110 * (L - 1)`, capped at 4,200 px/s (instead of the saturating exp).
   - Cut the engine boost: `fuel: 0.8 + 0.06 * c + 0.3 * k`, so it helps on the ground but does not
     carry the run.
   - Targets: air time at least 1.5 s per run at level 1 and 3 s at level 10. Launcher 1 to 20 should
     at least double the distance at Car 1. Re-run the greedy bot and keep the first evolution
     under 2 minutes.
2. **Real ramps as skill targets** (after bug 1). Draw a visible kicker (orange wedge with chevrons),
   put a boost pad 200 px before about half of them, and pay "BIG AIR!" +5 coins for air time over
   1.5 s. Place a coin arc along the flight path the ramp produces, not a fixed height.
3. **Make landing skill pay.** Right now not steering is nearly as good as steering well (level 10:
   179 m with a perfect-landing bot, 150 m with no input). Change perfect landings to +25% speed
   (not +70 px/s), make the perfect window 0.3 rad, and add a landing streak: 2, 3, 4 perfect
   landings in a row show "x2", "x3", "x4" and multiply landing coins. Draw a thin line under the car
   in the air that shows the ground slope where it will land, so kids can learn to match it.
4. **A "best distance" flag in the world.** Plant a flag post at the player's best distance. Seeing
   it come into view and passing it ("NEW BEST!" popup plus a fanfare in the run, not only on the
   results) is the strongest pull in this genre. Also put small distance signs every 100 m.
5. **Juice on the big moments.** Launch: a short camera zoom-in then out, plus a 0.15 s screen shake.
   Landing: squash the car to 85% height for 0.1 s and shake by the landing speed. Speed lines
   (a few white streaks in screen space) above 60 km/h. Coins: a "+2" floater at the coin and a
   small magnet radius (pull coins within 80 px). All of these are cheap shapes, no new images.
6. **Clear goals in the garage.** Show a bar "Next car: Zippy Bug in 3 Car levels" under the car
   name, and make affordable upgrade cards pulse. On the results screen, count the coins up and
   name the cheapest affordable upgrade ("You can buy Launcher level 7!").
7. **Shorten the late wait.** The bot reaches car 5 at 18 minutes and car 6 at 46. That last
   27 minutes is the same runs over and over. Lower the Car cost growth from 1.30 to 1.22, and give
   every Car level a small visible change (paint stripe, spoiler, exhaust, roof light) so each buy
   shows on the car, not only every 5th.
8. **Places to go.** Swap the palette every 400 m: meadow, desert (sand ground, orange sky), snow
   (white ground, pale sky), then night with stars. Only colors and one prop shape change, so it
   costs nothing per frame.
9. **Make flips reachable.** Air time is too short for a flip until late. After item 1 lands, check
   that a full flip is possible from about level 8, and scale the flip bonus with the car tier.

## 3. Verdict

The bones are good. The menus are clean and big enough for a TV, the economy is tested, and the
phone pad and offline support work. But it plays more like a hill-roller than a slingshot game:
the sling and the air, which are the heart of the genre, matter least. Ramps are broken, the
Launcher upgrade does little, and skill barely changes the result. Fix ramps and the aim dots,
then do fun items 1 to 4, and it becomes a real genre game. Before that, it is about halfway there.

## Review cost

Both reviews (this one and sonnet-evolve's) ran in one session, so the tokens below are for both
together. Do not add them twice.

Measured from this session's transcript (unique API calls, last usage record per call), up to the
last call before this section was written. Writing the files, committing, pushing and the summary post
add about 6 more calls, roughly $0.40 at Opus prices, not counted here.

| | Calls | Input | Output | Cache read | Cache write |
|---|---|---|---|---|---|
| Tokens | 32 | 66 | 46,774 | 6,940,076 | 244,168 |

| Price | Input | Output | Cache read | Cache write | Total |
|---|---|---|---|---|---|
| Opus 5.5 ($4 / $20 / $0.20 / $5 per M) | $0.00 | $0.94 | $1.39 | $1.22 | **$3.54** |
| Same tokens at Sonnet 5.5 prices (half) | $0.00 | $0.47 | $0.69 | $0.61 | **$1.77** |

The Sonnet line is a repricing of these tokens, not a guess at what Sonnet would have used.
No compaction and no context loss. The probes and screenshots ran under `polite` on Nick's PC
(about 1 minute of CPU in total).
