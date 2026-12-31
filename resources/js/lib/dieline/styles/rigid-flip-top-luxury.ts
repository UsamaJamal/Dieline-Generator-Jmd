import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect, round, signedArea, sizeToMm } from '../geometry';
import { printEdge } from '../printEdge';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { flipTop360130Info } from './rigidLuxuryInfo';
import { sheetGrid } from './sheetGrid';

/**
 * Flip top luxury rigid box, from Pacdora's 360130 (docs/pacdora-reverse-engineering/rigid-flip-top-luxury-360130.md):
 * a folding rigid box of eleven loose pieces. A one-piece cover (front wall, bottom, back, top and a front flap that
 * magnets hold to the front wall) and, at each end, a side wall whose wrap carries two square boards cut on their
 * diagonal, so that the box folds flat.
 *
 * Inputs are Pacdora's manufacture size: L across the two side walls, and the side wall's board, W × H.
 * Every piece is a formula in L, W, H and the board's thickness t; nothing is kept per size or per thickness.
 */

const TAN_35 = Math.tan((35 * Math.PI) / 180);
const TAN_10 = Math.tan((10 * Math.PI) / 180);
/**
 * On a low box the side wrap's two slanting cuts (beside the lining's turn-in and beside the wall's) stand steeper: their
 * run for each millimetre of rise is (H - 10 - t/2) / (10 - t/2), 1 at a height of 20, and 1 / tan 35° at most.
 * Read on Pacdora's drawing in 2 mm board at heights of 20, 21.5, 22, 22.5, 23 and 23.5 mm (runs of 13, 15.17, 15.89,
 * 16.61, 17.33 and 18.06 on a rise of 13; 11, 12.83, 14.06 and 15.28 on the other cut's 11), and 18.57 from 24 mm up
 * (range sweep, 24 December 2026); in 1 mm board (H - 10.5) / 9.5 at 22 mm, in 3 mm (H - 11.5) / 8.5 at 20, 21, 22 and 23 mm
 * (29 December 2026).
 */
const LOW_SIDE = 10;

/** The cover's wrap turns this far in over the board's edges (mm). */
const COVER_TURN = 20;
/** A side wall's wrap turns in a fifth of the wall's height, at most this far (mm). */
const SIDE_TURN_MAX = 25;
/** On a low box the side wrap's turn-in stays 10 mm: read at heights of 20 to 45 mm (range sweep, 24 December 2026). */
const SIDE_TURN_MIN = 10;
/** The side wrap's corners are cut 0.5 mm inside the line across two turn-ins (mm, along the edge). */
const CORNER_INSET = Math.SQRT1_2;
/** Magnets: their radius, and how far their centres are from the flap's edge and from the front wall's crease (mm). */
const MAGNET = { radius: 7.5, from: 30, sides: 96, pairFrom: 100 };
/** Print bleed round the papers (mm). */
const BLEED = 3;
/** To the nearest half millimetre, a quarter going up. */
const half = (value: number) => Math.floor(value * 2 + 0.5 + 1e-9) / 2;

export type FlipTopLuxurySizes = {
    L: number;
    W: number;
    H: number;
    board: number;
    /** The side of the square boards, cut on their diagonal. */
    square: number;
    /** The cover's board: its width, and its five faces from the flap's edge to the front wall's. */
    cover: { width: number; height: number; flap: number; top: number; spine: number; bottom: number; front: number };
    /** The magnets' centres are this far either side of the cover's middle. */
    magnetApart: number;
    /** A side wall's wrap: its turn-in, and how far its corner cut starts above the wall. */
    side: { turn: number; rise: number; width: number; height: number };
};

