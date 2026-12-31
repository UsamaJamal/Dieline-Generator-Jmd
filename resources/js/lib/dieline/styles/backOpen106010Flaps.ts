/**
 * Pacdora 106010 (back open box, auto lock bottom): what its drawing and Details follow.
 *
 * Fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 123 sizes and boards
 * (fixtures/dielines/knife-106010.json holds a selection). The rules before came from three DXFs and ran in line with
 * the width; Pacdora steps with the length, the width, and the two together.
 *
 * Not pinned, for want of a reading between: where a step falls. The tuck's at lengths of 36.2-42.2, 51.9-60.3,
 * 96.5-100.4, 120.6-132.7 and 168.8-180.9; the lock cut's at 60.3-69.3 and 144.7-156.8; the narrow box's small dust
 * flap below a width of 24.2-30.3; the glue tab's side gap at widths of 38.8-42.1 and 97-106.1; the corner relief's at
 * 24.2-30.3, 54.5-55.7 and 97-106.1.
 */
const near = (v: number) => Math.round(v + 1e-6);
const down = (v: number) => Math.floor(v + 1e-6);
const halves = (v: number) => near(2 * v) / 2;
const twentieths = (v: number) => Math.round(v * 20 - 1e-6) / 20;
const over = (v: number, from: number) => v > from - 1e-6;
/** The value of the last step reached. */
const step = (v: number, first: number, ...steps: [from: number, value: number][]) => steps.reduce((value, [from, next]) => (over(v, from) ? next : value), first);

/** Half a board and a little, as Pacdora rounds it. */
const halfBoard = (t: number) => (Math.abs(t - 0.3) < 0.025 ? 0.15 : Math.round(12.5 * t - 1e-6) / 20);

/** What follows the board alone. */
export function backOpen106010Caliper(t: number, asked = t) {
    // On 112060 and 112100 of the board `asked` for, also where Pacdora draws a thinner one.
    // Round at the walls' bottom corners: its radius and how far its centre lies under the crease.
    const relief = step(asked, 0.5, [0.85, 0.55], [1, 0.5], [1.45, 1], [2.25, 1.5], [2.95, 2], [3.75, 2.5], [4.5, 3]);
    const reliefDrop = step(asked, 0.3, [0.85, 0.4], [1, 0.3], [1.45, 0.7], [2.25, 1], [2.95, 1.3], [3.75, 1.7], [4.5, 2]);
    const thin = !over(t, 0.51);
    const offset = !over(t, 0.325) ? 0 : over(t, 1.55) ? relief : t;
    return {
        relief, reliefDrop,
        /** Where that round meets the crease: the bottom flaps' gap to the corner. */
        gap: Math.sqrt(relief * relief - reliefDrop * reliefDrop),
        /** The last side wall is this much narrower. */
        trim: t > 4 + 1e-6 ? 2 : over(t, 0.6) ? 1 : 0.5,
        /** OF: the lid's crease lies this far above the dust flaps'. */
        offset,
        /** Y1, from the lock cut to the tuck's crease; Y2, how far its end runs on past the crease. */
        drop: thin ? twentieths(1.5 * t) : t,
        nick: thin ? twentieths(t) : t,
        /** AX1, the dust flap's gap at its outer side. */
        dustGap: thin ? halfBoard(t) : t,
        /** R, the round cut out at the dust flap's lid corner. */
        dustRelief: offset ? (thin ? twentieths(1.3 * t + 2e-6) : over(t, 0.85) && !over(t, 1) ? 1 : twentieths(Math.min(1.2 * t, (t + 3) / 2) + 2e-6)) : 0,
    };
}

export function backOpen106010Flaps(L: number, W: number, D: number, t = 0.5) {
    const b = backOpen106010Caliper(t), narrow = !over(W, 27);
    const tuck = Math.min(step(L, 10, [40, 11], [55, 13], [100, 15], [125, 20], [175, 25]), near(D / 2));
    const lockFull = step(L, 6, [65, 8], [150, 11]);
    const lockMost = narrow ? near(L / 8) : Math.min(20, down(L / 2) / 2);
    const autoHook = halves(0.3 * W), reach = near(autoHook / 3);
    const autoRelief = step(W, 4, [27, 6], [55, 8], [100, 10]);
    return {
        /** G */
        glue: step(L + W - 1e-3, 13, [125, 16], [250, 19], [300, 25], [350, 35], [400, 45]),
        /** C and CR */
        tuck, tuckRadius: Math.min(near(tuck / 2), down(L / 4)),
        /** E */
        lock: Math.min(lockFull, lockMost), lockMost,
        /** A, AR, ATT, S, NX = NY, AX = AS and AXX */
        dust: Math.min(Math.ceil((W + tuck) / 2 - 1e-6), down(L / 2)),
        dustRadius: narrow ? 1 : down((W + tuck) / 8),
        dustRadiusMost: narrow ? 1 : Math.min(down((W + tuck) / 4), near(W / 3)),
        dustAngle: over(W, 20.5) ? 13 : 0,
        dustFoot: lockFull - 2,
        dustShoulder: narrow ? 2 : 3,
        dustLidGap: (narrow ? 2 : 3) + b.nick,
        dustLidTop: (narrow ? 2 : 3) + b.nick + (over(t, 1.55) ? 2 : 1),
        /** B1, BY1, BR1, BX2, BX1 and BR2 */
        autoHook,
        autoStep: Math.min(4, reach), autoRadius: narrow ? 1 : Math.min(4, reach),
        autoRelief,
        autoTabGap: Math.min(step(W, 0.5, [40, 2], [100, 3]), autoRelief * Math.SQRT1_2 - t),
        autoTabRadius: narrow ? 0 : 4,
    };
}

