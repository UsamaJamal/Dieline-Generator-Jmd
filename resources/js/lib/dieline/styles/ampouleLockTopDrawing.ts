import type { Pt } from '@/types/design';
import { signedArea } from '../geometry';
import { printEdge as printEdgeOf } from '../printEdge';
import type { AmpouleLockTopBoard, AmpouleLockTopRules } from './ampouleLockTopRules';

/**
 * Pacdora 10201801 (easy lock-top tuck end ampoule box) as a drawing for any size and board.
 *
 *          [tongue, slot cut in it]
 *          [lid     ] [dust ]  (thumb tab) [dust ]
 *   [glue] [front   ] [side ] [back      ] [side ]
 *          [lock    ] [hook ] [lock tongue] [hook ]
 *
 * The lid hangs on the front, its tongue goes down behind the back wall, and the tab cut in the back wall's top edge
 * snaps into the slot of the tongue. The bottom is a snap lock.
 *
 * Every part is a rule in the Manufacture length, width and height and the board (ampouleLockTopRules.ts), read off the
 * page's own drawing (docs/pacdora-reverse-engineering/ampoule-lock-top-10201801.md). Millimetres, y down from the
 * sheet's top edge, x from the glue flap's edge, as the editor has it.
 */

const DEG = Math.PI / 180;
const EPS = 1e-9;

/** A straight cut, or a round about `c` from one angle to another (degrees, clockwise on the sheet from the x axis, as y is down). */
export type Seg = { a: Pt; b: Pt; c?: Pt; rx?: number; ry?: number; from?: number; to?: number };

const at = (c: Pt, rx: number, ry: number, deg: number): Pt => ({ x: c.x + rx * Math.cos(deg * DEG), y: c.y + ry * Math.sin(deg * DEG) });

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
    /** A round that starts at the current point. */
    arc(cx: number, cy: number, r: number, from: number, to: number, ry = r) {
        // A radius under nothing turns the round over, as Pacdora draws the tab on a slot narrower than its two ends.
        if (Math.abs(r) <= EPS) return this;
        // A round flattened to nothing is a straight cut.
        if (Math.abs(ry) <= EPS) return this.to(cx + r * Math.cos(to * DEG), cy);
        const c = { x: cx, y: cy }, b = at(c, r, ry, to);
        this.segs.push({ a: this.cur, b, c, rx: r, ry, from, to });
        this.cur = b;
        return this;
    }
    /** Straight on towards the corner at (x, y) and round it with radius `r` into the direction of (nx, ny). */
    round(x: number, y: number, r: number, nx: number, ny: number) {
        if (r <= EPS) return this.to(x, y);
        const inLen = Math.hypot(x - this.cur.x, y - this.cur.y), outLen = Math.hypot(nx - x, ny - y);
        const u = { x: (x - this.cur.x) / inLen, y: (y - this.cur.y) / inLen }, v = { x: (nx - x) / outLen, y: (ny - y) / outLen };
        const turn = u.x * v.y - u.y * v.x > 0 ? 1 : -1;
        const d = r * Math.tan(Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y))) / 2);
        this.to(x - u.x * d, y - u.y * d);
        const c = { x: this.cur.x - u.y * r * turn, y: this.cur.y + u.x * r * turn }, end = { x: x + v.x * d, y: y + v.y * d };
        const from = Math.atan2(this.cur.y - c.y, this.cur.x - c.x) / DEG;
        let to = Math.atan2(end.y - c.y, end.x - c.x) / DEG;
        if (turn > 0 && to < from) to += 360;
        if (turn < 0 && to > from) to -= 360;
        return this.arc(c.x, c.y, r, from, to);
    }
    /** A round of radius `r` to a point, turning left as it goes (y is down). */
    bend(x: number, y: number, r: number) {
        const { x: ax, y: ay } = this.cur, dx = x - ax, dy = y - ay, long = Math.hypot(dx, dy), h = Math.sqrt(Math.max(0, r * r - (long * long) / 4)) / long;
        const c = { x: (ax + x) / 2 + dy * h, y: (ay + y) / 2 - dx * h }, from = Math.atan2(ay - c.y, ax - c.x) / DEG;
        let to = Math.atan2(y - c.y, x - c.x) / DEG;
        if (to > from) to -= 360;
        return this.arc(c.x, c.y, r, from, to);
    }
    add(segs: Seg[]) {
        for (const s of segs) {
            if (s.c) this.segs.push({ ...s, a: this.cur });
            else this.to(s.b.x, s.b.y);
            this.cur = s.b;
        }
        return this;
    }
}

