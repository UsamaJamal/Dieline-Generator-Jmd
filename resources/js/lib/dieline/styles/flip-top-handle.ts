import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import reference from '../reference/flip-top-handle-156200.json';
import { buildDielineResult } from '../result';
import { dims, flipTopHandleHinge, flipTopHandleSpine, fluteMeasured, hinge, piecewiseMeasured } from './parts';

type ReferencePoint = { x: number; y: number };
type ReferenceEntity = {
    type: 'LINE' | 'ARC' | 'SPLINE';
    layer: 'cuts' | 'folds' | 'bleeds';
    vertices?: ReferencePoint[];
    center?: ReferencePoint;
    radius?: number;
    startAngle?: number;
    endAngle?: number;
    controlPoints?: ReferencePoint[];
};

/**
 * Pacdora 156200 "Flip top box with handle", 305 × 205.5 × 100.5 mm on
 * E-flute 1.5 mm (DXF downloaded 2026-12-24; the export's duplicate copy
 * offset by +30/+60 mm is dropped in the fixture/reference).
 *
 * One sheet: a 305 × 205.5 base, 100.5 walls all round, 30 mm rim flaps
 * on the side walls, corner flaps hinged on the front/back walls, a lid
 * hinged on the back wall (back wall 103.5, lid 207, lid front 102) with
 * a 160 × 6 handle slot and a 50 × 25 lock tab that meets the receiver
 * slot on the base/front crease, and a front extension panel (296 × 95)
 * carrying the lower half of the 160 × 104.5 handle strap (120 × 44 hand
 * hole) whose upper half is cut into the front wall. Cut sheet
 * 566 × 842.5, bleed 5 mm on corrugated and paper alike (paper
 * t=0.27/0.35 DXFs 2026-12-28, overall 566 × 841.73/841.65).
 *
 * Parametric size (E-flute DXFs 2026-12-24 at 0.6× and 1.5×):
 * 183 × 123.3 × 60.3 cuts 339.6 × 515.3 and 457.5 × 308.25 × 150.75
 * cuts 819 × 1249 — not uniform scalings of 566 × 842.5. Rim, handle
 * width, hand hole, lock tab and handle side-bulge radius cap at
 * 30 / 160 / 120×44 / 50×25 / 22 from the standard size up (18 / 122 /
 * 92×34 / 46×23 / 11 at the small size); handle length is D+4 and the
 * corner flap panel round(0.4W) wide at every size; spine, relief,
 * hinge, receiver, notch and slot allowances stay fixed by thickness,
 * and bleed stays 5 mm. The flap formulas live in flapSpecs.ts; the
 * anchor tables below carry the same measured positions (including
 * bleed-only anchors at ±5 mm) so cut, crease and bleed all recalc.
 *
 * The cut/crease/bleed paths are the measured DXF entities mapped
 * piecewise, so they are exact at the default size/stock and move with
 * the box size, the flap Details and the board thickness. Per-flute DXFs
 * (2026-12-24, N/F/E/B/C/BE/A + custom) measured every allowance below:
 * overall stays 566 wide, height N843 F842.8 E842.5 B843 C/BE845 A846
 * because the inner panel/spine/back/lid-front allowances are capped on
 * thin flutes and step up on thick ones (fluteMeasured tables).
 *
 * Edited thickness inside a flute (Pacdora live 2026-12-26, E-flute):
 * t=1.1 and t=1.5 both cut 566 × 842.5 and t=2 cuts 566 × 842, so the
 * back hinge is max(3, t+1) and the lid-front allowance max(1, 3−t)
 * (both exact at every flute nominal; linear interpolation between the
 * E and B nominals overshot the height), with the lid-front allowance
 * held at its E nominal 1.5 when E-flute is edited thinner than 1.5 —
 * F-flute at t=1.2 still cuts 842.8, so that cap is the stock's, not
 * the thickness's. Only the overall was observed live at t=1.1/2; the
 * internal split of the correction is unverified.
 *
 * Paper and thin corrugated (DXFs 2026-12-28 at t=0.27, 0.35 and
 * corrugated t=0.8, identified by caliper from the lid crease):
 * the spine is 0.5/1/2, hinge 2/2/3, relief 1/1/1.5, extension
 * inset 2.3/2.4/3.8, lid-front allowance 2−t on paper and 3−t at
 * t=0.8, handle length D+spine, hand hole 40+spine, lid slot
 * 3/3/3.6 with end radius slot/2, spine notch radius spine/2,
 * receiver slot spine deep, handle bulge radius 20/21/21, and the
 * lock-tab root is a straight corner on paper (spline from t=0.8).
 * Cut/crease/bleed match those DXFs edge to edge; other paper
 * grades, custom calipers between measured points and the switch
 * between paper and corrugated features are interpolation,
 * unverified. The bleed outline is the 5 mm offset of the cut: its
 * step around the extension diagonal collapses to a plain corner
 * on paper, where the offset lines fall outside the sheet corner.
 */
