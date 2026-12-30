import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';
import { SHOULDER_PARTS, shoulderNeckBoard, shoulderNeckWrap, shoulderTrayBoard } from './rigid-shoulder';
import { sheetGrid } from './sheetGrid';

/**
 * Pacdora 36018006 "Square jewelry box", rebuilt edge-for-edge from the
 * signed-in DXF download at 55 x 55 x 27 mm Manufacture, rigid board
 * t = 1 mm (fixture: reference/square-jewelry-36018006-55x55x27-t1-reference.dxf,
 * captured 2026-12-28). The DXF carries eight sheets; in file order two
 * identical tray wraps, the two interior-frame wraps, two identical tray
 * boards and the two interior-frame boards. The editor grid shows them as
 * the shoulder family does (bottom / top / left frame / right frame rows,
 * board then wrap), with Pacdora's sheet names in full.
 *
 * Construction (all mm at the default, t = board):
 * - Bottom and top are identical V-grooved tray boards: 55 x 55 face, 27
 *   walls (the entered depth is each half's wall), corner chamfer 13.5
 *   (half the wall), waste nicks bridged 3..6 from each edge.
 * - Each tray wrap: face 55.7 x 55.7 (footprint + 0.7), walls 27.3
 *   (depth + 0.3), rim strip t + 1 = 2 over the board edge, turn-in 15.
 *   The front/back walls carry 20 mm corner ears whose top edge stops
 *   2.5 short of the face with a 45 degree diagonal to a point 0.15 inside
 *   the wall edge; a thin tail below the ear's rim fold (0.5 deep at the
 *   wall, 1.5 at 1.5 in, long diagonal back to the ear tip) folds over the
 *   rim. The side walls stop 0.5 short of the front/back walls with a
 *   0.5 x 0.5 chamfer offset 0.15 from the face corner. Front/back
 *   turn-ins are relieved at the corners by an r = t arc into the rim
 *   strip and a diagonal to a point rim + t past the rim fold; side
 *   turn-ins round the rim corner with the same r = t arc. Bleed 3.
 * - The interior frame stands on the bottom floor and bridges the two
 *   halves: two L boards (left notched over the middle half of each end,
 *   right carrying the matching tabs, key depth t + 0.5 = 1.5 — the
 *   V-slot joint), panels 50.9 (footprint - 2t - 2.1), height 51.3
 *   (2 x depth - t - 1.7, so 24.3 shows above the bottom rim and the top
 *   half, 27 deep, closes over it rim to rim). The V-groove stops 6 short
 *   of each edge with a 3 mm cut tick and a 3 mm uncut bridge.
 * - Frame wraps: left long wall board + 0.3, both short walls board - 0.5,
 *   right long wall the board's; rim strip t + 1, turn-in 20 inset 0.75
 *   with r0.75 relief arcs; the left wrap carries 20 mm end flaps tapered
 *   10 degrees. Bleed 3. Boards have no bleed.
 *
 * Only the default DXF was measured: how the allowances above move with
 * board thickness (Pacdora range seen live 0.5-1 mm, custom default 1)
 * and with L/W/D away from 55 x 55 x 27 is the parametric reading of the
 * formulas, not a Pacdora measurement. See
 * docs/pacdora-reverse-engineering/square-jewelry-36018006.md.
 */

/** Wrap paper allowance on the tray face, both sides together (mm). */
const WRAP_FACE = 0.7;
/** Wrap paper allowance on the tray wall height (mm). */
const WRAP_WALL = 0.3;
/** Side walls' wrap stops this short of the front/back walls (mm). */
const SIDE_INSET = 0.5;
/** Ear top edge stops this short of the tray face (mm); its diagonal runs at 45 degrees. */
const EAR_TOP_INSET = 2.5;
/** The ear diagonal and side-wall chamfer meet this far inside the wall edge (mm). */
const CORNER_OFFSET = 0.15;
/** Frame panel inset from the footprint beyond the two board walls (mm). */
const FRAME_CLEARANCE = 2.1;
/** Frame top clearance inside the closed top half beyond its board (mm). */
const FRAME_TOP_CLEARANCE = 1.7;
/** Frame wrap turn-in inset and relief radius (mm). */
const FRAME_RELIEF = 0.75;

