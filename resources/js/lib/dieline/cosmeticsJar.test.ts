import { expect, it } from 'vitest';
import { cosmeticsJarSizeModes, flapFields, generateDieline, validateParams } from './index';
import { catalogueMeasurement, isManufactureTemplate, withoutStaleCosmeticsJarTuck } from './catalogueMeasurements';
import { boxMaxThickness, boxStock, PAPER_RANGE } from '../three/boxStock';
import { thicknessRange } from '../three/materials';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { greyedMaterialConversion, pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { styleOrientation } from '../three/foldTree';
import { hasOverallSize, isCreaseSized } from './size';
import { inflateSync } from 'node:zlib';
import { dielineToAi } from '../export/ai';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import type { BoxParams, FlapKey } from '../../types/design';

// Pacdora 10001038 (Square Cosmetics Jar Box), live inspection 2026-12-24:
// Manufacture 50 x 50 x 45 mm, 350 g white paperboard (0.5 mm), overall
// arrows 212.5 x 166 mm, inner 49 x 49 x 44, outer 50.5 x 50.5 x 45.5, bleed 3;
// E-flute (1.5 mm, range 1.1-1.5) design 212 x 165.5 mm, inner 48 x 48 x
// 41.5, outer 51 x 51 x 47.5, bleed 5. Corrugated enabled: N, F, E and
// custom (0.8-1.5 mm) only; B, C, BE, A, BB, BC, AB, AC, AA, BCB, BAC,
// BAA, ACA and AAA disabled, 120 g kraft disabled; custom white/kraft
// 0.2-0.8 mm. Per-stock Pacdora outlines were NOT checked (no .ai/DXF
// reference), and neither were the other paper grades or the N/F ranges.
// Phase 3 re-check 2026-12-25 (Chrome, same default): design 212.5 x 166,
// Manufacture 50 x 50 x 45 confirmed; Details (Free-plan locked) showed
// G 13, C 11, A 25, Bleed 3 and 15deg/6/0.75/6/0deg/3.5/4.5/0.65/3.5/4/7/
// 0.3/13deg, matching the flap constants below at white 0.5. WARNING:
// Pacdora Info panel that day read inner 49.4 x 49.4 x 43.9 and outer
// 50.4 x 50.4 x 45.9, which conflicts with the size-mode inner/outer
// above; do not change cosmeticsJarSizeModes until the size-mode selector
// and Info are re-read together across grades/thicknesses. Paper/N/F
// grade reads and the exact t=0.8 bleed boundary remain unverified.
const params: BoxParams = { style: 'reverse-tuck', length: 50, width: 50, depth: 45, thickness: 0.5, construction: 'folding', unit: 'mm', options: { cosmeticsJar: true } };

it('applies the Square Cosmetics Jar reference flap dimensions to the generated carton', () => {
    const fields = flapFields(params);
    const reference = { glue: 13, glueAngle: 15, tuck: 11, lock: 6, tuckRadius: 6, tuckAngle: 0, tuckGap: 0.5, lockOffset: 0.75, lockNotch: 0.5, lockRadius: 0.5, dust: 25, dustRadius: 7, dustAngle: 13, dustGap: 0.3, dustFoot: 4, dustShoulderWidth: 3, dustShoulderHeight: 3, dustLidGap: 3.5, dustLidTop: 4.5, dustLidFoot: 3.5, dustRelief: 0.65, dustOffset: 0.5, bleed: 3 };
    for (const [key, value] of Object.entries(reference)) expect(fields[key as FlapKey].value, key).toBe(value);
    const result = generateDieline(params);
    expect(result.panels.find((panel) => panel.id === 'top-lid')?.parentId).toBe('back');
    expect(result.panels.find((panel) => panel.id === 'bottom-lid')?.parentId).toBe('front');
    expect(result.cutPath.length).toBeGreaterThan(0);
    expect(result.creasePaths.length).toBeGreaterThan(0);
    expect(result.bleedPath.length).toBeGreaterThan(0);
});

it('10001038 default sheet matches the Pacdora design size on 350 g white', () => {
    // Width: 13 glue + 2*50 + 50 + (50 - 0.5 last-wall trim) = 212.5.
    // Height: body 45 - 0.5 raise, plus raise 0.5 + W 50 + tuck reach
    // (11 - lockOffset 0.75) at each end = 166. This is the cut height in
    // Pacdora's overall arrows, not bleed-inclusive (the 3 mm bleed runs
    // past both tuck tips and the last wall).
    const result = generateDieline(params);
    expect(result.overallSize.width).toBeCloseTo(212.5, 5);
    expect(result.overallSize.height).toBeCloseTo(166, 5);
    expect(formatSheetStatSize('square-cosmetics-jar-box', result.overallSize)).toBe('212.5 × 166');
    expect(buildOverallDimensionSpecs(result).map((spec) => spec.valueMm)).toEqual([212.5, 166]);
    expect(hasOverallSize(params)).toBe(true);
    // Sized by Manufacture dimensions in the editor, not crease-to-crease.
    expect(isManufactureTemplate(params, 'white-350g')).toBe(true);
    expect(isCreaseSized(params)).toBe(false);
    // Pacdora inner/outer at the 0.5 mm default.
    expect(cosmeticsJarSizeModes(params)).toEqual({
        manufacture: { length: 50, width: 50, depth: 45 },
        inner: { length: 49.4, width: 49.4, depth: 43.9 },
        outer: { length: 50.4, width: 50.4, depth: 45.9 },
    });
    expect(result.panels.map((panel) => panel.id).sort()).toEqual([
        'back', 'bottom-dust-1', 'bottom-dust-2', 'bottom-lid', 'bottom-tuck',
        'front', 'glue', 'side-1', 'side-2', 'top-dust-1', 'top-dust-2', 'top-lid', 'top-tuck',
    ]);
});

it('10001038 reinterprets the entered default size in Inner and Outer modes', () => {
    const inner = generateDieline({ ...params, cosmeticsJarSizeMode: 'inside' });
    const outer = generateDieline({ ...params, cosmeticsJarSizeMode: 'outer' });
    expect(inner.overallSize).toMatchObject({ width: 214.9, height: 168.3 });
    expect(outer.overallSize).toMatchObject({ width: 210.9, height: 164.3 });
    expect(cosmeticsJarSizeModes({ ...params, length: 50.6, width: 50.6, depth: 46.1 }).inner)
        .toEqual({ length: 50, width: 50, depth: 45 });
    expect(cosmeticsJarSizeModes({ ...params, length: 49.6, width: 49.6, depth: 44.1 }).outer)
        .toEqual({ length: 50, width: 50, depth: 45 });
});

it('10001038 inner arrows match Pacdora: 50 across the back, 50 down the top lid, 45 down the front', () => {
    const result = generateDieline(params);
    const panelX = (id: string) => {
        const xs = result.panels.find((panel) => panel.id === id)!.polygon.map((p) => p.x);
        return [Math.min(...xs), Math.max(...xs)];
    };
    for (const side of ['outside', 'inside'] as const) {
        const specs = pickBasicDimensions(result, side, params);
        expect(specs.map((spec) => [spec.orientation, spec.valueMm])).toEqual([
            ['horizontal', 50], ['vertical', 50], ['vertical', 45],
        ]);
        if (side === 'outside') {
            // Back is the second panel from the left (after the 13 mm glue flap);
            // the top lid sits above it and the front is the fourth panel.
            expect([specs[0].x1, specs[0].x2]).toEqual(panelX('back'));
            expect(specs[1].x1).toBeGreaterThan(panelX('top-lid')[0]);
            expect(specs[1].x1).toBeLessThan(panelX('top-lid')[1]);
            expect(specs[2].x1).toBeGreaterThan(panelX('front')[0]);
            expect(specs[2].x1).toBeLessThan(panelX('front')[1]);
        }
    }
});

it('10001038 recalculates for a custom size instead of stretching the default net', () => {
    const custom = generateDieline({ ...params, length: 60, width: 40, depth: 30 });
    expect(custom.overallSize.width).toBeCloseTo(13 + 2 * 60 + 2 * 40 - 0.5, 5);
    expect(custom.overallSize.height).toBeCloseTo(30 - 0.5 + 2 * (0.5 + 40 + 10.25), 5);
    // The dust flap follows L/2, as in the reference flap values.
    expect(flapFields({ ...params, length: 60 }).dust.value).toBe(30);
});

it('10001038 on E-flute (1.5 mm) matches the Pacdora design size, Manufacture unchanged', () => {
    // Width: 13 + 2*50 + 50 + (50 - 1 trim) = 212. Height: body 45 - 1.5 raise,
    // plus raise 1.5 + W 50 + tuck reach (11 - lockOffset 1.5) at each end
    // = 165.5. Manufacture size itself does not move with the board.
    const eflute = { ...params, thickness: 1.5 };
    const result = generateDieline(eflute);
    expect(result.overallSize.width).toBeCloseTo(212, 5);
    expect(result.overallSize.height).toBeCloseTo(165.5, 5);
    expect(formatSheetStatSize('square-cosmetics-jar-box', result.overallSize)).toBe('212 × 165.5');
    expect(cosmeticsJarSizeModes(eflute)).toEqual({
        manufacture: { length: 50, width: 50, depth: 45 },
        inner: { length: 48, width: 48, depth: 41.5 },
        outer: { length: 51, width: 51, depth: 47.5 },
    });
    expect(flapFields(eflute).tuck.value).toBe(11);
    const eFields = flapFields(eflute);
    expect(eFields.lockOffset.value).toBe(1.5);
    expect(eFields.dustOffset.value).toBe(1.5);
    expect(eFields.lockNotch.value).toBe(1.25);
    expect(eFields.tuckGap.value).toBe(1.5);
    expect(eFields.dustGap.value).toBe(1.5);
    expect(eFields.dustRelief.value).toBe(1.8);
    expect(eFields.dustLidGap.value).toBe(4.5);
    expect(eFields.dustLidTop.value).toBe(5.5);
    expect(flapFields(eflute).bleed.value).toBe(5);
    expect(flapFields(params).bleed.value).toBe(3);
    // The drawn/exported bleed follows the board too, not just the field:
    // no flap bleed is set in these params, so the generator must supply it.
    expect(result.bleed).toBe(5);
    expect(generateDieline(params).bleed).toBe(3);
    const white = generateDieline(params);
    expect(result.cutPath).not.toBe(white.cutPath);
    expect(result.creasePaths).not.toEqual(white.creasePaths);
    expect(result.bleedPath).not.toBe(white.bleedPath);
    // The generator's board-reactive lock/dust offsets move with the caliper
    // too (styles/tuck.ts), which the changed creases above cover; the flap
    // fields themselves carry the tuck and bleed changes.
});

it('10001038 opens on 350 g white and offers only N, F, E and custom corrugated', () => {
    expect(catalogueMeasurement(params, 'square-cosmetics-jar-box')?.material).toBe('white-350g');
    // A changed size is a user design, not the catalogue default.
    expect(catalogueMeasurement({ ...params, length: 60 }, 'square-cosmetics-jar-box')).toBeUndefined();
    expect(boxStock(params, 'white-350g')).toBe('on');
    expect(boxStock(params, 'kraft-120g')).toBe('greyed');
    for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom'])
        expect(boxStock(params, slug), slug).toBe('on');
    for (const slug of ['corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa'])
        expect(boxStock(params, slug), slug).toBe('greyed');
    // Recorded custom paper ranges (2026-12-24): white and kraft 0.2-0.8 mm.
    for (const slug of ['white-custom', 'kraft-custom']) {
        expect(boxStock(params, slug), slug).toBe('on');
        expect(PAPER_RANGE[slug], slug).toEqual([0.2, 0.8]);
        expect(thicknessRange(params, slug), slug).toEqual({ min: 0.2, max: 0.8, fixed: false });
    }
    expect(boxMaxThickness(params)).toBe(1.5);
    expect(thicknessRange(params, 'corrugated-e')).toEqual({ min: 1.1, max: 1.5, fixed: false });
    expect(thicknessRange(params, 'corrugated-custom')).toEqual({ min: 0.8, max: 1.5, fixed: false });
    expect(PAPER_RANGE['white-custom']).toEqual([0.2, 0.8]);
    expect(boxStock(params, 'white-custom')).toBe('on');
    expect(thicknessRange(params, 'corrugated-n')).toEqual({ min: 0.8, max: 1, fixed: false });
    expect(thicknessRange(params, 'corrugated-f')).toEqual({ min: 1, max: 1.2, fixed: false });
    // Closed list (census 2026-12-28): unknown/admin-library slugs are
    // 'none', never a null leak; listed grades above stay as recorded.
    for (const slug of ['leatherette', 'linen', 'wrap-paper', 'white-999g', 'greyboard-2'])
        expect(boxStock(params, slug), slug).toBe('none');
    // Envelope floor is the thinnest enabled stock (art 200 g / custom
    // paper, 0.2 mm), not greyed 120 g kraft at 0.14 mm (click-rejected
    // 2026-12-28): a saved design below 0.2 mm must not validate, and
    // an unknown stock slug is refused, not leaked through.
    for (const thickness of [0.14, 0.19])
        expect(validateParams({ ...params, thickness }), `t${thickness}`).toContain('Thickness must be between 0.2 and 1.5 mm for this box.');
    expect(validateParams({ ...params, thickness: 0.2 }, 'art-200g')).toEqual([]);
    expect(validateParams(params, 'white-999g')).toContain('This material is not available for this box.');
    expect(validateParams(params, 'white-350g')).toEqual([]);
    // No recorded-geometry exception on this box: a greyed/unlisted
    // stock in measuredEditorStock is refused even with no material
    // argument (greyed B clicks convert to custom corrugated instead).
    for (const slug of ['white-999g', 'leatherette', 'kraft-120g', 'corrugated-b', 'corrugated-bb'])
        expect(validateParams({ ...params, measuredEditorStock: slug }), slug)
            .toContain('This material is not available for this box.');
    expect(validateParams({ ...params, measuredEditorStock: 'white-350g' })).toEqual([]);
    // A colour material must not bypass the measured stock's range:
    // fixed grades stay locked and flute/custom ends still apply.
    expect(validateParams({ ...params, thickness: 0.27, measuredEditorStock: 'white-350g' }, 'white'))
        .toContain('Thickness must be 0.5 mm for this material.');
    expect(validateParams({ ...params, measuredEditorStock: 'corrugated-e' }, 'white'))
        .toContain('Thickness must be between 1.1 and 1.5 mm for this material.');
    expect(validateParams({ ...params, thickness: 0.8, measuredEditorStock: 'art-custom' }, 'white'))
        .toContain('Thickness must be between 0.2 and 0.5 mm for this material.');
    expect(validateParams({ ...params, thickness: 1.5, measuredEditorStock: 'corrugated-e' }, 'white')).toEqual([]);
    expect(validateParams({ ...params, measuredEditorStock: 'white-350g' }, 'white')).toEqual([]);
    // Closed list, non-stock-pattern boards: greyboard/envelope/admin
    // slugs are not colours and must not leak past the census list in
    // either the material or measuredEditorStock; colours still pass.
    for (const slug of ['greyboard-1-5', 'greyboard-2', 'envelope-white-100g', 'envelope-kraft-120g']) {
        expect(validateParams(params, slug), slug).toContain('This material is not available for this box.');
        expect(validateParams({ ...params, measuredEditorStock: slug }, 'white'), slug)
            .toContain('This material is not available for this box.');
    }
    for (const colour of ['white', 'kraft', '#ff8800', '#FF8800'])
        expect(validateParams(params, colour), colour).toEqual([]);
    // A '#' alone is not a colour: only #rrggbb is exempt, so a board
    // slug wearing a '#' cannot leak past the closed list either.
    for (const slug of ['#corrugated-b', '#greyboard-2', '#kraft-120g', '#fff', '#ff88000']) {
        expect(validateParams(params, slug), slug).toContain('This material is not available for this box.');
        expect(validateParams({ ...params, measuredEditorStock: slug }, 'white'), slug)
            .toContain('This material is not available for this box.');
    }
    // JS truthiness is the contract the PHP guard mirrors: '0' and []
    // still mark 10001038 here, so a greyed stock is refused; and a
    // non-string measuredEditorStock is not a slug at all.
    for (const jar of ['0', []])
        expect(validateParams({ ...params, thickness: 3, options: { cosmeticsJar: jar as unknown as boolean } }, 'corrugated-b'))
            .toContain('This material is not available for this box.');
    for (const measured of [['corrugated-b'], true, 123])
        expect(validateParams({ ...params, measuredEditorStock: measured as unknown as string }, 'white'))
            .toContain('This material is not available for this box.');
    // Real numbers only: Laravel's numeric rule accepts "50"/"0.5"
    // strings, so the PHP guard refuses them for this box too rather
    // than saving a design this editor cannot draw.
    expect(validateParams({ ...params, length: '50' as unknown as number }, 'white-350g'))
        .toContain('Length must be a number.');
    expect(validateParams({ ...params, thickness: '0.5' as unknown as number }, 'white-350g').length)
        .toBeGreaterThan(0);
    expect(validateParams(params, 'white-350g')).toEqual([]);
    // Dimension limits are the editor's generic 20-1200 mm (LIMITS),
    // not a Pacdora read: Pacdora's own 10001038 limits are not
    // checked yet. The PHP guard mirrors them so the API cannot save
    // a jar this editor refuses to draw (19 mm / 10000 mm posted raw).
    expect(validateParams({ ...params, length: 19 }, 'white-350g'))
        .toContain('Length must be between 20 and 1200 mm.');
    expect(validateParams({ ...params, width: 10000 }, 'white-350g'))
        .toContain('Width must be between 20 and 1200 mm.');
    expect(validateParams({ ...params, length: 20 }, 'white-350g')).toEqual([]);
    expect(validateParams({ ...params, length: 1200 }, 'white-350g')).toEqual([]);
    // A colour material keeps the box envelope in the thickness stepper
    // too: kraft-as-colour must not offer greyed 120 g's 0.14 mm, and a
    // custom #rrggbb colour (picked from a custom stock, no slug left)
    // must not fall back to the editor's general 0.1-10 mm limits.
    expect(thicknessRange(params, 'kraft')).toEqual({ min: 0.2, max: 0.8, fixed: false });
    expect(thicknessRange(params, 'white')).toEqual({ min: 0.2, max: 0.8, fixed: false });
    expect(thicknessRange(params, '#ff8800')).toEqual({ min: 0.2, max: 1.5, fixed: false });
    expect(thicknessRange({ ...params, options: undefined }, '#ff8800')).toBeNull();
    // The other closed-list boxes keep the same colour envelope in the
    // stepper: 150011 tops at A-flute 5 mm, 128020 at B-flute 3 mm, and
    // kraft-as-colour offers no greyed 0.14 mm on either.
    const fefco0427: BoxParams = { style: 'mailer', length: 315, width: 202, depth: 62, thickness: 1.5, construction: 'folding', unit: 'mm', options: { fefco0427: true } };
    const drawer128020: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.27, construction: 'folding', unit: 'mm', drawer128020: true };
    for (const [box, top] of [[fefco0427, 5], [drawer128020, 3]] as const) {
        expect(thicknessRange(box, 'kraft')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(box, 'white')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(box, '#ff8800')).toEqual({ min: 0.2, max: top, fixed: false });
    }
});

