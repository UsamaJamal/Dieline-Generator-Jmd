import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import { cleanPolygon, polygonsToPath, pt, signedArea, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { glueStep } from '../pacdoraSteps';
import { resized, type Zone, type Zones } from '../betweenSizes';
import { dims, hinge } from './parts';
import { doubleTray } from './windowReference';
import profiles from '../reference/window-100242-editor.json';

const steps: GradeRule = { glue: 0, breaks: [0.335], by: ['board', 'drop', 'trim', 'thick', 'round', 'half', 'relief', 'run', 'joint', 'rise', 'stand', 'gap', 'fine'] };

export function window100242Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !p.flapSizes?.standard || !stock || stock.startsWith('corrugated-custom-')
        || p.style !== 'reverse-tuck' || !p.options?.window || !p.options.doubleTray
        || p.construction !== 'folding'
        || Object.entries(p.options).some(([k, v]) => v && !['window', 'doubleTray'].includes(k))
        || Object.entries(p.flapSizes).some(([k, v]) => v !== undefined && !['standard', 'bleed'].includes(k))) return;
    const key = stock === 'corrugated-custom' && p.thickness !== 1.5 ? stock + '-' + p.thickness : stock;
    const row = Object.hasOwn(profiles, key) ? profiles[key as keyof typeof profiles] : undefined;
    const { L, W, D, t } = dims(p);
    const drawing = row && Math.abs(row.t - t) <= 1e-7 ? row : betweenGrades(profiles, stock, t, steps);
    return drawing && inSize(drawing, L, W, D);
}

/** The sheet at another size than its own 120.6 × 120.6 × 301.1 mm. */
function inSize(row: (typeof profiles)['white-350g'], L: number, W: number, D: number) {
    const [dL, dW, dD] = [L - 120.6, W - 120.6, D - 301.1];
    if (Math.abs(dL) + Math.abs(dW) + Math.abs(dD) < 1e-6) return row;
    const glue = glueStep(L + W) - 16;
    // The tuck, and the ears beside it, are a sixth of the length; the dust flaps and the bottom's hooks 0.3 of the width.
    const tuck = Math.round(L / 6) - 20;
    const hook = Math.round(W * 0.6) / 2 - 36;
    const half = dW / 2;
    const opening = Math.round((D * 2) / 3) - 201;
    const rail = (dD - opening) / 2;
    const walls = {
        x: [[1, 15, glue], [17, 136, dL], [142, 196, half], [198, 256, half], [262, 373, dL], [379, 437, half], [439, 493, half]] as Zone[],
        y: [[1, 17, tuck], [25, 135, dW], [143, 189, rail], [192, 390, opening], [393, 438, rail], [450, 500, half], [505, 536, hook]] as Zone[],
    };
    const before = (n: number) => walls.x.slice(0, n);
    const lid = { x: [...before(1), [17, 35, tuck], [37, 115, dL - 2 * tuck], [118, 135, tuck]] as Zone[], y: walls.y };
    // A tray flap's hook lies at 45° against the side it starts from; the length goes in beside it, and what is missing comes off it.
    const tan5 = Math.tan((5 * Math.PI) / 180);
    const slack = Math.max(dL - hook - half, -20);
    const short = (dL - slack) / (hook + half || 1);
    const tray = (n: number, from: number, hinged: boolean) => {
        const x = (v: number) => v + from;
        return {
            x: [...before(n), [x(1), x(8), tan5 * (half + hook)], [x(10), x(28), slack - tan5 * (half + hook)], [x(29), x(59), hook * short],
                ...(hinged ? [[x(61), x(96), hook * short], [x(97), x(113), (half - hook) * short]] : [[x(61), x(113), half * short]])] as Zone[],
            y: walls.y,
        };
    };
    const dustY = [[-2, -1, tuck + dW - hook], [106, 139, hook]] as Zone[];
    const dustSide = (n: number, from: number, mirrored: boolean) => ({
        x: [...before(n), ...(mirrored ? [[from + 1, from + 36, hook], [from + 40, from + 112, dW - hook]] : [[from + 8, from + 82, dW - hook], [from + 85, from + 119, hook]])] as Zone[],
        y: dustY,
    });
    const slot = (y: Zone[]) => ({
        x: [...before(4), [259, 277, tuck], [279, 292, hook - tuck], [294, 341, dL - 2 * hook], [343, 356, hook - tuck], [358, 376, tuck]] as Zone[],
        y,
    });
    const lean = half * Math.tan((20 * Math.PI) / 180);
    const inner = (n: number, from: number) => ({ x: [...before(n), [from + 2, from + 21, lean], [from + 25, from + 59, half - lean], [from + 62, from + 118, half]] as Zone[], y: walls.y });
    const faces: Record<number, Zones> = {
        2: lid, 3: lid, 4: lid, 5: lid, 6: tray(1, 16, false), 7: tray(1, 16, true), 9: dustSide(2, 136.6, false), 10: inner(2, 136.6),
        11: slot(walls.y), 13: slot(dustY), 14: tray(4, 257.2, false), 15: tray(4, 257.2, true), 17: dustSide(5, 377.8, true), 18: inner(5, 377.8),
    };
    const scores: Record<number, Zones> = { 4: lid, 5: lid, 6: lid, 7: faces[6], 12: faces[11], 13: faces[11], 17: faces[14] };
    return resized(row, { faces: (i) => faces[i] ?? walls, scores: (i) => scores[i] ?? walls }, 0);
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
