import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds } from './geometry';
import { mailerFlapSpecs } from './mailerFlaps';
import { isCreaseSized } from './size';
import { generateMailer } from './styles/mailer';
import { boxMaxThickness, boxStock, CUSTOM_FLUTE_MIN, FLUTE_RANGE } from '../three/boxStock';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { dielineToAi } from '../export/ai';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { mailerFlapFields } from './mailerFlaps';
import { hasOverallSize } from './size';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { Quaternion, Vector3 } from 'three';
import { bounds as panelBounds } from './geometry';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { clampThickness, thicknessRange } from '../three/materials';
import { validateParams } from './index';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { catalogueCaliper, catalogueMeasurement } from './catalogueMeasurements';
import { fefco0427Sizes } from './styles/mailer'; 
import corrugated141 from './reference/150011-corrugated-1-41.json';
import corrugated150 from './reference/150011-corrugated-1-5.json';
import corrugated309 from './reference/150011-corrugated-3-09.json';
import corrugated409 from './reference/150011-corrugated-4-09.json';
import paper050 from './reference/150011-paper-05.json';
import small150 from './reference/150011-corrugated-170-80-70-1-5.json';
import medium150 from './reference/150011-corrugated-220-120-60-1-5.json';
import large150 from './reference/150011-corrugated-400-300-100-1-5.json';
import { svgPathToPolylines } from './svgPath';

// Abdullah per-box checklist. Pacdora 150011 live readings 2026-12-24 at
// manufacture 315 x 202 x 62: overall design size at every enabled
// stock -- N 1 mm 590 x 572, F 1.2 mm 590.2 x 573, E 1.5 mm 590 x 576,
// B 3 mm 590 x 585, C 4 mm 590 x 591, BE 4 mm 590 x 591, A 5 mm
// 590 x 597 (heights monotonic 572, 573, 576, 585, 591, 591, 597).
// Inner/outer are live at every stock (N 306 x 201 x 61 / 316 x 204 x 63,
// F 304.6 x 201 x 61 / 316.4 x 204.6 x 63.4, B 287 x 198 x 58 /
// 317 x 207 x 64, C/BE 278 x 197 x 57 / 318 x 209 x 65, plus E/A below);
// flaps are live only at E and A, and the N/F/B/C/BE DC/M/TRH rows are
// grade-stepped, not live readings. E-flute
// 1.5: design 590 x 576, inner
// 300 x 200 x 60, outer 316 x 204.5 x 63, bleed 5, flaps N 81, K 2,
// DC 63.5, M 60.5, TRH 52; A-flute 5 (range 4.5-5) design 590 x 597,
// inner 269 x 196 x 56, outer 319 x 211 x 66, DC 64, M 57, TRH 48,
// NX 6, NY 6, R 3, CR 7.5, SX 3 (code mapping unconfirmed: no local flap
// field carries those codes; internal A values nx 2.5 / ny 5 / sx 3 /
// radii 2, 2.5, 14, 12 / chamfer 4, so not asserted or guess-fixed);
// enabled stocks N/F/E/B/C/BE/A + custom corrugated and paperboard
// (white 210-400 g, kraft 190-350 g, art 200/350 g, custom white;
// live census 2026-12-28), greyed BB/BC/AB/AC/AA/BCB/BAC/BAA/ACA/AAA
// and kraft 120 g. Saved API cut/crease segments are checked at
// t1.41/1.5/3.09/4.09; other calipers, materials and Pacdora
// export comparison remain not checked (see the doc): material and
// thickness limits, design/safe area, shape and dimensions, cut, crease,
// flap sizes/positions, glue flap (none: locking tabs/slots instead),
// inner/outer/manufacture sizes, bleed/safe, flap default/min/max, 3D
// shape/folding, available/disabled materials, PDF/SVG/DXF dimensions.
// PDF label shares the SVG manufacture wording (pdf.ts isCreaseSized);
// rendering a PDF here needs a canvas, so that part is not checked.

/**
 * FEFCO 0427 Roll End Tray with Locking Cover (Pacdora 150011).
 *
 * Design size, inner/outer and flap defaults below are Pacdora's live
 * values at the catalogue default (see header). Enabled/greyed materials
 * are Pacdora's list (double/triple-wall and Kraft 120 g disabled);
 * panel-by-panel cut/crease beyond four saved calipers was not checked, so this is not a full
 * Pacdora parity claim.
 */
const defaults: BoxParams = {
    style: 'mailer',
    length: 315,
    width: 202,
    depth: 62,
    thickness: 1.5,
    unit: 'mm',
    construction: 'corrugated',
    options: { fefco0427: true },
};

