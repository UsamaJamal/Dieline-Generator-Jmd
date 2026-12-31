import type { Pt } from '@/types/design';
import { printEdge, type RunPiece } from '../printEdge';
import { lidFit } from './flipTopFolioDrawing';

/**
 * Pacdora 128024 (gift sleeve box) as a drawing for any size and board.
 *
 *   one sheet, two loose pieces 20 mm apart
 *
 *              [      tab       ]
 *        [ear ][ long inner wall][ ear]        [ back  ]
 *              [      rim       ]              [       ]
 *        [gus.][   long wall    ][gus.]        [  top  ]
 *   [lock wall][rim][wall][floor][wall][rim][lock wall]  [ front ]
 *        [gus.][   long wall    ][gus.]        [ floor ]
 *              [      rim       ]              [       ]
 *        [ear ][ long inner wall][ ear]        [ glue  ]
 *              [      tab       ]
 *
 * The tray has hollow walls: each goes up, across a rim and down again inside. The long inner walls carry two hooked
 * ears that lie in the short walls and catch each other; the short inner walls have a lock tab at each end that goes
 * into a slot beside those ears. The sleeve slides over it along the length.
 *
 * Every number is a rule in the Manufacture size and the board, read off Pacdora's own drawing on 30 December 2026:
 * 172 rows on every stock its menu offers, 0.2 to 2 mm (docs/pacdora-reverse-engineering/gift-sleeve-128024.md, which
 * also says what was not read).
 *
 * The drawing's frame: millimetres, y down, the tray floor's top left corner at the origin until the sheet is placed.
 */

const EPS = 1e-9;
/** To the whole millimetre, a half going up. */
const whole = (v: number) => Math.floor(v + 0.5 + EPS);
const half = (v: number) => Math.floor(2 * v + 0.5 + EPS) / 2;

export const PIECE_GAP = 20;
/** The glue flap's ends lean by this much. */
export const GIFT_SLEEVE_ANGLE = 15;

/* ---------------------------------------------------------------------------------------------- */
/* What the board changes                                                                         */
/* ---------------------------------------------------------------------------------------------- */

export type GiftSleeveBoard = {
    t: number;
    /** Over 0.8 mm the corners are single flaps instead of folded gussets, with a wider rim and tab. */
    thick: boolean;
    /** The room a board takes: 0.6 at 0.5 mm, 1 from 0.8 to 1.4, 2 from 1.5 (`lidFit`). */
    fit: number;
    /** The hollow walls' thickness, a quarter of the width at most (10.5 at 42, 12.5 at 50 wide), and the tab along the floor's long sides. */
    rim: number;
    tab: number;
    /** The sleeve is this much wider and higher than the tray, and this and a board longer: 2 mm to 1 mm board, 2.5 over it. */
    play: number;
    /** Round at the tab's ends: the board to the half millimetre, none under 0.25 mm, 0.5 to 0.74, 1 from 0.75 to 1.24, 1.5 to 1.7, 2 from 1.8. */
    relief: number;
    /** How far the ear's foot runs in slanting to its crease: three boards to the half millimetre. */
    lead: number;
    /** A lock slot reaches this far into the long inner wall. */
    slotDepth: number;
    /** Thick board: the corner flap stands this far off the short wall, 2.5 mm to 1.18 mm board and 3 from 1.2, with a round of this radius at its root. */
    cornerGap: number;
    cornerRadius: number;
    bleedMm: number;
};

/**
 * Read on paper at 24 thicknesses from 0.2 to 0.8 mm and on corrugated board at 27 from 0.8 to 2 mm. Corrugated board of
 * exactly 0.8 mm is still cut like paper, with corrugated board's 5 mm bleed.
 *
 * `own`: the thickness of a board that is cut thinner than it is (giftSleeve128024Details); its room stays that board's.
 */
export function giftSleeve128024Board(W: number, t: number, stock?: string, own = t): GiftSleeveBoard {
    const thick = t > .8 + EPS, play = t > 1 + EPS ? 2.5 : 2, cornerGap = t > 1.2 - EPS ? 3 : 2.5;
    return {
        t, thick, fit: lidFit(own), rim: Math.min(thick ? 15 : 10, W / 4), tab: thick ? 20 : 15, play,
        relief: half(t), lead: half(3 * t), slotDepth: thick ? 3 : 1.5,
        cornerGap, cornerRadius: Math.min(t, cornerGap / 2),
        bleedMm: thick || stock?.startsWith('corrugated-') ? 5 : 3,
    };
}