it('10001038 picker lists white custom and shows B-and-thicker disabled, not hidden', () => {
    const items = pickerMaterialGroups(params).flatMap((g) => g.items);
    const state = (slug: string) => items.find((i) => i.value === slug)?.disabled;
    expect(state('white-custom')).toBe(false);
    expect(state('kraft-custom')).toBe(false);
    expect(state('kraft-120g')).toBe(true);
    for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom'])
        expect(state(slug), slug).toBe(false);
    for (const slug of ['corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa'])
        expect(state(slug), slug).toBe(true);
});

it('10001038 greyed B-flute click converts to Custom corrugated 1.5, other greyed clicks reject', () => {
    // Pacdora live 2026-12-28: B+ greyed, clicking greyed B converted
    // to Custom corrugated 1.5 (range 0.8-1.5); greyed 120 g kraft
    // click was rejected. C-and-thicker clicks were not read, so no
    // conversion is claimed for them.
    expect(greyedMaterialConversion(params, 'corrugated-b')).toEqual({ value: 'corrugated-custom', thicknessMm: 1.5 });
    expect(thicknessRange(params, 'corrugated-custom')).toEqual({ min: 0.8, max: 1.5, fixed: false });
    for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb'])
        expect(greyedMaterialConversion(params, slug), slug).toBeNull();
    // Scoped to this box: a plain reverse-tuck gets no conversion.
    expect(greyedMaterialConversion({ ...params, options: undefined }, 'corrugated-b')).toBeNull();
    expect(greyedMaterialConversion(null, 'corrugated-b')).toBeNull();
});

