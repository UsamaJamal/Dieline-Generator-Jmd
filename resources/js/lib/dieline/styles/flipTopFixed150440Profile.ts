import type { BoxParams, FlapKey } from '@/types/design';
import { bleedFor } from '../boardKind';
import { flipTopFixed150440CutTop } from '../boardRange';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';
import { flipTopFixedBoard, flipTopFixedEarHeight, flipTopFixedRules, type FlipTopFixedBoard, type FlipTopFixedRules } from './flipTopFixedDrawing';

/**
 * The thickness Pacdora 150440 sets when one of these stocks is picked (every paper and A-flute at 600 x 300 x 60 mm, the
 * other flutes at 333 x 101 x 41 too; 30 December 2026).
 */
export const FLIP_TOP_FIXED_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5, 'corrugated-custom': 1.5,
    'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'white-custom': 0.5,
    'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'kraft-custom': 0.5, 'art-200g': 0.2, 'art-350g': 0.32, 'art-custom': 0.2,
};

/** Sets a size's limits and gives the size the box has: the customer's, or `base` (flapSpecs.ts). */
type Take = (key: FlapKey, base: number, min: number, max: number) => number;

/** Pacdora never draws this box higher than a quarter of its length: the tongue would have no room to come down. */
export const flipTopFixedHeight = (L: number, H: number) => Math.min(H, L / 4);

/** The box's own sizes in the order of Pacdora's Details tab: Liner (SD1, L2, L3, R1), Corner flaps (NX, R), Front flap side flaps (TRR), Bleed. */
export function flipTopFixed150440Details(p: BoxParams) {
    const { L, W, D, t } = dims(p), H = flipTopFixedHeight(L, D), board = flipTopFixedBoard(Math.min(t, flipTopFixed150440CutTop(L, W, H)), t), rules = flipTopFixedRules(L, W, H, board);
    return {
        L, W, H, own: t, board, rules,
        values: {
            liner: rules.liner, platform: rules.edge, innerWall: rules.shelf, endFlap: rules.linerFlap, rootRadius: rules.earFoot,
            cornerFlap: rules.cornerFlap, gapWidth: rules.gap, gapRadius: rules.gapRadius,
            wing: rules.ear, wingRadius: rules.earRadius,
            bleed: board.bleedMm,
        } satisfies Partial<Record<FlapKey, number>>,
    };
}

/**
 * For flapSpecs: what Pacdora's Details tab lets each value be (30 December 2026: 333 x 101 x 41 on E-flute, 600 x 300 x 100 on
 * custom boards from 0.2 to 3 mm and on B, C and A, 100 x 60 x 25 on 0.5 mm white, and narrow boxes on B). Where a lower limit
 * passes the upper one the upper one holds.
 *
 * - Liner from 15 (10 up to 0.8 mm board) to 20, SD1 from 10 (8 up to 0.8 mm) to 15.
 * - L2 from 5 past the liner to half way to the middle of the box, L3 from 10 to where the liner's flaps still have their slant and a board.
 * - R1 from 0.75 to the board, R from 0 to the board and half of NX, NX from 3 (2 up to 0.5 mm) to 3, or to 6 from 3 mm board.
 * - Corner flaps from a fifteenth of the width (10 at most) to half of it, and no longer than the walls are high.
 * - Front flap side flaps from 10 (5 up to 0.6 mm board) to the front flap's own height, and no wider than the corner flap leaves of
 *   the width. TRR from a tenth to eight tenths of them.
 * - Bleed from 2 to 10.
 */
export function flipTopFixedFlaps(p: BoxParams, take: Take): FlipTopFixedRules & { bleed: number } {
    const { L, W, H, board, rules, values: v } = flipTopFixed150440Details(p), { t, offset } = board, near = 1e-6;
    const whole = (n: number) => Math.floor(n + 0.5 + near), down = (n: number) => Math.floor(n + near), up = (n: number) => Math.ceil(n - near);
    /** `follows`: the limit hangs on a value the customer changed; until then the box's own value always fits. */
    const within = (key: Exclude<keyof typeof v, 'bleed'>, min: number, max: number, follows = false) => {
        const top = follows ? max : Math.max(max, v[key]);
        return take(key, v[key], Math.min(min, top, follows ? Infinity : v[key]), top);
    };
    const thin = t <= 0.8 + near;
    const liner = within('liner', thin ? 10 : 15, 20), edge = within('platform', thin ? 8 : 10, 15);
    const shelf = within('innerWall', liner + 5, (L / 2 - liner) / 2, liner !== v.liner);
    const linerFlap = within('endFlap', 10, shelf - board.slant - t, shelf !== v.innerWall);
    const earFoot = within('rootRadius', 0.75, offset);
    const cornerFlap = within('cornerFlap', Math.min(10, whole(W / 15)), Math.min(down(H - 3 + offset), down(W / 2)));
    const gap = within('gapWidth', t > 0.5 + near ? 3 : 2, t >= 3 - near ? 6 : 3);
    const gapRadius = within('gapRadius', 0, Math.min(offset, gap / 2), gap !== v.gapWidth);
    const ear = within('wing', t > 0.6 + near ? 10 : 5, Math.min(flipTopFixedEarHeight(H, board, earFoot), W - cornerFlap), earFoot !== v.rootRadius || cornerFlap !== v.cornerFlap);
    const earRadius = within('wingRadius', up(ear / 10), up(0.8 * ear), ear !== v.wing);
    return { ...rules, liner, edge, shelf, linerFlap, earFoot, cornerFlap, gap, gapRadius, ear, earRadius, bleed: take('bleed', v.bleed, 2, 10) };
}

/** The box's rules with what the customer set in Flap Details, mm. */
export const flipTopFixedSet = (rules: FlipTopFixedRules, f: Record<FlapKey, number>): FlipTopFixedRules => ({
    ...rules, liner: f.liner, edge: f.platform, shelf: f.innerWall, linerFlap: f.endFlap, earFoot: f.rootRadius,
    cornerFlap: f.cornerFlap, gap: f.gapWidth, gapRadius: f.gapRadius, ear: f.wing, earRadius: f.wingRadius,
});

/**
 * The print edge Pacdora draws for a bleed: as typed, but never under 3 mm on paper or 5 mm on corrugated, whatever the field holds. Read on
 * 350 g white and E-flute, and on both custom boards at 0.8 mm, where the sheet is the same and only this is not (30 December 2026).
 */
export function flipTopFixedBleed(typed: number, p: BoxParams) {
    const stock = p.measuredEditorStock;
    return Math.max(typed, stock ? (stock.startsWith('corrugated-') ? 5 : 3) : bleedFor(p, dims(p).t));
}

const round2 = (n: number) => Math.round(n * 100 + 1e-9) / 100;

/**
 * Pacdora's Info panel: inside, the liner and its edges stand at either end and side and the board's fit goes off every size;
 * outside are two boards less that fit, and the board once more over the width. Read at 333 x 101 x 41 and 600 x 300 x 100 on E-flute,
 * 600 x 300 x 100 on B, 200 x 140 x 45 on B, C (cut at 3 mm) and 350 g white, and 600 x 252 x 60 on A, 30 December 2026.
 */
export function flipTopFixed150440Sizes(L: number, W: number, H: number, own: number, rules: FlipTopFixedRules, board: FlipTopFixedBoard) {
    const fit = lidFit(own), skin = 2 * own - fit;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    return {
        inner: size(L - 2 * rules.liner - fit, W - 2 * rules.edge - fit, H - fit),
        knife: size(L, W, H),
        outer: size(L + skin, W + skin + board.t, H + skin),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}
