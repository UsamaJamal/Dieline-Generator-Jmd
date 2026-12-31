import type { BoxParams } from '@/types/design';
import { ampoule10201801CutTop } from '../boardRange';
import { ampouleLockTopRules, type AmpouleLockTopBoard } from './ampouleLockTopRules';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';

const near = 1e-9;
/** To the nearest 0.05 mm, as Pacdora's own sum falls: 1.5 x 0.35 is a hair under 0.525 and comes out 0.5. */
const twentieth = (v: number) => Math.round(v * 20) / 20;

/**
 * Custom corrugated board of 1 mm has wider reliefs, room and bottom flaps on the drawing Pacdora shows when it is picked.
 * Once its thickness was typed it is the N-flute drawing (30 December 2026). 112043 and 11208301 do the same.
 */
const drawnWide = (stock: string | undefined, t: number, typed?: boolean) => stock === 'corrugated-custom' && !typed && Math.abs(t - 1) < 0.0013;

/**
 * The allowances a board draws with on Pacdora 10201801, read on 30 December 2026.
 * - `lidFit` is Pacdora's room for a board, as on 156260: half of it is the dust flaps' gap up to 0.5 mm and, on flute, the
 *   bottom reliefs' radius (0.5 at 0.8 to 0.82 mm, 0.55 from 0.83 to 0.9, 0.5 again from 0.91).
 * - the tongue's crease lies 1.5 boards below the lid's cut edge up to 0.5 mm, one board above that, to 0.05 mm.
 * - the round between lid and dust flap is 1.3 boards up to 0.5 mm, 1.2 above, to 0.05 mm, and 1 at most below 1 mm; under
 *   0.35 mm there is none and the dust flaps' creases stand level with the lid's.
 * - over 1.5 mm those creases stand half the room below the lid's, and the dust flap's end 2 mm further in than its foot.
 * - a board drawn thinner than its `own` (ampoule10201801CutTop) keeps its own room in the three places it goes: the bottom reliefs,
 *   the dust flaps' drop and, up to 0.5 mm, their gap; reliefs and gap no wider than the board it is drawn on.
 * - the last wall is 0.5 mm short under 0.6 mm, 1 mm to 4.19 and 2 mm from 4.2.
 */
export function ampouleLockTopBoard(t: number, stock?: string, wide = false, own = t): AmpouleLockTopBoard {
    const flute = stock ? stock.startsWith('corrugated-') : t >= 0.8 - near;
    const thin = t <= 0.5 + near, stepped = t >= 0.35 - near;
    const tongueRise = twentieth(thin ? 1.5 * t : t);
    const thick = t > 1.5 + near, room = lidFit(own) / 2;
    // The bottom relief: its centre lies its radius less a third of it (to the half and the tenth) below the crease.
    const r = wide ? 1 : flute ? Math.min(room, t) : 0.5, even = Math.round(r * 2 - near) / 2;
    return {
        t, last: t >= 4.2 - near ? 2 : t >= 0.6 - near ? 1 : 0.5, tongueInset: t, tongueRise, nickDrop: twentieth(t), nickR: Math.min(t, tongueRise),
        dustDrop: thick ? room : stepped ? t : 0, lidRelief: stepped ? Math.min(t < 1 - near ? 1 : Infinity, twentieth((thin ? 1.3 : 1.2) * t)) : 0,
        dustGap: thin ? Math.min(room, t) : t, dustStand: twentieth(t), dustLean: thick ? 2 : 1, slotR: Math.round(t), tabSlotR: t,
        relief: { r, raise: Number((2 * r - even - Math.round(even / 0.3) / 10).toFixed(6)) }, fit: Math.min(t / 2, 0.5), tabLift: t / 2, bleedMm: flute ? 5 : 3,
    };
}

const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * Pacdora's Info panel: the inside is the Manufacture size less the board's room (`lidFit`; two boards on custom corrugated
 * board as picked), and less one `dustDrop` more off the height. The outside is the inside plus two boards, four on the
 * height; F-flute's wall is 1.2 mm there at 1 and at 1.2 mm, custom corrugated board as picked 1.5 and the height's own two more.
 * Room and walls are those of the box's `own` board also where it is drawn on a thinner one (ampoule10201801CutTop); only the
 * height's two more are the board drawn. Read on 31 December 2026 at 13 sizes on A, B, C and BE-flute, L 60, 160 and 210, W 30 and
 * 80 and two low boxes: C at 160 x 100 x 120 is 163 x 103 x 126.5 outside, 161 long 164 x 103 x 128.5.
 */