export type VslotFrame36018006Sizes = {
    L: number; W: number; D: number; t: number;
    /** Rim strip over the board edge, tray and frame wraps (t + 1). */
    rim: number;
    /** Tray wrap turn-in (flap `vslotTurnIn`). */
    turnIn: number;
    /** Corner ear width on the front/back tray walls (flap `vslotEar`). */
    ear: number;
    /** Frame wrap turn-in (flap `vslotFrameTurnIn`). */
    frameTurnIn: number;
    /** Frame wrap end flap width (flap `vslotEndFlap`). */
    endFlap: number;
    /** Interior frame board panels and height. */
    frame: { long: number; short: number; height: number };
    /** Side walls' wrap inset where a template's DXF differs from 36018006's 0.5. */
    sideInset?: number;
    /** Corner ear rim tail depth (36018003: the board thickness; 36018006 keeps 1.5). */
    earTailDepth?: number;
    bleed: number;
};

export function vslotFrame36018006Sizes(params: BoxParams): VslotFrame36018006Sizes {
    const { L, W, D } = dims(params);
    const t = params.rigid?.boardThickness !== undefined
        ? (params.unit === 'in' ? params.rigid.boardThickness * 25.4 : params.rigid.boardThickness)
        : dims(params).t;
    if (!(L > 0 && W > 0 && D > 0 && t > 0)) {
        throw new RangeError(`36018006 needs positive length/width/depth/thickness, got ${L}x${W}x${D} t=${t}`);
    }
    const f = resolveFlaps(params);
    if (params.rigidCoreProfile === 36018003) {
        // Jewelry luxury gift box (Pacdora 36018003), 100 x 100 x 30 mm
        // Manufacture, board 2 mm, eight sheets in its DXFs (default/min
        // 0.5/max 3, captured 2026-12-28): bottom board 160x160 (walls
        // 30), top board 190x190 (walls 45), top wrap 226.3/223.3/228.3
        // square, frame boards 189.8x38 / 195.8x39.5 / 185.8x37, frame
        // wraps 219.6x59.5 and 189.3x59.5 at the default, bottom wrap
        // 196.3 square at the default (193.3 at board 0.5, 198.3 at 3).
        // Rim strip t + 0.5, tray turn-in 15,
        // frame panels L - 1.1 - 2t and height D + 10 - t. Boards
        // between the measured points are interpolation.
        return {
            L, W, D, t,
            rim: t + 0.5,
            turnIn: f.vslotTurnIn,
            ear: f.vslotEar,
            frameTurnIn: f.vslotFrameTurnIn,
            endFlap: f.vslotEndFlap,
            frame: {
                long: Math.max(5, L - 1.1 - 2 * t),
                short: Math.max(5, W - 1.1 - 2 * t),
                height: Math.max(5, D + 10 - t),
            },
            // Side turn-in hinge spans the face less twice this: the full
            // 100.7 at board 0.5, 99.7 at 2, 98.7 at 3 in the DXFs.
            sideInset: Math.max(0, (t - 1) / 2),
            earTailDepth: t,
            bleed: f.bleed,
        };
    }
    return {
        L, W, D, t,
        rim: t + 1,
        turnIn: f.vslotTurnIn,
        ear: f.vslotEar,
        frameTurnIn: f.vslotFrameTurnIn,
        endFlap: f.vslotEndFlap,
        frame: {
            long: Math.max(5, L - 2 * t - FRAME_CLEARANCE),
            short: Math.max(5, W - 2 * t - FRAME_CLEARANCE),
            height: Math.max(5, 2 * D - t - FRAME_TOP_CLEARANCE),
        },
        bleed: f.bleed,
    };
}

const mirrorX = (poly: Pt[], x: number): Pt[] => poly.map((q) => pt(2 * x - q.x, q.y)).reverse();
const mirrorY = (poly: Pt[], y: number): Pt[] => poly.map((q) => pt(q.x, 2 * y - q.y)).reverse();
const seg = (a: Pt, b: Pt) => ({ a, b });

/**
 * Wrap for one tray half (bottom or top; the DXF sheets are identical):
 * face in the middle, front/back walls with corner ears and rim tails,
 * side walls inset 0.5, every wall with its rim strip and turn-in.
 * Local origin at the face's top-left corner, editor y down.
 */
