import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import { cleanPolygon, polygonsToPath, pt, segmentToPath, signedArea } from '../geometry';
import profiles from '../reference/snap-102010-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { dims, hinge } from './parts';

const steps: GradeRule = { glue: 8, breaks: [0.335], by: ['board', 'drop', 'trim', 'thick', 'round', 'half', 'relief', 'run', 'joint', 'rise', 'stand', 'gap'] };

// A custom selection starts with its own caliper, independent of the previous grade.
export function snapCustomCaliper(p: BoxParams, stock: string) {
    if (!p.measuredPaperPreset || !p.snapLock102010 || p.style !== 'reverse-tuck' || p.options?.bottom !== 'snap-lock'
        || p.construction !== 'folding' || Object.entries(p.options).some(([k,v]) => k !== 'bottom' && v)) return;
    const { L, W, D } = dims(p);
    if (Math.abs(L - 120.6) + Math.abs(W - 60.6) + Math.abs(D - 161.1) > 1e-6) return;
    if (stock === 'art-custom') return .2;
    if (stock === 'white-custom' || stock === 'kraft-custom') return .5;
    if (stock === 'corrugated-custom') return 1.5;
}

/** 102010 Manufacture at the catalogue size. Other variants keep the original parametric route. */
export function snap102010Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.snapLock102010 || !p.measuredPaperPreset || !stock || stock.startsWith('corrugated-custom-') || p.style !== 'reverse-tuck'
        || p.options?.bottom !== 'snap-lock' || p.construction !== 'folding'
        || Object.entries(p.options).some(([k, v]) => k !== 'bottom' && v)
        || Object.entries(p.flapSizes ?? {}).some(([k, v]) => v !== undefined && !['standard', 'bleed'].includes(k))) return;
    const { L, W, D, t } = dims(p);
    if (Math.abs(L - 120.6) + Math.abs(W - 60.6) + Math.abs(D - 161.1) > 1e-6) return;
    // The live 0.2 mm Custom Art perimeter and scores match Art 200g.
    // Keep the archived 0.5 mm custom drawing available for explicit edits.
    if (stock === 'art-custom' && Math.abs(t - .2) <= 1e-6) return profiles['art-200g'];
    const key = stock === 'corrugated-custom' && Math.abs(t - 1.5) > 1e-6 ? stock + '-' + Number(t.toFixed(6)) : stock;
    const row = Object.hasOwn(profiles, key) ? profiles[key as keyof typeof profiles] : undefined;
    if (row && Math.abs(row.t - t) <= 1e-6) return row;
    return betweenGrades(profiles, stock, t, steps);
}

type Drawing = NonNullable<ReturnType<typeof snap102010Profile>>;

// Measured editor face index and matching score index. Keep the local
// front wall as root so texture and panel assignments continue to align.
const indices: Record<string, [face: number, score?: number]> = {
    back: [0, 1], 'side-1': [1, 5], front: [2], 'side-2': [3, 7],
    'top-lid': [4, 0], 'top-tuck': [5, 11], 'top-dust-1': [6, 4], 'top-dust-2': [7, 9], glue: [8, 3],
    'bottom-side-1': [9, 6], 'bottom-side-2': [10, 10], 'bottom-back': [11, 2], 'bottom-front': [12, 8],
};

export function measuredSnapLock(panels: Panel[], row: Drawing, template: 102010 | 10201103, bleed = row.bleedMm): DielineResult {
    const cream = template === 10201103;
    const panel = (id: string) => panels.find(q => q.id === id)!;
    for (const [id, [face, score]] of Object.entries(indices)) {
        const p = panel(id);
        const points = cleanPolygon(svgPathToPolylines(row.faces[face], { precise: true })[0].pts);
        p.polygon = signedArea(points) < 0 ? points.reverse() : points;
        if (score !== undefined) {
            const [x, y, u, v] = row.scores[score];
            p.hinge = hinge(pt(x, y), pt(u, v));
        }
    }
    // The single front blank includes its locking tongue. Split only for
    // stacking in 3D, so the tongue root adds no crease or knife stroke.
    const front = panel('bottom-front'), tab = panel('bottom-front-tab');
    // 10201103 begins at the right-hand score. Rotate the closed loop
    // to start at the left shoulder, as in the longer 102010 profile.
    const points = cream ? [...front.polygon.slice(-2), ...front.polygon.slice(0, -2)] : front.polygon;
    front.polygon = points.slice(0, 4);
    tab.polygon = [...points.slice(3), points[0]];
    tab.hinge = hinge(points[0], points[3]);

    // The open shoulder slits use a 0.05 mm step for their length. Their
    // outer arcs are already on the shared edges of the lid and tongue.
    const tuck = panel('top-tuck');
    const { a, b } = tuck.hinge!;
    panel('top-lid').slits = [a, b].map(q => hinge(q, pt(q.x, q.y + Math.round(row.t * 20) / 20)));

    // Keep the existing back, sides, front and snap sequence. Stagger
    // their maximum inward angles to leave room for the preceding flap.
    for (const [id, peak] of Object.entries({
        'bottom-back': 135, 'bottom-side-1': 112, 'bottom-side-2': 112, 'bottom-front': 100,
    })) {
        for (const key of panel(id).foldCurve!) key.angle = peak;
    }
    // With flush wall tops on the thin grades, depress the two dust
    // flaps during insertion and release them as the tuck seats.
    if (row.scores[0][1] === row.scores[4][1]) {
        const press = row.t <= .2 ? 68 : 25;
        for (const id of ['top-dust-1', 'top-dust-2']) {
            panel(id).foldBiasCurve = { from: .86, offsets: [0, press / 2, press, press, press, press, press, 0] };
        }
    }
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    // Roll the tongue over the shoulder drop while it slides between the
    // dust flaps and the front wall. The flat drawing keeps its score.
    const tongue = sheet.panels.find(q => q.id === 'top-tuck')!;
    const radius = Math.min(2.5, a.y - (row.scores[0][1] - (cream ? 75 : 60.6)));
    tongue.foldFollow = 'tuck';
    tongue.hingeKind = 'bend';
    tongue.bendSpan = [0, Math.PI / 2 * radius];
    const bleedPath = measured
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
            .map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : sheet.bleedPath;
    // On thinner papers the lid and dust scores meet end-to-end. Keep
    // the two folding operations separate in machine exports.
    const creasePaths = panels.filter(q => q.hinge && q.id !== 'bottom-front-tab').map(q => segmentToPath(q.hinge!));
    return { ...sheet, creasePaths, bleed, bleedPath: bleed > 0 ? bleedPath : '', dxfBleed: bleed > 0 };
}