export function flipTopLuxurySizes(params: BoxParams): FlipTopLuxurySizes {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? sizeToMm(own, params) : t || 2;
    // Pacdora cuts every board but the walls to the half millimetre. The squares are smaller than the wall is high by
    // √2 times the board and 0.15 mm, that sum taken up to the quarter millimetre first (88 boards from 0.5 to 5 mm,
    // each quarter step read; the 0.15 and the √2 from wall heights that are not whole numbers).
    const square = half(H - Math.SQRT2 * (Math.ceil((board + 0.15) * 4 - 1e-6) / 4));
    // The cover's board: the length, the height and the width each with 1.5 mm and twice the board, to the nearest
    // half. The top is the bottom and 0.5 mm and the board to the nearest half; the front wall is the flap less
    // 0.5 mm and the board less 0.1 mm, that taken up to the half millimetre (steps between 0.58 and 0.61, 1.06 and 1.12,
    // 1.55 and 1.61 and at every tenth past a half after them; 60 boards between the round ones, 29 December 2026).
    const cover = {
        width: half(L + 1.5 + 2 * board),
        flap: half(H + 1.5 + 2 * board),
        top: half(W + 1.5 + 2 * board) + 0.5 + half(board),
        spine: half(H + 1.5 + 2 * board),
        bottom: half(W + 1.5 + 2 * board),
        front: half(H + 1.5 + 2 * board) - 0.5 - Math.ceil(2 * (board - 0.1) - 1e-6) / 2,
    };
    // A fifth of the height to the whole millimetre: 13 at a height of 63, 5 at 23 and 24, 4 at 22 (range sweep).
    const fifth = Math.floor(H / 5 + 0.5 + 1e-9);
    // And never over half the height: 9 at 18 high, the one height under 20 read (40 x 40 x 20 as Outer on 1 mm, 31 December 2026).
    const turn = Math.min(Math.max(SIDE_TURN_MIN, Math.min(fifth, SIDE_TURN_MAX)), H / 2);
    return {
        L, W, H, board, square,
        cover: { ...cover, height: cover.flap + cover.top + cover.spine + cover.bottom + cover.front },
        // A sixth of the length and 2.5 mm, to the half millimetre (45, 39 and 52.5 at 254, 220 and 300 mm; 169 at 1000). A box to
        // 100 mm long has one magnet, in the middle (90, 95 and 100 read, two at 105; 29 December 2026).
        magnetApart: L > MAGNET.pairFrom + 1e-9 ? Math.round((L + 2 * MAGNET.radius) / 3) / 2 : 0,
        side: { turn, rise: fifth, width: 2 * H + 2 * board + 2 * turn, height: W + 2 * H + 6 * board + 2 * turn },
    };
}

type Seg = { a: Pt; b: Pt };
/** One piece, from its cut outline's top left corner. */
type Sheet = { part: DesignPartKey; name: string; panels: Panel[]; cut: Pt[][]; slits: Seg[]; creases: Seg[]; bleed?: Pt[] };

const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });
const panelOf = (part: DesignPartKey, id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
    ...{ id, name, polygon, foldAngle: 0, side: 'outside', part },
    ...more,
});
/** Paper folded back over a board's edge. */
const turnIn = (part: DesignPartKey, id: string, name: string, polygon: Pt[], parentId: string, a: Pt, b: Pt): Panel =>
    panelOf(part, id, name, polygon, { hinge: hinge(a, b), parentId, foldAngle: 180, side: 'inside' });

/** On the lowest box two corners meet in one point: a side with no length has no direction. */
const withoutEmptySides = (points: Pt[]): Pt[] => points.filter((p, i) => {
    const q = points[(i + 1) % points.length];
    return Math.hypot(q.x - p.x, q.y - p.y) > 1e-9;
});

/** An outline of straight lines moved out by `by`, every corner to its exact point. */
function sharp(outline: Pt[], by: number): Pt[] {
    const n = outline.length;
    const area = outline.reduce((sum, p, i) => sum + p.x * outline[(i + 1) % n].y - outline[(i + 1) % n].x * p.y, 0);
    const way = area > 0 ? 1 : -1;
    const lines = outline.map((p, i) => {
        const q = outline[(i + 1) % n];
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        const [dx, dy] = [(q.x - p.x) / len, (q.y - p.y) / len];
        return { x: p.x + way * dy * by, y: p.y - way * dx * by, dx, dy };
    });
    return lines.map((line, i) => {
        const before = lines[(i + n - 1) % n];
        const cross = before.dx * line.dy - before.dy * line.dx;
        if (Math.abs(cross) < 1e-9) return pt(line.x, line.y);
        const u = ((line.x - before.x) * line.dy - (line.y - before.y) * line.dx) / cross;
        return pt(before.x + before.dx * u, before.y + before.dy * u);
    });
}

