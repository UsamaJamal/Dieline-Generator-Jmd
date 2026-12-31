import { backOpen106010Caliper } from './backOpen106010Flaps';

/**
 * Pacdora 112060 (Christmas fruit gift box): what its drawing follows.
 *
 * Fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 124 sizes and boards
 * (fixtures/dielines/knife-112060.json holds a selection). The top follows the length alone, the bottom the width alone,
 * and Pacdora shows no Details for this box, so none of these sizes can be checked against a field of its own.
 *
 * Not pinned, for want of a reading between: the widths at which the corner relief (24-36, 48-59, 97-100, 147-156,
 * 192-201), the glued tab's side gap (36-42, 97-100) and the hook's round (24-36) step up.
 */
const near = (v: number) => Math.round(v + 1e-6);
const halves = (v: number) => near(2 * v) / 2;
const over = (v: number, from: number) => v > from - 1e-6;
const step = (v: number, first: number, ...steps: [from: number, value: number][]) => steps.reduce((value, [from, next]) => (over(v, from) ? next : value), first);

export function christmasHeart112060Rules(L: number, W: number, D: number, t: number, asked = t) {
    const board = backOpen106010Caliper(t, asked), relief = Math.min(t, 2);
    // Top: two hearts on the lids, each through a slit in the tuck flaps.
    const quarter = halves(L / 4), slit = halves(quarter / 4), lobe = near(L / 8), lidSlit = Math.max(4, lobe / 2), lid = L / 2;
    const glue = L + W > 400 ? 45 : L + W > 350 ? 35 : L + W > 300 ? 25 : L + W > 250 ? 19 : L + W > 125 ? 16 : 13;
    const hook = halves(0.3 * W);
    const narrow = !over(W, 30);
    return {
        board, relief, glue, lid,
        /** The heart: half its foot, its lobes' radius, how far out their centres lie, and its height. */
        heartFoot: Math.max(7.5, L / 8), lobe, lobeOut: lobe - 1, heart: Math.max(15, L / 4) + lobe,
        /** The lid's slit: half its width, and how deep its straight sides run. */
        lidSlitHalf: lidSlit + relief, lidSlitSide: quarter - lidSlit,
        /** The tuck flap: its length, half its width at the crease, its end's round, its slit's half width and how far that runs on past the crease. */
        tuck: lid + Math.max(10, 2 * slit), tuckHalf: quarter - 0.5, tuckRound: lobe < 6 ? Math.min(0.5, (quarter - 5.5) / 10) : near((lobe - 1) / 10),
        tuckSlitHalf: slit, tuckSlitPast: Math.max(11, near((3 * L) / 16)),
        /** The bottom: how deep, its hook past the middle, the corner relief along the cut, the tab's side gap, the rounds. */
        bottom: W / 2 + hook, hook,
        corner: step(W, 4, [30, 6], [55, 8], [100, 10], [150, 12], [200, 15]),
        tabGap: step(W, 0.5, [40, 2], [100, 3]),
        round: narrow ? 2 : 4,
    };
}
