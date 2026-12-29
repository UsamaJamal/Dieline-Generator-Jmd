import type { Pt } from '@/types/design';

/**
 * Pacdora 156260 (flip top box, folio) as a drawing for any size and board. One sheet, the same left and right
 * and the same top and bottom:
 *
 *                      [ tuck flap ]
 *            [wing]    [    lid    ]    [wing]          the two lids meet over the middle of the box,
 *   [corner flap ]     [ end strip ]     [corner flap ] their tuck flaps go down between them
 *   [tabs][inner wall][rim][side wall][   base   ][side wall][rim][inner wall][tabs]
 *   [corner flap ]     [ end strip ]     [corner flap ]
 *            [wing]    [    lid    ]    [wing]
 *                      [ tuck flap ]
 *
 * The base is `L` by `W`. A side wall is `H` high and doubled: its inner wall goes over the corner flaps and its
 * tabs drop into the slots cut on the base crease. An end strip is `H` high, with a corner flap at each end. A lid
 * is as wide as the room between the doubled walls and half the width deep, with a tuck flap, two side flaps
 * (wings) and a thumb cut on the tuck crease.
 *
 * Every part is a rule in the Manufacture length, width and height and the board, read off Pacdora's own DXF
 * exports and editor drawings (docs/pacdora-reverse-engineering/flip-top-folio-156260.md).
 *
 * Coordinates are the editor's: millimetres, y down, the cut's own corner at (0, 0). Angles of arcs are measured
 * in the same frame, so they grow clockwise on screen: 0° points right, 90° down, 270° up.
 */

/** What a board changes in the drawing. */
export type FlipTopFolioBoard = {
    /** Caliper. */
    t: number;
    /** The caliper its lids and its inner and outer sizes are worked out from. */
    full: number;
    /** Corrugated board: the side walls roll over a rim between two creases, and the slots are cut out whole. */
    flute: boolean;
    /** A corner flap's crease stands this far inside the base crease. */
    end: number;
    /** The width of a slot, of the rim of a doubled wall, and how far a lid's side stands inside the base crease. */
    slot: number;
    /** A wall's tab is this deep beyond one and a half `end`. */
    tab: number;
    /** The room the board takes in the box (Info panel), and what the two lids together are longer than `W - 2t`. */
    fit: number;
    /** Paperboard: a slot's cut goes this far past the base crease into the wall. */
    slit: number;
    /** The ends of a tab lean in this much. */
    slant: number;
    bleedMm: number;
};

export type FlipTopFolioRules = {
    /** Length of a corner flap, from its crease to its end. */
    cornerFlap: number;
    /** NY: a corner flap's lower edge stands this far above the base crease line. */
    gap: number;
    /** R: the radius at the closed end of that gap. */
    gapRadius: number;
    /** Slots on each base crease, and SP: from the middle of one to the middle of the next. A slot is half of it long. */
    slots: number;
    pitch: number;
    /** SX: the inner wall starts this far below the end of the side wall. */
    step: number;
    /** Depth of a tuck flap, and width of a wing. */
    flap: number;
    /** MT and MR: how much a wing's two ends lean in (degrees), and its corner radius. */
    wingAngle: number;
    wingRadius: number;
    /** MT1 and MR1: how much a tuck flap's sides lean in (degrees), and its corner radius. */
    tuckAngle: number;
    tuckRadius: number;
    /** R1: the radius at the foot of a wing, where the lid's crease meets the end strip. */
    root: number;
    /** The thumb cut: how far it reaches into the lid, and R3, the radius of its round end. */
    thumbDepth: number;
    thumbRadius: number;
};

const DEG = Math.PI / 180;
const EPS = 1e-9;
/** To the nearest half millimetre, a quarter going up. */
const half = (v: number) => Math.floor(v * 2 + .5 + EPS) / 2;
const quarter = (v: number) => Math.floor(v * 4 + .5 + EPS) / 4;
const tenth = (v: number) => Math.floor(v * 10 + .5 + EPS) / 10;
const whole = (v: number) => Math.floor(v + .5 + EPS);

/**
 * The slot of the doubled side wall. Paperboard goes by steps of its own; on flute it is three boards, to the half
 * millimetre, but each flute has one slot over its range, and the range starts just over the thickest board of the one
 * before: 3 (N) from 0.81 mm, 3.5 at least (F) from 1.01, 5 (E) from 1.41 to 2, 9 (B) from 2.41 to 3 and 15 (A) from 4.41
 * to 5 mm. Both sides of every step named here were read on custom board on 28 December 2026.
 */