/**
 * An outline of straight lines grown by `by` as Pacdora draws the bleed: its corners sharp, and a notch narrower than
 * two bleeds closed (the base wrap of 360151 at 160 x 120 x 60 mm).
 */
export function grown(points: Pt[], by: number): Pt[] {
    const outline = withoutEmptySides(points), n = outline.length;
    const plain = sharp(outline, by);
    // Moved out, the foot of too narrow a notch runs backwards.
    const closes = outline.some((p, i) => {
        const [q, a, b] = [outline[(i + 1) % n], plain[i], plain[(i + 1) % n]];
        return (q.x - p.x) * (b.x - a.x) + (q.y - p.y) * (b.y - a.y) < -1e-9;
    });
    if (!closes) return plain;
    const rings = printEdge(outline.map((a, i) => ({ a, b: outline[(i + 1) % n] })), by);
    return rings.reduce<Pt[]>((best, ring) => (Math.abs(signedArea(ring)) > Math.abs(signedArea(best)) ? ring : best), []);
}

function circle(cx: number, cy: number): Pt[] {
    return Array.from({ length: MAGNET.sides }, (_, i) => {
        const a = (2 * Math.PI * i) / MAGNET.sides;
        return pt(cx + MAGNET.radius * Math.cos(a), cy + MAGNET.radius * Math.sin(a));
    });
}

/** A square board, cut in two on its diagonal. */
function squareBoard(part: DesignPartKey, name: string, { square: s }: FlipTopLuxurySizes): Sheet {
    const diagonal = seg(0, 0, s, s);
    return { part, name, cut: [rect(0, 0, s, s)], slits: [diagonal], creases: [], panels: [panelOf(part, part, name, rect(0, 0, s, s), { slits: [diagonal] })] };
}

/** A side wall's board. */
function wallBoard(part: DesignPartKey, name: string, { W, H }: FlipTopLuxurySizes): Sheet {
    return { part, name, cut: [rect(0, 0, H, W)], slits: [], creases: [], panels: [panelOf(part, part, name, rect(0, 0, H, W))] };
}

/** The cover's faces down the sheet, from `y`: [flap, top, spine, bottom, front, end]. */
const coverFaces = ({ cover }: FlipTopLuxurySizes, y = 0): number[] => {
    const ys = [y];
    for (const face of [cover.flap, cover.top, cover.spine, cover.bottom, cover.front]) ys.push(ys[ys.length - 1] + face);
    return ys;
};
const FACES = [['flap', 'Front Flap'], ['top', 'Top'], ['spine', 'Back'], ['bottom', 'Bottom'], ['front', 'Front Wall']] as const;

/**
 * The cover's five faces as panels, `x` wide from `left`, between the lines `ys`: the bottom stays, the back and
 * the front wall stand on it, the top lies on the back and the flap hangs from the top.
 */
function coverPanels(part: DesignPartKey, label: string, left: number, x: number, ys: number[], more: (face: string) => Partial<Panel> = () => ({})): Panel[] {
    const parents: Record<string, [parent: string, at: number] | undefined> = { flap: ['top', 1], top: ['spine', 2], spine: ['bottom', 3], bottom: undefined, front: ['bottom', 4] };
    return FACES.map(([face, name], i) => {
        const parent = parents[face];
        return panelOf(part, `${part}-${face}`, `${label} ${name}`, rect(left, ys[i], x, ys[i + 1] - ys[i]), {
            ...(parent ? { hinge: hinge(pt(left, ys[parent[1]]), pt(left + x, ys[parent[1]])), parentId: `${part}-${parent[0]}`, foldAngle: 90 } : {}),
            ...more(face),
        });
    });
}

