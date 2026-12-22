import type { DielineResult } from '@/types/design';
import { bounds, polygonToPath, pt, segmentToPath } from '../geometry';
import { svgPathToPolylines } from '../svgPath';

type Capture = { t: number; cut: string; scores: number[][]; bleed: string; bleedMm: number };

/**
 * Both Manufacture drawings use two pieces separated by 20 mm of space.
 * Partition by the centre of the gap before shifting to the individual
 * cut origins. One part can have multiple slits or several closed holes.
 */
export function twoPieceEditor(result: DielineResult, row: Capture, left: string, right: string) {
    const extents = (part: string) => bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
    const a = extents(left),
        b = extents(right);
    const split = (a.maxX + b.minX) / 2;
    const cuts = svgPathToPolylines(row.cut, { precise: true });
    const bleeds = svgPathToPolylines(row.bleed, { precise: true });
    // Both references include a short marker entirely within an existing
    // crease. Exclude only that duplicate pass at the end of the list.
    const scores = row.scores.filter(
        ([x, y, u, v], i) =>
            !(
                (left === 'base' && i === 24 && x === u && Math.abs(v - y) < 0.00101) ||
                (left === 'drawer' && i === 32 && y === v && Math.abs(u - x) < 0.00011)
            ),
    );
    const paths = (part?: string) => {
        const keep = (x: number) => part === undefined || (part === left ? x < split : x > split);
        const origin = part === left ? a : part === right ? b : { minX: 0, minY: 0 };
        const shift = (x: number, y: number, d = 0) => pt(x - origin.minX - d, y - origin.minY - d);
        const outline = (paths: typeof cuts, d = 0) =>
            paths
                .filter((p) => keep(p.pts[0].x - d))
                .map((p) => {
                    const path = polygonToPath(p.pts.map((q) => shift(q.x, q.y, d)));
                    return p.closed ? path : path.replace(/ Z$/, '');
                })
                .join(' ');
        return {
            cutPath: outline(cuts),
            creasePaths: scores.filter(([x]) => keep(x)).map(([x, y, u, v]) => segmentToPath({ a: shift(x, y), b: shift(u, v) })),
            bleedPath: outline(bleeds, row.bleedMm),
        };
    };
    return { ...result, ...paths(), bleed: row.bleedMm, dxfBleed: true, partPaths: { [left]: paths(left), [right]: paths(right) } };
}