it('10001038 flap defaults sit inside their min/max and 3D stands upright', () => {
    for (const board of [params, { ...params, thickness: 1.5 }]) {
        for (const [key, field] of Object.entries(flapFields(board))) {
            expect(field.min, key).toBeLessThanOrEqual(field.value);
            expect(field.value, key).toBeLessThanOrEqual(field.max);
        }
    }
    // Reverse-tuck family orientation: upright, front facing the camera.
    // Pacdora 3D shape/folding/texture were not compared.
    const q = styleOrientation('reverse-tuck');
    expect(Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z)).toBeGreaterThan(0);
    const result = generateDieline(params);
    for (const panel of result.panels) expect(panel.hinge ?? panel.parentId ?? 'root', panel.id).toBeTruthy();
});

it('10001038 exports the same sheet as SVG, DXF and PDF', async () => {
    const result = generateDieline(params);
    const svg = dielineToSvg(result, { params });
    expect(svg).toContain(`d="${result.cutPath}"`);
    expect(svg).toContain('id="CutContour"');
    expect(svg).toContain('id="Crease"');
    // Entered size is Manufacture, so the SVG slug must not call it Inside.
    expect(svg).toContain('Manufacture L 50');
    expect(svg).not.toContain('Inside L 50');
    const dxf = dielineToDxf(result);
    expect(dxf).toContain('$INSUNITS\n70\n4');
    expect(dxf).toContain('LAYER\n2\nCUT');
    expect(dxf).toContain('LAYER\n2\nFOLD');
    expect(dxf.endsWith('0\nEOF\n')).toBe(true);
    const pdf = await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Square Cosmetics Jar Box', params });
    expect(new TextDecoder('latin1').decode(pdf.slice(0, 5))).toBe('%PDF-');
});