/** The cover's board: five faces between four creases, with two magnets in the flap and two in the front wall. */
function coverBoard(s: FlipTopLuxurySizes): Sheet {
    const { cover, magnetApart } = s;
    const part = 'lid-board';
    const ys = coverFaces(s);
    const magnets = (y: number) => (magnetApart ? [-1, 1] : [0]).map((way) => circle(cover.width / 2 + way * magnetApart, y));
    // The magnets sit 30 mm in from the cover's two ends, on a box under 60 mm high half its height in (25 at 50, 15 at 30, 10 at 20).
    const magnetFrom = Math.min(MAGNET.from, s.H / 2);
    const holes: Record<string, Pt[][]> = { flap: magnets(magnetFrom), front: magnets(ys[4] + magnetFrom) };
    return {
        part,
        name: 'Hard board paper of cover box',
        // Pacdora draws a single magnet twice, one on the other: so does our cut.
        cut: [rect(0, 0, cover.width, cover.height), ...[holes.flap, holes.front].flatMap((h) => (h.length === 1 ? [h[0], h[0]] : h))],
        slits: [],
        creases: ys.slice(1, 5).map((y) => seg(0, y, cover.width, y)),
        panels: coverPanels(part, 'Cover board', 0, cover.width, ys, (face) => (holes[face] ? { holes: holes[face] } : {})),
    };
}

/** The cover's wrap: the board with a turn-in all round, its corners cut off. */
function coverWrap(s: FlipTopLuxurySizes): Sheet {
    const { cover, board: t } = s;
    const part = 'lid';
    const T = COVER_TURN;
    const [A, B] = [cover.width + 2 * T, cover.height + 2 * T];
    const c = 2 * (T - t);
    const ys = coverFaces(s, T);
    const [x0, x1] = [T, T + cover.width];
    const outline = [pt(0, c), pt(c, 0), pt(A - c, 0), pt(A, c), pt(A, B - c), pt(A - c, B), pt(c, B), pt(0, B - c)];
    const creases: Seg[] = [];
    // Round each face, then where the paper leaves the board's edge.
    for (let i = 0; i < 5; i++) creases.push(seg(x0, ys[i], x1, ys[i]), seg(x0, ys[i], x0, ys[i + 1]), seg(x1, ys[i], x1, ys[i + 1]));
    creases.push(seg(x0, ys[5], x1, ys[5]), seg(x0 - t, ys[0], x0 - t, ys[5]), seg(x1 + t, ys[0], x1 + t, ys[5]), seg(x0, ys[0] - t, x1, ys[0] - t), seg(x0, ys[5] + t, x1, ys[5] + t));

    const panels = coverPanels(part, 'Cover', x0, cover.width, ys);
    FACES.forEach(([face, name], i) => {
        const [a, b] = [ys[i], ys[i + 1]];
        // The corners are shared along the line from the board's corner to the middle of the cut.
        const first = i === 0 ? [pt(x0, a), pt(c / 2, c / 2), pt(0, c)] : [pt(x0, a), pt(0, a)];
        const last = i === 4 ? [pt(0, B - c), pt(c / 2, B - c / 2), pt(x0, b)] : [pt(0, b), pt(x0, b)];
        const left = turnIn(part, `${part}-turnin-${face}-left`, `${name} Turn-in left`, [...first, ...last], `${part}-${face}`, pt(x0, a), pt(x0, b));
        const flip = (q: Pt) => pt(A - q.x, q.y);
        panels.push(left, { ...left, id: `${part}-turnin-${face}-right`, name: `${name} Turn-in right`, polygon: left.polygon.map(flip).reverse(), hinge: hinge(flip(left.hinge!.a), flip(left.hinge!.b)) });
    });
    panels.push(
        turnIn(part, `${part}-turnin-flap`, 'Front Flap Turn-in', [pt(x0, T), pt(c / 2, c / 2), pt(c, 0), pt(A - c, 0), pt(A - c / 2, c / 2), pt(x1, T)], `${part}-flap`, pt(x0, T), pt(x1, T)),
        turnIn(part, `${part}-turnin-front`, 'Front Wall Turn-in', [pt(x0, B - T), pt(x1, B - T), pt(A - c / 2, B - c / 2), pt(A - c, B), pt(c, B), pt(c / 2, B - c / 2)], `${part}-front`, pt(x0, B - T), pt(x1, B - T)),
    );
    return { part, name: 'Outside - Wrapping paper of cover box', cut: [outline], slits: [], creases, bleed: grown(outline, BLEED), panels };
}

