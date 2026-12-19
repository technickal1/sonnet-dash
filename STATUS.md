# Status

**Step 4 (fresh-eyes review): DONE, fixes pushed to main.** Live: https://technickal1.github.io/sonnet-dash/

Fixed in step 4:
- Sling: the camera followed the pulled car, so the slingshot slid around under the player's finger. Camera is now fixed while aiming (`RN.setSlingCamera`).
- Background mountains had a gap at the left edge whenever the camera x was negative (JS `%` on a negative number). Now a positive modulo.
- Adaptive quality used JS time only. On a TV the GPU backs up and JS time looks fine while the picture is slow, so it would never have adapted. It now uses the real gap between drawn frames. Drawing is paced by time (not odd/even frames), so a 30 Hz display is not halved again.
- Phone pad: after a broker error, reopening PHONE PAD never retried (the dead peer was kept). Now retries with a new code, handles all PeerJS error types, quietly reconnects the broker link, and shows "phone connected" over a stale error. Pad page keeps the phone screen awake.
- Service worker now revalidates (GitHub Pages sends max-age=600, so updates lagged 10 minutes).
- Polish: all game text at least 28 px, first-run hint no longer overlaps the HUD numbers, results ignores OK for 0.7 s (a double press skipped the results), uppercase WASD, evolve OK works as soon as the button shows.

Verified here: sim and a 1800-run physics fuzz (no NaN, no run stuck), keyboard smoke test with a sling-camera regression check, real phone-pad pairing through the public PeerJS broker between two browser pages, the error path with the broker blocked, offline reload through the service worker, adaptation under simulated slow frames (24 ms goes to a locked 30 fps, 45 ms also drops background layers).

NOT yet verified (needs real hardware):
- Phone pad pairing over a real Wi-Fi network and from the Chromecast WebView (WebRTC host candidates on the LAN).
- Frame rate on the Chromecast. Software-raster Chromium: scene 4.1 ms at full quality, 1.1 ms at quality 2.
- Touch feel on a real phone / iPad.

**Next: step 5, Nick play-tests; then a separate Opus review.**

## Finishing pass (Sonnet, 2026-12-19): OPUS-REVIEW fixes

Bugs fixed (review numbers):
1. **Ramps launch.** A grounded car crossing a ramp lip now leaves along the ramp's own angle, and the ground step uses the ramp's angle on the ramp (the centred slope saw the drop behind the lip). Probe, 30 seeds: 2.3 ramp launches per run at L1 (before: 3 of 168 lips).
2. **Aim dots show the real flight** (real launch speed, at least 15% power as in `doLaunch`, no fixed +40 px shift).
3. **Launcher matters.** `launchSpeed = min(4200, 900 + 110 * (L - 1))`, engine fuel cut (0.8 + 0.06c + 0.3k). Probe at Car 1: L1 245 m, L10 443 m, L20 741 m (3x). Air time per run 2.8 s at L1, 5.2 s at L10. Greedy bot: first evolution after 0.9 min, car 5 at 22.6 min (was 46).
4. Sling angle uses only Up and Down (Left and Right steer the nose in flight, so they no longer mean the opposite in the sling).
5. A flip that ends in a wipe-out no longer pays.
6. Popups no longer stack on each other (newest at the bottom of the stack, older ones above).
7. Wheel spin follows real time, not the draw rate.
8. Results focus GARAGE when there is something affordable, AGAIN otherwise.
9. The phone pad room code is kept in localStorage and reused (retries the same code 3 times if the broker still holds it); the phone remembers its last code and retries a few times by itself after a drop.

Fun items done: 2 (orange wedge on ramps, a boost pad on the run-up to about half of them, BIG AIR +5 for more than 1.5 s of air; the coin arc is still fixed), 3 (perfect window 0.3 rad, perfect landing = x1.25 speed, streak x2..x4 on the landing coins; no ground-slope guide line), 4 (distance signs every 100 m, BEST flag at the best distance, NEW BEST popup in the run), 6 (garage says "Next car: name in N Car levels", results name the cheapest affordable upgrade).
Not done: 1's separate fuel retune beyond the numbers above is done, but 5 (camera zoom, squash, speed lines, coin magnet), 7 (cheaper Car cost growth, visible parts per level), 8 (biomes), 9 (flip checks) were left.
Verified: `node tests/sim.js`, a 1500-run NaN fuzz (0 bad, 0 stuck), `tests/smoke.js` (no console errors), screenshots at 960x540. Not measured on the Chromecast. Service worker cache is now sonnet-dash-v2.
