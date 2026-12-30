# Pacdora five-box check — 2026-12-28

Requested order: 151030, 150233, 112370, 102012, Sleeve pen box Gift 104. This is a measurement handover, **not a completed parity claim**. The first three were found by model-number search in Pacdora's FREE dieline catalogue and confirmed in the editor Info panel. The in-app browser then reported `Local browser access is unavailable for this chat`, before 102012 could be searched. Chrome verification remains with Abdullah as requested.

| Order | Pacdora identity and measured baseline | Local identity | Status |
| --- | --- | --- | --- |
| 1 | [151030 flip top tuck front mailer](flip-top-tuck-front-151030.md), E 1.5, Manufacture 309 × 204.5 × 102 mm | Unmapped | Default, one white board, E thickness ends and modes measured; no die-coordinate or export parity |
| 2 | [150233 rotary chocolate box](rotary-chocolate-box-150233.md), E 1.5, Manufacture 300 × 200 × 50 mm | Unmapped | Default and E thickness ends measured; no die-coordinate or export parity |
| 3 | [112370 roof box / suitcase](roof-box-suitcase-112370.md), E 1.5, Manufacture 302 × 122 × 203.5 mm | Unmapped | Default and E thickness ends measured; no die-coordinate or export parity |
| 4 | 102012 | Unmapped | Not checked: browser connection unavailable |
| 5 | Sleeve pen box Gift 104 | Unmapped | Not checked: browser connection unavailable |

Across all five: material sweeps, greyed clicks, individual material limits, 20+ custom sizes, die-path coordinates, export file dimensions, flap details, and local same-settings comparisons are incomplete. The FREE editor showed a crown on the Download control; no paid step or upgrade was taken. No Pacdora screenshot or private editor URL is stored in the repository. Do not label any row as a verified match until a reference and local export are compared at identical settings, including path coordinates.

Validation at handover: `npm test` showed failures in existing flap, Sweet Box and annotation tests, so the run was stopped after those failures were clear. `npm run types` failed on four errors in existing FEFCO 0427 and three-dimensional material tests. None of the measured rows above has a new local generator to test. The requested tests-pass condition for a selective commit is therefore unmet; no commit was made.