export function foldSlot(t: number, flute: boolean): number {
    // Paperboard steps at 0.3, 0.48 and 0.68 mm: 0.29, 0.47 and 0.67 were read below them.
    if (!flute) return t >= .68 - EPS ? 2 : t >= .48 - EPS ? 1.5 : t >= .3 - EPS ? 1 : .5;
    if (t <= 1 + EPS) return t > .8 + EPS ? 3 : 2;
    if (t <= 1.4 + EPS) return Math.max(3.5, half(3 * t));
    if (t <= 2 + EPS) return 5;
    if (t > 2.4 + EPS && t <= 3 + EPS) return 9;
    return t > 4.4 + EPS && t <= 5 + EPS ? 15 : half(3 * t);
}
/**
 * How much the two lids together stand out over the middle: a board and a third, in whole millimetres from 1 mm board.
 * On thinner board (paper or N-flute) half of it is the last 0.05 mm step below two thirds of the board: 0.1, 0.15,
 * 0.25, 0.25, 0.3, 0.3, 0.35, 0.45, 0.5, 0.55 at 0.2, 0.3, 0.4, 0.45, 0.5, 0.51, 0.6, 0.7, 0.8 and 0.9 mm. Exactly 0.75 mm
 * is the first whole millimetre (0.5 read, not 0.45), and from 0.91 mm it is 1 up to 1.49 (28 December 2026).
 */
export const lidFit = (t: number) => (Math.abs(t - .75) < EPS ? 1 : t <= .9 + EPS ? Math.round(Math.ceil(t / .075 - 1e-6) - 1) / 10 : Math.floor(t / .75 + EPS));

/**
 * The allowances a board draws with, read at 211 x 302 x 62 mm on Pacdora's 21 stocks (0.2 to 0.55 mm paperboard;
 * 1, 1.2, 1.5, 3, 4 and 5 mm flute). Each is exact on every one of them; between those thicknesses it is the same
 * rule, not a reading. `stock` is our name of the material: any board from 0.8 mm is drawn as flute.
 *
 * E-flute at its own other thicknesses (800 x 600 x 100 mm at 1.1, 1.2, 1.3, 1.4, 1.6, 1.7, 1.8, 1.9 and 2 mm, and
 * 2000 x 2000 x 2000 at 1.1 and 2; 25 December 2026): the fit is a board and a third in whole millimetres, 1 up to 1.4
 * and 2 from 1.5; the tab is 1.5 up to 1.5 and 2 from 1.6; the doubled wall's slot follows the rule up to 1.6 (3.5, 3.5,
 * 4, 4, 5, 5) and stays 5 to 2 mm; the inner wall's step is the board itself and the wing's foot radius 1 from 1.5 to 2.
 *
 * N-flute at 0.8 and 0.9, B-flute at 2.5, 2.7 and 2.9 and C-flute at 3.5, 3.7 and 3.9 mm (300 x 302 x 80 mm, every cut
 * coordinate), and custom corrugated board at 0.8, 2.1 to 2.4, 3.2, 3.4, 4.2, 4.4, 4.5, 4.7 and 4.9 mm (28 December
 * 2026): the doubled wall's slot is three boards, 9 on every B-flute; above 2 mm the gap under the corner flap is the
 * fit, and its radius, the inner wall's step and the wing's foot radius are half of it.
 * Custom board at 5.5, 5.8, 6, 6.2, 6.5, 6.8 and 7 mm (600 x 230 x 150 and 600 x 150 x 90, same day): the same, the gap
 * never over 6. BB-flute (6) and BC-flute (7) are drawn as the custom board; AB-flute is cut as 7 mm with the lids, the fit
 * and the Info sizes of 8 (600 x 230 x 150 and x 120).
 * Custom paperboard at 0.2, 0.3, 0.4, 0.45, 0.5, 0.51, 0.6, 0.7 and 0.8 mm: over 0.5 mm the slits are as wide as the fit.
 */
export function flipTopFolioBoard(t: number, stock?: string): FlipTopFolioBoard {
    // Custom paperboard of 0.8 mm is drawn as flute on Pacdora.
    const flute = t >= .8 - EPS || !!stock?.startsWith('corrugated-');
    return {
        t, flute,
        end: half(t),
        slot: foldSlot(t, flute),
        tab: t > 1.5 + EPS ? 2 : 1.5,
        // AB-flute is cut as 7 mm, but its lids and its sizes are those of an 8 mm board.
        full: stock === 'corrugated-ab' ? t + 1 : t,
        fit: lidFit(stock === 'corrugated-ab' ? t + 1 : t),
        slit: t <= .5 + EPS ? t : lidFit(t),
        slant: quarter(t),
        bleedMm: 5,
    };
}

/** How deep a lid is, from its tuck crease to the end strip: the two lids meet over the middle of the box. */
export const flipTopFolioLid = (W: number, board: FlipTopFolioBoard) => W / 2 - board.full + board.fit / 2;

/** How much of a corner's radius a flap leaning by `angle` (radians) takes along the edge it leans from. */
const corner = (angle: number) => Math.cos(angle) - Math.tan(angle) * (1 - Math.sin(angle));

/**
 * Pacdora's own sizing of every part, in Manufacture millimetres: exact on the five reference sizes
 * (L 180 to 260, W 302 and 350, H 45 to 90) and the 21 stocks. The two angles and the three 15 mm and 7.5 mm
 * radii were the same on all of them. On a box far smaller than those the wings and tuck flaps would not hold
 * such corners: there they are made to fit, by limits of ours that none of the references reaches.
 */
