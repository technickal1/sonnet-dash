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
