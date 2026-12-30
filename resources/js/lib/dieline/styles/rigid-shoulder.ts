import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import shoulderProfiles from '../reference/rigid-360180-editor.json';
import deepSquareProfiles from '../reference/rigid-36018007-editor.json';
import { coreProfile, rigidCoreSheets } from './rigidCoreSheets';
import { sheetGrid } from './sheetGrid';
import { dims, hinge } from './parts';
import { deepSquareLid36018007, vslotCoverCorner, vslotCoverFlaps, vslotCoverMm, vslotCoverQuarters, vslotCoverTick } from './vslotCover';
import { trayWrap } from './vslotTrayWrap';

/**
 * Rigid shoulder & neck box, matched to Pacdora's "box with lid (book box)" export
 * (`box_with_lid_book_box_7.2441×4.0945×1.9685_in.ai`: 184 × 104 × 50 mm, 2.5 mm board):
 *
 * - Base and lid: one-piece V-grooved board trays (the floor/top with its four walls), each
 *   covered by a wrap: the bottom/top, four walls, a rim strip over the board's edge, turn-ins
 *   inside and corner ears on the long walls.
 * - Neck ("interior frame"): two L-shaped boards, one long wall and one short wall each, that
 *   stand on the base floor and rise above the base. Each has its own wrap; the left one has end
 *   flaps that wrap round the board ends. The lid rests on the neck, leaving a visible band of
 *   neck (`shoulderHeight`) between lid and base.
 *
 * Like Pacdora's export it is eight sheets (SHOULDER_PARTS): each board as it is cut (V-grooves,
 * corner waste, the neck boards' interlocking ends), then the paper that wraps it, all shown and
 * designed together on one sheet (combinedSheet): a row per piece, each sheet named above it.
 *
 * Inputs are the inside size of the base (L × W × D); the base board is that plus the board on
 * each side (184 × 104 × 50 mm for an inside of 179 × 99 × 47.5 mm with 2.5 mm board).
 */

/** Wrap paper allowance on the bottom/top panel, each side (mm). */
const WRAP_EDGE = 0.35;
/** Wrap paper allowance on the wall height (mm). */
export const SHOULDER_WRAP_WALL = 0.3;
const WRAP_WALL = SHOULDER_WRAP_WALL;
/** Short walls' wrap stops this short of the long walls' (mm), so the paper clears the corner. */
const SHORT_INSET = 0.5;
/** Rounded corners where a rim strip meets its turn-in (mm). */
const RIM_RADIUS = 1.5;
/** Rounded reliefs at the ends of the neck turn-ins (mm). */
const NECK_RELIEF = 1;
/** The ear's tail reaches this far past the wall top, onto the rim (mm). */
const EAR_TAIL = 2;
/** Taper of the neck wrap's end flaps (degrees). */
const END_FLAP_TAPER_DEG = 10;
/** Pacdora's visible neck band between lid and base when none is set (mm). */
const DEFAULT_SHOULDER = 11;
/** Tray boards' corner waste is nicked to the walls this far in from the board's edge (mm)… */
const BOARD_NICK_AT = 4;
/** …over this length (mm). */
const BOARD_NICK = 4;
/** Depth of the notches / tabs on the neck boards' ends (mm). */
const NECK_KEY = 2;

/**
 * The sheets in Pacdora's order: each board, then the paper that wraps it. `*-board` sheets are
 * chipboard (cut, not printed).
 */
export const SHOULDER_PARTS = ['base-board', 'base', 'lid-board', 'lid', 'sleeve-a-board', 'sleeve-a', 'sleeve-b-board', 'sleeve-b'] as const;

export type ShoulderSizes = {
    board: number;
    turnIn: number;
    /** Base board tray: outside length × width, wall height. */
    base: { length: number; width: number; height: number };
    /** Lid board tray: same footprint as the base, its own wall height. */
    lid: { length: number; width: number; height: number };
    /** Neck boards: long wall, short wall, height (each of the two L pieces). */
    neck: { long: number; short: number; height: number; turnIn: number };
    /** Corner ears' and end flaps' width, where it is not the turn-in's (36018007). */
    ear?: number;
};

// Only the catalogue's 184 × 134 × 77 mm Manufacture setup was captured.
// The older Illustrator sample has a different shoulder, neck and rim.
function measuredShoulder(params: BoxParams) {
    const r = params.rigid;
    if (params.style !== 'rigid-shoulder' || params.rigidCoreProfile !== 360180 || !r || r.reference
        || params.length + 2 * params.thickness !== 184 || params.width + 2 * params.thickness !== 134
        || params.depth + params.thickness !== 77 || r.turnIn !== 20 || r.lidDepth !== 30
        || r.shoulderHeight !== 10 || r.lidClearance !== 1.5 || params.options || params.flapSizes) return;
    return coreProfile(params, shoulderProfiles);
}

/**
 * Pacdora 36018007 "Deep square perfume box" (230 × 220 × 60 mm Manufacture, 2 mm board):
 * the same eight-sheet shoulder construction, but the tray boards are cut to the manufacture
 * footprint itself (base walls the full 60 mm depth, lid walls 25 mm) and the interior frame
 * is 83 mm high (60 + the 23 mm band above the base), its panels 1.1 mm inside the base's
 * inside length/width. Measured from Pacdora's DXF export at the default; see
 * docs/pacdora-reverse-engineering/deep-square-perfume-36018007.md.
 */
