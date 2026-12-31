import type { DielineResult } from '@/types/design';
import { type Line, furthestFrom, ourPiece, pathLines } from './pacdoraReading';

/** One row of a fixtures/dielines/knife-<id>.json: Pacdora's drawing at a size and board, as it answered it. */
export type KnifeRow = { size: number[]; t: number; tag: string; details: Record<string, (number | null)[]>; cut: string; crease: number[][] };

const corner = (lines: Line[]) => [Math.min(...lines.flat().map((p) => p.x)), Math.min(...lines.flat().map((p) => p.y))];
const from = (lines: Line[], [x, y]: number[]) => lines.map(([a, b]): Line => [{ x: a.x - x, y: a.y - y }, { x: b.x - x, y: b.y - y }]);

/** The furthest our cut and crease lie from Pacdora's, and Pacdora's from ours, whole sheet on whole sheet (tests only). */
export function knifeGaps(row: KnifeRow, result: DielineResult) {
    const theirs = pathLines([row.cut]), at = corner(theirs), ours = ourPiece(result);
    const cut = from(theirs, at);
    const crease = from(row.crease.map(([a, b, c, d]): Line => [{ x: a, y: b }, { x: c, y: d }]), at);
    // Pacdora marks where a second board hangs on the first with a crease of no length: no line to find on ours.
    const lines = crease.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 0.02);
    const both = (a: Line[], b: Line[], all = a) => Math.max(furthestFrom(a, b, 1).gap, furthestFrom(b, all, 1).gap);
    return { cut: both(cut, ours.cut), crease: both(lines, ours.crease, crease) };
}
