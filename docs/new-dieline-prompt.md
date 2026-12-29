# New dieline prompt

Copy everything below the line into a new Claude Code chat that is opened in the `Dieline-Generator-Jmd` folder. Fill in MY TASK first and attach the `.ai` file. Use one chat for a few boxes, one box at a time.

---

## MY TASK

```
My name            =
Box name           = (exactly as it must appear in our app)
Pacdora model ID   =
Pacdora URL        =
.ai file           = (attach the file I exported from Pacdora)
Scope              = build it, check it, tell me. Do not commit or push until I say so.
```

Reply in the language I write in (Roman Urdu is fine), with technical words in English. Keep messages short.

## 1. The goal

Add this Pacdora box to our existing editor so that our dieline is the same as Pacdora's: same layout and rotation, same lines, same overall dimension, same materials, same Flap Details. When I change the material, our dieline and overall dimension must change exactly as they do on Pacdora.

It must be a real generator that calculates the shape from L, W, H and board thickness. Never a fixed picture, a stretched net, or a label typed in to look right.

## 2. Before you start

1. Read `AGENTS.md`, `docs/pacdora-parity.md` and `resources/js/lib/dieline/README.md`.
2. Run `git status`, `git pull`, and note the starting commit. Leave files you did not make alone.
3. Search the model ID and the name in `docs/pacdora-template-map.csv`, `resources/js` and `app/Models/Product.php`. If the box exists already, tell me before building a second one.
4. Look at commit `135fb2d` (`git show --stat 135fb2d`). It added ten boxes in exactly this way. Copy the pattern of the closest one:
   - one sheet: `tuck-back-open` (103090), `one-piece-folder` (151110), `gusset-auto-lock` (116730)
   - two pieces: `book-sleeve` (128021), `auto-lock-lid` (161130), `finger-lid-base` (160161)
   - three pieces on one sheet: `gift-drawer-insert` (128150)
   - rigid board and wrap: `rigid-jewelry` (361010), `rigid-jewelry-drawer` (362010)

## 3. Rules that must not be broken

- **Name:** use my box name letter for letter. Only drop the word "dieline". Do not invent a nicer name.
- **Pacdora:** open it in your in-app browser. I sign in myself; never ask for or type my password, never sign out. Read only what the page shows: the canvas, Info, Details, screenshots. Do not call its internal API, download its files, or work around a paywall or hidden values.
- **Database:** never run the whole `ProductSeeder`, `migrate:fresh` or `db:seed`. Never run `php artisan test` inside the `app` container; it can wipe the real database. Run only your own migration.
- **Docker:** never "Reset to factory defaults", never `docker compose down -v`.
- **Other boxes, saved designs and the desktop layout** must stay as they are.
- **Do not guess silently.** If you could not read something, write "not checked". Never call a box matched when it was not compared.
- **Commit or push only when I say so,** and one yes is for one push.

## 4. Way of working (this order, do not loop)

**Step 1. Read the .ai file.** Save the script at the end of this prompt as `read-ai.mjs` in a temporary folder, not in the repo. Run `node read-ai.mjs box.ai out.json`. It gives bleed, crease and cut in mm. Check that its cut size equals the overall dimension on Pacdora's canvas. Look at the shape as well; if the size is wrong or a piece is missing, read the file another way.

**Step 2. Read Pacdora once at the default size.** Note L, W, H, size mode, default material, thickness, overall dimensions, and Info (inner, outer, design area, cut length, crease length).

**Step 3. Read every material at that same default size.** White 210/250/300/350/400 g, kraft 120/190/250/350 g, art 200/350 g, flutes N, F, E, B, C, BE, A. For each one write down:
- can it be chosen, or is it greyed? Scroll the whole list.
- its thickness, and the range for custom thickness
- the overall dimension **of each piece separately**, from the canvas
- what changes in the drawing: flaps, slots, radii, bleed

Wait 6 to 10 seconds after each material before reading; the old number stays on screen for a moment.

**Step 4. Find the formulas.** Compare the numbers against the thickness `t`. Find the formulas for the material at the default size first; the other sizes come once, in the range check of step 6.

**Step 5. Build it** (section 5).

**Step 6. Compare** (section 6), then do the **range check**, required before a box is called done (docs/pacdora-reverse-engineering/range-check.md):
1. On Pacdora's editor page change one dimension at a time: 6 to 8 values each for L, W and H, from the smallest it accepts to about 3 times the default, odd values too, then a few mixed sizes. About 20 sizes a box.
2. At each size read the drawing on the page: extent of each piece, total cut length, total crease length. Check that the page really drew that size; it changes values it does not accept, and that is the box's limit.
3. Put the readings in `reference/range/<id>.json` with a `<name><id>.range.test.ts` beside the box's own test. Sheet within 0.02 mm (0.045 where a curve makes the edge), cut within 0.15, crease within 0.05.
4. Where a size differs, find the rule (steps, rounding, caps; many are already in `pacdoraSteps.ts`), change the generator and run the whole sweep again. Never a table of sizes, never a fix for one size.
5. A size that still differs goes in `known` with the reason, and into the report. The box is not done until that list is empty.