it('10001038 recalculates sheet and bleed at the N/F/E thickness limits', () => {
    // Regression values between the two Pacdora reads (0.5 mm white and
    // 1.5 mm E-flute above), not separate Pacdora measurements: the width
    // holds the 1 mm corrugated trim, the height follows the board raise
    // and lock drop, and bleed steps 3 -> 5 above 0.8 mm board.
    const at = (thickness: number) => generateDieline({ ...params, thickness });
    expect(at(0.8).overallSize.width).toBeCloseTo(212, 5);
    expect(at(0.8).overallSize.height).toBeCloseTo(166.2, 5);
    expect(at(0.8).bleed).toBe(3);
    expect(at(1).overallSize.height).toBeCloseTo(166, 5); // N-flute top
    expect(at(1).bleed).toBe(5);
    expect(at(1.1).overallSize.height).toBeCloseTo(165.9, 5); // E-flute min
    expect(at(1.2).overallSize.height).toBeCloseTo(165.8, 5); // F-flute top
    for (const thickness of [0.8, 1, 1.1, 1.2]) {
        expect(at(thickness).overallSize.width).toBeCloseTo(212, 5);
        expect(cosmeticsJarSizeModes({ ...params, thickness }).manufacture)
            .toEqual({ length: 50, width: 50, depth: 45 });
    }
});

