import type { BoxParams } from '@/types/design';
import { isSteppedCarton, SIX_GRID_MOST, sixGrid204030Top } from '../boardRange';
import { boardThickness } from '../boxKind';
import { sizeToMm } from '../geometry';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';
import { sixGridBoard, sixGridRules } from './sixGrid204030Drawing';

/** The flutes the box's step can hold under their own thickness: at that step they are cut thinner, but their room stays their own. */
const HELD: Partial<Record<ReturnType<typeof sixGrid204030Top>, { stock: string; own: number }>> = {
    f: { stock: 'corrugated-f', own: 1.2 }, aa: { stock: 'corrugated-aa', own: 10 }, bcb: { stock: 'corrugated-bcb', own: 11 },
};

/**
 * The thickness 204030 and 203010 are drawn with, and the one a flute keeps for its room (`own`), read 30 and 31 December 2026:
 * - A flute that the box's step holds under its own thickness (HELD) keeps that one as picked. Once a size, a thickness or the size mode
 *   is changed (`typedThickness`) its room goes by the thickness it shows: BCB-flute picked at an Outer 304 x 204 x 130 on 204030 and
 *   then turned to Inner is the plain 10 mm board, also in Manufacture after it.
 * - As Inner and as Outer the menu, its range and the thickness shown go by the numbers shown, but the board drawn by the box's
 *   Manufacture size: no thicker than its step allows and as thick as the flute is itself. BCB-flute at 10 mm is drawn 9 mm thick at an
 *   Inner 322 x 165 x 102 on 203010, 11 at 560 x 300 x 200, and 3 at an Outer 205 x 130 x 100 on 204030.
 */
export function steppedBoard(p: BoxParams): { t: number; own: number } {
    const { L, W, D: H, t } = dims(p), step = sixGrid204030Top(L, W, H);
    const moded = p.sizeMode === 'inner' || p.sizeMode === 'outer';
    const held = moded ? Object.entries(HELD).find(([at, { stock }]) => stock === p.measuredEditorStock && Math.abs(t - SIX_GRID_MOST[at as keyof typeof HELD]!) < 1e-3)?.[1] : HELD[step];
    const own = held && held.stock === p.measuredEditorStock && !p.typedThickness ? held.own : t;
    return { t: moded ? Math.min(own, SIX_GRID_MOST[step] ?? t) : t, own };
}

/** How thick (mm) the 3D folds a box's board: as thick as its sheet is drawn, which on 204030 and 203010 is not always the thickness in the field. `p` as it is drawn (drawingForMaterial). */
export const foldedThickness = (p: BoxParams): number => (isSteppedCarton(p.style) ? steppedBoard(p).t : sizeToMm(boardThickness(p), p));

/** What Pacdora 204030 draws a box of this size and board with. */
export function sixGrid204030Details(p: BoxParams) {
    const { L, W, D: H } = dims(p), { t, own } = steppedBoard(p);
    const board = sixGridBoard(t, undefined, own);
    return { L, W, H, own, board, rules: sixGridRules(L, W, H, board) };
}

/** The thickness each corrugated board opens with, mm; a box whose step ends lower cuts it to its own most (30 December 2026). */
export const SIX_GRID_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-custom': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5,
    'corrugated-bb': 6, 'corrugated-bc': 7, 'corrugated-ab': 8, 'corrugated-ac': 9, 'corrugated-aa': 10,
    'corrugated-bcb': 11, 'corrugated-bac': 12, 'corrugated-baa': 13, 'corrugated-aca': 14, 'corrugated-aaa': 15,
};

const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * Pacdora's Info panel: the inside is the Manufacture size less the board's room (`lidFit`), and two boards more off the
 * height; the outside is the Manufacture size less that room plus two boards each way. Read at 304 x 204 x 130 mm on E-flute
 * at every tenth from 1.1 to 2 mm, on custom board at 0.8, 2.9, 3.4, 5, 7, 9.5 and 10 mm and on 0.5 mm kraft, and at
 * 262.6 x 177 x 111 on 1 mm N-flute, 30 December 2026. A flute held under its `own` thickness keeps that one for its room and
 * its outside (BCB-flute at 10 mm: 290 x 190 x 96 inside, 312 x 212 x 138 outside).
 */
export function sixGrid204030Sizes(L: number, W: number, H: number, t: number, own = t) {
    const room = lidFit(own), inner = [L - room, W - room, H - room - 2 * t];
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    return {
        inner: size(inner[0], inner[1], inner[2]),
        knife: size(L, W, H),
        outer: size(...([L, W, H].map((v) => v - room + 2 * own) as [number, number, number])),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}