/* ---------------------------------------------------------------------------------------------- */
/* What the size changes                                                                          */
/* ---------------------------------------------------------------------------------------------- */

/** What an ear's slot keeps at least between its mouth and its far side. */
export const earGap = (t: number) => Math.max(3, 2 * t);

export type GiftSleeveRules = {
    /** Ear: from its crease to the slot's mouth, and on past the slot to its end. */
    arm: number;
    hook: number;
    /** From the ear's crease to the hook: the slot's far side, at the middle of the box's width. */
    reach: number;
    /** From the slot's bottom, half way down the ear, up to the hook's end. */
    slot: number;
    tip: number;
    hookRadius: number;
    footRadius: number;
    /** Lock tab on the short inner walls. */
    lock: number;
    lockDepth: number;
    lockRadius: number;
    glue: number;
    /** Thick board: how wide a corner flap is. */
    dust: number;
};

/** The sleeve's glue flap by its width and height together: 13 to 125, 16 to 250, 19 to 300, 25 to 350, 35 to 400, then 45. */
function glueFlap(TW: number, TD: number, t: number): number {
    const around = TW + TD;
    const [, size] = [[125, 13], [250, 16], [300, 19], [350, 25], [400, 35], [Infinity, 45]].find(([most]) => around < most - EPS)!;
    // Never more than the back wall beside it: 21.1 at 2000 x 2000 x 20.6 (the wall there is 22.1).
    return Math.min(size, TD - t - 1);
}

export function giftSleeve128024Rules(L: number, W: number, H: number, board: GiftSleeveBoard): GiftSleeveRules {
    const { t, fit, rim, play } = board;
    const reach = W / 2 - rim + fit / 2;
    // Three quarters of the way to the slot's far side, but its mouth is never under 3 mm nor under two boards (read on 1.6, 1.8 and
    // 2 mm at 44 to 59 wide, 31 December 2026); at that least the whole end is one round.
    const wide = whole(.75 * reach), least = earGap(t), narrow = reach - wide < least + EPS;
    const hook = Math.max(8, whole(reach / 3));
    // Three quarters of half the height within the boards, less one board: 30 at 83.5 high, 55 at 150, 749 at 2000. Worked out in this
    // order and rounded as it comes out, without EPS: at an exact half the page's own sum decides, 13 at 37.96 on 0.42 mm but 26 at 72.3
    // on 0.35 mm (25 halves read, 7 of them as Outer too, 31 December 2026).
    const slot = Math.round(.75 * (H / 2 - t) - t);
    // Half the height, 18 at most, and 25 on a high box (18 read at 79.6 high, 25 at 80).
    const lock = H >= 80 - EPS ? 25 : Math.min(18, whole(H / 2));
    return {
        reach, hook, slot, lock,
        arm: narrow ? reach - least : wide, tip: narrow ? least / 2 : t,
        hookRadius: Math.min(Math.max(2, whole(hook / 5)), whole(slot / 4)),
        footRadius: Math.max(2, Math.min(whole(hook / 4), whole((H + 2 * t) / 4))),
        lockDepth: 3, lockRadius: 2,
        glue: glueFlap(W + play, H + play, t),
        dust: whole(.4 * W),
    };
}

/* ---------------------------------------------------------------------------------------------- */
/* The drawing                                                                                    */
/* ---------------------------------------------------------------------------------------------- */

export type Score = [number, number, number, number];
const SIDES = ['back', 'front'] as const, ENDS = ['left', 'right'] as const;
const p = (x: number, y: number): Pt => ({ x, y });
/** How near the knife's straight pieces keep to a round, a face's outline, and the zone that keeps print inside (mm). */
const CUT_NEAR = 0.0005, FACE_NEAR = 0.01, ROUGH_NEAR = 0.05;