export const isDeepSquarePerfume = (params: BoxParams) =>
    params.style === 'rigid-shoulder' && params.rigidCoreProfile === 36018007;

function measuredDeepSquare(params: BoxParams) {
    const r = params.rigid;
    if (!isDeepSquarePerfume(params) || !r || r.reference
        || params.length !== 230 || params.width !== 220 || params.depth !== 60
        || params.thickness !== 2 || r.turnIn !== 20 || r.lidDepth !== 25
        || r.shoulderHeight !== 23 || params.options || params.flapSizes) return;
    return coreProfile(params, deepSquareProfiles);
}

export function shoulderSizes(params: BoxParams): ShoulderSizes {
    const { L, W, D, t } = dims(params);
    const r = params.rigid;
    const mm = (v: number | undefined, fallback: number) =>
        v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit);
    const board = mm(r?.boardThickness, t || 2.5);
    const turnIn = mm(r?.turnIn, 20);
    if (isDeepSquarePerfume(params)) {
        // The template's stored 25 mm lid and 20 mm turn-in stand for Pacdora's own, which follow the size; any other
        // value is the user's.
        const own = (v: number, stored: number) => (Math.abs(v - stored) < 0.01 ? undefined : v);
        const lidHeight = Math.max(board * 3, own(mm(r?.lidDepth, 25), 25) ?? deepSquareLid36018007(D));
        const ownTurnIn = own(turnIn, 20);
        // The band over the base is measured with a 2 mm board: the frame stands on the base's floor.
        const height = D + Math.max(0, mm(r?.shoulderHeight, 23)) + 2 - board;
        const sized = vslotCoverFlaps(L, W, D, board, height);
        return {
            board,
            turnIn: ownTurnIn ?? sized.turnIn,
            ear: ownTurnIn ?? sized.ear,
            base: { length: L, width: W, height: vslotCoverMm(D) },
            lid: { length: L, width: W, height: lidHeight },
            neck: { long: L - 2 * board - 1.1, short: W - 2 * board - 1.1, height, turnIn: ownTurnIn === undefined ? sized.frameTurnIn : ownTurnIn * 1.5 },
        };
    }
    const Lo = L + 2 * board;
    const Wo = W + 2 * board;
    const H = D + board;
    const lidHeight = Math.max(board * 3, Math.min(mm(r?.lidDepth, H * 0.6), H));
    const shoulder = Math.max(0, mm(r?.shoulderHeight, DEFAULT_SHOULDER));
    // The 360180 neck folds sit 0.55 mm in from each wall, versus 0.05 mm in the older sample.
    const inset = measuredShoulder(params) ? 1.1 : 0.1;
    return {
        board,
        turnIn,
        base: { length: Lo, width: Wo, height: H },
        lid: { length: Lo, width: Wo, height: lidHeight },
        // The neck stands on the base floor, clears the base's inside,
        // runs up through the lid's inside depth and shows `shoulder` between lid and base.
        neck: { long: L - inset, short: W - inset, height: D + (lidHeight - board) + shoulder, turnIn: turnIn * 1.5 },
    };
}

/** Points of a circular arc in sheet coordinates (y down), from angle a0 to a1 (degrees). */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, steps = 6): Pt[] {
    const out: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
        const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
        out.push(pt(cx + r * Math.cos(a), cy + r * Math.sin(a)));
    }
    return out;
}

const mirrorX = (poly: Pt[], x: number): Pt[] => poly.map((q) => pt(2 * x - q.x, q.y)).reverse();
const mirrorY = (poly: Pt[], y: number): Pt[] => poly.map((q) => pt(q.x, 2 * y - q.y)).reverse();
const seg = (a: Pt, b: Pt) => ({ a, b });

/**
 * Wrap for one board tray of outside size Lo × Wo, walls H high (Pacdora layout): the
 * bottom/top in the middle, long walls above and below with corner ears, short walls left and
 * right. Every wall carries a rim strip (`board` wide, over the board's top edge) and a turn-in.
 */
