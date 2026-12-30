import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bleedFor, jointTrim } from '../boardKind';
import { folderRoom } from '../flapSpecs';
import { arcPoints, pt, round, signedArea } from '../geometry';
import { tuckStep } from '../pacdoraSteps';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * Flat tuck end box with a heart on its front (Pacdora 110081): a long lid with a round end comes down over the front, and
 * the heart's two halves, folded up from the front, go through the lid's slot and hold it shut.
 *
 *                            ( lid, round end, slot )
 *             dust flap      [ top ]                  dust flap
 *   [glue][ front, heart ][side 1][ back ][side 2]
 *             dust flap      [ bottom + tuck ]        dust flap
 *
 * From Hassan's own .ai of its 230 × 10 × 310 mm Manufacture sheet in 350 g white, and the measurements of other sizes on
 * its canvas (docs/pacdora-reverse-engineering/heart-lock-110081.md). It has no Details panel there, so no size of a flap
 * can be set.
 */
const DEG = Math.PI / 180;
const half = (v: number) => Math.round(v * 2 + 1e-6) / 2;
const whole = (v: number) => Math.floor(v + 0.5 + 1e-6);

/**
 * Pacdora's 3D slider, stepped through on 110081: the front wraps round, the last side shuts on its glue flap, then the
 * bottom, the top dust flaps, the heart's halves turn out, and last the top with its lid. Pacdora stops with the lid
 * still off the front; here it shuts, and the halves spread over its slot.
 */
const STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.05], front: [0.02, 0.1], glue: [0.05, 0.12], 'side-2': [0.1, 0.2],
    'bottom-dust-1': [0.22, 0.36], 'bottom-dust-2': [0.22, 0.36], 'bottom-tuck': [0.34, 0.44], bottom: [0.38, 0.56],
    'top-dust-1': [0.57, 0.68], 'top-dust-2': [0.57, 0.68], 'heart-1': [0.68, 1], 'heart-2': [0.68, 1], top: [0.8, 0.88], lid: [0.84, 0.95],
};
/** Turned out square until the lid is down over them, then laid on it: outside the front and the lid. */
const HEART_LOCK: Partial<Panel> = { foldCurve: [{ at: 0.38, angle: -90 }, { at: 0.95, angle: -90 }], stackLayer: -2 };

const step05 = (v: number) => Math.round(v * 20 + 1e-9) / 20;

/** What follows the board, read at 0.2, 0.26, 0.27, 0.42, 0.46, 0.5, 0.55, 1, 1.5, 3 and 4 mm. */
function heartLockBoard(t: number, W: number) {
    /** From the back's crease to a dust flap's side. The round cut there takes half of it at most. */
    const beside = Math.min((W < 30 ? 2 : 3) + step05(t), half(W / 3));
    return {
        beside,
        /** What the last side is narrower by; the glue flap is a millimetre narrower still. */
        trim: jointTrim(t),
        slit: step05(t),
        /** How far the front's and the sides' ends stand back from the back's. */
        offset: Math.min(t, beside / 2),
        relief: Math.min(step05((t <= 0.5 ? 1.3 : 1.2) * t), beside / 2),
        gap: t <= 0.5 ? step05(0.6 * t) : t,
        drop: t <= 0.5 ? Math.round(1.5 * t * 20) / 20 : step05(t),
    };
}

/** The sizes that follow the box and are not entered, in mm. */
export function heartLockSizes(L: number, W: number, H: number, t: number) {
    /** The lid over the front: a straight part, then half an ellipse as wide as the box. */
    const dome = Math.min(half(H / 4), L / 2);
    const straight = whole(H / 6);
    const lid = straight + dome;
    /** Length of the heart's two creases. */
    const heart = Math.max(5, Math.min(60, Math.floor(lid / 3 + 1e-6), whole(L / 4 - 2.5)));
    /** Radius of the rounds the heart's cuts end in. */
    const round = Math.max(0.5, Math.min(1.5, whole(heart / 10) / 2));
    const spare = whole((lid - heart) / 2);
    const between = Math.min(10, L / 10);
    const tuck = Math.min(W, L < 60 ? 11 : L < 100 ? 13 : tuckStep(L));
    return {
        dome, straight, lid, heart, between, round,
        /** From the back's head down to the heart's creases, and from the top panel's far crease to the lid's slot. */
        heartTop: spare + 2 * round,
        slotFoot: spare + (lid < 62.5 ? 0 : 2 * t),
        slotLength: heart + 5 * t,
        slotWidth: between + 4 * t,
        slotRound: between < 10 ? Math.min(1, between / 5) : 2,
        tuck,
        lock: L < 65 ? 6 : L < 150 ? 8 : 11,
        /** Over the lid's crease: far enough to lie under the tuck, never under 13 mm. */
        dust: Math.max(13, Math.ceil((W + tuck) / 2 - 1e-6)),
    };
}