/** The paper inside the cover: the board less its thickness all round, creased either side of each of the board's creases. */
function coverLiner(s: FlipTopLuxurySizes): Sheet {
    const { cover, board: t } = s;
    const part = 'lid-liner';
    const [A, B] = [cover.width - 2 * t, cover.height - 2 * t];
    const ys = coverFaces(s, -t);
    const lines = [0, ...ys.slice(1, 5), B];
    const outline = rect(0, 0, A, B);
    return {
        part,
        name: 'Inside - Wrapping paper of cover box',
        cut: [outline],
        slits: [],
        creases: ys.slice(1, 5).flatMap((y) => [-1, 0, 1].map((way) => seg(0, y + way * t * Math.SQRT2, A, y + way * t * Math.SQRT2))),
        bleed: grown(outline, BLEED),
        panels: coverPanels(part, 'Cover lining', 0, A, lines),
    };
}

/** A side wall's wrap: the wall, a square at each end, the wall's lining beside it and the turn-ins round them. */
function sideWrap(part: 'left' | 'right', name: string, s: FlipTopLuxurySizes): Sheet {
    const { W, H, board: t, side } = s;
    const { turn: g, rise } = side;
    const h = t / 2;
    // The run of a slanting cut for each millimetre it rises: 35° from the edge, less on a low box.
    // Under 20 high the ten goes down with the turn-in, to half the height: 1 again at 18 (31 December 2026).
    const low = Math.min(LOW_SIDE, H / 2);
    const lean = Math.min(1 / TAN_35, Math.max(0, H - low - h) / (low - h));
    // Across: the lining's turn-in, the lining, the wall's top edge, the wall, its bottom edge, the turn-in under it.
    const [x0, x1, x2, x3, x4, x5] = [g, g + H, g + H + t, g + 2 * H + t, g + 2 * H + 2 * t, side.width];
    // Down: turn-in, edge, square, wall, square, edge, turn-in.
    const [y1, y2, y3] = [g, g + t, g + H + 2 * t];
    const [y4, y7] = [y3 + W + 2 * t, side.height];
    const corner = 2 * g - CORNER_INSET;
    const flip = (q: Pt) => pt(q.x, y7 - q.y);
    const both = (line: Seg): Seg[] => [line, { a: flip(line.a), b: flip(line.b) }];

    // The upper half of the outline, from the lining's turn-in round to the notch beside the wall.
    const P1 = pt(x0, y3 + h);
    const P2 = pt(x0, y3 + h - rise);
    const P3 = pt(x0 + H + t - rise, y2 + h);
    const P4 = pt(x1 - t, y2 + h);
    const P5 = pt(P4.x + P4.y * lean, 0);
    const P6 = pt(x5 - corner, 0);
    const P7 = pt(x5, corner);
    const notch = pt(x3 + h, y3 + h);
    const P8 = pt(x5, notch.y - (x5 - notch.x) * lean);
    const P9 = pt(x5, notch.y + (x5 - notch.x) * TAN_10);
    const upper = [P1, P2, P3, P4, P5, P6, P7, P8, notch, P9];
    const tip = pt(0, P1.y + g * TAN_10);
    const outline = [...upper, ...upper.map(flip).reverse(), flip(tip), tip];

    // Where the slanting cuts cross the lines they end on.
    const Q = pt(x2, P4.y - (x2 - P4.x) / lean);
    const flapStart = P4.x + (P4.y - y1) * lean;
    const K = pt(x5 - corner + y2, y2);
    const S = pt(notch.x + h / lean, y3);
    const creases: Seg[] = [
        seg(x2, y3, x3, y3), seg(x3, y3, x3, y4), seg(x3, y4, x2, y4), seg(x2, y4, x2, y3),
        ...both(seg(x2, y2, x3, y2)), ...both(seg(x3, y2, x3, y3)), ...both(seg(x2, y3, x2, y2)),
        ...both(seg(flapStart, y1, x3, y1)),
        ...both(seg(x4, y2, x4, notch.y - h * lean)),
        ...both(seg(x1, y3, x1, y2)),
        seg(x1, y4, x1, y3),
        ...both(seg(x0, y3, x1, y3)),
        seg(x0, y4 - h, x0, y3 + h),
        seg(x4, notch.y + h * TAN_10, x4, y7 - notch.y - h * TAN_10),
    ];

    const label = part === 'left' ? 'Left' : 'Right';
    const id = (key: string) => `${part}-${key}`;
    const wall = panelOf(part, id('wall'), `${label} Wall`, rect(x2, y3, H, y4 - y3));
    const square = panelOf(part, id('square-top'), `${label} Square top`, rect(x2, y2, H, y3 - y2), { hinge: hinge(pt(x2, y3), pt(x3, y3)), parentId: wall.id, foldAngle: 90 });
    const top = [
        square,
        turnIn(part, id('ear-top'), `${label} Square lining top`, [pt(x0, y3), P2, P3, P4, Q, pt(x2, y2), pt(x2, y3)], square.id, pt(x2, y2), pt(x2, y3)),
        turnIn(part, id('turnin-top'), `${label} Square Turn-in top`, [Q, P5, P6, K, pt(x3, y2), pt(x2, y2)], square.id, pt(x2, y2), pt(x3, y2)),
        turnIn(part, id('turnin-side-top'), `${label} Square Turn-in side top`, [pt(x3, y2), K, P7, P8, S, pt(x3, y3)], square.id, pt(x3, y2), pt(x3, y3)),
    ];
    const bottom = top.map((panel): Panel => ({
        ...panel,
        id: panel.id.replace(/top$/, 'bottom'),
        name: panel.name.replace(/top$/, 'bottom'),
        polygon: panel.polygon.map(flip).reverse(),
        hinge: hinge(flip(panel.hinge!.a), flip(panel.hinge!.b)),
        parentId: panel.parentId === wall.id ? wall.id : id('square-bottom'),
    }));
    const lining = turnIn(part, id('lining'), `${label} Wall lining`, rect(x0, y3, x2 - x0, y4 - y3), wall.id, pt(x2, y3), pt(x2, y4));
    const panels = [
        wall,
        ...top,
        ...bottom,
        lining,
        turnIn(part, id('turnin-lining'), `${label} Wall lining Turn-in`, [P1, tip, flip(tip), flip(P1)], lining.id, P1, flip(P1)),
        turnIn(part, id('turnin-foot'), `${label} Wall Turn-in`, [pt(x3, y3), S, notch, P9, flip(P9), flip(notch), flip(S), pt(x3, y4)], wall.id, pt(x3, y3), pt(x3, y4)),
    ];
    return { part, name, cut: [outline], slits: [], creases, bleed: grown(outline, BLEED), panels };
}

