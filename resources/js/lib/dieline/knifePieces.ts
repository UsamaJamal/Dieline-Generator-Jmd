import type { DielineResult, Pt } from '@/types/design';
import { type Line, furthestFrom, ourPiece, pathLines } from './pacdoraReading';

/** One row of a rigid box's fixtures/dielines/knife-<id>.json: every board and wrap as Pacdora drew them, by our part's name. */
export type KnifePiecesRow = { size: number[]; t: number; tag: string; outside: number[]; pieces: Record<string, { cut: string; crease: number[][] }> };

const placed = (cut: Line[], crease: Line[], turn: (p: Pt) => Pt) => {
    const turned = (lines: Line[]) => lines.map(([a, b]): Line => [turn(a), turn(b)]);
    const all = turned(cut), points = all.flat();
    const [x, y] = [Math.min(...points.map((p) => p.x)), Math.min(...points.map((p) => p.y))];
    const at = (lines: Line[]) => lines.map(([a, b]): Line => [{ x: a.x - x, y: a.y - y }, { x: b.x - x, y: b.y - y }]);
    return { cut: at(all), crease: at(turned(crease)) };
};

/**
 * Per part, the furthest our cut and crease lie from Pacdora's, and Pacdora's from ours (tests only). A part may lie on
 * our sheet turned, or seen from its other side: the best of the eight ways to lay it down counts
 * (`ways` 1: only as Pacdora lays it).
 */
export function knifePieceGaps(row: KnifePiecesRow, result: DielineResult, ways = 8) {
    const both = (a: Line[], b: Line[], all = a) => Math.max(furthestFrom(a, b, 1).gap, furthestFrom(b, all, 1).gap);
    return Object.entries(row.pieces).map(([part, piece]) => {
        const theirs = placed(pathLines([piece.cut]), piece.crease.map(([a, b, c, d]): Line => [{ x: a, y: b }, { x: c, y: d }]), (p) => p);
        // A crease of no length only marks where one board hangs on another.
        const creases = theirs.crease.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 0.02);
        const our = ourPiece(result, part);
        let best = { part, cut: Infinity, crease: Infinity };
        for (let k = 0; k < ways && best.cut + best.crease > 0.06; k++) {
            const ours = placed(our.cut, our.crease, ({ x, y }) => {
                const [u, v] = k & 4 ? [y, x] : [x, y];
                return { x: k & 1 ? -u : u, y: k & 2 ? -v : v };
            });
            const gap = { part, cut: both(theirs.cut, ours.cut), crease: both(creases, ours.crease, theirs.crease) };
            if (Math.max(gap.cut, gap.crease) < Math.max(best.cut, best.crease)) best = gap;
        }
        return best;
    });
}
