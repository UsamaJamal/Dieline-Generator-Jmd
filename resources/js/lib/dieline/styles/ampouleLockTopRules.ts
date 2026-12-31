/**
 * Pacdora 10201801's own sizing of every part, in Manufacture millimetres, read off the page's drawing and its Details
 * panel on 350g white paperboard of 0.5 mm on 30 December 2026
 * (fixtures/dielines/sweeps/easy-lock-top-tuck-end-ampoule-box-10201801.json). The letters in brackets are Pacdora's own
 * codes in that panel. A step whose two sides were not read closely says between which sizes it lies.
 */

/** What a board changes in the drawing. */
export type AmpouleLockTopBoard = {
    /** Caliper. */
    t: number;
    /** The last wall is this much narrower than the width. */
    last: number;
    /** The tongue stands this far in from the lid's sides [CX]. */
    tongueInset: number;
    /** The lid's cut edge lies this far above the tongue's crease [Y1]. */
    tongueRise: number;
    /** The nick at each end of that crease ends this far below it [Y2], and its corner's radius [CR1]. */
    nickDrop: number;
    nickR: number;
    /** The dust flaps' creases and the back's top edge lie this far below the lid's crease [OF]. */
    dustDrop: number;
    /** The round between the lid and the first dust flap [R]. */
    lidRelief: number;
    /** A dust flap's gap to the back wall's side [AX1], and what the board adds to its stand on the lid's side [AX, AXX, AS]. */
    dustGap: number;
    dustStand: number;
    /** How much further in the dust flap's end stands than its foot. */
    dustLean: number;
    /** Corner radius of the tongue's slot [SR1], and the radius of the tab's slot ends [R2]. */
    slotR: number;
    tabSlotR: number;
    /** The relief at each end of a bottom crease: its radius [BR], and how far its centre lies below the crease [RY]. */
    relief: { r: number; raise: number };
    /** The back's tongue is this much narrower than the front's notch, each side. */
    fit: number;
    /** The back's tab ends this much short of the slot's depth: half the radius of the slots' ends. */
    tabLift: number;
    bleedMm: number;
};

export type AmpouleLockTopRules = {
    /** Glue flap width, and the lean of its two ends [GT]. */
    glue: number;
    glueSlope: number;
    /** The lid's tongue: height, corner radius [CR], lean of its sides [CT], and how far from the lid's corner its crease starts [E]. */
    tongue: number;
    tongueR: number;
    tongueAngle: number;
    nick: number;
    /** The slot in the tongue: depth (the panel's own number of the group), width [SW1], corner radius [SR1]. */
    slotDepth: number;
    /** The slots beside the back's tab go this deep: what the tongue's slot leaves of the tongue's height. */
    tabDepth: number;
    slotWidth: number;
    slotR: number;
    /** The back's tab: the half round's height [Y] and the radius of the slots' ends beside it [R2]. */
    tabHeight: number;
    tabSlotR: number;
    /** A dust flap: height, round corner [AR] and lean [ATT] on the back's side, its gap there [AX1], the step [S] and the notch [NX, NY] above it. */
    dust: number;
    dustR: number;
    dustAngle: number;
    dustGap: number;
    dustStep: number;
    dustNotchX: number;
    dustNotchY: number;
    /** The round between the lid and the first dust flap [R]: the board's, and half the flap's stand there at most. */
    lidRelief: number;
    /** The dust flap's other side: how far in its foot [AX] and its end [AXX] stand, and how high the foot is [AS]. */
    dustInset: number;
    dustEnd: number;
    dustFoot: number;
    /** The front's ears and the back's tongue go this far past the middle of the bottom. */
    lock: number;
    /** Corner radius of the bottom flaps [MR], and of the ears and tongues between two notches. */
    lockR: number;
    innerR: number;
    /** A side's bottom flap: its depth, and how far down its slant ends (the depth past it is K3). */
    hook: number;
    slant: number;
    /** How far (degrees) the foot past the slant widens towards its end [MT]. */
    hookAngle: number;
    /** The notches of the front's bottom flap, each [start, end] from the wall crease, left to right. */
    notches: [number, number][];
};

const EPS = 1e-9;
const TAN15 = Math.tan(15 * Math.PI / 180);
/** To the nearest whole number, a half going up. */
const whole = (v: number) => Math.floor(v + 0.5 + EPS);
const half = (v: number) => whole(v * 2) / 2;
const floor = (v: number) => Math.floor(v + EPS);
const ceil = (v: number) => Math.ceil(v - EPS);
/** The value of the last step at or below `v`. */
const stepAt = (v: number, steps: readonly (readonly [from: number, value: number])[]) => steps.reduce((at, [from, value]) => (v >= from - EPS ? value : at), steps[0][1]);

/**
 * TONGUE: its height goes by the length, and is half the height of the box to the millimetre at most (10, 11, 12, 15,
 * 18, 20 at H 20.6, 21, 24, 30, 36, 40 with L 200). 11 to L 59.6; 13 from 60 to 99.9; 15 from 100 to
 * 129.5; 20 from 130 to 177; 25 from 180 to 2000.
 * Under 40 long, which only an Outer size on 350 g kraft was seen to reach (39.98 and 39.68 x 19.68), it is 5 (31 December 2026).
 */
const TONGUE = [[0, 5], [40, 11], [60, 13], [100, 15], [130, 20], [180, 25]] as const;
/** NICK: 6 to L 64.5, 8 from 65 to 149.5, 11 from 150. */
const NICK = [[0, 6], [65, 8], [150, 11]] as const;

