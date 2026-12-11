import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle } from './options';
import { dims, fillet, hinge } from './parts';

/** Pizza tray with an attached cover, side wings and front locking flap. */
export function generatePizzaBox(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const x = (v: number) => v * L;
    const s = D;
    const cutOffset = Math.min(0.6, s * 0.03);
    const creaseInset = Math.min(0.2, s * 0.01);
    const top = -W - s;
    const band = s;
    const lip = s * 0.92;
    const r = Math.min(s * 0.2, L * 0.04);
    const hole = circle(L / 2, top - band, r, 24);
    // The circle straddles the shared B/C edge. Cut a semicircle from each
    // panel so the physical opening exists in the 3D meshes as well as the dieline.
    const lowerHalf = hole.slice(0, 13).reverse();
    const upperHalf = [...hole.slice(12), hole[0]].reverse();
    const bandOutline = [pt(0, top - band), ...lowerHalf, pt(L, top - band), pt(L, top), pt(0, top)];
    // Stop the second B/C crease at the circular cut, including on small boxes.
    const creaseOffset = Math.min(2, band / 4);
    const chord = Math.sqrt(Math.max(0, r * r - creaseOffset * creaseOffset));
    const creaseY = top - band + creaseOffset;
    const bandCreases = chord > 0
        ? [hinge(pt(0, creaseY), pt(L / 2 - chord, creaseY)), hinge(pt(L / 2 + chord, creaseY), pt(L, creaseY))]
        : [hinge(pt(0, creaseY), pt(L, creaseY))];
    const notchR = Math.min(s * 0.15, L * 0.035);
    const notch = Array.from({ length: 13 }, (_, i) => {
        const a = Math.PI - Math.PI * i / 12;
        return pt(L / 2 + notchR * Math.cos(a), W + notchR * Math.sin(a));
    });
    // Rounded slots touch the raised crease along their upper edge.
    const raisedLockCrease = top - Math.min(1, s * 0.03);
    const slotHeight = Math.min(2.5, s * 0.07, L * 0.04);
    const slotRadius = slotHeight / 2;
    const lockSlots = [0.2, 0.6].map((start) => {
        const left = x(start) + slotRadius;
        const right = x(start + 0.2) - slotRadius;
        const cy = raisedLockCrease + slotRadius;
        return [
            ...Array.from({ length: 9 }, (_, i) => {
                const angle = -Math.PI / 2 + Math.PI * i / 8;
                return pt(right + slotRadius * Math.cos(angle), cy + slotRadius * Math.sin(angle));
            }),
            ...Array.from({ length: 9 }, (_, i) => {
                const angle = Math.PI / 2 + Math.PI * i / 8;
                return pt(left + slotRadius * Math.cos(angle), cy + slotRadius * Math.sin(angle));
            }),
        ];
    });
    const slots = (y: number, direction: number) => [0.2, 0.6].flatMap((start) => {
        const a = x(start), b = x(start + 0.2), h = direction * Math.min(1.5, s * 0.04);
        return [hinge(pt(a, y), pt(a + 1, y + h)), hinge(pt(a + 1, y + h), pt(b - 1, y + h)), hinge(pt(b - 1, y + h), pt(b, y))];
    });
    const frontCorners = [pt(0, W), ...notch, pt(L, W), pt(L - s * (0.32 / 0.82), W + s), pt(x(0.68), W + s), pt(x(0.66), W + s * 0.82), pt(x(0.34), W + s * 0.82), pt(x(0.32), W + s), pt(s * (0.32 / 0.82), W + s)];
    const frontRightIndex = notch.length + 2;
    const frontLeftIndex = frontCorners.length - 1;
    // Add a temporary closing point so fillet can round the final polygon vertex.
    const frontLeftRounded = fillet([...frontCorners, frontCorners[0]], frontLeftIndex, s * 0.3, 12).slice(0, -1);
    const frontOutline = fillet(frontLeftRounded, frontRightIndex, s * 0.3, 12);
    const panels: Panel[] = [
        { id: 'base', name: 'Lid', polygon: rect(0, 0, L, W), hinge: hinge(pt(0, 0), pt(L, 0)), parentId: 'back', foldAngle: 90, foldStage: [6 / 7, 1], side: 'outside' },
        { id: 'back', name: 'Back', polygon: rect(-cutOffset, -s, L + 2 * cutOffset, s), hinge: hinge(pt(0, -s), pt(L, -s)), slits: slots(0, -1), parentId: 'lid', foldAngle: 90, foldStage: [5 / 7, 6 / 7], side: 'outside' },
        { id: 'lid', name: 'Base', polygon: rect(0, top, L, W), foldAngle: 0, side: 'outside',
            holes: lockSlots },
        { id: 'lid-band', name: 'Lid Front Band', polygon: bandOutline, hinge: hinge(pt(0, top), pt(L, top)), hingeGaps: [hinge(pt(0, top), pt(L, top)), ...[0.2, 0.6].map((start) => hinge(pt(x(start) + slotRadius, raisedLockCrease), pt(x(start + 0.2) - slotRadius, raisedLockCrease)))], creases: [...bandCreases, hinge(pt(0, raisedLockCrease), pt(L, raisedLockCrease))], parentId: 'lid', foldAngle: 90, foldStage: [2 / 7, 3 / 7], side: 'outside' },
        { id: 'lid-lip', name: 'Lid Locking Lip', polygon: [pt(0, top - band), pt(0, top - band - lip), pt(x(0.2), top - band - lip), pt(x(0.2), top - band - lip - 2), pt(x(0.4), top - band - lip - 2), pt(x(0.4), top - band - lip), pt(x(0.6), top - band - lip), pt(x(0.6), top - band - lip - 2), pt(x(0.8), top - band - lip - 2), pt(x(0.8), top - band - lip), pt(L, top - band - lip), pt(L, top - band), ...upperHalf], hinge: hinge(pt(0, top - band), pt(L, top - band)), hingeKind: 'bend', creases: [hinge(pt(0, top - band), pt(L / 2 - r, top - band)), hinge(pt(L / 2 + r, top - band), pt(L, top - band))], slits: hole.map((a, i) => hinge(a, hole[(i + 1) % hole.length])), parentId: 'lid-band', foldAngle: 180, foldStage: [3 / 7, 4 / 7], side: 'inside' },
        ...([-1, 1] as const).flatMap((dir): Panel[] => {
            const at = dir < 0 ? 0 : L;
            const outer = at + dir * s;
            const wallId = dir < 0 ? 'lid-left' : 'lid-right';
            const creaseX = at - dir * creaseInset;
            return [
                { id: wallId, name: dir < 0 ? 'Lid Left Wing' : 'Lid Right Wing',
                    polygon: [pt(at, top), pt(outer, top), pt(outer, -s), pt(at, -s)],
                    hinge: hinge(pt(at, top), pt(at, -s)), hingeKind: 'bend',
                    creases: [hinge(pt(creaseX, raisedLockCrease), pt(creaseX, -s))], parentId: 'lid',
                    foldAngle: 90, foldStage: [1 / 7, 2 / 7], side: 'inside' },
                { id: `${wallId}-top`, name: 'Lid Wing Top Tab',
                    polygon: [pt(at, top), pt(outer, top), pt(outer, top - band - lip - 5), pt(at + dir * s * 0.12, top - band - lip - 5), pt(at, creaseY)],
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
            const wallOutline = [pt(at, 0), pt(at + dir * s, s * 0.3125), pt(at + dir * s, W * 0.3), pt(at + dir * s * 0.8, W * 0.32), pt(at + dir * s * 0.8, W * 0.67), pt(at + dir * s, W * 0.7), pt(at + dir * s, W - s * 0.3125), pt(at, W)];
            const roundedBottom = fillet(wallOutline, 6, s * 0.3, 12);
            const roundedWall = fillet(roundedBottom, 1, s * 0.3, 12);
            return { id: dir < 0 ? 'left' : 'right', name: dir < 0 ? 'Left Wall' : 'Right Wall', polygon: roundedWall, hinge: hinge(pt(at, 0), pt(at, W)), hingeKind: 'bend', creases: [hinge(pt(at - dir * creaseInset, 0), pt(at - dir * creaseInset, W))], parentId: 'base', foldAngle: 90, foldStage: [4 / 7, 5 / 7], side: 'outside' };
        }),
        { id: 'front', name: 'Front Locking Flap', polygon: frontOutline, hinge: hinge(pt(0, W), pt(L, W)), hingeKind: 'bend', creases: [hinge(pt(0, W), pt(L / 2 - notchR, W)), hinge(pt(L / 2 + notchR, W), pt(L, W))], parentId: 'base', foldAngle: 90, foldBiasDeg: 2, stackLayer: 2, foldStage: [4 / 7, 5 / 7], side: 'outside' },
    ];
    return buildDielineResult(panels);
}