export function flipTopFolioRules(L: number, W: number, H: number, board: FlipTopFolioBoard): FlipTopFolioRules {
    const { t, end, slot } = board, thick = t > 2 + EPS;
    const gap = Math.max(t <= .5 ? 2 : 3, thick ? Math.min(board.fit, 6) : t > 1.5 ? t + 1 : 0);
    // One slot a wall below a width of 120, two from there, three from 350: one at 80 to 119, two at 120 to 349, three at
    // 350 to 800 (read on Pacdora's drawing on 2026-12-24 at 30 widths; a count that grew with the width drew five at
    // 602, where Pacdora has three).
    const slots = W >= 350 - EPS ? 3 : W >= 120 - EPS ? 2 : 1;
    // A slot is a fifth or a seventh of the width, to the nearest millimetre (70 at 349, 79 at 550); a lone slot two
    // fifths (48 at 119, 32 at 80).
    const slotLength = slots === 1 ? 2 * Math.floor(W / 5 + 0.5 + EPS) : Math.floor(W / (2 * slots + 1) + 0.5 + EPS);
    // A lid flap is as deep as the box is high, less the board; never deeper than half the width (60 at W 120, 50 at W 100, H 62).
    // Down to the half millimetre: 84 at 85.72 and 83.5 at 85.4 high in 1.5 mm board (29 December 2026).
    const flap = Math.floor(2 * Math.min(H - t, W / 2) + 1e-6) / 2;
    const lid = flipTopFolioLid(W, board), across = L - 2 * slot;
    // Ours: the two leaning ends of a wing take no more than nine tenths of the lid's depth, a tuck flap's six tenths of the length
    // (never reached while the height is no more than the length, as Pacdora keeps it).
    const wingAngle = Math.min(20, Math.atan(.45 * lid / flap) / DEG), a = wingAngle * DEG;
    const tuckAngle = Math.min(15, Math.atan(.3 * L / flap) / DEG), a1 = tuckAngle * DEG;
    // One radius for the corners of the wings and of the tuck flaps, read on Pacdora's drawing at 30 sizes on E-flute and
    // 350 g white: 15 mm, or a tenth of the lid's depth to the whole millimetre (14 at 280 and 290 wide, 12 at 250.9 and 13 at 251 in
    // 1.5 mm board, 12 at 251 in 1.4; 29 December 2026),
    // half the flap on a low box, and a quarter of what the wing's two leaning ends leave of the lid (5.11 at W 130, 10.6 at H 150).
    const radius = Math.max(0, Math.min(15, whole(lid / 10), flap / 2, (lid - 2 * flap * Math.tan(a)) / 4));
    const tuckRoom = (across / 2 - t - (flap + t / 2) * Math.tan(a1)) / corner(a1);
    // Pacdora keeps the thumb cut 7.5 mm down to a width of 40, where the lid is 19.8 deep. Ours: never past half the lid.
    const thumb = Math.max(0, Math.min(7.5, across / 8, lid / 2));
    return {
        // Two heights, the rim and the tab: as long as the doubled wall is wide. Never past the middle of the wall.
        cornerFlap: Math.min(2 * H + slot + board.tab, W / 2 - t),
        gap, gapRadius: Math.min(end, gap / 2),
        // Middle to middle, slots are two slot lengths apart.
        slots, pitch: 2 * Math.max(1, slotLength),
        step: thick ? board.fit / 2 : tenth(t),
        flap,
        wingAngle, wingRadius: radius,
        // A quarter of what the tuck flap's two leaning ends leave of the length: 2.57 at 21 x 60 x 20.6 (29 December 2026).
        tuckAngle, tuckRadius: Math.max(0, Math.min(radius, (L - 2 * flap * Math.tan(a1)) / 4, .8 * tuckRoom, .8 * flap / (1 - Math.sin(a1)))),
        root: Math.min(slot - end, thick ? board.fit / 2 : t >= 1.5 - EPS ? 1 : .75),
        thumbDepth: thumb, thumbRadius: thumb,
    };
}

/**
 * How far the corners and leans of the wings and tuck flaps can go on a flap `flap` deep, for the Details panel:
 * the two leaning ends of a wing leave a straight edge between their corners, and so do the two sides of a tuck flap.
 */
export function flipTopFolioFit(L: number, W: number, board: FlipTopFolioBoard, flap: number) {
    const { t } = board, lid = flipTopFolioLid(W, board), across = L - 2 * board.slot;
    const steepest = (room: number, most: number) => Math.max(0, Math.min(most, Math.atan(.45 * room / flap) / DEG));
    return {
        lid, across,
        wingSteepest: steepest(lid, 35),
        tuckSteepest: steepest(across, 30),
        wingRadius: (angle: number) => Math.max(0, Math.min((lid - t - 2 * flap * Math.tan(angle * DEG)) / (2 * corner(angle * DEG)), flap / 2)),
        tuckRadius: (angle: number) => Math.max(0, Math.min((across / 2 - t - (flap + t / 2) * Math.tan(angle * DEG)) / corner(angle * DEG), .9 * flap / (1 - Math.sin(angle * DEG)))),
    };
}