/** Points along a run, rounds within 0.0005 mm of their chords. The first point is left out. */
function sample(segs: Seg[]): Pt[] {
    const out: Pt[] = [];
    for (const s of segs) {
        if (s.c) {
            const sweep = (s.to! - s.from!) * DEG, r = Math.max(Math.abs(s.rx!), Math.abs(s.ry!));
            const n = Math.max(8, Math.ceil(Math.abs(sweep) / Math.sqrt(8 * 0.0005 / r)));
            for (let i = 1; i < n; i++) out.push(at(s.c, s.rx!, s.ry!, s.from! + (s.to! - s.from!) * i / n));
        }
        out.push(s.b);
    }
    return out;
}

/**
 * A closed line without its slits of no width. Where the print bands of the tab's two slots only just touch (slots of 7.5 mm ends in a
 * width of 10, on A-flute), one stays between them, 2.5 mm deep and as wide as the bands' joints lie over each other; Pacdora's line has none (300 x 200 x 250, 31 December 2026).
 */
function withoutSlits(ring: Pt[]): Pt[] {
    const out = [...ring];
    for (let i = 0; i < out.length; i++) for (const across of [2, 3]) {
        const [a, b, c, d] = [0, 1, across - 1, across].map((k) => out[(i + k) % out.length]);
        if (Math.hypot(d.x - a.x, d.y - a.y) > 0.025 || Math.hypot(c.x - b.x, c.y - b.y) > 0.025 || Math.hypot(b.x - a.x, b.y - a.y) < 0.05) continue;
        const gone = new Set(Array.from({ length: across }, (_, k) => (i + 1 + k) % out.length));
        return withoutSlits(out.filter((_, k) => !gone.has(k)));
    }
    return out;
}

/**
 * A bay whose mouth is one point has no print line on Pacdora's page: beside the back's tab a slot end of 4 mm in 5 mm of bleed leaves a half round of 1 mm that
 * only touches the outside (tuck flap at its least, A-flute 210 x 120 x 150 and C-flute 300 x 200 x 250), a slot end of 3 mm on B-flute one of 2 mm (130.17 x
 * 90.49 x 123.82, 6.963 mm of line). Joined from short straight pieces the two rounds part 0.05 and 0.13 mm before they meet, the wider round sooner, and the line ran in there: a spike turned straight back that close to another of its own lines.
 */
const MOUTH = 0.2;
function withoutClosedBays(ring: Pt[]): Pt[] {
    const n = ring.length, at = (i: number) => ring[((i % n) + n) % n];
    for (let i = 0; i < n; i++) {
        const [a, p, b] = [at(i - 1), at(i), at(i + 1)], d = { x: p.x - a.x, y: p.y - a.y }, e = { x: b.x - p.x, y: b.y - p.y };
        if (d.x * e.x + d.y * e.y > -0.98 * Math.hypot(d.x, d.y) * Math.hypot(e.x, e.y)) continue;
        for (let k = 2; k < n - 2; k++) {
            const [from, to] = [at(i + k), at(i + k + 1)], run = { x: to.x - from.x, y: to.y - from.y }, long = run.x ** 2 + run.y ** 2;
            const u = long ? Math.max(0, Math.min(1, ((p.x - from.x) * run.x + (p.y - from.y) * run.y) / long)) : 0, mouth = { x: from.x + run.x * u, y: from.y + run.y * u };
            if (Math.hypot(p.x - mouth.x, p.y - mouth.y) > MOUTH) continue;
            const [ahead, behind] = [[mouth, ...Array.from({ length: k + 1 }, (_, m) => at(i + m))], [mouth, ...Array.from({ length: n - k }, (_, m) => at(i + k + 1 + m))]];
            const [bay, rest] = around(ahead) < around(behind) ? [ahead, behind] : [behind, ahead];
            // The bay lies outside the board, so it runs the other way round.
            if (around(bay) > 1 && signedArea(bay) * signedArea(rest) < 0) return withoutClosedBays(rest);
        }
    }
    return ring;
}

