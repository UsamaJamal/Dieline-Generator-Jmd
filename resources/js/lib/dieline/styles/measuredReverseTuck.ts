import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { bounds, offset, polygonToPath, polygonsToPath, pt, segmentToPath } from '../geometry';
import { lotion10001029Row } from './lotion10001029Profile';
import lotionFiveMm from '../reference/bleed-10001029-5mm.json';
import fiveMm from '../reference/bleed-100010-5mm.json';
import grades from '../reference/reverse-tuck-100010-editor.json';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { flipTopBleed } from './flipTopBleed';
import { dims, hinge } from './parts';

// 100010 and 10001029 have the same face and score ordering. The rendered
// face and hinge orders differ. Bind them by role, preserving the local fold tree.
const faces = [
    'back',
    'side-1',
    'front',
    'side-2',
    'top-lid',
    'top-tuck',
    'bottom-lid',
    'bottom-tuck',
    'top-dust-1',
    'top-dust-2',
    'bottom-dust-1',
    'bottom-dust-2',
    'glue',
];
const folds = [
    'top-lid',
    'back',
    'glue',
    'top-dust-1',
    'side-1',
    'bottom-dust-1',
    'side-2',
    'bottom-lid',
    'top-dust-2',
    'bottom-dust-2',
    'top-tuck',
    'bottom-tuck',
];

function contours(d: string, shift = 0) {
    return svgPathToPolylines(d, { precise: true }).map(({ pts, closed }) => {
        const same = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-7;
        const points = pts.filter((p, i) => !i || !same(pts[i - 1], p)).map((p) => pt(p.x - shift, p.y - shift));
        if (closed && same(points[0], points[points.length - 1])) points.pop();
        return { points, closed };
    });
}

export function measuredReverseTuck(params: BoxParams, panels: Panel[], requestedBleed?: number): DielineResult | undefined {
    const { L, W, D, t } = dims(params);
    const lotion = lotion10001029Row(params);
    if (!lotion && (
        params.style !== 'reverse-tuck' ||
        params.construction !== 'folding' ||
        !params.reverseTuckStock ||
        !Object.hasOwn(grades, params.reverseTuckStock) ||
        !params.flapSizes?.standard ||
        Math.abs(L - 120) + Math.abs(W - 60) + Math.abs(D - 160) > 1e-6 ||
        Object.values(params.options ?? {}).some(Boolean) ||
        Object.entries(params.flapSizes).some(([key, v]) => !['standard', 'bleed'].includes(key) && v !== undefined)
    )) return;
    const row = lotion ?? grades[params.reverseTuckStock as keyof typeof grades];
    if (Math.abs(row.t - t) > 1e-6 || panels.length !== faces.length || panels.some((p) => !faces.includes(p.id))) return;
    // The custom paper readings retained the previous flute's 5 mm setting.
    // Keep the fresh paper default and select that recorded contour at 5 mm.
    const bleed = requestedBleed ?? lotion?.bleedMm ?? (row.t >= 1 ? 5 : 3);
    const scores = row.scores.map(([x, y, a, b]) => hinge(pt(x, y), pt(a, b)));
    for (const panel of panels) {
        panel.polygon = contours(row.panels[faces.indexOf(panel.id)])[0].points;
        const score = scores[folds.indexOf(panel.id)];
        if (score) panel.hinge = score;
        delete panel.slits;
        if (lotion && params.measuredEditorStock === 'white-350g' && panel.id.endsWith('-tuck')) {
            // Of the 0.75 mm between the lock shoulder and score, let
            // 0.55 mm roll around the edge and the remaining 0.20 slide in.
            const gap = W - Math.abs(scores[0].a.y - scores[10].a.y);
            panel.foldFollow = 'tuck';
            panel.hingeKind = 'bend';
            const radius = .55;
            panel.bendSpan = [0, Math.PI / 2 * radius];
            panel.tuckInsertionClearance = gap - radius;
            panel.tuckInsertionRelease = .01;
        }
    }
    const cuts = contours(row.cut);
    const sheet = bounds([cuts[0].points]);
    return {
        panels,
        bleed,
        dxfBleed: bleed > 0,
        cutPath: cuts.map(({ points, closed }) => (closed ? polygonToPath(points) : polygonToPath(points).replace(/ Z$/, ''))).join(' '),
        creasePaths: scores.map(segmentToPath),
        bleedPath:
            bleed === 5 && (lotion ? params.measuredEditorStock : params.reverseTuckStock) === 'white-350g'
                ? flipTopBleed(lotion ? lotionFiveMm : fiveMm)
                : bleed === row.bleedMm
                  ? polygonToPath(contours(row.bleed, row.bleedMm)[0].points)
                  : bleed > 0
                    ? polygonsToPath(offset([cuts[0].points], bleed))
                    : '',
        safePath: polygonsToPath(
            offset(
                panels.map((p) => p.polygon),
                -SAFE_MM,
            ),
        ),
        overallSize: { width: sheet.width, height: sheet.height },
    };
}
