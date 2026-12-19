# Context log

Model: Sonnet 5.5, effort high, all steps (plan, build, review). Context window 400k, auto-compact at 92% (~368k).
About 92k tokens of the context is fixed overhead (MCP tools 37k, system prompt 21k, system tools 17k, skills 10k, MCP instructions 6k).

| Step | Context at end | Compactions | Re-reads / forgotten | Notes |
|---|---|---|---|---|
| 1 repo + pricing lookup | 192k at start of the thread's work | none | none | pricing page fetch was ~11k tokens |
| 2 plan (PLAN.md) | ~200k | none | none | |
| 3 build | 305k (76%) | none | Re-read only my own screenshots; no file re-reads needed. | wrote core/render/app/net/pad/PWA, tuned economy with tests/sim.js, fixed 1 drawImage bug and 4 layout bugs found by tests/smoke.js screenshots |
| 4 review | ~239k (60%) | none | none. Fresh thread, started from PLAN/STATUS/CONTEXT-LOG only; read every js file, index.html and pad.html once, no re-reads needed. | found 5 real bugs + 4 polish items, all fixed (see STATUS.md); tested with sim, fuzz, smoke, real phone-pad pairing and offline SW |

## API-level token totals from the session transcript (cumulative, steps 1-3)
- Assistant calls: 35
- Input (uncached): 72
- Output: 101,005
- Cache read: 8,490,575
- Cache write: 305,427
- Sonnet 5.5 list price: about $2.62 (output $1.01, cache read $0.85, cache write at 5m rate $0.76)
- Same tokens at Opus 5.5 list price: about $5.25 (exactly 2x)
Caveat: Opus might use more or fewer tokens for the same job, so the Opus figure is a repricing, not a prediction.

## Step 4 token totals (this thread only, from the session transcript, up to the last tool call before this log was written)
- Assistant calls: 40
- Input (uncached): 80
- Output: 52,157
- Cache read: 8,029,483
- Cache write: 190,497
- Sonnet 5.5 list price: about $1.80 (output $0.52, cache read $0.80, cache write at 5m rate $0.48)
- Same tokens at Opus 5.5 list price: about $3.60 (exactly 2x)
- Not counted: the 4-5 calls that write this log, commit and post the report (about $0.03 Sonnet).

## Cumulative, steps 1 to 4
- Sonnet 5.5: about $4.42 (steps 1-3 $2.62 + step 4 $1.80)
- Same tokens at Opus 5.5: about $8.85
- Context loss / compaction so far: none in any step.

## Finishing pass step 3 (Sonnet, 2026-12-19): apply OPUS-REVIEW

- Session total at the end of step 3 (steps 1 to 3 together, same session): calls 59, input 120, output 73345, cache read 13923439, cache write 276623 Sonnet $2.818, Opus 5.5 equivalent $5.635 
- Context at end of step 3: about 330k of 1M. No compaction.