export function ampouleLockTop10201801Sizes(L: number, W: number, H: number, board: AmpouleLockTopBoard, own: number, stock?: string, typed?: boolean) {
    const wide = drawnWide(stock, own, typed), room = wide ? 2 * own : lidFit(own);
    const wall = wide ? 1.5 * own : stock === 'corrugated-f' ? 1.2 : own;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    const inner = [L - room, W - room, H - room - board.dustDrop];
    return {
        inner: size(inner[0], inner[1], inner[2]),
        knife: size(L, W, H),
        outer: size(inner[0] + 2 * wall, inner[1] + 2 * wall, inner[2] + 2 * wall + 2 * board.t),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}

/**
 * The sizes numbers typed as Inner or Outer are counted with: those of a box in this board, drawn as one whose Manufacture size are the
 * numbers typed (`shown`, mm). So on C-flute an Outer 163 x 103 x 126.5 is 160 x 100 x 118, which then shows 124.5 for its height, being cut on
 * 3 mm; 180 x 150 x 50 shows 48, but 49.95 shows 49.95; Inner 60 x 50 x 94 on B-flute shows 93. Every number is counted again from what is
 * shown when the next is typed (on A-flute 214 x 124 x 159 shows 168 for a height of 170, and 166 after a width of 130). 31 December 2026.
 */
export function ampouleLockTop10201801Typed(p: BoxParams, shown?: { length: number; width: number; depth: number }) {
    const { L, W, H, own } = ampouleLockTop10201801Details(p), wide = drawnWide(p.measuredEditorStock, own, p.typedThickness);
    const cut = shown ? Math.min(own, ampoule10201801CutTop(shown.length, Math.min(shown.width, shown.length), shown.depth)) : own;
    return ampouleLockTop10201801Sizes(L, W, H, ampouleLockTopBoard(cut, p.measuredEditorStock, wide, own), own, p.measuredEditorStock, p.typedThickness);
}

/** The size the box is drawn at, its board, every rule's value, and those values under the names of the Details panel. */
export function ampouleLockTop10201801Details(p: BoxParams) {
    const { L, D: H, t: own, ...size } = dims(p);
    // Pacdora draws a width above the length as the length (50 x 100 and 50 x 200 typed came out 50 x 50).
    const W = Math.min(size.W, L), t = Math.min(own, ampoule10201801CutTop(L, W, H));
    const board = ampouleLockTopBoard(t, p.measuredEditorStock, drawnWide(p.measuredEditorStock, own, p.typedThickness), own), rules = ampouleLockTopRules(L, W, H, board);
    // As Pacdora writes it: 16.175 comes out 16.17, 12.075 as 12.08.
    const clean = (v: number) => Number(v.toFixed(2));
    return {
        L, W, H, t, own, board, rules,
        values: {
            glue: rules.glue, glueAngle: Math.round(Math.atan(rules.glueSlope) * 180 / Math.PI * 100) / 100,
            tuck: rules.tongue, lock: rules.nick, tuckRadius: rules.tongueR, tuckAngle: rules.tongueAngle, tuckGap: board.tongueInset,
            lockOffset: board.tongueRise, lockNotch: board.nickDrop, lockRadius: board.nickR,
            dust: rules.dust, dustRadius: rules.dustR, dustAngle: rules.dustAngle, dustGap: rules.dustGap, dustFoot: rules.dustStep,
            dustShoulderWidth: rules.dustNotchX, dustShoulderHeight: rules.dustNotchY, dustLidGap: rules.dustInset, dustLidTop: rules.dustEnd,
            dustLidFoot: rules.dustFoot, dustRelief: clean(rules.lidRelief), dustOffset: board.dustDrop,
            // S1 counts the notches past the first; K3 is how far a side flap reaches below its slant.
            notchDepth: rules.lock, lockCount: rules.notches.length - 1, sideTab: clean(rules.hook - rules.slant), autoAngle: 0,
            sideTabRadius: rules.lockR, tongueRadius: rules.innerR, baseRadius: board.relief.r, baseRaise: board.relief.raise,
            slotDepth: rules.slotDepth, slitRadius: rules.tabSlotR, slotWidth: rules.slotWidth, slotRadius: rules.slotR, tabTopRadius: clean(rules.tabHeight),
            bleed: board.bleedMm,
        },
    };
}
