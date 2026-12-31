import type { Pt } from '../../../types/design';
import { arcPoints as arc, pt, type Segment } from '../geometry';

/**
 * Pacdora 157080 "Packaging Renovate Box": a blank with a slanting lid, and a separate sleeve.
 *
 * Every rule was fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 120 sizes and
 * boards, a board sweep of 0.1 mm steps from 0.2 to 3 mm at 150 x 60 x 60 and sweeps of each direction
 * (fixtures/dielines/knife-157080.json). Pacdora offers no Details for this box and never lets it be wider than long.
 */
const near = (v: number, unit = 1) => Math.round(v / unit + 1e-6) * unit;
const { PI } = Math;
const tan = (degrees: number) => Math.tan((degrees * PI) / 180);

export function renovateBoard(t: number) {
    // Steps of a half millimetre, of 0.05 below 1 mm: the play Pacdora leaves at corners and slots.
    const step = t < 1 - 1e-6 ? Math.floor(t / 0.075 - 1e-6) / 20 : Math.floor(t / 0.75 + 1e-6) / 2;
    const thin = t < 0.525;
    const [foot, least] = t < 0.575 ? [1.5, 5] : t < 1.05 ? [2.5, 8] : t < 1.55 ? [3.5, 11] : [5, 15];
    return {
        /** What a slot opens past the fold it lies on, and how deep it goes behind it. */
        play: thin ? t : step, behind: thin ? 1.5 * t : step,
        /** Round where the side tabs of two walls meet. */
        round: Math.max(0.5, step),
        /** The lid flap's tab: where its sides start above the fold, and the least it stands up. */
        foot, least,
        /** Lean of the wing's lower edge and of the bottom flap's sides, in degrees. */
        wingLean: t < 1 - 1e-6 ? 6 : t < 2 - 1e-6 ? 8 : 11, flapLean: t < 1 - 1e-6 ? 3 : t < 2 - 1e-6 ? 5 : 8,
        /** Space between the sleeve and the blank. */
        gap: t < 1.15 ? 6 : 10,
        /** The sleeve's last panel is this much shorter. */
        trim: t < 0.575 ? 0 : 0.5,
    };
}

/** How far the side tabs stand out: 10 mm, less on a box much lower than wide. */
const tabDepth = (W: number, H: number) => Math.min(10, (H * H) / (2 * Math.sqrt(W * W + 2 * H * H)));

export type RenovateFlaps = { wing: number; lid: number; tip: number; sleeveBand: number; sleeveGlue: number; spacing: number };

/** The sizes Pacdora draws. */
export function renovateFlaps(L: number, W: number, H: number, t: number): RenovateFlaps {
    // Read as 13 up to width + height 144 and as 16 from 148.1.
    const strip = W + H < 146 ? 13 : 16;
    return { wing: H + tabDepth(W, H) - t, lid: Math.hypot(W, H), tip: strip, sleeveBand: 0.6 * L, sleeveGlue: strip, spacing: renovateBoard(t).gap };
}

/** Straight pieces of a round: never more than 0.01 mm off it. */
const bow = (c: Pt, r: number, from: number, to: number) => arc(c, r, from, to, 2 * Math.max(1, Math.ceil(Math.abs(to - from) / (4 * Math.acos(1 - 0.01 / Math.max(r, 0.02))))));
const tidy = (points: Pt[]) => points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 1e-6);

