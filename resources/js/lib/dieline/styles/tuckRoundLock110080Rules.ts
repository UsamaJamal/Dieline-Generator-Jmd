import type { Pt } from '../../../types/design';
import { arcPoints as arc, pt, type Segment } from '../geometry';

/**
 * Pacdora 110080 "Tuck-End Round Lock Box".
 *
 * Every rule was fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 105 sizes and
 * boards at a width of 20 (25 and 30 at one size), a board sweep of 0.1 mm steps from 0.2 to 3 mm at 230 x 20 x 310
 * (fixtures/dielines/knife-110080.json). The width of 10 comes from the fifteen DXF downloads of 23-28 December 2026.
 * Steps between two sizes read (length 20-46, 46-69, 92-115, 115-138, 138-157; height 124-155) are placed, not read.
 */
const near = (v: number, unit = 1) => Math.round(v / unit + 1e-6) * unit;
const half = (v: number) => Math.floor(v * 2 + 1e-6) / 2;

export function roundLockBoard(W: number, t: number) {
    // The dust flaps stand in from the front by a slope that starts two boards' play in; a narrow side holds it back.
    const play = Math.min((W < 27.5 ? 2 : 3) + t, 0.35 * W);
    const thin = t < 0.525;
    return {
        play,
        /** What the slope leans out by up the flap. */
        lean: t < 1.55 ? 1 : 2,
        /** The dust crease and the back wall's ends stand in by this. */
        inset: Math.min(t, play / 2),
        /** Half-round at the front's corners. */
        nick: t > 1.35 ? play / 2 : Math.min(play / 2, thin ? near(1.3 * t, 0.05) : Math.abs(t - 0.9) < 0.05 ? 1 : near(1.2 * t, 0.05)),
        /** The side's dust flaps clear the back by this. */
        clear: thin ? near(0.58 * t, 0.05) : t,
        /** The bottom crease lies this far short of the width. */
        notch: thin ? Math.round(30 * t - 1e-6) / 20 : t,
        /** The last wall is this much narrower, the glue flap a millimetre more. */
        trim: t < 0.575 ? 0.5 : 1,
    };
}

export type RoundLockFlaps = {
    glue: number; side: number; lidWall: number; archStraight: number; archRise: number;
    slotWidth: number; slotHeight: number; bottom: number; lockRadius: number; lockNeck: number;
};

/** By the length: how far in the bottom's slits reach, how far down the last wall's step is, how long the tuck may be. */
const byLength = (L: number) => (L < 35 ? [3, 2, 10] : L < 55 ? [6, 4, 11] : L < 100 ? [8, 6, 13] : L < 125 ? [8, 6, 15] : L < 150 ? [8, 6, 25] : [11, 9, 25]);
const tuckOf = (L: number, W: number) => Math.min(byLength(L)[2], Math.max(10, Math.min(W, 25)));

/** The sizes Pacdora draws. */
export function roundLockFlaps(L: number, W: number, H: number, t: number): RoundLockFlaps {
    const b = roundLockBoard(W, t);
    const archStraight = near(H / 6), archRise = Math.min(L / 2, near(H / 4, 0.5));
    const lockNeck = Math.min(10, near(L / 10));
    const across = Math.max(2, Math.min(60, near((L - lockNeck) / 4), Math.floor((archStraight + archRise) / 3 + 1e-6)));
    return {
        glue: W - 1 - b.trim, side: W - b.trim, lidWall: W + t, archStraight, archRise,
        slotWidth: lockNeck + 4 * t, slotHeight: across + (H < 50 ? 2 : 5) * t,
        bottom: W - b.notch + tuckOf(L, W), lockRadius: across / 2, lockNeck,
    };
}

const { PI } = Math;
/** Straight pieces of a round: never more than 0.01 mm off it. */
const round = (centre: Pt, r: number, from: number, to: number) => (r < 1e-6 ? [centre]
    : arc(centre, r, from, to, Math.max(2, Math.ceil(Math.abs(to - from) / (2 * Math.acos(1 - 0.01 / Math.max(r, 0.02)))))));
