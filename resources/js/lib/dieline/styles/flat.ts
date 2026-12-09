import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, type Segment } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims, flap, hinge, LEFT, RIGHT } from './parts';

/**
 * Replace the corners of a polygon with circular arcs.
 * `radii[i]` is the fillet radius at vertex i (0 keeps that vertex sharp). The tangent length is
 * capped at half of each neighbouring edge so two fillets can never overlap.
 */
function roundCorners(poly: Pt[], radii: number[], steps = 8): Pt[] {
    const out: Pt[] = [];
    const n = poly.length;

    poly.forEach((p, i) => {
        const r = radii[i] ?? 0;
        if (r <= 0) {
            out.push(p);
            return;
        }

        const prev = poly[(i + n - 1) % n];
        const next = poly[(i + 1) % n];
        const lu = Math.hypot(prev.x - p.x, prev.y - p.y);
        const lv = Math.hypot(next.x - p.x, next.y - p.y);
        const u = { x: (prev.x - p.x) / lu, y: (prev.y - p.y) / lu };
        const v = { x: (next.x - p.x) / lv, y: (next.y - p.y) / lv };
        const theta = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y)));

        if (theta < 1e-3 || Math.PI - theta < 1e-3) {
            out.push(p);
            return;
        }

        const half = Math.tan(theta / 2);
        const d = Math.min(r / half, lu / 2, lv / 2);
        const rr = d * half;
        const bis = { x: u.x + v.x, y: u.y + v.y };
        const bl = Math.hypot(bis.x, bis.y);
        const dist = rr / Math.sin(theta / 2);
        const c = { x: p.x + (bis.x / bl) * dist, y: p.y + (bis.y / bl) * dist };
        const t1 = { x: p.x + u.x * d, y: p.y + u.y * d };
        const t2 = { x: p.x + v.x * d, y: p.y + v.y * d };
        const a1 = Math.atan2(t1.y - c.y, t1.x - c.x);
        let da = Math.atan2(t2.y - c.y, t2.x - c.x) - a1;

        while (da > Math.PI) da -= 2 * Math.PI;
        while (da < -Math.PI) da += 2 * Math.PI;

        for (let k = 0; k <= steps; k++) {
            const a = a1 + (da * k) / steps;
            out.push(pt(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a)));
        }
    });

    return out;
}

/**
 * Envelope: the face (length × width) with two side flaps, a long rounded bottom flap and a
 * pointed seal flap with a rounded tip, all folded flat over the back. Depth is not used.
 * The bottom flap carries a small curved cut (the tuck slit). Option: `window` in the face.
 *
 * Proportions follow the reference dieline (face L × W):
 *   seal flap   slanted shoulders 0.275 W high, rounded tip 0.53 W high
 *   side flaps  0.12 L wide, outer corners 0.045 W in from the crease ends, rounded
 *   bottom flap 0.92 W long, straight sides, rounded bottom corners
 *   slit        small U-shaped cut, centred, about half way down the bottom flap
 */
export function envelopePanels(params: BoxParams): Panel[] {
    const { L, W } = dims(params);

    // Seal flap (top)
    const sealShoulder = W * 0.275;
    const sealH = W * 0.53;
    const sealShoulderR = 4;
    const sealTipR = L * 0.05;
    const sealLean = L * 0.02; // how far the shoulder is pulled in from the face corner

    // Side flaps
    const side = clamp(L * 0.12, 10, 60);
    const sideDrop = W * 0.045;
    const sideR = Math.min(side * 0.28, W * 0.06);

    // Bottom flap
    const bottomH = W * 0.92;
    const bottomR = Math.min(L * 0.03, bottomH * 0.3);

    // Curved tuck slit in the bottom flap: a ~144° arc, opening upwards (a "smile").
    const slitR = clamp(L * 0.044, 4, 16);
    const slitEndY = W + W * 0.49;
    const slitA0 = Math.PI * 0.1;
    const slitA1 = Math.PI * 0.9;
    const slitCy = slitEndY - slitR * Math.sin(slitA0);
    const slitSteps = 10;
    const slitPts: Pt[] = [];

    for (let i = 0; i <= slitSteps; i++) {
        const a = slitA0 + ((slitA1 - slitA0) * i) / slitSteps;
        slitPts.push(pt(L / 2 + slitR * Math.cos(a), slitCy + slitR * Math.sin(a)));
    }

    const slit: Segment[] = slitPts.slice(1).map((q, i) => ({ a: slitPts[i], b: q }));

    const panels: Panel[] = [
        { id: 'face', name: 'Face', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'side-left',
            name: 'Side Flap Left',
            polygon: roundCorners(
                [pt(0, 0), pt(-side, sideDrop), pt(-side, W - sideDrop), pt(0, W)],
                [0, sideR, sideR, 0]
            ),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'face',
            foldAngle: 180,
            // Side flaps fold in first, then the bottom flap over them, then the seal flap.
            foldStage: [0, 0.4],
            side: 'inside',
        },
        {
            id: 'side-right',
            name: 'Side Flap Right',
            polygon: roundCorners(
                [pt(L, 0), pt(L, W), pt(L + side, W - sideDrop), pt(L + side, sideDrop)],
                [0, 0, sideR, sideR]
            ),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'face',
            foldAngle: 180,
            foldStage: [0, 0.4],
            side: 'inside',
        },
        {
            id: 'bottom',
            name: 'Bottom Flap',
            polygon: roundCorners(
                [pt(0, W), pt(0, W + bottomH), pt(L, W + bottomH), pt(L, W)],
                [0, bottomR, bottomR, 0]
            ),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'face',
            foldAngle: 180,
            foldStage: [0.32, 0.7],
            side: 'outside',
            slits: slit,
        },
        {
            id: 'seal',
            name: 'Seal Flap',
            polygon: roundCorners(
                [
                    pt(0, 0),
                    pt(sealLean, -sealShoulder),
                    pt(L / 2, -sealH),
                    pt(L - sealLean, -sealShoulder),
                    pt(L, 0),
                ],
                [0, sealShoulderR, sealTipR, sealShoulderR, 0],
                12
            ),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'face',
            foldAngle: 180,
            foldStage: [0.62, 1],
            side: 'outside',
        },
    ];
    return withWindow(panels, 'face', params.options?.window);
}