/** The eleven pieces, in Pacdora's order, each from its own cut corner. */
export function flipTopLuxurySheets(s: FlipTopLuxurySizes): Sheet[] {
    return [
        squareBoard('left-a-board', 'Left - Hard board paper side panel (square, piece 1)', s),
        squareBoard('left-b-board', 'Left - Hard board paper side panel (square, piece 2)', s),
        wallBoard('left-board', 'Left - Hard board paper side panel (rectangle)', s),
        sideWrap('left', 'Left - Wrapping paper side panel', s),
        squareBoard('right-a-board', 'Right - Hard board paper side panel (square, piece 1)', s),
        squareBoard('right-b-board', 'Right - Hard board paper side panel (square, piece 2)', s),
        wallBoard('right-board', 'Right - Hard board paper side panel (rectangle)', s),
        sideWrap('right', 'Right - Wrapping paper side panel', s),
        coverBoard(s),
        coverWrap(s),
        coverLiner(s),
    ];
}

export const FLIP_TOP_LUXURY_PARTS = ['left-a-board', 'left-b-board', 'left-board', 'left', 'right-a-board', 'right-b-board', 'right-board', 'right', 'lid-board', 'lid', 'lid-liner'] as const;

const n = (v: number) => String(round(v, 4));
const closedPath = (outline: Pt[], dx: number, dy: number) => outline.map((q, i) => `${i ? 'L' : 'M'}${n(q.x + dx)} ${n(q.y + dy)}`).join(' ') + ' Z';
const linePath = ({ a, b }: Seg, dx: number, dy: number) => `M${n(a.x + dx)} ${n(a.y + dy)} L${n(b.x + dx)} ${n(b.y + dy)}`;
/** A piece's lines as paths, moved by (dx, dy). */
const paths = (sheet: Sheet, dx = 0, dy = 0) => ({
    cutPath: [...sheet.cut.map((outline) => closedPath(outline, dx, dy)), ...sheet.slits.map((line) => linePath(line, dx, dy))].join(' '),
    creasePaths: sheet.creases.map((line) => linePath(line, dx, dy)),
    bleedPath: sheet.bleed ? closedPath(sheet.bleed, dx, dy) : '',
});