/** Pacdora rounds the corners here with a parabola, not a circle: `cut` is what it takes off both sides of the corner. */
function bend(points: Pt[], at: number, cut: number, n = 12): Pt[] {
    const [a, p, b] = [points[at - 1], points[at], points[at + 1]];
    const from = (q: Pt) => {
        const far = Math.hypot(q.x - p.x, q.y - p.y);
        const by = Math.min(cut, far) / far;
        return pt(p.x + (q.x - p.x) * by, p.y + (q.y - p.y) * by);
    };
    const [s, e] = [from(a), from(b)];
    const curve = Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n, v = 1 - u;
        return pt(v * v * s.x + 2 * v * u * p.x + u * u * e.x, v * v * s.y + 2 * v * u * p.y + u * u * e.y);
    });
    return [...points.slice(0, at), ...curve, ...points.slice(at + 1)];
}

/** Half the heart from its upper end round to its lower one, creased between them; `dir` -1 lies to the left of that crease. */
function halfHeart(h: number, dir: 1 | -1): Pt[] {
    // A round over the slanting top side of a square standing on its corner, three eighths of the crease in radius.
    const r = (3 * h) / 8;
    const chord = h / Math.SQRT2;
    const deep = Math.sqrt(r * r - (chord * chord) / 4) / Math.SQRT2;
    const c = pt(deep - h / 4, h / 4 + deep);
    const start = Math.atan2(-c.y, -c.x);
    const end = Math.atan2(h / 2 - c.y, -h / 2 - c.x);
    // Anticlockwise on the sheet, over the top and the left.
    const sweep = ((start - end) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const lobe = arcPoints(c, r, start, start - sweep, 48);
    return [pt(0, 0), ...lobe.slice(1, -1), pt(-h / 2, h / 2), pt(0, h)].map((p) => pt(-dir * p.x, p.y));
}

const same = { side: 'outside' as const };

/** Sheet frame: x 0 at the front's glue crease, y 0 on the top panel's crease at the back's head. */
export function heartLockPanels(params: BoxParams): Panel[] {
    const { L, W, D: H, t } = dims(params);
    const board = heartLockBoard(t, W);
    const z = heartLockSizes(L, W, H, t);
    const o = board.offset;
    const [head, foot] = [o, H - o];
    const x = { side1: L, back: L + W, side2: 2 * L + W };
    const end = x.side2 + W - board.trim;
    const glue = W - board.trim - 1;
    const taper = glue * Math.tan(15 * DEG);

    /* Dust flaps: x from the back's side of the wall, y up from their crease. A round cut at the back's corner bites into the wall. */
    const r = board.relief;
    const from = r ? -Math.asin(Math.min(1, o / r)) : 0;
    const bite = (a: number, b: number, n: number) => arcPoints(pt(r, o), r, a, b, n);
    const corner = r ? bite(from, -Math.PI, 16) : [pt(0, 0)];
    const start = r ? bite(from, from, 2)[0].x : 0;
    const [ax, axx, as] = [board.beside, board.beside + 1, board.beside + o];
    /** The step at the foot of a bottom dust flap's far side, and how high that foot is. */
    const step = W <= 30 ? 2 : 3;
    const heel = L < 65 ? 4 : L < 150 ? 6 : 9;
    const soft = W <= 30 ? 2 : Math.floor(z.dust / 4);
    const high = z.dust + o;
    const near = (() => {
        const away = Math.hypot(ax - r, as - o);
        const touch = r && away > r ? Math.max(from, Math.atan2(as - o, ax - r) - Math.acos(r / away)) : from;
        return [...(r ? bite(from, touch, 6) : [pt(0, 0)]), pt(ax, as)];
    })();
    const upper = (width: number, gap: number): Pt[] => {
        const n = near.length;
        const line = [...near, pt(axx, high), pt(width - gap, high), pt(width - gap, 0)];
        const cut = Math.min(soft, (width - gap - axx) / 2);
        return bend(bend(line, n + 1, cut), n, cut);
    };
    const lower = (width: number, gap: number): Pt[] => {
        const n = near.length;
        const line = [...near, pt(axx, high), pt(width - gap - step, high), pt(width - gap - step, heel + step), pt(width - gap, heel), pt(width - gap, 0)];
        return bend(line, n + 1, soft);
    };

    /* The lid, its slot. */
    const top = -W - t;
    const joint = top - z.straight;
    const [l, m] = [x.back, x.back + L / 2];
    const dome = Array.from({ length: 121 }, (_, i) => pt(m - (L / 2) * Math.cos((Math.PI * i) / 120), joint - z.dome * Math.sin((Math.PI * i) / 120)));
    const slotY = top - z.slotFoot;
    let slot = [pt(m, slotY), pt(m + z.slotWidth / 2, slotY), pt(m + z.slotWidth / 2, slotY - z.slotLength), pt(m - z.slotWidth / 2, slotY - z.slotLength), pt(m - z.slotWidth / 2, slotY), pt(m, slotY)];
    for (const i of [4, 3, 2, 1]) slot = bend(slot, i, z.slotRound);

    /* The bottom and its tuck: the shoulders are a cut, the crease between them lies a little higher. */
    const nick = Math.min(board.slit, board.drop);
    const edge = H + W;
    const fold = edge - board.drop;
    const shoulder = [pt(l, edge), pt(l + z.lock - nick, edge)];
    const lock = bend([pt(l + board.slit, edge), pt(l + z.lock, edge), pt(l + z.lock, fold)], 1, nick, 6);
    const mirror = (p: Pt) => pt(2 * m - p.x, p.y);
    const tuckEnd = edge + z.tuck - board.drop;
    const tuckSide = bend([pt(l + board.slit, edge), pt(l + board.slit, tuckEnd), pt(m, tuckEnd)], 1, Math.ceil(z.tuck / 2 - 1e-6)).slice(1, -1);
    const bottomEdge = [pt(l, H), shoulder[0], ...lock];
    const notches = [l + z.lock, x.side2 - z.lock].map((u) => hinge(pt(u, fold), pt(u, fold - board.slit)));
    const tuck = [...[...lock].reverse(), ...tuckSide];

    /* The heart: both halves turn on their crease, the strip between them stays in the front. */
    const heartY = z.heartTop;
    const wing = (dir: 1 | -1) => halfHeart(z.heart, dir).map((p) => pt(L / 2 + (dir * z.between) / 2 + p.x, heartY + p.y));
    const wings = [wing(-1), wing(1)];
    /** Both ends of a half's cut run into a round, clear of its crease. */
    const rounds = ([-1, 1] as const).flatMap((dir) => {
        const at = L / 2 + (dir * z.between) / 2;
        return [heartY - z.round, heartY + z.heart + z.round].flatMap((y) => {
            const arc = arcPoints(pt(at, y), z.round, -Math.PI / 2, dir < 0 ? Math.PI / 2 : -1.5 * Math.PI, 12);
            return arc.slice(1).map((b, i) => hinge(arc[i], b));
        });
    });

    const at = (points: Pt[], place: (p: Pt) => Pt) => points.map(place);
    const panels: Panel[] = [
        { id: 'back', name: 'Back', polygon: [pt(l, 0), pt(x.side2, 0), pt(x.side2, H), pt(l, H)], foldAngle: 0, ...same },
        {
            id: 'side-1', name: 'Side 1', ...same, hinge: hinge(pt(l, 0), pt(l, H)), parentId: 'back', foldAngle: 90,
            polygon: [pt(L, head), ...at(corner, (p) => pt(l - p.x, head - p.y)), ...at(corner, (p) => pt(l - p.x, foot + p.y)).reverse(), pt(L, foot)],
        },
        { id: 'front', name: 'Front', polygon: [pt(0, head), pt(L, head), pt(L, foot), pt(0, foot)], hinge: hinge(pt(L, head), pt(L, foot)), parentId: 'side-1', foldAngle: 90, ...same, holes: wings, slits: rounds },
        { id: 'glue', name: 'Glue Flap', polygon: [pt(0, head), pt(-glue, head + taper), pt(-glue, foot - taper), pt(0, foot)], hinge: hinge(pt(0, head), pt(0, foot)), parentId: 'front', foldAngle: 90, side: 'inside' },
        {
            id: 'side-2', name: 'Side 2', ...same, hinge: hinge(pt(x.side2, 0), pt(x.side2, H)), parentId: 'back', foldAngle: 90,
            polygon: [pt(end, head), ...at(corner, (p) => pt(x.side2 + p.x, head - p.y)), ...at(corner, (p) => pt(x.side2 + p.x, foot + p.y)).reverse(), pt(end, foot)],
        },
        { id: 'top', name: 'Top', polygon: [pt(l, 0), pt(l, top), pt(x.side2, top), pt(x.side2, 0)], hinge: hinge(pt(l, 0), pt(x.side2, 0)), parentId: 'back', foldAngle: 90, ...same },
        { id: 'lid', name: 'Lid', polygon: [pt(l, top), ...dome, pt(x.side2, top)], hinge: hinge(pt(l, top), pt(x.side2, top)), parentId: 'top', foldAngle: 90, ...same, holes: [slot.slice(1, -1)] },
        { id: 'bottom', name: 'Bottom', polygon: [...bottomEdge, ...at(bottomEdge, mirror).reverse()], hinge: hinge(pt(l, H), pt(x.side2, H)), parentId: 'back', foldAngle: 90, ...same, slits: notches },
        { id: 'bottom-tuck', name: 'Bottom Tuck Flap', polygon: [...tuck, ...at(tuck, mirror).reverse()], hinge: hinge(pt(l + z.lock, fold), pt(x.side2 - z.lock, fold)), parentId: 'bottom', foldAngle: 90, foldFollow: 'tuck-insert', tuckInsertionClearance: board.drop, tuckInsertionRelease: 0.01, side: 'inside' },
    ];
    ([-1, 1] as const).forEach((dir, i) => {
        const crease = L / 2 + (dir * z.between) / 2;
        panels.push({ id: `heart-${i + 1}`, name: `Heart, ${dir < 0 ? 'Left' : 'Right'} Half`, polygon: wings[i], hinge: hinge(pt(crease, heartY), pt(crease, heartY + z.heart)), parentId: 'front', foldAngle: 0, ...HEART_LOCK, ...same });
    });
    for (const [n, wall, width, gap, place] of [
        [1, 'side-1', W, board.gap, (u: number) => l - u], [2, 'side-2', W - board.trim, 0, (u: number) => x.side2 + u],
    ] as const) {
        const line = (y: number) => hinge(pt(place(start), y), pt(place(width - gap), y));
        panels.push(
            { id: `top-dust-${n}`, name: `Top Dust Flap ${n}`, polygon: at(upper(width, gap), (p) => pt(place(p.x), head - p.y)), hinge: line(head), parentId: wall, foldAngle: 90, side: 'inside' },
            { id: `bottom-dust-${n}`, name: `Bottom Dust Flap ${n}`, polygon: at(lower(width, gap), (p) => pt(place(p.x), foot + p.y)), hinge: line(foot), parentId: wall, foldAngle: 90, side: 'inside' },
        );
    }
    for (const p of panels) {
        if (STAGES[p.id]) p.foldStage = [...STAGES[p.id]];
        if (signedArea(p.polygon) < 0) p.polygon.reverse();
    }
    return panels;
}

export function generateHeartLock(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const room = folderRoom(t);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return buildDielineResult(heartLockPanels(params), {
        bleed: bleedFor(params, t),
        fillsHole: (p) => p.id.startsWith('heart-'),
        sizes: {
            // As Pacdora's Info gives them: 229.4 × 9.4 × 309.4 mm inside, 230.4 × 10.4 × 310.4 mm outside at 0.5 mm.
            inner: size(L - room, W - room, D - room), knife: size(L, W, D), outer: size(L - room + 2 * t, W - room + 2 * t, D - room + 2 * t), foldOffset: 0,
        },
    });
}
