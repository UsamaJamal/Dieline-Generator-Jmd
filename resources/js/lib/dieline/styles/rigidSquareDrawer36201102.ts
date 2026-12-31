import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt, SheetLabel } from '../../../types/design';
import { bounds, polygonsToPath, pt, rect, round, sizeToMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { edgeStrip, pacdoraBleed } from './rigid-luxury-360090';
import { place, sheetGrid } from './sheetGrid';

/**
 * Square drawer gift box, from Pacdora's 36201102 (docs/pacdora-reverse-engineering/rigid-square-drawer-36201102.md): a
 * tray that slides out of a sleeve closed at its far end. Five loose pieces: the tray's board, the paper round it and
 * the paper on its floor; the sleeve's board (a strip of four faces and the end piece beside it) and its paper.
 *
 * Inputs are Pacdora's manufacture size: the tray's floor board, L × W, and its walls' height H. Every piece is a
 * formula in L, W, H and the board's thickness t; nothing is kept per size or per thickness.
 */

/** A paper's face is this much longer and wider than the tray's floor board, and its wall this much higher (mm). */
const FACE_OVER = 0.65;
const WALL_OVER = 0.3;
/** The turn-ins line the walls inside, a board less than their height, and go on over the floor by this, its corners cut at 45° (mm). */
const FLOOR_TIP = 5;
/** A corner ear ends this far short of the face's corner, along the side wall's edge (mm). */
const EAR_GAP = 0.15;
/** A slanted relief's foot stands this far from its corner, and at least the board (mm): the tray's ears and the sleeve's turn-ins. */
const FOOT = 2.5;
/** The floor's paper is this much, and two boards, shorter and narrower than the floor (mm). */
const LINER_SHORT = 1;
/** The sleeve's board is this much and a board longer than the tray, and each of its faces this much and two boards wider than the tray's side there (mm). */
const SLEEVE_LONG = 1;
const SLEEVE_ROOM = 2;
/** The sleeve's strip and its end piece lie this far apart on their sheet (mm). */
const END_APART = 20;
/** The sleeve's paper is this much longer than its board, each face this much wider, and the closing face this much more (mm). */
const SLEEVE_PAPER = { long: 0.6, face: 0.3, closing: 0.6 };
/** The sleeve paper's side turn-ins meet at the folds in a round of this radius (mm). */
const FOLD_ROUND = 0.5;
/** The paper flap over the sleeve's first face slants in at this angle. */
const FLAP_SLANT = Math.tan((10 * Math.PI) / 180);
/** Print bleed round the papers (mm). */
const BLEED = 3;
/** For the bleed a round goes in straight pieces of this angle at most. */
const BLEED_ARC_STEP = Math.PI / 10;
const ROW_GAP = 60;
const EPS = 1e-9;

/** The strip of paper over a board's edge: 360090's up to 5 mm (every tenth read), and from there half a millimetre more than the board, to the tenth below: its falls short at 6.5 and 7 mm, Pacdora's not (every tenth from 5 to 7 read). */
const stripOf = (t: number) => (t < 5 - EPS ? edgeStrip(t) : round(Math.floor(10 * t + 1e-6) / 10 + 0.5, 1));

/** The tray paper's small cuts, which follow the board: as on 360090, whose paper is cut the same way. */
export function squareDrawer36201102Reliefs(t: number) {
    const edge = stripOf(t);
    /** A side wall's edge lies this far inside the face's corner. */
    const step = t >= 3 - EPS ? 1 : t >= 1 - EPS ? 0.5 : 0;
    /** The turn-ins' round corners: 0.8 of the board to the half millimetre, never more than the board nor under half a millimetre. */
    const radius = Math.max(0.5, Math.min(t, Math.round(1.6 * t + EPS) / 2));
    /** The cut up the corner line from a wall's top: 0.8 of the board to the tenth below, less a tenth, half a millimetre at most (0.3 at 0.6 mm, 0.4 at 0.63 and 0.72, 0.5 from 0.75), never less than the step; 1.5 from 5 mm and 2 at 7 (1.5 still at 6.95). */
    const nick = t >= 7 - EPS ? 2 : t >= 5 - EPS ? 1.5 : Math.max(step, Math.min(0.5, round(Math.floor(8 * t + 1e-6) / 10 - 0.1, 1)));
    // The rounds start past that cut, so on some boards (0.95, 0.98 mm) they are the strip less the cut, and a short straight joins them to the turn-in.
    const front = round(Math.min(radius, edge - nick), 3);
    return { edge, step, radius, front, straight: round(edge - front, 3), nick };
}

/** The sleeve paper's turn-ins at its mouth by the length (mm): 150 still 15 and 151 already 20, 250 still 20 and 251 already 30. */
const mouthReach = (L: number) => (L <= 150 + EPS ? 15 : L <= 250 + EPS ? 20 : 30);
/** The tray paper's corner ears by the height (mm): 149.8 still 15 and 150 already 20, 200 still 20 and 201 already 30. */
const earReach = (H: number) => (H < 150 - EPS ? 15 : H <= 200 + EPS ? 20 : 30);
/**
 * The face of the tray's paper: the side + 0.65 up to the next tenth, by the digits the floating sum has. So 100.7 at 100
 * and 130.9 at 130.17, but on a side ending in a half tenth 109.7 at 109.05 and 142.8 at 142.05 (142.70000000000002): 24
 * such sides were read, and no other rounding gave them all.
 */
export const faceOf = (side: number) => {
    const [, kept, rest] = /^(\d+(?:\.\d)?)(\d*)/.exec(String(side + FACE_OVER)) ?? [];
    return kept === undefined ? side + FACE_OVER : Number((Number(kept) + (Number(rest) > 0 ? 0.1 : 0)).toFixed(1));
};
/** The wall of the tray's paper: H + 0.3 with the digits after the tenth cut off, as the floating sum has them: 60.4 at 60.1 high, but 62.5 at 62.3 (62.599999...) and 63.6 at 63.4.
 * But 32.2 at exactly 32 high: read here at 100 x 100 and 130 x 170 in 2 mm, and on 361030 at five sizes in 1, 2 and 3 mm. 31.9, 32.1, 64, 128 and 256 are
 * as the rule has them; no floating sum found gives it. */
export const wallOf = (H: number) => Math.abs(H - 32) < 1e-6 ? 32.2 : Number(/^\d+(\.\d)?/.exec(String(H + WALL_OVER))?.[0] ?? H + WALL_OVER);

export type SquareDrawer36201102Sizes = ReturnType<typeof squareDrawer36201102Sizes>;

export function squareDrawer36201102Sizes(params: BoxParams) {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? sizeToMm(own, params) : t || 2;
    const face = { long: W + SLEEVE_ROOM + 2 * board, short: H + SLEEVE_ROOM + 2 * board };
    const strip = L + SLEEVE_LONG + board;
    const short = face.short + SLEEVE_PAPER.face, half = short / 2;
    return {
        L, W, H, board,
        /** How far a slanted relief's foot stands from its corner: half the lining's height at most (6.5 on a wall 20 high in 7 mm board, the one size read where that is less). */
        foot: Math.min(Math.max(FOOT, board), (H - board) / 2),
        /** The tray's paper: its face, its wall, its turn-ins and the corner ears. */
        tray: { length: faceOf(L), width: faceOf(W), wall: wallOf(H), lining: H - board, ear: Math.min(earReach(H), Math.floor(Math.min(W, H) / 2 + EPS)) },
        liner: { length: L - LINER_SHORT - 2 * board, width: W - LINER_SHORT - 2 * board },
        /** The sleeve's board: its strip's length, its two kinds of face, the last face, and the teeth along its ends and folds. */
        sleeve: {
            strip, ...face, last: H + SLEEVE_ROOM + board,
            pitch: Math.round(L / 5 + EPS),
            toothLong: Math.round(W / 2 + EPS), toothShort: Math.round(H / 2 + EPS),
        },
        /** The sleeve's paper: its faces, the flap over the first, the turn-ins at the closed end and at the mouth. */
        paper: {
            length: strip + SLEEVE_PAPER.long,
            long: face.long + SLEEVE_PAPER.face, short: face.short + SLEEVE_PAPER.face, last: face.short + SLEEVE_PAPER.face + SLEEVE_PAPER.closing,
            flap: Math.min(25, Math.max(20, Math.round(short / 4 + EPS)), half),
            back: Math.min(Math.max(L, W) > 200 + EPS ? 20 : 15, Math.round(short / 3 + EPS), Math.round(Math.min(L, W) / 4 + EPS)),
            mouth: Math.min(mouthReach(L), half, (face.long + SLEEVE_PAPER.face) / 2),
        },
    };
}
type Sizes = SquareDrawer36201102Sizes;

export type Seg = { a: Pt; b: Pt };
/** One piece from its own cut corner: `outline` is its closed cut round the board, `slits` its open cuts. */
export type Sheet = { part: DesignPartKey; name: string; panels: Panel[]; outlines: string[]; slits: Seg[]; creases: Seg[]; bleed: Pt[] | null };
export const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });
const n = (v: number) => String(round(v, 5));

