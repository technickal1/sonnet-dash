# Status

**Step 3 (build): DONE and pushed to main.** Live: https://technickal1.github.io/sonnet-dash/

Working and tested headlessly (keyboard smoke test + economy sim):
- Garage (3 upgrade cards, car preview, sound toggle, phone pad), sling (angle + swinging power bar, or touch drag), run (HUD, popups, particles), results, pause, evolve scene.
- 6 cars, evolving every 5 Car levels. Economy sim: 3rd car after ~8-10 min, 5th after ~45 min.
- PWA (manifest, icons, network-first service worker). Phone pad (`pad.html`, PeerJS room code).

NOT yet verified (needs real hardware):
- Phone pad pairing over real Wi-Fi (PeerJS public broker + WebRTC) and on the Chromecast WebView.
- Frame rate on the Chromecast. Headless Chromium shows ~0.5 ms/frame of work; adaptive 30 fps lock and quality drop exist but are untested on device.
- Touch feel on a real phone/iPad.

**Next: Step 4 review (fresh context).** Read PLAN.md, then all of js/*.js and index.html/pad.html. Ideas worth checking first: the landing/takeoff physics in core.js (ground <-> air transitions, wipeout threshold), input edge cases (keys held across screens, pad disconnect), sling state with touch + keyboard mixed, service worker update path, text sizes on a phone in landscape, Net.js error handling.
