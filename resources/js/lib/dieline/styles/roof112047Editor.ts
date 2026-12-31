import type { DielineResult, Panel, Pt } from '@/types/design';
import { cleanPolygon, intersect, polygonsToPath, pt, rect, segmentToPath, signedArea } from '../geometry';
import { stretched } from '../betweenSizes';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { circle } from './options';
import { hinge } from './parts';
import type { roof112047Stock } from './roof112047Profile';

type Drawing = NonNullable<ReturnType<typeof roof112047Stock>>;

// Editor face index and matching hinge. The front remains the root so
// previously assigned artwork stays on its original panel.
const indices: Record<string, [face: number, score?: number]> = {
    glue: [0, 2], back: [1, 5], 'side-1': [2, 9], front: [3], 'side-2': [4, 7],
    'bottom-back': [5, 1], 'bottom-side-1': [6, 4], 'bottom-front': [7, 8], 'bottom-side-2': [8, 11],
    'back-roof': [9, 0], 'side-1-gable': [10, 3], 'front-roof': [11, 6], 'side-2-gable': [12, 10],
    'side-1-wing-a': [13, 13], 'side-1-wing-b': [14, 14], 'side-2-wing-a': [15, 16], 'side-2-wing-b': [16, 17],
    'back-band': [17, 12], 'front-band': [18, 15],
};

// Split a locking flap along an unscored bend so the tongue or side tab
// can pass through the notch and sit above the other layers in the preview.
function separate(flap: Panel, tab: Panel, region: Pt[], sheet: Pt[], vertical: boolean) {
    const polygon = flap.polygon;
    tab.polygon = intersect([polygon], [region])[0];
    // Even-odd clipping subtracts the tab. Keep the outer rectangle off
    // the sheet boundary so no coincident edges reach the clipping pass.
    flap.polygon = intersect([polygon], [sheet, region])[0];
    const shared = tab.polygon.filter(p => flap.polygon.some(q => p.x === q.x && p.y === q.y));
    const axis = vertical ? 'y' : 'x';
    shared.sort((a, b) => a[axis] - b[axis]);
    tab.hinge = hinge(shared[0], shared.at(-1)!);
}

export function measuredRoof112047(panels: Panel[], row: Drawing, bleed = row.bleedMm): DielineResult {
    const panel = (id: string) => panels.find(p => p.id === id)!;
    for (const [id, [face, score]] of Object.entries(indices)) {
        const p = panel(id);
        const points = cleanPolygon(svgPathToPolylines(row.faces[face], { precise: true })[0].pts);
        p.polygon = signedArea(points) < 0 ? points.reverse() : points;
        if (score !== undefined) {
            const [x, y, u, v] = row.scores[score];
            const reverse = id.includes('wing') ? y < v : x > u || (x === u && y > v);
            p.hinge = reverse ? hinge(pt(u, v), pt(x, y)) : hinge(pt(x, y), pt(u, v));
        }
    }
    // Where a point of the measured sheet lies on this one.
    const px = (v: number) => stretched(v, row.place?.x ?? []);
    const py = (v: number) => stretched(v, row.place?.y ?? []);
    const [width, height] = [px(row.w), py(row.h)];
    // Four 4 mm holes at the centre of the two upright cord bands.
    panel('back-band').holes = [34, 62].map(x => circle(px(x), py(6.75), 2, 96));
    panel('front-band').holes = [154, 182].map(x => circle(px(x), py(6.75), 2, 96));

    const whole = rect(-1, -1, width + 2, height + 2);
    const tongue = panel('bottom-front-tab');
    separate(panel('bottom-front'), tongue, rect(0, py(138.5), width, height - py(138.5)), whole, false);
    if (row.t > 2.5) {
        // B flute has straight side ends and no separate tapered tabs.
        // The front tongue flexes back until the notch can take its tip.
        tongue.foldStage = [.51, .745];
        tongue.foldCurve = [{ at: .16, angle: -40 }, { at: .48, angle: -40 }];
    } else {
        const [left, right, y] = row.t > 1.35 ? [109, 227, 137] : [108, 228, 136.5];
        separate(panel('bottom-side-1'), panel('bottom-side-1-tab'), rect(0, py(y), px(left), height - py(y)), whole, true);
        separate(panel('bottom-side-2'), panel('bottom-side-2-tab'), rect(px(right), py(y), width - px(right), height - py(y)), whole, true);
    }
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    // Keep the separate scores on the four collinear roof and gable roots.
    const creasePaths = sheet.panels.flatMap(p => p.hinge && p.hingeKind !== 'bend' ? [segmentToPath(p.hinge)] : []);
    const bleedPath = measured
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
            .map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : sheet.bleedPath;
    return { ...sheet, creasePaths, bleed, bleedPath: bleed > 0 ? bleedPath : '', dxfBleed: bleed > 0 };
}
