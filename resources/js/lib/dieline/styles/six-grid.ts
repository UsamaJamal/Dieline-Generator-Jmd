import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { resolveFlaps } from '../flaps';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { sixGrid204030Details, sixGrid204030Sizes } from './sixGrid204030Profile';
import { sampled, sixGridDrawing, sixGridFaces, type Score, type Seg } from './sixGrid204030Drawing';

/**
 * Six cell folding box with a handle, Pacdora dieline 204030 (304 × 204 × 130 mm Manufacture default, E-flute).
 *
 * One sheet: the two long floors fold in to the middle of the box and stand up as the divider down its length, the two
 * end floors fold in a third of the length and stand up as the dividers across it, slotted into the first. The end tops
 * fold in, the two lids come down on them with their handles standing face to face, and a hook from each end wall lies
 * over the lids, takes both handles in its groove and turns its head through their windows.
 *
 * Every line is drawn by rule from the size and the board (sixGrid204030Drawing).
 * See docs/pacdora-reverse-engineering/six-grid-204030.md.
 */

function ring(points: Pt[]) {
    const out = points.map((p) => pt(p.x, p.y)).filter((p, i, all) => i === 0 || distance(all[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}
const fmt = (v: number) => String(round(v));
const path = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');
const line = (segs: Seg[]) => path(sampled(segs));
const score = ([a, b, c, d]: Score) => path([pt(a, b), pt(c, d)]);

/** The order and about the share of each step on Pacdora's slider, looked at on E-flute at the default size (30 December 2026). */
const WALLS: [number, number] = [0, .16];
const END_DIVIDER: [number, number] = [.16, .24], END_FLOOR: [number, number] = [.2, .3];
const LONG_FLOOR: [number, number] = [.34, .5];
/** The two long dividers turn in 3 % of the slider apart: each reaches over the middle on its way, the page's do so together and cross. */
const LONG_DIVIDER: Record<string, [number, number]> = { 'divider-1': [.28, .34], 'divider-3': [.31, .37] };
const END_TOP: [number, number] = [.58, .7], LID: [number, number] = [.7, .84];
const HOOK: [number, number] = [.85, .94], HEAD: [number, number] = [.6, 1];

const smooth = ([a, b]: [number, number], p: number) => { const u = Math.max(0, Math.min(1, (p - a) / (b - a))); return u * u * (3 - 2 * u); };

/**
 * A long divider goes in through the slot between the two halves of each end floor. The page folds it square while its floor still hangs (seen
 * at 40 %), and square it would come up through the end floors beside the slot. Ours is folded past square, points at the slot while its floor
 * rises and is square again when the floor is shut. The two long dividers, coming from both sides, still cross each other in that slot. Once it reaches into the end
 * dividers' slots too, it leans half as far, so that it is off the middle of neither by much; what does not fit falls to those, inside the box.
 */
function longDividerFold(turnIn: [number, number], floor: number, height: number, cross: number, slot: number): Pick<Panel, 'foldStage' | 'foldCurve' | 'foldCurveEase'> {
    const at = (p: number) => {
        const turn = 90 * smooth(LONG_FLOOR, p) * Math.PI / 180, below = floor * Math.cos(turn), off = floor * (1 - Math.sin(turn));
        // How high its board stands over the floor where it crosses the end dividers.
        const high = Math.max(0, height - Math.hypot(below, off) - cross);
        const lean = below + high < 1e-6 ? 0 : Math.max(Math.atan2(2 * off, 2 * below + high), Math.atan2(Math.max(0, off - slot), below));
        return (180 - (turn + lean) * 180 / Math.PI) * smooth(turnIn, p);
    };
    return { foldStage: [0, 1], foldCurveEase: 'linear', foldCurve: Array.from({ length: 200 }, (_, i) => ({ at: smooth([0, 1], (i + 1) / 200), angle: at((i + 1) / 200) })) };
}

type Part = { id: string; name: string; parent?: string; angle?: number; stage?: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve'] };
const PARTS: Part[] = [
    { id: 'wall-1', name: 'Wall 1' },
    { id: 'wall-2', name: 'Wall 2', parent: 'wall-1', stage: WALLS },
    { id: 'wall-3', name: 'Wall 3', parent: 'wall-2', stage: WALLS },
    { id: 'wall-4', name: 'Wall 4', parent: 'wall-3', stage: WALLS },
    { id: 'glue', name: 'Glue Flap', parent: 'wall-1', stage: WALLS, side: 'inside' },
    ...[2, 4].flatMap((n): Part[] => [
        { id: `floor-${n}`, name: `End Floor ${n}`, parent: `wall-${n}`, stage: END_FLOOR },
        { id: `divider-${n}`, name: `End Divider ${n}`, parent: `floor-${n}`, stage: END_DIVIDER },
        { id: `divider-tab-${n}`, name: `End Divider Tab ${n}`, parent: `divider-${n}`, stage: END_DIVIDER },
        { id: `end-top-${n}`, name: `End Top ${n}`, parent: `wall-${n}`, stage: END_TOP },
        // The hook stays in line with its wall and bends two boards above it, over the end top and the lids.
        { id: `hook-${n}`, name: `Hook ${n} Foot`, parent: `wall-${n}`, angle: 0, stage: HOOK },
        { id: `hook-top-${n}`, name: `Hook ${n}`, parent: `hook-${n}`, stage: HOOK },
        // Its head is bent up before the lids close, so the hook comes down beside the handles, then turns flat through their windows once the hook is down.
        { id: `hook-head-${n}`, name: `Hook ${n} Head`, parent: `hook-top-${n}`, angle: 0, stage: HEAD, curve: [{ at: .25, angle: -90 }, { at: .96, angle: -90 }, { at: 1, angle: 0 }] },
    ]),
    ...[1, 3].flatMap((n): Part[] => [
        { id: `floor-${n}`, name: `Long Floor ${n}`, parent: `wall-${n}`, stage: LONG_FLOOR },
        { id: `divider-${n}`, name: `Long Divider ${n}`, parent: `floor-${n}` },
        { id: `lid-${n}`, name: `Lid ${n}`, parent: `wall-${n}`, stage: LID },
        // The handles stay upright while their lids come down.
        { id: `handle-${n}`, name: `Handle ${n}`, parent: `lid-${n}`, angle: -90, stage: LID },
    ]),
];

export function generateSixGrid(params: BoxParams): DielineResult {
    const { L, W, H, own, board, rules } = sixGrid204030Details(params);
    const f = resolveFlaps(params);
    const d = sixGridDrawing(L, W, H, board, rules);
    const { faces, hinges } = sixGridFaces(d, board);
    const panels = PARTS.filter((part) => faces[part.id]).map((part): Panel => {
        const panel: Panel = { id: part.id, name: part.name, polygon: ring(faces[part.id]), foldAngle: part.parent ? part.angle ?? 90 : 0, side: part.side ?? 'outside' };
        if (part.parent) {
            const [a, b, x, y] = hinges[part.id];
            Object.assign(panel, { parentId: part.parent, foldStage: part.stage, hinge: { a: pt(a, b), b: pt(x, y) } });
        }
        if (part.curve) panel.foldCurve = part.curve;
        if (LONG_DIVIDER[part.id]) {
            const crease = hinges[part.id][1], foot = hinges[part.parent!][1];
            Object.assign(panel, longDividerFold(LONG_DIVIDER[part.id], crease - foot, Math.max(...panel.polygon.map((p) => p.y)) - crease, rules.cross, board.relief));
        }
        return panel;
    });
    const { cut } = d;
    const closed = [cut.outline, ...cut.windows, ...cut.holes, ...cut.floorSlots, ...cut.wallSlots, ...cut.hooks.map((h) => h.groove)];
    const open = [...cut.grips, ...cut.endHoles, ...cut.hooks.flatMap((h) => [h.tr, h.neck])];
    return {
        panels,
        cutPath: [polygonsToPath(closed.map((s) => ring(sampled(s)))), ...open.map(line)].join(' '),
        creasePaths: d.scores.map(score),
        safePath: polygonsToPath(offset(panels.map((p) => p.polygon), -SAFE_MM)),
        bleed: f.bleed, bleedPath: f.bleed > 0 ? polygonsToPath(d.printEdge(f.bleed)) : '', dxfBleed: f.bleed > 0,
        overallSize: { width: d.width, height: d.height },
        sizes: sixGrid204030Sizes(L, W, H, board.t, own),
        // Pacdora writes the sheet's height down to the long dividers; on a long box the end dividers reach further
        // (527 beside a cut of 557.5 at 400 x 204 x 130, 30 December 2026).
        ...(d.height > d.y.yBL + 1e-6 ? { editorHeight: { mm: d.y.yBL, labelMm: d.y.yBL, anchor: 'top-left' as const } } : {}),
    };
}