export function generateFlipTopHandle(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const rim = f.dust;
    const corner = f.cornerFlap;
    const inner = f.innerWall;
    const handleW = f.handleWidth;
    const handleH = f.handleHeight;
    const holeW = f.hangHoleWidth;
    const holeH = f.hangHoleHeight;
    const tab = f.tuck;
    const tabW = f.lidTabWidth;
    const slotH = f.slotHeight;
    const bleed = f.bleed;

    // Allowances by caliper, measured at paper t=0.27/0.35,
    // corrugated t=0.8 and the flute nominals (see header).
    const measT = [0.27, 0.35, 0.8, 1, 1.2, 1.5, 3, 4, 5];
    const relief = piecewiseMeasured(t, measT, [1, 1, 1.5, 1.5, 1.5, 1.5, 2, 2.5, 3]);
    // Back hinge allowance: 2 on paper, 3/3/3/4/5/6 at the flute
    // nominals is max(3, t+1), not a line between E and B (live E t=2).
    const hingeOff = flipTopHandleHinge(t);
    const extInset = piecewiseMeasured(t, measT, [2.3, 2.4, 3.8, 4, 4.2, 4.5, 6, 7.5, 9]);
    const spine = flipTopHandleSpine(t);
    const sheetW = 2 * (rim + D) + L;
    const cx = sheetW / 2;
    const baseLeft = rim + D;
    const baseRight = baseLeft + L;
    // Handle side-bulge radius and spine notch inset: measured 11/5 at
    // handle width 122, capped 22/7 from width 160 up on E-flute; the
    // bulge is 20/21/21 at t=0.27/0.35/0.8 (DXFs 2026-12-28).
    const bulgeDelta = piecewiseMeasured(t, [0.27, 0.35, 0.8, 1.5], [2, 1, 1, 0]);
    const handleR = Math.max(2, Math.min(22, 11 + (handleW - 122) * (11 / 38)) - bulgeDelta);
    const notch = Math.min(7, Math.max(2, 5 + (handleW - 122) * (2 / 38)));

    // Target positions of the reference sheet's level lines (DXF y, from
    // the extension panel's free edge at the bottom of the DXF).
    const spineCentre = inner + spine / 2 + fluteMeasured(t, [0, 0, 0, 2.5, 3.75, 5.25], 0);
    const frontTop = inner + spine + D;
    const baseTop = frontTop + W;
    const backTop = baseTop + D + hingeOff;
    const lidCrease = backTop + W + t;
    // Lid-front allowance: 2−t on paper (1.73/1.65 at t=0.27/0.35),
    // 2/1.8/1.5/1/1/1 at the corrugated nominals is max(1, 3−t); on
    // E-flute edited below its 1.5 nominal it stays at the nominal
    // 1.5 (live t=1.1 cuts the same 842.5 as t=1.5).
    // Above t=4 the allowance keeps shrinking as 5−t (BE t=4.1 cuts
    // 844.9 with the stepped hinge, Pacdora live 2026-12-28); at t=5
    // it is back to 1 (A-flute 846 DXF; BE at its t=5 max unverified).
    // 156200 API 328×205.5×100.5: white 400g is on the higher
    // allowance step (+2 at .55). The .5 and thinner grades stay below.
    const lidAllow = t < 0.8 ? (t > 0.5 ? 4 : 2) - t
        : t > 4 && t < 5 ? 5 - t
        : Math.min(Math.max(1, 3 - t), params.measuredEditorStock === 'corrugated-e' ? 1.5 : Infinity);
    const lidFrontTop = lidCrease + D + lidAllow;
    const sheetH = lidFrontTop + tab;
    const bulgeAtSpine = Math.sqrt(Math.max(0, handleR ** 2 - (inner + spine - spineCentre) ** 2));
    // Lock-tab spline offsets, measured at tab lengths 23 (small size)
    // and 25 (standard/large); interpolated between, held outside.
    const tabK = Math.min(26, Math.max(18, tab));
    const tabOff = (at23: number, at25: number) => at25 + (tabK - 25) * (at25 - at23) / 2;
    // Lock-tab spline offsets also move with caliper (DXFs 2026-12-28
    // at t=0.27/0.35 paper and t=0.8, against the E-flute reference):
    // a delta on the E offset, interpolated between measured calipers
    // and held at the E shape from t=1.5 up.
    const tabDelta = (paper: number, corr08: number) =>
        piecewiseMeasured(t, [0.27, 0.35, 0.8, 1.5], [paper, paper, corr08, 0]);

    // Bleed step around the extension panel's diagonal cut
    // A(ext, inner) -> B(hinge, inner+spine) -> C(base, inner+spine+hinge)
    // in reference coordinates: the bleed outline follows the 5 mm
    // offset of both diagonals, meeting the extension bleed line
    // x = ext−5 and the corner-flap bleed line y = inner+spine+hinge.
    // On paper the offset intersection falls outside that corner, so
    // Pacdora draws a plain corner instead (DXFs 2026-12-28).
    const diagA = { x: baseLeft + extInset, y: inner + 5 };
    const diagB = { x: baseLeft + hingeOff, y: inner + 5 + spine };
    const diagC = { x: baseLeft, y: inner + 5 + spine + hingeOff };
    const offsetLine = (p0: Pt, p1: Pt) => {
        const vx = p1.x - p0.x, vy = p1.y - p0.y, len = Math.hypot(vx, vy) || 1;
        return { x: p0.x - 5 * vy / len, y: p0.y + 5 * vx / len, vx, vy };
    };
    const offAB = offsetLine(diagA, diagB), offBC = offsetLine(diagB, diagC);
    const offDet = offAB.vx * -offBC.vy - offAB.vy * -offBC.vx;
    const offK = offDet === 0 ? 0
        : ((offBC.x - offAB.x) * -offBC.vy - (offBC.y - offAB.y) * -offBC.vx) / offDet;
    const stepInter = { x: offAB.x + offK * offAB.vx, y: offAB.y + offK * offAB.vy };
    const bleedInnerY = inner + spine + hingeOff; // reference y of the corner bleed line
    const bleedClip = stepInter.x > baseLeft + extInset - 5;
    const bleedStepX = bleedClip ? baseLeft + extInset - 5 : stepInter.x;
    const bleedCornerX = bleedClip ? baseLeft + extInset - 5 : baseLeft - 2.071;
    const bleedStep1Y = bleedClip || offAB.vx === 0 ? bleedInnerY
        : offAB.y + ((baseLeft + extInset - 5 - offAB.x) / offAB.vx) * offAB.vy;
    const bleedStep2Y = bleedClip ? bleedInnerY : stepInter.y;

    // Target positions of the reference sheet's upright lines (DXF x),
    // including bleed-only lines (±5 mm and the bleed spline offsets)
    // and the lock-tab spline control points, whose offsets from the
    // tab edges are fixed at every measured size.
    const xs = [-5, 0, 29.342, 30, 46.5, 51.5, 125.5, 128.429, 129.199, 130, 130.5, 132, 133.5, 135,
        181, 181.091, 203, 210, 223, 226, 250.934, 254.923, 255.5, 255.619, 255.888, 256.489, 258,
        259.804, 263.709, 273, 283, 293, 302.291, 306.196, 308, 309.511, 310.112, 310.381, 310.5, 311.077,
        315.066, 340, 343, 356, 363, 384.909, 385, 431, 432.5, 434, 435.5, 436, 436.801, 437.571,
        440.5, 514.5, 519.5, 536, 536.658, 566, 571];
    const xp = [
        -5, 0, rim - 0.658, rim, baseLeft - corner - 5, baseLeft - corner,
        baseLeft - 5, bleedCornerX, bleedStepX, baseLeft + extInset - 5, baseLeft,
        baseLeft + relief, baseLeft + hingeOff, baseLeft + extInset,
        cx - handleW / 2 - handleR, cx - handleW / 2 - bulgeAtSpine,
        cx - handleW / 2, cx - handleW / 2 + notch, cx - holeW / 2, cx - holeW / 2 + 3,
        cx - tabW / 2 - tabOff(7.037, 7.066) - tabDelta(-0.292, -0.199),
        cx - tabW / 2 - tabOff(3.102, 3.077) - tabDelta(-0.019, -0.013), cx - tabW / 2 - 2.5,
        cx - tabW / 2 - tabOff(2.367, 2.381) - tabDelta(0.119, -0.03),
        cx - tabW / 2 - tabOff(2.102, 2.112) - tabDelta(0.388, -0.224),
        cx - tabW / 2 - tabOff(1.427, 1.511) - tabDelta(0.055, 0.037), cx - tabW / 2,
        cx - tabW / 2 + tabOff(1.756, 1.804) + tabDelta(0.033, 0.022),
        cx - tabW / 2 + tabOff(5.642, 5.709) + tabDelta(0.044, 0.029), cx - 10, cx, cx + 10,
        cx + tabW / 2 - tabOff(5.642, 5.709) - tabDelta(0.044, 0.029),
        cx + tabW / 2 - tabOff(1.756, 1.804) - tabDelta(0.033, 0.022), cx + tabW / 2,
        cx + tabW / 2 + tabOff(1.427, 1.511) + tabDelta(0.055, 0.037),
        cx + tabW / 2 + tabOff(2.102, 2.112) + tabDelta(0.388, -0.224),
        cx + tabW / 2 + tabOff(2.367, 2.381) + tabDelta(0.119, -0.03),
        cx + tabW / 2 + 2.5, cx + tabW / 2 + tabOff(3.102, 3.077) + tabDelta(-0.019, -0.013),
        cx + tabW / 2 + tabOff(7.037, 7.066) + tabDelta(-0.292, -0.199),
        cx + holeW / 2 - 3, cx + holeW / 2, cx + handleW / 2 - notch, cx + handleW / 2,
        cx + handleW / 2 + bulgeAtSpine, cx + handleW / 2 + handleR,
        baseRight - extInset, baseRight - hingeOff, baseRight - relief, baseRight,
        baseRight - extInset + 5, sheetW - bleedStepX, sheetW - bleedCornerX, baseRight + 5,
        baseRight + corner, baseRight + corner + 5, sheetW - rim, sheetW - rim + 0.658,
        sheetW, sheetW + 5,
    ];

    // Lid slot centre past the lid crease: D/2 + 1.75/1.5/2 at
    // t=0.27/0.35/0.8 (DXFs 2026-12-28), D/2 + 1/1/1/0/−1/−2 at the
    // flute nominals.
    const slotCentre = lidCrease + D / 2
        + piecewiseMeasured(t, measT, [1.75, 1.5, 2, 1, 1, 1, 0, -1, -2]);
    // Level lines, likewise with bleed-only lines: bleed is 5 mm past
    // the cut at every size, and its rim diagonal keeps the cut
    // diagonal's slope (rise 8.038 over the 30 mm rim, pro-rata).
    const ys = [0, 5, 49.75, 77, 80, 93, 99.093, 100, 101.23, 102, 104, 107, 111, 124, 127,
        154.25, 199.5, 200.5, 201.5, 203, 204.5, 208.702, 212.538, 401.962, 405.798, 410, 413, 415,
        507.5, 510.5, 512.5, 513.5, 720.5, 768.75, 774.75, 821.5, 822.5, 824.612, 825,
        825.536, 827.5, 844.368, 845.452, 847.5, 852.5];
    const yp = [
        -5,
        0,
        spineCentre - handleH / 2,
        spineCentre - holeH / 2 - 3,
        spineCentre - holeH / 2,
        inner - notch,
        bleedStep1Y - 5,
        inner,
        bleedStep2Y - 5,
        spineCentre,
        inner + spine,
        inner + spine + hingeOff,
        inner + spine + notch,
        spineCentre + holeH / 2,
        spineCentre + holeH / 2 + 3,
        spineCentre + handleH / 2,
        frontTop - 5,
        // Receiver slot is spine deep; the corner flap edge and its
        // fold sit hinge and hinge/2 below the front top.
        frontTop - spine,
        frontTop - hingeOff,
        frontTop - hingeOff / 2,
        frontTop,
        frontTop + rim * (8.038 / 30) - 3.836,
        frontTop + rim * (8.038 / 30),
        baseTop - rim * (8.038 / 30),
        baseTop - rim * (8.038 / 30) + 3.836,
        baseTop,
        baseTop + hingeOff,
        baseTop + 5,
        backTop - 2 * hingeOff,
        backTop - hingeOff,
        backTop + 5 - 2 * hingeOff,
        backTop,
        lidCrease,
        slotCentre - slotH / 2,
        slotCentre + slotH / 2,
        // Lock-tab slit depth t on paper, 0.5 at t=0.8, 1 on E-flute.
        lidFrontTop - piecewiseMeasured(t, [0.27, 0.35, 0.8, 1.5, 5], [0.27, 0.35, 0.5, 1, 1]),
        lidFrontTop,
        lidFrontTop + tabOff(2.102, 2.112) + tabDelta(-1.112, -0.979),
        lidFrontTop + 2.5 + tabDelta(-1.5, -1),
        lidFrontTop + tabOff(3.046, 3.036) + tabDelta(-2.036, -0.838),
        lidFrontTop + 5,
        sheetH - tabOff(3.052, 3.132) - tabDelta(0.052, 0.036),
        sheetH - tabOff(1.867, 2.048) - tabDelta(0.116, 0.079),
        sheetH,
        sheetH + 5,
    ];

    const interpolate = (v: number, from: number[], to: number[]) => {
        if (v <= from[0]) return to[0] + ((v - from[0]) * (to[1] - to[0])) / (from[1] - from[0]);
        for (let i = 1; i < from.length; i++) {
            if (v <= from[i]) return to[i - 1] + ((v - from[i - 1]) / (from[i] - from[i - 1])) * (to[i] - to[i - 1]);
        }
        const n = from.length;
        return to[n - 1] + ((v - from[n - 1]) * (to[n - 1] - to[n - 2])) / (from[n - 1] - from[n - 2]);
    };
    /** Reference DXF point -> editor sheet point (y down, cut outline from 0,0). */
    const point = (p: ReferencePoint): Pt => ({
        x: interpolate(p.x, xs, xp),
        y: sheetH - interpolate(p.y, ys, yp),
    });
    // The bleed line at reference y=102 is the corner-flap bleed
    // (inner+spine+hinge), which only coincides with the handle arc
    // centre (spineCentre) on E-flute; bleed entities map that one
    // level line separately.
    const ypBleed = yp.slice();
    ypBleed[ys.indexOf(102)] = bleedInnerY - 5;
    const bleedPoint = (p: ReferencePoint): Pt => ({
        x: interpolate(p.x, xs, xp),
        y: sheetH - interpolate(p.y, ys, ypBleed),
    });
    const p = (x: number, y: number) => point({ x, y });
    const poly = (...coords: [number, number][]) => coords.map(([x, y]) => p(x, y));
    const rect = (x0: number, y0: number, x1: number, y1: number) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
    // Arcs are drawn directly in sheet coordinates: mapping the
    // reference arc points piecewise would stretch them into ellipses
    // whenever the x and y anchors move by different amounts (the
    // handle bulge is r11 at the small size, not r11 × r17).
    const arc = (centre: Pt, r: number, a0: number, a1: number, n = 16): Pt[] =>
        Array.from({ length: n + 1 }, (_, i) => {
            const a = a0 + ((a1 - a0) * i) / n;
            return { x: centre.x + r * Math.cos(a), y: centre.y - r * Math.sin(a) };
        });

    const stage = (id: string): [number, number] => {
        if (id.includes('corner')) return [0.05, 0.25];
        if (id === 'left' || id === 'right') return [0.2, 0.45];
        if (id === 'front' || id === 'back') return [0.25, 0.5];
        if (id === 'front-spine' || id === 'front-inner') return [0.45, 0.62];
        if (id.includes('rim')) return [0.45, 0.65];
        if (id === 'handle') return [0.45, 0.62];
        if (id === 'lid') return [0.62, 0.88];
        if (id === 'lid-front') return [0.78, 0.95];
        return [0.88, 1];
    };
    const panel = (id: string, name: string, polygon: Pt[], parentId?: string, h?: [Pt, Pt], angle = 90): Panel => ({
        id, name, polygon, side: 'outside', foldAngle: parentId ? angle : 0,
        ...(parentId && h ? { parentId, hinge: hinge(h[0], h[1]), foldStage: stage(id) } : {}),
    });

    const handleCentreY = sheetH - spineCentre;
    const handleOutline: Pt[] = [
        p(203, 154.25), p(363, 154.25),
        { x: cx + handleW / 2, y: handleCentreY - handleR },
        ...arc({ x: cx + handleW / 2, y: handleCentreY }, handleR, Math.PI / 2, -Math.PI / 2).slice(1),
        p(363, 49.75), p(203, 49.75),
        { x: cx - handleW / 2, y: handleCentreY + handleR },
        ...arc({ x: cx - handleW / 2, y: handleCentreY }, handleR, -Math.PI / 2, -Math.PI * 1.5).slice(1),
    ];
    const handHole = rect(223, 80, 343, 124);
    const panels: Panel[] = [
        // Base, with the lock receiver's thumb notch on its front edge.
        panel('base', 'Base', [
            p(130.5, 204.5), { x: cx - 10, y: sheetH - frontTop },
            ...arc({ x: cx, y: sheetH - frontTop }, 10, Math.PI, 0).slice(1, -1),
            { x: cx + 10, y: sheetH - frontTop }, p(435.5, 204.5), p(435.5, 410), p(130.5, 410),
        ]),
        panel('back', 'Back wall', rect(130.5, 410, 435.5, 513.5), 'base', [p(130.5, 410), p(435.5, 410)]),
        panel('lid', 'Lid', rect(130.5, 513.5, 435.5, 720.5), 'back', [p(130.5, 513.5), p(435.5, 513.5)]),
        {
            ...panel('lid-front', 'Lid front', rect(130.5, 720.5, 435.5, 822.5), 'lid', [p(130.5, 720.5), p(435.5, 720.5)]),
            holes: [rect(203, 768.75, 363, 774.75)],
        },
        panel('lock-tab', 'Lock tab', poly(
            [258, 822.5], [255.888, 824.612], [255.619, 825.536], [259.804, 844.368],
            [263.709, 847.5], [302.291, 847.5], [306.196, 844.368], [310.381, 825.536],
            [310.112, 824.612], [308, 822.5],
        ), 'lid-front', [p(258, 822.5), p(308, 822.5)]),
        // Front wall, notched where the handle strap's upper half is cut out
        // and where the lock receiver slot crosses its top edge.
        panel('front', 'Front wall', [
            p(130.5, 104), p(203, 104), p(203, 154.25), p(363, 154.25), p(363, 104),
            p(435.5, 104), p(435.5, 204.5), p(310.5, 204.5), p(310.5, 200.5),
            p(255.5, 200.5), p(255.5, 204.5), p(130.5, 204.5),
        ], 'base', [p(130.5, 204.5), p(435.5, 204.5)]),
        panel('front-spine', 'Front spine', rect(135, 100, 431, 104), 'front', [p(135, 104), p(431, 104)], 180),
        // Extension panel: folds up inside the front wall as its inner ply.
        panel('front-inner', 'Front inner panel', [
            p(135, 5), p(431, 5), p(431, 100), p(363, 100), p(363, 49.75),
            p(203, 49.75), p(203, 100), p(135, 100),
        ], 'front-spine', [p(135, 100), p(431, 100)], 0),
        {
            // Pacdora live (2026-12-25): closed, the handle is concealed —
            // it folds flat inside the box, under the lid, not standing
            // above the lid front. It is inside before the lid starts to
            // close (handle stage ends where the lid stage begins).
            ...panel('handle', 'Handle', handleOutline, 'front', [p(203, 154.25), p(363, 154.25)], 90),
            holes: [handHole],
            stackLayer: 3,
        },
        panel('left', 'Left wall', rect(30, 204.5, 130.5, 410), 'base', [p(130.5, 204.5), p(130.5, 410)]),
        panel('right', 'Right wall', rect(435.5, 204.5, 536, 410), 'base', [p(435.5, 410), p(435.5, 204.5)]),
        panel('left-rim', 'Left rim flap', poly([0, 212.538], [30, 204.5], [30, 410], [0, 401.962]),
            'left', [p(30, 204.5), p(30, 410)], 180),
        panel('right-rim', 'Right rim flap', poly([536, 204.5], [566, 212.538], [566, 401.962], [536, 410]),
            'right', [p(536, 410), p(536, 204.5)], 180),
        panel('front-left-corner', 'Front corner flap left', rect(51.5, 107, 133.5, 201.5),
            'front', [p(133.5, 107), p(133.5, 201.5)]),
        panel('front-right-corner', 'Front corner flap right', rect(432.5, 107, 514.5, 201.5),
            'front', [p(432.5, 201.5), p(432.5, 107)]),
        panel('back-left-corner', 'Back corner flap left', rect(51.5, 413, 133.5, 507.5),
            'back', [p(133.5, 413), p(133.5, 507.5)]),
        panel('back-right-corner', 'Back corner flap right', rect(432.5, 413, 514.5, 507.5),
            'back', [p(432.5, 507.5), p(432.5, 413)]),
    ];

    const base = buildDielineResult(panels, { bleed, foldPlane: 'center' });
    const pointsFor = (entity: ReferenceEntity): Pt[] => {
        const mapPoint = entity.layer === 'bleeds' ? bleedPoint : point;
        if (entity.type === 'LINE') return (entity.vertices ?? []).map(mapPoint);
        if (entity.type === 'ARC' && entity.center && entity.radius !== undefined
            && entity.startAngle !== undefined && entity.endAngle !== undefined) {
            let sweep = entity.endAngle - entity.startAngle;
            while (sweep < 0) sweep += 2 * Math.PI;
            const { center, radius, startAngle } = entity;
            // Handle bulge (r22 in the reference) by size and caliper,
            // spine notch r2 is spine/2 and slot ends r3 are slot/2
            // (DXFs 2026-12-28); thumb notch r10 is fixed. Drawn round
            // about the mapped centre, as above.
            const r = radius === 22 ? handleR : radius === 2 ? spine / 2 : radius === 3 ? slotH / 2 : radius;
            const c = mapPoint(center);
            return Array.from({ length: 129 }, (_, i) => {
                const a = startAngle + (sweep * i) / 128;
                return { x: c.x + r * Math.cos(a), y: c.y - r * Math.sin(a) };
            });
        }
        if (entity.type === 'SPLINE' && entity.controlPoints?.length === 3) {
            // Map the control points (they sit on the anchors), then
            // draw the quadratic in sheet coordinates; mapping curve
            // points piecewise would kink it between anchors.
            const [a, b, c] = entity.controlPoints.map(mapPoint);
            return Array.from({ length: 17 }, (_, i) => {
                const u = i / 16, v = 1 - u;
                return {
                    x: v * v * a.x + 2 * v * u * b.x + u * u * c.x,
                    y: v * v * a.y + 2 * v * u * b.y + u * u * c.y,
                };
            });
        }
        return [];
    };
    const path = (entity: ReferenceEntity) =>
        pointsFor(entity).map((v, i) => `${i ? 'L' : 'M'} ${v.x.toFixed(4)} ${v.y.toFixed(4)}`).join(' ');
    const entities = reference.entities as unknown as ReferenceEntity[];
    // The measured 5 mm bleed is Pacdora's own simplified outline; any
    // other bleed width is the panel outline grown by that much.
    const bleedPath = bleed === 0 ? ''
        : bleed === 5 ? entities.filter((e) => e.layer === 'bleeds').map(path).join(' ')
        : base.bleedPath;
    return {
        ...base,
        dxfBleed: bleed > 0,
        cutPath: entities.filter((e) => e.layer === 'cuts').map(path).join(' '),
        creasePaths: entities.filter((e) => e.layer === 'folds').map(path),
        bleedPath,
        overallSize: { width: sheetW, height: sheetH },
    };
}
