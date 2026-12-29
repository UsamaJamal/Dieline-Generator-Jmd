import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { folderRoom, snapBackBoard, snapBackCreaseIn } from '../flapSpecs';
import { snapTongues } from '../pacdoraSteps';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { SNAP_LOCK_MOTION, snapInsertionCurve } from './options';
import { dims, fillet, hinge } from './parts';
import { guideTuckInsertion } from './tuck';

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
export function snapBackOpenPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const { trim, room } = snapBackBoard(t);
    const o = f.dustOffset;
    const x = { side1: L, front: L + W, side2: 2 * L + W };
    const end = x.side2 + W - trim;

    /* Lid and tuck. The shoulders are a cut; the crease between them lies a little below. */
    const crease = -W + f.lockOffset;
    const [left, right] = [x.front, x.side2];
    const nick = f.lockRadius;
    const lock = nick > 0.01
        ? [pt(f.lock, crease), ...arcPoints(pt(f.lock - nick, -W + nick), nick, 0, -Math.PI / 2, 10)]
        : [pt(f.lock, crease), pt(f.lock, -W)];
    const mirrorLid = (q: Pt) => pt(L - q.x, q.y);
    const onLid = (q: Pt) => pt(left + q.x, q.y);
    const shoulder = [pt(0, -W), pt(f.tuckGap, -W), ...[...lock].reverse()];
    const lid = [pt(0, 0), ...shoulder, ...shoulder.map(mirrorLid).reverse(), pt(L, 0)].map(onLid);
    const rise = f.tuck - f.lockOffset;
    const inset = f.tuckGap + rise * Math.tan(f.tuckAngle * DEG);
    const tuckTop = fillet([pt(f.tuckGap, -W), pt(inset, -W - rise), pt(L / 2, -W - rise)], 1, f.tuckRadius, 24, 0.95).slice(0, -1);
    const tuck = [...lock, ...tuckTop, ...tuckTop.map(mirrorLid).reverse(), ...lock.map(mirrorLid).reverse()].map(onLid);

    /*
     * A dust flap: `u` from its side beside the lid, `v` up from its crease. A round cut at the lid's corner bites
     * into the wall below; the flap's edge leaves it at a tangent.
     */
    const r = f.dustRelief;
    const biteEnd = r ? -Math.asin(Math.min(1, o / r)) : 0;
    const bite = (from: number, to: number, n: number) => arcPoints(pt(r, o), r, from, to, n);
    const start = r ? bite(biteEnd, biteEnd, 2)[0].x : 0;
    const dust = (width: number, gap: number): Pt[] => {
        const foot = pt(f.dustLidGap, f.dustLidFoot);
        const away = Math.hypot(foot.x - r, foot.y - o);
        const touch = r && away > r ? Math.max(biteEnd, Math.atan2(foot.y - o, foot.x - r) - Math.acos(r / away)) : biteEnd;
        const shoulderX = width - gap - f.dustShoulderWidth;
        const shoulderY = f.dustFoot + f.dustShoulderHeight;
        const line = [
            foot, pt(f.dustLidTop, f.dust), pt(shoulderX - (f.dust - shoulderY) * Math.tan(f.dustAngle * DEG), f.dust),
            pt(shoulderX, shoulderY), pt(width - gap, f.dustFoot), pt(width - gap, 0),
        ];
        return [...(r ? bite(biteEnd, touch, 6) : [pt(0, 0)]), ...fillet(line, 2, f.dustRadius, 24, 0.95)];
    };
    /** The wall's top corner beside the lid, from the dust flap's crease round the cut to the post. */
    const corner = r ? bite(biteEnd, -Math.PI, 20) : [pt(0, 0)];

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
    const panels: Panel[] = [
        { id: 'back', name: 'Back', polygon: [pt(0, o), pt(L, o), ...base(0, L)], hinge: post(x.side1, o), parentId: 'side-1', foldAngle: 90, ...same },
        { id: 'side-1', name: 'Side 1', polygon: [pt(L, o), ...corner.map((q) => pt(x.front - q.x, o - q.y)), ...base(L, x.front)], hinge: post(x.front, 0), parentId: 'front', foldAngle: 90, ...same },
        { id: 'front', name: 'Front', polygon: [pt(left, 0), pt(right, 0), ...base(left, right)], foldAngle: 0, ...same },
        { id: 'side-2', name: 'Side 2', polygon: [...[...corner].reverse().map((q) => pt(right + q.x, o - q.y)), pt(end, o), ...base(right, end, true)], hinge: post(right, 0), parentId: 'front', foldAngle: 90, ...same },
        { id: 'glue', name: 'Glue Flap', polygon: [pt(0, o), pt(-f.glue, o + taper), pt(-f.glue, foot - taper), pt(0, foot)], hinge: post(0, o), parentId: 'back', foldAngle: 90, side: 'inside' },
        { id: 'top-dust-1', name: 'Top Dust Flap 1', polygon: dust(W, f.dustGap).map((q) => pt(right - L - q.x, o - q.y)), hinge: hinge(pt(L + f.dustGap, o), pt(x.front - start, o)), parentId: 'side-1', foldAngle: 90, side: 'inside', ...under, ...(creaseIn ? { hingeGaps: [hinge(pt(L + f.dustGap, o), pt(L + f.dustGap + creaseIn, o))] } : {}) },
        { id: 'top-dust-2', name: 'Top Dust Flap 2', polygon: dust(W - trim, 0).map((q) => pt(right + q.x, o - q.y)), hinge: hinge(pt(right + start, o), pt(end, o)), parentId: 'side-2', foldAngle: 90, side: 'inside', ...under },
        {
            id: 'top-lid', name: 'Top Lid', polygon: lid, hinge: hinge(pt(left, 0), pt(right, 0)), parentId: 'front', foldAngle: 90, ...same,
            slits: [f.lock, L - f.lock].map((u) => hinge(pt(left + u, crease), pt(left + u, crease + f.lockNotch))),
        },
        { id: 'top-tuck', name: 'Top Tuck Flap', polygon: tuck, hinge: hinge(pt(left + f.lock, crease), pt(right - f.lock, crease)), parentId: 'top-lid', foldAngle: 90, foldFollow: 'tuck-insert', side: 'inside' },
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
