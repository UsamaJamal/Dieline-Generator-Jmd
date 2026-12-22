import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { cleanPolygon, polygonsToPath, pt, segmentToPath, signedArea } from '../geometry';
import profiles from '../reference/tray-handles-120290-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { isTrayHandle120290 } from './handle120290Profile';
import { circle } from './options';
import { dims, hinge } from './parts';

export function handle120290Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!stock || stock.includes('-custom-') || !Object.hasOwn(profiles, stock) || !isTrayHandle120290(p)) return;
    const { t } = dims(p);
    const tolerance = p.unit === 'in' ? .0013 : 1e-6;
    const preset = profiles[stock as keyof typeof profiles];
    if (Math.abs(preset.t - t) < tolerance) return preset;
    // Alternate custom measurements belong to their original stock. A
    // nearby caliper or the same thickness on another stock cannot claim it.
    if (!stock.endsWith('-custom')) return;
    const key = stock + '-' + Number(t.toFixed(2));
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - t) < tolerance) return row;
}

type Profile = NonNullable<ReturnType<typeof handle120290Profile>>;

// The triangular corners move on their diagonal scores. Their other edges
// remain joined to the walls across the four scores outside the fold tree.
const indices: Record<string, [face: number, parent?: string, score?: number, secondary?: number]> = {
    base: [0], left: [1, 'base', 3], right: [2, 'base', 1],
    'left-tab': [3, 'left', 6], 'right-tab': [4, 'right', 8],
    'upper-cover': [5, 'base', 0], 'upper-handle': [8, 'upper-cover', 10],
    'upper-right-gusset': [6, 'upper-cover', 11, 7], 'upper-left-gusset': [7, 'upper-cover', 12, 4],
    'lower-cover': [9, 'base', 2], 'lower-handle': [10, 'lower-cover', 13],
    'lower-right-gusset': [12, 'lower-cover', 15, 9], 'lower-left-gusset': [11, 'lower-cover', 14, 5],
};

// For each 45° diagonal the wall edge makes a constant 45° angle
// with that diagonal. At cover angle c this gives tan(wall/2) = sin c
// and tan(gusset/2) = √2 tan c. Finish at the small angular offsets
// measured in the public 0.5 mm pose.
function raise(panel: Panel, corner: boolean) {
    const rad = Math.PI / 180;
    const degrees = (u: number) => {
        const c = u * 89.8 * rad;
        return 2 * Math.atan(corner ? Math.SQRT2 * Math.tan(c) : Math.sin(c)) / rad;
    };
    panel.foldStage = [0, .5];
    panel.foldAngle = corner ? 179.8 : 90.2;
    panel.foldCurveEase = 'linear';
    panel.foldCurve = Array.from({ length: 63 }, (_, i) => {
        const at = (i + 1) / 64;
        return { at, angle: degrees(at) };
    });
}

export function measuredHandle120290(row: Profile): DielineResult {
    const score = (n: number) => {
        const [x, y, u, v] = row.scores[n];
        return hinge(pt(x, y), pt(u, v));
    };
    const panels: Panel[] = [];
    for (const [id, [face, parentId, crease, secondary]] of Object.entries(indices)) {
        const points = cleanPolygon(svgPathToPolylines(row.faces[face], { precise: true, arcSegments: 384 })[0].pts);
        const p: Panel = {
            id, name: id.replaceAll('-', ' '), side: 'outside', foldAngle: 0,
            polygon: signedArea(points) < 0 ? points.reverse() : points,
        };
        if (parentId && crease !== undefined) {
            p.parentId = parentId;
            p.hinge = score(crease);
        }
        if (secondary !== undefined) {
            raise(p, true);
            const line = score(secondary);
            p.creases = [line];
            p.joinedEdges = [line];
            const wall = panels.find(panel => panel.id === (id.includes('left') ? 'left' : 'right'))!;
            (wall.joinedEdges ??= []).push(line);
        } else if (id === 'left' || id === 'right') {
            raise(p, false);
        } else if (id.endsWith('-tab')) {
            const left = id === 'left-tab';
            p.foldStage = left ? [.5, .7] : [.7, .9];
            p.foldAngle = left ? 90 : 89.8;
            // Thin stock has a zero-width return cut. Its doubled path
            // is removed from the face and retained once as a knife slit.
            if (row.slit) p.slits = [left ? hinge(pt(18, 241.6), pt(18, 215.6))
                : hinge(pt(row.w - 18, 189), pt(row.w - 18, 215))];
        } else if (id.endsWith('-cover')) {
            p.foldStage = [0, .5];
            p.foldAngle = 89.8;
        } else if (id.endsWith('-handle')) {
            p.foldStage = [.9, 1];
            p.foldAngle = 5.7884;
            // Include the true apex of each 36 mm radius handle. Uniform
            // arc sampling can leave the sheet short by one chord sagitta.
            const cx = (p.hinge!.a.x + p.hinge!.b.x) / 2;
            const cy = p.hinge!.a.y + (id === 'upper-handle' ? -36 : 36);
            const apex = pt(cx, cy + (id === 'upper-handle' ? -36 : 36));
            const next = p.polygon.findIndex((q, i) => i > 0 && Math.abs(q.y - apex.y) < .02
                && (p.polygon[i - 1].x - cx) * (q.x - cx) < 0);
            if (next >= 0) p.polygon.splice(next, 0, apex);
            p.holes = [circle(cx, cy, 25, 256)];
        }
        panels.push(p);
    }
    const sheet = buildDielineResult(panels, { bleed: 0 });
    const bleed = row.bleedMm;
    const bleedPath = polygonsToPath(svgPathToPolylines(row.bleed, { precise: true, arcSegments: 384 })
        .map(path => path.pts.map(q => pt(q.x - bleed, q.y - bleed))));
    const creasePaths = sheet.panels.flatMap(p => [p.hinge, ...(p.creases ?? [])].flatMap(line => line ? [segmentToPath(line)] : []));
    return { ...sheet, bleed, bleedPath, dxfBleed: true, creasePaths };
}