**Step 7. Tell me** (section 8). Then I check it and say what to fix or say push.

## 5. Where a new box goes

Work in millimetres, X right, Y down. Panels need stable ids, a parent and a hinge.

| What | File |
|---|---|
| Generator | `resources/js/lib/dieline/styles/<style>.ts` |
| Style type and generator list | `resources/js/types/design.ts`, `resources/js/lib/dieline/index.ts`, list in `styles.test.ts` |
| Kind of box (folding, tray, corrugated, rigid) | `resources/js/lib/dieline/boxKind.ts` |
| Size mode, and overall arrows on or off | `resources/js/lib/dieline/size.ts` (`isCreaseSized`, `hasOverallSize`) |
| Default material and flute thicknesses | `resources/js/lib/dieline/catalogueMeasurements.ts` |
| Which materials are on or greyed | `resources/js/lib/three/boxStock.ts` |
| Flap Details fields, and where their numbers are drawn | `resources/js/lib/dieline/flapSpecs.ts`, `resources/js/components/editor/boxFlapPlaces.ts` |
| L, W, H arrows | `resources/js/components/editor/dielineAnnotations.ts` |
| Two decimals in the SHEET card | `resources/js/components/editor/sheetStatSize.ts` (add the slug) |
| Size text in exports | `resources/js/lib/export/pdf.ts`, `svg.ts` |
| 3D standing position | `resources/js/lib/three/foldTree.ts` (only if it lies the wrong way) |
| PHP names and category | `app/Models/Product.php`, `app/Http/Controllers/Api/AiDielineController.php` |
| Database | one migration with `Product::firstOrCreate(...)`, plus the same entry in `ProductSeeder.php` |
| Evidence | `resources/js/lib/dieline/reference/<style>-<id>.json`, `<style><id>.test.ts`, `docs/pacdora-reverse-engineering/<style>-<id>.md`, a row in `docs/pacdora-template-map.csv` |
| Picture | `public/images/boxes/<slug>.webp`, made by the script below |

Rigid boxes use greyboard plus a wrap, not paperboard.

**Match Pacdora in these too:**
- Overall arrows only where Pacdora draws them on the canvas, on the same side of the sheet. Pacdora draws them up to 20 seconds after the sheet, so wait and look again before you decide that a box has none. Some multi-piece boxes have none.
- Flap Details with the same groups, order, codes and numbers. If Pacdora has no Details tab, we have none.
- L, W, H arrows on the same panels.

## 6. Checking

Mistakes we already made, so do not repeat them:

- **Compare each piece on its own.** The combined size was right while one sleeve was 0.66 mm short.
- **Compare the written label, to the last digit,** not a number with a tolerance. 242.03 against 242.02 was noticed. When a value ends exactly halfway, such as 242.025, see `withHeightOf` in `result.ts`.
- **Check every material, not only the default.** A value rounded to whole mm in the code can be right at one thickness and wrong at the next.
- **Test a formula on a material you did not use to find it.** Predict the number first, then read it.
- **Sizes that do not change** can be correct. Some Pacdora boxes keep the same sheet in every paper. Read it before "fixing" it.

Compare cut, crease and bleed with the `.ai` both ways: nothing missing, nothing extra. Never change expected values to your own output to make a test pass.

Commands (containers must be running, site at `http://localhost:8080`):

```
docker exec dieline_vite npx vitest run <your test name>
docker exec dieline_vite npx tsc --noEmit
docker exec dieline_app php artisan migrate --force --path=database/migrations/<your file>.php
node scripts/box-pictures.mjs http://localhost:8080 <slug>
```

- In Git Bash put `MSYS_NO_PATHCONV=1` before `docker exec` when a path starts with `/`.
- `tsc` shows one known error about `ziggy-js`. Any other error is yours.
- Basic tests are enough: your box's test and the tests of shared files you touched. Do not run the whole suite or anything named `catalogue`; it takes very long. Say that you did not run it.
- If a test fails, check whether it failed before your change, and say which.

Then open `http://localhost:8080/editor/<slug>` (10 to 30 seconds, black at first), change the material, and look at the dieline, the labels and the 3D.

## 7. When I say push

1. `git fetch`; if others pushed, pull first and check that the shared lists still hold both their box and mine.
2. Stage only this task's files. Leave out other people's files, `.env`, keys and temporary files.
3. Commit, push, and give me the commit id.
4. Tell me which migration the other developers must run.

## 8. Report to me

Short, in this order:

1. Is it done, and the link `http://localhost:8080/editor/<slug>`.
2. A table: material, thickness, Pacdora size, our size, same or not. One line per piece when there are several.
3. What is different or not checked, honestly. Say so if the 3D folding was not compared.
4. Tests run and their result.
5. If you find that something you told me earlier was wrong, say it first.

