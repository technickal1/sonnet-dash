# Sonnet Dash — plan

Original family slingshot-car game. Launch with a slingshot, coast, steer, earn coins by distance, buy three upgrades, and evolve the car from a junker to a rocket car. All names, cars and art are our own (drawn in code, no image assets).

## Platforms and controls
- Static web game on GitHub Pages, also an installable PWA (manifest + service worker, offline after first load).
- **TV remote (D-pad + OK)**: big-screen layout, text sized for 10 feet, no scrolling screens, focus ring on every button.
- **Phone / iPad touch**: same page, big touch targets, tap or drag to sling, hold left/right half to tilt.
- **Phone as Wi-Fi controller**: TV shows a 4-letter room code. Phone opens `pad.html`, types the code, and becomes a big-button controller. Uses WebRTC data channels via the vendored PeerJS client; the public PeerJS broker is used only for the handshake, and on one Wi-Fi network the game data stays local. If the broker is unreachable the game still plays with D-pad/touch and says so.

## Game rules
- **Sling**: Left/Right (or Up/Down) picks launch angle; OK starts the pull-back and the power bar swings; OK again releases. Power is capped by the Launcher level.
- **Coast**: after launch the car flies, lands and rolls on rolling hills. You only steer: Up/Left tilts nose up, Down/Right tilts nose down. Match the slope when landing to keep speed; bad landings lose speed. Downhill speeds you up, uphill slows you. Small engine fuel gives a short push on the ground. Boost pads give speed, mud slows, ramps launch you.
- **Run ends** when the car has nearly stopped on the ground. Kid-friendly: no crashes, no game over screen, just "Nice run!".
- **Coins**: coins = distance (m) × income multiplier, plus coin pickups in the air.
- **Upgrades** (costs grow ~1.3x per level): **Launcher** (launch power), **Car** (top speed, engine fuel, handling), **Income** (coins per meter).
- **Evolution**: every 5 Car levels the car becomes a new model with new art and a stat jump: Rustbucket → Pepper Wagon → Zippy Bug → Dune Dasher → Comet GT → Rocket Rascal. A short evolve scene plays on the level-up.
- Save to localStorage (coins, levels, best distance).

## Accessibility and family friendly
- Colors from the Okabe-Ito colorblind-safe palette; meaning is never color-only (boost pads have chevrons, mud has dots, selected buttons have a thick outline + arrow).
- Minimum text 28 px at the 960x540 logical size (about 1080p TV readable), high contrast, no flashing.
- Sound optional (simple WebAudio blips), mute button.
- No ads, no accounts, no data collection.

## Performance (Chromecast with Google TV target: steady 30+ fps)
- Canvas 2D at 960x540 logical, scaled by CSS. Flat colors, no shadows, no gradients per frame, cars pre-rendered once to offscreen canvases, terrain drawn as one path with 16 px steps, parallax with a few shapes.
- Fixed 1/60 s physics step with a cap on steps per frame, so slow frames never explode the sim.
- Adaptive quality: if the average frame time goes over budget, drop background layers and particles.
- Zero allocations in the hot loop where practical.

## Code layout (no build step)
- `index.html` — game page
- `js/core.js` — pure physics, terrain, economy (also loaded by Node for tests)
- `js/render.js` — drawing, car art, backgrounds
- `js/app.js` — state machine, input, UI, audio, save, net
- `js/net.js` — room code host/join over PeerJS
- `js/peerjs.min.js` — vendored PeerJS client
- `pad.html` — phone controller
- `sw.js`, `manifest.webmanifest`, `icons/`
- `tests/sim.js` — headless economy/physics check; `tests/smoke.js` — Playwright smoke + frame-time check

## Steps
1. Repo + Pages (done)
2. Plan (this file)
3. Build: core → render → app → pad → PWA → tests, push to `main`
4. Review with fresh eyes (all on Sonnet), fix, post findings
5. Nick play-tests; then a separate Opus review

## Process notes
- `CONTEXT-LOG.md` records token counts, compactions and re-reads per step so a fresh thread can continue from the repo alone. `STATUS.md` is the short current state.
- Nothing is installed on the TV.
