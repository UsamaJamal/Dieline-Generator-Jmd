import { squareLidTop } from '../boardRange';
import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { tuckStep } from '../pacdoraSteps';
import { arcPoints, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * Square box with lid (Pacdora 188260, 120 x 120 x 161 mm).
 *
 * Built from the Pacdora DXF exports (fixtures/dielines/square-lid-188260-*):
 * white-350g t=0.5 cut bounds 374.5 x 635.75, bleed 3 mm; corrugated
 * (N-flute t=1 and F-flute t=1.2, downloads -43/-46 identical and -48) cut
 * bounds 373 x 635, bleed 5 mm. The main board allowance is capped at 1 mm:
 * N and F share the 373 x 635 sheet, and only the divider/lining/gusset
 * relief detail moves between t=1 and t=1.2. Custom art t=0.2/0.3 DXFs (2026-12-26, sess-2573724784) cut 375.1 x 636.7 /
 * 374.9 x 636.55; live overall width is 375.5 - 2t at every paper grade.
 * One sheet: a hinged lid with a tuck flap over the back wall, the square base, the
 * front wall a board shorter than the back, half side walls from front and back
 * meeting mid-side, shaped dust flaps on the half sides, a double divider panel
 * hinged on each left half side with a glue flap to the right half side, the floor
 * lining between the dividers (V notch and diamond cut, centre crease), and
 * diagonal bottom gussets beside the base. Crease-to-crease sizes: the left half
 * sides are W/2 - a wide (a = min(t, 1)), the right squareLidRightDed less than half.
 *
 * 2026-12-30: every size and board detail re-read from Pacdora's own drawings
 * (die-line/knife, t 0.2-1, 20 to 360 mm, each direction alone and random sizes):
 * fixture knife-188260.json. The tuck and dust flaps follow the rules of 10001001
 * (see solveTuckAndDust in flapSpecs). Boards over 1 mm only change the reliefs.
 */
export const SQUARE_LID_188260 = {
    id: 188260,
    size: [120, 120, 161] as const,
    material: 'white-350g',
    thickness: 0.5,
    overall: [374.5, 635.75] as const,
};

const STAGES = {
    wall: [0.05, 0.3] as [number, number],
    side: [0.25, 0.45] as [number, number],
    divider: [0.4, 0.6] as [number, number],
    glue: [0.55, 0.7] as [number, number],
    gusset: [0.45, 0.65] as [number, number],
    gussetFold: [0.6, 0.8] as [number, number],
    lining: [0.55, 0.75] as [number, number],
    liningFold: [0.7, 0.85] as [number, number],
    dust: [0.5, 0.68] as [number, number],
    lid: [0.8, 0.95] as [number, number],
    tuck: [0.88, 1] as [number, number],
};

/** How much less than half the width the right half sides are. The step between 0.55 and 0.6 mm is Pacdora's. */
export const squareLidRightDed = (t: number) => (t < 0.575 ? 0.5 + t : 1 + t);

/** Pacdora's own sizes of the tuck tip, the dust flaps and their corner, in mm. */
export function squareLidFlaps(L: number, W: number, D: number) {
    const down = (v: number) => Math.floor(v + 1e-6);
    const small = W <= 30; // shoulders a millimetre smaller and the corner nearly sharp
    const tip = L < 40 ? Math.min(10, down(D / 4)) : Math.min(Math.round(D / 2 + 1e-6), L < 60 ? 11 : L < 100 ? 13 : tuckStep(L));
    const radius = small ? 2 : down((W + tip) / 8);
    const foot = L < 30 ? Math.round(L / 10) : L < 65 ? 4 : L < 150 ? 6 : 9;
    const high = small ? 2 : 3;
    const dust = Math.min(Math.ceil((W + tip) / 2 - 1e-6), Math.max(foot + high + radius, down(L / 2)));
    return { small, tip, radius, foot, high, dust };
}

/** Pacdora's steps in the board. */
export function squareLidBoard(a: number) {
    const at05 = (v: number) => Math.round(v * 20 + 1e-9) / 20;
    const offset = a < 1 / 3 ? 0 : a;
    return {
        a, offset,
        slit: at05(a),
        /** From the lid's shoulders to the tuck crease. */
        drop: a <= 0.5 ? Math.round(1.5 * a * 20) / 20 : at05(a),
        /** The front dust flaps' gap beside the wall. */
        gap: a <= 0.5 ? at05((offset ? 0.6 : 0.5) * a) : a,
        /** The small arc in the corner of the lid's crease; 1 was read at 0.9 mm, 1.2 at 1 mm. */
        relief: !offset ? 0 : a <= 0.5 ? at05(1.3 * a) : a > 0.85 && a < 0.95 ? 1 : at05(1.2 * a),
    };
}

export function squareLidBasePanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const top = squareLidTop(L, W, D), { a, offset: frontDed, slit, drop: step, gap, relief: hingeR } = squareLidBoard(Math.min(t, top));
    // Asked for a flute on a box too short for one, Pacdora leaves the whole 0.5 mm board beside the dust flap.
    const notch = top < 1 && t > top + 0.01 ? a : gap;
    const rightDed = squareLidRightDed(a);
    const f = resolveFlaps(params);
    const G = f.glue;
    const T = f.tuck;
    const F = f.dust;

    // Columns: glue | divider (L) | left half side (W/2 - a) | wall (L) | right half side (W/2 - 2a).
    const x1 = G;
    const x2 = x1 + L;
    const x3 = x2 + W / 2 - a;
    const x4 = x3 + L;
    const x5 = x4 + W / 2 - rightDed;
    // Rows: tuck | lid (W) | back (D) | base (W) | front (D - a) | dust (F).
    const yLidTop = T;
    const yLidBot = yLidTop + W;
    const ySideTop = yLidBot + frontDed; // a board lower than the lid's crease from 0.35 mm up
    const yBaseTop = yLidBot + D;
    const yBaseBot = yBaseTop + W;
    const yFrontBot = yBaseBot + D - frontDed;
    const yMid = (yBaseTop + yBaseBot) / 2;

    const panels: Panel[] = [];
    const add = (p: Panel) => panels.push(p);

    // Base (root), back and front walls.
    add({ id: 'base', name: 'Base', polygon: rect(x3, yBaseTop, L, W), foldAngle: 0, side: 'outside' });
    add({
        id: 'back', name: 'Back Wall', polygon: rect(x3, yLidBot, L, D),
        hinge: hinge(pt(x3, yBaseTop), pt(x4, yBaseTop)), parentId: 'base',
        foldAngle: 90, foldStage: STAGES.wall, side: 'outside',
    });
    add({
        id: 'front', name: 'Front Wall', polygon: rect(x3, yBaseBot, L, D - frontDed),
        hinge: hinge(pt(x3, yBaseBot), pt(x4, yBaseBot)), parentId: 'base',
        foldAngle: 90, foldStage: STAGES.wall, side: 'outside',
    });

    // Lid hinged on the back wall; its top edge steps down to the tuck crease
    // (`step` below the lid edge, inset by the lid's length) with the lock slits
    // running a board past the crease into the lid.
    const tuckTip = T + step;
    const tuckR = Math.min(T, Math.max(1, Math.floor(tuckTip / 2 + 0.5 + 1e-6)));
    const lock = L < 65 ? 6 : L < 150 ? 8 : 11;
    const creaseInset = L < 30 || W <= 30 ? Math.min(lock, Math.max(3, Math.floor(L / 7))) : lock;
    const tuckCentre = tuckR + a;
    add({
        id: 'lid', name: 'Lid', parentId: 'back',
        polygon: [
            pt(x3, yLidTop), pt(x3 + creaseInset, yLidTop), pt(x3 + creaseInset, yLidTop + step),
            pt(x4 - creaseInset, yLidTop + step), pt(x4 - creaseInset, yLidTop), pt(x4, yLidTop),
            pt(x4, yLidBot), pt(x3, yLidBot),
        ],
        hinge: hinge(pt(x3, yLidBot), pt(x4, yLidBot)),
        slits: [
            { a: pt(x3 + creaseInset, yLidTop + step), b: pt(x3 + creaseInset, yLidTop + step + slit) },
            { a: pt(x4 - creaseInset, yLidTop + step), b: pt(x4 - creaseInset, yLidTop + step + slit) },
        ],
        foldAngle: 90, foldStage: STAGES.lid, side: 'outside',
    });
    add({
        id: 'tuck', name: 'Tuck Flap', parentId: 'lid',
        polygon: [
            pt(x3 + creaseInset, yLidTop + step), pt(x4 - creaseInset, yLidTop + step),
            pt(x4 - creaseInset, yLidTop), pt(x4 - a, yLidTop), pt(x4 - a, tuckR),
            ...arcPoints(pt(x4 - tuckCentre, tuckR), tuckR, 0, -Math.PI / 2, 12).slice(1),
            pt(x3 + tuckCentre, 0),
            ...arcPoints(pt(x3 + tuckCentre, tuckR), tuckR, -Math.PI / 2, -Math.PI, 12).slice(1),
            pt(x3 + a, yLidTop), pt(x3 + creaseInset, yLidTop),
        ],
        hinge: hinge(pt(x3 + creaseInset, yLidTop + step), pt(x4 - creaseInset, yLidTop + step)),
        foldAngle: 90, foldStage: STAGES.tuck, foldFollow: 'tuck', side: 'inside',
    });

    // Half side walls. The back pair carries the small relief arc where the lid
    // hinge corner meets the dust flap (r 0.65 paper / 1.2 corrugated); the left
    // pair the corner relief arcs where divider, lining and gusset meet
    // (r 0.5, centre 0.3 past the base edge; r 1, centre 0.7, over 1.1 mm).
    const hingeEnd = hingeR > 0 ? hingeR + Math.sqrt(Math.max(0, hingeR * hingeR - frontDed * frontDed)) : 0;
    // Read at 0.2-0.8 and 1-1.1 (0.5), at 0.9 (0.55) and at 1.2, 1.5 and 3 mm (1): Pacdora goes by the board asked
    // for here, though it draws the rest of the sheet at 1 mm at most. F flute is asked at 1.2 and held at 1 in our
    // editor: it keeps the reliefs of its own export (square-lid-188260-...-corrugated-f-1.2mm-reference.dxf).
    const asked = params.measuredEditorStock === 'corrugated-f' ? Math.max(t, 1.2) : t;
    const [reliefR, reliefC] = asked > (squareLidTop(L, W, D) > 1 ? 1.45 : 1.15) ? [1, 0.7] : t > 0.85 && t < 0.95 ? [0.55, 0.4] : [0.5, 0.3];
    const reliefDx = Math.sqrt(reliefR * reliefR - reliefC * reliefC); // 0.4 / 0.714
    const reliefEnd = reliefR - reliefC; // fold stops 0.2 / 0.3 short of the base edge
    const relief = (cx: number, cy: number, a0: number, a1: number) =>
        arcPoints(pt(cx, cy), reliefR, a0, a1, 8).slice(1, -1);
    add({
        id: 'side-back-left', name: 'Left Side Wall (back half)', parentId: 'back',
        polygon: [
            pt(x2, ySideTop), pt(x3 - hingeEnd, ySideTop),
            ...(hingeR > 0 ? arcPoints(pt(x3 - hingeR, yLidBot), hingeR, Math.atan2(frontDed, -(hingeEnd - hingeR)), 0, 8).slice(1) : []),
            pt(x3, yBaseTop), pt(x2 + reliefDx, yBaseTop),
            ...relief(x2, yBaseTop + reliefC, Math.atan2(-reliefC, reliefDx), -Math.PI / 2),
            pt(x2, yBaseTop - reliefEnd),
        ],
        hinge: hinge(pt(x3, yLidBot), pt(x3, yBaseTop)),
        foldAngle: 90, foldStage: STAGES.side, side: 'outside',
    });
    add({
        id: 'side-front-left', name: 'Left Side Wall (front half)', parentId: 'front',
        polygon: [
            pt(x2, yBaseBot + reliefEnd),
            ...relief(x2, yBaseBot - reliefC, Math.PI / 2, Math.atan2(reliefC, reliefDx)),
            pt(x2 + reliefDx, yBaseBot), pt(x3, yBaseBot), pt(x3, yFrontBot), pt(x2, yFrontBot),
        ],
        hinge: hinge(pt(x3, yBaseBot), pt(x3, yFrontBot)),
        foldAngle: 90, foldStage: STAGES.side, side: 'outside',
    });
    add({
        id: 'side-back-right', name: 'Right Side Wall (back half)', parentId: 'back',
        polygon: [
            pt(x4, yLidBot),
            ...(hingeR > 0 ? arcPoints(pt(x4 + hingeR, yLidBot), hingeR, Math.PI, Math.atan2(frontDed, hingeEnd - hingeR), 8).slice(1) : []),
            pt(x5, ySideTop), pt(x5, yBaseTop), pt(x4, yBaseTop),
        ],
        hinge: hinge(pt(x4, yLidBot), pt(x4, yBaseTop)),
        foldAngle: 90, foldStage: STAGES.side, side: 'outside',
    });
    add({
        id: 'side-front-right', name: 'Right Side Wall (front half)', parentId: 'front',
        polygon: rect(x4, yBaseBot, x5 - x4, D - frontDed),
        hinge: hinge(pt(x4, yBaseBot), pt(x4, yFrontBot)),
        foldAngle: 90, foldStage: STAGES.side, side: 'outside',
    });

    // Shaped dust flaps on the half sides. Each has a side leaning 1 mm over its whole height and one straight or
    // leaning 13 degrees, a round corner at both, and stands a shoulder in from the crease ends.
    const own = squareLidFlaps(L, W, D);
    const high = own.high, shoulder = high + slit;
    const half = Math.min(x3 - x2, x5 - x4);
    // Under about 40 mm wide the two corners pass each other a little, as Pacdora draws them.
    const R = Math.max(0.1, Math.min(own.radius, half / 2, F - shoulder - 0.5, F - own.foot - high));
    const lean = Math.atan(1 / Math.max(1, F - shoulder)), wide = W < 21 ? 0 : (13 * Math.PI) / 180;
    /** Along the round corner that ends a side leaning `angle`: how far across it goes and how far up. */
    const bend = (angle: number) => ({ across: R * Math.cos(angle), up: R * (1 - Math.sin(angle)) });
    const steep = bend(lean), slack = bend(wide);
    const sideUp = F - steep.up; // where the nearly upright side meets its corner
    const inBy = shoulder + (sideUp - shoulder) * Math.tan(lean);
    /** From the side to the flat top: `x` is the side's upper end, `y` its height, `dir` which way the flap lies, `s` up or down. */
    const corner = (x: number, y0: number, up: number, b: { across: number; up: number }, angle: number, dir: 1 | -1, s: 1 | -1) => {
        const cx = x + dir * b.across, h = up + b.up;
        return Array.from({ length: 17 }, (_, i) => {
            const at = angle + ((Math.PI / 2 - angle) * i) / 16;
            return pt(cx - dir * R * Math.cos(at), y0 + s * (h - R + R * Math.sin(at)));
        });
    };
    const backFlap = (from: number, to: number, foot: number) => [
        pt(from + foot, ySideTop - shoulder),
        ...corner(from + foot - shoulder + inBy, ySideTop, sideUp, slack, wide, 1, -1),
        ...corner(to - shoulder, ySideTop, sideUp + slack.up - steep.up, steep, lean, -1, -1).reverse(),
        pt(to - shoulder, ySideTop - shoulder),
    ];
    add({
        id: 'dust-back-left', name: 'Dust Flap (back left)', parentId: 'side-back-left',
        polygon: [pt(x2, ySideTop), ...backFlap(x2, x3, shoulder), pt(x3 - hingeEnd, ySideTop)],
        hinge: hinge(pt(x2, ySideTop), pt(x3 - hingeEnd, ySideTop)),
        foldAngle: 90, foldStage: STAGES.dust, side: 'inside',
    });
    add({
        id: 'dust-back-right', name: 'Dust Flap (back right)', parentId: 'side-back-right',
        polygon: [pt(x4 + hingeEnd, ySideTop), ...backFlap(x4 + hingeR, x5, shoulder), pt(x5, ySideTop)],
        hinge: hinge(pt(x4 + hingeEnd, ySideTop), pt(x5, ySideTop)),
        foldAngle: 90, foldStage: STAGES.dust, side: 'inside',
    });
    /** From the outer edge to the wall: `dir` points at the wall, `lead` is how far the shoulder stands in. */
    const frontFlap = (outer: number, wall: number, dir: 1 | -1, lead: number) => [
        pt(outer, yFrontBot), pt(outer + dir * lead, yFrontBot + shoulder),
        ...corner(outer + dir * (lead - shoulder + inBy), yFrontBot, sideUp, steep, lean, dir, 1),
        ...corner(wall - dir * (notch + high + (F - slack.up - own.foot - high) * Math.tan(wide)), yFrontBot, F - slack.up, slack, wide, dir === 1 ? -1 : 1, 1).reverse(),
        pt(wall - dir * (notch + high), yFrontBot + own.foot + high), pt(wall - dir * notch, yFrontBot + own.foot), pt(wall - dir * notch, yFrontBot),
    ];
    // The creases run on to the wall, over the cut end of the gap (Pacdora's QL_QLB and QR_QRB).
    add({
        id: 'dust-front-left', name: 'Dust Flap (front left)', parentId: 'side-front-left',
        polygon: [...frontFlap(x2, x3, 1, shoulder), pt(x3, yFrontBot)],
        hinge: hinge(pt(x2, yFrontBot), pt(x3, yFrontBot)),
        foldAngle: 90, foldStage: STAGES.dust, side: 'inside',
    });
    add({
        id: 'dust-front-right', name: 'Dust Flap (front right)', parentId: 'side-front-right',
        polygon: [pt(x4, yFrontBot), ...frontFlap(x5, x4, -1, shoulder - (rightDed - a)).reverse()],
        hinge: hinge(pt(x4, yFrontBot), pt(x5, yFrontBot)),
        foldAngle: 90, foldStage: STAGES.dust, side: 'inside',
    });

    // Double divider hinged on the left half sides, glue flap to the right side.
    // Chamfered glue ends drop G * tan(15 deg).
    const chamfer = G * Math.tan(Math.PI / 12);
    const divider = (id: string, name: string, parentId: string, y0: number, y1: number, backHalf: boolean): Panel => ({
        id, name, parentId,
        polygon: backHalf ? [
            pt(x1, y0), pt(x2, y0), pt(x2, y1 - reliefEnd),
            ...arcPoints(pt(x2, y1 + reliefC), reliefR, -Math.PI / 2, Math.atan2(-reliefC, -reliefDx), 8).slice(1),
            pt(x1, y1),
        ] : [
            pt(x1, y1), pt(x2, y1), pt(x2, y0 + reliefEnd),
            ...arcPoints(pt(x2, y0 - reliefC), reliefR, Math.PI / 2, Math.atan2(reliefC, -reliefDx), 8).slice(1),
            pt(x1, y0),
        ],
        hinge: backHalf ? hinge(pt(x2, y0), pt(x2, y1 - reliefEnd)) : hinge(pt(x2, y0 + reliefEnd), pt(x2, y1)),
        ...(backHalf ? {} : { creases: [{ a: pt(x1, y0), b: pt(x2 - reliefDx, y0) }] }),
        foldAngle: 90, foldStage: STAGES.divider, side: 'inside', stackLayer: backHalf ? 1 : 2,
    });
    add(divider('divider-back', 'Divider (back)', 'side-back-left', ySideTop, yBaseTop, true));
    add(divider('divider-front', 'Divider (front)', 'side-front-left', yBaseBot, yFrontBot, false));
    const glue = (id: string, parentId: string, y0: number, y1: number): Panel => ({
        id, name: 'Glue Flap', parentId,
        polygon: [pt(x1, y0), pt(0, y0 + chamfer), pt(0, y1 - chamfer), pt(x1, y1)],
        hinge: hinge(pt(x1, y0), pt(x1, y1)),
        foldAngle: 90, foldStage: STAGES.glue, side: 'inside',
    });
    add(glue('divider-back-glue', 'divider-back', ySideTop, yBaseTop));
    add(glue('divider-front-glue', 'divider-front', yBaseBot, yFrontBot));

    // Floor lining between the dividers: V notch on the glue side, diamond cut on
    // the gusset side, centre crease. It folds down onto the base floor. The
    // notch depth and diamond half-width are L/10, not the default's fixed
    // 12: DXF probes sess-713782424 give 18 at L 180, 24 at L 240, 12 at
    // L 120 (120x240) and 35 at L 350, on both the notch apex (x1 + L/10)
    // and the diamond tip (x2 - L/10). Fixed 12 left the lining cut visibly
    // shallow at L 300 (user screenshot 2026-12-29, 300x120x242).
    const notchDepth = Math.max(5, L / 10);
    add({
        id: 'lining-back', name: 'Floor Lining (back)', parentId: 'divider-back',
        polygon: [pt(x1, yBaseTop), pt(x2 - reliefDx, yBaseTop), pt(x2 - notchDepth, yMid), pt(x1 + notchDepth, yMid)],
        hinge: hinge(pt(x1, yBaseTop), pt(x2 - reliefDx, yBaseTop)),
        foldAngle: 90, foldStage: STAGES.lining, side: 'inside', stackLayer: 1,
    });
    add({
        id: 'lining-front', name: 'Floor Lining (front)', parentId: 'lining-back',
        polygon: [pt(x1 + notchDepth, yMid), pt(x2 - notchDepth, yMid), pt(x2 - reliefDx, yBaseBot), pt(x1, yBaseBot)],
        hinge: hinge(pt(x1 + notchDepth, yMid), pt(x2 - notchDepth, yMid)),
        foldAngle: 180, foldStage: STAGES.liningFold, side: 'inside', stackLayer: 2,
    });

    // Diagonal bottom gussets beside the base: a middle panel hinged to the base
    // side, with a triangle above and below folding on the 45 deg creases. The
    // outer edge is the diamond cut (left, against the lining) / V cut (right).
    // Its outer cut runs from the relief beside the lining to the point, a third of
    // the half side in from the edge, and bends in to that point at the 45 deg crease.
    const pointIn = Math.round(((W / 2 - a) / 3) * 10 + 1e-6) / 10;
    const diag = (W / 2 - a - reliefDx) / (1 + pointIn / (W / 2));
    const gusset = (sideName: 'left' | 'right') => {
        const left = sideName === 'left';
        const innerX = left ? x3 : x4;
        const diagX = innerX + (left ? -diag : diag);
        const tipX = left ? x2 + pointIn : x4 + (W / 2 - a) - pointIn;
        const cutTopX = left ? x2 + reliefDx : x5;
        const mid: Panel = {
            id: `gusset-${sideName}`, name: `Bottom Gusset (${sideName})`, parentId: 'base',
            polygon: [
                pt(innerX, yBaseTop), pt(innerX, yBaseBot),
                pt(diagX, yBaseBot - diag), pt(tipX, yMid), pt(diagX, yBaseTop + diag),
            ],
            hinge: hinge(pt(innerX, yBaseTop), pt(innerX, yBaseBot)),
            foldAngle: 180, foldStage: STAGES.gusset, side: 'inside', stackLayer: 0,
        };
        const tri = (half: 'back' | 'front'): Panel => {
            const backHalf = half === 'back';
            const yEdge = backHalf ? yBaseTop : yBaseBot;
            const diagPt = pt(diagX, backHalf ? yBaseTop + diag : yBaseBot - diag);
            return {
                id: `gusset-${sideName}-${half}`, name: `Bottom Gusset (${sideName} ${half})`, parentId: mid.id,
                polygon: [pt(cutTopX, yEdge), pt(innerX, yEdge), diagPt],
                hinge: hinge(pt(innerX, yEdge), diagPt),
                creases: [{ a: pt(cutTopX, yEdge), b: pt(innerX, yEdge) }],
                foldAngle: 180, foldStage: STAGES.gussetFold, side: 'inside', stackLayer: 1,
            };
        };
        add(mid);
        add(tri('back'));
        add(tri('front'));
    };
    gusset('left');
    gusset('right');

    return panels;
}

export function generateSquareLidBase(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const size = (length: number, width: number, depth: number) =>
        ({ length: round(length), width: round(width), depth: round(depth) });
    const panels = squareLidBasePanels(params);
    // The front dust flaps' creases run on to the wall; the open end of the gap beside it is cut all the same.
    const wall = panels.find((p) => p.id === 'front')!.polygon, gap = squareLidBoard(Math.min(t, squareLidTop(L, W, D))).gap;
    const [left, right, foot] = [Math.min(...wall.map((q) => q.x)), Math.max(...wall.map((q) => q.x)), Math.max(...wall.map((q) => q.y))];
    const result = buildDielineResult(panels, {
        cutAlongHinges: [{ a: pt(left - gap, foot), b: pt(left, foot) }, { a: pt(right, foot), b: pt(right + gap, foot) }],
        bleed: f.bleed,
        bleedIncludesGlue: true, // Pacdora DXF bleed wraps the divider glue flaps too
        sizes: {
            inner: size(L - 2 * t, W - 2 * t, D - t),
            knife: size(L, W, D),
            outer: size(L + 2 * t, W + 2 * t, D + t),
            foldOffset: round(t),
        },
    });
    result.dxfBleed = f.bleed > 0;
    return result;
}