function trayWrap(part: 'base' | 'lid', s: VslotFrame36018006Sizes, wallHeight: number = s.D): Panel[] {
    const A = s.L + WRAP_FACE;
    const B = s.W + WRAP_FACE;
    const h = wallHeight + WRAP_WALL;
    const rim = s.rim;
    const T = s.turnIn;
    const R = Math.max(0.5, s.rim - 1); // relief radius: r1 at 36018006's t = 1 (rim t + 1); board - 0.5 on 36018003 (rim t + 0.5)
    const c = s.sideInset ?? SIDE_INSET;
    const o = CORNER_OFFSET;
    const ear = clamp(s.ear, 2, Math.max(2, A / 2 - 1));
    const id = (name: string) => `${part}-${name}`;
    const label = (name: string) => `${part === 'lid' ? 'Lid' : 'Base'} ${name}`;
    const face = part === 'lid' ? 'top' : 'bottom';
    const wall = (key: string, name: string, polygon: Pt[], a: Pt, b: Pt, bends?: { a: Pt; b: Pt }[]): Panel => ({
        id: id(key), name: label(name), polygon,
        hinge: hinge(a, b), parentId: id(face), foldAngle: 90, side: 'outside', part,
        ...(bends ? { bends } : {}),
    });

    // Side wall (left): inset c from the front/back walls, chamfered to a
    // point o inside the face corner. Mirrored for the right wall.
    const leftWall = [
        pt(0, 0), pt(-o, 0), pt(-o - c, c), pt(-h, c),
        pt(-h, B - c), pt(-o - c, B - c), pt(-o, B), pt(0, B),
    ];
    // Side turn-in: rim strip with an r = t rounded corner, turn-in proper
    // inset c + R from the face edges (45.8..98.5 against the 44.3..100 face).
    const arc = (cx: number, cy: number, a0: number, a1: number) =>
        arcPoints(pt(cx, cy), R, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180, 10);
    const leftTurnIn = [
        pt(-h, c), pt(-h - (rim - R), c),
        ...arc(-h - (rim - R), c + R, -90, -180).slice(1),
        pt(-h - rim - T, c + R), pt(-h - rim - T, B - c - R),
        ...arc(-h - (rim - R), B - c - R, 180, 90),
        pt(-h, B - c),
    ];
    // Front turn-in: corner relief arc into the rim strip, then a diagonal
    // out to the side edge rim + R past the rim fold.
    const frontTurnIn = [
        pt(0, B + h), pt(0, B + h + (rim - R)),
        ...arc(R, B + h + (rim - R), 180, 90).slice(1),
        pt(0, B + h + rim + R), pt(0, B + h + rim + T),
        pt(A, B + h + rim + T), pt(A, B + h + rim + R),
        pt(A - R, B + h + rim),
        ...arc(A - R, B + h + (rim - R), 90, 0).slice(1),
        pt(A, B + h),
    ];
    // Corner ear on the front wall's left edge and its rim tail.
    const frontLeftEar = [
        pt(-ear, B + h), pt(0, B + h), pt(0, B), pt(-o, B),
        pt(-o - EAR_TOP_INSET, B + EAR_TOP_INSET), pt(-ear, B + EAR_TOP_INSET),
    ];
    const frontLeftTail = s.earTailDepth !== undefined
        ? [pt(-ear, B + h), pt(0, B + h), pt(0, B + h + Math.max(0.3, c)), pt(-s.earTailDepth, B + h + s.earTailDepth)]
        : [pt(-ear, B + h), pt(0, B + h), pt(0, B + h + 0.5), pt(-1.5, B + h + 1.5)];

    const panels: Panel[] = [
        { id: id(face), name: label(face === 'top' ? 'Top' : 'Bottom'), polygon: rect(0, 0, A, B), foldAngle: 0, side: 'outside', part },
        wall('back', 'Back', rect(0, -h, A, h), pt(0, 0), pt(A, 0)),
        wall('front', 'Front', rect(0, B, A, h), pt(0, B), pt(A, B)),
        // The 0.15 stubs from the chamfer apex to the face corner lie on the
        // front/back fold lines and are not cut in the DXF.
        wall('left', 'Left', leftWall, pt(0, 0), pt(0, B), [seg(pt(-o, 0), pt(0, 0)), seg(pt(-o, B), pt(0, B))]),
        wall('right', 'Right', mirrorX(leftWall, A / 2), pt(A, 0), pt(A, B),
            [seg(pt(A + o, 0), pt(A, 0)), seg(pt(A + o, B), pt(A, B))]),
    ];

    const turnIns: [string, Pt[], Pt, Pt, { a: Pt; b: Pt }][] = [
        ['front', frontTurnIn, pt(0, B + h), pt(A, B + h), seg(pt(R, B + h + rim), pt(A - R, B + h + rim))],
        ['back', mirrorY(frontTurnIn, B / 2), pt(0, -h), pt(A, -h), seg(pt(R, -h - rim), pt(A - R, -h - rim))],
        ['left', leftTurnIn, pt(-h, c), pt(-h, B - c), seg(pt(-h - rim, c + R), pt(-h - rim, B - c - R))],
        ['right', mirrorX(leftTurnIn, A / 2), pt(A + h, c), pt(A + h, B - c), seg(pt(A + h + rim, c + R), pt(A + h + rim, B - c - R))],
    ];
    for (const [key, polygon, a, b, rimCrease] of turnIns) {
        panels.push({
            id: id(`turnin-${key}`), name: label(`Turn-in ${key}`), polygon,
            hinge: hinge(a, b), parentId: id(key),
            // Over the rim and down the inside of the wall: one 180 degree
            // turn in 3D, the rim crease drawn.
            foldAngle: 180, side: 'inside', creases: [rimCrease], part,
        });
    }

    const corners: [string, string, (q: Pt[]) => Pt[], (q: Pt) => Pt][] = [
        ['front-left', 'front', (q) => q, (q) => q],
        ['front-right', 'front', (q) => mirrorX(q, A / 2), (q) => pt(A - q.x, q.y)],
        ['back-left', 'back', (q) => mirrorY(q, B / 2), (q) => pt(q.x, B - q.y)],
        ['back-right', 'back', (q) => mirrorX(mirrorY(q, B / 2), A / 2), (q) => pt(A - q.x, B - q.y)],
    ];
    for (const [key, parent, poly, at] of corners) {
        const earId = id(`ear-${key}`);
        panels.push({
            id: earId, name: label(`Corner ear ${key.replace('-', ' ')}`),
            polygon: poly(frontLeftEar),
            hinge: hinge(at(pt(0, B)), at(pt(0, B + h))),
            parentId: id(parent), foldAngle: 90, side: 'inside', part,
            // The stub from the ear diagonal's apex to the wall corner lies
            // on the face fold line and is not cut in the DXF.
            bends: [seg(at(pt(-o, B)), at(pt(0, B)))],
        });
        panels.push({
            id: id(`ear-${key}-tail`), name: label(`Corner ear ${key.replace('-', ' ')} tail`),
            polygon: poly(frontLeftTail),
            hinge: hinge(at(pt(-ear, B + h)), at(pt(0, B + h))),
            parentId: earId, faceOf: earId, foldAngle: 90, side: 'inside', part,
        });
    }
    return panels;
}