export function shoulderTrayWrap(part: 'base' | 'lid', Lo: number, Wo: number, H: number, board: number, turnIn: number): Panel[] {
    const A = Lo + 2 * WRAP_EDGE;
    const B = Wo + 2 * WRAP_EDGE;
    const h = H + WRAP_WALL;
    const t = board;
    const T = turnIn;
    const R = Math.min(RIM_RADIUS, t);
    const s = t - R;
    const c = SHORT_INSET;
    const ear = Math.min(T, Wo * 0.3, h - t - 1);
    const id = (name: string) => `${part}-${name}`;
    const label = (name: string) => `${part === 'lid' ? 'Lid' : 'Base'} ${name}`;
    const face = part === 'lid' ? 'top' : 'bottom';
    const wall = (key: string, name: string, polygon: Pt[], a: Pt, b: Pt): Panel => ({
        id: id(key),
        name: label(name),
        polygon,
        hinge: hinge(a, b),
        parentId: id(face),
        foldAngle: 90,
        side: 'outside',
        part,
    });

    // Short wall (left) and its rim + turn-in, mirrored for the right.
    const leftWall = [pt(0, 0), pt(-c, c), pt(-h, c), pt(-h, B - c), pt(-c, B - c), pt(0, B)];
    const leftTurnIn = [
        pt(-h, c),
        pt(-h - s, c),
        ...arc(-h - s, c + R, R, -90, -180),
        pt(-h - t - T, c + R),
        pt(-h - t - T, B - c - R),
        ...arc(-h - s, B - c - R, R, 180, 90),
        pt(-h, B - c),
    ];
    // Long wall (front) rim + turn-in: a rounded rim corner, then a 45° start to the turn-in.
    const frontTurnIn = [
        pt(0, B + h),
        pt(A, B + h),
        pt(A, B + h + s),
        ...arc(A - R, B + h + s, R, 0, 90),
        pt(A, B + h + t + R),
        pt(A, B + h + t + T),
        pt(0, B + h + t + T),
        pt(0, B + h + t + R),
        ...arc(R, B + h + s, R, 90, 180),
    ];
    // Ear on the front wall's left edge, 45° clear of the bottom corner, and its short tail that
    // folds over the rim (its own panel, so it lies on the rim in 3D instead of sticking up).
    const frontLeftEar = [pt(0, B), pt(-t, B + t), pt(-ear, B + t), pt(-ear, B + h), pt(0, B + h)];
    const frontLeftTail = [pt(-ear, B + h), pt(-EAR_TAIL, B + h + EAR_TAIL), pt(0, B + h + 0.5), pt(0, B + h)];

    const panels: Panel[] = [
        { id: id(face), name: label(face === 'top' ? 'Top' : 'Bottom'), polygon: rect(0, 0, A, B), foldAngle: 0, side: 'outside', part },
        wall('back', 'Back', rect(0, -h, A, h), pt(0, 0), pt(A, 0)),
        wall('front', 'Front', rect(0, B, A, h), pt(0, B), pt(A, B)),
        wall('left', 'Left', leftWall, pt(0, 0), pt(0, B)),
        wall('right', 'Right', mirrorX(leftWall, A / 2), pt(A, 0), pt(A, B)),
    ];

    const turnIns: [string, Pt[], Pt, Pt, { a: Pt; b: Pt }][] = [
        ['front', frontTurnIn, pt(0, B + h), pt(A, B + h), seg(pt(R, B + h + t), pt(A - R, B + h + t))],
        ['back', mirrorY(frontTurnIn, B / 2), pt(0, -h), pt(A, -h), seg(pt(R, -h - t), pt(A - R, -h - t))],
        ['left', leftTurnIn, pt(-h, c), pt(-h, B - c), seg(pt(-h - t, c + R), pt(-h - t, B - c - R))],
        ['right', mirrorX(leftTurnIn, A / 2), pt(A + h, c), pt(A + h, B - c), seg(pt(A + h + t, c + R), pt(A + h + t, B - c - R))],
    ];
    for (const [key, polygon, a, b, rim] of turnIns) {
        panels.push({
            id: id(`turnin-${key}`),
            name: label(`Turn-in ${key}`),
            polygon,
            hinge: hinge(a, b),
            parentId: id(key),
            // Over the rim and down the inside of the wall: one 180° turn in 3D, the rim crease drawn.
            foldAngle: 180,
            side: 'inside',
            creases: [rim],
            part,
        });
    }

    // Each ear (and its tail) for the four corners: the front-left one mirrored across the middle.
    const corners: [string, string, (q: Pt[]) => Pt[], (q: Pt) => Pt][] = [
        ['front-left', 'front', (q) => q, (q) => q],
        ['front-right', 'front', (q) => mirrorX(q, A / 2), (q) => pt(A - q.x, q.y)],
        ['back-left', 'back', (q) => mirrorY(q, B / 2), (q) => pt(q.x, B - q.y)],
        ['back-right', 'back', (q) => mirrorX(mirrorY(q, B / 2), A / 2), (q) => pt(A - q.x, B - q.y)],
    ];
    for (const [key, parent, poly, at] of corners) {
        const earId = id(`ear-${key}`);
        panels.push({
            id: earId,
            name: label(`Corner ear ${key.replace('-', ' ')}`),
            polygon: poly(frontLeftEar),
            hinge: hinge(at(pt(0, B)), at(pt(0, B + h))),
            parentId: id(parent),
            foldAngle: 90,
            side: 'inside',
            part,
        });
        panels.push({
            id: id(`ear-${key}-tail`),
            name: label(`Corner ear ${key.replace('-', ' ')} tail`),
            polygon: poly(frontLeftTail),
            hinge: hinge(at(pt(-ear, B + h)), at(pt(0, B + h))),
            parentId: earId,
            faceOf: earId,
            foldAngle: 90,
            side: 'inside',
            part,
        });
    }
    return panels;
}

/** A panel mirrored top to bottom (y → -y), its outline kept the same way round. */
function flipY(p: Panel): Panel {
    const f = (q: Pt) => pt(q.x, -q.y);
    const fs = (seg: { a: Pt; b: Pt }) => ({ a: f(seg.a), b: f(seg.b) });
    return {
        ...p,
        polygon: p.polygon.map(f).reverse(),
        ...(p.hinge ? { hinge: fs(p.hinge) } : {}),
        ...(p.creases ? { creases: p.creases.map(fs) } : {}),
        ...(p.slits ? { slits: p.slits.map(fs) } : {}),
    };
}