const quad = (a: Pt, ctrl: Pt, b: Pt) => {
    const n = Math.max(2, Math.ceil(Math.sqrt(Math.hypot(a.x - 2 * ctrl.x + b.x, a.y - 2 * ctrl.y + b.y) / 0.04)));
    return Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n, v = 1 - u;
        return pt(v * v * a.x + 2 * v * u * ctrl.x + u * u * b.x, v * v * a.y + 2 * v * u * ctrl.y + u * u * b.y);
    });
};
/** A round as Pacdora writes these: one quadratic between its two tangents. */
const bend = (centre: Pt, r: number, from: number, to: number) => {
    const at = (a: number, d = r) => pt(centre.x + d * Math.cos(a), centre.y + d * Math.sin(a));
    return Math.abs(to - from) < 1e-6 ? [at(from)] : quad(at(from), at((from + to) / 2, r / Math.cos((to - from) / 2)), at(to));
};
const tidy = (points: Pt[]) => points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 1e-6);

/** The sheet with the front's top left corner at 0, 0: glue, back, side, front, last side from left to right. */
export function roundLockSheet(L: number, W: number, H: number, t: number, f: RoundLockFlaps) {
    const b = roundLockBoard(W, t), std = roundLockFlaps(L, W, H, t), [reach, step] = byLength(L);
    const { play, lean, inset: e, nick: r } = b;
    const tuckEnd = Math.min(tuckOf(L, W), Math.max(2, f.bottom - 2));
    const down = (points: Pt[]) => points.map((p) => pt(p.x, H - p.y)), turned = (points: Pt[]) => points.map((p) => pt(L - p.x, p.y));

    // Dust flaps, drawn at the front's top left corner: from the crease's outer end to where it meets the half-round.
    // The top ones are rounded at the front, the bottom ones square.
    const high = Math.min(L / 2, Math.max(13, near((W + tuckOf(L, W)) / 2)));
    const meet = -r - Math.sqrt(Math.max(0, r * r - e * e));
    const inner = (rounded: boolean) => {
        const from = pt(-play, -play), corner = pt(-play - lean, -high), long = Math.hypot(lean, high - play);
        const cut = Math.min(2 * Math.tan((PI / 2 - Math.atan2(lean, high - play)) / 2), long);
        const tip = !rounded ? [corner] : quad(pt(corner.x - cut, -high), corner, pt(corner.x + (lean * cut) / long, -high + ((high - play) * cut) / long));
        // The slope runs on to the half-round where it touches it; from 1.4 mm board it comes down upright.
        const far = Math.hypot(play - r, play), touch = 2 * r >= play - 1e-6 ? PI
            : Math.atan2(play, play - r) + Math.asin(Math.min(1, r / far)) + PI / 2;
        if (e >= r - 1e-6) return [...tip, from, ...quad(pt(-play, 0), pt(-play, r), pt(-r, r))];
        return [...tip, from, ...bend(pt(-r, 0), r, touch, PI - Math.asin(Math.min(1, e / r)))];
    };
    const rest = (ctrl: number) => tidy([
        ...(e >= r - 1e-6 ? [pt(-r, r)] : bend(pt(-r, 0), r, PI - Math.asin(Math.min(1, e / r)), PI / 2)), ...quad(pt(-r, r), pt(0, ctrl), pt(0, 0)),
    ]);
    // Outer edge of a flap whose crease ends at x: plain above, stepped in below.
    const plain = (x: number) => [pt(x, e), ...quad(pt(x, -high + 2), pt(x, -high), pt(x + 2, -high))];
    const stepped = (x: number) => {
        const y = -Math.min(step - e, high - 4);
        return [pt(x, e), pt(x, y), pt(x + 2, y - 2), ...quad(pt(x + 2, -high + 2), pt(x + 2, -high), pt(x + 4, -high))];
    };
    const first = -W + b.clear, last = -f.side;
    const dust = {
        backTop: tidy([...plain(first), ...inner(true)]), backBottom: down(tidy([...stepped(first), ...inner(false)])),
        lastTop: turned(tidy([...plain(last), ...inner(true)])), lastBottom: turned(down(tidy([...stepped(last), ...inner(false)]))),
    };
    const corner = { backTop: rest(e), backBottom: down(rest(r)), lastTop: turned(rest(r)), lastBottom: turned(down(rest(r))) };
    const dustFold = (x: number): Segment => ({ a: pt(x, e), b: pt(meet, e) });
    const flipFold = (s: Segment, across: boolean, below: boolean): Segment => {
        const go = (p: Pt) => pt(across ? L - p.x : p.x, below ? H - p.y : p.y);
        return across ? { a: go(s.b), b: go(s.a) } : { a: go(s.a), b: go(s.b) }; // left to right
    };

    // Lid: a wall, then a straight flap under half an ellipse, with the slot the round lock goes through.
    const fold = -f.lidWall, shoulder = fold - f.archStraight;
    const biggest = Math.max(L / 2, f.archRise);
    const arch = [pt(0, fold), ...arc(pt(0, 0), 1, PI, 2 * PI, Math.ceil(PI / (2 * Math.acos(1 - 0.01 / biggest))))
        .map((p) => pt(L / 2 + (p.x * L) / 2, shoulder + p.y * f.archRise)), pt(L, fold)];
    const across = 2 * std.lockRadius, start = near((std.archStraight + std.archRise - across) / 2);
    const slotMid = fold - (start + (H < 150 ? 0 : 2 * t) + std.slotHeight / 2);
    const small = Math.min(std.lockNeck, across), round2 = Math.min(small < 5 ? small / 5 : Math.min(2, Math.floor(small / 5 + 1e-6)), f.slotWidth / 2, f.slotHeight / 2);
    const slot = (() => {
        const w = f.slotWidth / 2, h = f.slotHeight / 2, q = round2;
        const at = ([x, y]: number[]) => pt(L / 2 + x, slotMid + y);
        return [[[-w, -h + q], [-w, -h], [-w + q, -h]], [[w - q, -h], [w, -h], [w, -h + q]], [[w, h - q], [w, h], [w - q, h]], [[-w + q, h], [-w, h], [-w, h - q]]]
            .flatMap(([a, c, z]) => quad(at(a), at(c), at(z)));
    })();

    // Round lock in the back: two half-rounds pushed through the slot, a small round at each end of their creases.
    const end = Math.min(1.5, Math.max(0.25, half(across / 15)));
    const lockY = start + 2 * end + across / 2, lockX = -W - L / 2;
    const locks = [-1, 1].map((dir) => {
        const x = lockX + (dir * f.lockNeck) / 2, R = f.lockRadius;
        const bow = (y: number, radius: number, side: number) => round(pt(x, y), radius, -PI / 2, -PI / 2 + side * PI);
        return {
            fold: { a: pt(x, lockY - R), b: pt(x, lockY + R) } as Segment,
            cut: [...bow(lockY - R - end, end, -dir), ...bow(lockY, R, dir).slice(1), ...bow(lockY + R + end, end, -dir).slice(1)],
        };
    });

    // Bottom: a wall, and a tuck that is a board narrower on each side and slit in from its shoulders.
    const crease = H + f.bottom - tuckEnd, ear = crease + b.notch, foot = H + f.bottom, r3 = Math.min(near(tuckEnd / 2), tuckEnd);
    const slit = [pt(t, ear), pt(reach - t, ear), ...quad(pt(reach - t, ear), pt(reach, ear), pt(reach, ear - t)).slice(1), pt(reach, crease - t)];
    const slitEnd: Segment = { a: pt(reach, crease - t), b: pt(reach, ear - t) };
    const curve = slit.slice(0, -1);
    const side = [pt(0, ear), pt(t, ear), ...quad(pt(t, foot - r3), pt(t, foot), pt(t + r3, foot))];
    const wall = [pt(L, H), pt(L, ear), ...turned(curve), pt(L - reach, crease), pt(reach, crease), ...[...curve].reverse(), pt(0, ear), pt(0, H)];
    const tuck = [pt(reach, crease), ...[...curve].reverse(), ...side.slice(2), ...turned(side.slice(2)).reverse(), ...turned(curve), pt(L - reach, crease)];

    const back = -W - L, lead = Math.min(f.glue * Math.tan(PI / 12), H / 2 - e - 0.5);
    const glue = [pt(back - f.glue, e + lead), pt(back, e), pt(back, H - e), pt(back - f.glue, H - e - lead)];
    const rev = (points: Pt[]) => [...points].reverse();
    const outline = tidy([
        glue[0], glue[1], pt(-W, e), ...dust.backTop, ...corner.backTop, ...arch, ...rev(corner.lastTop), ...rev(dust.lastTop),
        ...dust.lastBottom, ...corner.lastBottom, pt(L, H), ...turned(side), ...rev(side), pt(0, H),
        ...rev(corner.backBottom), ...rev(dust.backBottom), pt(-W, H - e), glue[2], glue[3],
    ]);
    return {
        outline, glue, slot, arch, locks, wall, tuck, dust, corner, slits: [slit, turned(slit)], slitEnds: [slitEnd, { a: turned([slitEnd.a])[0], b: turned([slitEnd.b])[0] }],
        back, inset: e, lidFold: fold, crease, reach,
        folds: {
            backTop: dustFold(first), backBottom: flipFold(dustFold(first), false, true),
            lastTop: flipFold(dustFold(last), true, false), lastBottom: flipFold(dustFold(last), true, true),
        },
    };
}