/** An outline being drawn: straight to a point, or by a round of radius `r` (sweep 1 is clockwise on the sheet), `ry` down the sheet where that differs. */
export type Step = Pt | (Pt & { r: number; ry?: number; sweep: 0 | 1 });
export const arcTo = (x: number, y: number, r: number, sweep: 0 | 1): Step => ({ x, y, r, sweep });
export const outlinePath = (steps: Step[], dx = 0, dy = 0): string => {
    const out: string[] = [];
    let last: Step | null = null;
    for (const s of steps) {
        if (last && Math.hypot(s.x - last.x, s.y - last.y) < 1e-6) continue;
        out.push(!last ? `M${n(s.x + dx)} ${n(s.y + dy)}` : 'r' in s ? `A${n(s.r)} ${n(s.ry ?? s.r)} 0 0 ${s.sweep} ${n(s.x + dx)} ${n(s.y + dy)}` : `L${n(s.x + dx)} ${n(s.y + dy)}`);
        last = s;
    }
    return out.join(' ') + ' Z';
};
/** The round that ends an outline's step, about its centre, for the bleed. */
function roundOf(from: Pt, to: Pt & { r: number; sweep: 0 | 1 }) {
    const [mx, my, dx, dy] = [(from.x + to.x) / 2, (from.y + to.y) / 2, to.x - from.x, to.y - from.y];
    const chord = Math.hypot(dx, dy), out = Math.sqrt(Math.max(0, to.r * to.r - (chord * chord) / 4)) * (to.sweep ? 1 : -1);
    const c = pt(mx - (out * dy) / chord, my + (out * dx) / chord);
    const a0 = Math.atan2(from.y - c.y, from.x - c.x);
    let a1 = Math.atan2(to.y - c.y, to.x - c.x);
    if (to.sweep) while (a1 < a0) a1 += 2 * Math.PI;
    else while (a1 > a0) a1 -= 2 * Math.PI;
    return { c, r: to.r, a0, a1 };
}
/**
 * Pacdora's bleed round an outline, which it makes from the outline's first point on. Rounds of 0.55 to 0.98 mm were read
 * here and go in pieces of 18 degrees, as the larger ones do; `pacdoraBleed` itself takes everything under 1 mm in 15.
 */