export function generateEnvelope(params: BoxParams): DielineResult {
    return buildDielineResult(envelopePanels(params));
}

/**
 * Presentation folder: two covers (length × width each) on a spine crease, with a pocket on
 * each inside cover glued along its outer edge. Depth is the pocket height (at most 60 % of
 * the cover).
 *
 *    [front cover][back cover]
 *  [g][ pocket  ]  [ pocket ][g]
 */
export function folderPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const pocket = Math.min(D, W * 0.6);
    const gap = 3; // clearance at the spine so the pockets do not catch when the folder closes
    const glue = clamp(pocket * 0.12, 8, 15);
    const glueTaper = Math.min(glue * 0.5, pocket * 0.2);

    return [
        { id: 'front-cover', name: 'Front Cover', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back-cover',
            name: 'Back Cover',
            polygon: rect(L, 0, L, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'front-cover',
            foldAngle: 180,
            // The covers close only once both pockets are folded and glued at the factory.
            foldStage: [0.5, 1],
            side: 'outside',
        },
        {
            id: 'pocket-left',
            name: 'Pocket Left',
            polygon: [pt(0, W), pt(0, W + pocket), pt(L * 0.4, W + pocket), pt(L - gap, W + pocket * 0.75), pt(L - gap, W)],
            hinge: hinge(pt(0, W), pt(L - gap, W)),
            parentId: 'front-cover',
            foldAngle: 180,
            foldStage: [0.16, 0.46],
            side: 'inside',
        },
        {
            id: 'pocket-right',
            name: 'Pocket Right',
            polygon: [pt(L + gap, W), pt(L + gap, W + pocket * 0.75), pt(L * 1.6, W + pocket), pt(2 * L, W + pocket), pt(2 * L, W)],
            hinge: hinge(pt(L + gap, W), pt(2 * L, W)),
            parentId: 'back-cover',
            foldAngle: 180,
            foldStage: [0.16, 0.46],
            side: 'inside',
        },
        {
            id: 'glue-left',
            name: 'Pocket Glue Tab Left',
            polygon: flap(pt(0, W), pt(0, W + pocket), LEFT, glue, glueTaper),
            hinge: hinge(pt(0, W), pt(0, W + pocket)),
            parentId: 'pocket-left',
            foldAngle: 180,
            // Factory: the glue tab turns in onto the pocket first, so it ends up between pocket and cover.
            foldStage: [0, 0.2],
            side: 'inside',
        },
        {
            id: 'glue-right',
            name: 'Pocket Glue Tab Right',
            polygon: flap(pt(2 * L, W), pt(2 * L, W + pocket), RIGHT, glue, glueTaper),
            hinge: hinge(pt(2 * L, W), pt(2 * L, W + pocket)),
            parentId: 'pocket-right',
            foldAngle: 180,
            foldStage: [0, 0.2],
            side: 'inside',
        },
    ];
}

export function generateFolder(params: BoxParams): DielineResult {
    return buildDielineResult(folderPanels(params));
}