it('10001038 stale saved 9.5 mm tuck (212.5 x 163) migrates to the 11 mm default', () => {
    // The editor adds the standard marker to a fresh catalogue box; that
    // alone must not change the sheet.
    expect(generateDieline({ ...params, flapSizes: { standard: true } }).overallSize)
        .toEqual({ width: 212.5, height: 166 });
    // A saved design / local draft / stale catalogue row carrying the old
    // wrong-default tuck as an explicit override draws 163 until migrated.
    const stale = { ...params, flapSizes: { standard: true, tuck: 9.5 } };
    expect(generateDieline(stale).overallSize).toEqual({ width: 212.5, height: 163 });
    const migrated = withoutStaleCosmeticsJarTuck(stale);
    expect(migrated.flapSizes?.tuck).toBeUndefined();
    expect(flapFields(migrated).tuck.value).toBe(11);
    expect(generateDieline(migrated).overallSize).toEqual({ width: 212.5, height: 166 });
    expect(catalogueMeasurement(stale, 'square-cosmetics-jar-box')?.params.flapSizes?.tuck).toBeUndefined();
    // A customer-chosen tuck at another size or value is not touched.
    expect(withoutStaleCosmeticsJarTuck({ ...params, length: 60, flapSizes: { tuck: 9.5 } }).flapSizes?.tuck).toBe(9.5);
    expect(withoutStaleCosmeticsJarTuck({ ...params, flapSizes: { tuck: 10 } }).flapSizes?.tuck).toBe(10);
});