/**
 * Wrap for one L-shaped neck board: the long wall (root) and the short wall beside it, the
 * rim + turn-in along the board's top edge (drawn at the top of the sheet, as Pacdora lays it
 * out) split at the corner, and on the first piece end flaps that wrap round the board ends.
 */
export function shoulderNeckWrap(
    key: 'a' | 'b',
    long: number,
    short: number,
    height: number,
    board: number,
    turnIn: number,
    endFlap: number,
    relief: number = NECK_RELIEF,
): Panel[] {
    const id = (name: string) => `sleeve-${key}-${name}`;
    const label = (name: string) => `Neck ${key === 'a' ? 'left' : 'right'} ${name}`;
    const t = board;
    const r = relief;
    const H = height;
    const x1 = long;
    const x2 = long + short;
    const bottom = H + t + turnIn;
    const panels: Panel[] = [
        { id: id('long'), name: label('long wall'), polygon: rect(0, 0, long, H), foldAngle: 0, side: 'outside', part: `sleeve-${key}` },
        {
            id: id('short'),
            name: label('short wall'),
            polygon: rect(x1, 0, short, H),
            hinge: hinge(pt(x1, 0), pt(x1, H)),
            parentId: id('long'),
            foldAngle: 90,
            side: 'outside',
            part: `sleeve-${key}`,
        },
    ];

    // Turn-in from xa to xb: a quarter-round relief at each end of the turn-in proper, below the rim.
    const turnInPolygon = (xa: number, xb: number): Pt[] => [
        pt(xa, H),
        pt(xb, H),
        pt(xb, H + t),
        ...arc(xb, H + t + r, r, -90, -180),
        pt(xb - r, bottom),
        pt(xa + r, bottom),
        pt(xa + r, H + t + r),
        ...arc(xa, H + t + r, r, 0, -90),
    ];
    for (const [wall, xa, xb] of [
        ['long', 0, x1],
        ['short', x1, x2],
    ] as const) {
        panels.push({
            id: id(`turnin-${wall}`),
            name: label(`${wall} turn-in`),
            polygon: turnInPolygon(xa, xb),
            hinge: hinge(pt(xa, H), pt(xb, H)),
            parentId: id(wall),
            foldAngle: 180,
            side: 'inside',
            creases: [seg(pt(xa, H + t), pt(xb, H + t))],
            // The rim is cut through at the corner so the two turn-ins can part.
            ...(wall === 'short' ? { slits: [seg(pt(x1, H), pt(x1, H + t))] } : {}),
            part: `sleeve-${key}`,
        });
    }

    if (endFlap > 0) {
        const taper = endFlap * Math.tan((END_FLAP_TAPER_DEG * Math.PI) / 180);
        const ends: [string, string, number, number][] = [
            ['end-long', 'long', 0, -1],
            ['end-short', 'short', x2, 1],
        ];
        for (const [name, parent, x, dir] of ends) {
            const far = x + dir * endFlap;
            const polygon = [pt(x, 0), pt(far, taper), pt(far, H - taper), pt(x, H)];
            panels.push({
                id: id(name),
                name: label(`end flap ${parent}`),
                polygon: dir < 0 ? polygon : polygon.reverse(),
                hinge: hinge(pt(x, 0), pt(x, H)),
                parentId: id(parent),
                // Round the board's end and onto its inside face.
                foldAngle: 180,
                side: 'inside',
                part: `sleeve-${key}`,
            });
        }
    }
    // Pacdora draws the rim and turn-in along the top of the sheet: mirror it top to bottom.
    return panels.map(flipY);
}

/**
 * One-piece V-grooved tray board (Pacdora's "hard board" sheet): the floor (or top) Lo × Wo with
 * a wall of height H on each side, V-grooved along the floor's edges. The corner squares are
 * waste, chamfered at H / 2 and held to the walls by small nicks until they are knocked out.
 */
export function shoulderTrayBoard(part: 'base' | 'lid', Lo: number, Wo: number, H: number, bridge?: number): Panel[] {
    const p = `${part}-board` as const;
    const id = (name: string) => `${p}-${name}`;
    const label = (name: string) => `${part === 'base' ? 'Base' : 'Lid'} board ${name}`;
    const floor = id('floor');
    const c = H / 2;
    const X = H + Lo;
    const Y = H + Wo;
    const wall = (name: string, polygon: Pt[], a: Pt, b: Pt): Panel => ({
        id: id(name),
        name: label(name),
        polygon,
        hinge: hinge(a, b),
        parentId: floor,
        foldAngle: 90,
        side: 'outside',
        part: p,
    });
    const panels: Panel[] = [
        { id: floor, name: label(part === 'base' ? 'floor' : 'top'), polygon: rect(H, H, Lo, Wo), foldAngle: 0, side: 'outside', part: p },
        wall('back', rect(H, 0, Lo, H), pt(H, H), pt(X, H)),
        wall('front', rect(H, Y, Lo, H), pt(H, Y), pt(X, Y)),
        wall('left', rect(0, H, H, Wo), pt(H, H), pt(H, Y)),
        wall('right', rect(X, H, H, Wo), pt(X, H), pt(X, Y)),
    ];
    // Both cuts bounding each waste corner have an uncut bridge.
    const start = bridge ?? BOARD_NICK_AT;
    const end = start + (bridge ?? BOARD_NICK);
    const nick = H > end + 2;
    const corners: [string, (q: Pt) => Pt][] = [
        ['back-left', (q) => q],
        ['back-right', (q) => pt(X + H - q.x, q.y)],
        ['front-left', (q) => pt(q.x, Y + H - q.y)],
        ['front-right', (q) => pt(X + H - q.x, Y + H - q.y)],
    ];
    for (const [key, at] of corners) {
        const polygon = [pt(c, 0), pt(H, 0), pt(H, H), pt(0, H), pt(0, c)].map(at);
        const mirrored = (at(pt(1, 0)).x - at(pt(0, 0)).x) * (at(pt(0, 1)).y - at(pt(0, 0)).y) < 0;
        panels.push({
            id: id(`corner-${key}`),
            name: label(`corner waste ${key.replace('-', ' ')}`),
            polygon: mirrored ? polygon.reverse() : polygon,
            foldAngle: 0,
            side: 'outside',
            part: p,
            ...(nick
                ? {
                      bends: [
                          seg(at(pt(H, start)), at(pt(H, end))),
                          seg(at(pt(start, H)), at(pt(end, H))),
                      ],
                  }
                : {}),
        });
    }
    return panels;
}

