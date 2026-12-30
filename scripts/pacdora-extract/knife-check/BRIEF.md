# Brief: make our dielines match Pacdora at every size and board

Repo: the repository root (React/TS; one shared working tree, other agents edit it at the same time).
Goal: for each box given to you, the drawing our generator makes must equal Pacdora's (cut and crease within 0.06 mm) at EVERY
recorded size and board, not only the default. Finish one box completely (code, fixture, test) before the next.

## Rules
- Follow AGENTS.md and docs/pacdora-parity.md. Never mark an unverified reference as matched; leave known gaps stated.
- No git commands that change anything (no commit, stash, reset, checkout, switch, push). No installs. No network, no browser,
  no Pacdora calls at all: the readings are already on disk. Never open or print any `.env` or cookie.
- Touch only your boxes' files. Shared files (flaps.ts, index.ts, flapSpecs.ts, size.ts, catalogueMeasurements.ts, audit25Sheet.ts,
  boxFlapPlaces.ts, types/design.ts) other agents edit too: only small unique Edit-tool replacements, re-read just before. Never
  rewrite or reformat them. Other people's boxes that share a style file must keep drawing the same as before.
- Do not delete existing reference data. Keep panel ids (saved designs hang artwork on them), fold tree and 3D behaviour.
- Rules, not lookup by size: derive formulas in L, W, H and board (step tables in the board are normal). No per-size cases, no
  stored drawings at the sizes read. Holdout rows (tags starting `hold`/random sizes) must match too: that proves the rule.
- Shell: `head` is a network tool here, use `sed -n 1,20p`. No `timeout`. No numpy. macOS zsh. Run anything over 2 min in background.
- Leave alone the uncommitted files: BoxSettings.tsx, MaterialPicker.tsx, boardRange.ts, rigidTemplateBoard.test.ts, asad-*.md/csv,
  and the 150120 files (sleeve150120*, sleeve-tuck-front*, sleeveTuck150120*).

## Tools (your own copy: AG = the ag-x folder named in your prompt, inside scripts/pacdora-extract/knife-check)
- `AG/scan/<id>.grid.jsonl` and `<id>.more.jsonl`: Pacdora readings, one JSON per line: ask (size asked), got (size Pacdora gave, it
  clamps), t, tag, open (Details: [name,value,min,max]), layer.<name>.{t,x,y,cuts,folds,holes}. `cuts` are M/L/A/Z steps; arcs may be
  ellipses (rx != ry). Folds are named by the face tree (`H_FB` = crease between H and FB). `.more` is being written in the background
  (about 3 min a box, order in ../order.txt); start with the grid and re-check when the `.more` file has stopped growing. READ ONLY.
- `cd AG && node fit.mjs <id> [layer-substring] [--params]` prints the formula finder's result: how each Details value moves by size, and
  every cut step, arc radius and crease as a formula. Start here. For board steps write a small python3 -I script printing fold positions
  by t (see scripts/pacdora-extract/knife-check/fit150120.txt for what the output looks like).
- `zsh AG/reb.sh` rebuilds our code for the tools after each edit (another agent's half-made edit may break it: wait 30 s, retry).
- `cd AG && node compare.mjs <id>`: ours against Pacdora, all rows. `EVERY=7 AT=0 node compare.mjs <id>` takes each 7th row (fast; use it
  while working). `SLUG=0` checks the box's first product where it has two. Then `node bad.mjs <id> 20` lists the rows that differ
  (index, board, size, cut gap, crease gap per piece; `.s0` after the id with SLUG=0).
- `VIZ=<row index> node viz.mjs <id>` writes viz-<id>.svg (Pacdora above the blue line, ours below); view:
  `qlmanage -t -s 900 -o . viz-<id>.svg` then Read the png.
- compare also reports: `refused` = our editor rejects a size Pacdora accepts (fix the validation for that box); `clamp` = Pacdora changes
  the size and our form does not (`pacdoraFormSize` in size.ts); `saved-sheet wrong` = blank designs of ten styles show a sheet projected from
  a saved drawing (audit25Sheet.ts `templates`): once the generator itself is exact, take the style out of that map (and adjust
  pacdoraCustom25.test.ts for that id, keeping its JSON reference).

## Worked example to copy
styles/sleeve150120.ts (new, pure geometry: `...Board(t)` allowances, `...Specs` = Details value/min/max, `...Faces`), used by
styles/sleeve-tuck-front.ts. Also styles/fefco-0429-150020.ts with fefco0429-150020.test.ts. Prefer correcting the existing generator when
its shape is right and only allowances are wrong; write a new module only when its structure is wrong.
Details fields (flaps.ts) should show Pacdora's value/min/max at every size where the box has such a field.

## Per box, done means
1. compare: every row with cut and crease <= 0.06 and none refused, or the remaining rows listed with the honest reason.
2. A compact fixture resources/js/fixtures/dielines/knife-<id>.json (about 12 rows: default, small, large, each board kind, 3+ holdouts;
   coordinates rounded to 0.001; aim below 150 KB) and a test resources/js/lib/dieline/knife-<id>.test.ts comparing our cut and crease with it
   using `ourPiece`, `furthestFrom`, `roundBetween` from pacdoraReading.ts. Include source id and date 2026-12-30.
3. The box's existing tests pass: `nice -n 10 npx vitest run --maxWorkers=2 --testTimeout=120000 <files>`. Tests that asserted the old
   approximate numbers: change only where the Pacdora reading contradicts them, and say which. Tests already failing before our work are
   listed in scripts/pacdora-extract/knife-check/base.fail. `npx tsc --noEmit -p .` clean for your files.

Final answer (short): per box `id: matched/total before -> after`, files changed, tests, remaining gaps. No long prose.
If you run low on room, stop after a finished box and say which boxes are not started.

## Added after the first boxes (read this too)
- Test helpers now exist: resources/js/lib/dieline/knifeRows.ts (folding boxes) and knifePieces.ts (rigid, per part); see knife-150120.test.ts,
  knife-111100.test.ts, knife-36601008.test.ts. Use them, do not write new ones.
- 150120 is finished and is the model: styles/sleeve150120.ts.
- Speed: rounds as straight pieces with no more than 0.02 mm sagitta (see `pieces` there), not fixed 48 or 120 steps. generateDieline must stay
  below about 200 ms, since it runs on every slider move.
- Outlying gaps of 0.06 to 0.14 mm only at very large rounds come from the compare tool's own coarse ellipse; the knife test decides.
- pacdoraCustom25.test.ts and the audit25 JSON were read with sizeType=die-cut, not Manufacture; where they contradict the knife readings, the
  knife readings (Manufacture) win; say so in the test.
- At most 2 vitest workers, and only the files you need: the machine is shared by six agents.
- Now ten agents share the machine: 1 vitest worker each, compare with EVERY=... while working and the full compare once at the end of a box.
- The `.more` readings of the later boxes arrive over the next hour or so. Do the box from the grid first, then hold it against `.more` when it is
  complete, before you call the box finished. If it has still not come, say the box is checked on the grid only.
