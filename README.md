# Sonnet Dash

An original family slingshot-car game. Sling your car, coast, tilt to land flat, earn coins, upgrade Launcher / Car / Income, and evolve from a Rustbucket to a Rocket Rascal.

**Play:** https://technickal1.github.io/sonnet-dash/

- **TV remote:** arrows + OK (Back/Esc pauses). **Keyboard:** arrows/WASD + Enter/Space.
- **Touch:** drag back on the sling and let go; in a run, hold the left half to tilt the nose up and the right half to tilt it down.
- **Phone pad:** in the garage choose PHONE PAD, then open `pad.html` on a phone and type the 4-letter code.
- **Test helpers:** `?coins=5000`, `?L=10&C=10&I=10`, `?fps=1` (frame-time readout).

Dev: no build step. `node tests/sim.js [skill 0..1]` checks physics + economy pacing headlessly. `tests/smoke.js` is a Playwright smoke test (needs `playwright-core` and a Chromium path in `CHROME`). See PLAN.md, STATUS.md and CONTEXT-LOG.md.

Built as a Sonnet 5.5 test: planned, built and reviewed by the same model.
