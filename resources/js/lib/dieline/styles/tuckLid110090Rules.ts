import type { Pt } from '../../../types/design';
import { arcPoints as arc, pt, type Segment } from '../geometry';

/**
 * Pacdora 110090 "Tuck-end Box with Lid" (heart tabs).
 *
 * Every rule was fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 133 sizes
 * and boards, a board sweep of 0.1 mm steps from 0.2 to 4 mm at 164 x 164 x 270 and sweeps of each direction
 * (fixtures/dielines/knife-110090.json). Pacdora offers no Details for this box.
 */
const near = (v: number, unit = 1) => Math.round(v / unit + 1e-6) * unit;

export function heartLidBoard(t: number, asked = t) {
    // The round every bottom flap stands in by, of the board asked for even where Pacdora draws a thinner one: steps of a half millimetre, of 0.05 below 1 mm.
    const step = asked < 1 - 1e-6 ? Math.floor(asked / 0.075 - 1e-6) / 20 : Math.floor(asked / 0.75 + 1e-6) / 2;
    const foot = Math.max(0.5, step), drop = near((2 * foot) / 3, 0.1);
    return {
        /** What the lid flaps and the tip of the tuck flaps stand in by. */
        lid: Math.min(t, 2),
        /** Corner circle of the bottom: its radius, how far below the crease its centre is, how far it cuts into the wall. */
        foot, drop, bite: foot - drop,
        /** Where that circle crosses the bottom crease. */
        inset: Math.sqrt(foot * foot - drop * drop),
        /** The last wall is this much narrower. */
        trim: t < 0.6 - 1e-6 ? 0.5 : t > 4 + 1e-6 ? 2 : 1,
    };
}

/** Half the slit two boards pass through: half a millimetre wider than the pair, never under 1.5 or 2 mm. */
export const slitHalf = (L: number, t: number) => Math.max(L < 50 ? 0.75 : 1, t + 0.25);
/** A quarter of the length to half a millimetre: the lid's slit and the tuck flap's shoulder hang on it. */
const quarter = (L: number) => near(L / 4, 0.5);
const heartRadius = (L: number) => near(L / 8);

export type HeartLidFlaps = {
    lidFlap: number; lidTab: number; tuck: number; dust: number; slotWidth: number; slitLength: number;
    relief: number; glue: number; glueAngle: number;
};

/** 13 mm was read at 115 mm of length and width, 16 at 144: the first step is 112100's and 112060's. */
const GLUE: [number, number][] = [[125, 13], [250, 16], [300, 19], [350, 25], [400, 35]];

/** The flap sizes Pacdora draws. The slit and the relief are given at a 0.5 mm board; the board's own share is added. */
export function heartLidFlaps(L: number, W: number, D: number): HeartLidFlaps {
    const q = quarter(L);
    return {
        lidFlap: L / 2,
        lidTab: L / 4 + heartRadius(L),
        tuck: L / 2 + Math.min(q, Math.max(10, near(q / 2)), D),
        dust: W / 2 + beyondNotch(W),
        slotWidth: 2 * slitHalf(L, 0.5) + 1,
        slitLength: q - slitHalf(L, 0.5),
        relief: 0.5,
        glue: GLUE.find(([sum]) => L + W <= sum)?.[1] ?? 45,
        glueAngle: 15,
    };
}

/** How far the bottom flaps reach past the notch, half a width down: a fifth of the width, more on a narrow box. */
const reachPast = (W: number) => (W < 25 ? W / 4 : Math.max(W / 5, Math.min(W / 5 + 3.5, 21.6)));
const beyondNotch = (W: number) => near(reachPast(W));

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
const { PI } = Math;

/**
 * The sheet with the walls' top crease at y = 0 and the glue flap's edge at x = 0: walls H (length), FL (width),
 * F (length), FR (width) from left to right, and what stands on each.
 */