/**
 * The print edge is worked out twice. On 5 mm A-flute with 5 mm of bleed the gap between lid and dust flap is two bleeds wide at its top, and the plain edge
 * came out 0.02 to 0.23 mm short at sixteen sizes; the finer one is within 0.015 mm. Where print bands only just touch (slot ends of 7.5 mm typed in a width of
 * 10, no tuck flap) the finer one opens or shuts a whole bay, 2.6 to 20.6 mm of line, and the page has the plain one (20 typed rows).
 */
const SAME_EDGE = 1;
const around = (ring: Pt[]) => ring.reduce((sum, p, i) => sum + Math.hypot(ring[(i + 1) % ring.length].x - p.x, ring[(i + 1) % ring.length].y - p.y), 0);

export type AmpouleLockTopDrawing = {
    width: number;
    height: number;
    bleedMm: number;
    rules: AmpouleLockTopRules;
    /** The outline, closed. */
    cut: Pt[][];
    /** The two nicks at the ends of the tongue's crease: open lines. */
    openCut: Pt[][];
    /** Crease lines [x1, y1, x2, y2], named. */
    scores: Record<string, [number, number, number, number]>;
    /** One closed polygon per piece of board between creases. */
    faces: Record<string, Pt[]>;
    /** The print edge at a bleed. */
    printEdge: (bleed: number) => Pt[];
    /** The wall creases, left to right: front, side, back, side, sheet edge. */
    x: [number, number, number, number, number];
    /** Levels, top to bottom. */
    y: { top: number; tongue: number; lid: number; wallTop: number; bottomCrease: number };
};