/** How far the glue tab runs on past the bottom flaps' middle: as far as the hook, or less where it would pass the flap it is glued to. */
export const backOpen106010TabReach = (W: number, t: number, hook: number, sideGap: number) =>
    over(W, 40) ? Math.min(hook, W / 2 - sideGap - 10 * Math.SQRT1_2 - t / 2) : hook;

type Spec = [value: number, min: number, max: number];

/** Pacdora's Details by our fields' names: [value, min, max]. The greatest side angles are ours where they are not
 * Pacdora's: its dust flap allows 36-45 degrees by a rule not found, its tuck under 30 on boxes shorter than 40 mm. */
export function backOpen106010Specs(L: number, W: number, D: number, t: number) {
    const b = backOpen106010Caliper(t), f = backOpen106010Flaps(L, W, D, t);
    const reach = near(f.autoHook / 3), most = Math.round(30 * t + 1e-6 - (t < 0.4 ? 2e-6 : 0)) / 20;
    const across = W - b.dustGap - f.dustShoulder - f.dustLidTop - 2 * f.dustRadius;
    return {
        glue: [f.glue, 5, W - 1 - b.trim],
        glueAngle: [15, 0, 45],
        tuck: [f.tuck, Math.max(5, 2 * t), Math.min(near(D / 2), near(Math.SQRT2 * (W - 0.7)))],
        tuckRadius: [f.tuckRadius, 0, Math.min(down(f.tuck - t), down(L / 4))],
        tuckAngle: [0, 0, 30],
        tuckGap: [t, 0, t],
        lock: [f.lock, 0, f.lockMost],
        lockOffset: [b.drop, 0, most],
        lockNotch: [b.nick, 0, most],
        lockRadius: [t, 0, b.drop],
        dust: [f.dust, f.dustRadius + f.dustShoulder + f.dustFoot, down(L - 0.5)],
        dustRadius: [f.dustRadius, 0, f.dustRadiusMost],
        dustAngle: [f.dustAngle, 0, f.dustAngle && Math.min(45, (Math.atan(Math.max(0, across) / Math.max(1, f.dust - f.dustFoot - f.dustShoulder)) * 180) / Math.PI)],
        dustGap: [b.dustGap, Math.min(b.dustGap, over(t, 1) ? b.relief : halfBoard(t)), t],
        dustFoot: [f.dustFoot, f.dustFoot, f.dustFoot + 1.25],
        dustShoulderWidth: [f.dustShoulder, 0, near(W / 5)],
        dustShoulderHeight: [f.dustShoulder, 0, near(W / 5)],
        dustLidGap: [f.dustLidGap, 0, 5 + halves(t)],
        dustLidTop: [f.dustLidTop, f.dustLidGap, over(t, 1.55) ? f.dustLidTop : f.dustLidTop + 1],
        dustLidFoot: [f.dustLidGap, b.offset, f.dustLidGap],
        dustRelief: [b.dustRelief, b.offset ? Math.min(b.dustRelief, twentieths(1.2 * t)) : 0, b.offset && (!over(t, 1) ? 1 : over(t, 1.65) ? (t + 3) / 2 : 2)],
        dustOffset: [b.offset, 0, b.offset && t],
        autoHook: [f.autoHook, f.autoHook, halves(W / 2 - 3)],
        autoAngle: [5, 5, 15],
        autoStep: [f.autoStep, Math.min(3, f.autoStep), Math.min(5, reach)],
        autoRadius: [f.autoRadius, 1, Math.min(4, reach)],
        autoTabGap: [f.autoTabGap, 0.5, Math.min(3.5, f.autoRelief * Math.SQRT1_2 - t)],
        autoTabRadius: [f.autoTabRadius, 0, 5],
        autoGap: [b.gap, 0, b.gap],
        autoSideAngle: [20, 15, 25],
        autoRelief: [f.autoRelief, 3, Math.min(15, halves((Math.SQRT2 / 6) * W))],
    } satisfies Record<string, Spec>;
}