/**
 * One L-shaped neck board (Pacdora's "interior frame" hard board): the long wall and the short
 * wall, V-grooved between them. Where the two boards meet in the base, the left board's ends are
 * notched and the right board's carry matching tabs, NECK_KEY deep over the middle half.
 */
export function shoulderNeckBoard(key: 'a' | 'b', long: number, short: number, height: number, tabDepth?: number, deepSquare = false, groove: { stop: number; tick: number; quarters?: boolean } = { stop: 8, tick: 4 }): Panel[] {
    const p = `sleeve-${key}-board` as const;
    const id = (name: string) => `${p}-${name}`;
    const label = (name: string) => `Neck ${key === 'a' ? 'left' : 'right'} board ${name}`;
    const k = tabDepth ?? NECK_KEY;
    const T = long + short;
    const y1 = height / 4;
    const y2 = (height * 3) / 4;
    // Notches cut into the board's ends (left board), or tabs standing out of them (right board).
    // A tall 36018003 / 36018007 frame alternates at each quarter-height too.
    const middle = deepSquare && !groove.quarters;
    const [body, tip] = middle ? (key === 'a' ? [k, 0] : [0, k]) : key === 'a' ? [0, k] : [k, 0];
    // The live 360180 joints alternate at each quarter-height. Both ends of
    // each board use the same sequence, with the second board complementary.
    // 36018007's left board is full width over the top and bottom quarters and
    // notched over the middle half; the right board is the complement.
    const edge = middle
        ? [pt(tip, 0), pt(tip, y1), pt(body, y1), pt(body, y2), pt(tip, y2), pt(tip, height)]
        : [pt(tip, 0), pt(tip, y1), pt(body, y1), pt(body, height / 2), pt(tip, height / 2), pt(tip, y2), pt(body, y2), pt(body, height)];
    const longWall = tabDepth ? [pt(long, 0), pt(long, height), ...edge.slice().reverse()]
        : [pt(body, 0), pt(long, 0), pt(long, height), pt(body, height), pt(body, y2), pt(tip, y2), pt(tip, y1), pt(body, y1)];
    const shortWall = tabDepth ? [pt(long, 0), ...edge.map(q => pt(T - q.x, q.y)), pt(long, height)] : [
        pt(long, 0),
        pt(T - body, 0),
        pt(T - body, y1),
        pt(T - tip, y1),
        pt(T - tip, y2),
        pt(T - body, y2),
        pt(T - body, height),
        pt(long, height),
    ];
    return [
        { id: id('long'), name: label('long wall'), polygon: longWall, foldAngle: 0, side: 'outside', part: p },
        {
            id: id('short'),
            name: label('short wall'),
            polygon: shortWall,
            // The V-groove stops short of each edge (8 mm on 36018007, 6 on
            // 36018006), with a cut tick on the groove line at each end and
            // the stretch between tick and groove left uncut.
            hinge: deepSquare ? hinge(pt(long, groove.stop), pt(long, height - groove.stop)) : hinge(pt(long, 0), pt(long, height)),
            ...(deepSquare ? { bends: [seg(pt(long, groove.tick), pt(long, groove.stop)), seg(pt(long, height - groove.stop), pt(long, height - groove.tick))] } : {}),
            parentId: id('long'),
            foldAngle: 90,
            side: 'outside',
            part: p,
        },
    ];
}