const line = (a: Pt, b: Pt): RunPiece => ({ a, b });
/** A round about `c`, from one angle to the other (degrees, y down). */
function round(c: Pt, rx: number, from: number, to: number, ry = rx): RunPiece {
    const at = (deg: number) => p(c.x + rx * Math.cos((deg * Math.PI) / 180), c.y + ry * Math.sin((deg * Math.PI) / 180));
    return { a: at(from), b: at(to), c, rx, ry, from, to };
}
/** The run through these pieces, with a straight line wherever one does not start where the last ended. */
function joined(pieces: (Pt | RunPiece)[], closed: boolean): RunPiece[] {
    const out: RunPiece[] = [];
    let at: Pt | undefined;
    const go = (to: Pt) => { if (at && Math.hypot(to.x - at.x, to.y - at.y) > 1e-7) out.push(line(at, to)); at = to; };
    for (const piece of pieces) {
        if ('a' in piece && !(piece.rx === 0)) { go(piece.a); out.push(piece); at = piece.b; }
        else go('a' in piece ? piece.a : piece);
    }
    if (closed && out.length) go(out[0].a);
    return out;
}
export function runPoints(run: RunPiece[], near = CUT_NEAR): Pt[] {
    const out: Pt[] = run.length ? [run[0].a] : [];
    for (const s of run) {
        if (s.c) {
            const turn = s.to! - s.from!, r = Math.max(s.rx!, s.ry!);
            const n = 2 * Math.max(2, Math.ceil(Math.abs((turn * Math.PI) / 180) / Math.sqrt((8 * near) / Math.max(r, 1e-6)) / 2));
            for (let i = 1; i < n; i++) {
                const a = ((s.from! + (turn * i) / n) * Math.PI) / 180;
                out.push(p(s.c.x + s.rx! * Math.cos(a), s.c.y + s.ry! * Math.sin(a)));
            }
        }
        out.push(s.b);
    }
    return out;
}
/** The same run seen in a mirror (`flip` turns a point over) and walked the other way, so it goes round the same way as before. */
function mirrored(run: RunPiece[], flip: 'x' | 'y', about: number): RunPiece[] {
    const m = (q: Pt) => (flip === 'x' ? p(2 * about - q.x, q.y) : p(q.x, 2 * about - q.y));
    const deg = (a: number) => (flip === 'x' ? 180 - a : -a);
    return [...run].reverse().map((s) => ({ ...s, a: m(s.b), b: m(s.a), ...(s.c ? { c: m(s.c), from: deg(s.to!), to: deg(s.from!) } : {}) }));
}
const moved = (run: RunPiece[], dx: number, dy: number): RunPiece[] => run.map((s) => ({
    ...s, a: p(s.a.x + dx, s.a.y + dy), b: p(s.b.x + dx, s.b.y + dy), ...(s.c ? { c: p(s.c.x + dx, s.c.y + dy) } : {}),
}));

export type GiftSleeveDrawing = {
    width: number;
    height: number;
    rules: GiftSleeveRules;
    board: GiftSleeveBoard;
    /** The two pieces, each closed, and the cuts inside the tray. */
    outline: { drawer: Pt[]; sleeve: Pt[] };
    /** The same two edges with their rounds in fewer points, for the zone that keeps print inside. */
    rough: Pt[][];
    inside: Pt[][];
    scores: { part: 'drawer' | 'sleeve'; line: Score }[];
    /** One closed polygon per piece of board between creases, and the crease each hangs on. */
    faces: Record<string, Pt[]>;
    hinges: Record<string, Score>;
    printEdge: (bleed: number) => { drawer: Pt[][]; sleeve: Pt[][] };
};

export type GiftSleeveOwn = { sleeveLength?: number; sleeveWidth?: number; sleeveHeight?: number; glueAngle?: number; foldOffset?: number };