export function generateRigidFlipTopLuxury(params: BoxParams): DielineResult {
    const s = flipTopLuxurySizes(params);
    const { L, W, H, board, cover, square } = s;
    const sheets = flipTopLuxurySheets(s);
    const row = (from: number, to: number) => sheets.slice(from, to).map((sheet): [string, Panel[]] => [sheet.name, sheet.panels]);
    const { panels, labels } = sheetGrid([row(0, 4), row(4, 8), row(8, 11)]);
    // The narrow boards' long names have the room up to the next sheet.
    labels.forEach((label, i) => {
        const next = labels[i + 1];
        if (next && next.y === label.y) label.width = Math.max(label.width, next.x - label.x - 10);
    });
    const size = ({ length, width, depth }: { length: number; width: number; depth: number }) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const info = flipTop360130Info(L, W, H, board);
    const result = buildDielineResult(panels, {
        parts: [...FLIP_TOP_LUXURY_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: BLEED,
        sizes: { inner: size(info.inner), knife: size(info.knife), outer: size(info.outer), foldOffset: 0 },
    });
    // Every piece's own lines, as Pacdora draws them, set where the piece lies on the sheet.
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const placed = sheets.map((sheet) => {
        const at = bounds(result.panels.filter((panel) => panel.part === sheet.part).map((panel) => panel.polygon));
        partPaths[sheet.part] = paths(sheet);
        return paths(sheet, at.minX, at.minY);
    });
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: round(width, 2), height: round(height, 2), quantity: 1 });
    return {
        ...result,
        partPaths,
        dxfBleed: true,
        cutPath: placed.map((p) => p.cutPath).join(' '),
        creasePaths: placed.flatMap((p) => p.creasePaths),
        bleedPath: placed.map((p) => p.bleedPath).filter(Boolean).join(' '),
        chipboard: [
            ...(['left-a-board', 'left-b-board', 'right-a-board', 'right-b-board'] as const).map((part, i) => piece(part, `${i < 2 ? 'Left' : 'Right'} side square board ${(i % 2) + 1} (cut on its diagonal)`, square, square)),
            piece('left-board', 'Left side wall board', H, W),
            piece('right-board', 'Right side wall board', H, W),
            piece('lid-board', 'Cover board (one piece, V-grooved)', cover.width, cover.height),
        ],
    };
}