/** A straight cut, or an arc about `c` from one angle to another (degrees). */
export type Seg = { a: Pt; b: Pt; c?: Pt; r?: number; from?: number; to?: number };

const at = (c: Pt, r: number, deg: number): Pt => ({ x: c.x + r * Math.cos(deg * DEG), y: c.y + r * Math.sin(deg * DEG) });

/** A run of cuts, each starting where the last ended. */
class Trace {
    readonly segs: Seg[] = [];
    constructor(public cur: Pt) {}
    to(x: number, y: number) {
        const b = { x, y };
        if (Math.hypot(b.x - this.cur.x, b.y - this.cur.y) > 1e-9) this.segs.push({ a: this.cur, b });
        this.cur = b;
        return this;
    }
    /** An arc that starts at the current point. Without a radius it is the corner itself. */
    arc(cx: number, cy: number, r: number, from: number, to: number) {
        if (r < 1e-9) return this.to(cx, cy);
        const c = { x: cx, y: cy };
        const b = at(c, r, to);
        this.segs.push({ a: this.cur, b, c, r, from, to });
        this.cur = b;
        return this;
    }
    /** Another run after this one: joined to it by a straight cut where the two do not meet. */
    add(segs: Seg[]) {
        if (segs.length) this.to(segs[0].a.x, segs[0].a.y);
        for (const s of segs) {
            if (s.c) this.segs.push({ ...s, a: this.cur });
            else this.to(s.b.x, s.b.y);
            this.cur = s.b;
        }
        return this;
    }
}

/** Points along a run, arcs within 0.0005 mm of their chords. The first point is left out. */
function sample(segs: Seg[]): Pt[] {
    const out: Pt[] = [];
    for (const s of segs) {
        if (s.c) {
            const sweep = (s.to! - s.from!) * DEG;
            const n = Math.max(8, Math.ceil(Math.abs(sweep) / Math.sqrt(8 * .0005 / s.r!)));
            for (let i = 1; i < n; i++) out.push(at(s.c, s.r!, s.from! + (s.to! - s.from!) * i / n));
        }
        out.push(s.b);
    }
    return out;
}

/** A run the other way round. */
const back = (segs: Seg[]): Seg[] => [...segs].reverse().map(s => (s.c ? { ...s, a: s.b, b: s.a, from: s.to, to: s.from } : { a: s.b, b: s.a }));

/**
 * The print edge: a run of cuts moved out by `b`. A line moves along its normal and meets the next
 * one where the two cross, a line that the crossings leave no room for drops out, a corner sharper
 * than a mitre limit of 4 is cut off square, and a rounded corner becomes two quadratic curves on
 * the wider arc, as in Pacdora's export. The run goes anticlockwise on screen (y down).
 */