export function generateRigidVslotFrame36018006(params: BoxParams): DielineResult {
    const s = vslotFrame36018006Sizes(params);
    const { frame } = s;
    if (params.rigidCoreProfile === 36018003) {
        // 36018003: bottom walls are the entered depth, the top half is
        // 1.5x as deep, and the frame wraps turn in 19 (18 on the 3 mm
        // board) with 15 end flaps on the left piece and none on the
        // right (its wrap is the two frame walls less 0.5: 195.3 /
        // 189.3 / 185.3 at board 0.5 / 2 / 3). Board waste bridges and
        // the frame groove tick are min(4, 2 x board), the groove stops
        // twice that from each edge, the frame notch depth is the board
        // and the frame wrap relief radius half the board (all read off
        // the three DXFs block by block).
        // Depth probes 2026-12-29: top wall is 1.5 x depth (30/45/60
        // at D 20/30/40), not depth + 15.
        const lidWall = 1.5 * s.D;
        const frameTurn = s.frameTurnIn - Math.max(0, s.t - 2);
        const bridge = Math.min(4, 2 * s.t);
        const { panels, labels } = sheetGrid([
            [
                ['Hard board paper of bottom box', shoulderTrayBoard('base', s.L, s.W, s.D, bridge)],
                ['Wrapping paper of bottom box', trayWrap('base', s, s.D)],
            ],
            [
                ['Hard board paper of top box', shoulderTrayBoard('lid', s.L, s.W, lidWall, bridge)],
                ['Wrapping paper of top box', trayWrap('lid', s, lidWall)],
            ],
            [
                ['Left - Hard board paper of interior frame',
                    shoulderNeckBoard('a', frame.long, frame.short, frame.height, s.t, true, { stop: 2 * bridge, tick: bridge })],
                ['Left - wrapping paper of interior frame',
                    shoulderNeckWrap('a', frame.long + 0.3, frame.short - 0.5, frame.height, s.rim, frameTurn, s.endFlap, s.t / 2)],
            ],
            [
                ['Right - Hard board paper of interior frame',
                    shoulderNeckBoard('b', frame.long, frame.short, frame.height, s.t, true, { stop: 2 * bridge, tick: bridge })],
                ['Right - wrapping paper of interior frame',
                    shoulderNeckWrap('b', frame.long, frame.short - 0.5, frame.height, s.rim, frameTurn, 0, s.t / 2)],
            ],
        ]);
        const r = (v: number) => round(v, 1);
        const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece =>
            ({ part, name, width: r(width), height: r(height), quantity: 1 });
        const chipboard: ChipboardPiece[] = [
            piece('base-board', 'Base board (one piece, V-grooved)', s.L + 2 * s.D, s.W + 2 * s.D),
            piece('lid-board', 'Lid board (one piece, V-grooved)', s.L + 2 * lidWall, s.W + 2 * lidWall),
            piece('sleeve-a-board', 'Frame board left (L-shaped, notched ends)', frame.long + frame.short, frame.height),
            piece('sleeve-b-board', 'Frame board right (L-shaped, tabbed ends)', frame.long + frame.short, frame.height),
        ];
        const result = buildDielineResult(panels, {
            parts: [...SHOULDER_PARTS],
            combinedSheet: true,
            sheetLabels: labels,
            bleed: s.bleed,
            sizes: {
                inner: { length: round(s.L - 2 * s.t), width: round(s.W - 2 * s.t), depth: round(frame.height - s.t) },
                knife: { length: round(s.L), width: round(s.W), depth: round(s.D) },
                // Inferred from the DXF construction, not a live reading.
                outer: { length: round(s.L + WRAP_FACE), width: round(s.W + WRAP_FACE), depth: round(lidWall + WRAP_WALL) },
                foldOffset: round(s.rim),
            },
        });
        return { ...result, chipboard, dxfBleed: true };
    }

    // Eight sheets in Pacdora's grid, named in full as on the shoulder
    // family: bottom / top / left frame / right frame, board then wrap.
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper of bottom box', shoulderTrayBoard('base', s.L, s.W, s.D, 3)],
            ['Wrapping paper of bottom box', trayWrap('base', s)],
        ],
        [
            ['Hard board paper of top box', shoulderTrayBoard('lid', s.L, s.W, s.D, 3)],
            ['Wrapping paper of top box', trayWrap('lid', s)],
        ],
        [
            ['Left - Hard board paper of interior frame',
                shoulderNeckBoard('a', frame.long, frame.short, frame.height, s.t + 0.5, true, { stop: 6, tick: 3 })],
            ['Left - wrapping paper of interior frame',
                shoulderNeckWrap('a', frame.long + 0.3, frame.short - 0.5, frame.height, s.rim, s.frameTurnIn, s.endFlap, FRAME_RELIEF)],
        ],
        [
            ['Right - Hard board paper of interior frame',
                shoulderNeckBoard('b', frame.long, frame.short, frame.height, s.t + 0.5, true, { stop: 6, tick: 3 })],
            ['Right - wrapping paper of interior frame',
                shoulderNeckWrap('b', frame.long, frame.short - 0.5, frame.height, s.rim, s.frameTurnIn, 0, FRAME_RELIEF)],
        ],
    ]);

    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece =>
        ({ part, name, width: r(width), height: r(height), quantity: 1 });
    const chipboard: ChipboardPiece[] = [
        piece('base-board', 'Base board (one piece, V-grooved)', s.L + 2 * s.D, s.W + 2 * s.D),
        piece('lid-board', 'Lid board (one piece, V-grooved)', s.L + 2 * s.D, s.W + 2 * s.D),
        piece('sleeve-a-board', 'Frame board left (L-shaped, notched ends)', frame.long + frame.short, frame.height),
        piece('sleeve-b-board', 'Frame board right (L-shaped, tabbed ends)', frame.long + frame.short, frame.height),
    ];

    const result = buildDielineResult(panels, {
        parts: [...SHOULDER_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: s.bleed,
        sizes: {
            // Inside the bottom half; the frame bridges into the top half.
            inner: { length: round(s.L - 2 * s.t), width: round(s.W - 2 * s.t), depth: round(2 * s.D - 2 * s.t) },
            knife: { length: round(s.L), width: round(s.W), depth: round(s.D) },
            // Closed rim to rim: wrap face across, two wrap walls high.
            // Inferred from the DXF construction, not a live Pacdora reading.
            outer: {
                length: round(s.L + WRAP_FACE),
                width: round(s.W + WRAP_FACE),
                depth: round(2 * (s.D + WRAP_WALL)),
            },
            foldOffset: round(s.rim),
        },
    });
    return { ...result, chipboard, dxfBleed: true, previewTemplate: 36018006 as const };
}