/**
 * GLUE: by the four walls together as drawn (the last one short), as on 112043: 13 to 250 mm, 16 to 500, 19 to 600, 25 to
 * 700, 35 to 800, then 45. Read here at 249.5 or under, 279.5, 479.5 | 519.5, 599.5 | 639.5, 679.5, 799.5 | 819.5.
 */
const glueWidth = (walls: number) => (walls > 800 ? 45 : walls > 700 ? 35 : walls > 600 ? 25 : walls > 500 ? 19 : walls > 250 ? 16 : 13);

/**
 * The opening of the front's bottom flap: its ears take half the width and a third of the length at most, less half a millimetre
 * and with the wall creases' relief [BR]; what is left is `count` notches with a tongue as wide between two of them.
 */
export function ampouleLockTopNotches(L: number, W: number, relief: number, count: number) {
    const ear = half(Math.min(W / 2, L / 3)) - 0.5 + relief, open = L - 2 * ear;
    const notch = count === 1 ? open : whole(open / (2 * count - 1));
    const between = count === 1 ? 0 : (open - count * notch) / (count - 1);
    return { ear, open, notch, notches: Array.from({ length: count }, (_, i): [number, number] => [ear + i * (notch + between), ear + i * (notch + between) + notch]) };
}

export function ampouleLockTopRules(L: number, W: number, H: number, board: AmpouleLockTopBoard): AmpouleLockTopRules {
    const tongue = Math.min(stepAt(L, TONGUE), whole(H / 2));
    // 5 on a box both narrow and short: W 20.6 at L 40.6 to 43.5, and to W 30 at L 40.6; 6 at 44 x 20.6 and 41 x 31.
    const nick = W < 30 + EPS && L < 44 - EPS ? 5 : stepAt(L, NICK);
    // A fifth of the length to the millimetre, 30 at most.
    const slotWidth = Math.min(30, whole(L / 5)), slotDepth = tongue / 2;
    const { tabSlotR } = board;

    // Half the width and the tongue together, up to the next millimetre (16 at W 20.6 with a tongue of 10), and half the
    // length at most (L 40.6: 20). Its round corner is a quarter of the sum's half, to the millimetre below, whatever the
    // length (16 at 120 x 120, where the sum's half is 67.5); 1 on a box 30 wide or less.
    // Its side on the back stands upright on a box 20 wide, which only an Outer size reaches (40 and 1999.6 x 20, 31 December 2026); 20.6 leans.
    const reach = (W + tongue) / 2;
    const wide = W > 30 + EPS;
    const inset = (W >= 30 - EPS ? 3 : 2) + board.dustStand;

    // The bottom, as on 112043: how far the lock goes past the middle; the ears, half the width and a third of the length
    // at most; the side flaps, by the room between the ears.
    const lock = W < 32 - EPS ? half(W / 4) : Math.max(whole(W / 5), Math.min(22, floor(W / 5) + 4));
    const count = L > 6 * W - EPS ? 4 : L > 3.75 * W - EPS ? 3 : L > 2.2 * W - EPS ? 2 : 1;
    const { ear, open, notches } = ampouleLockTopNotches(L, W, board.relief.r, count);
    const past = ear + Math.min(whole(lock), whole(open / 6), 10);
    const hook = Math.min(ear + whole(0.4 * open), Math.max(W / 2 + lock, past));
    const innerR = whole(lock / 4);
    // Square corners on an ear under 11 mm, and less where the side flap reaches little below its slant, as on 112043 (3 for
    // 4 at 50 x 50 on custom corrugated board as picked).
    const lockR = ear < 11 - EPS ? 0 : Math.max(0, Math.min(innerR, floor((hook - ear - 1) / (1 + Math.sin(Math.PI / 12)))));

    // A millimetre narrower than the last wall at most (28.5, 34.5, 38.5, 39.5 and 44.5 at W 30, 36, 40, 41 and 46; 45 from W 47).
    const glue = Math.min(glueWidth(2 * (L + W) - board.last), W - board.last - 1);
    return {
        // The ends lean by 15 degrees, less on a low box: each rises half the height less one board at most (12 sizes of 20.6 to 32
        // at 300 x 300, on 0.2, 0.55, 1, 1.5, 3 and 5 mm, and 0.5 mm before; 30 December 2026).
        glue, glueSlope: Math.min(TAN15, (H / 2 - board.t) / glue),
        tongue, tongueR: whole(tongue / 2), tongueAngle: 0, nick,
        slotDepth, tabDepth: tongue - slotDepth, slotWidth, slotR: Math.min(board.slotR, whole(slotDepth / 4)),
        // Pacdora sums in this order: slotDepth - tabLift falls a hundredth off its halves (12 at 1.01 mm, 11.49 at 2.01).
        tabHeight: Math.min(slotWidth / 2 - tabSlotR, slotDepth + board.tabLift - 2 * board.tabLift), tabSlotR,
        dust: Math.min(ceil(reach), floor(L / 2)), dustR: wide ? floor(reach / 4) : 1, dustAngle: W > 20 + EPS ? 13 : 0, dustGap: board.dustGap,
        dustStep: stepAt(L, NICK) - 2, dustNotchX: wide ? 3 : 2, dustNotchY: wide ? 3 : 2,
        lidRelief: Math.min(board.lidRelief, inset / 2), dustInset: inset, dustEnd: inset + board.dustLean, dustFoot: inset,
        lock, lockR, innerR, hook, slant: ear, hookAngle: 0,
        notches,
    };
}
