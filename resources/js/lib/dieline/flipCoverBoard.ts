import type { BoxParams } from '@/types/design';
import { foldsAsFlute } from './boardKind';
import { dims } from './styles/parts';

/**
 * The front rim (the strip between the front wall and its inner wall) Pacdora 151070 draws for each board
 * thickness, read from its sheet at 302 × 205.5 × 52 mm (Manufacture dimensions) on 2026-12-20. It is stepped,
 * not a formula we could recover, so it is kept as measured and interpolated between the measured boards; the
 * sheet in docs/pacdora-reverse-engineering/flip-covers-151070.md has the whole table.
 */
const RIM_BY_BOARD: [number, number][] = [
    [.2, .5], [.27, .5], [.32, 1], [.46, 1], [.5, 1.5], [.55, 1.5], [0.8, 2], [1, 3], [1.2, 3.5], [1.4, 4], [1.5, 5], [1.8, 5], [2, 5], [2.2, 6.5], [2.5, 9], [3, 9], [4, 12], [5, 15]];
export function flipCoverRim(t: number): number {
    const table = RIM_BY_BOARD;
    if (t <= table[0][0]) return 2.5 * t;
    if (t >= table[table.length - 1][0]) return 3 * t;
    const i = table.findIndex(([board]) => board >= t);
    const [[t0, r0], [t1, r1]] = [table[i - 1], table[i]];
    return r0 + ((t - t0) / (t1 - t0)) * (r1 - r0);
}

/** The rim of 150022: none in paper, and 3 mm from the thinnest flute on (read at 0.8, 0.9 and 1 mm, 2026-12-29). */
export const displayRim = (t: number) => (foldsAsFlute(t) ? Math.max(3, flipCoverRim(t)) : 0);

// Signed-in 151070 Manufacture drawing at the catalogue size, 21 Dec 2026.
// Offsets are measured independently. The 1.5 mm E profile retains its DXF.
export function flipCoverProfile(params: BoxParams) {
    if (params.style !== 'flip-cover-151070' || !params.flapSizes?.standard ||
        Object.entries(params.flapSizes).some(([k,v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const { L, W, D, t } = dims(params);
    if (Math.abs(L - 302) > 1e-6 || Math.abs(W - 205.5) > 1e-6 || Math.abs(D - 52) > 1e-6) return;
    const customPaper = params.measuredEditorStock === 'white-custom' || params.measuredEditorStock === 'kraft-custom';
    const board = customPaper && Math.abs(t - .8) < 1e-6 ? .8 : [.2,.26,.27,.32,.33,.35,.42,.46,.5,.55,1,1.2,3,4,5].find(n => Math.abs(n - t) < 1e-6);
    if (!board) return;
    const lidInset = Math.round(board * 20) / 20;
    const radius = board >= 3 ? (board + 1) / 2 : lidInset;
    const gap = board <= .5 ? 2 : board < 3 ? 3 : 2 * radius;
    const reach = board < 3 ? gap : Math.min(9, 2 * board);
    return { radius, gap, reach, lidInset, rimInset: board >= 3 ? radius : Math.round(board * 10) / 10,
        wingTrim: board === 5 ? 5 : board === 4 ? 1 : 0 };
}
