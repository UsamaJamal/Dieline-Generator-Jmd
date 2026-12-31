import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { folderRoom, snapBackBoard, snapBackCreaseIn } from '../flapSpecs';
import { snapTongues } from '../pacdoraSteps';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { SNAP_LOCK_MOTION, snapInsertionCurve } from './options';
import { dims, fillet, hinge } from './parts';
import { guideTuckInsertion } from './tuck';
import { dustFlaps, lidWithTuck } from './tuck-ends';

/**
 * Tuck end box without a flap at the back, on a snap lock bottom (Pacdora 103010).
 *
 *                 dust flap    lid + tuck    dust flap
 *   [glue][back]  [side 1]     [front]       [side 2]
 *         notch    hook        tongue         hook       bottom flaps
 *
 * Measured on Pacdora's 120.6 × 60.6 × 161.6 mm Manufacture sheet in 350 g white (its .dxf file, see
 * docs/pacdora-reverse-engineering/snap-back-open-103010.md). The sizes that follow the board or the box are in
 * flapSpecs.ts (snapBackBoard, snapBackOpen).
 */
const DEG = Math.PI / 180;

/** The walls close into a tube, then the bottom (SNAP_LOCK_MOTION, 25–75%), then the top. */
const STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.08], back: [0.05, 0.14], glue: [0.12, 0.2], 'side-2': [0.17, 0.25],
    'top-dust-1': [0.75, 0.875], 'top-dust-2': [0.75, 0.875], 'top-tuck': [0.83, 0.91], 'top-lid': [0.875, 1],
};
/** How far each bottom flap goes in while they lock, so none runs into the one before it. */
const PEAK: Record<string, number> = { 'bottom-back': 135, 'bottom-side-1': 112, 'bottom-side-2': 112, 'bottom-front': 100 };

