import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle } from './options';
import { dims, hinge } from './parts';

/** Pizza tray with an attached cover, side wings and front locking flap. */
export function generatePizzaBox(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const x = (v: number) => v * L;
    const s = D;
    const cutOffset = Math.min(0.6, s * 0.03);
    const top = -W - s;
    const band = s;
    const lip = s * 0.92;
    const r = Math.min(s * 0.2, L * 0.04);
    const hole = circle(L / 2, top - band, r, 24);
    const notchR = Math.min(s * 0.15, L * 0.035);
    const notch = Array.from({ length: 13 }, (_, i) => {
        const a = Math.PI - Math.PI * i / 12;
        return pt(L / 2 + notchR * Math.cos(a), W + notchR * Math.sin(a));
    });
    // Shallow locking cuts run alongside the two horizontal folds.
    const slots = (y: number, direction: number) => [0.2, 0.6].flatMap((start) => {
        const a = x(start), b = x(start + 0.2), h = direction * Math.min(1.5, s * 0.04);
        return [hinge(pt(a, y), pt(a + 1, y + h)), hinge(pt(a + 1, y + h), pt(b - 1, y + h)), hinge(pt(b - 1, y + h), pt(b, y))];
    });
    const panels: Panel[] = [
        { id: 'base', name: 'Lid', polygon: rect(0, 0, L, W), hinge: hinge(pt(0, 0), pt(L, 0)), parentId: 'back', foldAngle: 90, foldStage: [6 / 7, 1], side: 'outside' },
        { id: 'back', name: 'Back', polygon: rect(-cutOffset, -s, L + 2 * cutOffset, s), hinge: hinge(pt(0, -s), pt(L, -s)), slits: slots(0, -1), parentId: 'lid', foldAngle: 90, foldStage: [5 / 7, 6 / 7], side: 'outside' },
        { id: 'lid', name: 'Base', polygon: rect(0, top, L, W), foldAngle: 0, side: 'outside',
            slits: slots(top, 1) },
        { id: 'lid-band', name: 'Lid Front Band', polygon: rect(0, top - band, L, band), hinge: hinge(pt(0, top), pt(L, top)), creases: [hinge(pt(0, top - band + Math.min(2, band / 4)), pt(L, top - band + Math.min(2, band / 4)))], parentId: 'lid', foldAngle: 90, foldStage: [2 / 7, 3 / 7], side: 'outside' },
        { id: 'lid-lip', name: 'Lid Locking Lip', polygon: [pt(0, top - band), pt(0, top - band - lip), pt(x(0.2), top - band - lip), pt(x(0.2), top - band - lip - 2), pt(x(0.4), top - band - lip - 2), pt(x(0.4), top - band - lip), pt(x(0.6), top - band - lip), pt(x(0.6), top - band - lip - 2), pt(x(0.8), top - band - lip - 2), pt(x(0.8), top - band - lip), pt(L, top - band - lip), pt(L, top - band)], hinge: hinge(pt(0, top - band), pt(L, top - band)), hingeKind: 'bend', creases: [hinge(pt(0, top - band), pt(L / 2 - r, top - band)), hinge(pt(L / 2 + r, top - band), pt(L, top - band))], slits: hole.map((a, i) => hinge(a, hole[(i + 1) % hole.length])), parentId: 'lid-band', foldAngle: 180, foldStage: [3 / 7, 4 / 7], side: 'inside' },
        ...([-1, 1] as const).flatMap((dir): Panel[] => {
            const at = dir < 0 ? 0 : L;
            const outer = at + dir * s;
            const wallId = dir < 0 ? 'lid-left' : 'lid-right';
            const creaseX = at - dir * cutOffset;
            return [
                { id: wallId, name: dir < 0 ? 'Lid Left Wing' : 'Lid Right Wing',
                    polygon: [pt(at, top), pt(outer, top), pt(outer, -s), pt(at, -s)],
                    hinge: hinge(pt(at, top), pt(at, -s)), hingeKind: 'bend',
                    creases: [hinge(pt(creaseX, top), pt(creaseX, -s))], parentId: 'lid',
                    foldAngle: 90, foldStage: [1 / 7, 2 / 7], side: 'inside' },
                { id: `${wallId}-top`, name: 'Lid Wing Top Tab',
                    polygon: [pt(at, top), pt(outer, top), pt(outer, top - band - lip - 5), pt(at + dir * s * 0.12, top - band - lip - 5)],
                    hinge: hinge(pt(at, top), pt(outer, top)), parentId: wallId,
                    foldAngle: 90, foldStage: [0, 1 / 7], side: 'inside' },
                { id: `${wallId}-bottom`, name: 'Lid Wing Bottom Tab',
                    polygon: [pt(at, -s), pt(outer, -s), pt(outer, 0), pt(at + dir * cutOffset, 0), pt(at + dir * cutOffset, -s)],
                    hinge: hinge(pt(at, -s), pt(outer, -s)), parentId: wallId,
                    foldAngle: 90, foldStage: [0, 1 / 7], side: 'inside' },
            ];
        }),
        ...([-1, 1] as const).map((dir): Panel => {
            const at = dir < 0 ? 0 : L;
            return { id: dir < 0 ? 'left' : 'right', name: dir < 0 ? 'Left Wall' : 'Right Wall', polygon: [pt(at, 0), pt(at + dir * s * 0.8, s * 0.25), pt(at + dir * s, s * 0.45), pt(at + dir * s, W * 0.3), pt(at + dir * s * 0.8, W * 0.32), pt(at + dir * s * 0.8, W * 0.67), pt(at + dir * s, W * 0.7), pt(at + dir * s, W - s * 0.45), pt(at + dir * s * 0.8, W - s * 0.25), pt(at, W)], hinge: hinge(pt(at, 0), pt(at, W)), hingeKind: 'bend', creases: [hinge(pt(at - dir * cutOffset, 0), pt(at - dir * cutOffset, W))], parentId: 'base', foldAngle: 90, foldStage: [4 / 7, 5 / 7], side: 'outside' };
        }),
        { id: 'front', name: 'Front Locking Flap', polygon: [pt(0, W), ...notch, pt(L, W), pt(L - s * 0.32, W + s * 0.82), pt(L - s * 0.52, W + s), pt(x(0.68), W + s), pt(x(0.66), W + s * 0.82), pt(x(0.34), W + s * 0.82), pt(x(0.32), W + s), pt(s * 0.52, W + s), pt(s * 0.32, W + s * 0.82)], hinge: hinge(pt(0, W), pt(L, W)), hingeKind: 'bend', creases: [hinge(pt(0, W), pt(L / 2 - notchR, W)), hinge(pt(L / 2 + notchR, W), pt(L, W))], parentId: 'base', foldAngle: 90, foldBiasDeg: 2, stackLayer: 2, foldStage: [4 / 7, 5 / 7], side: 'outside' },
    ];
    return buildDielineResult(panels);
}
