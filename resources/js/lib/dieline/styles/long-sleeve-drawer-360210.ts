import type { BoxParams, ChipboardPiece, DielineResult, DesignPartKey, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { bounds, pt, rect, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { boardStrip as tubeStrip, endBoard, longTubeFit, wrapSheet, type Kind } from './longTube';
import { clamp, dims } from './parts';
import { sheetGrid } from './sheetGrid';

/**
 * Pacdora 360210 "Long sleeve gift drawer box", rebuilt edge-for-edge from the
 * signed-in DXF download at 304 x 84 x 84 mm, rigid board t = 2 mm
 * (fixture: reference/long-sleeve-drawer-360210-304x84x84-t2-reference.dxf,
 * captured 2026-12-24). The DXF carries six sheets, in this order:
 *
 *   1. Drawer wrapping paper 420.7 x 360.8: four faces 304.6 long, bands
 *      84 / 84.6 / 84.6 / 84.6, 30 mm turn-in tabs behind a 2.5 mm gap strip
 *      on the open (left) end, 20 mm corner wings and an 83.6 x 83.6 end flap
 *      on the closed (right) end, 23 mm seam flap (10 degree taper) below
 *      the last band. Bleed 3 mm.
 *   2. Sleeve wrapping paper 396.7 x 384.8: the same construction mirrored,
 *      274.6 long, bands 90 / 90.6 / 90.6 / 90.6, end flap 89.6 x 89.6 on
 *      the left, turn-ins on the right. Bleed 3 mm.
 *   3. Drawer greyboard end piece 84 x 84: 80 x 80 core, 42 mm wide tabs
 *      standing 2 mm proud on every side.
 *   4. Drawer greyboard strip 304 x 336: four 84 mm faces, 2 mm teeth
 *      (61 mm pitch) on both long edges, 2 mm steps (42 mm pitch) on the
 *      closed-end edge.
 *   5. Sleeve greyboard end piece 90 x 90: 86 x 86 core, 45 mm tabs.
 *   6. Sleeve greyboard strip 274 x 360: four 90 mm faces, 55 mm tooth
 *      pitch, 45 mm step pitch on the closed-end edge.
 *
 * So the drawer is a long rigid tube (304 long, 84 x 84) closed at one end,
 * and the sleeve is a shorter, larger rigid tube (274 long, 90 x 90) closed
 * at the opposite end that slides over it, leaving 30 mm of drawer showing
 * to pull. Every length, tooth, flap and mitre follows the rules in
 * longTube.ts, shared with 36021001 and read from Pacdora's Manufacture knife
 * at 130 sizes and boards on 2026-12-30 (fixtures/dielines/knife-360210.json).
 * Pacdora's flap bounds and its greyed material list stay UNVERIFIED.
 */

const CW = Math.sign(signedArea(rect(0, 0, 1, 1)));
const wound = (poly: Pt[]) => (Math.sign(signedArea(poly)) === CW ? poly : [...poly].reverse());

export type LongSleeveDrawer360210Sizes = {
    L: number; W: number; D: number; t: number;
    /** Drawer greyboard length: the entered length at every board. */
    drawerLength: number;
    /** Sleeve greyboard length (L - 30 at defaults; flap `outerLength`). */
    sleeveLength: number;
    /** Sleeve greyboard cross-section (W/D + 2t + 2 at defaults). */
    sleeveW: number; sleeveD: number;
    /** Turn-in tab reach from its crease (flap `tab`). */
    turnIn: number;
    /** Corner wing depth at the closed end (flap `wing`). */
    wing: number;
    /** Seam flap depth below the last wrap band (flap `glue`). */
    seam: number;
    partGap: number;
    bleed: number;
};

export function longSleeveDrawer360210Sizes(params: BoxParams): LongSleeveDrawer360210Sizes {
    const { L, W, D } = dims(params);
    const t = params.rigid?.boardThickness !== undefined
        ? (params.unit === 'in' ? params.rigid.boardThickness * 25.4 : params.rigid.boardThickness)
        : dims(params).t;
    if (!(L > 0 && W > 0 && D > 0 && t > 0)) {
        throw new RangeError(`360210 needs positive length/width/depth/thickness, got ${L}x${W}x${D} t=${t}`);
    }
    const f = resolveFlaps(params);
    return {
        L, W, D, t,
        drawerLength: L,
        sleeveLength: clamp(f.outerLength, L * 0.4, Math.max(40, L)),
        sleeveW: W + longTubeFit(t),
        sleeveD: D + longTubeFit(t),
        turnIn: f.tab,
        wing: f.wing,
        seam: f.glue,
        partGap: f.partGap,
        bleed: f.bleed,
    };
}

type Piece = {
    key: 'drawer' | 'sleeve';
    /** Greyboard strip length and cross-section. */
    len: number; crossW: number; crossD: number;
    /** Closed end on the right of the sheet (drawer) or the left (sleeve). */
    closedRight: boolean;
};

const STAGE = {
    side: [0, 0.4] as [number, number],
    top: [0.35, 0.7] as [number, number],
    end: [0.55, 0.85] as [number, number],
    turnIn: [0.7, 1] as [number, number],
};

const tubeKind = (piece: Piece): Kind => (piece.key === 'drawer' ? 'drawer' : 'case');

/** One wrapping-paper sheet: the long-tube wrap with this box's panel names and fold tree. */
function wrapPanels(piece: Piece, s: LongSleeveDrawer360210Sizes): Panel[] {
    const { key } = piece;
    const name = key === 'drawer' ? 'Drawer' : 'Sleeve';
    const kind = tubeKind(piece);
    const cut = wrapSheet(kind, key as DesignPartKey, piece.len, [piece.crossD, piece.crossW, piece.crossD, piece.crossW], {
        board: s.t,
        // The case's flap starts on the crease, the drawer's half a millimetre past it.
        endFlap: piece.crossD - (key === 'drawer' ? 0.9 : 0.4),
        sideFlap: s.wing,
        glue: s.turnIn,
        turnIn: s.seam,
        bleed: s.bleed,
    }).panels;
    const from = (id: string) => cut.find((p) => p.id === `${kind}-${id}`)!;
    const own = (id: string, source: string, title: string, parentId: string, foldStage: [number, number], side: Panel['side']): Panel => ({
        ...from(source), id: `${key}-${id}`, name: `${name} ${title}`, parentId: `${key}-${parentId}`, foldAngle: 90, foldStage, side,
    });

    // Faces: band 3 is the floor (root), 2 and 4 the sides, 1 the top.
    const box = [1, 2, 3, 4].map((i) => bounds([from(`face-${i}`).polygon]));
    const crease = (y: number) => ({ a: pt(box[0].minX, y), b: pt(box[0].maxX, y) });
    const panels: Panel[] = [1, 2, 3, 4].map((i) => {
        const { parentId: _parent, hinge: _hinge, ...face } = from(`face-${i}`);
        return {
            ...face, id: `${key}-face-${i}`, name: `${name} Face ${i}`,
            ...(i === 3 ? {} : {
                parentId: `${key}-face-${i === 1 ? 2 : 3}`,
                hinge: crease(i === 4 ? box[3].minY : box[i - 1].maxY),
                foldAngle: 90,
                foldStage: i === 1 ? STAGE.top : STAGE.side,
            }),
        };
    });
    panels.push(own('seam', 'turnin', 'Seam Flap', 'face-4', STAGE.top, 'inside'));
    for (const i of [1, 2, 3, 4]) {
        panels.push(own(`gap-${i}`, `edge-${i}`, `Turn Edge ${i}`, `face-${i}`, STAGE.turnIn, 'outside'));
        panels.push(own(`turnin-${i}`, `glue-${i}`, `Turn-in ${i}`, `gap-${i}`, STAGE.turnIn, 'inside'));
    }
    panels.push(own('wing-1', 'side-flap-1', 'Corner Wing 1', 'face-1', STAGE.end, 'outside'));
    panels.push(own('end', 'end-flap', 'End Flap', 'face-2', STAGE.end, 'outside'));
    panels.push(own('wing-3', 'side-flap-3', 'Corner Wing 3', 'face-3', STAGE.end, 'outside'));
    panels.push(own('wing-4', 'side-flap-4', 'Corner Wing 4', 'face-4', STAGE.end, 'outside'));

    // Pacdora displays the wrapping sheets with the seam flap at the TOP
    // (its DXF is y-up: band 1 at low y, seam at high y). The editor is
    // y-down, so mirror the sheet vertically or the top/bottom flap shapes
    // (seam trapezoid, corner wings, end flap band) appear upside down
    // against Pacdora even though every entity matches the DXF.
    const totalH = box[3].maxY + s.seam;
    const flip = (q: Pt) => pt(q.x, totalH - q.y);
    return panels.map((p) => ({
        ...p,
        polygon: wound(p.polygon.map(flip)),
        ...(p.hinge ? { hinge: { a: flip(p.hinge.a), b: flip(p.hinge.b) } } : {}),
    }));
}

/** One greyboard strip: four face panels split at the fold lines. */
function boardStrip(piece: Piece, s: LongSleeveDrawer360210Sizes): Panel[] {
    const kind = tubeKind(piece);
    const name = piece.key === 'drawer' ? 'Drawer' : 'Sleeve';
    return tubeStrip(kind, `${piece.key}-board` as DesignPartKey, piece.len, [piece.crossD, piece.crossW, piece.crossD, piece.crossW], s.t, piece.closedRight ? 'right' : 'left')
        .map((p, i) => ({
            ...p,
            id: `${piece.key}-board-face-${i + 1}`,
            name: `${name} Board Face ${i + 1}`,
            polygon: wound(p.polygon),
            ...(i > 0 ? { parentId: `${piece.key}-board-face-${i}`, foldStage: STAGE.side } : {}),
        }));
}

/** Greyboard end piece: stepped rectangle, tabs one board proud. */
function boardEnd(piece: Piece, s: LongSleeveDrawer360210Sizes): Panel {
    const end = endBoard(`${piece.key}-board-end`, `${piece.key === 'drawer' ? 'Drawer' : 'Sleeve'} Board End Piece`,
        `${piece.key}-board` as DesignPartKey, piece.crossD, piece.crossW, s.t);
    return { ...end, polygon: wound(end.polygon) };
}

export function generateLongSleeveDrawer360210(params: BoxParams): DielineResult {
    const s = longSleeveDrawer360210Sizes(params);
    const drawer: Piece = { key: 'drawer', len: s.drawerLength, crossW: s.W, crossD: s.D, closedRight: true };
    const sleeve: Piece = { key: 'sleeve', len: s.sleeveLength, crossW: s.sleeveW, crossD: s.sleeveD, closedRight: false };

    // Six DXF sheets in Pacdora's grid (live screenshot 2026-12-27): the
    // interior (drawer) row over the exterior (sleeve) row, each row
    // back end board | hard board strip | wrapping paper, named as Pacdora
    // names them. Geometry is the DXF sheets unchanged, only placed.
    const { panels, labels: sheetLabels } = sheetGrid([
        [
            ['Back - Har...', [boardEnd(drawer, s)]],
            ['Hard board paper of interior box', boardStrip(drawer, s)],
            ['Wrapping paper of interior box', wrapPanels(drawer, s)],
        ],
        [
            ['Back - Har...', [boardEnd(sleeve, s)]],
            ['Hard board paper of exterior box', boardStrip(sleeve, s)],
            ['Wrapping paper of exterior box', wrapPanels(sleeve, s)],
        ],
    ], s.partGap);

    const chipboard: ChipboardPiece[] = [
        { part: 'drawer-board', name: 'Drawer board strip', width: round(s.drawerLength), height: round(2 * (s.W + s.D)), quantity: 1 },
        { part: 'drawer-board', name: 'Drawer board end piece', width: round(s.D), height: round(s.W), quantity: 1 },
        { part: 'sleeve-board', name: 'Sleeve board strip', width: round(s.sleeveLength), height: round(2 * (s.sleeveW + s.sleeveD)), quantity: 1 },
        { part: 'sleeve-board', name: 'Sleeve board end piece', width: round(s.sleeveD), height: round(s.sleeveW), quantity: 1 },
    ];

    const result = buildDielineResult(panels, {
        parts: ['drawer', 'sleeve', 'drawer-board', 'sleeve-board'],
        combinedSheet: true,
        sheetLabels,
        bleed: s.bleed,
        sizes: {
            inner: { length: round(s.L - 2 * s.t), width: round(s.W - 2 * s.t), depth: round(s.D - 2 * s.t) },
            knife: { length: round(s.L), width: round(s.W), depth: round(s.D) },
            // Pacdora outside: 305.8x87.3x87.3 at t=0.5, 307.3x90.3x90.3 at
            // t=2, 309.3x94.3x94.3 at t=4 (Manufacture readings 2026-12-30).
            outer: {
                length: Math.round((s.L + 1.3 + s.t) * 100) / 100,
                width: Math.round((s.W + 2.3 + 2 * s.t) * 100) / 100,
                depth: Math.round((s.D + 2.3 + 2 * s.t) * 100) / 100,
            },
            foldOffset: round(s.t + 0.5),
        },
    });
    return { ...result, chipboard, dxfBleed: true };
}