/** Sheet frame: x 0 at the back's glue crease, y 0 on the lid's crease, the walls' foot at y D. */
export function snapBackOpenPanels(params: BoxParams, lidOn: 'front' | 'back' = 'front'): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const { trim, room } = snapBackBoard(t);
    const o = f.dustOffset;
    const x = { side1: L, front: L + W, side2: 2 * L + W };
    const end = x.side2 + W - trim;

    const [left, right] = [x.front, x.side2];
    const behind = lidOn === 'back';
    const onLid = (q: Pt) => pt((behind ? 0 : left) + q.x, q.y);
    const { lid, tuck, crease, slits } = lidWithTuck(f, L, W);
    const { start, corner, flap: dust } = dustFlaps(f);

    /* Where two walls meet at the foot a round cut takes the corner: a circle a little below the crease. */
    const br = f.baseRadius;
    const drop = f.baseRaise;
    const half = Math.sqrt(Math.max(0, br * br - drop * drop));
    const atCrease = Math.asin(Math.min(1, drop / br)) / DEG;
    const foot = D - (br - drop);
    const arc = (cx: number, from: number, to: number, n = 6) => arcPoints(pt(cx, drop), br, from * DEG, to * DEG, n);
    const base = (x0: number, x1: number, open = false) =>
        [...(open ? [pt(x1, 0)] : arc(x1, 270, 180 + atCrease)), ...arc(x0, 360 - atCrease, 270)].map((q) => pt(q.x, D + q.y));
    const post = (cx: number, top: number) => hinge(pt(cx, top), pt(cx, foot));
    /** Down from the crease beside a corner, along its round. */
    const downAt = (cx: number, side: 1 | -1) => (side > 0 ? arc(cx, -atCrease, 0, 5) : arc(cx, 180 + atCrease, 180, 5));

    /* The bottom flaps, `v` down from the crease. */
    const mid = W / 2;
    const deep = mid + f.notchDepth;
    const a = (L - f.slotWidth) / 2;
    // With more tongues than one, notches and what stands between them are all as wide.
    const tongues = snapTongues(L, W);
    const step = f.slotWidth / (2 * tongues - 1);
    const from = (i: number) => a + 2 * i * step;
    const slots = Array.from({ length: tongues }, (_, i) => i);
    const rounded = (points: Pt[], corners: [number, number][]) => [...corners].sort((p, q) => q[0] - p[0]).reduce((line, [i, radius]) => fillet(line, i, radius, 16, 0.6), points);
    const notched = rounded(
        [
            pt(br, deep),
            ...slots.flatMap((i) => [pt(from(i), deep), pt(from(i), mid), pt(from(i) + step, mid), pt(from(i) + step, deep)]),
            pt(L - br, deep),
        ],
        slots.flatMap((i): [number, number][] => [[4 * i + 1, i ? f.tongueRadius : f.sideTabRadius], [4 * i + 4, i < tongues - 1 ? f.tongueRadius : f.sideTabRadius]]),
    );
    const back = [...downAt(0, 1), ...notched, ...[...downAt(L, -1)].reverse()];
    const b = a + room;
    const teeth = slots.map((i) => [from(i) + room, from(i) + step - room]);
    const trapezoid = [pt(half, 0), pt(b, mid), pt(L - b, mid), pt(L - half, 0)];
    const tooth = ([x0, x1]: number[], i: number) => rounded([pt(x0, mid), pt(x0, deep), pt(x1, deep), pt(x1, mid)], [[1, i ? f.tongueRadius : f.sideTabRadius], [2, i < tongues - 1 ? f.tongueRadius : f.sideTabRadius]]);
    /** From the back's side to the front's: sloped, then a foot that hooks back. */
    const hooked = (from: number) => fillet([pt(from, 0), pt(f.lockLength, f.flapSide), pt(f.lockLength - f.sideTab * Math.tan(f.autoAngle * DEG), f.flapSide + f.sideTab), pt(W - br, f.flapSide + f.sideTab)], 2, f.sideTabRadius, 16, 0.6);

    const at = (x0: number, points: Pt[]) => points.map((q) => pt(x0 + q.x, D + q.y));
    const bottom = (id: keyof typeof SNAP_LOCK_MOTION, name: string, parentId: string, line: ReturnType<typeof hinge>, polygon: Pt[], side: 'inside' | 'outside'): Panel => {
        const m = SNAP_LOCK_MOTION[id];
        const curve = snapInsertionCurve(id, m)?.map((key) => ({ ...key, angle: PEAK[id] }));
        return {
            id, name, parentId, polygon, hinge: line, foldAngle: 90, side, stackLayer: m.stackLayer, foldStage: [m.foldStage[0], m.foldStage[1]],
            ...('stackFade' in m ? { stackFade: [m.stackFade[0], m.stackFade[1]] as [number, number] } : {}), ...(curve ? { foldCurve: curve } : {}),
        };
    };
    const foldLine = (x0: number, x1: number, free = 0) => hinge(pt(x0 + half, D), pt(x1 - (free ? 0 : half), D));

    const same = { side: 'outside' as const };
    const taper = f.glue * Math.tan(f.glueAngle * DEG);
    // Thin paper has the dust flaps' creases level with the lid's: they lie a layer further in.
    const under = o < t ? { stackLayer: 1 } : {};
    const creaseIn = o ? snapBackCreaseIn(t) : 0;
    // The lid on the back stands beside side 1 alone: side 2's far edge is the sheet's end.
    const top: Panel[] = behind ? [
        { id: 'back', name: 'Back', polygon: [pt(0, 0), pt(L, 0), ...base(0, L)], hinge: post(x.side1, 0), parentId: 'side-1', foldAngle: 90, ...same },
        { id: 'side-1', name: 'Side 1', polygon: [...[...corner].reverse().map((q) => pt(L + q.x, o - q.y)), pt(x.front, o), ...base(L, x.front)], hinge: post(x.front, o), parentId: 'front', foldAngle: 90, ...same },
        { id: 'front', name: 'Front', polygon: [pt(left, o), pt(right, o), ...base(left, right)], foldAngle: 0, ...same },
        { id: 'side-2', name: 'Side 2', polygon: [pt(right, o), pt(end, o), ...base(right, end, true)], hinge: post(right, o), parentId: 'front', foldAngle: 90, ...same },
        { id: 'top-dust-1', name: 'Top Dust Flap 1', polygon: dust(W, f.dustGap).map((q) => pt(L + q.x, o - q.y)), hinge: hinge(pt(L + start, o), pt(x.front - f.dustGap, o)), parentId: 'side-1', foldAngle: 90, side: 'inside', ...under },
        { id: 'top-dust-2', name: 'Top Dust Flap 2', polygon: dust(W - trim, f.dustGap, false).map((q) => pt(end - q.x, o - q.y)), hinge: hinge(pt(right + f.dustGap, o), pt(end, o)), parentId: 'side-2', foldAngle: 90, side: 'inside', ...under },
    ] : [
        { id: 'back', name: 'Back', polygon: [pt(0, o), pt(L, o), ...base(0, L)], hinge: post(x.side1, o), parentId: 'side-1', foldAngle: 90, ...same },
        { id: 'side-1', name: 'Side 1', polygon: [pt(L, o), ...corner.map((q) => pt(x.front - q.x, o - q.y)), ...base(L, x.front)], hinge: post(x.front, 0), parentId: 'front', foldAngle: 90, ...same },
        { id: 'front', name: 'Front', polygon: [pt(left, 0), pt(right, 0), ...base(left, right)], foldAngle: 0, ...same },
        { id: 'side-2', name: 'Side 2', polygon: [...[...corner].reverse().map((q) => pt(right + q.x, o - q.y)), pt(end, o), ...base(right, end, true)], hinge: post(right, 0), parentId: 'front', foldAngle: 90, ...same },
        { id: 'top-dust-1', name: 'Top Dust Flap 1', polygon: dust(W, f.dustGap).map((q) => pt(right - L - q.x, o - q.y)), hinge: hinge(pt(L + f.dustGap, o), pt(x.front - start, o)), parentId: 'side-1', foldAngle: 90, side: 'inside', ...under, ...(creaseIn ? { hingeGaps: [hinge(pt(L + f.dustGap, o), pt(L + f.dustGap + creaseIn, o))] } : {}) },
        { id: 'top-dust-2', name: 'Top Dust Flap 2', polygon: dust(W - trim, 0).map((q) => pt(right + q.x, o - q.y)), hinge: hinge(pt(right + start, o), pt(end, o)), parentId: 'side-2', foldAngle: 90, side: 'inside', ...under },
    ];
    const panels: Panel[] = [
        ...top.slice(0, 4),
        { id: 'glue', name: 'Glue Flap', polygon: [pt(0, o), pt(-f.glue, o + taper), pt(-f.glue, foot - taper), pt(0, foot)], hinge: post(0, o), parentId: 'back', foldAngle: 90, side: 'inside' },
        ...top.slice(4),
        {
            id: 'top-lid', name: 'Top Lid', polygon: lid.map(onLid), hinge: hinge(onLid(pt(0, 0)), onLid(pt(L, 0))), parentId: lidOn, foldAngle: 90, ...same,
            slits: slits.map(([a, b]) => hinge(onLid(a), onLid(b))),
        },
        { id: 'top-tuck', name: 'Top Tuck Flap', polygon: tuck.map(onLid), hinge: hinge(onLid(pt(f.lock, crease)), onLid(pt(L - f.lock, crease))), parentId: 'top-lid', foldAngle: 90, foldFollow: 'tuck-insert', side: 'inside' },
        bottom('bottom-side-1', 'Bottom Flap Side 1', 'side-1', foldLine(L, x.front), at(L, [...hooked(half), ...[...downAt(W, -1)].reverse()]), 'inside'),
        bottom('bottom-side-2', 'Bottom Flap Side 2', 'side-2', foldLine(right, end, 1), at(right, [...downAt(0, 1), ...hooked(0).map((q) => pt(W - q.x, q.y)).reverse().map((q) => pt(q.x - (q.x > br + 1e-6 ? trim : 0), q.y))]), 'inside'),
        bottom('bottom-back', 'Bottom Flap Back (notch)', 'back', foldLine(0, L), at(0, back), 'outside'),
        bottom('bottom-front', 'Bottom Flap Front (tongue)', 'front', foldLine(left, right), at(left, trapezoid), 'outside'),
        ...teeth.map(([x0, x1], i): Panel => ({
            ...bottom('bottom-front-tab', `Bottom Flap Front Tab${i ? ` ${i + 1}` : ''}`, 'bottom-front', hinge(pt(left + x0, D + mid), pt(left + x1, D + mid)), at(left, tooth([x0, x1], i)), 'outside'),
            id: `bottom-front-tab${i ? `-${i + 1}` : ''}`, hingeKind: 'bend', faceOf: 'bottom-front', foldAngle: 0,
        })),
    ];
    for (const p of panels) {
        if (STAGES[p.id]) p.foldStage = [...STAGES[p.id]];
        if (signedArea(p.polygon) < 0) p.polygon.reverse();
    }
    guideTuckInsertion(panels, W);
    return panels;
}

export function generateSnapBackOpen(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const room = folderRoom(t);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const inside = D - room - f.dustOffset;
    return buildDielineResult(snapBackOpenPanels(params), {
        bleed: f.bleed,
        bleedGlue: true,
        sizes: {
            // As Pacdora's Info gives them: 120 × 60 × 160.5 mm inside, 121 × 61 × 162.5 mm outside at 0.5 mm.
            inner: size(L - room, W - room, inside),
            knife: size(L, W, D),
            outer: size(L - room + 2 * t, W - room + 2 * t, inside + 4 * t),
            foldOffset: round(f.dustOffset, 2),
        },
    });
}
