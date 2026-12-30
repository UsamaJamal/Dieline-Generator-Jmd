import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { ribbonTrayBoard } from '../flapSpecs';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, pt, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * Tray box with ribbon holes (Pacdora 120260, from Hassan's own .ai of 121 × 123 × 83 mm in 1 mm N flute;
 * docs/pacdora-reverse-engineering/ribbon-tray-120260.md). One piece, sized crease to crease:
 *
 *                 [outer lid]
 *          [tray flap][back][tray flap]
 *   (dust)[  side  ][floor][  side  ](dust)
 *          [tray flap][front][tray flap]
 *                 [inner lid]  with a round opening
 *
 * A ribbon runs through the holes in the middle of the four creases and out past the two lids' ends.
 */

/** When each piece folds, as stepped through in Pacdora's 3D (2026-12-29; the shares are read by eye). */
const STAGES = { trays: [0, 0.2], sides: [0.2, 0.53], dust: [0.3, 0.53], front: [0.53, 0.68], inner: [0.68, 0.83], back: [0.83, 0.92], outer: [0.92, 1] } as const;
const stage = (key: keyof typeof STAGES) => ({ foldStage: [...STAGES[key]] as [number, number] });

/** The slit beside a wall ends in a round: from the wall's edge over it and up a tangent to the flap's corner, seen from the round's middle. */
function relief(R: number, NX: number, NY: number): { toCrease: Pt[]; toFlap: Pt[] } {
    // The middle is at (0, 0), y down; the flap's corner is at (NX - R, R - NY).
    const [dx, dy] = [NX - R, R - NY];
    const end = Math.atan2(dy, dx) + Math.acos(Math.min(1, R / Math.hypot(dx, dy)));
    return { toCrease: arcPoints(pt(0, 0), R, Math.PI, Math.PI / 2, 6), toFlap: arcPoints(pt(0, 0), R, Math.PI / 2, end, 4) };
}