export function heartLidSheet(L: number, W: number, D: number, t: number, f: HeartLidFlaps, asked = t) {
    const b = heartLidBoard(t, asked), std = heartLidFlaps(L, W, D);
    const lid = Math.max(0.05, b.lid + f.relief - std.relief), foot = Math.max(0.05, b.foot + f.relief - std.relief);
    const drop = Math.min(foot, b.drop * (foot / b.foot)), inset = Math.sqrt(foot * foot - drop * drop), bite = foot - drop;
    const x = [f.glue, f.glue + L, f.glue + L + W, f.glue + 2 * L + W, f.glue + 2 * L + 2 * W - b.trim];
    const flip = (cx: number) => (p: Pt) => pt(2 * cx - p.x, p.y);
    const both = (cx: number, left: Pt[]) => [...left, ...left.map(flip(cx)).reverse()];

    // Lid flap with its slit, and the heart: two rounds on lines leaning out from a base a quarter of the length wide.
    const half = slitHalf(L, t), base = L / 8;
    const slotHalf = Math.min(Math.max(0.2, f.slotWidth / 2 + (half + b.lid) - (slitHalf(L, 0.5) + 0.5)), base - 0.1);
    const slotEnd = Math.max(1, f.slitLength - (half - slitHalf(L, 0.5)));
    const R = heartRadius(L), grow = f.lidTab / std.lidTab;
    const heartHalf = (() => {
        const c = pt(-(R - 1), -L / 4), from = pt(-base, 0), dx = base - (R - 1), d = Math.hypot(dx, L / 4);
        // The line meets the round where one from the mirrored side would touch it: that is how Pacdora draws it.
        const start = PI / 2 + Math.acos(Math.min(1, R / d)) - Math.atan2(dx, L / 4), end = 2 * PI + Math.atan2(-Math.sqrt(2 * R - 1), R - 1);
        return [from, ...round(c, R, start, PI), ...round(c, R, PI, 1.5 * PI).slice(1), ...round(c, R, 1.5 * PI, end).slice(1)];
    })();
    const lidOf = (left: number) => {
        const cx = left + L / 2, y = -f.lidFlap;
        const side = [...round(pt(left, -lid), lid, PI / 2, 0), pt(left + lid, y)];
        const heart = both(cx, heartHalf.map((p) => pt(cx + p.x, y + p.y * grow))).filter((p, i, all) => !i || Math.hypot(p.x - all[i - 1].x, p.y - all[i - 1].y) > 1e-6);
        const slot = [pt(cx - slotHalf, y), ...round(pt(cx, y + slotEnd), slotHalf, PI, PI / 2), ...round(pt(cx, y + slotEnd), slotHalf, PI / 2, 0).slice(1), pt(cx + slotHalf, y)];
        const right = side.map(flip(cx)).reverse();
        return {
            face: [...side, ...slot, ...right], heart, slot,
            outline: [...side, ...heart, ...right],
            fold: { a: pt(cx - base, y), b: pt(cx + base, y) }, cut: { a: slot[0], b: slot[slot.length - 1] },
        };
    };

    // Tuck flap: leaning sides up to a shoulder half a length up, then a tip in two rounded lobes beside a slit.
    const s = quarter(L) - 0.5, k = f.tuck / std.tuck, tip = std.tuck - L / 2;
    const tuckOf = (left: number, right: number, last: boolean) => {
        const cx = (left + right) / 2, y = (v: number) => -(L / 2 + v) * k;
        const lobe = s + b.lid, bar = (s - 2 * half) / 10;
        const r = Math.max(0, Math.min(bar < 0.5 ? near(bar, 0.1) : near(bar), tip - b.lid, (lobe - half) / 2));
        const shoulder = pt(cx - s, y(0)), c = pt(left, -lid), dx = shoulder.x - c.x, dy = shoulder.y - c.y, d = Math.hypot(dx, dy);
        const turn = Math.acos(Math.min(1, lid / d)), out = Math.atan2(dy, dx);
        // A shoulder wider than the wall leans out over the lid flap: the line leaves the circle on its other side, and
        // Pacdora joins the two by the short round that bends the other way.
        const over = pt(c.x + lid * Math.cos(out - turn), c.y + lid * Math.sin(out - turn));
        const other = pt(over.x, over.y + lid);
        const rootArc = dx > -1e-6 ? round(c, lid, PI / 2, out + turn) : round(other, lid, Math.atan2(-other.y, left - other.x), -PI / 2);
        const corner = (px: number, from: number) => round(pt(px, y(tip - r)), r, from, from + PI / 2).map((p) => pt(p.x, y(tip - r) + (p.y - y(tip - r)) * k));
        const end = y(near((3 * L) / 16) * -1);
        const lean = [...rootArc, shoulder];
        const half1 = [
            pt(cx - lobe, y(b.lid)), ...corner(cx - lobe + r, PI), ...corner(cx - half - r, 1.5 * PI),
            ...round(pt(cx, end - half), half, PI, PI / 2),
        ];
        const outline = [
            ...lean, ...half1, ...half1.map(flip(cx)).reverse().slice(1),
            ...(last ? [pt(cx + s, y(0)), pt(right, 0)] : lean.map(flip(cx)).reverse()),
        ];
        return { outline, folds: [{ a: shoulder, b: pt(cx - half, y(0)) }, { a: pt(cx + half, y(0)), b: pt(cx + s, y(0)) }] as Segment[] };
    };

    // Bottom: a notched flap, a tapered one that fits its notch and two slanted ones.
    const grown = f.dust / std.dust, down = (v: number) => D + v * grown;
    const slant = Math.min(near(W / 2, 0.5), near(L / 3, 0.5)) + b.foot - 0.5, notch = Math.max(1, L - 2 * slant);
    const past = beyondNotch(W), narrow = Math.min(near(0.4 * notch), Math.ceil((W / 2 + reachPast(W)) / 2 - 0.5));
    const R2 = past < 10 ? 0 : Math.min(near(past / 4), near((slant - 0.15) / 4));
    const waist = (notch - Math.min(t, 1)) / 2;
    const root = (corner: number, from: number, to: number) => round(pt(corner, D + drop), foot, from, to);
    const rise = Math.asin(Math.min(1, drop / foot));
    const bottomH = (() => {
        const left = x[0], cx = left + L / 2;
        const outer = [pt(left + inset, D), ...root(left, -rise, 0).slice(1), pt(left + foot, down(W / 2 + past))];
        const inner = [...quad(pt(cx - notch / 2 - R2, down(W / 2 + past)), pt(cx - notch / 2, down(W / 2 + past)), pt(cx - notch / 2, down(W / 2 + past - R2))), pt(cx - notch / 2, down(W / 2))];
        return both(cx, [...outer, ...inner]);
    })();
    const bottomF = both((x[2] + x[3]) / 2, (() => {
        const cx = (x[2] + x[3]) / 2, y = down(W / 2 + past);
        return [pt(x[2] + inset, D), pt(cx - waist, down(W / 2)), ...quad(pt(cx - waist, down(W / 2 + past - R2)), pt(cx - waist, y), pt(cx - waist + R2, y))];
    })());
    const slanted = (start: Pt, foldX: number, corner: number, dir: 1 | -1) => {
        const y = down(slant + narrow), turn = root(corner, dir > 0 ? -PI : 0, dir > 0 ? -PI + rise : -rise);
        return [start, pt(foldX, down(slant)), ...quad(pt(foldX, down(slant + narrow - R2)), pt(foldX, y), pt(foldX + dir * R2, y)), pt(corner - dir * foot, y), ...turn];
    };
    const bottomFL = slanted(pt(x[1] + inset, D), x[1] + W / 2, x[2], 1);
    const bottomFR = slanted(pt(x[4], D), x[3] + W / 2, x[3], -1);
    // The corner circles bite into the walls between two bottom flaps.
    const nick = (corner: number) => root(corner, -PI + rise, -rise);

    const lean = Math.min(f.glue * Math.tan((f.glueAngle * PI) / 180), D / 2 - 1);
    const glue = [pt(0, lean), pt(x[0], 0), pt(x[0], D - bite), pt(0, D - bite - lean)];
    const lids = [lidOf(x[0]), lidOf(x[2])], tucks = [tuckOf(x[1], x[2], false), tuckOf(x[3], x[4], true)];
    const outline = [
        glue[0],
        ...lids[0].outline, ...tucks[0].outline, ...lids[1].outline, ...tucks[1].outline,
        ...bottomFR, ...nick(x[3]).reverse(), ...[...bottomF].reverse(), ...nick(x[2]).reverse(), ...[...bottomFL].reverse(),
        ...nick(x[1]).reverse(), ...[...bottomH].reverse(), ...root(x[0], -rise, -PI / 2),
        glue[3],
    ];
    return { x, outline, lids, tucks, glue, bottoms: [bottomH, bottomFL, bottomF, bottomFR], wallEnd: D - bite, inset };
}
