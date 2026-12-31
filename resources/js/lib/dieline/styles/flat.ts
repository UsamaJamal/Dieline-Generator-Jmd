import { applyMeasuredPaperLayers } from './measuredPaperLayers';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { envelopeDetails, folderAllowance246060, folderDetails, folderProfile246060, sealVertex, slitFromFold } from '../constructionFlaps';
import { pt, rect, type Segment } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { back245031, envelope245031, seal245031, side245031 } from './envelope245031';
import { dims, hinge } from './parts';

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
    const f = envelopeDetails(params);
    const measured = envelope245031(params);
    // An edit to one flap should not change any unrelated reference edge.
    const sides = measured && f.glue.value === measured.glue && f.glueEndDrop.value === measured.glueEndDrop &&
        f.glueRadius.value === measured.glueRadius ? side245031(L, W) : undefined;
    const seal = measured && f.sealDepth.value === measured.sealDepth && f.sealShoulder.value === measured.sealShoulder &&
        f.sealCornerRadius.value === measured.sealCornerRadius ? seal245031(L, measured.sealDepth) : undefined;
    const back = measured && f.backDepth.value === measured.backDepth && f.backInset.value === measured.backInset &&
        f.backTransition.value === measured.backTransition && f.backRadius.value === measured.backRadius ? back245031(L, W) : undefined;
    const sealShoulder = f.sealShoulder.value;
    const sealH = sealVertex(L, f.sealDepth.value, sealShoulder);
    const sealShoulderR = f.sealCornerRadius.value;
    const sealTipR = L * 0.05;
    const sealLean = L * 0.02; // how far the shoulder is pulled in from the face corner

    // Side flaps
    const side = f.glue.value;
    const sideDrop = f.glueEndDrop.value;
    const sideR = f.glueRadius.value;

    // Bottom flap
    const bottomH = f.backDepth.value;
    const bottomR = f.backRadius.value;
    const inset = f.backInset.value;
    const transition = W + f.backTransition.value;

    // Curved tuck slit in the bottom flap: a ~144° arc, opening upwards (a "smile").
    const slitEndY = W + slitFromFold(L, W, f.sealDepth.value);
    const slitA0 = Math.PI * 0.1;
    const slitA1 = Math.PI * 0.9;
    const slitR = f.slotDepth.value / (1 - Math.sin(slitA0));
    const slitRx = f.slotWidth.value / (2 * Math.cos(slitA0));
    const slitCy = slitEndY - slitR * Math.sin(slitA0);
    const slitSteps = 10;
    const slitPts: Pt[] = [];

    for (let i = 0; i <= slitSteps; i++) {
        const a = slitA0 + ((slitA1 - slitA0) * i) / slitSteps;
        slitPts.push(pt(L / 2 + slitRx * Math.cos(a), slitCy + slitR * Math.sin(a)));
    }

    const slit: Segment[] = slitPts.slice(1).map((q, i) => ({ a: slitPts[i], b: q }));

    const panels: Panel[] = [
        { id: 'face', name: 'Face', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'side-left',
            name: 'Side Flap Left',
            polygon: sides?.left ?? roundCorners(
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
            polygon: sides?.right ?? roundCorners(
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
            polygon: back ?? (inset
                ? roundCorners([pt(0, W), pt(inset, transition), pt(inset, W + bottomH), pt(L - inset, W + bottomH), pt(L - inset, transition), pt(L, W)], [0, 0, bottomR, bottomR, 0, 0])
                : roundCorners([pt(0, W), pt(0, W + bottomH), pt(L, W + bottomH), pt(L, W)], [0, bottomR, bottomR, 0])),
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
            polygon: seal ?? roundCorners(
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
    return applyMeasuredPaperLayers(params, buildDielineResult(envelopePanels(params), { bleed: envelopeDetails(params).bleed.value }));
}

/**
 * Presentation folder laid out like Pacdora's (presentation folder 9 × 12 in): two covers
 * (length × width each) on a spine crease, with a pocket below each cover that folds up onto its
 * inside. A folder is sized by its covers only (length × width, no height, lib/dieline/size.ts):
 * the pocket is 102 mm tall like Pacdora's, at most 60 % of the cover. The pocket's edge at the spine
 * runs up at 15° and stops 0.42 mm short of the spine; its outer top corner is nicked 0.42 mm at
 * 45°. A glue flap on each cover's outer edge, as tall as the pocket and 30 mm wide (tapered 15°),
 * turns in first and the pocket is glued down over it.
 *
 *  [g][front cover][back cover][g]
 *     [  pocket  ]  [  pocket  ]
 */
const FOLDER = { nick: 0.42, foot: 0.31 } as const;

/**
 * The folder's 3D, all on one stage so the boards can move in step. Like Pacdora's animation:
 * over the slider the side glue flaps turn in onto the covers first (to 0.3), then the pockets fold
 * up over them (0.3–0.5) and are glued down, then the back cover closes (from 0.55). `at` is in
 * the stage's own (smoothed) progress, so these are those points mapped.
 *
 * The preview draws each board as a slab lifted by its layer (lib/three/layers.ts), and a board
 * turned over relative to the front cover counts its layers the other way. Open, the boards stack
 * on each cover: cover, glue flap, pocket. Closed, from the front cover up: front cover, its flap
 * and pocket, the back cover's pocket and flap, the back cover. The back cover's side has turned
 * over to get there, so over the last of the close its three boards move to their closed layers
 * together, keeping their places against each other.
 */
const smooth = (t: number) => t * t * (3 - 2 * t);
const FOLDER_3D = {
    glue: smooth(0.3),
    pocket: [smooth(0.3), smooth(0.5)] as [number, number],
    close: smooth(0.55),
    settle: [smooth(0.9), 1] as [number, number],
};
const curve = (...points: [number, number][]) => points.map(([at, angle]) => ({ at, angle }));

export function folderPanels(params: BoxParams): Panel[] {
    const { L, W } = dims(params);
    const f = folderDetails(params);
    const allowance = folderAllowance246060(params);
    // The small bevel at the pocket foot follows the 15° factory taper.
    const F = {
        nick: f.spineGap.value,
        spineGap: allowance ?? FOLDER.nick,
        foot: allowance === undefined ? FOLDER.foot : allowance * (1 - Math.tan(Math.PI / 12)),
    };
    const S = FOLDER_3D;
    const pocket = f.pocketDepth.value;
    const tan = Math.tan((f.pocketAngle.value * Math.PI) / 180);
    const glue = f.glue.value;
    const glueTaper = glue * Math.tan(f.glueAngle.value * Math.PI / 180);
    // The left pocket; the right one is its mirror across the spine.
    const left = [pt(0, W), pt(F.nick, W + F.nick), pt(F.foot, W + pocket), pt(L - F.spineGap - pocket * tan, W + pocket), pt(L - F.spineGap, W)];
    const mirror = (q: { x: number; y: number }) => pt(2 * L - q.x, q.y);
    const rightPocket = f.pocketDepthRight.value;
    const rightTan = Math.tan(f.pocketAngleRight.value * Math.PI / 180);
    const right = [pt(0, W), pt(F.nick, W + F.nick), pt(F.foot, W + rightPocket), pt(L - F.spineGap - rightPocket * rightTan, W + rightPocket), pt(L - F.spineGap, W)];
    const rightTaper = f.glueRight.value * Math.tan(f.glueAngleRight.value * Math.PI / 180);
    const stage: [number, number] = [0, 1];
    const glueFold = { foldAngle: 180, foldStage: stage, foldCurve: curve([0, 0], [S.glue, 180], [1, 180]) };
    const pocketFold = { foldAngle: 180, foldStage: stage, foldCurve: curve([0, 0], [S.pocket[0], 0], [S.pocket[1], 180], [1, 180]) };
    // Layers (see FOLDER_3D): the back cover's side starts open and ends closed.
    const settle = { stackFade: S.settle };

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
            foldStage: stage,
            foldCurve: curve([0, 0], [S.close, 0], [1, 180]),
            stackLayer: -4,
            ...settle,
            side: 'outside',
        },
        {
            id: 'pocket-left',
            name: 'Pocket Left',
            polygon: roundCorners(left, [0, 0, 0, f.pocketRadius.value, 0]),
            hinge: hinge(pt(0, W), pt(L - F.spineGap, W)),
            parentId: 'front-cover',
            // Factory: the pocket folds up over the turned-in glue flap and is glued to it.
            ...pocketFold,
            stackLayer: -1,
            stackFade: [S.pocket[1] - 0.05, S.pocket[1]],
            side: 'inside',
        },
        {
            id: 'pocket-right',
            name: 'Pocket Right',
            polygon: [...roundCorners(right, [0, 0, 0, f.pocketRadiusRight.value, 0])].reverse().map(mirror),
            hinge: hinge(pt(L + F.spineGap, W), pt(2 * L, W)),
            parentId: 'back-cover',
            ...pocketFold,
            stackLayerFrom: -1,
            stackLayer: 3,
            ...settle,
            side: 'inside',
        },
        {
            id: 'glue-left',
            name: 'Pocket Glue Flap Left',
            polygon: [pt(0, W - pocket), pt(-glue, W - pocket + glueTaper), pt(-glue, W - glueTaper), pt(0, W)],
            hinge: hinge(pt(0, W - pocket), pt(0, W)),
            parentId: 'front-cover',
            // Factory: the flap turns in onto the cover first.
            ...glueFold,
            stackLayer: 0,
            side: 'inside',
        },
        {
            id: 'glue-right',
            name: 'Pocket Glue Flap Right',
            polygon: [pt(2 * L, W), pt(2 * L + f.glueRight.value, W - rightTaper), pt(2 * L + f.glueRight.value, W - rightPocket + rightTaper), pt(2 * L, W - rightPocket)],
            hinge: hinge(pt(2 * L, W), pt(2 * L, W - rightPocket)),
            parentId: 'back-cover',
            ...glueFold,
            stackLayer: 4,
            ...settle,
            side: 'inside',
        },
    ];
}

export function generateFolder(params: BoxParams): DielineResult {
    const profile = folderProfile246060(params);
    const bleed = profile || params.flapSizes?.bleed !== undefined ? folderDetails(params).bleed.value : undefined;
    const sheet = buildDielineResult(folderPanels(params), { bleed });
    if (!profile) return sheet;
    return { ...sheet, dxfBleed: !!bleed, bleedPath: bleed ? sheet.bleedPath : '' };
}