export function ampouleLockTopDrawing(L: number, W: number, H: number, board: AmpouleLockTopBoard, r: AmpouleLockTopRules): AmpouleLockTopDrawing {
    const { r: rr, raise } = board.relief;
    // A bottom relief is a circle `raise` below the crease: it cuts the crease `chord` either side and the wall by the rest.
    const chord = Math.sqrt(Math.max(0, rr * rr - raise * raise)), chordDeg = Math.asin(Math.min(1, raise / rr)) / DEG;

    // Left to right: glue flap, front, side, back, side (short of the width, clear of the glue joint).
    const x1 = r.glue, x2 = x1 + L, x3 = x2 + W, x4 = x3 + L, x5 = x4 + W - board.last;
    // Top to bottom: the tongue's edge, its crease, the lid's cut edge just above it, the lid's crease, the walls' top edge, the bottom crease.
    // A dust flap typed longer than the lid and its tongue is the sheet's top: the rest moves down by what it is longer.
    const y0 = Math.max(0, r.dust - (r.tongue - board.tongueRise + W + board.dustDrop));
    const yTongue = y0 + r.tongue, yFlap = yTongue - board.tongueRise, yLid = yFlap + W, yWall = yLid + board.dustDrop, yB = yLid + H, yc = yB + raise;
    const c1 = (x1 + x2) / 2, c3 = (x3 + x4) / 2;

    /* The lid's tongue from its left foot to its right one, with the slot in its edge. */
    const tongueRun = () => {
        const l = x1 + board.tongueInset, e = x2 - board.tongueInset, lean = Math.tan(r.tongueAngle * DEG) * (yFlap - y0), ySlot = y0 + r.slotDepth;
        const half = r.slotWidth / 2;
        return new Trace({ x: l, y: yFlap }).round(l + lean, y0, r.tongueR, c1, y0)
            .to(c1 - half, y0).round(c1 - half, ySlot, r.slotR, c1, ySlot).round(c1 + half, ySlot, r.slotR, c1 + half, y0).to(c1 + half, y0)
            .round(e - lean, y0, r.tongueR, e, yFlap).to(e, yFlap).segs;
    };

    /*
     * A dust flap. On the lid's side it stands `dustInset` in from its corner's foot, leaning in to its end; on the back's
     * side it goes `dustStep` straight up, then in by the notch, then leans by `dustAngle` to a round corner.
     */
    const dustTop = yWall - r.dust;
    const slope = Math.tan(r.dustAngle * DEG);
    const dustFar = r.dustGap + r.dustNotchX + (r.dust - r.dustStep - r.dustNotchY) * slope;
    // The relief at the lid's corner: a round about a point on the lid's crease, then the flap's side from its tangent.
    const lr = r.lidRelief, lidFoot = { x: x2 + lr, y: yLid };
    const toInset = { x: x2 + r.dustInset, y: yWall - r.dustFoot };
    const far = Math.hypot(toInset.x - lidFoot.x, toInset.y - lidFoot.y);
    const touchDeg = Math.atan2(toInset.y - lidFoot.y, toInset.x - lidFoot.x) / DEG + Math.acos(Math.min(1, lr / far)) / DEG;
    const dust1 = () => new Trace({ x: x2, y: yLid }).arc(lidFoot.x, lidFoot.y, lr, 180, touchDeg)
        .to(toInset.x, toInset.y).to(x2 + r.dustEnd, dustTop)
        .round(x3 - dustFar, dustTop, r.dustR, x3 - r.dustGap - r.dustNotchX, yWall - r.dustStep - r.dustNotchY)
        .to(x3 - r.dustGap - r.dustNotchX, yWall - r.dustStep - r.dustNotchY).to(x3 - r.dustGap, yWall - r.dustStep).to(x3 - r.dustGap, yWall).segs;
    const dust2 = () => new Trace({ x: x4 + r.dustGap, y: yWall }).to(x4 + r.dustGap, yWall - r.dustStep)
        .to(x4 + r.dustGap + r.dustNotchX, yWall - r.dustStep - r.dustNotchY)
        .round(x4 + dustFar, dustTop, r.dustR, x5 - r.dustEnd, dustTop).to(x5 - r.dustEnd, dustTop)
        .to(x5 - r.dustInset, yWall - r.dustFoot).to(x5, yWall).segs;

    /* The tab cut in the back wall's top edge: two slots with round ends and a round top between them. */
    const slotEnd = r.tabSlotR, tabHalf = r.slotWidth / 2 - slotEnd, yTab = yWall + r.tabDepth - board.tabLift;
    // A height under nothing still bulges up on Pacdora: the sign of a round's radius says nothing in its path.
    const tab = () => new Trace({ x: c3 - tabHalf - 2 * slotEnd, y: yWall }).to(c3 - tabHalf - 2 * slotEnd, yTab)
        .arc(c3 - tabHalf - slotEnd, yTab, slotEnd, 180, 0).arc(c3, yTab, tabHalf, 180, 360, tabHalf > 0 ? Math.abs(r.tabHeight) : r.tabHeight)
        .arc(c3 + tabHalf + slotEnd, yTab, slotEnd, 180, 0).to(c3 + tabHalf + 2 * slotEnd, yWall).segs;

    /* The bottom. Its flaps meet at half the width; the front's ears and the back's tongue go past it by the lock's depth. */
    const yMid = yB + W / 2, yLock = yMid + r.lock, ySide = yB + r.hook, ySlant = yB + r.slant;
    // [MT]: the foot of a side's flap widens towards its end.
    const splay = (r.hook - r.slant) * Math.tan(r.hookAngle * DEG);
    const hook2 = () => new Trace({ x: x5, y: yB }).to(x4 + W / 2, ySlant).round(x4 + W / 2 + splay, ySide, r.lockR, x4 + rr, ySide).to(x4 + rr, ySide).to(x4 + rr, yc).segs;
    const hook1 = () => new Trace({ x: x3 - rr, y: yc }).to(x3 - rr, ySide).round(x2 + W / 2 - splay, ySide, r.lockR, x2 + W / 2, ySlant).to(x2 + W / 2, ySlant).to(x2 + chord, yB).segs;
    const ears = r.notches;
    const midR = r.innerR;
    // Each of several tongues is narrower than its notch by half a millimetre to 0.8 mm of board and by one above that (0.81 read). Half the board of it, half a
    // millimetre at most, is on its right; what is left is on its left, and the run's own start moves with it, either way: whole lines at 300 x 60 x 100 on
    // 0.2, 0.55, 0.8 and 0.85 mm, the tongues' edges at 0.81 to 0.84, 0.9, 1, 1.2 and 2 (31 December 2026).
    const slack = ears.length > 1 ? (board.t > 0.8 + 1e-6 ? 1 : 0.5) - 2 * board.fit : 0;
    const tongues = () => {
        const run = new Trace({ x: x4 - chord, y: yB });
        ears.map(([a, b], i) => ({ a: x3 + a + board.fit + slack, b: x3 + b - board.fit, i })).reverse().forEach(({ a, b }) => {
            const radius = ears.length === 1 ? r.lockR : midR;
            run.to(b, yMid).round(b, yLock, radius, a, yLock).round(a, yLock, radius, a, yMid).to(a, yMid);
        });
        return run.to(x3 + chord + slack, yB).segs;
    };
    const locks = () => {
        const run = new Trace({ x: x2 - rr, y: yc }).to(x2 - rr, yLock);
        [...ears].reverse().forEach(([a, b], k) => {
            const i = ears.length - 1 - k;
            run.round(x1 + b, yLock, i === ears.length - 1 ? r.lockR : midR, x1 + b, yMid).to(x1 + b, yMid).to(x1 + a, yMid)
                .round(x1 + a, yLock, i === 0 ? r.lockR : midR, x1, yLock);
        });
        return run.to(x1 + rr, yLock).to(x1 + rr, yc).segs;
    };
    const relief = (run: Trace, x: number, from: number, to: number) => run.arc(x, yc, rr, from, to);

    /* The glue flap, leaning in at both ends. */
    const fall = r.glue * r.glueSlope, yGlue = yc - rr;
    const glueFlap = () => new Trace({ x: x1, y: yGlue }).to(0, yGlue - fall).to(0, yWall + fall).to(x1, yWall).segs;

    const outline = new Trace({ x: x1, y: yWall }).to(x1, yFlap).to(x1 + board.tongueInset, yFlap).add(tongueRun()).to(x2, yFlap).to(x2, yLid)
        .add(dust1()).add([{ a: { x: 0, y: 0 }, b: tab()[0].a }]).add(tab()).to(x4 + r.dustGap, yWall).add(dust2()).to(x5, yB).add(hook2());
    relief(outline, x4, 0, -180 + chordDeg).add(tongues());
    if (Math.abs(slack) > EPS) relief(outline.bend(x3, yc - rr, rr), x3, -90, -180);
    else relief(outline, x3, -chordDeg, -180);
    outline.add(hook1());
    relief(outline, x2, -chordDeg, -180).add(locks());
    relief(outline, x1, 0, -90).add(glueFlap());

    // At 0 [E] there is no nick, and the lid's crease runs from side to side.
    const nick = (x: number, dir: 1 | -1) => r.nick <= EPS ? [] : new Trace({ x: x + dir * board.tongueInset, y: yFlap })
        .round(x + dir * r.nick, yFlap, board.nickR, x + dir * r.nick, yTongue + board.nickDrop).to(x + dir * r.nick, yTongue + board.nickDrop).segs;

    const open = (segs: Seg[]) => [segs[0].a, ...sample(segs)];
    const poly = (...points: [number, number][]): Pt[] => points.map(([x, y]) => ({ x, y }));
    const score = (xa: number, ya: number, xb: number, yb: number): [number, number, number, number] => [xa, ya, xb, yb];
    // The lid's corner relief reaches the walls' top edge here: the first dust flap's crease starts there.
    // Where the round has already left for the flap's side above that edge, it starts on that side.
    const touch = at(lidFoot, lr, lr, touchDeg), onSide = yWall <= touch.y + EPS && touch.y - toInset.y > EPS;
    const lidChord = onSide
        ? touch.x + (toInset.x - touch.x) * (touch.y - yWall) / (touch.y - toInset.y) - x2
        : lr + Math.sqrt(Math.max(0, lr * lr - board.dustDrop * board.dustDrop));

    const scores = {
        tongue: score(x1 + r.nick, yTongue, x2 - r.nick, yTongue),
        lid: score(x1, yLid, x2, yLid),
        glue: score(x1, yWall, x1, yGlue),
        'wall-1-2': score(x2, yLid, x2, yGlue),
        'wall-2-3': score(x3, yWall, x3, yGlue),
        'wall-3-4': score(x4, yWall, x4, yGlue),
        'dust-1': score(x2 + lidChord, yWall, x3 - r.dustGap, yWall),
        'dust-2': score(x4 + r.dustGap, yWall, x5, yWall),
        'bottom-front': score(x1 + chord, yB, x2 - chord, yB),
        'bottom-side-1': score(x2 + chord, yB, x3 - chord, yB),
        'bottom-back': score(x3 + chord, yB, x4 - chord, yB),
        'bottom-side-2': score(x4 + chord, yB, x5, yB),
    };
    const faces = {
        front: poly([x1, yLid], [x2, yLid], [x2, yB], [x1, yB]),
        lid: poly([x1, yFlap], [x1 + r.nick, yFlap], [x1 + r.nick, yTongue], [x2 - r.nick, yTongue], [x2 - r.nick, yFlap], [x2, yFlap], [x2, yLid], [x1, yLid]),
        tongue: [...open(tongueRun()), ...poly([x2 - r.nick, yFlap], [x2 - r.nick, yTongue], [x1 + r.nick, yTongue], [x1 + r.nick, yFlap])],
        glue: open(glueFlap()),
        'side-1': poly([x2, yWall], [x3, yWall], [x3, yB], [x2, yB]),
        'dust-1': [...poly([x2 + lidChord, yWall]), ...open(dust1()).slice(1).filter((p) => p.y <= yWall + EPS && p.x > x2 + lidChord - EPS)],
        back: [...poly([x3, yWall]), ...open(tab()), ...poly([x4, yWall], [x4, yB], [x3, yB])],
        'side-2': poly([x4, yWall], [x5, yWall], [x5, yB], [x4, yB]),
        'dust-2': open(dust2()),
        'bottom-front': [...poly([x2 - rr, yB]), ...sample(locks().slice(0, -1)), ...poly([x1 + rr, yB])],
        'bottom-side-1': [...poly([x3 - rr, yB]), ...sample(hook1())],
        'bottom-back': open(tongues()),
        'bottom-side-2': [...open(hook2().slice(0, -1)), ...poly([x4 + rr, yB])],
    };

    const printEdge = (bleed: number) => {
        const [plain, finer] = [false, true].map((fine) => withoutClosedBays(withoutSlits(printEdgeOf(outline.segs, bleed, true, false, fine)[0] ?? [])));
        return Math.abs(around(finer) - around(plain)) < SAME_EDGE ? finer : plain;
    };
    return {
        width: x5, height: Math.max(yLock, ySide), bleedMm: board.bleedMm, rules: r,
        cut: [sample(outline.segs)],
        openCut: [nick(x1, 1), nick(x2, -1)].filter((segs) => segs.length).map(open),
        scores, faces,
        printEdge,
        x: [x1, x2, x3, x4, x5],
        y: { top: y0, tongue: yTongue, lid: yLid, wallTop: yWall, bottomCrease: yB },
    };
}