function grow(segs: Seg[], b: number): Pt[] {
    type Line = { a: Pt; b: Pt; d: Pt };
    type Curve = Seg & { trimStart?: Line; trimEnd?: Line };
    const moved: (Line | Curve)[] = segs.map(s => {
        if (s.c) return { ...s };
        const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
        const d = { x: (s.b.x - s.a.x) / len, y: (s.b.y - s.a.y) / len };
        return { a: { x: s.a.x - d.y * b, y: s.a.y + d.x * b }, b: { x: s.b.x - d.y * b, y: s.b.y + d.x * b }, d };
    });
    const isLine = (e: Line | Curve): e is Line => 'd' in e;
    const cross = (p: Line, q: Line): Pt | null => {
        const c = p.d.x * q.d.y - p.d.y * q.d.x;
        if (Math.abs(c) < 1e-9) return null;
        const u = ((q.a.x - p.a.x) * q.d.y - (q.a.y - p.a.y) * q.d.x) / c;
        return { x: p.a.x + u * p.d.x, y: p.a.y + u * p.d.y };
    };
    const along = (l: Line, from: Pt, to: Pt) => (to.x - from.x) * l.d.x + (to.y - from.y) * l.d.y;
    // A short line turns round once its neighbours have moved out past it: it is gone, and they meet
    // each other. A rounded corner beside it is then cut where the other line crosses its curve.
    for (let i = 0; i < moved.length; i++) {
        const n = moved.length, prev = moved[(i + n - 1) % n], cur = moved[i], next = moved[(i + 1) % n];
        if (!isLine(cur)) continue;
        const from = isLine(prev) ? cross(prev, cur) : cur.a, to = isLine(next) ? cross(cur, next) : cur.b;
        if (!from || !to || (!isLine(prev) && !isLine(next)) || along(cur, from, to) >= 0) continue;
        if (!isLine(prev)) prev.trimEnd = next as Line;
        if (!isLine(next)) next.trimStart = prev as Line;
        moved.splice(i, 1);
        i = Math.max(-1, i - 2);
    }
    /** A rounded corner as two quadratic curves, each over half the sweep, their middle points on the tangents. */
    const curve = (s: Curve): Pt[] => {
        const R = s.r! + b, mid = (s.to! - s.from!) / 2;
        const points = [at(s.c!, R, s.from!)];
        for (const start of [s.from!, s.from! + mid]) {
            const p0 = at(s.c!, R, start), p1 = at(s.c!, R / Math.cos(mid / 2 * DEG), start + mid / 2), p2 = at(s.c!, R, start + mid);
            for (let k = 1; k <= 64; k++) {
                const u = k / 64, v = 1 - u;
                points.push({ x: v * v * p0.x + 2 * u * v * p1.x + u * u * p2.x, y: v * v * p0.y + 2 * u * v * p1.y + u * u * p2.y });
            }
        }
        const side = (l: Line, p: Pt) => (p.x - l.a.x) * l.d.y - (p.y - l.a.y) * l.d.x;
        const cut = (l: Line, i: number): Pt => {
            const u = side(l, points[i]) / (side(l, points[i]) - side(l, points[i + 1]));
            return { x: points[i].x + u * (points[i + 1].x - points[i].x), y: points[i].y + u * (points[i + 1].y - points[i].y) };
        };
        const crossing = (l: Line, i: number) => side(l, points[i]) * side(l, points[i + 1]) <= 0;
        let first = 0, last = points.length - 1, head: Pt[] = [], tail: Pt[] = [];
        if (s.trimStart) {
            const i = points.findIndex((_, k) => k < points.length - 1 && crossing(s.trimStart!, k));
            if (i >= 0) { head = [cut(s.trimStart, i)]; first = i + 1; }
        }
        if (s.trimEnd) {
            for (let i = points.length - 2; i >= first; i--) {
                if (crossing(s.trimEnd, i)) { tail = [cut(s.trimEnd, i)]; last = i; break; }
            }
        }
        return [...head, ...points.slice(first, last + 1), ...tail];
    };
    const out: Pt[] = [];
    for (let i = 0; i < moved.length; i++) {
        const s = moved[i], next = moved[(i + 1) % moved.length];
        if (!isLine(s)) {
            // The curve's first point is the end of the line before it, unless that line was cut by the curve.
            out.push(...curve(s).slice(s.trimStart ? 0 : 1));
            continue;
        }
        if (!isLine(next)) {
            if (!next.trimStart) out.push(s.b);
            continue;
        }
        const turn = s.d.x * next.d.y - s.d.y * next.d.x, cos = s.d.x * next.d.x + s.d.y * next.d.y;
        const meet = cross(s, next);
        if (!meet) { out.push(s.b); continue; }
        // A right turn (in these coordinates) is an outside corner. Its mitre is 1 / sin(half the corner).
        if (turn < 0 && Math.sqrt(2 / (1 + cos)) > 4) out.push(s.b, next.a);
        else out.push(meet);
    }
    return out;
}

export type FlipTopFolioEnd = 'top' | 'bottom';
export type FlipTopFolioSide = 'left' | 'right';

export type FlipTopFolioDrawing = {
    width: number;
    height: number;
    bleedMm: number;
    board: FlipTopFolioBoard;
    rules: FlipTopFolioRules;
    /** The outline, then on flute the slots: closed. */
    cut: Pt[][];
    /** The two thumb cuts, then on paperboard the slots, cut on three sides: open lines. */
    openCut: Pt[][];
    /** Crease lines [x1, y1, x2, y2], named. */
    scores: Record<string, [number, number, number, number]>;
    /** One closed polygon per piece of board between creases. Paperboard: an inner wall's tabs are faces of their own. */
    faces: Record<string, Pt[]>;
    /** Where each tab of an inner wall starts: no crease, the line the 3D view bends a paperboard tab on. */
    tabRoots: Record<string, [number, number, number, number]>;
    /** The slots of each base crease as [from, to] down the sheet. */
    slots: [number, number][];
    /** The print edge at `bleedMm`, and at any other bleed. */
    bleed: Pt[];
    printEdge: (bleed: number) => Pt[];
    /** The upright lines the drawing is built on, left half: tab ends, wall edge, the wall's creases, flap end, base crease, flap crease, lid side. */
    x: { tab: number; wall: number; roll: number; side: number; flap: number; base: number; end: number; lid: number; wing: number; middle: number };
    /** The levels, upper half: tuck crease, top of the lid's sides, lid crease, top of the end strip, flap's lower edge, base crease. */
    y: { tuck: number; lidTop: number; lid: number; strip: number; flapFoot: number; base: number };
    /** Corner points the Details panel's numbers are drawn at, upper left quarter. */
    marks: { notch: Pt; tuckCorner: Pt; tuckSide: Pt; wingCorner: Pt; wingFoot: Pt; wingEdge: [Pt, Pt]; root: Pt };
};

