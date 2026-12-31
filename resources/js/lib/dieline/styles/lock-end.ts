import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { resolveFlaps } from '../flaps';
import { distance, offset, polygonsToPath, pt, round, signedArea, union } from '../geometry';
import { SAFE_MM } from '../result';
import { LOCK_END_KEYS, lockEnd203010Details, lockEnd203010Sizes } from './lockEnd203010Profile';
import { lockEndDrawing, lockEndFaces, sampled, type LockEndPart, type LockEndRules, type Score, type Seg } from './lockEnd203010Drawing';

/**
 * Lock-end carton with a lid, Pacdora dieline 203010 (322 × 204 × 102 mm Manufacture default, B-flute).
 *
 * Two loose pieces on one sheet. The base: the long walls stand up and turn their ears in, the short walls roll over the
 * ears and their tabs snap into the slots at the floor's edge. The lid the other way round: the short walls carry the
 * ears and the long walls roll over them, ending in a tongue under the lid's top. The lid goes over the base.
 *
 * Every line is drawn by rule from the size and the board (lockEnd203010Drawing).
 * See docs/pacdora-reverse-engineering/lock-end-203010.md.
 */

function ring(points: Pt[]) {
    const out = points.map((p) => pt(p.x, p.y)).filter((p, i, all) => i === 0 || distance(all[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}
const fmt = (v: number) => String(round(v));
const path = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');
const at = (points: Pt[], dx: number, dy: number) => points.map((p) => pt(p.x + dx, p.y + dy));

type Fold = { stage: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve'] };
const EARED: Fold = { stage: [0, .2] }, EAR: Fold = { stage: [.2, .4], side: 'inside' }, ROLLED: Fold = { stage: [.4, .6] };
/** The inner wall hangs straight down before the rim has finished its turn, so that its tabs go down into their slots. */
const RIM: Fold = { stage: [.6, 1], curve: [{ at: .6, angle: 70 }, { at: 1, angle: 90 }] };
const INNER: Fold = { stage: [.6, 1], side: 'inside', curve: [{ at: .6, angle: 110 }, { at: 1, angle: 90 }] };

const SIDES = [['left', 'Left'], ['right', 'Right']] as const, ENDS = [['back', 'Back'], ['front', 'Front']] as const;
type Part = { id: string; name: string; part: LockEndPart; parent?: string; fold?: Fold };
/** Each piece's walls: `eared` ones carry the ears, `rolled` ones go over them. */
const tray = (part: LockEndPart, Part: string, eared: typeof SIDES | typeof ENDS, rolled: typeof SIDES | typeof ENDS): Part[] => [
    { id: part, name: `${Part} ${part === 'base' ? 'Floor' : 'Top'}`, part },
    ...eared.flatMap(([a, A]): Part[] => [
        { id: `${part}-${a}`, name: `${Part} ${A} Wall`, part, parent: part, fold: EARED },
        ...rolled.map(([b, B]): Part => ({ id: `${part}-ear-${a}-${b}`, name: `${Part} ${A} ${B} Ear`, part, parent: `${part}-${a}`, fold: EAR })),
    ]),
    ...rolled.flatMap(([a, A]): Part[] => [
        { id: `${part}-${a}`, name: `${Part} ${A} Wall`, part, parent: part, fold: ROLLED },
        { id: `${part}-rim-${a}`, name: `${Part} ${A} Rim`, part, parent: `${part}-${a}`, fold: RIM },
        { id: `${part}-inner-${a}`, name: `${Part} ${A} Inner Wall`, part, parent: `${part}-rim-${a}`, fold: INNER },
    ]),
];
const PARTS: Part[] = [...tray('base', 'Base', ENDS, SIDES), ...tray('lid', 'Lid', SIDES, ENDS)];

export function generateLockEnd(params: BoxParams): DielineResult {
    const { L, W, H, own, board } = lockEnd203010Details(params);
    const f = resolveFlaps(params);
    const rules = Object.fromEntries(Object.entries(LOCK_END_KEYS).map(([rule, key]) => [rule, f[key]])) as LockEndRules;
    const d = lockEndDrawing(L, W, H, board, rules);
    const { faces, hinges } = lockEndFaces(d);
    const panels = PARTS.filter((p) => faces[p.id]).map((p): Panel => {
        const panel: Panel = { id: p.id, name: p.name, polygon: ring(faces[p.id]), foldAngle: 0, side: p.fold?.side ?? 'outside', part: p.part };
        if (!p.parent) return panel;
        // Thin board has no strip over the rim: its inner wall folds right back on the wall.
        const direct = board.thin && p.parent.includes('-rim-');
        const [a, b, x, y] = hinges[p.id];
        return { ...panel, parentId: direct ? p.parent.replace('-rim-', '-') : p.parent, foldAngle: direct ? 180 : 90, foldStage: p.fold!.stage, ...(!direct && p.fold!.curve ? { foldCurve: p.fold!.curve } : {}), hinge: { a: pt(a, b), b: pt(x, y) } };
    });
    const print = f.bleed > 0 ? d.printEdge(f.bleed) : { base: [], lid: [] };
    // Two pieces set so close that their print edges meet have one edge round both, and what lies closed in between is printed too.
    const joined = f.bleed > 0 && rules.pieceGap <= 2 * f.bleed ? union([...print.base, ...print.lid]) : [];
    const sheetPrint = joined.length ? joined.filter((ring) => signedArea(ring) > 0) : [...print.base, ...print.lid];
    const cuts: Record<LockEndPart, Pt[][]> = { base: [ring(sampled(d.outline.base))], lid: [ring(sampled(d.outline.lid))] };
    // Thin board: a slot is cut on three sides, the tab's room folds away with the wall.
    const slots = d.slotCuts.map((s: Seg[]) => sampled(s));
    const cutOf = (part: LockEndPart, dx = 0, dy = 0) => [
        polygonsToPath([...cuts[part], ...(part === 'base' && !board.thin ? slots.map(ring) : [])].map((p) => at(p, dx, dy))),
        ...(part === 'base' && board.thin ? slots.map((p) => path(at(p, dx, dy))) : []),
    ].join(' ');
    const creases = (part: LockEndPart, dx = 0, dy = 0) => d.scores[part].map(([a, b, x, y]: Score) => path(at([pt(a, b), pt(x, y)], dx, dy)));
    /** One piece's lines alone, from its own top left corner: what its own print file is drawn from. */
    const piece = (part: LockEndPart) => {
        const dx = -Math.min(...cuts[part][0].map((p) => p.x)), dy = -Math.min(...cuts[part][0].map((p) => p.y));
        return { cutPath: cutOf(part, dx, dy), creasePaths: creases(part, dx, dy), bleedPath: print[part].length ? polygonsToPath(print[part].map((p) => at(p, dx, dy))) : '' };
    };
    return {
        panels,
        cutPath: `${cutOf('base')} ${cutOf('lid')}`,
        creasePaths: [...creases('base'), ...creases('lid')],
        safePath: polygonsToPath(offset(panels.map((p) => p.polygon), -SAFE_MM)),
        bleed: f.bleed, bleedPath: polygonsToPath(sheetPrint), dxfBleed: f.bleed > 0,
        overallSize: { width: d.width, height: d.height },
        sizes: lockEnd203010Sizes(L, W, H, own, board),
        parts: ['lid', 'base'],
        partPaths: { base: piece('base'), lid: piece('lid') },
        combinedSheet: true,
    };
}