describe('FEFCO 0427 roll end tray (150011)', () => {
    const result = generateMailer(defaults);
    const byId = Object.fromEntries(result.panels.map((p) => [p.id, p]));

    it('is the roll-end tray with a locking cover: 19 panels, 4 base slots', () => {
        expect(result.panels.map((p) => p.id)).toEqual([
            'base', 'back', 'ear-back-left', 'ear-back-right',
            'front', 'ear-front-left', 'ear-front-right',
            'side-left', 'side-left-roll', 'side-left-inner',
            'side-right', 'side-right-roll', 'side-right-inner',
            'lid', 'lid-dust-left', 'lid-dust-right',
            'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
        ]);
        expect(byId.base.holes).toHaveLength(4);
        const roots = result.panels.filter((p) => !p.parentId);
        expect(roots.map((p) => p.id)).toEqual(['base']);
        for (const panel of result.panels) {
            if (!panel.parentId) continue;
            expect(byId[panel.parentId], `${panel.id} parent`).toBeDefined();
            expect(panel.hinge, `${panel.id} hinge`).toBeDefined();
        }
    });

    it('is entered in manufacture dimensions: the base is cut to L x W', () => {
        expect(isCreaseSized(defaults)).toBe(true);
        expect(isCreaseSized({ ...defaults, options: {} })).toBe(false);
        // Quarter-turn layout: the length runs down the sheet.
        const base = bounds([byId.base.polygon]);
        expect(base.width).toBeCloseTo(202, 6);
        expect(base.height).toBeCloseTo(315, 6);
        expect(result.sizes?.knife).toEqual({ length: 315, width: 202, depth: 62 });
    });

    it('matches the Pacdora design size at the catalogue default', () => {
        expect(result.overallSize.width).toBeCloseTo(590, 6);
        expect(result.overallSize.height).toBeCloseTo(576, 6);
        expect(result.bleed).toBe(5);
    });

    it('flap defaults follow manufacture dimensions, not the inside allowance', () => {
        const specs = mailerFlapSpecs(defaults);
        expect(specs.mailerInner.value).toBeCloseTo(63.5, 6);
        expect(specs.mailerSlotLength.value).toBe(40);
        expect(specs.mailerSlotWidth.value).toBeCloseTo(5, 6);
        expect(specs.mailerLockCount.value).toBe(2);
    });

    it('the sheet changes with board thickness and with L/W/H', () => {
        // Pacdora live overall design size at each stock's default
        // caliper: N 1 (590 x 572), F 1.2 (590.2 x 573), E 1.5
        // (590 x 576), B 3 (590 x 585), C/BE 4 (590 x 591), A 5
        // (590 x 597). The chain is 590 except at F; the side stack
        // (outer wall + grade-stepped rim + DC) grows monotonically
        // with board and never shrinks, C and BE sharing the 591 step.
        const live = [
            [1, 590, 572], [1.2, 590.2, 573], [1.5, 590, 576],
            [3, 590, 585], [4, 590, 591], [5, 590, 597],
        ] as const;
        const heights = live.map(([thickness, width, height]) => {
            const sheet = generateMailer({ ...defaults, thickness });
            expect(sheet.overallSize.width, `t ${thickness}`).toBeCloseTo(width, 6);
            expect(sheet.overallSize.height, `t ${thickness}`).toBeCloseTo(height, 6);
            expect(sheet.sizes?.knife).toEqual({ length: 315, width: 202, depth: 62 });
            return sheet.overallSize.height;
        });
        expect(heights).toEqual([572, 573, 576, 585, 591, 597]);
        expect([...heights].sort((a, b) => a - b)).toEqual(heights); // monotonic with board
        const aFlute = generateMailer({ ...defaults, thickness: 5 });
        expect(aFlute.sizes?.inner).toEqual({ length: 269, width: 196, depth: 56 });
        expect(aFlute.sizes?.outer).toEqual({ length: 319, width: 211, depth: 66 });
        const aFields = mailerFlapFields({ ...defaults, thickness: 5 });
        expect(aFields.mailerCorner?.value).toBe(81);
        expect(aFields.mailerLockCount?.value).toBe(2);
        expect(aFields.mailerInner?.value).toBeCloseTo(64, 6);
        expect(aFields.mailerLidSide?.value).toBeCloseTo(57, 6);
        expect(aFields.mailerFront?.value).toBe(48);
        expect(aFields.mailerSlotWidth?.value).toBeCloseTo(15, 6); 
        const small = generateMailer({ ...defaults, length: 200, width: 150, depth: 50 });
        expect(small.overallSize.width).toBeCloseTo(450, 6);
        expect(small.overallSize.height).toBeCloseTo(413, 6);
        expect(bounds([small.panels[0].polygon]).height).toBeCloseTo(200, 6);
    });

    it('L/W/D size changes match Pacdora overall size at E 1.5 mm', () => {
        // Pacdora FREE sealed captures 2026-12-30, manufacture mode,
        // E-flute t1.5: overall X = 2W + 3D and Y = L + 4D + 13
        // (L 1:1, W 2:1, D 3:1 in X and 4:1 in Y). Overall only:
        // inner/outer/flap at changed sizes remain not checked.
        const rows: [number, number, number, number, number][] = [
            // L, W, D, overall width, overall height
            [325, 202, 62, 590, 586],
            [315, 212, 62, 610, 576],
            [315, 202, 72, 620, 616],
            [315, 202, 52, 560, 536],
            [315, 202, 82, 650, 656],
        ];
        for (const [length, width, depth, overallWidth, overallHeight] of rows) {
            const sheet = generateMailer({ ...defaults, length, width, depth });
            expect(sheet.overallSize.width, `${length}x${width}x${depth} width`).toBeCloseTo(overallWidth, 6);
            expect(sheet.overallSize.height, `${length}x${width}x${depth} height`).toBeCloseTo(overallHeight, 6);
            expect(sheet.sizes?.knife).toEqual({ length, width, depth });
        }
    });

    it('N/F/B/C/BE overall and inner/outer sizes are the Pacdora live readings', () => {
        // Overall design and inner/outer sizes below are Pacdora live
        // at each stock's default caliper. The old grade-band formula
        // gave N/F inner 304 x 200 x 60 / outer 316 x 203 x 63 and
        // C/BE inner 277 x 196 x 56 / outer 318 x 208 x 65; the live
        // readings are recorded points in fefco0427Sizes instead.
        // DC/M/TRH/slot rows are the local grade steps, not live
        // readings. Manufacture stays 315 x 202 x 62 throughout, and
        // a thickness change never shrinks the sheet or grows the
        // inner size.
        const rows = [
            // t, sheetW, sheetH, inner, outer, DC, M, TRH, slotWidth
            [1, 590, 572, [306, 201, 61], [316, 204, 63], 63.5, 61, 53, 3],
            [1.2, 590.2, 573, [304.6, 201, 61], [316.4, 204.6, 63.4], 63.5, 60.5, 53, 3.5], 
            [3, 590, 585, [287, 198, 58], [317, 207, 64], 64, 59, 50, 9],
            [4, 590, 591, [278, 197, 57], [318, 209, 65], 64, 58, 49, 12],
        ] as const;
        // The E/A anchors stay exact alongside the new recorded points.
        expect(fefco0427Sizes(315, 202, 62, 1.5)).toEqual({
            inner: { length: 300, width: 200, depth: 60 },
            outer: { length: 316, width: 204.5, depth: 63 },
        });
        expect(fefco0427Sizes(315, 202, 62, 5)).toEqual({
            inner: { length: 269, width: 196, depth: 56 },
            outer: { length: 319, width: 211, depth: 66 },
        });
        for (const [t, sheetW, sheetH, inner, outer, dc, m, trh, slot] of rows) {
            const sheet = generateMailer({ ...defaults, thickness: t });
            expect(sheet.overallSize.width, `t ${t}`).toBeCloseTo(sheetW, 6);
            const recorded = fefco0427Sizes(315, 202, 62, t);
            expect([recorded.inner.length, recorded.inner.width, recorded.inner.depth], `t ${t} live inner`).toEqual(inner);
            expect([recorded.outer.length, recorded.outer.width, recorded.outer.depth], `t ${t} live outer`).toEqual(outer);
            expect(sheet.overallSize.height, `t ${t}`).toBeCloseTo(sheetH, 6);
            expect(sheet.sizes?.knife).toEqual({ length: 315, width: 202, depth: 62 });
            expect([sheet.sizes?.inner.length, sheet.sizes?.inner.width, sheet.sizes?.inner.depth]).toEqual(inner);
            expect([sheet.sizes?.outer.length, sheet.sizes?.outer.width, sheet.sizes?.outer.depth]).toEqual(outer);
            const fields = mailerFlapFields({ ...defaults, thickness: t });
            expect(fields.mailerCorner?.value).toBe(81);
            expect(fields.mailerLockCount?.value).toBe(2);
            expect(fields.mailerInner?.value).toBeCloseTo(dc, 6);
            expect(fields.mailerLidSide?.value).toBeCloseTo(m, 6);
            expect(fields.mailerFront?.value).toBe(trh);
            expect(fields.mailerSlotWidth?.value).toBeCloseTo(slot, 6);
        }
    });

    it('matches live E-flute thickness size modes at the default entered size', () => {
        const readings = [
            [1.1, [304.8, 201, 61], [316.2, 204.3, 63.2]],
            [1.6, [299.8, 200, 60], [316.2, 204.8, 63.2]],
            [2, [299, 200, 60], [317, 206, 64]],
        ] as const;
        for (const [thickness, inner, outer] of readings) {
            const sheet = generateMailer({ ...defaults, thickness });
            expect([sheet.sizes?.inner.length, sheet.sizes?.inner.width, sheet.sizes?.inner.depth], `t ${thickness} inner`).toEqual(inner);
            expect([sheet.sizes?.outer.length, sheet.sizes?.outer.width, sheet.sizes?.outer.depth], `t ${thickness} outer`).toEqual(outer);
        }
    });

    it('E 1.6/2 mm design areas match settled Pacdora Info', () => {
        // Settled Pacdora Info reads; die coordinates at these calipers
        // remain not checked (crown-marked export step).
        const at = (thickness: number) => generateMailer({ ...defaults, thickness }).overallSize;
        expect([at(1.6), at(2)]).toEqual([
            { width: 590.1, height: 577 }, { width: 590, height: 577 },
        ]);
    });

    it('draws the corrugated channel and side stack at the measured thickness transitions', () => {
        for (const [thickness, height] of [
            [1.21, 573], [1.25, 574], [1.4, 574], [1.41, 576], [1.45, 576], [1.5, 576],
            [1.51, 577], [1.75, 577], [1.9, 577], [2, 577], [2.01, 579], [2.25, 581],
            [2.4, 581], [2.41, 585], [2.5, 585], [3.01, 585], [3.09, 586], [3.1, 586],
            [3.25, 587], [3.5, 588], [3.75, 590], [3.9, 590], [3.92, 591], [4.01, 591],
            [4.09, 592], [4.1, 592], [4.25, 593], [4.4, 593], [4.41, 597], [4.5, 597], [5, 597],
        ]) {
            const params = { ...defaults, thickness, measuredEditorStock: 'corrugated-custom' };
            const sheet = generateMailer(params);
            expect(sheet.overallSize.height, String(thickness)).toBeCloseTo(height, 6);
            const spec = mailerFlapSpecs(params);
            const roll = sheet.panels.find(p => p.id === 'side-left-roll')!;
            expect(panelBounds([roll.polygon]).height).toBeCloseTo(spec.mailerSlotWidth.value, 6);
        }
    }, 30_000);

    it('uses every saved corrugated fold segment at four measured calipers', () => {
        for (const [thickness, proof] of [
            [1.41, corrugated141], [1.5, corrugated150],
            [3.09, corrugated309], [4.09, corrugated409],
        ] as const) {
            const sheet = generateMailer({ ...defaults, thickness });
            expect(sheet.creasePaths, String(thickness)).toEqual(
                proof.folds.map(([, x, y, u, v]) => `M${x} ${y} L${u} ${v}`)
            );
            expect(sheet.panels).toHaveLength(19);
            expect(sheet.panels.find(p => p.id === 'base')?.holes).toHaveLength(4);
            expect(sheet.cutPath.match(/M/g)?.length).toBe(5);
            expect(sheet.safePath).toBe(proof.safe);
        }
    });

    it('uses the saved 2-slot and 4-slot dies at three custom sizes', () => {
        for (const [length, width, depth, sheetWidth, sheetHeight, proof] of [
            [170, 80, 70, 370, 463, small150],
            [220, 120, 60, 420, 473, medium150],
            [400, 300, 100, 900, 813, large150],
        ] as const) {
            const sheet = generateMailer({ ...defaults, length, width, depth });
            expect(sheet.overallSize).toEqual({ width: sheetWidth, height: sheetHeight });
            expect(sheet.creasePaths).toEqual(
                proof.folds.map(([, x, y, u, v]) => `M${x} ${y} L${u} ${v}`)
            );
            expect(sheet.panels.find(p => p.id === 'base')?.holes).toHaveLength(proof.holes.length);
            expect(sheet.cutPath.match(/M/g)).toHaveLength(proof.holes.length + 1);
            expect(sheet.safePath).toBe(proof.safe);
        }
    });

    it('explains the saved Info knife totals from coarse sampling of the same API curves', () => {
        // The physical/export knife uses a fine arc flattening. Measuring
        // the native API curves with 20 segments per full turn reproduces
        // two independent Pacdora Info reads without changing that knife.
        const infoLength = (cut: string, holes: string[]) =>
            [cut, ...holes].flatMap(path => svgPathToPolylines(path, { precise: true, arcSegments: 20 }))
                .reduce((sum, { pts, closed }) => {
                    const segments = pts.slice(1).reduce((length, p, i) =>
                        length + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
                    const closure = closed ? Math.hypot(pts[0].x - pts.at(-1)!.x, pts[0].y - pts.at(-1)!.y) : 0;
                    return sum + segments + closure;
                }, 0);
        expect(infoLength(corrugated150.cut, corrugated150.holes)).toBeCloseTo(3638.71, 2);
        expect(Math.abs(infoLength(paper050.cut, paper050.holes) - 3444.62)).toBeLessThan(0.03);
    });

    it('custom corrugated chain width drops 0.5 at quarter points', () => {
        // Pacdora FREE custom corrugated sweep 2026-12-30, manufacture
        // 315 x 202 x 62: chain width rises 1:1 with caliper and drops
        // 0.5 at every .25/.75 quarter point (thresholds proven to
        // 0.01: t.24 reads 590.24, t.25 reads 589.75, through
        // 4.74/4.75). Height has its own independent transition test.
        const rows: [number, number][] = [
            [0.8, 589.8], [1.24, 590.24], [1.25, 589.75], [1.4, 589.9],
            [1.45, 589.95], [1.74, 590.24], [1.75, 589.75],
            [2.24, 590.24], [2.25, 589.75], [2.74, 590.24], [2.75, 589.75],
            [3.24, 590.24], [3.25, 589.75], [3.74, 590.24], [3.75, 589.75],
            [4.24, 590.24], [4.25, 589.75], [4.74, 590.24], [4.75, 589.75],
            [5, 590],
        ];
        for (const [thickness, width] of rows) {
            const sheet = generateMailer({ ...defaults, thickness });
            expect(sheet.overallSize.width, `t ${thickness} width`).toBeCloseTo(width, 6);
        }
    });

    it('paperboard overall design sizes match Pacdora per material', () => {
        // Pacdora 150011 capture 2026-12-29, manufacture 315 x 202 x 62:
        // white 210/250/300/350/400 g, kraft 190/250/350 g, art 200/350 g
        // and custom white 0.2/0.5/0.8 mm. Paper has no roll channel;
        // the lid carries the caliper and the front allowance steps.
        const rows: [number, number, number][] = [
            [0.2, 590.2, 566], [0.26, 589.76, 564.5], [0.27, 589.77, 564.5],
            [0.32, 589.82, 564.5], [0.33, 589.83, 564.5], [0.35, 589.85, 564.5],
            [0.42, 589.92, 565.5], [0.46, 589.96, 565.5], [0.5, 590, 565.5],
            [0.55, 590.05, 565.5], [0.8, 589.8, 565],
            // Official API geometry sweep 2026-12-29 (cutline bbox):
            [0.23, 590.23, 566], [0.24, 590.24, 566], [0.25, 589.75, 564.5],
            [0.38, 589.88, 565.5], [0.6, 590.1, 565.5], [0.62, 590.12, 565.5],
            [0.65, 590.15, 566.5], [0.7, 590.2, 566.5], [0.72, 590.22, 566.5],
            [0.75, 589.75, 565],
            // Paper step thresholds pinpointed 2026-12-30 (0.38 / 0.63 / 0.75):
            [0.36, 589.86, 564.5], [0.37, 589.87, 564.5], [0.63, 590.13, 566.5],
            [0.64, 590.14, 566.5], [0.73, 590.23, 566.5], [0.74, 590.24, 566.5],
        ];
        for (const [thickness, width, height] of rows) {
            const sheet = generateMailer({ ...defaults, thickness, construction: 'folding' });
            expect(sheet.overallSize.width, `t ${thickness} width`).toBeCloseTo(width, 6);
            expect(sheet.overallSize.height, `t ${thickness} height`).toBeCloseTo(height, 6);
        }
    }, 30_000);

    it('paper White350 flap values match Pacdora live read', () => {
        // Pacdora 150011 White350 t0.5, manufacture 315 x 202 x 62,
        // live 2026-12-29: NX/NY 2, R 0.5, CR 0.5 (slot width 1),
        // DC 63.5, D2 61.25 (tab depth 2.25), SX 0.5, M 61.5, TRH 54.
        const s = mailerFlapSpecs({ ...defaults, thickness: 0.5, construction: 'folding' });
        expect(s.mailerCornerSetback.value).toBe(2);
        expect(s.mailerCornerRadius.value).toBeCloseTo(0.5, 6);
        expect(s.mailerSlotWidth.value).toBe(1);
        expect(s.mailerSlotOffset.value).toBeCloseTo(0.5, 6);
        expect(s.mailerTabDepth.value).toBeCloseTo(2.25, 6);
        expect(s.mailerInner.value).toBeCloseTo(63.5, 6);
        expect(s.mailerInnerBody.value).toBeCloseTo(61.25, 6);
        expect(s.mailerInnerSetback.value).toBeCloseTo(0.5, 6);
        expect(s.mailerLidSide.value).toBeCloseTo(61.5, 6);
        expect(s.mailerFront.value).toBe(54);
    });

    it('paper slots are open slits on the base creases, not enclosed holes', () => {
        // Pacdora 150011 API geometry sweep 2026-12-29, manufacture
        // 315 x 202 x 62: paperboard holes = [] at every caliper; the
        // cutline is the main contour plus 4 open slot slits. At
        // White350 t0.5 each slit is 40 long, 1 deep, 38 flat with
        // 1 x 1 diagonal ends: 38 + 2*sqrt(2) = 40.828. The enclosed
        // 40 x 1 pill holes drawn before measured 81.133 each and put
        // the cut 161.22 over the API slit total. The captured stock
        // uses the measured knife and all 20 foldline segments.
        const sheet = generateMailer({ ...defaults, thickness: 0.5, construction: 'folding' });
        const base = sheet.panels.find((p) => p.id === 'base');
        expect(base?.holes ?? []).toHaveLength(0);
        expect(base?.slits).toHaveLength(12);
        const slitLength = (base?.slits ?? []).reduce(
            (sum, s) => sum + Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y), 0);
        expect(slitLength).toBeCloseTo(4 * (38 + 2 * Math.SQRT2), 6);
        // The side crease stops across each 40 mm slit span: pieces
        // 41 + 40 + 41 a side, as in the API foldline.
        const creaseLength = sheet.creasePaths.reduce((sum, path) => {
            const pts = [...path.matchAll(/([ML])(-?[\d.]+)[ ,](-?[\d.]+)/g)]
                .map((m) => ({ x: Number(m[2]), y: Number(m[3]) }));
            return sum + pts.slice(1).reduce(
                (acc, p, i) => acc + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
        }, 0);
        // Official foldline sum, independent from our generated DXF.
        expect(creaseLength).toBeCloseTo(2670, 6);
        expect(sheet.creasePaths).toHaveLength(20);
        expect(sheet.creasePaths).toContain('M325.5 126.75 L528 126.75');
        expect(sheet.creasePaths).toContain('M61.5 63.25 L263.5 63.25');
        expect(sheet.creasePaths).toContain('M61.5 125.75 L61.5 439.75');
        expect(sheet.cutPath.match(/M/g)).toHaveLength(5);
        expect(sheet.panels.find(p => p.id === 'lid')?.hinge?.a.x).toBe(325.5);
        const custom = generateMailer({ ...defaults, thickness: 0.5, measuredEditorStock: 'white-custom' });
        expect(custom.cutPath).toEqual(sheet.cutPath);
        expect(custom.creasePaths).toEqual(sheet.creasePaths);
    });

    it('checklist: cut, crease, bleed, safe/design area, no glue flap', () => {
        expect(result.cutPath.length).toBeGreaterThan(0);
        expect(result.creasePaths.length).toBeGreaterThan(0);
        expect(result.bleedPath.length).toBeGreaterThan(0);
        expect(result.safePath.length).toBeGreaterThan(0);
        expect(result.bleed).toBe(5);
        expect(hasOverallSize(defaults)).toBe(true);
        // Roll-end locking construction: no glue flap, tabs into base slots.
        expect(result.panels.some((p) => p.id.includes('glue'))).toBe(false);
        expect(byId['side-left-inner'].polygon.length).toBeGreaterThan(3);
        expect(byId['side-right-inner'].polygon.length).toBeGreaterThan(3);
    });

    it('checklist: Pacdora manufacture, inner and outer sizes', () => {
        expect(result.sizes?.knife).toEqual({ length: 315, width: 202, depth: 62 });
        expect(result.sizes?.inner).toEqual({ length: 300, width: 200, depth: 60 });
        expect(result.sizes?.outer).toEqual({ length: 316, width: 204.5, depth: 63 });
    });

    it('checklist: flap defaults and every default inside its min/max', () => {
        const fields = mailerFlapFields(defaults);
        // Pacdora flap defaults: N 81, K 2, DC 63.5, M 60.5, TRH 52.
        expect(fields.mailerCorner?.value).toBe(81);
        expect(fields.mailerLockCount?.value).toBe(2);
        expect(fields.mailerInner?.value).toBeCloseTo(63.5, 6);
        expect(fields.mailerSlotPitch?.value).toBe(80);
        expect(fields.mailerLidSide?.value).toBeCloseTo(60.5, 6);
        expect(fields.mailerFront?.value).toBe(52);
        expect(fields.bleed?.value).toBe(5);
        for (const [key, field] of Object.entries(fields)) {
            expect(field!.min, key).toBeLessThanOrEqual(field!.value);
            expect(field!.value, key).toBeLessThanOrEqual(field!.max);
        }
    });

    it('Pacdora Flap Details live N/F/E (2026-12-25) and A codes map to local fields', () => {
        // Chrome live at 315 x 202 x 62 manufacture. Corner: N/NX/NY
        // 81/3/3, R = t; Locking: K/SW/SP/SW1 2/40/80/39, CR
        // 1.5/1.75/2.5; Inner: DC 63.5, D2 60.5/60.5/59.75, SX = t;
        // Lid: M 61/60.5/60.5, MT/MR 20/15, R2 0.75/0.75/1.5 (R1
        // 0.75/0.75/1 and MT1 19 have no local field); Front: TRH
        // 53/53/52, TRR 14 at N, 13 at E, F unread. A 5 recorded
        // 2026-12-24: NX/NY 6/6, R 3, CR 7.5, SX 3, DC 64, M 57,
        // TRH 48. B/C/BE/custom details not live-read this phase.
        const rows = [
            // t, NY, R, CR, D2, SX, M, R2, TRH, TRR
            [1, 3, 1, 1.5, 60.5, 1, 61, 0.75, 53, 14],
            [1.2, 3, 1.2, 1.75, 60.5, 1.2, 60.5, 0.75, 53, undefined],
            [1.5, 3, 1.5, 2.5, 59.75, 1.5, 60.5, 1.5, 52, 13],
            [5, 6, 3, 7.5, undefined, 3, 57, undefined, 48, undefined],
        ] as const;
        for (const [t, ny, r, cr, d2, sx, m, r2, trh, trr] of rows) {
            const s = mailerFlapSpecs({ ...defaults, thickness: t });
            expect(s.mailerCorner.value, `t ${t} N`).toBe(81);
            expect(s.mailerCornerSetback.value, `t ${t} NY`).toBeCloseTo(ny, 6);
            expect(s.mailerCornerRadius.value, `t ${t} R`).toBeCloseTo(r, 6);
            expect(s.mailerLockCount.value, `t ${t} K`).toBe(2);
            expect(s.mailerSlotLength.value, `t ${t} SW`).toBe(40);
            expect(s.mailerSlotPitch.value, `t ${t} SP`).toBe(80);
            expect(s.mailerSlotLength.value - s.mailerTabClearance.value, `t ${t} SW1`).toBe(39);
            expect(s.mailerSlotOffset.value, `t ${t} CR`).toBeCloseTo(cr, 6);
            expect(s.mailerInner.value, `t ${t} DC`).toBeCloseTo(t >= 2.5 ? 64 : 63.5, 6);
            if (d2 !== undefined) expect(s.mailerInnerBody.value, `t ${t} D2`).toBeCloseTo(d2, 6);
            expect(s.mailerInnerSetback.value, `t ${t} SX`).toBeCloseTo(sx, 6);
            expect(s.mailerLidSide.value, `t ${t} M`).toBeCloseTo(m, 6);
            if (t < 2) {
                expect(s.mailerLidAngle.value, `t ${t} MT`).toBe(20);
                expect(s.mailerLidRadius.value, `t ${t} MR`).toBe(15);
            }
            if (r2 !== undefined) expect(s.mailerLidRelief.value, `t ${t} R2`).toBeCloseTo(r2, 6);
            expect(s.mailerFront.value, `t ${t} TRH`).toBe(trh);
            if (trr !== undefined) expect(s.mailerFrontRadius.value, `t ${t} TRR`).toBe(trr);
            expect(s.bleed.value, `t ${t} bleed`).toBe(5);
        }
    });

    it('Pacdora Flap Details White350 paper capture (2026-12-29) maps exact', () => {
        // Capture at manufacture 315 x 202 x 62, White350 t0.5:
        // N81 NX2 NY2 R0.5 K2 SW40 SP80 SW1 39 CR0.5 DC63.5
        // D2 61.25 SX0.5 M61.5 MT20 MR15 MT1 19 R1/R2 0.75
        // TRH54 TRR14. MT1 and R1 have no local field yet.
        const s = mailerFlapSpecs({ ...defaults, thickness: 0.5, construction: 'folding', measuredEditorStock: 'white-350g' });
        expect(s.mailerCorner.value, 'N').toBe(81);
        expect(s.mailerCornerSetback.value, 'NX/NY').toBeCloseTo(2, 6);
        expect(s.mailerCornerRadius.value, 'R').toBeCloseTo(0.5, 6);
        expect(s.mailerLockCount.value, 'K').toBe(2);
        expect(s.mailerSlotLength.value, 'SW').toBe(40);
        expect(s.mailerSlotPitch.value, 'SP').toBe(80);
        expect(s.mailerSlotLength.value - s.mailerTabClearance.value, 'SW1').toBe(39);
        expect(s.mailerSlotOffset.value, 'CR').toBeCloseTo(0.5, 6);
        expect(s.mailerInner.value, 'DC').toBeCloseTo(63.5, 6);
        expect(s.mailerInnerBody.value, 'D2').toBeCloseTo(61.25, 6);
        expect(s.mailerInnerSetback.value, 'SX').toBeCloseTo(0.5, 6);
        expect(s.mailerLidSide.value, 'M').toBeCloseTo(61.5, 6);
        expect(s.mailerLidAngle.value, 'MT').toBe(20);
        expect(s.mailerLidRadius.value, 'MR').toBe(15);
        expect(s.mailerLidRelief.value, 'R2').toBeCloseTo(0.75, 6);
        expect(s.mailerFront.value, 'TRH').toBe(54);
        expect(s.mailerFrontRadius.value, 'TRR').toBe(14);
    });

    it('checklist: flap label positions land on the quarter-turn sheet', () => {
        const marks = flapMarks(result, defaults, 'outside', null);
        expect(marks.length).toBeGreaterThan(0);
        for (const mark of marks) {
            expect(mark.at.x).toBeGreaterThan(-60);
            expect(mark.at.x).toBeLessThan(result.overallSize.width + 60);
            expect(mark.at.y).toBeGreaterThan(-60);
            expect(mark.at.y).toBeLessThan(result.overallSize.height + 60);
        }
        // The slot-length mark measures a base slot: its line is the slot
        // length (40 mm) and sits inside the base panel.
        const slot = marks.find((m) => m.key === 'mailerSlotLength');
        expect(slot?.line).toBeDefined();
        const len = Math.hypot(slot!.line!.b.x - slot!.line!.a.x, slot!.line!.b.y - slot!.line!.a.y);
        expect(len).toBeCloseTo(40, 1);
        const base = panelBounds([byId.base.polygon]);
        expect(slot!.line!.a.x).toBeGreaterThanOrEqual(base.minX - 20);
        expect(slot!.line!.a.x).toBeLessThanOrEqual(base.maxX + 20);
        expect(slot!.line!.a.y).toBeGreaterThanOrEqual(base.minY - 20);
        expect(slot!.line!.a.y).toBeLessThanOrEqual(base.maxY + 20);
    });

    it('checklist: materials on/greyed/none and thickness limits', () => {
        // Pacdora 150011 live census 2026-12-28: N/F/E/B/C/BE/A + custom
        // corrugated on (editable ranges below); paperboard on at locked
        // calipers -- white 210/250/300/350/400 g, kraft 190/250/350 g,
        // art 200/350 g -- plus custom white selected at 0.8 in 0.2-0.8.
        for (const flute of ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'custom']) {
            expect(boxStock(defaults, `corrugated-${flute}`), flute).toBe('on');
        }
        const locked: Record<string, number> = {
            'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55,
            'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'art-200g': 0.2, 'art-350g': 0.32,
        };
        for (const [slug, t] of Object.entries(locked)) {
            expect(boxStock(defaults, slug), slug).toBe('on');
            expect(thicknessRange(defaults, slug), slug).toEqual({ min: t, max: t, fixed: true });
        }
        expect(boxStock(defaults, 'white-custom')).toBe('on');
        expect(thicknessRange(defaults, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        // Custom white read selected at 0.8 (the range top) from the
        // E-flute 1.5 default: picking it clamps into 0.2-0.8, it is
        // not locked, and validateParams accepts only the read range.
        expect(clampThickness(1.5, thicknessRange(defaults, 'white-custom'), 'white-custom')).toBe(0.8);
        expect(clampThickness(0.1, thicknessRange(defaults, 'white-custom'), 'white-custom')).toBe(0.2);
        for (const t of [0.2, 0.5, 0.8]) {
            expect(validateParams({ ...defaults, thickness: t }, 'white-custom'), `t ${t}`).toEqual([]);
        }
        for (const t of [0.19, 0.81, 1.5]) {
            expect(validateParams({ ...defaults, thickness: t }, 'white-custom').join(' '), `t ${t}`)
                .toContain('between 0.2 and 0.8');
        }
        // Greyed: BB/BC click-tested no-select and kraft 120 g (0.14 mm)
        // click-rejected; the other double/triple grades were also
        // click-tested after an eight-second wait. Custom kraft/art select.
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa', 'kraft-120g']) {
            expect(boxStock(defaults, slug), slug).toBe('greyed');
        }
        expect(boxStock(defaults, 'kraft-custom')).toBe('on');
        expect(boxStock(defaults, 'art-custom')).toBe('on');
        expect(thicknessRange(defaults, 'kraft-120g')).toEqual({ min: 0.14, max: 0.14, fixed: true });
        expect(boxStock(defaults, 'transparent')).toBe('none');
        // Thickness limits per enabled grade; A-flute is the thickest, so
        // custom corrugated (from 0.8 mm) caps at the box maximum of 5 mm.
        expect(FLUTE_RANGE.n).toEqual([0.8, 1]);
        expect(FLUTE_RANGE.f).toEqual([1, 1.2]);
        expect(FLUTE_RANGE.e).toEqual([1.1, 2]);
        expect(FLUTE_RANGE.b).toEqual([2.5, 3]);
        expect(FLUTE_RANGE.c).toEqual([3.5, 4]);
        expect(FLUTE_RANGE.be).toEqual([4, 5]);
        expect(FLUTE_RANGE.a).toEqual([4.5, 5]);
        expect(CUSTOM_FLUTE_MIN).toBe(0.8);
        expect(boxMaxThickness(defaults)).toBe(5);
    });

    it('checklist: 3D folding stages and folded footprint, lid-right turn', () => {
        for (const panel of result.panels) {
            if (!panel.parentId) continue;
            expect(panel.foldStage, panel.id).toBeDefined();
            expect(panel.foldAngle, panel.id).not.toBe(0);
        }
        const pieces = buildAssembly('mailer', result, 1, 1.5);
        expect(pieces).toHaveLength(1);
        const expected = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
        expect(Math.abs(pieces[0].orientation.dot(expected))).toBeCloseTo(1, 6);
        const box = foldedBounds(result.panels, 1, pieces[0].orientation);
        const size = box.getSize(new Vector3());
        // Folded footprint is the box footprint, height about the depth;
        // exact Pacdora 3D shape/texture: not checked.
        expect(Math.max(size.x, size.z)).toBeGreaterThan(300);
        expect(Math.min(size.x, size.z)).toBeGreaterThan(190);
        expect(size.y).toBeGreaterThan(50);
        expect(size.y).toBeLessThan(80);
    });

    it('checklist: overall and inside-panel dimension arrows', () => {
        // Overall arrows span the Pacdora design size; the inside arrows
        // span the manufacture base (width across, length down the
        // quarter-turn sheet) and the 62 mm wall.
        expect(buildOverallDimensionSpecs(result).map((s) => [s.orientation, s.valueMm])).toEqual([
            ['horizontal', 590],
            ['vertical', 576],
        ]);
        expect(pickBasicDimensions(result, 'outside', defaults).map((s) => [s.orientation, s.valueMm])).toEqual([
            ['horizontal', 202],
            ['vertical', 315],
            ['vertical', 62],
        ]);
    });

    it('per material: editor thickness limits, picker state, overall/die, flaps, inner/outer', () => {
        // Each enabled stock at its usual caliper. Overall design and
        // inner/outer sizes are Pacdora live at every stock (N 590 x 572,
        // F 590.2 x 573, E 590 x 576, B 590 x 585, C/BE 590 x 591,
        // A 590 x 597); DC/M/TRH are live at E/A, grade-stepped elsewhere.
        // Manufacture 315 x 202 x 62 never moves; thicker board grows
        // the sheet height and outer, shrinks the inner.
        const rows = [
            // slug, t, range, sheetW, sheetH, inner, outer, DC, M, TRH, slotW
            ['corrugated-n', 1, [0.8, 1], 590, 572, [306, 201, 61], [316, 204, 63], 63.5, 61, 53, 3],
            ['corrugated-f', 1.2, [1, 1.2], 590.2, 573, [304.6, 201, 61], [316.4, 204.6, 63.4], 63.5, 60.5, 53, 3.5], 
            ['corrugated-e', 1.5, [1.1, 2], 590, 576, [300, 200, 60], [316, 204.5, 63], 63.5, 60.5, 52, 5],
            ['corrugated-b', 3, [2.5, 3], 590, 585, [287, 198, 58], [317, 207, 64], 64, 59, 50, 9],
            ['corrugated-c', 4, [3.5, 4], 590, 591, [278, 197, 57], [318, 209, 65], 64, 58, 49, 12],
            ['corrugated-be', 4, [4, 5], 590, 591, [278, 197, 57], [318, 209, 65], 64, 58, 49, 12],
            ['corrugated-a', 5, [4.5, 5], 590, 597, [269, 196, 56], [319, 211, 66], 64, 57, 48, 15],
            ['corrugated-custom', 1.5, [0.8, 5], 590, 576, [300, 200, 60], [316, 204.5, 63], 63.5, 60.5, 52, 5],
        ] as const;
        const picker = new Map(pickerMaterialGroups(defaults).flatMap((g) => g.items.map((i) => [i.value, !!i.disabled])));
        for (const [slug, t, range, sheetW, sheetH, inner, outer, dc, m, trh, slot] of rows) {
            expect(thicknessRange(defaults, slug), slug).toEqual({ min: range[0], max: range[1], fixed: false });
            expect(picker.get(slug), slug).toBe(false);
            const sheet = generateMailer({ ...defaults, thickness: t });
            expect(sheet.overallSize.width, slug).toBeCloseTo(sheetW, 6);
            expect(sheet.overallSize.height, slug).toBeCloseTo(sheetH, 6); 
            expect(sheet.sizes?.knife, slug).toEqual({ length: 315, width: 202, depth: 62 });
            expect([sheet.sizes?.inner.length, sheet.sizes?.inner.width, sheet.sizes?.inner.depth], slug).toEqual(inner);
            expect([sheet.sizes?.outer.length, sheet.sizes?.outer.width, sheet.sizes?.outer.depth], slug).toEqual(outer);
            const fields = mailerFlapFields({ ...defaults, thickness: t });
            expect([fields.mailerCorner?.value, fields.mailerLockCount?.value], slug).toEqual([81, 2]);
            expect(fields.mailerInner?.value, slug).toBeCloseTo(dc, 6);
            expect(fields.mailerLidSide?.value, slug).toBeCloseTo(m, 6);
            expect(fields.mailerFront?.value, slug).toBe(trh);
            expect(fields.mailerSlotWidth?.value, slug).toBeCloseTo(slot, 6);
            expect(fields.bleed?.value, slug).toBe(5);
        }
        // Disabled in the picker, not hidden: double/triple wall and
        // Kraft 120 g. Custom white/kraft/art are click-tested enabled.
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa', 'kraft-120g']) {
            expect(picker.get(slug), slug).toBe(true);
        }
        for (const slug of ['white-210g', 'white-400g', 'white-custom', 'kraft-350g', 'kraft-custom', 'art-350g', 'art-custom']) {
            expect(picker.get(slug), slug).toBe(false);
        }
    });

    it('catalogue material change lands on the live design size per stock', () => {
        // The catalogue default is E-flute at the manufacture size; a
        // material change then sets the stock caliper (N/F/BE corrected
        // by catalogueCaliper for this manufacture template, E/B/C/A
        // from the library's usual calipers) and the generator steps
        // the sheet to the Pacdora live overall size for that stock.
        const preset = catalogueMeasurement(defaults, 'fefco-0427-roll-end-tray');
        expect(preset?.material).toBe('corrugated-e');
        expect(preset?.params.thickness).toBe(1.5);
        expect(catalogueCaliper(defaults, 'corrugated-n')).toBe(1);
        expect(catalogueCaliper(defaults, 'corrugated-f')).toBe(1.2);
        expect(catalogueCaliper(defaults, 'corrugated-be')).toBe(4);
        const live = [
            ['corrugated-n', 1, 590, 572], ['corrugated-f', 1.2, 590.2, 573],
            ['corrugated-e', 1.5, 590, 576], ['corrugated-b', 3, 590, 585],
            ['corrugated-c', 4, 590, 591], ['corrugated-be', 4, 590, 591],
            ['corrugated-a', 5, 590, 597],
        ] as const;
        for (const [slug, t, width, height] of live) {
            const caliper = catalogueCaliper(defaults, slug, t) ?? t;
            expect(caliper, slug).toBe(t);
            const sheet = generateMailer({ ...defaults, thickness: caliper });
            expect(sheet.overallSize.width, slug).toBeCloseTo(width, 6);
            expect(sheet.overallSize.height, slug).toBeCloseTo(height, 6);
        }
    });

    it('Inner size mode reinterprets: entered size kept, geometry grows (Pacdora proven at E)', () => {
        // Own-browser Pacdora 2026-12-28: Inner entered 315 x 202 x 62 at
        // E 1.5 keeps the fields, derived Manufacture 330 x 204 x 64,
        // design 600 x 599. Manufacture entered 315 is design 590 x 576.
        const inner = { ...defaults, fefco0427SizeMode: 'inside' as const };
        const innerResult = generateMailer(inner);
        expect(buildOverallDimensionSpecs(innerResult).map((s) => s.valueMm)).toEqual([600, 599]);
        expect(innerResult.sizes?.inner).toEqual({ length: 315, width: 202, depth: 62 });
        expect(innerResult.sizes?.knife).toEqual({ length: 330, width: 204, depth: 64 });
        expect(pickBasicDimensions(innerResult, 'outside', inner).map((s) => [s.orientation, s.valueMm])).toEqual([
            ['horizontal', 202], ['vertical', 315], ['vertical', 62],
        ]);
        // Round-trip: Manufacture 315 is the catalogue sheet again, and
        // Inner entered at the old inner size reproduces it exact.
        expect(buildOverallDimensionSpecs(result).map((s) => s.valueMm)).toEqual([590, 576]);
        const inner300 = generateMailer({ ...defaults, length: 300, width: 200, depth: 60, fefco0427SizeMode: 'inside' as const });
        expect(buildOverallDimensionSpecs(inner300).map((s) => s.valueMm)).toEqual([590, 576]);
        // Export label names the derived Manufacture size, not entered.
        expect(dielineToSvg(innerResult, { params: inner })).toContain('Manufacture L 330');
        // Every stock: Inner entered 315 x 202 x 62 stays the inner size
        // (recorded-offset inverse; N/F/C derived Manufacture below is
        // the capture discriminator, only E is Pacdora-proven so far).
        const derived = [
            [1, 324, 203, 63], [1.2, 325.4, 203, 63], [1.5, 330, 204, 64],
            [3, 343, 206, 66], [4, 352, 207, 67], [5, 361, 208, 68],
        ] as const;
        for (const [thickness, length, width, depth] of derived) {
            const params = { ...defaults, thickness, fefco0427SizeMode: 'inside' as const };
            const sheet = generateMailer(params);
            expect(sheet.sizes?.inner, `t ${thickness}`).toEqual({ length: 315, width: 202, depth: 62 });
            expect(sheet.sizes?.knife, `t ${thickness}`).toEqual({ length, width, depth });
            expect(pickBasicDimensions(sheet, 'outside', params).map((s) => s.valueMm), `t ${thickness}`).toEqual([202, 315, 62]);
        }
        // Pacdora Outer at E 1.5: the entered 315 x 202 x 62 is the
        // outer size, Manufacture is 314 x 199.5 x 61, sheet 582 x 571.
        const outerE = { ...defaults, fefco0427SizeMode: 'outer' as const };
        const outerEResult = generateMailer(outerE);
        expect(outerEResult.sizes?.knife).toEqual({ length: 314, width: 199.5, depth: 61 });
        expect(outerEResult.sizes?.outer).toEqual({ length: 315, width: 202, depth: 62 });
        expect(buildOverallDimensionSpecs(outerEResult).map((s) => s.valueMm)).toEqual([582, 571]);
        // Other calipers still need an Outer-mode screen reading.
        const outerArrows = [
            [1, [204, 316, 63]], [1.2, [204.6, 316.4, 63.4]], [1.5, [202, 315, 62]],
            [3, [207, 317, 64]], [4, [209, 318, 65]], [5, [211, 319, 66]],
        ] as const;
        for (const [thickness, values] of outerArrows) {
            const params = { ...defaults, thickness, fefco0427SizeMode: 'outer' as const };
            expect(pickBasicDimensions(generateMailer(params), 'outside', params).map((s) => s.valueMm), `t ${thickness} outer`).toEqual(values);
        }
    });

    it('checklist: SVG and DXF export dimensions at true size', () => {
        const svg = dielineToSvg(result, { params: defaults });
        expect(svg).toContain('width="626mm"');
        expect(svg).toContain('Manufacture L 315');
        expect(svg).toContain('590');
        expect(svg).toContain('576');
        expect(svg).toContain('id="CutContour"');
        expect(svg).toContain('id="Crease"');
        expect(svg).toContain('id="Bleed"');
        expect(svg).toContain('id="Safe"');
        const dxf = dielineToDxf(result);
        expect(result.dxfBleed).toBe(true);
        expect(dxf).toContain('CUT');
        expect(dxf).toContain('FOLD');
        expect(dxf).toContain('BLEED'); 
        expect(dxf).toContain('590');
        expect(dxf).toContain('576');
    });

    // Internal plumbing lock only (dimensions.ts contract): Pacdora FREE
    // export dialog/sheet/layers remain not checked, no parity claim.
    it('checklist: dims-off drops Dimensions content in SVG/DXF, sheet unchanged; AI builds', async () => {
        const svgOff = dielineToSvg(result, { params: defaults, dimensions: false });
        expect(svgOff).not.toContain('<g id="Dimensions"');
        expect(svgOff).not.toContain('Manufacture L 315');
        expect(svgOff).toContain('width="626mm"');
        expect(svgOff).toContain('id="CutContour"');
        expect(svgOff).toContain('id="Crease"');
        const dxfOn = dielineToDxf(result, defaults);
        // DXF labels the derived Manufacture size like SVG/AI/PDF, so
        // Inner-mode files are not blind (internal consistency only).
        expect(dxfOn).toContain('Manufacture L 315 x W 202 x H 62 mm T 1.5 mm');
        const innerParams = { ...defaults, fefco0427SizeMode: 'inside' } as BoxParams;
        expect(dielineToDxf(generateMailer(innerParams), innerParams))
            .toContain('Manufacture L 330 x W 204 x H 64 mm T 1.5 mm');
        const dxfOff = dielineToDxf(result, defaults, { dimensions: false });
        const count = (dxf: string, layer: string) => (dxf.match(new RegExp(`\\n8\\n${layer}\\n`, 'g')) ?? []).length;
        expect(dxfOff).not.toContain('\n0\nTEXT\n');
        expect(count(dxfOff, 'DIMENSIONS')).toBe(0);
        expect(count(dxfOff, 'CUT')).toBe(count(dxfOn, 'CUT'));
        expect(count(dxfOff, 'FOLD')).toBe(count(dxfOn, 'FOLD'));
        const ai = await dielineToAi(result, { params: defaults });
        expect(ai.length).toBeGreaterThan(0);
        expect(Buffer.from(ai).toString('latin1')).toContain('/MediaBox');
    });

    // Pacdora 150011 capture 2026-12-29, manufacture 200 x 102 x 120,
    // white 400 g t0.55: design 564.05 x 682.5, M 51, dust a truncated
    // trapezoid at every W step, never a triangle. TRH 61 / N 41 /
    // K 1 / DC 121.5 recorded; TRH cap law not yet proven, not asserted.
    it('dust M caps at W / 2: truncated trapezoid, not a triangle', () => {
        const params: BoxParams = {
            ...defaults, length: 200, width: 102, depth: 120,
            thickness: 0.55, construction: 'folding',
            measuredEditorStock: 'white-400',
        };
        expect(mailerFlapSpecs(params).mailerLidSide.value).toBe(51);
        const tall = generateMailer(params);
        const dust = tall.panels.find((p) => p.id === 'lid-dust-left')!;
        const b = bounds([dust.polygon]);
        expect(b.height).toBeCloseTo(51, 1);
        // Outer edge is a real flat (trapezoid), not a point: the
        // polygon reaches its outer x over a span, not one vertex.
        const outerXs = dust.polygon.filter((p) => Math.abs(p.y - b.minY) < 0.01 || Math.abs(p.y - b.maxY) < 0.01).map((p) => p.x);
        expect(Math.max(...outerXs) - Math.min(...outerXs)).toBeGreaterThan(20);
        expect([tall.overallSize.width, tall.overallSize.height].sort((x, y) => x - y)).toEqual([
            expect.closeTo(564.05, 1), expect.closeTo(682.5, 1),
        ]);
    });
});
