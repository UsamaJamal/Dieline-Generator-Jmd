import type { BoxParams, FlapKey, FlapSizes } from '@/types/design';
import type { TakeFlap } from '../flapSpecs';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';
import { tuckEndHandleEndRadius, tuckEndHandleGlueSlope, tuckEndHandleNotches, tuckEndHandleRules, type TuckEndHandleBoard, type TuckEndHandleRules } from './tuckEndHandleDrawing';

/**
 * The thickness Pacdora 112043 sets when one of these stocks is picked: its three corrugated
 * stocks all read 1 mm, and a custom paper opens at the value its menu showed (23 December 2026).
 */
export const TUCK_END_HANDLE_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1, 'corrugated-custom': 1, 'white-custom': .5, 'kraft-custom': .5, 'art-custom': .2,
};

/**
 * Custom corrugated board of 1 mm has wider reliefs, room and walls on the drawing Pacdora shows when it is picked, at any
 * size. Once its thickness was typed it is the N-flute drawing, and a size edit turns the material itself to N-flute
 * (`fitStockToSize`), 29 and 30 December 2026. 11208301 does the same.
 */
const drawnWide = (stock: string | undefined, t: number, typed?: boolean) => stock === 'corrugated-custom' && !typed && Math.abs(t - 1) < .0013;

const half = (v: number) => Math.round(v * 2 + 1e-9) / 2;

/**
 * The allowances a board draws with, read off Pacdora's DXF exports of 112043 on its 16 stocks
 * (23 December 2026). Paper: the ridge is two boards, the glue flap's stop and the slit's nicks are
 * the caliper to the nearest half millimetre (none at 0.2 mm). N and F flute draw alike; custom
 * corrugated board has wider reliefs and flap insets as picked (see drawnWide).
 */
export function tuckEndHandleBoard(t: number, stock?: string, wide = false): TuckEndHandleBoard {
    const flute = stock ? stock.startsWith('corrugated-') : t > .8;
    // Flute: a flap's inset and a relief's radius are half of Pacdora's room for the board: 0.5 at 0.8 and 0.81 mm, 0.55 at
    // 0.84, 0.85, 0.86, 0.89 and 0.9, and 0.5 again at 0.91, 0.92, 0.94, 0.95, 0.96, 0.99 and 1 mm (25 x 25 x 25 and
    // 300 x 150 x 250; 25 and 28 December 2026). The relief cuts 0.2 into the wall, 0.15 where its radius is 0.55.
    const odd = flute && t <= .9 + 1e-9 ? Number(Math.max(0, lidFit(t) / 2 - .5).toFixed(6)) : 0;
    // Custom white paperboard at 0.2 to 0.8 mm (120.6 x 60.6 x 200.6 and 300 x 150 x 250, 28 December 2026): wall 4 is 0.5
    // narrower up to 0.59 mm and 1 from 0.6, as on Pacdora 11208301.
    return {
        t, ridge: 2 * t, last: flute || t >= .6 - 1e-9 ? 1 : .5, inset: (wide ? 1 : .5) + odd, glueStop: half(t),
        relief: wide ? { r: 1 + odd, h: .3 - odd } : { r: .5 + odd, h: .2 - odd }, fit: t / 2, slitPlay: .5, slitNick: half(t),
        bleedMm: flute ? 5 : 3,
    };
}

export function tuckEndHandle112043Board(p: BoxParams): TuckEndHandleBoard {
    const { t } = dims(p);
    // With the numbers of another board held in Details, BR's 0.5 with them, custom flute as picked is the N-flute drawing (31 December 2026).
    const held = p.flapSizes?.baseRadius === undefined ? Infinity : Number(p.flapSizes.baseRadius) * (p.unit === 'in' ? 25.4 : 1);
    return tuckEndHandleBoard(t, p.measuredEditorStock, held > .99 && drawnWide(p.measuredEditorStock, t, p.typedThickness));
}

/**
 * Pacdora's Info panel for 112043 at the default size, 16 stocks (23 December 2026): the inside is the
 * Manufacture size less `room`, the outside is the inside plus two walls `wall` thick, and the height
 * two boards more for the bottom's two layers. The room is Pacdora's own for a board, the same as in the drawing: 0.3 at
 * 0.3 mm, 0.9 at 0.7 mm (custom white) and 1.1 at 0.9 mm (custom corrugated, 300 x 60 x 100, 28 December 2026), 1 at 1 mm;
 * the wall is t. At 1 mm F-flute has a 1.2 mm wall and the custom board, as picked, a room of 2 and a 1.5 mm wall.
 */
