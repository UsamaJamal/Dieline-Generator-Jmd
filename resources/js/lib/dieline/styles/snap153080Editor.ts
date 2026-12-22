import type { DielineResult, Panel, Pt } from '@/types/design';
import { distance, offset, polygonToPath, polygonsToPath, pt, segmentToPath, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { hinge } from './parts';
import type { snap153080Row } from './snap153080Profile';

type Reading = NonNullable<ReturnType<typeof snap153080Row>>;

// Scores on the two ends are each split into three on single-score
// boards. The locking flaps then attach directly to the end walls.
const layout: Record<string, [face: number, doubleScore?: number, singleScore?: number]> = {
    back: [0, 2, 2], front: [1, 4, 6], base: [2],
    'left-dust-back': [3, 6, 10], 'left-dust-front': [4, 7, 11],
    'right-dust-back': [5, 11, 15], 'right-dust-front': [6, 10, 14],
    'side-left': [7, 5, 9], 'side-right': [8, 3, 5],
    'lid-left': [9, 8, 12], 'lid-right': [10, 9, 13],
    'left-lid-ear-back': [11, 12, 16], 'left-lid-ear-front': [12, 13, 17],
    'right-lid-ear-back': [13, 15, 19], 'right-lid-ear-front': [14, 14, 18],
    'back-lock': [15, 16, 0], 'front-lock': [16, 17, 1],
    'back-roll': [17, 0], 'front-roll': [18, 1],
};

function polygon(points: Pt[]) {
    const ring = points.filter((p, i) => !i || distance(points[i - 1], p) > 1e-6);
    if (distance(ring[0], ring.at(-1)!) < 1e-6) ring.pop();
    return signedArea(ring) < 0 ? ring.reverse() : ring;
}

const guides = new WeakMap<Reading, string>();

export function snap153080Sheet(row: Reading, pieces: Panel[], bleed: number): DielineResult {
    const single = row.panels.length === 17;
    const panels = single ? pieces.filter(p => !p.id.endsWith('-roll')) : pieces;
    const scores = row.scores.map(([x, y, u, v]) => hinge(pt(x, y), pt(u, v)));
    // Sample the broad opposing arcs closely enough to retain both
    // horizontal extrema after rounding the tool path to 0.001 mm.
    const parse = (path: string) => svgPathToPolylines(path, { precise: true, arcSegments: 1024 });
    const cuts = parse(row.cut);
    for (const panel of panels) {
        const [face, double, direct] = layout[panel.id];
        panel.polygon = polygon(parse(row.panels[face])[0].pts);
        delete panel.holes;
        if (panel.id === 'base' && !single) panel.holes = cuts.slice(1).map(c => polygon(c.pts));
        if (single && panel.id === 'front-lock') panel.parentId = 'front';
        if (single && panel.id === 'back-lock') panel.parentId = 'back';
        const index = single ? direct : double;
        if (index === undefined) continue;
        if (single && (face === 0 || face === 1)) {
            panel.creases = scores.slice(index, index + 3);
            panel.hinge = hinge(scores[index].a, scores[index + 2].b);
        } else panel.hinge = scores[index];
    }
    // The outer perimeter can return to its start without an SVG Z.
    // The U-shaped slits must stay open even where they cross a score.
    const cutPath = cuts.map((path, i) => {
        const d = polygonToPath(path.pts);
        return i === 0 || path.closed ? d : d.replace(/ Z$/, '');
    }).join(' ');
    const bleedPath = bleed === row.bleedMm
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true }).map(c => c.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : bleed > 0 ? polygonsToPath(offset([cuts[0].pts], bleed, true)) : '';
    let safePath = guides.get(row);
    if (safePath === undefined) {
        safePath = polygonsToPath(offset(row.panels.map(d => polygon(svgPathToPolylines(d)[0].pts)), -SAFE_MM));
        guides.set(row, safePath);
    }
    const [height, width] = row.labels;
    return { panels, cutPath, creasePaths: scores.map(segmentToPath), safePath, bleedPath, bleed, dxfBleed: bleed > 0,
        overallSize: { width, height }, foldPlane: 'center' };
}