/**
 * Pacdora 360120 "Shoulder box / neck box" (304.3 x 204.3 x 102.15 mm
 * Manufacture, 2 mm board, custom board 0.5-5 mm, no material selector):
 * five sheets, not the eight of 360180. Read off the 2026-12-28 DXFs at
 * board 0.5 / 2 / 5 (fixtures in fixtures/dielines):
 * - tray board cross: floor L x W, four walls D, magnet holes in one wall;
 *   the same sheet at every board thickness (508.6 x 408.6 at default).
 * - tray wrap cross: face (L+0.7) x (W+0.7), wall D+0.45, rim score
 *   board+0.1, turn-in 30 (574.4 x 474.4 at t=2, +2 per mm of board).
 * - neck board strip: width max(L+6, L+2t), panels end / W+1.5+2t /
 *   D+1.5+2t / W+1.5+2t / end, magnet semicircles in the first end;
 *   end is 47 / 49 / 52 at t = 0.5 / 2 / 5 (612.25 / 625.25 / 647.4 long;
 *   at t=5 the last end reads 1.85 shorter, kept as the sheet length).
 * - neck wrap strip: width max(L+66.3, L+60.3+2t) (30 turn-in each side,
 *   chamfered corners on the end panels), panels end+20.3 / long+0.3 /
 *   short+0.3 / long+0.3 / end+20.3; sheet length 653.75 / 666.75 /
 *   688.9 at t = 0.5 / 2 / 5. (An earlier reading took the fold extent
 *   for the sheet and invented a glue flap and overlap.)
 * - liner: width max(L, L-6+2t), two end flaps round a W+1.2 face
 *   (298.2 / 299.2 / 299.2 long).
 * Between the measured boards the end/liner lengths are linearly
 * interpolated; no intermediate board was read on Pacdora. Other sizes
 * follow the same formulas and are not Pacdora-verified.
 */
export const isShoulderNeck360120 = (params: BoxParams) =>
    params.style === 'rigid-shoulder' && params.rigidCoreProfile === 360120;

const anchor360120 = (t: number, points: [number, number][]) => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
        if (t <= points[i][0]) {
            const [t0, v0] = points[i - 1];
            const [t1, v1] = points[i];
            return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
        }
    }
    return points[points.length - 1][1];
};

function strip360120(part: 'sleeve-a-board' | 'sleeve-a' | 'liner', label: string, width: number, panels: [string, number][], turnInSide = 0): Panel[] {
    const out: Panel[] = [];
    let y = 0;
    panels.forEach(([name, height], i) => {
        const id = `${part}-${name}`;
        const chamfer = turnInSide && (i === 0 || i === panels.length - 1) ? Math.min(15, height * 0.3) : 0;
        const top = i === 0 && chamfer;
        const bottom = i === panels.length - 1 && chamfer;
        const centre: Pt[] = turnInSide
            ? [
                pt(turnInSide + (top ? chamfer : 0), y), pt(width - turnInSide - (top ? chamfer : 0), y),
                pt(width - turnInSide, y + (top ? chamfer : 0)), pt(width - turnInSide, y + height - (bottom ? chamfer : 0)),
                pt(width - turnInSide - (bottom ? chamfer : 0), y + height), pt(turnInSide + (bottom ? chamfer : 0), y + height),
                pt(turnInSide, y + height - (bottom ? chamfer : 0)), pt(turnInSide, y + (top ? chamfer : 0)),
            ]
            : rect(0, y, width, height);
        out.push({
            id,
            name: `${label} ${name.replace(/-/g, ' ')}`,
            polygon: centre,
            ...(i === 0 ? { foldAngle: 0 } : {
                hinge: hinge(pt(turnInSide, y), pt(width - turnInSide, y)),
                parentId: `${part}-${panels[i - 1][0]}`,
                foldAngle: 90,
                foldStage: [0.1 + i * 0.15, 0.35 + i * 0.15] as [number, number],
            }),
            side: 'outside',
            part,
        });
        if (turnInSide) {
            for (const side of ['left', 'right'] as const) {
                const x0 = side === 'left' ? 0 : width - turnInSide;
                const x1 = side === 'left' ? turnInSide : width;
                const inset = side === 'left' ? x1 : x0;
                const polygon: Pt[] = [
                    pt(inset, y + (top ? chamfer : 0)),
                    ...(top ? [pt(side === 'left' ? x1 - 5 : x0 + 5, y + chamfer + 5), pt(side === 'left' ? x0 : x1, y + chamfer + 9.4)] : [pt(side === 'left' ? x0 : x1, y)]),
                    pt(side === 'left' ? x0 : x1, y + height - (bottom ? chamfer + 9.4 : 0)),
                    ...(bottom ? [pt(side === 'left' ? x1 - 5 : x0 + 5, y + height - chamfer - 5)] : []),
                    pt(inset, y + height - (bottom ? chamfer : 0)),
                ];
                out.push({
                    id: `${id}-turnin-${side}`,
                    name: `${label} ${name.replace(/-/g, ' ')} turn-in ${side}`,
                    polygon: side === 'left' ? polygon : polygon.reverse(),
                    hinge: hinge(pt(inset, y + (top ? chamfer : 0)), pt(inset, y + height - (bottom ? chamfer : 0))),
                    parentId: id,
                    foldAngle: 180,
                    foldStage: [0.55, 0.8],
                    side: 'inside',
                    part,
                });
            }
        }
        y += height;
    });
    return out;
}