export function bleedOf(steps: Step[], { fine = FOLD_ROUND, startToo = false } = {}): Pt[] {
    const ring = pacdoraBleed(steps.flatMap((to, i): Parameters<typeof pacdoraBleed>[0][number][] => {
        if (!('r' in to)) return [to];
        const round_ = roundOf(steps[i - 1], to);
        if (to.r <= fine + EPS) return [round_];
        const pieces = Math.max(1, Math.ceil(Math.abs(round_.a1 - round_.a0) / BLEED_ARC_STEP - 1e-6));
        return Array.from({ length: pieces }, (_, k) => {
            const angle = round_.a0 + ((round_.a1 - round_.a0) * (k + 1)) / pieces;
            return pt(round_.c.x + round_.r * Math.cos(angle), round_.c.y + round_.r * Math.sin(angle));
        });
    }), startToo);
    return withoutSpurs(ring);
}

/** A closed line without the places where it runs out and straight back: the merge of the moved lines leaves some. */
function withoutSpurs(ring: Pt[]): Pt[] {
    const out = [...ring];
    const same = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 0.002;
    for (let i = 0; i < out.length && out.length > 3; ) {
        const [a, b] = [out[(i + out.length - 1) % out.length], out[(i + 1) % out.length]];
        if (same(a, b)) {
            out.splice(i, 1);
            out.splice(i % out.length, 1);
            i = 0;
        } else i++;
    }
    // What the spur stood on is now a point on a straight line.
    return out.filter((p, i) => {
        const [a, b] = [out[(i + out.length - 1) % out.length], out[(i + 1) % out.length]];
        const [dx, dy] = [b.x - a.x, b.y - a.y], len = Math.hypot(dx, dy);
        return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / (len || 1) > 0.0015;
    });
}

/** The same outline seen in a mirror along x or y, walked the other way so it still runs clockwise. */
export function mirroredRun(steps: Step[], flip: (p: Pt) => Pt): Step[] {
    const out: Step[] = [];
    for (let i = steps.length - 1; i >= 0; i--) {
        const p = flip(steps[i]), round = steps[i + 1];
        // Walked backwards in a mirror a round keeps its sweep.
        out.push(round && 'r' in round ? { ...p, r: round.r, sweep: round.sweep } : p);
    }
    return out;
}

