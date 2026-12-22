// Regenerate stock tables, totals and separate layer notes. Keep approvals,
// comments and source links intact. See docs/material-checks-2026-12-21.md.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

const [original, extra, ...pages] = process.argv.slice(2);
assert(original && extra, 'Supply original and additional JSON reports from catalogueStockSweep.');
if (!pages.length) pages.push('public/dieline-comparison.html');
const read = file => readFileSync(file, 'utf8');
const notes = JSON.parse(read('docs/pacdora-layer-checks-2026-12-21.json'));
// Keep the new editor defaults distinct from the paired catalogue samples.
const freshSizes = new Map([
    ['shipping-box', '434 × 214 × 278'],
    ['four-corner-tray', '305 × 202 × 61'],
]);
const manufacture = {362080: '123 × 103 × 41.5', 362081: '123 × 103 × 41.5', 36101102: '302 × 215 × 76'};
const escapeHTML = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function layerReport(slug) {
    if (!notes[slug]) return '';
    return '<details class="layer-report"><summary>Cut, crease and bleed checks</summary><ul>' +
        notes[slug].map(note => '<li>' + escapeHTML(note) + '</li>').join('') + '</ul></details>';
}
const register = read('docs/pacdora-sheets-2026-12-21.csv').trim().split(/\r?\n/).slice(1);
const references = new Map();
for (const line of register) {
    const [id, slug, stock, w, h, source, length, width, depth, t] = line.split(',');
    const key = [id, slug, stock].join('/');
    assert(!references.has(key), 'Duplicate reference ' + key);
    references.set(key, { w: +w, h: +h, source, length: +length, width: +width, depth: +depth, t: +t });
}

const byProduct = new Map();
for (const [index, file] of [original, extra].entries()) {
    const { rows, failures, unsupported } = JSON.parse(read(file));
    assert.deepEqual(failures, []);
    assert.deepEqual(unsupported, []);
    assert.equal(new Set(rows.map(r => r.slug)).size, index ? 38 : 50);
    for (const row of rows) {
        assert(/^[a-z0-9-]+$/.test(row.stock));
        if (!byProduct.has(row.slug)) byProduct.set(row.slug, []);
        const group = byProduct.get(row.slug);
        assert(!group.some(r => r.stock === row.stock), 'Duplicate result ' + row.slug + '/' + row.stock);
        group.push(row);
    }
}