export function tuckEndHandle112043Sizes(L: number, W: number, H: number, t: number, stock?: string, typed?: boolean) {
    const wide = drawnWide(stock, t, typed);
    const room = wide ? 2 * t : t > .9 + 1e-9 ? Math.max(1, Math.floor(t / .75 + 1e-9)) : lidFit(t);
    const wall = wide ? 1.5 * t : stock === 'corrugated-f' ? 1.2 * t : t;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    return {
        inner: size(L - room, W - room, H - room),
        knife: size(L, W, H),
        outer: size(L - room + 2 * wall, W - room + 2 * wall, H - room + 2 * wall + 2 * t),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}
const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * The box's own sizes as Pacdora's Details panel names them, each one out of the drawing's rules.
 * At the default (120.6 x 60.6 x 200.6 mm, 0.5 mm) they are the panel's numbers of 23 December 2026:
 * glue 16 (GT 15), snap-lock 16 (S1 0, K3 15.8, MT 15, MR 4, MR1 0, BR 0.5, RY 0.3), gable top 67
 * (T 5, R 13, SD 1), thumb cut 22 (Y 11, SP 13), handle 72.5 (SW 17, R1 5.5, SP1 33.5), bleed 3.
 * The panel was read at that size and board only.
 */
export function tuckEndHandle112043Details(p: BoxParams) {
    const { L, D: H, ...size } = dims(p);
    // Pacdora draws a width above the length as the length.
    const W = Math.min(size.W, L);
    const board = tuckEndHandle112043Board(p), rules = tuckEndHandleRules(L, W, H, board);
    const clean = (v: number) => Math.round(v * 1e4) / 1e4;
    return {
        L, W, H, board, rules,
        values: {
            glue: rules.glue, glueAngle: 15,
            // K3: how far a dust flap reaches below the ear of lock flap 1 that it lies on.
            notchDepth: rules.lock, lockCount: rules.notches.length - 1, sideTab: clean(rules.dust - rules.ears[0]), autoAngle: 15, sideTabRadius: rules.lockR,
            // The corners between the notches, on both flaps: none with one notch (S1 typed there leaves them square).
            tongueRadius: rules.notches.length > 1 ? rules.lockR : 0,
            baseRadius: board.relief.r, baseRaise: clean(board.relief.r - board.relief.h),
            roof: rules.roof, tuckAngle: 5, tuckRadius: rules.tuckR, ridge: board.ridge,
            thumbWidth: 2 * rules.thumbR, thumbDepth: rules.thumbR, lockOffset: rules.thumbDrop,
            // SP1: from the tuck crease to the far edge of the tuck's slot, half the roof. The roofs' slots are its mirror and the gussets are cut down to their foot.
            handleWidth: rules.slotW, handleHeight: rules.slotH, handleRadius: rules.slotR, handleTop: clean(rules.roof / 2),
            bleed: board.bleedMm,
        },
    };
}

type OwnSizes = Pick<ReturnType<typeof tuckEndHandle112043Details>, 'L' | 'W' | 'H' | 'board' | 'rules'>;

/**
 * The drawing with the numbers of the Details panel in it (31 December 2026, one number typed at a time and four sittings).
 * What Pacdora moves with a number: SP1 the slots of the roofs, the gussets' cut and the roof's glue tab; GT the glue tab's foot too.
 * A box saved before that day has only the numbers typed, never GT: what was not read of them stays as it was drawn then.
 */
export function tuckEndHandle112043Typed({ L, W, H, board, rules }: OwnSizes, f: Record<FlapKey, number>, typed: FlapSizes): { board: TuckEndHandleBoard; rules: TuckEndHandleRules } {
    const saved = typed.glueAngle === undefined, stock = { ...board, ridge: f.ridge, relief: { r: f.baseRadius, h: f.baseRadius - f.baseRaise } };
    const ear = rules.ears[0], dust = ear + f.sideTab, notch = f.roof + f.ridge - f.handleTop, thumbR = f.thumbWidth / 2;
    return {
        board: stock,
        rules: {
            ...rules, glue: f.glue, glueSlope: saved ? rules.glueSlope : tuckEndHandleGlueSlope(H, stock, f.roof, f.glue, f.glueAngle),
            roof: f.roof, notch, tab: Math.floor(W / 2 * notch / f.roof + 1e-9),
            slotW: f.handleWidth, slotH: f.handleHeight, slotR: f.handleRadius,
            tuckR: f.tuckRadius, tuckLean: f.tuckAngle, thumbR, thumbH: f.thumbDepth, thumbDrop: f.lockOffset,
            // Where the cut's foot comes to lie, as on the untouched box: Pacdora's place of it with typed numbers was not read.
            slit: saved ? rules.slit : half(f.lockOffset + f.thumbDepth / 4),
            lock: f.notchDepth, lockR: f.tongueRadius,
            endR: saved ? (typed.sideTabRadius === undefined ? rules.endR : f.sideTabRadius) : tuckEndHandleEndRadius(L, W, dust, ear, f.sideTabRadius, f.autoAngle), dustLean: f.autoAngle,
            depth: Math.max(W / 2 + f.notchDepth, dust), notches: tuckEndHandleNotches(L, ear, Math.round(f.lockCount) + 1), dust,
        },
    };
}

/**
 * The limits of the Details fields, read on 350 g white (0.5 mm) at the default size on 31 December 2026, one number typed too low and too
 * high at a time. Those of the roof, the lock's least, SP's least, the slot's width and the glue flap's most also held at other sizes, with
 * the numbers of the default box kept there. A size of the box's own is always taken.
 */
export function tuckEndHandle112043Flaps(params: BoxParams, take: TakeFlap) {
    const { L, W, H, board, rules, values: v } = tuckEndHandle112043Details(params);
    const typed = (key: keyof typeof v) => params.flapSizes?.[key] !== undefined;
    const within = (key: keyof typeof v, min: number, max: number) => take(key, v[key], Math.min(min, v[key]), Math.max(max, v[key]));
    const upTo = (key: keyof typeof v, min: number, max: number, from: number = v[key]) => take(key, from, Math.min(min, max), max);
    take('baseRadius', v.baseRadius, v.baseRadius, v.baseRadius);
    // The least glue flap was not read: the page took no notice of a typed 0.
    within('glue', 8, W - 1.5);
    take('glueAngle', v.glueAngle, 0, 45);

    // S1 is the number of notches past the first: three notches at most, or the box's own number.
    const open = L - 2 * rules.ears[0], count = 1 + Math.round(within('lockCount', 0, 2));
    const most = Math.floor(W / 2 - 1 + 1e-9), notch = open / (2 * count - 1);
    const lock = within('notchDepth', Math.round(W / 5 + 1e-9), most);
    // 29 with one notch, 12 (a notch) with three; ours between.
    (count === rules.notches.length ? within : upTo)('sideTab', 10, Math.min(most, count === 1 ? Math.floor(open / 2 + 1e-9) : Math.round(notch + 1e-9)));
    take('autoAngle', v.autoAngle, 0, 20);
    const round = within('sideTabRadius', 0, lock / 2);
    // MR1 takes nothing at the default size, where it is 0 and has no corner to round; it stays with the others. A box saved with MR alone keeps it on every corner.
    take('tongueRadius', typed('sideTabRadius') && !typed('tongueRadius') && v.tongueRadius ? round : v.tongueRadius, 0, Math.min(lock, notch) / 2);
    take('baseRaise', v.baseRaise, 0, v.baseRadius);

    const high = Math.round(.9 * H + 1e-9);
    const roof = upTo('roof', Math.round(.75 * W + 1e-9), high);
    const lean = take('tuckAngle', v.tuckAngle, 0, 15);
    // The tuck's outer edge, where its sides have leaned in: 109 at a length of 120.6, 68.5 at 80.
    const edge = half(L - 2 * roof * Math.tan(lean * Math.PI / 180));
    take('ridge', v.ridge, board.t, 3 * board.t);
    within('tuckRadius', 0, Math.min(Math.round(roof / 2 + 1e-9), Math.max(0, edge / 2)));

    // The slot and SP1 hold each other: SW goes to SP1 at most, SP1 from SW to half the roof.
    const set = Number(params.flapSizes?.handleTop) * (params.unit === 'in' ? 25.4 : 1);
    const reach = typed('handleHeight') && typed('handleTop') && Number.isFinite(set) ? Math.min(set, roof / 2) : roof / 2;
    const slot = upTo('handleHeight', 1, reach), top = upTo('handleTop', slot, roof / 2);
    const width = within('handleWidth', 1, edge);
    upTo('handleRadius', 0, Math.min(slot / 2, width / 2));

    const thumb = within('thumbWidth', 3, edge);
    // A box saved with a thumb width alone keeps its half circle.
    const deep = upTo('thumbDepth', 3, thumb / 2, typed('thumbDepth') ? v.thumbDepth : thumb / 2);
    const drop = [Math.round(roof / 10 + 1e-9), roof - top - deep];
    if (roof === v.roof && top === v.handleTop && deep === v.thumbDepth) within('lockOffset', drop[0], drop[1]);
    else upTo('lockOffset', drop[0], drop[1]);
    // A bleed typed below the stock's own is drawn at the stock's (3 on paper, 5 on flute). The most was not read.
    take('bleed', v.bleed, v.bleed, 10);
}