export const panelOf = (part: DesignPartKey, id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({ id, name, polygon, foldAngle: 0, side: 'outside', part, ...more });

/** The tray's board: a floor with a wall on each side, its corners cut off at half the wall; the corner squares hang on two nicks each. */
function trayBoard({ L, W, H, board: t }: Sizes): Sheet {
    const part: DesignPartKey = 'drawer-board';
    const [x1, y1, width, height] = [H + L, H + W, L + 2 * H, W + 2 * H];
    const half = H / 2, nick = Math.min(2 * t, 4, H / 2);
    const outline = [pt(half, 0), pt(width - half, 0), pt(width, half), pt(width, height - half), pt(width - half, height), pt(half, height), pt(0, height - half), pt(0, half)];
    const slits = [H, x1].flatMap((x) => [H, y1].flatMap((y) => {
        const [ex, ey] = [x === H ? 0 : width, y === H ? 0 : height];
        const [sx, sy] = [x === H ? 1 : -1, y === H ? 1 : -1];
        return [seg(x, y, x, ey + sy * 2 * nick), seg(x, ey + sy * nick, x, ey), seg(x, y, ex + sx * 2 * nick, y), seg(ex + sx * nick, y, ex, y)];
    }));
    const wall = (id: string, name: string, polygon: Pt[], a: Pt, b: Pt) => panelOf(part, `drawer-board-${id}`, `Tray board ${name}`, polygon, { hinge: hinge(a, b), parentId: 'drawer-board-floor', foldAngle: 90 });
    const corner = (id: string, name: string, x: number, y: number, sx: 1 | -1, sy: 1 | -1) => panelOf(part, `drawer-board-corner-${id}`, `Tray board corner ${name}`,
        [pt(x, y), pt(x + sx * H, y), pt(x + sx * H, y + sy * half), pt(x + sx * half, y + sy * H), pt(x, y + sy * H)]);
    return {
        part, name: 'Hard board paper of interior box', outlines: [polygonsToPath([outline])], slits, bleed: null,
        creases: [seg(H, H, x1, H), seg(H, y1, x1, y1), seg(H, H, H, y1), seg(x1, H, x1, y1)],
        panels: [
            panelOf(part, 'drawer-board-floor', 'Tray board floor', rect(H, H, L, W)),
            wall('back', 'back', rect(H, 0, L, H), pt(H, H), pt(x1, H)),
            wall('front', 'front', rect(H, y1, L, H), pt(H, y1), pt(x1, y1)),
            wall('left', 'left', rect(0, H, H, W), pt(H, H), pt(H, y1)),
            wall('right', 'right', rect(x1, H, H, W), pt(x1, H), pt(x1, y1)),
            corner('back-left', 'back left', H, H, -1, -1), corner('back-right', 'back right', x1, H, 1, -1),
            corner('front-left', 'front left', H, y1, -1, 1), corner('front-right', 'front right', x1, y1, 1, 1),
        ],
    };
}

/** The paper round the tray: the face, four walls, a strip over each wall's edge and a turn-in down its inside and over the floor; an ear at each end of the back and front walls. */
function trayWrap({ tray, board: t, foot: d }: Sizes): Sheet {
    const part: DesignPartKey = 'drawer';
    const { length: A, width: B, wall: h, lining, ear: E } = tray;
    const { edge: e, step: s, radius: r, front: q, straight: a, nick: v } = squareDrawer36201102Reliefs(t);
    const T = lining + FLOOR_TIP;
    const O = T + e + h, top = T + e;
    const [X, Y, width, height] = [O + A, O + B, 2 * O + A, 2 * O + B];
    const tip = Math.min(FLOOR_TIP, T);
    const mx = (p: Pt) => pt(width - p.x, p.y), my = (p: Pt) => pt(p.x, height - p.y);
    // One corner of the sheet, from the left turn-in's free edge round to the back one's.
    const quarter: Step[] = [
        pt(0, O + s + r + tip), pt(tip, O + s + r), pt(T, O + s + r), pt(T, O + s + q), arcTo(T + q, O + s, q, 1),
        pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O), pt(O - EAR_GAP - d, O - d), pt(O - E, O - d), pt(O - E, top),
        pt(O - t, top - t), pt(O, top - v), pt(O, top - a), arcTo(O + q, T, q, 1), pt(O + r, T), pt(O + r, tip), pt(O + r + tip, 0),
    ];
    const upper = [...quarter, ...mirroredRun(quarter, mx)];
    // Pacdora's cut starts at the back left corner of the face.
    const round_ = [...upper, ...mirroredRun(upper, my)], from = quarter.findIndex((p) => p.x === O - EAR_GAP);
    const outline = [...round_.slice(from), ...round_.slice(0, from)];
    // A crease and its picture on the three other sides or corners.
    const both = (line: Seg, flip: (p: Pt) => Pt): Seg[] => [line, { a: flip(line.a), b: flip(line.b) }];
    const creases = [
        seg(O, O, X, O), seg(X, O, X, Y), seg(X, Y, O, Y), seg(O, Y, O, O),
        ...[seg(O, O, O, top), seg(O, top, X, top), seg(X, top, X, O), seg(O + r, T, X - r, T), seg(O + r, tip, X - r, tip)].flatMap((line) => both(line, my)),
        ...[seg(top, O + s, top, Y - s), seg(T, O + s + r, T, Y - s - r), seg(tip, O + s + r, tip, Y - s - r)].flatMap((line) => both(line, mx)),
        ...[seg(O - EAR_GAP, O, O, O), seg(O - E, top, O, top), seg(O, top - v, O, top)].flatMap((line) => both(line, mx).flatMap((half) => both(half, my))),
    ];
    const start = quarterRound(T, O + s, q);
    const back = quarterRound(T, O, q).map(({ x, y }) => pt(y, x));
    const fold = (id: string, name: string, polygon: Pt[], a_: Pt, b: Pt, parentId: string, foldAngle = 90): Panel => panelOf(part, id, name, polygon, { hinge: hinge(a_, b), parentId, foldAngle });
    const walls = [
        fold('drawer-bottom-wall', 'Tray back wall', rect(O, top, A, h), pt(O, O), pt(X, O), 'drawer-base'),
        fold('drawer-bottom-gap', 'Tray back wall edge', [pt(O, top), ...back, pt(O + r, T), pt(X - r, T), ...[...back].reverse().map(mx), pt(X, top)], pt(O, top), pt(X, top), 'drawer-bottom-wall'),
        fold('drawer-bottom-tab', 'Tray back turn-in', rect(O + r, tip, A - 2 * r, T - tip), pt(O + r, T), pt(X - r, T), 'drawer-bottom-gap'),
        fold('drawer-bottom-tip', 'Tray back turn-in tip', [pt(O + r, tip), pt(O + r + tip, 0), pt(X - r - tip, 0), pt(X - r, tip)], pt(O + r, tip), pt(X - r, tip), 'drawer-bottom-tab', -90),
        fold('drawer-left-wall', 'Tray left wall', [pt(O, O), pt(O, Y), pt(O - EAR_GAP, Y), pt(O - EAR_GAP - s, Y - s), pt(top, Y - s), pt(top, O + s), pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O)], pt(O, O), pt(O, Y), 'drawer-base'),
        fold('drawer-left-gap', 'Tray left wall edge', [pt(top, O + s), pt(top, Y - s), ...start.map(my), ...[...start].reverse()], pt(top, O + s), pt(top, Y - s), 'drawer-left-wall'),
        fold('drawer-left-tab', 'Tray left turn-in', rect(tip, O + s + r, T - tip, B - 2 * s - 2 * r), pt(T, O + s + r), pt(T, Y - s - r), 'drawer-left-gap'),
        fold('drawer-left-tip', 'Tray left turn-in tip', [pt(tip, O + s + r), pt(tip, Y - s - r), pt(0, Y - s - r - tip), pt(0, O + s + r + tip)], pt(tip, O + s + r), pt(tip, Y - s - r), 'drawer-left-tab', -90),
        fold('drawer-flap-bottom-left', 'Tray corner ear back left', [pt(O, O), pt(O, top), pt(O - E, top), pt(O - E, O - d), pt(O - EAR_GAP - d, O - d), pt(O - EAR_GAP, O)], pt(O, O), pt(O, top), 'drawer-bottom-wall'),
        fold('drawer-flap-bottom-left-wedge', 'Tray corner ear back left turn-in', [pt(O - E, top), pt(O - t, top - t), pt(O, top - v), pt(O, top)], pt(O - E, top), pt(O, top), 'drawer-flap-bottom-left'),
    ];
    walls[0].creases = [seg(O - EAR_GAP, O, O, O)];
    const mirror = (panel: Panel, flip: (p: Pt) => Pt, from: string, to: string, fromName: string, toName: string): Panel => ({
        ...panel,
        id: panel.id.replace(from, to), name: panel.name.replace(fromName, toName), polygon: panel.polygon.map(flip).reverse(),
        parentId: panel.parentId?.replace(from, to), hinge: panel.hinge && hinge(flip(panel.hinge.a), flip(panel.hinge.b)), creases: undefined,
    });
    const right = walls.filter(({ id }) => id.includes('left')).map((panel) => mirror(panel, mx, 'left', 'right', 'left', 'right'));
    const front = [...walls, ...right].filter(({ id }) => id.includes('bottom')).map((panel) => mirror(panel, my, 'bottom', 'top', 'back', 'front'));
    return {
        part, name: 'Outside - Wrapping paper of interior box', outlines: [outlinePath(outline)], slits: [], creases, bleed: bleedOf(outline),
        panels: [panelOf(part, 'drawer-base', 'Tray face', rect(O, O, A, B)), ...walls.map((panel) => ({ ...panel, creases: undefined })), ...right, ...front],
    };
}

