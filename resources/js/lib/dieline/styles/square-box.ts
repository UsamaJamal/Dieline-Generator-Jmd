import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { folderRoom, snapBackBoard } from '../flapSpecs';
import { resolveFlaps } from '../flaps';
import { pt, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { guideTuckInsertion } from './tuck';
import { dustFlaps, lidWithTuck } from './tuck-ends';

/**
 * Square tuck end box, its lids on opposite walls (Pacdora 10001001).
 *
 *         lid + tuck   dust flap               dust flap
 *   [glue][back]       [side 1]     [front]    [side 2]
 *                      dust flap    lid + tuck dust flap
 *
 * Measured on Pacdora's 60 × 60 × 60 mm Manufacture sheet in 350 g white (its .ai file, see
 * docs/pacdora-reverse-engineering/square-box-10001001.md). The sizes that follow the board or the box are in
 * flapSpecs.ts (squareBox).
 */
const DEG = Math.PI / 180;

/** Pacdora's 3D slider, stepped through on 10001001: the walls close into a tube, then the bottom, then the top. */
const STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.08], back: [0.05, 0.12], glue: [0.1, 0.15], 'side-2': [0.13, 0.28],
    'bottom-dust-1': [0.3, 0.47], 'bottom-dust-2': [0.3, 0.47], 'bottom-tuck': [0.42, 0.52], 'bottom-lid': [0.48, 0.68],
    'top-dust-1': [0.72, 0.89], 'top-dust-2': [0.72, 0.89], 'top-tuck': [0.82, 0.91], 'top-lid': [0.88, 1],
};

/** Sheet frame: x 0 at the back's glue crease, y 0 on the top lid's crease. The bottom lid's crease lies as far below the walls' foot as the top one's above their head. */
export function squareBoxPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const { trim } = snapBackBoard(t);
    const o = f.dustOffset;
    const x = { side1: L, front: L + W, side2: 2 * L + W };
    const end = x.side2 + W - trim;
    const foot = D + o;

    const { lid, tuck, crease, slits } = lidWithTuck(f, L, W);
    const { start, corner, flap } = dustFlaps(f);
    const taper = f.glue * Math.tan(f.glueAngle * DEG);

    const same = { side: 'outside' as const };
    // Thin paper has the dust flaps' creases level with the lid's: they lie a layer further in.
    const under = o < t ? { stackLayer: 1 } : {};
    const closure = (where: 'top' | 'bottom', parentId: string, at: (q: Pt) => Pt): Panel[] => {
        const Name = where === 'top' ? 'Top' : 'Bottom';
        return [
            { id: `${where}-lid`, name: `${Name} Lid`, polygon: lid.map(at), hinge: hinge(at(pt(0, 0)), at(pt(L, 0))), parentId, foldAngle: 90, ...same, slits: slits.map(([a, b]) => hinge(at(a), at(b))) },
            { id: `${where}-tuck`, name: `${Name} Tuck Flap`, polygon: tuck.map(at), hinge: hinge(at(pt(f.lock, crease)), at(pt(L - f.lock, crease))), parentId: `${where}-lid`, foldAngle: 90, foldFollow: 'tuck-insert', side: 'inside' },
        ];
    };
    const dust = (id: string, name: string, parentId: string, polygon: Pt[], from: Pt, to: Pt): Panel => ({ id, name, parentId, polygon, hinge: hinge(from, to), foldAngle: 90, side: 'inside', ...under });

    const panels: Panel[] = [
        { id: 'back', name: 'Back', polygon: [pt(0, 0), pt(L, 0), pt(L, D), pt(0, D)], hinge: hinge(pt(L, 0), pt(L, D)), parentId: 'side-1', foldAngle: 90, ...same },
        {
            id: 'side-1', name: 'Side 1',
            polygon: [...corner.map((q) => pt(L + q.x, o - q.y)).reverse(), pt(x.front, o), ...corner.map((q) => pt(x.front - q.x, D + q.y)).reverse(), pt(L, D)],
            hinge: hinge(pt(x.front, o), pt(x.front, foot)), parentId: 'front', foldAngle: 90, ...same,
        },
        { id: 'front', name: 'Front', polygon: [pt(x.front, o), pt(x.side2, o), pt(x.side2, foot), pt(x.front, foot)], foldAngle: 0, ...same },
        {
            id: 'side-2', name: 'Side 2', polygon: [pt(x.side2, o), pt(end, o), pt(end, D), ...corner.map((q) => pt(x.side2 + q.x, D + q.y))],
            hinge: hinge(pt(x.side2, o), pt(x.side2, foot)), parentId: 'front', foldAngle: 90, ...same,
        },
        { id: 'glue', name: 'Glue Flap', polygon: [pt(0, o), pt(-f.glue, o + taper), pt(-f.glue, D - taper), pt(0, D)], hinge: hinge(pt(0, o), pt(0, D)), parentId: 'back', foldAngle: 90, side: 'inside' },
        dust('top-dust-1', 'Top Dust Flap 1', 'side-1', flap(W, f.dustGap).map((q) => pt(L + q.x, o - q.y)), pt(L + start, o), pt(x.front - f.dustGap, o)),
        dust('top-dust-2', 'Top Dust Flap 2', 'side-2', flap(W - trim, f.dustGap, false).map((q) => pt(end - q.x, o - q.y)), pt(x.side2 + f.dustGap, o), pt(end, o)),
        dust('bottom-dust-1', 'Bottom Dust Flap 1', 'side-1', flap(W, f.dustGap).map((q) => pt(x.front - q.x, D + q.y)), pt(L + f.dustGap, D), pt(x.front - start, D)),
        dust('bottom-dust-2', 'Bottom Dust Flap 2', 'side-2', flap(W - trim, 0).map((q) => pt(x.side2 + q.x, D + q.y)), pt(x.side2 + start, D), pt(end, D)),
        ...closure('top', 'back', (q) => q),
        ...closure('bottom', 'front', (q) => pt(x.side2 - q.x, foot - q.y)),
    ];
    for (const p of panels) {
        if (STAGES[p.id]) p.foldStage = [...STAGES[p.id]];
        if (signedArea(p.polygon) < 0) p.polygon.reverse();
    }
    guideTuckInsertion(panels, W);
    return panels;
}

export function generateSquareBox(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const room = folderRoom(t);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const inside = D - room - f.dustOffset;
    return buildDielineResult(squareBoxPanels(params), {
        bleed: f.bleed,
        sizes: { inner: size(L - room, W - room, inside), knife: size(L, W, D), outer: size(L - room + 2 * t, W - room + 2 * t, inside + 4 * t), foldOffset: round(f.dustOffset, 2) },
    });
}