export function giftSleeve128024Drawing(L: number, W: number, H: number, board: GiftSleeveBoard, rules = giftSleeve128024Rules(L, W, H, board), own: GiftSleeveOwn = {}): GiftSleeveDrawing {
    const { t, thick, rim, tab, relief: r, lead, play, slotDepth, cornerGap: g, cornerRadius: R } = board;
    const wall = H - t;
    // The back side, upwards from the floor: the wall's top crease, the rim's, the tab's, the edge.
    const y1 = -wall, y2 = y1 - rim, y3 = y2 - (H - 2 * t), y4 = y3 - tab, middle = (y2 + y3) / 2;
    // From the left: the long wall's end, the inner wall's, the tab's.
    const x1 = own.foldOffset ?? t, x2 = rim - t, x3 = x2 + r;
    // The ears' lower edge stands off the rim's crease by that same offset (0.1 mm typed at three sizes); their slots stay where they are.
    const foot = y2 - x1;

    /** An ear's edge from its mouth to its crease; its slot is open at the top, `top` to `foot`. */
    const { arm, reach, hook, slot, tip } = rules, ear = x2 - reach - hook;
    const earRun = (top: number, foot: number, mid: number): (Pt | RunPiece)[] => {
        const c = p(x2 - reach + tip, mid - tip), mouth = p(x2 - arm, top);
        // The slot's slanted side leaves the round as a tangent on thick board, but for a round of 1.5 mm at most; on thin
        // board it starts square to the line from the round's middle to the mouth.
        const dx = mouth.x - c.x, dy = c.y - mouth.y;
        const from = ((Math.atan2(dx, dy) - (thick ? Math.asin(Math.min(tip, 1.5) / Math.hypot(dx, dy)) : 0)) * 180) / Math.PI;
        const { hookRadius: h, footRadius: f } = rules, end = mid - slot;
        return [mouth, round(c, tip, from, 180), round(p(x2 - reach - h, end + h), h, 0, -90), round(p(ear + h, end + h), h, -90, -180), round(p(ear + f, foot - f), f, 180, 90)];
    };

    /* The tray's edge down its left side: the back tab, the back ear, the corner, the short wall's end and the same again. */
    const tabEdge = joined([p(L / 2, y4), p(x3, y4), round(p(x2, y3), r, 0, 90)], false);
    const backEar = joined(earRun(y3 + r, foot, middle), false);
    const xe = -H - rim - wall, side = rim + t;
    const corner: (Pt | RunPiece)[] = [];
    if (thick) {
        // The corner flap's lower edge runs on into the round at its root as a tangent.
        const c = p(x1 - R, -R), touch = (Math.acos(Math.min(1, R / (Math.SQRT2 * (g - R)))) * 180) / Math.PI - 135;
        corner.push(p(x1, y1), p(x1 - rules.dust, y1), p(x1 - rules.dust, -g), p(x1 - g, -g), round(c, R, touch, 0), round(c, R, 0, 90));
    } else {
        corner.push(p(x1, y1), round(p(x1 - wall + 3, y1 + 3), 3, -90, -180), p(x1 - wall, 0));
    }
    const [{ lock, lockDepth, lockRadius: q }, at] = [rules, -H - rim - wall / 2];
    const end: (Pt | RunPiece)[] = [
        round(p(-H, side), rim, -90, -180, side), p(at + lock / 2, side),
        round(p(at + lock / 2 - q, side - lockDepth + q), q, 0, -90), round(p(at - lock / 2 + q, side - lockDepth + q), q, -90, -180), p(at - lock / 2, side),
        p(xe, side), p(xe, W / 2),
    ];
    const lower = joined([p(x1, foot), ...corner, ...end], false);
    // The front ears are the back ones moved, not mirrored: their slots open towards the rim, so that the two of an end hook into each other.
    const frontEar = joined(earRun(W - foot, W - y3 - r, W - middle), false);
    const left = joined([...tabEdge, ...backEar, ...lower, ...mirrored(lower, 'y', W / 2), ...frontEar, ...mirrored(tabEdge, 'y', W / 2)], false);
    const tray = [...left, ...mirrored(left, 'x', L / 2)];

    /* Cuts inside the tray: the rim's edge under each ear, the lock slots, and thin board's gusset diagonals. */
    const inside: Pt[][] = [], scores: GiftSleeveDrawing['scores'] = [], hinges: Record<string, Score> = {};
    const score = (name: string | null, a: number, b: number, c: number, d: number) => {
        scores.push({ part: 'drawer', line: [a, b, c, d] });
        if (name) hinges[name] = [a, b, c, d];
    };
    const open = (lock + 2) / 2;
    const faces: Record<string, Pt[]> = {};
    const points = (run: RunPiece[]) => runPoints(run, FACE_NEAR);
    faces.base = [p(0, 0), p(L, 0), p(L, W), p(0, W)];
    for (const name of SIDES) {
        const f = (y: number) => (name === 'back' ? y : W - y);
        const v = (x: number, y: number) => p(x, f(y));
        score(`wall-${name}`, 0, f(0), L, f(0));
        score(`rim-${name}`, x1, f(y1), L - x1, f(y1));
        score(`inner-${name}`, x2, f(y2), L - x2, f(y2));
        score(`tab-${name}`, x3, f(y3), L - x3, f(y3));
        const root = thick ? runPoints([round(p(x1 - R, -R), R, 90, 0)], FACE_NEAR) : [p(x1, 0)];
        const lean = runPoints([round(p(x2, y3), r, 90, 0)], FACE_NEAR);
        const both = (half: Pt[]) => [...half, ...half.map((s) => p(L - s.x, s.y)).reverse()].map((s) => v(s.x, s.y));
        faces[`wall-${name}`] = both([...root, p(x1, y1)]);
        faces[`rim-${name}`] = both([p(x1, y1), p(x1, foot), p(x2 - lead, foot), p(x2, y2)]);
        faces[`inner-${name}`] = both([p(x2, y2), p(x2, middle + open), p(x2 + slotDepth, middle + open), p(x2 + slotDepth, middle - open), p(x2, middle - open), ...lean]);
        faces[`tab-${name}`] = both([p(x3, y3), p(x3, y4)]);
        for (const which of ENDS) {
            const u = (x: number) => (which === 'left' ? x : L - x);
            const put = (points: Pt[]) => points.map((s) => p(u(s.x), s.y));
            inside.push(put([v(x1, foot), v(x2 - lead, foot), v(x2, y2)]));
            inside.push(put([v(x2 - t, middle - open), v(x2 + slotDepth, middle - open), v(x2 + slotDepth, middle + open), v(x2 - t, middle + open)]));
            score(null, u(x2), f(y2), u(x2), f(middle + open));
            score(null, u(x2), f(middle - open), u(x2), f(y3 + r));
            hinges[`ear-${name}-${which}`] = [u(x2), f(y2), u(x2), f(y3 + r)];
            const tongue = [p(x2, middle - open), p(x2 + slotDepth, middle - open), p(x2 + slotDepth, middle + open), p(x2, middle + open)].map((s) => v(s.x, s.y));
            const run = name === 'back' ? backEar : frontEar;
            faces[`ear-${name}-${which}`] = put(name === 'back'
                ? [v(x2, y3 + r), ...points(run), v(x2 - lead, foot), v(x2, y2), ...[...tongue].reverse()]
                : [v(x2, y2), v(x2 - lead, foot), ...points(run), v(x2, y3 + r), ...tongue]);
            const gusset = `gusset-${name}-${which}`, other = `gusset-${which}-${name}`;
            if (thick) {
                score(gusset, u(x1), f(-R), u(x1), f(y1));
                faces[gusset] = put([...runPoints([corner[4] as RunPiece], FACE_NEAR).reverse(), p(x1 - g, -g), p(x1 - rules.dust, -g), p(x1 - rules.dust, y1), p(x1, y1)].map((s) => v(s.x, s.y)));
            } else {
                const mid = -wall / 2, tipAt = wall - 3 * (1 - Math.SQRT1_2);
                score(gusset, u(x1), f(0), u(x1), f(y1));
                score(other, u(x1), f(0), u(x1 - wall), f(0));
                hinges[other] = [u(0), f(0), u(x1 - wall), f(0)];
                inside.push(put([v(x1, 0), v(x1 + mid, mid)]));
                score(null, u(x1 + mid), f(mid), u(x1 - tipAt), f(-tipAt));
                const bend = p(x1 - wall + 3, y1 + 3);
                // The board's width of the short half that lies beyond the short wall's corner goes with the long half: it would turn into the floor.
                faces[gusset] = put([p(x1, 0), p(x1, y1), ...runPoints([round(bend, 3, -90, -135)], FACE_NEAR), p(0, -x1), p(0, 0)].map((s) => v(s.x, s.y)));
                faces[other] = put([p(0, -x1), ...runPoints([round(bend, 3, -135, -180)], FACE_NEAR), p(x1 - wall, 0), p(0, 0)].map((s) => v(s.x, s.y)));
            }
        }
    }
    for (const which of ENDS) {
        const u = (x: number) => (which === 'left' ? x : L - x);
        const put = (points: Pt[]) => points.map((s) => p(u(s.x), s.y));
        score(`wall-${which}`, u(0), 0, u(0), W);
        score(`rim-${which}`, u(-H), 0, u(-H), W);
        score(`inner-${which}`, u(-H - rim), side, u(-H - rim), W - side);
        faces[`wall-${which}`] = put([p(0, 0), p(-H, 0), p(-H, W), p(0, W)]);
        const upper = runPoints([end[0] as RunPiece], FACE_NEAR), lower = upper.map((s) => p(s.x, W - s.y)).reverse();
        faces[`rim-${which}`] = put([...upper, ...lower]);
        // The lock tabs are faces of their own: they bend to pass the long walls' rims on their way into the slots.
        faces[`inner-${which}`] = put([p(-H - rim, side), p(xe, side), p(xe, W - side), p(-H - rim, W - side)]);
        const tongue = [p(at + lock / 2, side), ...runPoints(joined(end.slice(1, 5), false), FACE_NEAR)];
        faces[`lock-${which}-back`] = put(tongue);
        faces[`lock-${which}-front`] = put(tongue.map((s) => p(s.x, W - s.y)));
        hinges[`lock-${which}-back`] = [u(at + lock / 2), side, u(at - lock / 2), side];
        hinges[`lock-${which}-front`] = [u(at + lock / 2), W - side, u(at - lock / 2), W - side];
    }

    /* The sleeve, its top level with the tray's floor. */
    const left0 = Math.min(xe, ear), right0 = L - left0, sx = right0 + PIECE_GAP;
    const [SL, SW, SH] = [own.sleeveLength ?? L + play + t, own.sleeveWidth ?? W + play, own.sleeveHeight ?? H + play];
    const s1 = (W - SW) / 2, s0 = s1 - (SH - t), s2 = s1 + SW, s3 = s2 + SH, s4 = s3 + SW, s5 = s4 + rules.glue;
    const taper = rules.glue * Math.tan(((own.glueAngle ?? GIFT_SLEEVE_ANGLE) * Math.PI) / 180);
    const sleeveBody = [p(sx, s0), p(sx + SL, s0), p(sx + SL, s4), p(sx, s4)];
    const sleeve = [p(sx, s0), p(sx + SL, s0), p(sx + SL, s4), p(sx + SL - taper, s5), p(sx + taper, s5), p(sx, s4)];
    for (const [name, y] of [['sleeve-back', s1], ['sleeve-top', s2], ['sleeve-front', s3], ['sleeve-glue', s4]] as const) {
        hinges[name] = [sx, y, sx + SL, y];
        scores.push({ part: 'sleeve', line: hinges[name] });
    }
    const band = (a: number, b: number) => [p(sx, a), p(sx + SL, a), p(sx + SL, b), p(sx, b)];
    Object.assign(faces, { 'sleeve-back': band(s0, s1), 'sleeve-top': band(s1, s2), 'sleeve-front': band(s2, s3), 'sleeve-bottom': band(s3, s4), 'sleeve-glue': [p(sx, s4), p(sx + SL, s4), p(sx + SL - taper, s5), p(sx + taper, s5)] });

    /* Onto the sheet: the cut's left and top edges at 0. */
    const up = Math.min(y4, s0), dx = -left0, dy = -up;
    const go = (points: Pt[]) => points.map((s) => p(s.x + dx, s.y + dy));
    const shift = ([a, b, c, d]: Score): Score => [a + dx, b + dy, c + dx, d + dy];
    const trayRun = moved(tray, dx, dy);
    return {
        width: sx + SL + dx, height: Math.max(W - y4, s5) + dy, rules, board,
        outline: { drawer: runPoints(trayRun).slice(0, -1), sleeve: go(sleeve) },
        rough: [runPoints(trayRun, ROUGH_NEAR).slice(0, -1), go(sleeve)],
        inside: inside.map(go),
        scores: scores.map((s) => ({ ...s, line: shift(s.line) })),
        faces: Object.fromEntries(Object.entries(faces).map(([name, points]) => [name, go(points)])),
        hinges: Object.fromEntries(Object.entries(hinges).map(([name, s]) => [name, shift(s)])),
        printEdge: (bleed) => ({ drawer: printEdge(trayRun, bleed, true), sleeve: printEdge(joined(go(sleeveBody), true), bleed) }),
    };
}
