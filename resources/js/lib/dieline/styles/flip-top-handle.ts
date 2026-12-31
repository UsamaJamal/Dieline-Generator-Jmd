import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import reference from '../reference/flip-top-handle-156200.json';
import { buildDielineResult } from '../result';
import { flipTopHandle156200Board, flipTopHandle156200Rounds, roundedCorner } from './flipTopHandle156200Rules';
import { dims, hinge, piecewiseMeasured } from './parts';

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
 * Pacdora 156200 "Flip top box with handle". One sheet: a base with a wall on each side, rim flaps on the side walls,
 * corner flaps on the front and back walls, a lid on the back wall whose front carries the handle's slot and the lock
 * tab, and an inner panel folded up behind the front wall. The handle strap is cut half from the front wall and half
 * from the inner panel.
 *
 * Cut and crease are drawn from Pacdora's own drawings (flipTopHandle156200Rules.ts). Bleed is the measured 5 mm
 * outline of the 2026-12-24 and 2026-12-28 DXFs moved with the cut, with its lock tab and corners worked out per board
 * and held to the sheets of 2026-12-29 (0.2 to 5 mm at the default size, audit25Sections.json).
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

    const board = flipTopHandle156200Board(t);
    const { off: relief, hinge: hingeOff, spine } = board;
    const extInset = hingeOff + board.inset;
    const round = flipTopHandle156200Rounds(L, D, t, handleW, tabW, tab);
    const { bulge: handleR, notch, thumb, flare } = round;
    // The tab's root corner and tip corner past its left end, y up from the lid front's edge.
    const rootAt = { x: -flare, y: board.root }, tipAt = { x: flare, y: tab };
    const [rootIn, rootOut] = board.root <= 1 ? [rootAt, rootAt] : roundedCorner({ x: 0, y: 0 }, rootAt, tipAt, 1);
    const [tipIn, tipOut] = roundedCorner(rootAt, tipAt, { x: tabW, y: tab }, round.tip);
    const sheetW = 2 * (rim + D) + L;
    const cx = sheetW / 2;
    const baseLeft = rim + D;
    const baseRight = baseLeft + L;
    // Target positions of the reference sheet's level lines (DXF y, from
    // the extension panel's free edge at the bottom of the DXF).
    const spineCentre = inner + spine / 2;
    const frontTop = inner + spine + D;
    const baseTop = frontTop + W;
    const backTop = baseTop + D + hingeOff;
    const lidCrease = backTop + W + t;
    const lidAllow = hingeOff - t;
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
    // Where only the outer diagonal shows past that line (0.55 mm board, sheet of 2026-12-29), it alone cuts the corner.
    const bleedCornerX = Math.min(baseLeft - 2.071, bleedStepX);
    const bleedStep2Y = !bleedClip ? stepInter.y : bleedCornerX < bleedStepX && offBC.vx !== 0
        ? offBC.y + ((bleedStepX - offBC.x) / offBC.vx) * offBC.vy : bleedInnerY;
    const bleedStep1Y = bleedClip || offAB.vx === 0 ? bleedStep2Y
        : offAB.y + ((baseLeft + extInset - 5 - offAB.x) / offAB.vx) * offAB.vy;

    // Target positions of the reference sheet's upright lines (DXF x),
    // including bleed-only lines (±5 mm and the bleed spline offsets)
    // and the lock-tab spline control points, whose offsets from the
    // tab edges are fixed at every measured size.
    const xs = [-5, 0, 29.342, 30, 46.5, 51.5, 125.5, 128.429, 129.199, 130, 130.5, 132, 133.5, 135,
        181, 181.091, 203, 210, 223, 226, 250.934, 254.923, 255.5, 255.619, 255.888, 256.489, 258,
        259.804, 260.5, 263.709, 273, 283, 293, 302.291, 305.5, 306.196, 308, 309.511, 310.112, 310.381, 310.5, 311.077,
        315.066, 340, 343, 356, 363, 384.909, 385, 431, 432.5, 434, 435.5, 436, 436.801, 437.571,
        440.5, 514.5, 519.5, 536, 536.658, 566, 571];
    const xp = [
        -5, 0, rim - 0.658, rim, baseLeft - corner - 5, baseLeft - corner,
        baseLeft - 5, bleedCornerX, bleedStepX, baseLeft + extInset - 5, baseLeft,
        baseLeft + relief, baseLeft + hingeOff, baseLeft + extInset,
        cx - handleW / 2 - handleR, cx - handleW / 2 - bulgeAtSpine,
        cx - handleW / 2, cx - handleW / 2 + notch, cx - holeW / 2, cx - holeW / 2 + round.hole,
        cx - tabW / 2 - tabOff(7.037, 7.066) - tabDelta(-0.292, -0.199),
        cx - tabW / 2 - tabOff(3.102, 3.077) - tabDelta(-0.019, -0.013), cx - tabW / 2 - flare,
        cx - tabW / 2 + rootOut.x,
        cx - tabW / 2 + rootIn.x,
        cx - tabW / 2 - tabOff(1.427, 1.511) - tabDelta(0.055, 0.037), cx - tabW / 2,
        cx - tabW / 2 + tipIn.x, cx - tabW / 2 + flare,
        cx - tabW / 2 + tipOut.x, cx - thumb, cx, cx + thumb,
        cx + tabW / 2 - tipOut.x,
        cx + tabW / 2 - flare, cx + tabW / 2 - tipIn.x, cx + tabW / 2,
        cx + tabW / 2 + tabOff(1.427, 1.511) + tabDelta(0.055, 0.037),
        cx + tabW / 2 - rootIn.x,
        cx + tabW / 2 - rootOut.x,
        cx + tabW / 2 + flare, cx + tabW / 2 + tabOff(3.102, 3.077) + tabDelta(-0.019, -0.013),
        cx + tabW / 2 + tabOff(7.037, 7.066) + tabDelta(-0.292, -0.199),
        cx + holeW / 2 - round.hole, cx + holeW / 2, cx + handleW / 2 - notch, cx + handleW / 2,
        cx + handleW / 2 + bulgeAtSpine, cx + handleW / 2 + handleR,
        baseRight - extInset, baseRight - hingeOff, baseRight - relief, baseRight,
        baseRight - extInset + 5, sheetW - bleedStepX, sheetW - bleedCornerX, baseRight + 5,
        baseRight + corner, baseRight + corner + 5, sheetW - rim, sheetW - rim + 0.658,
        sheetW, sheetW + 5,
    ];

    const slotCentre = lidCrease + D / 2 + hingeOff - spine / 2;
    // Level lines, likewise with bleed-only lines: bleed is 5 mm past
    // the cut at every size, and its rim diagonal keeps the cut
    // diagonal's slope (15 degrees).
    const ys = [0, 5, 49.75, 77, 80, 93, 99.093, 100, 101.23, 102, 104, 107, 111, 124, 127,
        154.25, 199.5, 200.5, 201.5, 203, 204.5, 208.702, 212.538, 401.962, 405.798, 410, 413, 415,
        507.5, 510.5, 512.5, 513.5, 720.5, 768.75, 774.75, 821.5, 822.5, 824.612, 825,
        825.536, 827.5, 844.368, 845.452, 847.5, 852.5];
    const yp = [
        -5,
        0,
        spineCentre - handleH / 2,
        spineCentre - holeH / 2 - round.hole,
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
        spineCentre + holeH / 2 + round.hole,
        spineCentre + handleH / 2,
        frontTop - 5,
        // Receiver slot is spine deep; the corner flap edge and its
        // fold sit hinge and hinge/2 below the front top.
        frontTop - spine,
        frontTop - hingeOff,
        frontTop - hingeOff / 2,
        frontTop,
        frontTop + rim * Math.tan(Math.PI / 12) - 3.836,
        frontTop + rim * Math.tan(Math.PI / 12),
        baseTop - rim * Math.tan(Math.PI / 12),
        baseTop - rim * Math.tan(Math.PI / 12) + 3.836,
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
        lidFrontTop - board.slit,
        lidFrontTop,
        lidFrontTop + rootIn.y,
        lidFrontTop + board.root,
        lidFrontTop + rootOut.y,
        lidFrontTop + 5,
        lidFrontTop + tipIn.y,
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
            p(130.5, 204.5), { x: cx - thumb, y: sheetH - frontTop },
            ...arc({ x: cx, y: sheetH - frontTop }, thumb, Math.PI, 0).slice(1, -1),
            { x: cx + thumb, y: sheetH - frontTop }, p(435.5, 204.5), p(435.5, 410), p(130.5, 410),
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
        // The strap's edges end at the bulge, which is lower than the hand hole on a narrow sheet.
        const atBulge = (v: ReferencePoint) => entity.layer === 'cuts' && (v.x === 203 || v.x === 363) && (v.y === 80 || v.y === 124);
        if (entity.type === 'LINE') return (entity.vertices ?? []).map((v) => atBulge(v)
            ? { x: mapPoint(v).x, y: sheetH - spineCentre - Math.sign(v.y - 102) * handleR } : mapPoint(v));
        if (entity.type === 'ARC' && entity.center && entity.radius !== undefined
            && entity.startAngle !== undefined && entity.endAngle !== undefined) {
            let sweep = entity.endAngle - entity.startAngle;
            while (sweep < 0) sweep += 2 * Math.PI;
            const { center, radius, startAngle } = entity;
            // Handle bulge (r22 in the reference) by size and caliper,
            // spine notch r2 is spine/2 and slot ends r3 are slot/2
            // (DXFs 2026-12-28); thumb notch r10 is fixed. Drawn round
            // about the mapped centre, as above.
            const r = radius === 22 ? handleR : radius === 2 ? spine / 2 : radius === 3 ? slotH / 2 : radius === 10 ? thumb : radius;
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
    const pathOf = (pts: Pt[]) => pts.map((v, i) => `${i ? 'L' : 'M'} ${v.x.toFixed(4)} ${v.y.toFixed(4)}`).join(' ');
    const path = (entity: ReferenceEntity) => pathOf(pointsFor(entity));
    const entities = reference.entities as unknown as ReferenceEntity[];
    // Two places of the 5 mm bleed change shape with the board, so they are worked out and not moved from the reference
    // (held to Pacdora's sheets of 2026-12-29 on N, F, E, B, BE and A flutes).
    const mirrored = (pts: Pt[]) => [pathOf(pts), pathOf(pts.map((q) => ({ x: sheetW - q.x, y: q.y })))];
    const level = (y: number) => sheetH - y;
    const isAt = (e: ReferenceEntity, y: number) => !!(e.vertices ?? e.controlPoints)?.some((v) => Math.abs(v.y - y) < 0.01);
    const edge = baseLeft - 5, notchY = backTop + 5 - 2 * hingeOff;
    // Back corner: the notch between the back wall and its corner flap, seen from 5 mm outside.
    const backCorner = hingeOff <= 3.5355 ? [{ x: edge, y: notchY }]
        : hingeOff <= 5 ? [{ x: edge, y: backTop - 2.071 }, { x: baseLeft + 2 * hingeOff - 12.071, y: notchY }]
        : [{ x: edge, y: backTop - 2.071 }, { x: baseLeft + hingeOff - 7.071, y: backTop - hingeOff }, { x: baseLeft - 2.071, y: notchY }];
    const backEdge = [{ x: edge, y: lidFrontTop + 5 }, ...backCorner, { x: baseLeft - corner - 5, y: notchY }];
    // Lock tab: its sides 5 mm out, each corner rounded 5 mm wider than the cut's, from the lid front's bleed line up.
    // A paper board's root is a plain corner and keeps the measured one.
    const tabEdge = (): Pt[] => {
        const shifted = (a: Pt, b: Pt) => {
            const n = Math.hypot(b.x - a.x, b.y - a.y), dx = (-5 * (b.y - a.y)) / n, dy = (5 * (b.x - a.x)) / n;
            return [{ x: a.x + dx, y: a.y + dy }, { x: b.x + dx, y: b.y + dy }] as const;
        };
        const meet = ([a, b]: readonly [Pt, Pt], [c, d]: readonly [Pt, Pt]): Pt => {
            const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
            const k = ((c.x - a.x) * vy - (c.y - a.y) * vx) / (ux * vy - uy * vx);
            return { x: a.x + k * ux, y: a.y + k * uy };
        };
        const curve = ([a, b]: [Pt, Pt], c: Pt) => Array.from({ length: 17 }, (_, i) => {
            const u = i / 16, v = 1 - u;
            return { x: v * v * a.x + 2 * v * u * c.x + u * u * b.x, y: v * v * a.y + 2 * v * u * c.y + u * u * b.y };
        });
        const root = shifted({ x: 0, y: 0 }, rootAt), side = shifted(rootAt, tipAt), top = shifted(tipAt, { x: tabW, y: tab });
        const low = meet(root, side), high = meet(side, top);
        const out = [root[0], ...curve(roundedCorner(root[0], low, high, 6), low), ...curve(roundedCorner(low, high, top[1], round.tip + 5), high)];
        const from = out.findIndex((q) => q.y > 5), a = out[from - 1], b = out[from], u = (5 - a.y) / (b.y - a.y);
        return [{ x: a.x + u * (b.x - a.x), y: 5 }, ...out.slice(from)].map((q) => ({ x: cx - tabW / 2 + q.x, y: lidFrontTop + q.y }));
    };
    const drawnTab = board.root > 1 ? [{ x: edge, y: lidFrontTop + 5 }, ...tabEdge(), { x: cx, y: sheetH + 5 }] : undefined;
    const measuredBleed = () => [
        ...entities.filter((e) => e.layer === 'bleeds' && !isAt(e, 512.5) && !(drawnTab && (isAt(e, 827.5) || isAt(e, 852.5)))).map(path),
        ...entities.filter((e) => e.layer === 'bleeds' && isAt(e, 512.5) && isAt(e, 415)).map(path),
        ...[backEdge, ...(drawnTab ? [drawnTab] : [])].flatMap((pts) => mirrored(pts.map((q) => ({ x: q.x, y: level(q.y) })))),
    ];
    // The measured 5 mm bleed is Pacdora's own simplified outline; any
    // other bleed width is the panel outline grown by that much.
    const bleedPath = bleed === 0 ? ''
        : bleed === 5 ? measuredBleed().join(' ')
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
