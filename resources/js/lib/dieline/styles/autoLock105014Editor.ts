import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import { cleanPolygon, intersect, polygonToPath, polygonsToPath, pt, rect, roundPt, signedArea, union } from '../geometry';
import profiles from '../reference/auto-lock-105014-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { autoLock105014, isAutoLock105014 } from './autoLock105014';
import { dims, hinge } from './parts';

const steps: GradeRule = { glue: 1, by: ['board', 'drop', 'trim', 'thick', 'round', 'half', 'relief', 'run', 'joint', 'rise', 'stand', 'gap'] };

export function autoLockProfile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !stock || stock.startsWith('corrugated-custom-') || !Object.hasOwn(profiles, stock)
        || Object.entries(p.flapSizes ?? {}).some(([k, v]) => v !== undefined && !['standard', 'bleed'].includes(k))) return;
    const bare = { ...p, flapSizes: undefined };
    const grade = autoLock105014(bare);
    const key = stock === 'corrugated-custom' && grade?.t === 1 ? 'corrugated-custom-1' : stock;
    const row = profiles[key as keyof typeof profiles];
    if (grade && Math.abs(grade.t - row.t) < 1e-6) return row;
    if (isAutoLock105014(bare)) return betweenGrades(profiles, stock, dims(p).t, steps);
}

type Drawing = NonNullable<ReturnType<typeof autoLockProfile>>;

// Keep the saved panel IDs and the two flexible bottom hooks. The hooks
// are part of HB and FB in the editor, with no additional scored joint.
const indices: Record<string, [face: number, score?: number]> = {
    back: [0, 8], glue: [1, 1], 'top-tuck': [2, 2], 'top-lid': [3, 16],
    'bottom-back': [4, 0], 'bottom-back-glue-tab': [5, 4],
    'side-1': [6, 6], 'top-dust-1': [7, 5], 'bottom-side-1': [8, 7],
    'front-lock-tab': [9, 9], 'front-lock-base': [10, 10], front: [11],
    'bottom-front': [12, 12], 'bottom-front-glue-tab': [13, 13],
    'side-2': [14, 11], 'top-dust-2': [15, 14], 'bottom-side-2': [16, 15],
};

// FR and HT1 have quadratic returns tangent to a straight score. The
// first curve sample can land on the score on the 0.001 mm grid. Drop
// that sample so polygon cleanup preserves the measured end of the score.
function faceOutline(points: Pt[]) {
    const grid = points.map(p => roundPt(p));
    if (grid[0].x === grid.at(-1)!.x && grid[0].y === grid.at(-1)!.y) grid.pop();
    const skip = new Set<number>();
    grid.forEach((b, i) => {
        const prev = (i + grid.length - 1) % grid.length, next = (i + 1) % grid.length;
        const a = grid[prev], c = grid[next];
        for (const axis of ['x', 'y'] as const) {
            if (a[axis] !== b[axis] || b[axis] !== c[axis]) continue;
            const k = axis === 'x' ? 'y' : 'x';
            const before = a[k] - b[k], after = c[k] - b[k];
            if (before * after > 0) skip.add(Math.abs(before) < Math.abs(after) ? prev : next);
        }
    });
    return cleanPolygon(points.filter((_, i) => !skip.has(i)));
}

