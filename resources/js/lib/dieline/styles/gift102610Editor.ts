import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { cleanPolygon, polygonsToPath, pt, segmentToPath, signedArea } from '../geometry';
import profiles from '../reference/gift-102610-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { hinge } from './parts';

// 102610 Manufacture. The 120 × 60 × 160 seed and the manual public
// demo with a 310.3 mm sheet have different scores from the live editor.
export function gift102610Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || p.straightTuck102600 || p.style !== 'straight-tuck'
        || p.unit !== 'mm' || p.construction !== 'folding' || !p.flapSizes?.standard
        || p.length !== 120.6 || p.width !== 60.6 || p.depth !== 161.6
        || !stock || stock.startsWith('corrugated-custom-') || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([k, v]) => v !== undefined && k !== 'standard' && k !== 'bleed')) return;
    const key = stock === 'corrugated-custom' && p.thickness !== 1.5 ? stock + '-' + p.thickness : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) <= 1e-7) return row;
}

type Profile = NonNullable<ReturnType<typeof gift102610Profile>>;

// Editor face and score indices. Keep the front as the 3D root.
const indices: Record<string, [face: number, score?: number]> = {
    glue: [0, 0], back: [1, 1], 'side-1': [2, 3], front: [3], 'side-2': [4, 7],
    'top-dust-1': [5, 2], 'bottom-dust-1': [6, 4],
    'top-dust-2': [7, 5], 'bottom-dust-2': [8, 6],
    'top-lid': [9, 8], 'top-tuck': [10, 9], 'bottom-lid': [11, 10], 'bottom-tuck': [12, 11],
};

export function measuredGift102610(panels: Panel[], row: Profile, bleed = row.bleedMm): DielineResult {
    for (const panel of panels) {
        const [face, score] = indices[panel.id];
        // At the 0.001 mm panel precision the last chord of a small
        // relief arc can round onto the vertical score. Keep it distinct
        // so cleaning cannot remove the extremum as a hairline spike.
        const smallRelief = (face === 2 || face === 4) && row.relief < .5;
        const points = cleanPolygon(svgPathToPolylines(row.faces[face], {
            precise: true, arcSegments: smallRelief ? 80 : 128,
        })[0].pts);
        panel.polygon = signedArea(points) < 0 ? points.reverse() : points;
        if (score !== undefined) {
            const [x, y, u, v] = row.scores[score];
            panel.hinge = hinge(pt(x, y), pt(u, v));
        }
        if (panel.id.includes('-dust-')) panel.foldAngle = 89.8;
    }
    // The two locks at each end continue into the lid past the score.
    // Their curved shoulders are already on the panel boundaries.
    for (const end of ['top', 'bottom']) {
        const tuck = panels.find(q => q.id === end + '-tuck')!;
        const lid = panels.find(q => q.id === end + '-lid')!;
        const { a, b } = tuck.hinge!;
        const direction = end === 'top' ? 1 : -1;
        lid.slits = [a, b].map(q => hinge(q, pt(q.x, q.y + direction * row.nick)));
    }
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    // Roll the tongue into the shoulder setback, reserving the last
    // quarter for the tip to slide down the back wall. The bend lives
    // on the tongue only. Both flat scores remain in the machine file.
    const gap = 75.6 - row.scores[8][1];
    for (const end of ['top', 'bottom']) {
        const tongue = sheet.panels.find(q => q.id === end + '-tuck')!;
        tongue.foldFollow = 'tuck';
        tongue.hingeKind = 'bend';
        tongue.bendSpan = [0, Math.PI / 2 * .75 * gap];
        tongue.tuckInsertionClearance = .25 * gap;
        tongue.tuckInsertionRelease = .01;
        // The thinnest papers leave only 0.10–0.15 mm at the rear
        // shoulder. Press the adjacent dust flap during insertion and
        // release it at closure. The other side has a 0.5 mm trim.
        if (row.t < .3) {
            const dust = sheet.panels.find(q => q.id === end + '-dust-1')!;
            const from = end === 'top' ? .82 : .54;
            const until = end === 'top' ? 1 : .62;
            const press = row.t <= .2 ? 75 : 60;
            const offsets = Array.from({ length: 1 + Math.round((1 - from) * 200) }, (_, i) => {
                const u = i / (200 * (until - from));
                return press * Math.min(1, u * 3, Math.max(0, 1 - u) * 10);
            });
            dust.foldBiasCurve = { from, offsets };
        }
    }
    const creasePaths = sheet.panels.filter(q => q.hinge).map(q => segmentToPath(q.hinge!));
    const bleedPath = measured
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
            .map(path => path.pts.map(q => pt(q.x - bleed, q.y - bleed))))
        : sheet.bleedPath;
    return { ...sheet, creasePaths, bleed, bleedPath: bleed > 0 ? bleedPath : '', dxfBleed: bleed > 0 };
}