it('10001038 every picker material: enabled/disabled state and thickness range', () => {
    // The whole picker, not only the corrugated grades: 17 enabled stocks
    // and 15 shown disabled (120 g kraft and B-flute and thicker). The
    // paper grades beyond 350 g white were not read on Pacdora for this
    // template (see the doc), so their states/ranges here are the generic
    // family rules the editor applies, locked in so a picker or stock
    // change cannot silently drop or enable a grade.
    const groups = pickerMaterialGroups(params);
    expect(groups.map((g) => [g.group, g.items.length])).toEqual([
        ['White Paperboard', 6], ['Kraft Paperboard', 5], ['Art Paper', 3], ['Corrugated Board', 18],
    ]);
    const items = groups.flatMap((g) => g.items);
    expect(items).toHaveLength(32);
    const enabled = items.filter((i) => !i.disabled).map((i) => i.value).sort();
    expect(enabled).toEqual([
        'art-200g', 'art-350g', 'art-custom',
        'corrugated-custom', 'corrugated-e', 'corrugated-f', 'corrugated-n',
        'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
        'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
    ]);
    const disabled = items.filter((i) => i.disabled).map((i) => i.value).sort();
    expect(disabled).toEqual([
        'corrugated-a', 'corrugated-aa', 'corrugated-aaa', 'corrugated-ab', 'corrugated-ac', 'corrugated-aca',
        'corrugated-b', 'corrugated-baa', 'corrugated-bac', 'corrugated-bb', 'corrugated-bc',
        'corrugated-bcb', 'corrugated-be', 'corrugated-c', 'kraft-120g',
    ]);
    // Picker and stock table agree on every slug, and stocks Pacdora does
    // not offer for this box stay out of the picker altogether.
    for (const item of items)
        expect(boxStock(params, item.value), item.value).toBe(item.disabled ? 'greyed' : 'on');
    for (const slug of ['transparent', 'art-157g', 'white', 'kraft', 'envelope-white-100g', 'envelope-kraft-120g']) {
        expect(boxStock(params, slug), slug).toBe('none');
        expect(items.some((i) => i.value === slug), slug).toBe(false);
    }
    // Fixed weights take only their own caliper; the custom boards and the
    // enabled flutes take their ranges, capped at this box's 1.5 mm top.
    const fixed: Record<string, number> = {
        'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55,
        'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'art-200g': 0.2, 'art-350g': 0.32,
    };
    for (const [slug, mm] of Object.entries(fixed))
        expect(thicknessRange(params, slug), slug).toEqual({ min: mm, max: mm, fixed: true });
    expect(thicknessRange(params, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
    expect(PAPER_RANGE['art-custom']).toEqual([0.2, 0.5]);
    expect(boxStock(params, 'art-custom')).toBe('on');
});

it('10001038 flap defaults and die stay valid at every enabled thickness limit', () => {
    // Every caliper an enabled stock can start or be set to: the fixed
    // paper weights, both ends of each custom range and the N/F/E limits.
    // Sheet sizes between the two Pacdora reads (0.5 mm white, 1.5 mm
    // E-flute) are regression values from the board rule, not Pacdora
    // measurements; Manufacture 50 x 50 x 45 never moves.
    const sheets: [number, number, number][] = [
        // thickness, overall width, overall height
        [0.2, 212.5, 166.407], [0.26, 212.5, 166.23], [0.27, 212.5, 166.2],
        [0.32, 212.5, 166.395], [0.33, 212.5, 166.38], [0.35, 212.5, 166.35],
        [0.42, 212.5, 166.12], [0.46, 212.5, 166.06], [0.5, 212.5, 166],
        [0.55, 212.5, 166.45], [0.8, 212, 166.2], [1, 212, 166],
        [1.1, 212, 165.9], [1.2, 212, 165.8], [1.5, 212, 165.5],
    ];
    for (const [thickness, width, height] of sheets) {
        const board = { ...params, thickness };
        const result = generateDieline(board);
        expect(result.overallSize.width, `t=${thickness}`).toBeCloseTo(width, 3);
        expect(result.overallSize.height, `t=${thickness}`).toBeCloseTo(height, 3);
        expect(result.bleed, `t=${thickness}`).toBe(thickness > 0.8 ? 5 : 3);
        expect(result.panels, `t=${thickness}`).toHaveLength(13);
        expect(result.cutPath.length, `t=${thickness}`).toBeGreaterThan(0);
        expect(result.creasePaths.length, `t=${thickness}`).toBeGreaterThan(0);
        expect(result.bleedPath.length, `t=${thickness}`).toBeGreaterThan(0);
        // The 50/50/45 inner arrows sit on the back, top lid and front at
        // every caliper: those panels keep their Manufacture spans.
        const span = (id: string, axis: 'x' | 'y') => {
            const values = result.panels.find((panel) => panel.id === id)!.polygon.map((p) => p[axis]);
            return Math.max(...values) - Math.min(...values);
        };
        expect(span('back', 'x'), `t=${thickness}`).toBeCloseTo(50, 5);
        expect(span('top-lid', 'y'), `t=${thickness}`).toBeCloseTo(50, 5);
        expect(span('front', 'y'), `t=${thickness}`).toBeCloseTo(45, 5);
        const modes = cosmeticsJarSizeModes(board);
        expect(modes.manufacture, `t=${thickness}`).toEqual({ length: 50, width: 50, depth: 45 });
        expect(modes.inner.length, `t=${thickness}`).toBeLessThan(50);
        expect(modes.outer.length, `t=${thickness}`).toBeGreaterThan(50);
        for (const [key, field] of Object.entries(flapFields(board))) {
            expect(field.min, `${key} t=${thickness}`).toBeLessThanOrEqual(field.value);
            expect(field.value, `${key} t=${thickness}`).toBeLessThanOrEqual(field.max);
        }
        expect(flapFields(board).glue.value, `t=${thickness}`).toBe(13);
        expect(flapFields(board).tuck.value, `t=${thickness}`).toBe(11);
        expect(flapFields(board).dust.value, `t=${thickness}`).toBe(25);
    }
});

it('10001038 size modes keep the entered size in the arrows, overall arrows sit outside the bleed', () => {
    // Pacdora mode switch leaves the entered 50 x 50 x 45 in the fields
    // (live read 2026-12-28, Inner and Outer), so fields and arrows read
    // the entered size in every mode; converting them to the selector
    // values (white 49/50.5, E-flute 48/51) was the proven display FAIL.
    // The entered numbers stay on the arrows. At the default white board,
    // Pacdora reinterprets the geometry and changes the sheet in each mode.
    const arrows = (p: BoxParams) => pickBasicDimensions(generateDieline(p), 'outside', p).map((s) => s.valueMm);
    expect(arrows(params)).toEqual([50, 50, 45]);
    expect(arrows({ ...params, cosmeticsJarSizeMode: 'inside' })).toEqual([50, 50, 45]);
    expect(arrows({ ...params, cosmeticsJarSizeMode: 'outer' })).toEqual([50, 50, 45]);
    expect(arrows({ ...params, thickness: 1.5, cosmeticsJarSizeMode: 'inside' })).toEqual([50, 50, 45]);
    expect(arrows({ ...params, thickness: 1.5, cosmeticsJarSizeMode: 'outer' })).toEqual([50, 50, 45]);
    for (const [mode, expected] of [['inside', [214.9, 168.3]], ['outer', [210.9, 164.3]]] as const) {
        const sheet = generateDieline({ ...params, cosmeticsJarSizeMode: mode }).overallSize;
        expect([sheet.width, sheet.height], mode).toEqual(expected);
    }
    // Overall arrows: width under the sheet, height beside it, both clear
    // of the 3 mm bleed outline as on Pacdora (offset 12 mm at this size).
    const overall = buildOverallDimensionSpecs(generateDieline(params));
    expect(overall.map((s) => [s.orientation, s.valueMm])).toEqual([['horizontal', 212.5], ['vertical', 166]]);
    expect([overall[0].x1, overall[0].x2, overall[0].y1]).toEqual([0, 212.5, 178]);
    expect([overall[1].x1, overall[1].y1, overall[1].y2]).toEqual([224.5, 0, 166]);
    // Glue flap and locking tuck geometry behind those arrows: 13 mm glue
    // flap the height of the body (45 - 0.5 raise), tuck reach 11 - 0.75
    // lock drop on white and 11 - 1.5 on E-flute, lock slits on the lid.
    const span = (result: ReturnType<typeof generateDieline>, id: string, axis: 'x' | 'y') => {
        const values = result.panels.find((panel) => panel.id === id)!.polygon.map((p) => p[axis]);
        return Math.max(...values) - Math.min(...values);
    };
    const white = generateDieline(params);
    expect(span(white, 'glue', 'x')).toBeCloseTo(13, 5);
    expect(span(white, 'glue', 'y')).toBeCloseTo(44.5, 5);
    expect(span(white, 'top-tuck', 'y')).toBeCloseTo(10.25, 5);
    expect(span(white, 'bottom-tuck', 'y')).toBeCloseTo(10.25, 5);
    expect(white.panels.find((panel) => panel.id === 'top-lid')?.slits?.length).toBeGreaterThan(0);
    const eflute = generateDieline({ ...params, thickness: 1.5 });
    expect(span(eflute, 'glue', 'y')).toBeCloseTo(43.5, 5);
    expect(span(eflute, 'top-tuck', 'y')).toBeCloseTo(9.5, 5);
});

it('10001038 E-flute flap limits and white grade labels with thickness', () => {
    // Editor flap limits at L = W = 50, D = 45, t = 1.5 (flaps.ts take()
    // bounds; Pacdora's free plan does not expose flap min/max, so these
    // are regression values, not Pacdora reads).
    const fields = flapFields({ ...params, thickness: 1.5 });
    const limits: Record<string, [number, number]> = {
        glue: [6, 40], tuck: [6, 23], lock: [2, 10], lockOffset: [0.2, 1.98],
        tuckGap: [0, 2.5], lockRadius: [0, 1.5], tuckRadius: [0, 6.65],
        dust: [8, 25], dustOffset: [0, 2], dustRelief: [0, 2.25], bleed: [0, 10],
    };
    for (const [key, [min, max]] of Object.entries(limits)) {
        expect(fields[key as FlapKey].min, key).toBeCloseTo(min, 5);
        expect(fields[key as FlapKey].max, key).toBeCloseTo(max, 5);
    }
    // Picker groups in Pacdora order, white grades labelled with caliper.
    const groups = pickerMaterialGroups(params);
    expect(groups.map((g) => g.group)).toEqual(['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']);
    const labels = Object.fromEntries(groups[0].items.map((i) => [i.value, i.label]));
    expect(labels).toMatchObject({
        'white-210g': '210g white paperboard(0.27mm)',
        'white-250g': '250g white paperboard(0.35mm)',
        'white-300g': '300g white paperboard(0.42mm)',
        'white-350g': '350g white paperboard(0.5mm)',
        'white-400g': '400g white paperboard(0.55mm)',
    });
});

it('10001038 exports carry the board bleed layer and Manufacture label on both boards', async () => {
    for (const [board, sheet, bleed] of [[params, '212.5', 3], [{ ...params, thickness: 1.5 }, '165.5', 5]] as const) {
        const result = generateDieline(board);
        expect(result.dxfBleed).toBe(true);
        expect(result.bleed).toBe(bleed);
        const svg = dielineToSvg(result, { params: board });
        for (const layer of ['Bleed', 'Safe', 'Crease', 'CutContour', 'Dimensions'])
            expect(svg, layer).toContain(`id="${layer}"`);
        expect(svg).toContain(`d="${result.bleedPath}"`);
        expect(svg).toContain('Manufacture L 50');
        expect(svg).not.toContain('Inside L 50');
        const dxf = dielineToDxf(result);
        for (const layer of ['CUT', 'FOLD', 'BLEED', 'DIMENSIONS'])
            expect(dxf, layer).toContain(`LAYER\n2\n${layer}`);
        expect(dxf).toContain(sheet);
        const pdf = new TextDecoder('latin1').decode(
            await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Square Cosmetics Jar Box', params: board }));
        expect(pdf).toContain('Manufacture box size');
        expect(pdf).not.toContain('Inside box size');
        expect(pdf).toContain(`${bleed} mm bleed`);
        expect(pdf).toContain(sheet);
    }
});

it('10001038 AI export and dimensions-off plumbing keep the same sheet', async () => {
    // Local plumbing only: Pacdora's FREE AI/PDF/DXF/SVG sheet, layers and
    // dims on/off presentation were not measured for this box, so nothing
    // here claims a Pacdora export match. What must not regress is that
    // the wired AI menu option builds a file and dimensions:false drops
    // only the Dimensions content, never die/bleed geometry or page size.
    const result = generateDieline(params);
    const svgOff = dielineToSvg(result, { params, dimensions: false });
    expect(svgOff).not.toContain('<g id="Dimensions"');
    expect(svgOff).not.toContain('Manufacture L 50');
    expect(svgOff).toContain('id="Bleed"');
    expect(svgOff).toContain('width="248.5mm"');
    expect(svgOff).toContain('height="202mm"');
    expect(svgOff).toContain(`d="${result.cutPath}"`);
    const dxfOn = dielineToDxf(result, params);
    const dxfOff = dielineToDxf(result, params, { dimensions: false });
    const count = (dxf: string, layer: string) => (dxf.match(new RegExp(`\\n8\\n${layer}\\n`, 'g')) ?? []).length;
    expect(dxfOff).not.toContain('\n0\nTEXT\n');
    expect(count(dxfOff, 'DIMENSIONS')).toBe(0);
    expect(count(dxfOff, 'CUT')).toBe(count(dxfOn, 'CUT'));
    expect(count(dxfOff, 'FOLD')).toBe(count(dxfOn, 'FOLD'));
    expect(count(dxfOff, 'BLEED')).toBe(count(dxfOn, 'BLEED'));
    expect(count(dxfOff, 'BLEED')).toBeGreaterThan(0);
    const readable = (bytes: Uint8Array) => {
        const raw = Buffer.from(bytes).toString('latin1');
        const streams: string[] = [];
        for (const match of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
            try { streams.push(inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1')); }
            catch { streams.push(match[1]); }
        }
        const content = streams.join('\n');
        return `${raw}\n${content}\n${content.replace(/<([0-9A-Fa-f]+)> Tj/g, (_, hex: string) => Buffer.from(hex, 'hex').toString('latin1'))}`;
    };
    const aiOn = readable(await dielineToAi(result, { params }));
    const aiOff = readable(await dielineToAi(result, { params, dimensions: false }));
    expect(aiOn).toContain('Manufacture');
    expect(aiOff).not.toContain('Manufacture');
    expect(aiOff).toContain('TrimBox');
    expect(aiOff).toContain('BleedBox');
    const media = (raw: string) => /\/MediaBox \[\s*([\d. ]+)\]/.exec(raw)?.[1];
    expect(media(aiOff)).toBe(media(aiOn));
});
