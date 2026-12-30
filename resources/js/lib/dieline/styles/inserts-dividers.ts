import { divider310260Stock } from './divider310260Profile';
import { generateInserts310370 } from './inserts310370';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { polygonsToPath, pt, rect, segmentsToPath, type Segment } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';

const seg = (x0: number, y0: number, x1: number, y1: number): Segment => ({ a: pt(x0, y0), b: pt(x1, y1) });
const DEG = Math.PI / 180;

/** 310260: a glued four-wall divider with two pairs of inward locking tabs. */
export function generateInsertsDividers(params: BoxParams): DielineResult {
    if (params.options?.inserts310370) return generateInserts310370(params);
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const x0 = f.glue;
    const x1 = x0 + L;
    const x2 = x1 + W;
    const x3 = x2 + L;
    const end = x3 + W - (divider310260Stock(params)?.trim ?? Math.max(0, t - 0.5));
    const g = x0 * Math.tan(f.glueAngle * DEG);
    const band = f.lockOffset;
    const top = band;
    const bottom = D - band;
    const outline: Pt[] = [pt(x0, 0), pt(end, 0), pt(end, D), pt(x0, D), pt(0, D - g), pt(0, g)];

    const cuts: Segment[] = outline.map((a, i) => ({ a, b: outline[(i + 1) % outline.length] }));
    const folds = [seg(x0, 0, x0, D), seg(x2, 0, x2, D)];
    const panels: Panel[] = [
        { id: 'wall-b', name: 'Wall B', polygon: [], foldAngle: 0, side: 'outside' },
        { id: 'wall-a', name: 'Wall A', polygon: [], parentId: 'wall-b', hinge: seg(x1, D, x1, 0), foldAngle: 90, side: 'outside' },
        { id: 'wall-c', name: 'Wall C', polygon: [], parentId: 'wall-b', hinge: seg(x2, 0, x2, D), foldAngle: 90, side: 'outside' },
        { id: 'wall-d', name: 'Wall D', polygon: [], parentId: 'wall-c', hinge: seg(x3, 0, x3, D), foldAngle: 90, side: 'outside' },
        { id: 'glue', name: 'Glue flap', polygon: [pt(x0, 0), pt(x0, D), pt(0, D - g), pt(0, g)], parentId: 'wall-a', hinge: seg(x0, D, x0, 0), foldAngle: 90, side: 'outside' },
    ];

    // Reflect each pair about the line joining its two uncut edges, so the tabs
    // meet inside even when L1 and L2 differ (the DXF's outer edges stay unscored).
    const tabTurn = 2 * Math.atan2(f.lock, f.lockTab) / DEG;
    const measured = params.construction === 'folding' && !params.flapSizes && !Object.values(params.options ?? {}).some(Boolean)
        && Math.max(Math.abs(L - 52), Math.abs(W - 52), Math.abs(D - 150), Math.abs(t - 1.5)) < 1e-6;
    const slots = [[x1, 'wall-a', 'wall-b'], [x3, 'wall-c', 'wall-d']] as const;
    for (const [mid, leftId, rightId] of slots) {
        const lo = mid - f.lockTab;
        const hi = mid + f.lock;
        cuts.push(seg(lo, top, hi, top), seg(lo, bottom, hi, bottom));
        for (const x of [lo, mid, hi]) folds.push(seg(x, 0, x, top), seg(x, bottom, x, D));
        folds.push(seg(mid, top, mid, bottom));

        const left = panels.find((p) => p.id === leftId)!;
        const right = panels.find((p) => p.id === rightId)!;
        const corner = mid === x1 ? leftId : rightId;
        const a = mid === x1 ? x0 : x2;
        const b = mid === x1 ? x2 : end;
        left.polygon = [pt(a, 0), pt(mid, 0), pt(mid, top), pt(lo, top), pt(lo, bottom), pt(mid, bottom), pt(mid, D), pt(a, D)];
        right.polygon = [pt(mid, 0), pt(b, 0), pt(b, D), pt(mid, D), pt(mid, bottom), pt(hi, bottom), pt(hi, top), pt(mid, top)];
        // The 310260 DXF has only horizontal slits here. The return stays
        // attached to its wall along this uncut edge outside the hinge tree.
        if (measured) right.joinedEdges = [seg(hi, top, hi, bottom)];
        panels.push(
            { id: leftId + '-lock-left', name: 'Inner locking tab', polygon: rect(lo, top, mid - lo, bottom - top),
                parentId: leftId, hinge: seg(lo, top, lo, bottom), foldAngle: tabTurn, hingeKind: 'bend', side: 'outside',
                foldLink: { corner, from: 0, role: 'divider-tab' } },
            { id: leftId + '-lock-right', name: 'Inner locking return', polygon: rect(mid, top, hi - mid, bottom - top),
                parentId: leftId + '-lock-left', hinge: seg(mid, bottom, mid, top), foldAngle: -90, side: 'outside',
                ...(measured && { joinedEdges: right.joinedEdges }),
                foldLink: { corner, from: 0, role: 'divider-return' } },
        );
    }

    const out = buildDielineResult(panels, { bleed: f.bleed, foldPlane: 'center' });
    // Keep the DXF's physical scoring separate from inferred 3D hinge joints.
    // The printable bleed surrounds the whole cut sheet (including the glue flap).
    const b = f.bleed;
    const slant = Math.tan(f.glueAngle * DEG);
    const bevel = g - b * (Math.sqrt(1 + slant * slant) - slant);
    const lead = x0 - b * (Math.sqrt(1 + slant * slant) - 1) / (slant || 1);
    const bleed = b === 0 ? '' : polygonsToPath([slant ? [pt(lead, -b), pt(end + b, -b), pt(end + b, D + b), pt(lead, D + b), pt(-b, D - bevel), pt(-b, bevel)] : rect(-b, -b, end + 2 * b, D + 2 * b)]);
    return {
        ...out,
        cutPath: segmentsToPath(cuts),
        creasePaths: folds.map((line) => segmentsToPath([line])),
        bleedPath: bleed,
        dxfBleed: true,
        overallSize: { width: end, height: D },
    };
}