/** The round corner of a turn-in at (x, y): from its side down to its edge, about a centre r in from both. */
export function quarterRound(x: number, y: number, r: number): Pt[] {
    return Array.from({ length: 9 }, (_, i) => {
        const angle = (Math.PI / 16) * i;
        return pt(x + r - r * Math.cos(angle), y + r - r * Math.sin(angle));
    });
}

/** The paper on the tray's floor. */
function floorPaper({ liner }: Sizes): Sheet {
    const outline = rect(0, 0, liner.length, liner.width);
    return { part: 'liner', name: 'Inside - Wrapping paper of interior box', outlines: [polygonsToPath([outline])], slits: [], creases: [], bleed: bleedOf(outline), panels: [panelOf('liner', 'liner-base', 'Tray floor paper', outline, { side: 'inside' })] };
}

/** The sleeve's board: a strip of four faces, and left of it the end piece that closes the far end; their teeth, a board deep, fit into each other. */
function sleeveBoard({ sleeve, board: t }: Sizes): Sheet {
    const part: DesignPartKey = 'sleeve-board';
    const { strip, long, short, last, pitch, toothLong, toothShort } = sleeve;
    const x0 = short + END_APART, x1 = x0 + strip;
    const [y1, y2, y3, end] = [long, long + short, 2 * long + short, 2 * long + short + last];
    // The gaps down the strip's left side: half as long as the tray's side there, in the middle of a full face.
    const gap = (y: number, face: number, tooth: number): Pt[] => {
        const [from, to] = [y + (face - tooth) / 2, y + (face + tooth) / 2];
        return [pt(x0, to), pt(x0 + t, to), pt(x0 + t, from), pt(x0, from)];
    };
    const gaps = [gap(0, long, toothLong), gap(y1, short, toothShort), gap(y2, long, toothLong), gap(y3, short, toothShort)];
    const teeth = (y: number): Pt[] => [pt(x0, y), ...[0, 1, 2, 3].map((i) => i % 2 ? [pt(x0 + (i + 1) * pitch, y + t), pt(x0 + (i + 1) * pitch, y)] : [pt(x0 + (i + 1) * pitch, y), pt(x0 + (i + 1) * pitch, y + t)]).flat(), pt(x1, y)];
    const outline = [...teeth(0), ...teeth(end).reverse(), ...[...gaps].reverse().flat()];
    const [ea, eb] = [(short - toothShort) / 2, (short + toothShort) / 2];
    const [ta, tb] = [y2 + (long - toothLong) / 2, y2 + (long + toothLong) / 2];
    const endPiece = [
        pt(t, y2 + t), pt(ea, y2 + t), pt(ea, y2), pt(eb, y2), pt(eb, y2 + t), pt(short - t, y2 + t), pt(short - t, ta), pt(short, ta), pt(short, tb), pt(short - t, tb),
        pt(short - t, y3 - t), pt(eb, y3 - t), pt(eb, y3), pt(ea, y3), pt(ea, y3 - t), pt(t, y3 - t), pt(t, tb), pt(0, tb), pt(0, ta), pt(t, ta),
    ];
    const face = (id: string, name: string, polygon: Pt[], y?: number, parentId?: string) => panelOf(part, id, `Sleeve board ${name}`, polygon,
        y === undefined ? {} : { hinge: hinge(pt(x0, y), pt(x1, y)), parentId, foldAngle: 90 });
    return {
        part, name: 'Hard board paper of exterior box', outlines: [polygonsToPath([outline]), polygonsToPath([endPiece])], slits: [], bleed: null,
        creases: [seg(x0, y2, x1, y2), seg(x1, y3, x0, y3), seg(x0, y1, x1, y1)],
        panels: [
            face('sboard-face-1', 'floor', [...teeth(0), pt(x1, y1), pt(x0, y1), ...gaps[0]]),
            face('sboard-side-1', 'side', [pt(x0, y1), pt(x1, y1), pt(x1, y2), pt(x0, y2), ...gaps[1]], y1, 'sboard-face-1'),
            face('sboard-face-2', 'top', [pt(x0, y2), pt(x1, y2), pt(x1, y3), pt(x0, y3), ...gaps[2]], y2, 'sboard-side-1'),
            face('sboard-side-2', 'closing side', [pt(x0, y3), pt(x1, y3), ...teeth(end).reverse(), ...gaps[3]], y3, 'sboard-face-2'),
            face('sboard-end', 'end piece', endPiece),
        ],
    };
}