// Open FT2 out of the front wall while the lid closes. FT1 folds in
// towards the slot before FT2 returns to its seat in the wall.
function guideLock(panel: (id: string) => Panel) {
    const base = panel('front-lock-base'), tab = panel('front-lock-tab');
    const lid = panel('top-lid'), tuck = panel('top-tuck');
    base.foldStage = [.78, 1];
    tab.foldStage = [.78, 1];
    lid.foldStage = [.83, .91];
    tuck.foldStage = [.79, .84];
    panel('top-dust-1').foldStage = [.73, .82];
    panel('top-dust-2').foldStage = [.73, .82];
    tuck.tuckInsertionClearance = .5;
    const smooth = (u: number) => u * u * (3 - 2 * u);
    const at = (progress: number) => smooth((progress - .78) / .22);
    const reach = base.hinge!.a.y - tab.hinge!.a.y;
    const inset = 60.6 - (lid.hinge!.a.y - tuck.hinge!.a.y);
    const raise = tab.hinge!.a.y - lid.hinge!.a.y;
    const length = tab.hinge!.a.y - Math.min(...tab.polygon.map(p => p.y));
    const rad = Math.PI / 180;
    const aim = (angle: number) => {
        const rise = reach * (1 - Math.cos(rad * angle)), depth = inset + reach * Math.sin(rad * angle);
        // Limit the approach angle so the tip stays below the lid.
        const limit = Math.asin(Math.min(1, (rise + raise / 2) / length));
        return 90 + angle - Math.min(Math.atan2(rise, depth), limit) / rad;
    };
    const open = 74;
    base.foldCurve = [{ at: at(.85), angle: -open }, { at: at(.94), angle: -open }];
    tab.foldCurve = [{ at: at(.87), angle: 0 }, { at: at(.94), angle: aim(open) }];
    tab.foldCurveEase = 'linear';
    for (let i = 1; i < 25; i++) {
        const u = i / 25;
        tab.foldCurve.push({ at: at(.94) + (1 - at(.94)) * u, angle: aim(open * (1 - smooth(u))) });
    }
}

export function measuredAutoLock105014(panels: Panel[], row: Drawing, bleed = row.bleedMm): DielineResult {
    const panel = (id: string) => panels.find(p => p.id === id)!;
    const line = (i: number) => {
        const [x, y, u, v] = row.scores[i];
        return x > u || (x === u && y > v) ? hinge(pt(u, v), pt(x, y)) : hinge(pt(x, y), pt(u, v));
    };
    for (const [id, [face, score]] of Object.entries(indices)) {
        const p = panel(id);
        const pts = faceOutline(svgPathToPolylines(row.faces[face], { precise: true })[0].pts);
        p.polygon = signedArea(pts) < 0 ? pts.reverse() : pts;
        if (score !== undefined) p.hinge = line(score);
    }
    panel('top-tuck').creases = [line(3)];
    for (const id of ['bottom-back', 'bottom-front']) {
        const flap = panel(id), hook = panel(id + '-hook');
        const y = panel(id + '-glue-tab').hinge!.a.y;
        hook.polygon = intersect([flap.polygon], [rect(0, y, row.w, row.h - y)])[0];
        flap.polygon = intersect([flap.polygon], [rect(0, 0, row.w, y)])[0];
        const edge = hook.polygon.filter(q => Math.abs(q.y - y) < .001).map(q => q.x);
        hook.hinge = hinge(pt(Math.min(...edge), y), pt(Math.max(...edge), y));
    }
    // The window and four open slits do not appear in the face outlines.
    // The first two run through the shoulders past the split tuck score.
    const [, left, right, tabLeft, tabRight, window] = svgPathToPolylines(row.cut, { precise: true });
    const slits = [left, right, tabLeft, tabRight];
    const segments = (path: typeof left) => path.pts.slice(1).map((b, i) => hinge(path.pts[i], b));
    panel('top-lid').slits = [left, right].flatMap(segments);
    panel('front').slits = [tabLeft, tabRight].flatMap(segments);
    panel('front').holes = [cleanPolygon(window.pts)];
    guideLock(panel);
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    // The two scores extend along the lip of the slot. Unioning the faces
    // retains that cut independently from the overlapping score segments.
    const outline = union(sheet.panels.map(p => p.polygon));
    const cutPath = [polygonsToPath([...outline, ...sheet.panels.flatMap(p => p.holes ?? [])]),
        ...slits.map(s => polygonToPath(s.pts).replace(/ Z$/, ''))].join(' ');
    const bleedPath = measured
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true })
            .map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : sheet.bleedPath;
    return { ...sheet, cutPath, bleed, bleedPath: bleed > 0 ? bleedPath : '', dxfBleed: bleed > 0 };
}
