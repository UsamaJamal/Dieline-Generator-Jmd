import type { DielineResult, DielineSizeSpec, Panel, Pt } from '@/types/design';
import { bounds, distance, offset, polygonsToPath, pt, rect, round, segmentToPath, signedArea, union } from '../geometry';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import type { flipInsert150170Samples } from './flipInsert150170Profile';
import { withRollEndPrintMargin } from './mailer';
import { hinge } from './parts';

type Reading = (typeof flipInsert150170Samples)[string];

// Rows 0–25 are shared by the two measured layouts. On thin board the
// side walls fold directly onto the inner walls with no intervening rim.
const common: [id: string, score: number][] = [
    ['lid', 2], ['lid-dust-left', 3], ['lid-dust-right', 1], ['lid-front', 0],
    ['lid-front-ear-left', 5], ['lid-front-ear-right', 4],
    ['back', 8], ['ear-back-left', 6], ['ear-back-right', 7],
    ['front', 9], ['ear-front-left', 10], ['ear-front-right', 11],
    ['insert', 12], ['insert-left', 13], ['insert-right', 14], ['insert-back', 15],
    ['strip-left-top', 17], ['ledge-left', 20], ['strip-left-foot', 18], ['door-left', 21],
    ['strip-right-top', 22], ['ledge-right', 27], ['strip-right-foot', 25], ['door-right', 26],
];

const parse = (path: string) => svgPathToPolylines(path, { precise: true, arcSegments: 256 });
const safeGuides = new WeakMap<Reading, string>();

function polygon(points: Pt[]) {
    const ring = points.filter((p, i) => !i || distance(points[i - 1], p) > 1e-6);
    if (distance(ring[0], ring.at(-1)!) < 1e-6) ring.pop();
    return signedArea(ring) < 0 ? ring.reverse() : ring;
}

/** Fresh 150170 drawings at the recorded 313 × 202 × 62 mm Manufacture settings. */
export function measuredFlipInsert150170(
    panels: Panel[], row: Reading, bleed: number, sizes: DielineSizeSpec,
): DielineResult {
    const panel = (id: string) => panels.find(p => p.id === id)!;
    const faces = row.faces.map(path => polygon(parse(path)[0].pts));
    const scores = row.scores.map(([x, y, u, v]) => x > u || (x === u && y > v)
        ? hinge(pt(u, v), pt(x, y)) : hinge(pt(x, y), pt(u, v)));
    const place = (id: string, face: number, score: number) => {
        const p = panel(id);
        p.polygon = faces[face];
        p.hinge = scores[score];
    };
    common.forEach(([id, score], i) => place(id, i, score));
    panel('ledge-left').creases = [scores[16], scores[19]];
    panel('ledge-right').creases = [scores[23], scores[24]];
    const rim = faces.length === 31;
    place('side-left-inner', 24, rim ? 28 : 34);
    place('side-right-inner', 25, rim ? 29 : 35);
    if (rim) {
        place('side-left-roll', 26, 30);
        place('side-right-roll', 27, 31);
    }
    const cuts = parse(row.cut);
    // Paper masks follow the open knife slits. On the rolled stock the
    // four closed punches are explicit holes at the edges of the floor.
    const base = panel('base');
    if (rim) {
        const { minX, minY, width, height } = bounds([faces[30]]);
        base.polygon = rect(minX, minY, width, height);
        // The 0.001 mm clipping grid can merge adjacent samples on the
        // 1.5 mm radius ends. At 96 segments the widest slot still has
        // less than 0.005 mm chord error and survives the floor clipping.
        base.holes = svgPathToPolylines(row.cut, { precise: true, arcSegments: 96 })
            .slice(10, 14).map(cut => polygon(cut.pts));
    } else {
        base.polygon = faces[26];
        delete base.holes;
    }
    // Each side has three separate scores with two locking cuts between them.
    for (const [side, face, first] of [['left', rim ? 28 : 27, rim ? 35 : 31], ['right', rim ? 29 : 28, rim ? 32 : 28]] as const) {
        const wall = panel('side-' + side);
        const [a, b, c] = scores.slice(first, first + 3).sort((u, v) => u.a.y - v.a.y);
        wall.polygon = faces[face];
        wall.hinge = hinge(a.a, c.b);
        wall.hingeGaps = [hinge(a.b, b.a), hinge(b.b, c.a)];
    }
    panel('insert').holes = union([...faces.slice(16, 24), ...cuts.slice(-2).map(path => path.pts)]);
    // Keep the open door separators and U-shaped cuts as open strokes.
    const cutPath = cuts.map(({ pts, closed }) =>
        pts.map(({ x, y }, i) => (i ? 'L' : 'M') + round(x) + ' ' + round(y)).join(' ') + (closed ? ' Z' : ''),
    ).join(' ');
    const safePath = safeGuides.get(row) ?? polygonsToPath(offset(row.faces.map(d => svgPathToPolylines(d)[0].pts), -SAFE_MM));
    safeGuides.set(row, safePath);
    const bleedPath = bleed > 0 && bleed !== row.bleedMm ? polygonsToPath(offset(faces, bleed, true)) : '';
    const { width, height } = bounds([cuts[0].pts]);
    return withRollEndPrintMargin({
        panels, cutPath, creasePaths: scores.map(segmentToPath), safePath, bleed, bleedPath,
        foldPlane: 'center', overallSize: { width, height },
        sizes: { ...sizes, foldOffset: rim ? round(scores[30].a.x - scores[28].a.x) : 0 },
    }, row);
}
