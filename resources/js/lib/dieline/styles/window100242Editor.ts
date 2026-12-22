import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { cleanPolygon, polygonsToPath, pt, signedArea, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { hinge } from './parts';
import { doubleTray } from './windowReference';
import profiles from '../reference/window-100242-editor.json';

export function window100242Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !p.flapSizes?.standard || !stock || stock.startsWith('corrugated-custom-')
        || p.style !== 'reverse-tuck' || !p.options?.window || !p.options.doubleTray
        || p.construction !== 'folding' || p.unit !== 'mm' || p.length !== 120.6 || p.width !== 120.6 || p.depth !== 301.1
        || Object.entries(p.options).some(([k, v]) => v && !['window', 'doubleTray'].includes(k))
        || Object.entries(p.flapSizes).some(([k, v]) => v !== undefined && !['standard', 'bleed'].includes(k))) return;
    const key = stock === 'corrugated-custom' && p.thickness !== 1.5 ? stock + '-' + p.thickness : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) <= 1e-7) return row;
}

type Drawing = NonNullable<ReturnType<typeof window100242Profile>>;

// The display window separates the front into two rails. Keep both rails
// in phase as the body closes. Turn the hooks back against the main flaps
// before their sweep overlaps and release them only once both flaps seat.
function foldWindow(panels: Panel[]) {
    const panel = (id: string) => panels.find(q => q.id === id)!;
    const stage = (start: number, end: number, ...ids: string[]) => {
        for (const id of ids) panel(id).foldStage = [start, end];
    };
    stage(0, .13, 'glue');
    stage(.01, .17, 'side-1');
    stage(.13, .29, 'front', 'front-bottom');
    stage(.24, .40, 'side-2');
    stage(.40, .52, 'bottom-side-1', 'bottom-side-2');
    stage(.53, .65, 'bottom-back', 'bottom-front');
    stage(.40, .76, 'bottom-back-hook', 'bottom-front-hook');
    for (const id of ['bottom-back-hook', 'bottom-front-hook']) {
        panel(id).foldCurve = [{ at: .25, angle: -180 }, { at: .77, angle: -180 }];
    }
    stage(.53, .68, 'top-dust-1', 'top-dust-2');
    stage(.66, .78, 'top-dust-front');
    stage(.56, .74, 'top-pin-left', 'top-pin-right');
    stage(.76, 1, 'top-lid');
    panel('top-tuck').foldFollow = 'tuck-insert';
}

// The editor lists faces and scores separately. The source IDs are the
// public demo's panel names. The second score resumes across the window
// on F2 and across the tongue slot on FT.
const indices: Record<string, [face: number, score?: number, second?: number]> = {
    HL: [0, 0], H: [1], HT: [2, 1], HT1: [3, 4], TL: [4, 6], TR: [5, 5],
    HB: [6, 3], HB1: [7, 7], FL: [8, 2], FLT: [9, 8], FLB: [10, 11],
    F1: [11, 9], F2: [12, 10, 15], FT: [13, 12, 13], FB: [14, 16], FB1: [15, 17],
    FR: [16, 14], FRT: [17, 18], FRB: [18, 19],
};

export function measuredWindow100242(row: Drawing, bleed = row.bleedMm): DielineResult {
    const line = (i: number) => {
        const [x1, y1, x2, y2] = row.scores[i];
        return hinge(pt(x1, y1), pt(x2, y2));
    };
    const panels = doubleTray.map(([source, id, parentId, , angle]): Panel => {
        const [face, score, second] = indices[source];
        const polygon = cleanPolygon(svgPathToPolylines(row.faces[face], { precise: true })[0].pts);
        return {
            id, name: id.replace(/(^|-)(.)/g, (_, gap, letter) => (gap ? ' ' : '') + letter.toUpperCase()),
            polygon: signedArea(polygon) > 0 ? polygon : polygon.reverse(),
            ...(score === undefined ? {} : { parentId, hinge: line(score) }),
            ...(second === undefined ? {} : { creases: [line(second)] }),
            foldAngle: angle ?? (parentId ? 90 : 0),
            side: id.includes('dust') ? 'inside' : 'outside',
        };
    });
    foldWindow(panels);
    // Rebuild the knife and scores from the individual faces, independent
    // of the combined cut path against which the DXF is tested.
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    // The first arc segments at the pin roots can be nearly collinear
    // with the score on thin stock. Union keeps the entire outside cut
    // continuous as well as the slot and wraparound opening.
    const cutPath = polygonsToPath(union(sheet.panels.map(face => face.polygon)));
    const bleedPath = measured
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
            .map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : sheet.bleedPath;
    return { ...sheet, cutPath, bleed, bleedPath: bleed > 0 ? bleedPath : '', dxfBleed: bleed > 0 };
}