function generateShoulderNeck360120(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const board = params.rigid?.boardThickness === undefined ? t || 2 : toMm(params.rigid.boardThickness, params.unit);
    // Non-proportional probes 2026-12-29 (sess-3223050430) pinned the
    // drivers: the neck end panel is D/2 - 4.075 + ceil(board - 0.5)
    // (42 at D=92.15 t=0.5, 47/49/50/52 at D=102.15 t=0.5/2/2.75/5,
    // 55 at D=112.15 t=2.75), so the strip length moves 2 per mm of
    // depth as well as width. The second end reads 1.85 short only at
    // t=5 (interpolated between t=2.75 and t=5, not read between).
    // The wrap strip is the board strip + 41.5 at every measured board.
    // Liner end flaps are end - board - 0.15 round a W + 1.2 face
    // (288.2 long at D=92.15 t=0.5, 289.7 at W=194.3 t=2.75, 309.7 at
    // D=112.15 t=2.75), not width-driven alone.
    const end = Math.max(10, D / 2 - 4.075 + Math.ceil(board - 0.5));
    const neckLong = W + 1.5 + 2 * board;
    const neckShort = D + 1.5 + 2 * board;
    const endShortfall = anchor360120(board, [[2.75, 0], [5, 1.85]]);
    const neckBoardLength = 2 * end + 2 * neckLong + neckShort - endShortfall;
    const neckWrapLength = neckBoardLength + 41.5;
    const linerFace0 = W + 1.2;
    const linerLength = linerFace0 + 2 * Math.max(5, end - board - 0.15);

    // The DXF tray board is a plain cross: no corner-waste panels.
    const trayBoard = shoulderTrayBoard('base', L, W, D).filter((panel) => !panel.id.includes('-corner-'));
    // Magnet holes (15 across) in the back wall, centres L/2 +/- off
    // along the floor and 30 from the wall's free edge. Probes
    // 2026-12-29: off is L/4 + 2.5 floored to the half millimetre
    // (76 at L=294.3, 78.5 at L=304.3, 81 at L=314.3), clamped inside
    // the wall on a shorter box.
    const back = trayBoard.find((panel) => panel.id === 'base-board-back')!;
    const magnetOff = Math.min(Math.floor((L / 4 + 2.5) * 2) / 2, Math.max(0, L / 2 - 10));
    const magnetRowY = Math.min(30, Math.max(7.5, D - 7.5));
    back.holes = [-magnetOff, magnetOff].map((off) => arc(D + L / 2 + off, magnetRowY, 7.5, 0, 360, 24));
    const trayWrap = shoulderTrayWrap('base', L, W, D + 0.15, board + 0.1, 30);
    const neckBoardPanels: [string, number][] = [
        ['end', end], ['long-wall', neckLong], ['short-wall', neckShort], ['long-wall-2', neckLong],
        ['end-2', Math.max(10, neckBoardLength - end - 2 * neckLong - neckShort)],
    ];
    const neckBoard = strip360120('sleeve-a-board', 'Neck board', Math.max(L + 6, L + 2 * board), neckBoardPanels);
    // Magnet semicircles in the first end panel, bulging into the
    // panel, centres end - board - 30.15 from the free edge (16.35 at
    // t=0.5, 17.1 at t=2.75, 16.85 at t=5, 11.35 at D=92.15, 22.1 at
    // D=112.15; probes 2026-12-29), at the tray seats' offset.
    const neckBoardWidth = Math.max(L + 6, L + 2 * board);
    const magnetY = Math.max(0, Math.min(end - board - 30.15, end - 7.5));
    const neckMagnetOff = Math.min(magnetOff, Math.max(0, neckBoardWidth / 2 - 10));
    neckBoard[0].holes = [-neckMagnetOff, neckMagnetOff].map((off) => arc(neckBoardWidth / 2 + off, magnetY, 7.5, 0, 180, 16));
    const neckWrapPanels: [string, number][] = [
        ['end', end + 20.3], ['long-wall', neckLong + 0.3], ['short-wall', neckShort + 0.3],
        ['long-wall-2', neckLong + 0.3],
        ['end-2', Math.max(10, neckWrapLength - (end + 20.3) - 2 * (neckLong + 0.3) - (neckShort + 0.3))],
    ];
    const neckWrap = strip360120('sleeve-a', 'Neck wrap', Math.max(L + 66.3, L + 60.3 + 2 * board), neckWrapPanels, 30);
    const linerFace = W + 1.2;
    const linerEnd = Math.max(5, (linerLength - linerFace) / 2);
    const liner = strip360120('liner', 'Liner', Math.max(L, L - 6 + 2 * board), [
        ['end-flap', linerEnd], ['face', linerFace], ['end-flap-2', linerEnd],
    ]);

    const { panels, labels } = sheetGrid([
        [['Hard board of bottom box', trayBoard], ['Wrapping paper of bottom box', trayWrap]],
        [['Hard board of neck', neckBoard], ['Wrapping paper of neck', neckWrap]],
        [['Liner', liner]],
    ]);
    const chipboard: ChipboardPiece[] = [
        { part: 'base-board', name: 'Tray board (one piece, V-grooved)', width: round(L + 2 * D, 1), height: round(W + 2 * D, 1), quantity: 1 },
        { part: 'sleeve-a-board', name: 'Neck board strip', width: round(Math.max(L + 6, L + 2 * board), 1), height: round(neckBoardLength, 1), quantity: 1 },
    ];
    return {
        ...buildDielineResult(panels, {
            parts: ['base-board', 'base', 'sleeve-a-board', 'sleeve-a', 'liner'],
            combinedSheet: true,
            sheetLabels: labels,
            sizes: {
                inner: { length: round(L - 2 * board, 2), width: round(W - 2 * board, 2), depth: round(D - board, 2) },
                knife: { length: round(L, 2), width: round(W, 2), depth: round(D, 2) },
                outer: { length: round(L + 0.7, 2), width: round(W + 0.7, 2), depth: round(D + 0.45, 2) },
                foldOffset: round(board, 2),
            },
        }),
        chipboard,
        dxfBleed: true,
    };
}