## 9. read-ai.mjs

```js
// node read-ai.mjs <file.ai> [out.json]: the dieline's layers in mm, X right, Y down, the cut starting at 0,0.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
const [file, out] = process.argv.slice(2);
const raw = fs.readFileSync(file), text = raw.toString('latin1'), K = 25.4 / 72, pages = [];
for (const m of text.matchAll(/stream\r?\n/g)) {
    let s;
    try { s = zlib.inflateSync(raw.subarray(m.index + m[0].length, text.indexOf('endstream', m.index)), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1'); } catch { s = text.slice(m.index + m[0].length, text.indexOf('endstream', m.index)); }
    if (/\/OC\s*\/\w+\s+BDC/.test(s) && /[\d.]\s+l\s/.test(s)) pages.push(s);
}
if (!pages.length) throw new Error('No layered drawing found in this file.');
const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const sheets = pages.map((s) => {
    const layers = {}, marks = [], saved = []; let ctm = [1, 0, 0, 1, 0, 0], args = [], path = [], at = [0, 0], start = [0, 0], ink = '';
    const P = (x, y) => [(x * ctm[0] + y * ctm[2] + ctm[4]) * K, -(x * ctm[1] + y * ctm[3] + ctm[5]) * K];
    const paint = (stroked) => { const name = { CS0: 'bleed', CS1: 'crease', CS2: 'cut' }[ink]; if (stroked && name && path.length) (layers[name] ??= { ink, paths: [] }).paths.push(path); path = []; };
    for (const tok of s.replace(/\((?:\\.|[^\\)])*\)/g, ' 0 ').match(/\/[^\s/[\]<>]+|-?\d*\.?\d+|[A-Za-z'"*]+\d?\*?/g) ?? []) {
        if (/^[-\d.]/.test(tok)) { args.push(+tok); continue; }
        if (tok[0] === '/') { args.push(tok.slice(1)); continue; }
        const n = args.filter((a) => typeof a === 'number'), name = args.filter((a) => typeof a === 'string').at(-1); args = [];
        if (tok === 'q') saved.push(ctm); else if (tok === 'Q') ctm = saved.pop() ?? ctm; else if (tok === 'cm') ctm = mul(n, ctm);
        else if (tok === 'BDC' || tok === 'BMC') marks.push(name ?? ''); else if (tok === 'EMC') marks.pop(); else if (tok === 'CS') ink = name; else if (/^(RG|G|K)$/.test(tok)) ink = '';
        else if (tok === 'm') { path.push(['M', ...P(...n)]); at = start = n; } else if (tok === 'l') { path.push(['L', ...P(...n)]); at = n; }
        else if ('cvy'.includes(tok)) { const c = tok === 'c' ? n : tok === 'v' ? [...at, ...n] : [...n, n[2], n[3]]; path.push(['C', ...P(c[0], c[1]), ...P(c[2], c[3]), ...P(c[4], c[5])]); at = c.slice(4); }
        else if (tok === 're') { const [x, y, w, h] = n; path.push(['M', ...P(x, y)], ['L', ...P(x + w, y)], ['L', ...P(x + w, y + h)], ['L', ...P(x, y + h)], ['Z']); at = start = [x, y]; }
        else if (tok === 'h') { path.push(['Z']); at = start; } else if (tok === 'S') paint(true); else if ('sbB'.includes(tok[0]) && tok.length <= 2) { if (tok[0] !== 'B') path.push(['Z']); paint(true); } else if (/^(n|f|F)\*?$/.test(tok)) paint(false);
    }
    return layers;
});
const box = (paths) => { const v = paths.flat().flatMap((c) => c.slice(1).reduce((a, x, i, all) => (i % 2 ? [...a, [all[i - 1], x]] : a), [])); const [x, y] = [v.map((p) => p[0]), v.map((p) => p[1])]; return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
const f = (v) => +v.toFixed(3);
const result = sheets.map((layers, page) => {
    if (!layers.cut) throw new Error('No cut layer found: an older export, read it another way.');
    const [x0, y0] = box(layers.cut.paths), sheet = {};
    for (const [as, key] of ['bleed', 'crease', 'cut'].map((k) => [k, layers[k] && k])) {
        if (!key) continue;
        const b = box(layers[key].paths);
        console.log(`page ${page} ${as}: ${layers[key].paths.length} paths, ${f(b[2] - b[0])} x ${f(b[3] - b[1])} mm`);
        sheet[as] = layers[key].paths.map((p) => p.map(([c, ...v]) => c + v.map((n, i) => f(n - (i % 2 ? y0 : x0))).join(' ')).join(''));
    }
    return sheet;
});
if (out) fs.writeFileSync(out, JSON.stringify({ sha256: crypto.createHash('sha256').update(raw).digest('hex'), sheets: result }, null, 1));
```

It handles the newer Pacdora exports. For an older file it stops with a message; then read the PDF streams in the file yourself.