export function flipTopFolioDrawing(L: number, W: number, H: number, board: FlipTopFolioBoard, rules = flipTopFolioRules(L, W, H, board)): FlipTopFolioDrawing {
    const { t, flute, end: e, slot: m } = board;
    const { cornerFlap: CF, gap: NY, gapRadius: R, step: SX, flap, root: R1 } = rules;

    /* Across, left half: [tab][inner wall][rim, on flute][side wall] | base crease. */
    const tab = board.tab + 1.5 * e, inner = H - 1.5 * e;
    const wall = tab + inner + (flute ? m : 0) + H;
    // The base crease is as far in as the wider of the doubled wall and the corner flap.
    const xB = Math.max(wall, CF - e);
    const xTab = xB - wall, xW = xTab + tab, xC1 = xB - H, xC2 = xC1 - m;
    const xE = xB + e, xF = xE - CF, xL = xB + m;
    const width = 2 * xB + L, cx = width / 2;

    /* Down, upper half: tuck flap, lid, end strip | base crease. */
    const lid = flipTopFolioLid(W, board);
    const yT = flap, yL = yT + lid, yB = yL + H, yS = yL + R1;
    const height = 2 * yB + W;

    /* The slots, and the tabs that go into them: half the pitch long, set about the middle of the wall. */
    const length = rules.pitch / 2, first = (W - (2 * rules.slots - 1) * length) / 2;
    const slots = Array.from({ length: rules.slots }, (_, i): [number, number] => [yB + first + i * rules.pitch, yB + first + i * rules.pitch + length]);

    /* A tuck flap: its sides lean in from a point half a board inside the lid's corner, its corners are round. */
    const a1 = rules.tuckAngle, tan1 = Math.tan(a1 * DEG), r1 = rules.tuckRadius;
    const xV = xL + t / 2, yV = yT + t / 2;
    const tuckX = xV + (yV - r1 + r1 * Math.sin(a1 * DEG)) * tan1 + r1 * Math.cos(a1 * DEG);
    // The notch between the tuck flap and the lid's side: the flap's side goes on to the point, the lid's side leaves it at the same lean.
    const creaseEnd = { x: xV + t / 2 * tan1, y: yT }, lidTop = yV + t / 2 * tan1;

    /* A wing: both ends lean in, the lower one runs out on the round at the foot of the lid's crease. */
    const a = rules.wingAngle, tan = Math.tan(a * DEG), sin = Math.sin(a * DEG), cos = Math.cos(a * DEG), r = rules.wingRadius;
    const xO = xL - flap, xc = xO + r, xt = xc - r * sin;
    const top = { x: xt, y: lidTop + (xL - xt) * tan };
    const foot = { x: xL - R1 + R1 * sin, y: yL - R1 * cos };
    const low = { x: xt, y: foot.y - (foot.x - xt) * tan };
    const yc1 = top.y + r * cos, yc2 = low.y - r * cos;

    /* The upper left quarter of the outline, from the middle of the top edge round to the start of the wall's outer edge. */
    const quarterCut = new Trace({ x: cx, y: 0 })
        .to(tuckX, 0).arc(tuckX, r1, r1, 270, 180 + a1)
        .to(creaseEnd.x, creaseEnd.y).to(xV, yV).to(xL, lidTop)
        .to(top.x, top.y).arc(xc, yc1, r, 270 - a, 180)
        .to(xO, yc2).arc(xc, yc2, r, 180, 90 + a)
        .to(foot.x, foot.y).arc(xL - R1, yL, R1, 270 + a, 450)
        .to(xF, yS).to(xF, yB - NY).to(xE - R, yB - NY)
        .arc(xE - R, yB - NY + R, R, 270, 360).to(xE, yB - R).arc(xE - R, yB - R, R, 0, 90)
        .to(xC1, yB).to(xC2, yB + SX).to(xW, yB + SX).segs;
    /* The wall's outer edge with its tabs, between two levels. */
    const wallEdge = (from: number, to: number) => {
        const trace = new Trace({ x: xW, y: from });
        for (const [y0, y1] of slots) trace.to(xW, y0).to(xTab, y0 + board.slant).to(xTab, y1 - board.slant).to(xW, y1);
        return trace.to(xW, to).segs;
    };

    /* The print: the same run, simpler. The flap's side and the wing's upper end meet without the notch, the wing's lower end runs on to the strip. */
    const meetX = (xV + (yV - lidTop) * tan1 - xL * tan * tan1) / (1 - tan * tan1);
    const quarterPrint = new Trace({ x: cx, y: 0 })
        .to(tuckX, 0).arc(tuckX, r1, r1, 270, 180 + a1)
        .to(meetX, lidTop + (xL - meetX) * tan)
        .to(top.x, top.y).arc(xc, yc1, r, 270 - a, 180)
        .to(xO, yc2).arc(xc, yc2, r, 180, 90 + a)
        .to(foot.x + (yS - foot.y) / tan, yS)
        .to(xF, yS);
    // The gap under the corner flap is printed over: along the flap's foot to the wall's edge when the flap is the
    // longer one, down the flap's end to the wall's end when the wall is.
    const flapLonger = xF < xW - EPS;
    if (flapLonger) quarterPrint.to(xF, yB - NY).to(xW, yB - NY);
    else quarterPrint.to(xF, yB + SX).to(xW, yB + SX);
    const printFrom = flapLonger ? yB - NY : yB + SX;

    /* All four quarters: mirrored left to right and top to bottom, joined anticlockwise on screen. */
    const flipped = (segs: Seg[], fx: boolean, fy: boolean): Seg[] => segs.map(s => {
        const p = (q: Pt): Pt => ({ x: fx ? width - q.x : q.x, y: fy ? height - q.y : q.y });
        const angle = (deg: number) => (fy ? -1 : 1) * (fx ? 180 - deg : deg);
        return s.c ? { a: p(s.a), b: p(s.b), c: p(s.c), r: s.r, from: angle(s.from!), to: angle(s.to!) } : { a: p(s.a), b: p(s.b) };
    });
    const around = (part: Seg[], edge: Seg[]) => new Trace({ x: cx, y: 0 })
        .add(part).add(edge).add(back(flipped(part, false, true)))
        .add(flipped(part, true, true)).add(back(flipped(edge, true, false))).add(back(flipped(part, true, false))).segs;
    const outline = around(quarterCut, wallEdge(yB + SX, yB + W - SX));
    const print = around(quarterPrint.segs, wallEdge(printFrom, height - printFrom));

    /* The thumb cuts: straight in from the crease, then round. With the depth its radius it is a half circle. */
    const d3 = Math.max(rules.thumbDepth, rules.thumbRadius), r3 = rules.thumbRadius;
    const thumb = new Trace({ x: cx - r3, y: yT }).to(cx - r3, yT + d3 - r3).arc(cx, yT + d3 - r3, r3, 180, 0).to(cx + r3, yT).segs;

    const points = (segs: Seg[]) => [segs[0].a, ...sample(segs)];
    const mirror = (list: Pt[], fx: boolean, fy: boolean): Pt[] => list.map(p => ({ x: fx ? width - p.x : p.x, y: fy ? height - p.y : p.y }));
    const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    const ends: [FlipTopFolioEnd, boolean][] = [['top', false], ['bottom', true]];
    const sides: [FlipTopFolioSide, boolean][] = [['left', false], ['right', true]];

    const cut: Pt[][] = [sample(outline)];
    const openCut: Pt[][] = ends.map(([, fy]) => mirror(points(thumb), false, fy));
    for (const [, fx] of sides) {
        for (const [y0, y1] of slots) {
            // Flute: the slot is cut out. Paperboard: cut on three sides, its tongue stays on the wall.
            if (flute) cut.push(mirror(rect(xB, y0, xL, y1), fx, false));
            else openCut.push(mirror([{ x: xB - board.slit, y: y0 }, { x: xL, y: y0 }, { x: xL, y: y1 }, { x: xB - board.slit, y: y1 }], fx, false));
        }
    }

    /* Creases. */
    const scores: Record<string, [number, number, number, number]> = {};
    const score = (id: string, x0: number, y0: number, x1: number, y1: number, fx = false, fy = false) => {
        const [p, q] = mirror([{ x: x0, y: y0 }, { x: x1, y: y1 }], fx, fy);
        scores[id] = [p.x, p.y, q.x, q.y];
    };
    const stops = [yB, ...slots.flat(), yB + W];
    for (const [side, fx] of sides) {
        // The base crease stops at each slot.
        for (let i = 0; i < stops.length; i += 2) score(`base-${side}-${i / 2 + 1}`, xB, stops[i], xB, stops[i + 1], fx);
        score(`side-${side}`, xC1, yB, xC1, yB + W, fx);
        if (flute) score(`roll-${side}`, xC2, yB + SX, xC2, yB + W - SX, fx);
        for (const [end, fy] of ends) {
            score(`corner-${end}-${side}`, xE, yS, xE, yB - NY + R, fx, fy);
            score(`wing-${end}-${side}`, xL, lidTop, xL, yL, fx, fy);
            score(`tuck-${end}-${side}`, creaseEnd.x, yT, cx - r3, yT, fx, fy);
        }
    }
    for (const [end, fy] of ends) {
        score(`thumb-${end}`, cx - r3, yT, cx + r3, yT, false, fy);
        score(`lid-${end}`, xL, yL, width - xL, yL, false, fy);
        score(`end-${end}`, xE - R, yB, width - xE + R, yB, false, fy);
    }

    /* Faces. */
    const faces: Record<string, Pt[]> = {};
    const base = new Trace({ x: xB, y: yB });
    for (const [y0, y1] of slots) base.to(xB, y0).to(xL, y0).to(xL, y1).to(xB, y1);
    base.to(xB, yB + W);
    faces.base = [...points(base.segs), ...mirror(points(base.segs), true, false).reverse()];

    const stripHalf = points(new Trace({ x: xE - R, y: yB }).arc(xE - R, yB - R, R, 90, 0).to(xE, yS).to(xL - R1, yS).arc(xL - R1, yL, R1, 90, 0).segs);
    const strip = [...stripHalf, ...mirror(stripHalf, true, false).reverse()];
    const flapFace = points(new Trace({ x: xF, y: yS }).to(xE, yS).to(xE, yB - NY + R).arc(xE - R, yB - NY + R, R, 0, -90).to(xF, yB - NY).segs);
    const lidHalf = [{ x: cx - r3, y: yT }, { x: creaseEnd.x, y: yT }, { x: xV, y: yV }, { x: xL, y: lidTop }, { x: xL, y: yL }];
    const lidFace = [...mirror(points(thumb), true, false), ...lidHalf, ...mirror(lidHalf, true, false).reverse()];
    const tuckHalf = points(new Trace({ x: cx, y: 0 }).to(tuckX, 0).arc(tuckX, r1, r1, 270, 180 + a1).to(creaseEnd.x, yT).segs);
    const tuck = [...tuckHalf, ...mirror(tuckHalf, true, false).reverse()];
    const wing = points(new Trace({ x: xL, y: lidTop })
        .to(top.x, top.y).arc(xc, yc1, r, 270 - a, 180).to(xO, yc2).arc(xc, yc2, r, 180, 90 + a)
        .to(foot.x, foot.y).arc(xL - R1, yL, R1, 270 + a, 360).segs);
    // Paperboard: the tongues of the slots stay on the side wall, past its crease.
    const sideWall = new Trace({ x: xC1, y: yB }).to(xB, yB);
    if (!flute) for (const [y0, y1] of slots) sideWall.to(xB, y0).to(xL, y0).to(xL, y1).to(xB, y1);
    sideWall.to(xB, yB + W).to(xC1, yB + W);
    const innerWall = points(new Trace({ x: xC2, y: yB + SX }).add(wallEdge(yB + SX, yB + W - SX)).to(xC2, yB + W - SX).segs);
    const tabRoots: Record<string, [number, number, number, number]> = {};

    for (const [end, fy] of ends) {
        faces[`end-${end}`] = mirror(strip, false, fy);
        faces[`lid-${end}`] = mirror(lidFace, false, fy);
        faces[`tuck-${end}`] = mirror(tuck, false, fy);
        faces[`thumb-${end}`] = mirror(points(thumb), false, fy);
        for (const [side, fx] of sides) {
            faces[`corner-${end}-${side}`] = mirror(flapFace, fx, fy);
            faces[`wing-${end}-${side}`] = mirror(wing, fx, fy);
        }
    }
    for (const [side, fx] of sides) {
        faces[`side-${side}`] = mirror(points(sideWall.segs), fx, false);
        if (flute) {
            faces[`side-${side}-roll`] = mirror([{ x: xC2, y: yB + SX }, { x: xC1, y: yB }, { x: xC1, y: yB + W }, { x: xC2, y: yB + W - SX }], fx, false);
            faces[`side-${side}-inner`] = mirror(innerWall, fx, false);
        } else {
            // One crease: the slanted ends of the wall belong to its inner half. Its tabs are bent into the slots.
            faces[`side-${side}-inner`] = mirror([{ x: xC1, y: yB }, { x: xC2, y: yB + SX }, { x: xW, y: yB + SX }, { x: xW, y: yB + W - SX }, { x: xC2, y: yB + W - SX }, { x: xC1, y: yB + W }], fx, false);
            slots.forEach(([y0, y1], i) => {
                faces[`side-${side}-tab-${i + 1}`] = mirror([{ x: xW, y: y0 }, { x: xTab, y: y0 + board.slant }, { x: xTab, y: y1 - board.slant }, { x: xW, y: y1 }], fx, false);
                const [p, q] = mirror([{ x: xW, y: y0 }, { x: xW, y: y1 }], fx, false);
                tabRoots[`side-${side}-tab-${i + 1}`] = [p.x, p.y, q.x, q.y];
            });
        }
    }

    const printEdge = (b: number) => grow(print, b);
    return {
        width, height, bleedMm: board.bleedMm, board, rules,
        cut, openCut, scores, faces, tabRoots, slots,
        bleed: printEdge(board.bleedMm), printEdge,
        x: { tab: xTab, wall: xW, roll: xC2, side: xC1, flap: xF, base: xB, end: xE, lid: xL, wing: xO, middle: cx },
        y: { tuck: yT, lidTop, lid: yL, strip: yS, flapFoot: yB - NY, base: yB },
        marks: {
            notch: { x: xV, y: yV },
            tuckCorner: at({ x: tuckX, y: r1 }, r1, 225 + a1 / 2),
            tuckSide: { x: xV + (yV - yT / 3) * tan1, y: yT / 3 },
            wingCorner: at({ x: xc, y: yc2 }, r, 135 + a / 2),
            wingFoot: foot,
            wingEdge: [low, foot],
            root: at({ x: xL - R1, y: yL }, R1, 45),
        },
    };
}