/** The blank with the base's top left corner at 0, 0 (L across, W down), and the sleeve beside it. */
export function renovateSheet(L: number, W: number, H: number, t: number, f: RenovateFlaps) {
    const b = renovateBoard(t);
    const flip = (p: Pt) => pt(L - p.x, p.y), other = (points: Pt[]) => points.map(flip);
    const flipFold = (s: Segment): Segment => ({ a: flip(s.a), b: flip(s.b) });
    const side = tabDepth(W, H), out = side - t; // side tabs' outer edge
    const hall = -2 * t, mid = -H - 2 * t, top = -W - H - 2 * t; // folds: base | back wall | top wall | lid
    const lidTop = top - f.lid;

    // Lid side flap: a right-angled corner standing on the lid's edge, a tab on each of its two sides.
    const third = Math.floor(Math.min(W, H) / 3 + 1e-6);
    const spread = Math.ceil(third / 5 - 1e-6) / 4, pinch = Math.ceil(third / 10 - 1e-6) / 2;
    const tall = Math.max(b.least, near(third / 2)), r = Math.min(near(tall / 3), Math.ceil(third / 4 - 0.5 - 1e-6));
    const edge = f.lid / Math.SQRT2, near1 = (edge - third) / 2;
    // Along the flap's edge from the lid's corner, and out from it.
    const upper = (u: number, v: number) => pt(-(u + v) / Math.SQRT2, lidTop + (u - v) / Math.SQRT2);
    const lower = (u: number, v: number) => pt(-(u + v) / Math.SQRT2, top - (u - v) / Math.SQRT2);
    const tab = (() => {
        const turn = Math.atan2(tall - b.foot, spread + pinch), reach = r * Math.tan(turn / 2);
        const start = near1 - spread, low = b.foot - t, high = tall - t;
        const round = bow(pt(near1 + pinch + reach, high - r), r, turn + PI / 2, PI / 2).map((p) => [p.x, p.y]);
        const left = [[near1 - (t * spread) / b.foot, 0], [start, low], ...round];
        return [...left, ...left.map(([u, v]) => [edge - u, v]).reverse()];
    })();
    const stub = [[near1, -t - b.play], [near1, -t], tab[0]];
    const stubs = [stub, stub.map(([u, v]) => [edge - u, v])];
    const lidFlap = tidy([
        pt(0, lidTop), ...tab.map(([u, v]) => upper(u, v)), pt(-f.lid / 2, lidTop + f.lid / 2),
        ...tab.map(([u, v]) => lower(u, v)).reverse(), pt(0, top),
    ]);
    const lidFlapFolds: Segment[] = [upper, lower].map((at) => ({ a: at(near1, -t), b: at(edge - near1, -t) }));
    const lidFlapCuts = [upper, lower].flatMap((at) => stubs.map((s) => s.map(([u, v]) => at(u, v))));

    // Side tabs of the two walls, rounded where they meet.
    const c = pt(t - b.round, mid), q = b.round * Math.SQRT1_2;
    const topTab = [pt(t, top + t), pt(-out, top + t + side), pt(-out, mid - q - (c.x + q + out)), ...bow(c, b.round, -PI / 4, 0)];
    const backTab = [...bow(c, b.round, 0, PI / 4), pt(-out, mid + q + (c.x + q + out)), pt(-out, hall - side), pt(t, hall)];
    // Slots the lid flap's tabs go in, on the walls' side folds.
    const slotHalf = (third + 2 * spread - 1) / 2, mouth = t + b.play, deep = t - b.behind;
    const slotAt = (y: number) => [pt(mouth, y - slotHalf - 0.5), pt(deep, y - slotHalf), pt(deep, y + slotHalf), pt(mouth, y + slotHalf + 0.5)];
    const gapHalf = slotHalf + (0.5 * (t - deep)) / (mouth - deep);
    const walls = [{ from: mid, to: hall, y: mid / 2 + hall / 2 }, { from: top, to: mid, y: top / 2 + mid / 2 }]
        .map(({ from, to, y }) => ({ from, to, slot: slotAt(y), hole: { a: pt(t, y - gapHalf), b: pt(t, y + gapHalf) } as Segment }));

    // Wing: wraps the side, folds along a diagonal into the front wall.
    const knee = side - f.wing; // the wing's inner fold; -(H - t) on Pacdora's own size
    const wing = [
        pt(-f.wing, 0), pt(-f.wing, W - 2 * t - side * tan(b.wingLean)), pt(knee, W - 2 * t), pt(knee, W + t),
        pt(-t, W + H - t), pt(0, W + H - t),
    ];
    const clasp = [pt(knee, 0.375 * W), pt(knee + 1.5 * t, 0.375 * W), pt(knee + 1.5 * t, 0.625 * W), pt(knee, 0.625 * W)];
    const wingFolds: Segment[] = [
        { a: pt(knee, W - 3 * t), b: pt(W - H - 2 * t, 0) }, { a: pt(W - H, W - t), b: pt(W - 2 * H + t, W - t) },
        { a: pt(-(H + t) / 2, W + (H - t) / 2), b: pt(0, W - t) },
        { a: pt(knee, W - 3 * t), b: clasp[3] }, { a: clasp[0], b: pt(knee, 0) },
    ];

    // Bottom flap: leaning sides with a notch as wide as the clasp's tongue. On a box lower than that the notch passes the
    // flap's end in Pacdora's drawing as well.
    const flapTop = W + H + 2 * t, end = W + 2 * H + t, lean = tan(b.flapLean);
    const tongue = W / 4 - Math.min(2, W / 40), n0 = (W - tongue) / 2, n1 = (W + tongue) / 2;
    const flapSide = [
        pt(0, W + H), pt(t, flapTop), pt(t + n0 * lean, flapTop + n0), pt(t, flapTop + n0), pt(t, flapTop + n1), pt(t + n1 * lean, flapTop + n1),
        pt(t + (end - flapTop) * lean, end),
    ];
    const flapPlain = flapTop + n1 < end - 0.2 ? flapSide : [flapSide[0], flapSide[1], flapSide[6]];

    const tipIn = f.tip * tan(15), tipLine = f.tip > 0 ? [pt(tipIn, lidTop - f.tip)] : [];
    // On the left Pacdora's cut meets the wing's top edge at width less height, on the right at the base's corner.
    const half = (corner: number) => tidy([
        ...tipLine, ...lidFlap, pt(t, top), ...topTab, ...backTab.slice(1), pt(corner, 0), ...wing, ...flapSide,
    ]);
    const outline = [...half(W - H), ...other(half(0)).reverse()];

    // Ovals across the lid, half the width wide, with even spaces of 8 mm or a little less at the least.
    const count = Math.max(1, Math.floor(L / (W / 2 + 8) + 1e-6)), rx = W / 4, space = (L - 2 * rx * count) / (count + 1);
    const ry = Math.min(rx * Math.sqrt(1 + (H * H) / (W * W + H * H)), 0.45 * f.lid), steps = Math.max(24, Math.ceil(PI / Math.acos(1 - 0.01 / Math.max(rx, ry))));
    const holes = Array.from({ length: count }, (_, i) => arc(pt(0, 0), 1, 0, 2 * PI, steps).slice(0, -1)
        .map((p) => pt(space + rx + i * (2 * rx + space) + p.x * rx, lidTop + f.lid / 2 + p.y * ry)));

    // Sleeve: four panels and a glue strip, placed so its third fold lies three boards and 0.75 below the base's top.
    const right = -f.wing - f.spacing, x0 = right - f.sleeveBand;
    const panels = [H + 0.5 + 3 * t, W + 0.5 + 4 * t, H + 0.5 + 3 * t, W + 4 * t - b.trim];
    const third0 = 0.75 + 3 * t - panels[0] - panels[1] - panels[2];
    const rows = panels.reduce((ys, h) => [...ys, ys[ys.length - 1] + h], [third0]);
    const glueIn = Math.min(f.sleeveGlue * tan(15), f.sleeveBand / 2 - 0.5), foot = rows[4];
    const glue = [pt(x0, foot), pt(right, foot), pt(right - glueIn, foot + f.sleeveGlue), pt(x0 + glueIn, foot + f.sleeveGlue)];
    const sleeve = [pt(x0, rows[0]), pt(right, rows[0]), ...(f.sleeveGlue > 0 ? glue.slice(1) : [glue[1]]), pt(x0, foot)];

    return {
        outline, holes, hall, mid, top, lidTop, inset: t, walls, topTab, backTab, lidFlap, lidFlapFolds, lidFlapCuts,
        wing: [pt(0, 0), ...wing], clasp, wingFolds, flapTop, end, tipIn, flapPlain, other, flipFold,
        sleeve: { outline: sleeve, rows, x0, right, glue },
    };
}