/** The sleeve's paper: four faces; a flap over the first; at the mouth a strip over the board's edge and a turn-in for each face; at the closed end a turn-in for three and the end's own cover on the fourth. */
function sleeveWrap({ paper, board: t, H, foot: d }: Sizes): Sheet {
    const part: DesignPartKey = 'sleeve';
    const { flap, back: M, mouth: R } = paper;
    const e = stripOf(t), r = t, c = FOLD_ROUND, diag = c * Math.SQRT1_2;
    const X = H + 1.3 + 2 * t;
    const xs = X + paper.length, xt = xs + e, xe = xt + R, xm = X - M;
    const [y0, y1, y2, y3, y4] = [flap, flap + paper.long, flap + paper.long + paper.short, flap + 2 * paper.long + paper.short, flap + 2 * paper.long + paper.short + paper.last];
    const slant = flap * FLAP_SLANT;
    // The mouth's turn-ins, each between two rounds that open to the strip.
    const tab = (from: number, to: number): Step[] => [pt(xt, from), arcTo(xt + r, from + r, r, 0), pt(xe, from + r), pt(xe, to - r), pt(xt + r, to - r), arcTo(xt, to, r, 0)];
    const cx = X - c;
    const outline: Step[] = [
        pt(X, y0), pt(X + slant, 0), pt(xs - slant, 0), pt(xs, y0),
        ...tab(y0, y1), ...tab(y1, y2), ...tab(y2, y3), ...tab(y3, y4),
        pt(X, y4), pt(xm, y4 - M), pt(xm, y3 + d), pt(cx + diag - (d - diag), y3 + d), pt(cx + diag, y3 + diag), arcTo(cx, y3 - c, c, 0),
        pt(0, y3 - c), pt(0, y2 + c), pt(cx, y2 + c), arcTo(X, y2, c, 0), arcTo(cx + diag, y2 - diag, c, 0), pt(cx + diag - (d - diag), y2 - d), pt(xm, y2 - d),
        pt(xm, y1 + diag + (cx + diag - xm)), pt(cx + diag, y1 + diag), arcTo(cx + diag, y1 - diag, c, 0), pt(xm, y1 - diag - (cx + diag - xm)), pt(xm, y0 + M),
    ];
    const ys = [y0, y1, y2, y3, y4];
    const creases = [
        ...[y0, y1, y2, y3].map((y) => seg(X, y, xs, y)),
        ...[0, 1, 2, 3].flatMap((i) => [seg(X, ys[i], X, ys[i + 1]), seg(xs, ys[i], xs, ys[i + 1]), seg(xt, ys[i], xt, ys[i + 1])]),
    ];
    const NAMES = ['floor', 'side', 'top', 'closing side'];
    const panel = (id: string, name: string, polygon: Pt[], a?: Pt, b?: Pt, parentId?: string) => panelOf(part, id, `Sleeve ${name}`, polygon, a && b ? { hinge: hinge(a, b), parentId, foldAngle: 90 } : {});
    const faces = NAMES.map((name, i) => {
        const face = rect(X, ys[i], paper.length, ys[i + 1] - ys[i]);
        return i ? panel(`sleeve-face-${i + 1}`, name, face, pt(X, ys[i]), pt(xs, ys[i]), `sleeve-face-${i}`) : panel('sleeve-face-1', name, face);
    });
    const mouth = NAMES.flatMap((name, i) => {
        const [from, to] = [ys[i], ys[i + 1]];
        const side = Array.from({ length: 7 }, (_, k) => { const g = (Math.PI / 12) * k; return pt(xt + r - r * Math.cos(g), from + r * Math.sin(g)); });
        return [
            panel(`sleeve-gap-${i + 1}`, `${name} edge`, rect(xs, from, e, to - from), pt(xs, from), pt(xs, to), `sleeve-face-${i + 1}`),
            panel(`sleeve-tab-${i + 1}`, `${name} turn-in`, [...side, pt(xe, from + r), pt(xe, to - r), ...[...side].reverse().map((p) => pt(p.x, from + to - p.y))], pt(xt, from), pt(xt, to), `sleeve-gap-${i + 1}`),
        ];
    });
    const back = [
        panel('sleeve-left-1', 'floor turn-in at the end', [pt(X, y0), pt(X, y1), pt(cx + diag, y1 - diag), pt(xm, y1 - diag - (cx + diag - xm)), pt(xm, y0 + M)], pt(X, y0), pt(X, y1), 'sleeve-face-1'),
        panel('sleeve-left-2', 'side turn-in at the end', [pt(X, y1), pt(X, y2), pt(cx + diag, y2 - diag), pt(cx + diag - (d - diag), y2 - d), pt(xm, y2 - d), pt(xm, y1 + diag + (cx + diag - xm)), pt(cx + diag, y1 + diag)], pt(X, y1), pt(X, y2), 'sleeve-face-2'),
        panel('sleeve-wing', 'end cover', [pt(X, y2), pt(X, y3), pt(cx, y3 - c), pt(0, y3 - c), pt(0, y2 + c), pt(cx, y2 + c)], pt(X, y2), pt(X, y3), 'sleeve-face-3'),
        panel('sleeve-left-4', 'closing side turn-in at the end', [pt(X, y3), pt(X, y4), pt(xm, y4 - M), pt(xm, y3 + d), pt(cx + diag - (d - diag), y3 + d), pt(cx + diag, y3 + diag)], pt(X, y3), pt(X, y4), 'sleeve-face-4'),
        panel('sleeve-top-flap', 'closing flap', [pt(X, y0), pt(X + slant, 0), pt(xs - slant, 0), pt(xs, y0)], pt(X, y0), pt(xs, y0), 'sleeve-face-1'),
    ];
    return { part, name: 'Wrapping paper of exterior box', outlines: [outlinePath(outline)], slits: [], creases, bleed: bleedOf(outline), panels: [...faces, ...mouth, ...back] };
}

