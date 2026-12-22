import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { isDivider311050 } from './insertDivider311050';

/**
 * One-piece insert / divider, laid out like Pacdora's dieline 311050 (read off its 2.0472 × 1.2598 ×
 * 1.6142 in = 52 × 32 × 41 mm, E-flute file): a rectangle 2L + W by 2H + W with a W × W hole in its middle,
 * so a ring of eight panels joined by creases.
 *
 *   wall (L×H)    end (W×H)    wall (L×H)
 *   floor (L×W)     hole       top (L×W)
 *   wall (L×H)    end (W×H)    wall (L×H)
 *
 * Folded it is two cells side by side, one up and one down, like steps: the left middle panel is the
 * floor of the upper cell (its three walls of the top row stand round it); the bottom row hangs below
 * as the lower cell, and the right middle panel is that cell's top, meeting the upper cell's wall.
 *
 * Length × width × height are crease to crease: the file's sheet is exactly 2L + W by 2H + W.
 */

/** The order of the 3D, as Pacdora's slider shows it. */
export const INSERT_DIVIDER_MOTION = {
    /** The upper cell's walls stand up round its floor. */
    upper: [0, 0.25],
    /** The rest, still flat, swings down under the upper cell. */
    swing: [0.25, 0.5],
    /** The lower cell's end, then its far wall, then its top close. */
    end: [0.5, 0.65],
    wall: [0.6, 0.8],
    top: [0.72, 1],
} as const;

const stage = (s: readonly [number, number]) => [s[0], s[1]] as [number, number];

export function insertDividerPanels(params: BoxParams): Panel[] {
    const { L, W, D: H } = dims(params);
    const M = INSERT_DIVIDER_MOTION;
    const x = [0, L, L + W, 2 * L + W];
    const y = [0, H, H + W, 2 * H + W];
    const closingSeam = { a: pt(x[2], y[1]), b: pt(x[3], y[1]) };

    const panels: Panel[] = [
        { id: 'floor', name: 'Upper Floor', polygon: rect(x[0], y[1], L, W), foldAngle: 0, side: 'outside' },
        { id: 'upper-wall', name: 'Wall', polygon: rect(x[0], y[0], L, H), hinge: hinge(pt(x[0], y[1]), pt(x[1], y[1])), parentId: 'floor', foldAngle: 90, foldStage: stage(M.upper), side: 'outside' },
        { id: 'upper-end', name: 'End', polygon: rect(x[1], y[0], W, H), hinge: hinge(pt(x[1], y[0]), pt(x[1], y[1])), parentId: 'upper-wall', foldAngle: 90, foldStage: stage(M.upper), side: 'outside' },
        { id: 'upper-wall-2', name: 'Wall', polygon: rect(x[2], y[0], L, H), hinge: hinge(pt(x[2], y[0]), pt(x[2], y[1])), parentId: 'upper-end', foldAngle: 90, foldStage: stage(M.upper), side: 'outside' },
        { id: 'lower-wall', name: 'Wall', polygon: rect(x[0], y[2], L, H), hinge: hinge(pt(x[0], y[2]), pt(x[1], y[2])), parentId: 'floor', foldAngle: -90, foldStage: stage(M.swing), side: 'outside' },
        { id: 'lower-end', name: 'End', polygon: rect(x[1], y[2], W, H), hinge: hinge(pt(x[1], y[2]), pt(x[1], y[3])), parentId: 'lower-wall', foldAngle: 90, foldStage: stage(M.end), side: 'outside' },
        { id: 'lower-wall-2', name: 'Wall', polygon: rect(x[2], y[2], L, H), hinge: hinge(pt(x[2], y[2]), pt(x[2], y[3])), parentId: 'lower-end', foldAngle: 90, foldStage: stage(M.wall), side: 'outside' },
        {
            id: 'top',
            name: 'Lower Top',
            polygon: rect(x[2], y[1], L, W),
            hinge: hinge(pt(x[2], y[2]), pt(x[3], y[2])),
            parentId: 'lower-wall-2',
            foldAngle: 90,
            foldStage: stage(M.top),
            // Joined to the upper cell's far wall too: the ring's last crease.
            creases: [closingSeam],
            side: 'outside',
        },
    ];
    if (isDivider311050(params)) {
        // The eighth crease closes a ring and is not part of the preview's
        // hinge tree. Fold the parallel ends in pairs, then raise both
        // rows together so the top and upper wall stay joined throughout.
        for (const p of panels) {
            if (!p.parentId) continue;
            if (p.id === 'top' || p.id === 'upper-wall-2') p.joinedEdges = [closingSeam];
            p.foldStage = p.id.endsWith('-end') ? [0, .36] : p.id.endsWith('-2') ? [.12, .5] : [.5, 1];
        }
    }
    return panels;
}

export function generateInsertDivider(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const size = (d: number) => ({ length: round(L + d * t), width: round(W + d * t), depth: round(D + d * t) });
    // The 5 mm outer bleed stays fixed as the board caliper changes.
    const sheet = buildDielineResult(insertDividerPanels(params), {
        bleed: 5,
        sizes: { inner: size(-1), knife: size(0), outer: size(1), foldOffset: round(t) },
    });
    return isDivider311050(params) ? { ...sheet, dxfBleed: true } : sheet;
}