export function generateRibbonTray(params: BoxParams): DielineResult {
    const { L, W, D: H, t } = dims(params);
    const f = resolveFlaps(params);
    const [o, R, r] = [f.foldOffset, f.dustRelief, f.holeRadius];
    const { lower } = ribbonTrayBoard(t, L);
    const [side, front] = [H - 2 * lower, H - lower];
    const same = { side: 'outside' as const };
    /** How many boards a flap has to be moved in to lie under `boards` others, when its crease already stands in by `by`. */
    const under = (boards: number, by: number) => Math.max(0, boards - by / t);
    const mid = L / 2;
    /** Half a ribbon hole in an edge from left to right: `dir` 1 dips down the sheet. */
    const bite = (y: number, dir: 1 | -1): Pt[] => arcPoints(pt(mid, y), r, Math.PI, dir > 0 ? 0 : 2 * Math.PI, 12);
    /** A panel as wide as the box from y0 down to y1, with half holes in its top and its bottom edge. */
    const column = (y0: number, y1: number): Pt[] => [pt(0, y0), ...bite(y0, 1), pt(L, y0), pt(L, y1), ...bite(y1, -1).reverse(), pt(0, y1)];
    const gap = (y: number) => ({ hingeGaps: [{ a: pt(mid - r, y), b: pt(mid + r, y) }] });
    const across = (y: number) => ({ hinge: hinge(pt(0, y), pt(L, y)), ...gap(y) });

    const y2 = W + front;
    const y3 = y2 + f.lidFlap;
    const opening = arcPoints(pt(mid, (y2 + y3) / 2), Math.min(f.lidFlap * 0.45, ribbonOpening(L, f.lidFlap)), 0, 2 * Math.PI, 120).slice(0, -1);
    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: column(0, W), foldAngle: 0, ...same },
        { id: 'back', name: 'Back', polygon: column(-H, 0), ...across(0), parentId: 'base', foldAngle: 90, ...stage('back'), ...same },
        { id: 'lid', name: 'Outer Lid', polygon: column(-H - W, -H), ...across(-H), parentId: 'back', foldAngle: 90, ...stage('outer'), ...same },
        { id: 'front', name: 'Front', polygon: column(W, y2), ...across(W), parentId: 'base', foldAngle: 90, ...stage('front'), ...same },
        { id: 'inner-lid', name: 'Inner Lid', polygon: column(y2, y3), holes: [opening], ...across(y2), parentId: 'front', foldAngle: 90, ...stage('inner'), ...same, stackLayer: under(1, o) },
    ];

    // The right side; the left one is its mirror image.
    const { toCrease, toFlap } = relief(R, f.gapWidth, f.gapHeight);
    const top = (points: Pt[]) => points.map((p) => pt(L + R + p.x, o - R + p.y));
    const down = (points: Pt[]) => points.map((p) => pt(p.x, W - p.y));
    const mirror = (points: Pt[]) => points.map((p) => pt(L - p.x, p.y));
    const [x1, x2] = [L + side, L + side + f.dust];
    const wall = [...(R < o ? [pt(L, 0)] : []), ...top(toCrease), pt(x1, o)];
    const flap = [...top(toFlap), pt(L + f.gapWidth, o - f.gapHeight), pt(L + f.gapWidth, o - f.cornerFlap), pt(x1 - o, o - f.cornerFlap), pt(x1 - o, 0), pt(x1, o)];
    // Set deeper than its radius, the notch keeps its ends and Pacdora draws the short way round between them.
    const deep = f.thumbDepth > f.thumbRadius ? 2 * f.thumbRadius - f.thumbDepth : f.thumbDepth;
    const half = Math.asin(Math.sqrt(Math.max(0, f.thumbRadius ** 2 - (f.thumbRadius - deep) ** 2)) / f.thumbRadius);
    const thumb = deep > 0.01 ? arcPoints(pt(x2 - deep + f.thumbRadius, W / 2), f.thumbRadius, Math.PI + half, Math.PI - half, 40) : [];
    const pieces: [id: string, name: string, polygon: Pt[], a: Pt, b: Pt, parent: string, stage: keyof typeof STAGES, layer: number][] = [
        ['side', 'Side', [...wall, ...down(wall).reverse()], pt(L, 0), pt(L, W), 'base', 'sides', 0],
        ['dust', 'Dust Flap', [pt(x1, o), pt(x2, o), ...thumb, pt(x2, W - o), pt(x1, W - o)], pt(x1, o), pt(x1, W - o), 'side', 'dust', under(2, 2 * o)],
        ['tray-back', 'Back Tray Flap', flap, pt(L + R, o), pt(x1, o), 'side', 'trays', under(1, o)],
        ['tray-front', 'Front Tray Flap', down(flap), pt(L + R, W - o), pt(x1, W - o), 'side', 'trays', under(1, o)],
    ];
    for (const [Side, to] of [['Left', mirror], ['Right', (points: Pt[]) => points]] as const) {
        const at = Side.toLowerCase();
        for (const [id, name, polygon, a, b, parent, when, layer] of pieces) {
            const [p, q] = to([a, b]);
            panels.push({ id: `${id}-${at}`, name: `${Side} ${name}`, polygon: to(polygon), hinge: hinge(p, q), parentId: parent === 'base' ? parent : `${parent}-${at}`, foldAngle: 90, ...stage(when), ...same, ...(layer ? { stackLayer: layer } : {}) });
        }
    }
    for (const p of panels) if (signedArea(p.polygon) < 0) p.polygon.reverse();
    const b = bounds(panels.map((p) => p.polygon));
    const shift = (p: Pt) => pt(p.x - b.minX, p.y - b.minY);
    const sheet = panels.map((p) => ({
        ...p,
        polygon: p.polygon.map(shift),
        ...(p.hinge && { hinge: { a: shift(p.hinge.a), b: shift(p.hinge.b) } }),
        ...(p.holes && { holes: p.holes.map((h) => h.map(shift)) }),
        ...(p.hingeGaps && { hingeGaps: p.hingeGaps.map((s) => ({ a: shift(s.a), b: shift(s.b) })) }),
    }));
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const out = 2 * (t - lower);
    return buildDielineResult(sheet, {
        bleed: f.bleed,
        sizes: { foldOffset: round(o, 2), inner: size(L - 2 * lower, W - 2 * lower - 2 * o, H - 2 * t - 2 * lower), knife: size(L, W, H), outer: size(L + out, W + out, H + out) },
    });
}

/** The radius of the inner lid's round opening: a quarter of the length, a third of the lid at most. */
export const ribbonOpening = (length: number, lid: number) => Math.min(Math.round(length / 4), Math.round(lid / 3));