export function generateRigidShoulder(params: BoxParams): DielineResult {
    if (isShoulderNeck360120(params)) return generateShoulderNeck360120(params);
    const s = shoulderSizes(params);
    const { L, W } = dims(params);
    const { board, turnIn, neck } = s;
    const deep = isDeepSquarePerfume(params);
    const profile = measuredShoulder(params) ?? measuredDeepSquare(params);
    // At each measured core the gap between the two rim scores is 0.5 mm
    // wider than the core. Keep this paper allowance out of the board height.
    const corner = deep ? vslotCoverCorner(board) : undefined;
    const rim = corner ? corner.rim : profile ? board + 0.5 : board;
    const inset = profile ? 1 : 0;
    const bridge = deep ? vslotCoverTick(board) : profile && board === 1.5 ? 3 : undefined;
    const groove = deep ? { stop: 2 * vslotCoverTick(board), tick: vslotCoverTick(board), quarters: vslotCoverQuarters(neck.height) } : undefined;
    const ear = s.ear ?? turnIn;
    const tray = (part: 'base' | 'lid') => corner
        ? trayWrap(part, { L: s[part].length, W: s[part].width, D: s[part].height, rim, turnIn, ear, corner })
        : shoulderTrayWrap(part, s[part].length, s[part].width, s[part].height, rim, turnIn);
    const tabDepth = profile ? board : undefined;
    const base = tray('base');
    // Pacdora's two neck wraps: the left one is 0.3 mm longer and carries the end flaps.
    // 36018007's left frame wrap is 0.3 mm longer on its long wall than its board;
    // both wraps' short walls stop 0.5 mm short of the board's short wall.
    const neckA = deep
        ? shoulderNeckWrap('a', neck.long + 0.3, neck.short - 0.5, neck.height, rim, neck.turnIn, ear, board / 2)
        : shoulderNeckWrap('a', L - inset + 0.2, W - inset - 0.6, neck.height, rim, neck.turnIn, turnIn);
    const neckB = deep
        ? shoulderNeckWrap('b', neck.long, neck.short - 0.5, neck.height, rim, neck.turnIn, 0, board / 2)
        : shoulderNeckWrap('b', L - inset - 0.1, W - inset - 0.6, neck.height, rim, neck.turnIn, 0);
    const lid = tray('lid');
    // Pacdora's layout: a row per piece of the box, its board on the left and its wrap on the right.
    const boardLabel = deep ? 'Hard board paper' : 'Hard board';
    const frameLabel = deep ? 'interior frame' : 'inner frame';
    const neckTab = deep ? board : tabDepth;
    const { panels, labels } = sheetGrid([
        [
            [`${boardLabel} of bottom box`, shoulderTrayBoard('base', s.base.length, s.base.width, s.base.height, bridge)],
            ['Wrapping paper of bottom box', base],
        ],
        [
            [`${boardLabel} of top box`, shoulderTrayBoard('lid', s.lid.length, s.lid.width, s.lid.height, bridge)],
            ['Wrapping paper of top box', lid],
        ],
        [
            [`Left - ${boardLabel} of ${frameLabel}`, shoulderNeckBoard('a', neck.long, neck.short, neck.height, neckTab, deep, groove)],
            [`Left - ${deep ? 'wrapping' : 'Wrapping'} paper of ${frameLabel}`, neckA],
        ],
        [
            [`Right - ${boardLabel} of ${frameLabel}`, shoulderNeckBoard('b', neck.long, neck.short, neck.height, neckTab, deep, groove)],
            [`Right - ${deep ? 'wrapping' : 'Wrapping'} paper of ${frameLabel}`, neckB],
        ],
    ]);

    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number, quantity: number): ChipboardPiece => ({
        part,
        name,
        width: r(width),
        height: r(height),
        quantity,
    });
    const chipboard: ChipboardPiece[] = [
        // One-piece V-grooved trays: floor/top plus the four walls round it, corners cut away.
        piece('base-board', 'Base board (one piece, V-grooved)', s.base.length + 2 * s.base.height, s.base.width + 2 * s.base.height, 1),
        piece('lid-board', 'Lid board (one piece, V-grooved)', s.lid.length + 2 * s.lid.height, s.lid.width + 2 * s.lid.height, 1),
        piece('sleeve-a-board', 'Neck board left (L-shaped, notched ends)', neck.long + neck.short, neck.height, 1),
        piece('sleeve-b-board', 'Neck board right (L-shaped, tabbed ends)', neck.long + neck.short, neck.height, 1),
    ];
    const result = {
        ...buildDielineResult(panels, { parts: [...SHOULDER_PARTS], combinedSheet: true, sheetLabels: labels }),
        chipboard,
        // 36018007's 3D pose differs from the generic shoulder box (see shoulderAssembly).
        ...(deep ? { previewTemplate: 36018007 as const } : {}),
    };
    return rigidCoreSheets(result, profile) ?? result;
}
