import { backOpen106010Caliper } from './backOpen106010Flaps';

/**
 * Pacdora 112100 "Barbie favor box": what its drawing and Details follow.
 *
 * Fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 97 sizes and boards
 * (fixtures/dielines/knife-112100.json holds a selection). Not pinned, for want of a reading between: the counts of
 * bottom tabs go up at a length of 2.25 and 3.75 widths (read at 2.15 and 2.26, 3.23 and 3.75), and the hand hole
 * falls to 10 mm under a ring of 20 to 28 mm and to 2 mm under one of 20 to 23 mm.
 */
export function favor112100Board(caliper: number) {
    // Pacdora takes no board over 1 mm here: an F flute is drawn as 1 mm.
    const t = Math.min(caliper, 1);
    // From 0.9 mm (the N flute's own scores) to under 1 mm the bottom's corner rounds are a little larger.
    const own = t > 0.85 - 1e-6 && t < 1 - 1e-6;
    // Over it the rounds are those of the flute asked for, as on 106010.
    const { relief: c, reliefDrop: above } = backOpen106010Caliper(caliper > 1 ? Math.min(caliper, 1.5) : own ? 0.9 : 0.5);
    return {
        t,
        /** The first wall is cut short by this. */
        trim: t < 0.6 - 1e-6 ? 0.5 : 1,
        /** Half of what the board takes from the inside; from 1 mm 106010's round for the flute asked for. */
        half: Math.abs(t - 0.3) < 0.025 ? 0.15 : t >= 1 - 1e-6 ? backOpen106010Caliper(caliper).relief : Math.round(12.5 * t - 1e-6) / 20,
        /** Round at the walls' bottom corners: its radius, how far its centre lies under the crease and where it meets it. */
        c, above, dx: Math.sqrt(c * c - above * above),
    };
}

const near = (v: number) => Math.round(v + 1e-6);
const halves = (v: number) => near(2 * v) / 2;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

type Spec = [value: number, min: number, max: number];

/** Pacdora's Details: [value, min, max], mm. */
export function favor112100Specs(L: number, W: number, caliper: number): Record<'glue' | 'ring' | 'top' | 'notch' | 'slot', Spec> {
    const { t, trim } = favor112100Board(caliper);
    const round = L + W;
    return {
        glue: [round <= 125 ? 13 : round <= 250 ? 16 : round <= 300 ? 19 : round <= 350 ? 25 : round <= 400 ? 35 : 45, 5, W - 1 - trim],
        /** RW, the carry ring. */
        ring: [near(0.375 * L), near(L / 8), L / 2 - 3],
        /** W2, the slotted flaps' width at the top. */
        top: [near((W - t) / 2), 0, W - 2 * t],
        /** K1, the depth of the bottom's notches. */
        notch: [near(Math.max(Math.min(22, W / 5 + 3.5), W / 5)), near(W / 5), Math.floor(W / 2 - t + 1e-6)],
        /** X, the slot's width. */
        slot: [clamp(6 * t, 3, 5), 3, 5],
    };
}

/** The sizes that have no field of ours. */
export function favor112100Sizes(L: number, W: number, D: number, caliper: number, notch: number) {
    const { t, c } = favor112100Board(caliper);
    const step = halves(Math.min(W / 2, L / 3)) + c - 0.5;
    const tab = Math.min(W / 2 + notch - step, near((7 * L) / 15 - step));
    const extra = clamp(Math.floor((2 * L) / (3 * W) - 0.5 + 1e-6), 0, 3);
    const inner = L - 2 * step, gap = extra ? near(inner / (2 * extra + 1)) : inner;
    const inset = (side: number, usual: number) => Math.max(10, Math.min(usual, 0.15 * side), 0.05 * side);
    return {
        /** Round of the slotted flaps' top corners. */
        topRound: near((Math.min(W, L) - t) / 10),
        /** The side bottom flaps: how deep their step lies, and the tab below it. */
        step, tab,
        /** The front's notches from its left edge: [from, to]. The back's tabs go through them. */
        notches: Array.from({ length: extra + 1 }, (_, i) => {
            const from = step + i * (gap + (extra ? (inner - (extra + 1) * gap) / extra : 0));
            return [from, from + gap] as const;
        }),
        bottomRound: near(Math.min(notch, 2 * tab) / 4),
        /** The window's distance from the front's sides, and from its top and bottom. */
        window: { x: inset(L, 15), y: inset(D, 20) },
    };
}

/** The hand hole's radius in a ring. */
export const favor112100Hole = (ring: number) => {
    const hole = near(0.8 * ring);
    return hole >= 20 ? hole : hole > 16 ? 10 : 2;
};