// Each entry represents a paired export, independent of the sheet-size check.
// Never infer a full contour match from a label, finite transforms or approval.
const overlays = JSON.parse(read('docs/pacdora-dieline-checks-2026-12-21.json'));
// The catalogue sweep retains the original Mailer Inner preset. The current
// editor's Manufacture samples are separate from these catalogue totals.
const measurementMode = (id, slug) => id === '150010' && slug === 'mailer-box' ? 'Inner' : 'Manufacture';
function matchedOverlay(key, r) {
    const proof = overlays[key];
    if (!proof || proof.mode !== measurementMode(...key.split('/')) || !(proof.bleed > 0)) return;
    if (!['cut', 'crease', 'bleed'].every(layer => {
        const error = proof.maxErrorMm?.[layer];
        return Number.isFinite(error) && error >= 0 && error <= 0.02;
    })) return;
    if (![r.length, r.width, r.depth, r.t].every((n, i) => Math.abs(n - proof.input?.[i]) < 1e-6)) return;
    const test = read('resources/js/lib/dieline/' + proof.test);
    const folding = test.includes("from './foldingEditorChecks'") && (
        /check(RollEnd|Folding)Editor\(sheet,/.test(test) || /layersFor\((?:ref|reference), dielineToDxf\(sheet\),/.test(test)
    );
    assert(folding
        ? read('resources/js/lib/dieline/foldingEditorChecks.ts').includes('compareDielineDxf(ref, dxf, .02)')
        : test.includes('compareDielineDxf'), 'Missing DXF comparison for ' + key);
    return proof;
}
// Multi-part references are compared sheet by sheet for each core. Local finishes
// do not identify Pacdora grades. Never count the packed layout as a matched size.
const drawer = JSON.parse(read('docs/pacdora-drawer-parts-2026-12-21.json'));
const coreReports = { [drawer.template]: drawer, ...JSON.parse(read('docs/pacdora-core-parts-2026-12-21.json')) };
const requirements = {
    360101: { names: ['base-board','base','liner','back-strip','lid-board','lid','lid-liner'], defaultCore: 2, local: [210,150,55], manufacture: [214,154,57] },
    361011: { names: ['base-board','base','liner','lid-board','lid','lid-liner'], defaultCore: 2, local: [220,160,70], manufacture: [224,164,72] },
    362011: { names: ['drawer-board','drawer','liner','sleeve-board','sleeve'], defaultCore: 2, local: [180,120,45] },
    360180: { names: ['base-board','base','lid-board','lid','sleeve-a-board','sleeve-a','sleeve-b-board','sleeve-b'], defaultCore: 2, local: [180,130,75], manufacture: [184,134,77] },
    '366010-rigid-lid-base': { names: ['base-board','base','lid-board','lid'], defaultCore: 2, local: [200,150,60] },
    '366010-luxury-box-with-lid': { names: ['base-board','base','lid-board','lid'], defaultCore: 2, local: [180,100,40] },
    36101102: { names: ['base-board','base','liner','lid-board','lid','lid-liner'], defaultCore: 2, local: [302,215,74], manufacture: [302,215,76] },
    362081: { names: ['base-board', 'base', 'lid-board', 'lid', 'bottom-board', 'connect-left', 'connect-right', 'liner'], defaultCore: 1.5, local: [120,100,40], manufacture: [123,103,41.5] },
    '362080-double-door-luxury-box': { names: ['base-board','base','lid-board','lid','bottom-board','connect-left','connect-right'], defaultCore: 1.5, local: [120,100,40], manufacture: [123,103,41.5] },
    362080: { names: ['base-board', 'base', 'lid-board', 'lid', 'bottom-board', 'connect-left', 'connect-right'], defaultCore: 1.5, local: [120,100,40], manufacture: [123,103,41.5] },
    36201101: { names: ['drawer-board','drawer','liner','sleeve-board','sleeve'], defaultCore: 2, local: [210,210,60] },
    36001004: { names: ['base-board','base','lid-board','lid'], defaultCore: 2, local: [230,220,60] },
};
function checkCores(group, id) {
    const key = id === '366010' || group[0].slug === 'double-door-luxury-box' ? id + '-' + group[0].slug : id;
    const spec = requirements[key], report = coreReports[key];
    if (!spec || !report) return false;
    if (id !== report.template || group[0]?.slug !== report.slug) return false;
    assert.equal(report.mode, 'Manufacture');
    assert.equal(report.bleed, 3);
    const test = read('resources/js/lib/dieline/' + report.test);
    assert(test.includes('compareDielineDxf') || (test.includes("from './rigidPresetOverlayChecks'") &&
        test.includes('compareRigidSheets(params, sheets)') &&
        read('resources/js/lib/dieline/rigidPresetOverlayChecks.ts').includes('compareDielineDxf(reference, dielineToDxf(drawing), .02)')));
    const boards = group.filter(r => r.stock.startsWith('greyboard-'));
    const finishes = group.filter(r => !r.stock.startsWith('greyboard-'));
    if (boards.length !== 4 || finishes.length !== drawer.localFinishes.length) return false;
    if (!finishes.every(r => drawer.localFinishes.includes(r.stock) && r.t === spec.defaultCore)) return false;
    if (!group.every(r => [r.length,r.width,r.depth].every((x,i) => x === spec.local[i]))) return false;
    if (new Set(boards.map(r => r.t)).size !== 4 || ![1.5,2,2.5,3].every(t => boards.some(r => r.t === t))) return false;
    if (report.input.length !== 3 || !report.input.every((x,i) => x === (spec.manufacture ?? spec.local)[i])) return false;
    return boards.every(r => {
        const parts = report.cores[r.t];
        if (!parts || r.stock !== 'greyboard-' + String(r.t).replace('.', '-')) return false;
        return Object.keys(parts).length === spec.names.length && spec.names.every(k => {
            const part = parts[k];
            if (!(part?.width > 0 && part.height > 0)) return false;
            return ['cut','crease','bleed'].every(layer => {
                const error = part.errors[layer];
                const absent = (layer === 'bleed' && k.endsWith('-board')) || (layer === 'crease' && ['liner','bottom-board'].includes(k));
                return absent ? error === null : Number.isFinite(error) && error >= 0 && error <= .02;
            });
        });
    }) ? spec : false;
}
const progress = new Map();
// A missing grade must not reduce the denominator and turn a partial match into Done.
const requiredFlutes = new Map([
    ['custom-dimensions-tuck-end-folding-inserts', ['BCB', 'BAC', 'BAA', 'ACA', 'AAA']],
    ['shipping-box', ['N', 'F', 'E', 'B', 'C', 'BE', 'A', 'BB', 'BC', 'AB', 'AC', 'AA', 'BCB', 'custom']],
    ['full-overlap', ['N', 'F', 'E', 'B', 'C', 'BE', 'A', 'BB', 'BC', 'AB', 'AC', 'AA', 'BCB', 'custom']],
    ['half-slotted', ['N', 'F', 'E', 'B', 'custom']],
    ['octagon-flip-top', ['N', 'F', 'E', 'B', 'custom']],
    ['box-insert', ['N', 'F', 'E', 'B', 'C', 'BE', 'custom']],
    ['tuck-bottom-buckles', ['N', 'F', 'E', 'B', 'C', 'BE', 'custom']],
    ['display-box', ['N', 'F', 'E', 'B', 'C', 'BE', 'A', 'custom']],
]);
const standardPapers = [
    'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
    'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
];
function missingPickerStocks(slug) {
    const local = byProduct.get(slug) ?? [];
    if (!requiredFlutes.has(slug)) return [];
    const required = [...standardPapers, ...requiredFlutes.get(slug).map(code => 'corrugated-' + code.toLowerCase())];
    return required.filter(stock => !local.some(row => row.stock === stock));
}

const pendingReason = new Map([
    ['box-insert', 'Compare 310016 at 180 × 120 × 40 mm with the selected stock.'],
    ['display-box', 'Compare the material-specific slots and folds on 171002 at 250 × 150 × 120 mm.'],
    ['octagon-flip-top', 'The archived E-flute drawing passed at 1.5 mm. The remaining Pacdora stock options need confirmation.'],
]);
function markRow(row, slug, n, matches = 0, verified = 0, customMatches = 0, corePass = false) {
    // Require all observed stocks even if an incomplete local picker is supplied.
    const missing = missingPickerStocks(slug);
    const complete = Boolean(corePass) || (n > 0 && verified === n && !missing.length);
    const status = complete ? 'Done' : 'Pending';
    const custom = byProduct.get(slug)?.filter(r => r.stock.endsWith('-custom')).length ?? 0;
    const sizes = n ? 'Fixed sizes ' + (matches - customMatches) + '/' + (n - custom) +
        (custom ? '<br>Custom sizes ' + customMatches + '/' + custom : '') : 'No material sweep';
    const detail = corePass ? '4/4 cores · ' + (4 * corePass.names.length) + '/' + (4 * corePass.names.length) + ' parts<br>Wrap finish unverified' : sizes + (n ? '<br>DXF checks ' + verified + '/' + (n + missing.length) : '');
    progress.set(slug, { status, verified: corePass ? 4 : verified, corePass });
    const rigid = byProduct.get(slug)?.some(r => r.stock.startsWith('greyboard-')) ?? false;
    const scope = corePass ? 'core' : complete ? 'materials' : verified ? 'partial' : 'waiting';
    const text = '<div class="die-status" data-rigid="' + rigid + '" data-done="' + complete + '" data-scope="' + scope + '"><b>' + (corePass ? 'Core dielines' : 'Dieline') + ' · ' + status + '</b>' +
        '<small>' + detail + '</small></div>';
    const target = '<div class="review-controls"';
    assert(row.includes(target), slug);
    return row.replace(/<div class="die-status".*?<\/div>/g, '').replace(target, text + target);
}
const number = value => {
    assert(Number.isFinite(value));
    return String(+value.toFixed(5));
};
const pair = (a, b) => number(a) + ' × ' + number(b);
const quote = text => '<td>' + text + '</td>';
function mailerManufactureReport(stocks) {
    const fixture = name => JSON.parse(read('resources/js/lib/dieline/reference/mailer-150010-' + name + '.json'));
    const grades = fixture('manufacture');
    const custom = [fixture('length-e'), ...fixture('custom-e')];
    const rows = stocks.map(({ stock }) => {
        const { t, w, h } = grades[stock];
        return '<tr>' + [stock, number(t), pair(w, h)].map(quote).join('') + '</tr>';
    });
    const sizes = custom.map(({ knife, w, h }) =>
        '<tr>' + [knife.map(number).join(' × '), pair(w, h)].map(quote).join('') + '</tr>');
    return '<details class="stock-report mailer-manufacture"><summary>Manufacture · ' + rows.length + ' materials</summary>' +
        '<small>315 × 202 × 62 mm. Pacdora sheet sizes exclude bleed. Each custom stock uses the thickness shown.</small>' +
        '<table><thead><tr><th>Stock</th><th>Thickness (mm)</th><th>Sheet (mm)</th></tr></thead><tbody>' +
        rows.join('') + '</tbody></table><small>Custom dimensions · E-flute 1.5 mm</small>' +
        '<table><thead><tr><th>Input (mm)</th><th>Sheet (mm)</th></tr></thead><tbody>' +
        sizes.join('') + '</tbody></table></details>';
}
function refresh(file) {
    const before = read(file);
    const seen = new Set(), checked = new Set();
    const stats = [0, 1].map(() => ({ total: 0, matched: 0, demos: 0, pending: 0, mismatches: 0 }));
    const rows = before.replace(/^<tr[^>]*><td class="row-number">.*<\/tr>$/gm, row => {
        const slug = row.match(/\/editor\/([\w-]+)/)?.[1];
        const group = byProduct.get(slug);
        if (!group) return markRow(row, slug, 0);
        let sizeMatches = 0, layerMatches = 0, customMatches = 0;
        assert(!seen.has(slug), slug);
        seen.add(slug);
        const id = row.match(/class="id">(\d+)</)?.[1];
        const corePass = checkCores(group, id);
        const counts = stats[Number(row.includes('data-catalogue="added"'))];
        const body = group.map(r => {
            const key = [id, slug, r.stock].join('/');
            const ref = references.get(key);
            counts.total++;
            let result = corePass ? 'Layout pending' : 'Pending';
            if (!ref) counts.pending++;
            else {
                checked.add(key);
                for (const field of ['length', 'width', 'depth', 't']) {
                    if (ref[field]) assert(Math.abs(r[field] - ref[field]) < 1e-6, key + ' ' + field);
                }
                if (Math.max(Math.abs(r.sheetWidth - ref.w), Math.abs(r.sheetHeight - ref.h)) > .00500001) {
                    counts.mismatches++;
                    result = 'Mismatch';
                } else {
                    counts.matched++;
                    sizeMatches++;
                    if (r.stock.endsWith('-custom')) customMatches++;
                    if (ref.source === 'demo') counts.demos++;
                    result = ref.source === 'demo' ? 'Demo size' : 'Size match';
                }
            }
            const proof = result === 'Size match' && matchedOverlay(key, r);
            if (proof) layerMatches++;
            const layer = corePass ? (r.stock.startsWith('greyboard-') ? 'Pass · ' + corePass.names.length + ' pieces' : 'Same ' + corePass.defaultCore + ' mm geometry · local finish') : proof ? 'Pass · ' + [proof.bleed, ...(proof.otherBleeds ?? []).map(p => p.bleed)].map(number).join(' / ') +
                ' mm bleed' : 'Pending';
            const local = pair(+r.sheetWidth.toFixed(3), +r.sheetHeight.toFixed(3));
            const label = id === '311050' && r.stock === 'corrugated-e' ? 'corrugated-e (initial preset)' : r.stock;
            return '<tr>' + [label, number(r.t), local, ref ? pair(ref.w, ref.h) : '—', result, layer].map(quote).join('') + '</tr>';
        }).join('');
        const { length, width, depth } = group[0];
        const input = [length, width, depth].map(number).join(' × ');
        const block = /<details class="stock-report">.*?<\/details>/;
        if (!block.test(row)) {
            const report = '<details class="stock-report"><summary>Material checks</summary>' +
                '<small>Local input pending mm. DXF checks use the listed bleed. Rigid wraps retain core thickness. Multi-part sheets show combined bounds. Custom rows use one caliper.</small>' +
                '<table><thead><tr><th>Stock</th><th>mm</th><th>Local (mm)</th><th>Pacdora (mm)</th><th>Result</th></tr></thead><tbody></tbody></table></details>';
            row = row.replace(/(<small class="evidence">.*?<\/small>)/, '$1' + report);
        }
        assert(block.test(row), 'Missing report for ' + slug);
        const missing = missingPickerStocks(slug);
        const unavailable = missing.map(code => '<tr>' +
            [code, '—', '—', '—', 'Not in local picker', 'Pending'].map(quote).join('') +
            '</tr>').join('');
        const allLayers = group.length > 0 && layerMatches === group.length && !missing.length;
        // A partial series can establish the input size without verifying other stocks.
        const partialSetup = !allLayers && layerMatches > 0 && slug !== 'octagon-flip-top';
        const paired = (allLayers || partialSetup) && group.find(r =>
            matchedOverlay([id, slug, r.stock].join('/'), r));
        const setup = paired && references.get([id, slug, paired.stock].join('/'));
        const measuredInput = setup && [setup.length, setup.width, setup.depth].filter(Boolean).map(number).join(' × ');
        const mode = measurementMode(id, slug);
        const isMailer = id === '150010' && slug === 'mailer-box';
        const inputLabel = corePass ? 'Manufacture input ' + (corePass.manufacture ?? corePass.local).join(' × ') : measuredInput ? mode + ' input ' + measuredInput : manufacture[id] ? 'Manufacture input ' + manufacture[id] : 'Local input ' + input;
        if (corePass) {
            const sample = '<td>' + (corePass.manufacture ?? corePass.local).join(' × ') +
                ' · Manufacture<br>' + corePass.defaultCore + ' mm default</td><td>';
            row = row.replace(/<td colspan="2">(?=<small class="evidence">)|<td>[^<]+(?:<br>[^<]+)?<\/td><td>(?=<small class="evidence">)/, sample);
        }
        if (sizeMatches) row = row.replace('Pacdora catalogue entry linked. Independent sheet and stock comparisons pending.', 'See the paired material readings below.');
        if (slug === 'buttonhole-ampoule-box' && sizeMatches) row = row.replace('Pacdora catalogue inputs are 45 × 45 × 60 mm. Check size mode before comparing the local preset.', 'The stock table uses the original 44 × 39 × 60 mm size. New designs open at 45 × 45 × 60 mm. See the layer checks for both sizes.');
        if (slug === 'popcorn-box' && sizeMatches) row = row.replace('Full CUT height and stock response not independently verified.', 'See the measured cut extents for each paired grade below.');
        if (slug === 'reverse-tuck' && layerMatches === group.length) row = row.replace('White .5 Manufacture 375.5 x 309; scoped geometry only.', '18 drawings compared at this Manufacture size. See the bleed setting per stock.');
        const useMeasuredSetup = allLayers && (mode === 'Inner' || ['five-panel-folder', 'self-lock-tray', 'four-corner-tray', 'shipping-box', 'full-overlap', 'half-slotted', 'octagon-flip-top', 'box-insert', 'display-box'].includes(slug) || row.includes('Remaining material samples are pending.') || row.includes('Remaining samples and visual 3D review are pending.') || ['straight-tuck', 'burger-box', 'tuck-top-display-box', 'cube-folding-box', 'macaron-box', 'flip-top-box', 'seal-end', 'popcorn-box', 'presentation-folder', 'hanging-window-box', 'easy-flip-top-box', 'lock-flip-top-152020', 'perfume-box-with-lid', 'window-box', 'snap-lock-bottom-box', 'auto-lock-bottom-box', 'hexagon-box', 'octagon-box', 'arc-overlap-lids-box', 'roofing-cord-buckle-bottom-box', 'custom-dimensions-boxes-with-lid', 'custom-dimensions-inserts-dividers-one-piece', 'buttonhole-face-cream-box', 'party-favor-box', 'hanging-display-box', 'gift-tuck-end-box', 'house-gift-box', 'tray-boxes-handle', 'fefco-0409-gift'].includes(slug));
        if ((useMeasuredSetup || partialSetup) && measuredInput) {
            const editorSize = freshSizes.has(slug) ? freshSizes.get(slug) + ' · New design<br>'
                : isMailer ? '315 × 202 × 62 · Manufacture<br>' : '';
            const setupCells = '<td>' + editorSize + measuredInput + ' · ' + mode + '</td><td>';
            row = row.replace(/<td colspan="2">(?=<small class="evidence">)|<td>[^<]+(?:<br>[^<]+)?<\/td><td>[^<]*(?=<small class="evidence">)/, setupCells);
        }
        if (!corePass && pendingReason.has(slug) && (!layerMatches || (slug === 'octagon-flip-top' && !allLayers))) {
            row = row.replace(/<small class="evidence">.*?<\/small>/, '<small class="evidence">' + escapeHTML(pendingReason.get(slug)) + '</small>');
        }
        if (partialSetup && measuredInput) {
            const report = 'Verified ' + layerMatches + ' of ' + (group.length + missing.length) + ' material samples at this ' + mode + ' size. Remaining material samples are pending.' +
                (missing.length ? ' The local picker also needs ' + missing.join(', ') + ' from Pacdora.' : '');
            row = row.replace(/<small class="evidence">.*?<\/small>/, '<small class="evidence">' + report + '</small>');
        } else if (corePass || useMeasuredSetup || (allLayers && ['sleeve', 'pillow-box', 'shopping-bag', 'lid-base-box', 'custom-dimensions-tuck-end-hexagon'].includes(slug))) {
            const summary = corePass
                ? (slug === 'rigid-book' ? 'New 360101 preset with a separate back strip. Saved six-piece books keep their original layout. ' : '') +
                    'Checked ' + corePass.names.length + ' individual pieces per core in Manufacture mode. Combined layout and wrap finish are separate.'
                : freshSizes.has(slug)
                    ? 'Verified ' + layerMatches + ' catalogue samples at ' + measuredInput + ' mm. See layer checks for the new design size.'
                    : 'Verified ' + layerMatches + ' material samples in ' + mode + ' mode. See measurements below.';
            row = row.replace(/<small class="evidence">.*?<\/small>/, '<small class="evidence">' + summary + '</small>');
        }
        if (layerMatches === group.length) {
            if (slug === 'tuck-bottom-buckles' && !missing.length) {
                row = row.replace(/<small class="evidence">.*?<\/small>/,
                    '<small class="evidence">16 named grades and four custom settings checked, including C and BE at 4 mm. The live height is 434.6 mm. The demo has a different handle.</small>');
            }
            row = row.replace('The public demo lacks a slit reference. Slit and full outline pending.', 'The signed-in editor confirms the 15 × 5 mm curved slit, outline, four folds and 3 mm bleed on ten options.')
                .replace('Checked 272 crease segments and two rounded cut joins per stock, plus selected rim, slot and tongue measurements. Full contours, bleed and 3D fit remain open.', 'All 17 named and four custom samples passed for the outline, both slots, 336 crease segments and 5 mm bleed. Visual 3D review remains open.')
                .replace('Nine grades and one custom setting checked.', 'Nine grades and three custom settings checked.')
                .replace('Custom caliper changes need separate verification.', 'Four custom samples verified at the listed thicknesses.')
                .replace('The public demo gives 377.9 × 335.45. Reference settings need confirmation.', 'The public demo gives 377.9 × 335.45. The signed-in Manufacture editor confirms the 423.5 mm width on all 12 selections.');
        }
        if (isMailer) {
            row = row.replace(/<details class="stock-report mailer-manufacture">.*?<\/details>/g, '')
                .replace(/<small class="evidence">(?:New designs use Manufacture. )?/, '<small class="evidence">New designs use Manufacture. ')
                .replace('<details class="stock-report">', mailerManufactureReport(group) + '<details class="stock-report">');
        }
        return markRow(row, slug, group.length, sizeMatches, layerMatches, customMatches, corePass).replace(/<details class="layer-report">.*?<\/details>/g, '').replace(block, old => old
            .replace(/<summary>.*?<\/summary>/, '<summary>' + (isMailer ? 'Inner · ' : '') + group.length + ' local checks</summary>')
            .replace(/(?:Local|Manufacture|Inner) input .*? mm\./, inputLabel + ' mm.')
            .replace('<th>Result</th>', '<th>Size</th><th>Cut, crease &amp; bleed</th>')
            .replace('Sheet bounds only.', 'DXF checks use the listed bleed.')
            .replace(/<tbody>.*?<\/tbody>/, '<tbody>' + body + unavailable + '</tbody>') + layerReport(slug));
    });
    assert.equal(seen.size, byProduct.size);
    for (const slug of Object.keys(notes)) assert(seen.has(slug), 'No report for ' + slug);
    assert.equal(checked.size, references.size);
    const [a, b] = stats;
    const total = Object.fromEntries(Object.keys(a).map(k => [k, a[k] + b[k]]));
    const demos = n => n ? ' including ' + n + (n === 1 ? ' demo' : ' demos') : '';
    const pendingLabel = [...progress.values()].every(row => row.status === 'Done')
        ? 'rigid sheet layouts unverified' : 'sheet layouts unverified';
    const detail = s => s.total + ' local stock checks · ' + s.matched + ' matched sizes' + demos(s.demos) +
        ' · ' + s.mismatches + ' size mismatches · ' + s.pending + ' ' + pendingLabel;
    const overview = total.total.toLocaleString('en-US') + ' local stock checks across ' + seen.size +
        ' boxes · ' + total.matched + ' matching sheet sizes' + demos(total.demos) + ' · ' +
        total.mismatches + ' size mismatches · ' + total.pending + ' ' + pendingLabel;
    assert.equal(progress.size, 88);
    assert.equal((rows.match(/class="die-status"/g) ?? []).length, 88);
    assert.equal((rows.match(/data-review-slug="/g) ?? []).length, 88);
    assert.equal((rows.match(/data-comment-slug="/g) ?? []).length, 88);
    const done = [...progress.values()].filter(item => item.status === 'Done').length;
    const cores = [...progress.values()].filter(item => item.corePass).length;
    const rigidCount = [...byProduct.values()].filter(group => group.some(r => r.stock.startsWith('greyboard-'))).length;
    const pieces = [...progress.values()].reduce((n, row) => n + (row.corePass ? 4 * row.corePass.names.length : 0), 0);
    assert.equal((rows.match(/class="die-status" data-rigid="[^"]*" data-done="true"/g) ?? []).length, done);
    assert.equal((rows.match(/data-rigid="true"/g) ?? []).length, rigidCount);
    const partial = [...progress.values()].filter(item => item.status === 'Pending' && item.verified > 0).length;
    const stockPasses = [...progress.values()].reduce((sum, item) => sum + (item.corePass ? 0 : item.verified), 0);
    const info = '<p class="die-totals"><strong>' + done + ' / 88 rows · Dieline checks passed</strong><br>' +
        (done - cores) + ' with all listed material samples · ' + cores + ' core-only · ' + (88 - done) + ' boxes remaining.' +
        '<br><strong>' + stockPasses + ' stock samples passed cut, crease and bleed checks</strong>' +
        (partial ? ' · Partial results for ' + partial + ' boxes.' : '') +
        '<br><strong>Rigid boxes · ' + cores + ' / ' + rigidCount + ' core sets checked · ' + pieces + ' part checks</strong> · ' + (rigidCount - cores) + ' pending.' +
        '<br>Done covers cuts, creases and applicable bleed at the tested settings. Core-only checks cover each listed board and piece. Wrap appearance and combined layout are separate. Custom rows cover one thickness. 3D is outside this review. Team approvals are separate.' +
        '<br><label>Show <select id="review-filter"><option value="all">All 88 boxes</option>' +
        '<option value="materials">All listed materials passed (' + (done - cores) + ')</option>' +
        '<option value="rigid">Rigid boxes (' + rigidCount + ')</option>' +
        '<option value="pending">Dielines remaining (' + (88 - done) + ')</option>' +
        '<option value="partial">Partial layer checks (' + partial + ')</option>' +
        '<option value="waiting">No complete layer check (' + (88 - done - partial) + ')</option>' +
        '<option value="verified">All passed rows including cores (' + done + ')</option></select></label> ' +
        '<button type="button" id="spot-check">Pick a verified row at random</button> <span id="spot-choice" role="status"></span></p>';
    const picker = `<script id="spot-script">
        (() => {
            const entries = Array.from(document.querySelectorAll('.die-status'));
            const filter = document.getElementById('review-filter');
            const button = document.getElementById('spot-check');
            const separator = document.getElementById('remaining-boxes').closest('tr');
            const choice = document.getElementById('spot-choice');
            let previous;
            let verified;
            const refreshRows = () => {
                const hash = location.hash.slice(1);
                filter.value = ['rigid','verified','pending','partial','materials','waiting'].includes(hash) ? hash : 'all';
                separator.hidden = filter.value !== 'all';
                previous?.closest('tr').classList.remove('spot-current');
                choice.textContent = '';
                verified = [];
                for (const el of entries) {
                    const done = el.dataset.done === 'true';
                    const visible = filter.value === 'all' || filter.value === el.dataset.scope || (filter.value === 'rigid' && el.dataset.rigid === 'true') ||
                        (filter.value === 'pending' && !done) || (filter.value === 'verified' && done);
                    el.closest('tr').hidden = !visible;
                    if (visible && done) verified.push(el);
                }
                button.disabled = !verified.length;
            };
            filter.addEventListener('change', () => {
                history.replaceState(null, '', filter.value === 'all' ? location.pathname + location.search : '#' + filter.value);
                refreshRows();
            });
            window.addEventListener('hashchange', refreshRows);
            refreshRows();
            button.addEventListener('click', () => {
                const pool = verified.filter(el => el !== previous || verified.length === 1);
                const entry = pool[Math.floor(Math.random() * pool.length)];
                previous?.closest('tr').classList.remove('spot-current');
                previous = entry;
                const row = entry.closest('tr');
                row.classList.add('spot-current');
                const report = row.querySelector('.stock-report');
                if (report) report.open = true;
                choice.textContent = 'Row ' + row.cells[0].textContent + ' · ' + row.cells[1].firstChild.textContent;
                row.scrollIntoView({ block: 'start' });
            });
        })();
    </script>`.replaceAll('\n', '');
    const css = '<style id="die-css">.die-status{margin:0 0 .65rem;padding:0 0 .6rem;border-bottom:1px solid #d8e0e8}.die-status b{color:#884200;background:#fff1d6;padding:.18rem .45rem;border-radius:.3rem;font-size:.82rem;display:inline-block}.die-status[data-done=true] b{color:#06633e;background:#d4f7e6}.die-status small{display:block;margin-top:.35rem;line-height:1.45;font-variant-numeric:tabular-nums;color:#43556c}.die-totals{padding:.7rem 1rem;border-left:4px solid #176194;background:#e8f4fc}.sheet-scroll tr[hidden]{display:none!important}#review-filter,#spot-check{font:inherit;border-radius:.35rem;border:1px solid #7ca1b8;background:white;color:#143e58;margin-top:.6rem;padding:.35rem .7rem;cursor:pointer}.spot-current>th{box-shadow:inset 5px 0 #136e58}.spot-current{scroll-margin-top:4rem}</style>';
    const html = rows
        .replace('Ye listed samples hain, all-material ya 3D sign-off nahi.', 'Done ka matlab hai ke listed settings par cuts, creases aur bleed verify ho gaye hain. Rigid boxes ke liye sirf core check hua hai.')
        .replace('Full cut, bleed and 3D fit checks remain separate.', 'See the last column for the cut, crease and bleed result.')
        .replace(/<script id="spot-script">.*?<\/script>/g, '')
        .replace(/(<\/tbody><\/table><\/div>)(?=<small>|\s*<script)/, '$1' + picker)
        .replace(/<style id="die-css">.*?<\/style>/g, '').replace('<h1>', css + '<h1>')
        .replace(/<p class="die-totals">.*?<\/p>/g, '').replace('<p><strong id="approval-count">', info + '<p><strong id="approval-count">')
        .replaceAll('21 Dec 2026 · Original 50-box', '21–22 Dec 2026 · Original 50-box')
        .replace('Nine editor drawings checked.', 'Ten editor drawings checked.')
        .replace('Other grades, cut and fold overlays pending.', '14 fixed grades checked. Full cut and fold overlays pending.')
        .replace(/(?:\.layer-report summary,)?\.stock-report summary\{/, '.layer-report summary,.stock-report summary{')
        .replace(/(?:\.layer-report ul\{[^}]*\})?\.stock-report table\{/, '.layer-report ul{max-width:54ch;padding-left:1.25rem;font-size:.84rem;line-height:1.5}.stock-report table{')
        .replace('The archived baseline gives 666.9 × 443.95. The public demo gives 666.9 × 426.6. Reference settings need confirmation.', 'The live 426.6 mm label excludes the locking tips. The measured White 350 outline is 666.9 × 443.95 mm. Nine grades and one custom setting checked.')
        .replace('The archived baseline gives 666.9 × 434.6. The public demo gives 666.9 × 414.6. Reference settings need confirmation.', 'Fourteen named grades checked. The live height is 434.6 mm. The demo has a different handle.')
        .replace('The 0.5 mm demo gives 417.90 × 316.25. Other stocks need paired measurements.', '14 named grades checked. White 350 gives 417.90 × 316.25 mm.')
        .replace('The 0.5 mm demo gives 377.90 × 296.66. Other stocks need paired measurements.', '14 named grades checked. White 350 gives 377.90 × 296.66 mm.')
        .replace('The older 120.6 × 60.6 × 161.1 demo is a different sample. Other grades pending.', '13 named grades checked. The older 120.6 × 60.6 × 161.1 demo is a different sample.')
        .replace('The public demo shows a different setup. Other grades pending.', 'Nine editor drawings checked. The public demo uses a different setup.')
        .replace('Pacdora catalogue inputs are 100 × 100 × 25 mm. Check size mode before comparing the local preset.', 'Square drawer measured at 210 × 210 × 60 mm in Manufacture mode. Five pieces per core are checked separately.')
        .replace('Live White 350 and demo both give 497.90 × 537.50 with a split window and auto-lock bottom. Other grades need same-input references.', '10 named papers checked. White 350 gives 497.90 × 537.50 with a split window and auto-lock bottom. See layer checks below.')
        .replace('true CUT extents 527 x 349.8 match; cut differs .0541 mm, crease .0003 mm; bleed not verified.', '527 × 349.8 mm sheet confirmed. The 5 mm DXF passes on cuts, scores and bleed. See layer checks below.')
        .replace('White 350 gives 375.50 × 309.25. Board changes are covered by local tests. Remaining grade references and full outline pending.', '14 named grades checked for sheet size and 182 crease segments. Selected cut and 5 mm bleed points checked. Full curves and 3D fit remain open.')
        .replace('Pacdora catalogue inputs are 302 × 215 × 76 mm. Check size mode before comparing the local preset.', 'Fresh Manufacture input is 302 × 215 × 76 mm at 2 mm greyboard. See piece measurements below.')
        .replace('298 × 211 × 74 · 2 mm stock</td><td><small class="evidence">Fresh Manufacture', '302 × 215 × 76 · Manufacture</td><td><small class="evidence">Fresh Manufacture')
        .replace('true CUT extents 304.8 x 346.9 match; cut differs 1.0607 mm, crease 1 mm; bleed not verified.', '304.8 × 346.9 mm sheet confirmed. Earlier drawing differed by 1.0607 mm on cuts and 1 mm on creases. See measured changes below.')
        .replace(/(<span class="qa-overview">).*?<\/span>/, '$1' + overview + '</span>')
        .replace(/(49 unique Pacdora template IDs · ).*?<\/p>/, '$1' + detail(a) + '</p>')
        .replace(/(id="remaining-boxes">Remaining local boxes · 38 · ).*?<\/th>/, '$1' + detail(b) + '</th>');
    assert.equal((html.match(/id="spot-script"/g) ?? []).length, 1);
    assert(html.includes(overview) && html.includes(detail(a)) && html.includes(detail(b)));
    assert.equal(read(file), before, 'File changed during refresh');
    if (html !== before) {
        const temp = file + '.' + process.pid + '.tmp';
        writeFileSync(temp, html, { flag: 'wx' });
        renameSync(temp, file);
    }
    console.log(file, total);
}
pages.forEach(refresh);

// Keep the queue in local units, with source IDs only where the catalogue
// establishes them. Slugs, numeric IDs and numeric fields cannot contain commas.
const ids = new Map();
for (const list of ['pacdora-catalogue', 'pacdora-catalogue-added']) {
    for (const line of read('docs/' + list + '-2026-12-21.csv').trim().split(/\r?\n/).slice(1)) {
        const [slug, id] = line.split(',');
        ids.set(slug, id);
    }
}
const pending = [];
for (const [slug, rows] of byProduct) {
    const id = ids.get(slug);
    assert(id !== undefined && /^\d*$/.test(id) && /^[a-z0-9-]+$/.test(slug));
    for (const { stock, t, length, width, depth, sheetWidth, sheetHeight } of rows) {
        if (references.has([id, slug, stock].join('/'))) continue;
        pending.push([id, slug, stock, ...[t, length, width, depth, sheetWidth, sheetHeight].map(number)].join(','));
    }
}
const header = 'template_id,slug,stock,local_caliper_mm,local_length_mm,local_width_mm,local_depth_mm,local_sheet_width_mm,local_sheet_height_mm';
writeFileSync('docs/pacdora-pending-2026-12-21.csv', [header, ...pending.sort(), ''].join('\n'));

// Include products outside the sweep explicitly so that an absent row never
// looks like either a pass or a failed comparison.
const boxes = [];
for (const row of read(pages[0]).split(/\r?\n/)) {
    const entry = row.match(/^<tr[^>]*><td class="row-number">(\d+)<\/td><th[^>]*>([^<]+).*?data-review-slug="([\w-]+)"/);
    if (!entry) continue;
    const [, index, name, slug] = entry;
    const id = ids.get(slug);
    const group = byProduct.get(slug) ?? [];
    const matches = r => {
        const ref = references.get([id, slug, r.stock].join('/'));
        return ref && Math.max(Math.abs(r.sheetWidth - ref.w), Math.abs(r.sheetHeight - ref.h)) <= .00500001;
    };
    const fixed = group.filter(r => !r.stock.endsWith('-custom'));
    const custom = group.filter(r => r.stock.endsWith('-custom'));
    const paired = group.filter(matches).length;
    const status = !group.length ? 'Outside this batch'
        : !paired ? 'Awaiting reference' : fixed.length && fixed.every(matches) ? 'All fixed sizes match' : 'Partial size match';
    boxes.push([index, name.trim().replaceAll('&amp;', '&'), id, slug, status,
        group.length ? fixed.filter(matches).length + ' of ' + fixed.length : '',
        group.length ? custom.filter(matches).length + ' of ' + custom.length : '',
        group.length ? paired : '', group.length ? group.length - paired : '', progress.get(slug).verified, progress.get(slug).corePass ? 'Done (four cores, ' + progress.get(slug).corePass.names.length + ' parts each)' : progress.get(slug).status, 'Pending']);
}
assert.equal(boxes.length, 88);
assert.equal(new Set(boxes.map(b => b[3])).size, 88);
assert.equal(boxes.reduce((n, b) => n + Number(b[7]) + Number(b[8]), 0),
    [...byProduct.values()].reduce((n, group) => n + group.length, 0));
const columns = ['No.', 'Box', 'Pacdora ID', 'Local slug', 'Sheet size status', 'Fixed sizes matched / tested', 'Custom samples matched / tested', 'Matched sizes', 'Sizes still to verify', 'DXF checks passed', 'All listed dielines', '3D sign-off'];
const csvCell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
writeFileSync('docs/pacdora-box-status-2026-12-21.csv', [columns, ...boxes].map(row => row.map(csvCell).join(',')).join('\n') + '\n');