export const SQUARE_DRAWER_36201102_PARTS = ['drawer-board', 'drawer', 'liner', 'sleeve-board', 'sleeve'] as const;

/** The five pieces, in Pacdora's order, each from its own cut corner. */
export const squareDrawer36201102Sheets = (s: Sizes): Sheet[] => [trayBoard(s), trayWrap(s), floorPaper(s), sleeveBoard(s), sleeveWrap(s)];

/** A path of capital commands moved by (dx, dy): rounds keep their radii and flags. */
export const movedPath = (d: string, dx: number, dy: number) => d.replace(/(?<=^|[ MLA])(-?[\d.]+) (-?[\d.]+)(?= [MLAZ]|$)/g, (_, x, y) => `${n(Number(x) + dx)} ${n(Number(y) + dy)}`);
export const linePath = ({ a, b }: Seg) => `M${n(a.x)} ${n(a.y)} L${n(b.x)} ${n(b.y)}`;

export function generateRigidSquareDrawer36201102(params: BoxParams): DielineResult {
    const s = squareDrawer36201102Sizes(params);
    const { L, W, H, sleeve } = s;
    const sheets = squareDrawer36201102Sheets(s);
    const panels: Panel[] = [], labels: SheetLabel[] = [];
    let y = 0;
    // As on Pacdora's page: the tray's three sheets, and the sleeve's two under them.
    for (const row of [[0, 1, 2], [3, 4]]) {
        const grid = sheetGrid([row.map((i): [string, Panel[]] => [sheets[i].name, sheets[i].panels])]);
        const area = bounds(grid.panels.map((panel) => panel.polygon));
        panels.push(...place(grid.panels, area.minX, area.minY + y));
        labels.push(...grid.labels.map((label) => ({ ...label, y: label.y + y })));
        y += area.height + ROW_GAP;
    }
    // No `sizes`: Pacdora's Info tab gives this box only its Manufacturing size, no inner or outer one.
    const result = buildDielineResult(panels, {
        parts: [...SQUARE_DRAWER_36201102_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: BLEED,
    });
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const placed = sheets.map((sheet) => {
        const own = {
            cutPath: [...sheet.outlines, ...sheet.slits.map(linePath)].join(' '),
            creasePaths: sheet.creases.map(linePath),
            bleedPath: sheet.bleed ? polygonsToPath([sheet.bleed]) : '',
        };
        partPaths[sheet.part] = own;
        const at = bounds(result.panels.filter((panel) => panel.part === sheet.part).map((panel) => panel.polygon));
        const move = (d: string) => movedPath(d, at.minX, at.minY);
        return { cutPath: move(own.cutPath), creasePaths: own.creasePaths.map(move), bleedPath: move(own.bleedPath) };
    });
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: round(width, 2), height: round(height, 2), quantity: 1 });
    return {
        ...result,
        partPaths,
        dxfBleed: true,
        // Pacdora's drawer comes out to the right, one and a half times the box's length.
        drawerOpensRight: true,
        cutPath: placed.map((p) => p.cutPath).join(' '),
        creasePaths: placed.flatMap((p) => p.creasePaths),
        bleedPath: placed.map((p) => p.bleedPath).filter(Boolean).join(' '),
        chipboard: [
            piece('drawer-board', 'Tray board (one piece)', L + 2 * H, W + 2 * H),
            piece('sleeve-board', 'Sleeve board strip', sleeve.strip, 2 * sleeve.long + sleeve.short + sleeve.last + s.board),
            piece('sleeve-board', 'Sleeve board end piece', sleeve.short, sleeve.long),
        ],
    };
}
