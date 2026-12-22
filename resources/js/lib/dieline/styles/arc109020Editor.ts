import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { cleanPolygon, polygonsToPath, pt, segmentToPath, signedArea } from '../geometry';
import profiles from '../reference/arc-109020-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { dims, hinge } from './parts';

/** Only fresh 109020 Manufacture selections at an observed size, stock and caliper. */
export function arc109020Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !p.flapSizes?.standard || !stock || stock.includes('-custom-') || !Object.hasOwn(profiles, stock)
        || p.style !== 'reverse-tuck' || !p.options?.arcOverlap || p.construction !== 'folding'
        || Object.entries(p.options).some(([k, v]) => k !== 'arcOverlap' && v)
        || Object.entries(p.flapSizes).some(([k, v]) => v !== undefined && !['standard', 'bleed'].includes(k))) return;
    const { L, W, D, t } = dims(p);
    if (Math.abs(L - 163.5) + Math.abs(W - 62) + Math.abs(D - 208) > 1e-6) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(row.t - t) <= 1e-6) return row;
    const alternate = stock + '-' + Number(t.toFixed(6));
    if (stock.endsWith('-custom') && Object.hasOwn(profiles, alternate)) return profiles[alternate as keyof typeof profiles];
}

type Drawing = NonNullable<ReturnType<typeof arc109020Profile>>;

// The front wall stays at the root, with the same IDs as the original
// template and the independently recorded 109020 demo orientations.
const indices: Record<string, [face: number, parent?: string, score?: number]> = {
    back: [1, 'side-1', 5], 'side-1': [4, 'front', 9], front: [7], 'side-2': [10, 'front', 7],
    glue: [0, 'back', 2], 'arc-top-0': [2, 'back', 0], 'arc-bottom-0': [3, 'back', 1],
    'arc-top-1': [5, 'side-1', 3], 'arc-bottom-1': [6, 'side-1', 4],
    'arc-top-2': [8, 'front', 6], 'arc-bottom-2': [9, 'front', 8],
    'arc-top-3': [11, 'side-2', 10], 'arc-bottom-3': [12, 'side-2', 11],
};

export function measuredArc109020(row: Drawing, bleed = row.bleedMm): DielineResult {
    const panels = Object.entries(indices).map(([id, [face, parentId, score]]): Panel => {
        const points = cleanPolygon(svgPathToPolylines(row.faces[face], { precise: true, arcSegments: parentId === 'back' ? 256 : 128 })[0].pts);
        const panel: Panel = {
            id, name: id.replace(/(^|-)(.)/g, (_, gap, letter) => (gap ? ' ' : '') + letter.toUpperCase()),
            polygon: signedArea(points) > 0 ? points : points.reverse(),
            side: 'outside', foldAngle: parentId ? 90 : 0,
        };
        if (score !== undefined) {
            const [x, y, u, v] = row.scores[score];
            panel.parentId = parentId;
            panel.hinge = hinge(pt(x, y), pt(u, v));
        }
        if (id.startsWith('arc-')) {
            // The short flaps seat inside the straight ends. The two large
            // arcs close last, outside the straight ends on both sides.
            const outer = parentId === 'back', inner = parentId === 'front';
            panel.name = outer ? 'Curved end flap' : inner ? 'Straight end flap' : 'Dust flap';
            panel.foldStage = outer ? [.82, 1] : inner ? [.66, .82] : [.5, .66];
            // The thin grades have no crease offset. Seat the smaller
            // curved outer lid above the larger straight panel.
            if (row.scores[0][1] === row.scores[6][1]) panel.stackLayer = outer ? 0 : inner ? 1 : 2;
        }
        return panel;
    });
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    const bleedPath = measured
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
            .map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : sheet.bleedPath;
    // The three flush scores on the thinnest grades are separate folds.
    const creasePaths = panels.flatMap(p => p.hinge ? [segmentToPath(p.hinge)] : []);
    return { ...sheet, creasePaths, bleed, bleedPath: bleed > 0 ? bleedPath : '', dxfBleed: bleed > 0 };
}
