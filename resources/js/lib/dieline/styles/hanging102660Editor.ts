import type { BoxParams, DielineResult, DielineSizeSpec, Panel } from '@/types/design';
import { arcPoints, cleanPolygon, polygonsToPath, pt, segmentToPath, signedArea } from '../geometry';
import profiles from '../reference/hanging-display-102660-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { isHangingDisplay102660 } from './hanging102660Profile';
import { dims, hinge } from './parts';

export function hanging102660Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!stock || stock.startsWith('corrugated-custom-') || !isHangingDisplay102660(p)) return;
    const { t } = dims(p);
    const tolerance = p.unit === 'in' ? .0013 : 1e-6;
    const key = stock === 'corrugated-custom' && Math.abs(t - 1.5) > tolerance ? stock + '-' + Number(t.toFixed(2)) : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - t) < tolerance) return row;
}

type Profile = NonNullable<ReturnType<typeof hanging102660Profile>>;

// Keep the existing panel IDs and motion. The face and score sequences
// below refer to separate layers of the 102660 editor drawing.
const indices: Record<string, [face: number, score?: number]> = {
    'end-right': [0, 8], 'end-right-tuck': [1, 0], 'end-left': [2, 10], 'end-left-tuck': [3, 1],
    top: [4, 11], 'dust-top-left': [5, 2], 'dust-top-right': [6, 4],
    bottom: [7, 9], 'dust-bottom-right': [8, 5], 'dust-bottom-left': [9, 7],
    front: [10], back: [11, 6], 'back-tuck': [12, 12], 'hang-tab': [13, 3],
};

export function measuredHangingDisplay(panels: Panel[], row: Profile, sizes: DielineSizeSpec): DielineResult {
    const panel = (id: string) => panels.find(p => p.id === id)!;
    for (const [id, [face, score]] of Object.entries(indices)) {
        const p = panel(id);
        const points = cleanPolygon(svgPathToPolylines(row.faces[face], { precise: true })[0].pts);
        p.polygon = signedArea(points) < 0 ? points.reverse() : points;
        if (score !== undefined) {
            const [x, y, u, v] = row.scores[score];
            p.hinge = hinge(pt(x, y), pt(u, v));
        }
    }

    // Both end tucks have two shoulder cuts that continue past the scores.
    for (const side of ['left', 'right']) {
        const { a, b } = panel('end-' + side + '-tuck').hinge!;
        const dx = side === 'left' ? row.lockDepth : -row.lockDepth;
        panel('end-' + side).slits = [a, b].map(q => hinge(q, pt(q.x + dx, q.y)));
    }

    // The 40 × 7 mm euro slot stays 15.5 mm from the top cut while
    // the tab crease moves with the selected board.
    const tab = panel('hang-tab');
    const { a, b } = tab.hinge!;
    const cx = (a.x + b.x) / 2, cy = 15.5;
    tab.holes = [[
        ...arcPoints(pt(cx - 16.5, cy), 3.5, Math.PI / 2, 3 * Math.PI / 2, 48),
        ...arcPoints(pt(cx, cy - 3.5), 6, -Math.PI, 0, 64),
        ...arcPoints(pt(cx + 16.5, cy), 3.5, -Math.PI / 2, Math.PI / 2, 48),
    ]];

    const sheet = buildDielineResult(panels, { sizes, bleed: 0 });
    // E and B shoulders touch the dust flaps if the board turns on a
    // mathematical line. Round each return into the available depth.
    // Keep the original hinge line on the flat manufacturing sheet.
    if (row.t >= 1.5) {
        for (const tuck of sheet.panels.filter(p => p.id === 'end-left-tuck' || p.id === 'end-right-tuck')) {
            tuck.hingeKind = 'bend';
            tuck.bendSpan = [0, Math.PI / 2 * (row.t - .5)];
        }
    }
    const bleed = row.bleedMm;
    const bleedPath = polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
        .map(path => path.pts.map(q => pt(q.x - bleed, q.y - bleed))));
    // Thin stock can line up adjacent scores. Keep the operations separate in DXF.
    const creasePaths = sheet.panels.filter(p => p.hinge).map(p => segmentToPath(p.hinge!));
    return { ...sheet, creasePaths, bleed, bleedPath, dxfBleed: true };
}
