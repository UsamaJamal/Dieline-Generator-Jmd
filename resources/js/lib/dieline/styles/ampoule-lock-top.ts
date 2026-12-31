import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { hinge } from './parts';
import { flapsChanged, resolveFlaps } from '../flaps';
import { ampouleLockTopWith } from './ampouleLockTop10201801Flaps';
import { ampouleLockTop10201801Details, ampouleLockTop10201801Sizes } from './ampouleLockTop10201801Profile';
import { ampouleLockTopDrawing, type AmpouleLockTopDrawing as Drawing } from './ampouleLockTopDrawing';

/**
 * Easy lock-top tuck end ampoule box, Pacdora dieline 10201801 (50 × 50 × 70 mm Manufacture default).
 *
 *          [tongue]
 *          [lid   ] [dust ]         [dust ]
 *   [glue] [front ] [side ] [back ] [side ]
 *          [lock  ] [hook ] [lock ] [hook ]
 *
 * A tuck end tube with a snap lock bottom. The lid on the front goes over the dust flaps and its tongue down behind the
 * back wall, where the round tab cut in that wall's top edge snaps into the tongue's slot.
 *
 * Every line is drawn by rule from the size and the board (ampouleLockTopRules, ampouleLockTopDrawing).
 * See docs/pacdora-reverse-engineering/ampoule-lock-top-10201801.md.
 */

function ring(points: Pt[]) {
    const out = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');

/** The safe line's rounds need no more than this, mm: its time grows with the cube of a face's points. */
const SAFE_WITHIN = 0.05;

/** The points of a face that its shape needs, to SAFE_WITHIN (as on 11208301). */
function thinned(face: Pt[]): Pt[] {
    const kept = (from: number, to: number): Pt[] => {
        const a = face[from], b = face[to % face.length], dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy);
        let far = SAFE_WITHIN, at = 0;
        for (let i = from + 1; i < to; i++) {
            const q = face[i], off = long < 1e-9 ? Math.hypot(q.x - a.x, q.y - a.y) : Math.abs(dx * (q.y - a.y) - dy * (q.x - a.x)) / long;
            if (off > far) [far, at] = [off, i];
        }
        return at ? [...kept(from, at), ...kept(at, to)] : [a];
    };
    const middle = Math.floor(face.length / 2);
    return face.length < 8 ? face : [...kept(0, middle), ...kept(middle, face.length)];
}

/**
 * Fold progress in the order of Pacdora's own 3D (its slider at 0, 6, 28, 50, 72, 85 and 100 %, 31 December 2026): the tube, shut at a
 * quarter; the bottom (side flaps, the front's eared flap, the back's tongue), of which only the last still hangs at a half; at 72 % the
 * bottom is shut and the top stands. At 85 % the dust flaps are down and the tongue is bent square on the upright lid, which shuts last.
 * The turns within those steps, and the tongue's give along the back wall, are ours.
 */
const GLUE: [number, number] = [0, 0.18];
const WALLS: [number, number] = [0, 0.25];
const HOOKS: [number, number] = [0.25, 0.38];
const LOCK_FRONT: [number, number] = [0.36, 0.5];
const LOCK_BACK: [number, number] = [0.5, 0.7];
const DUST: [number, number] = [0.72, 0.8];
const TONGUE: [number, number] = [0.8, 0.86];
const LID: [number, number] = [0.86, 1];

type Part = { id: keyof Drawing['faces']; name: string; score?: keyof Drawing['scores']; parent?: string; stage?: [number, number]; side?: Panel['side']; follow?: Panel['foldFollow'] };

const PARTS: Part[] = [
    // The front, beside the glue flap, stands still and faces the viewer.
    { id: 'front', name: 'Front' },
    { id: 'glue', name: 'Glue Flap', score: 'glue', parent: 'front', stage: GLUE, side: 'inside' },
    { id: 'side-1', name: 'Side 1', score: 'wall-1-2', parent: 'front', stage: WALLS },
    { id: 'back', name: 'Back', score: 'wall-2-3', parent: 'side-1', stage: WALLS },
    { id: 'side-2', name: 'Side 2', score: 'wall-3-4', parent: 'back', stage: WALLS },
    { id: 'bottom-side-1', name: 'Bottom Side Flap 1', score: 'bottom-side-1', parent: 'side-1', stage: HOOKS },
    { id: 'bottom-side-2', name: 'Bottom Side Flap 2', score: 'bottom-side-2', parent: 'side-2', stage: HOOKS },
    { id: 'bottom-front', name: 'Bottom Lock Flap', score: 'bottom-front', parent: 'front', stage: LOCK_FRONT },
    { id: 'bottom-back', name: 'Bottom Lock Tongue', score: 'bottom-back', parent: 'back', stage: LOCK_BACK },
    { id: 'dust-1', name: 'Dust Flap 1', score: 'dust-1', parent: 'side-1', stage: DUST },
    { id: 'dust-2', name: 'Dust Flap 2', score: 'dust-2', parent: 'side-2', stage: DUST },
    { id: 'lid', name: 'Lid', score: 'lid', parent: 'front', stage: LID },
    { id: 'tongue', name: 'Tuck Tongue', score: 'tongue', parent: 'lid', stage: TONGUE, follow: 'tuck-insert' },
];

function sheet(d: Drawing, bleed: number, caliper: number, press: 'own' | 'longer' | 'none'): DielineResult {
    const face = (id: keyof Drawing['faces']) => ring(d.faces[id].map(p => pt(p.x, p.y)));
    const score = (id: keyof Drawing['scores']) => {
        const [x, y, u, v] = d.scores[id];
        return hinge(pt(x, y), pt(u, v));
    };
    const panels = PARTS.map((part): Panel => {
        const panel: Panel = { id: part.id, name: part.name, polygon: face(part.id), foldAngle: part.parent ? 90 : 0, side: part.side ?? 'outside' };
        if (part.parent) panel.parentId = part.parent;
        if (part.stage) panel.foldStage = part.stage;
        if (part.follow) panel.foldFollow = part.follow;
        if (part.score) panel.hinge = score(part.score);
        return panel;
    });
    // The tongue goes in along the back wall's own face, clear of the dust flaps, and seats as the lid shuts.
    const gap = Math.abs(d.scores['wall-2-3'][0] - d.scores['wall-1-2'][0]) - Math.abs(d.scores.lid[1] - d.scores.tongue[1]);
    if (gap > 1e-7) Object.assign(panels.find(p => p.id === 'tongue')!, { tuckInsertionClearance: gap, tuckInsertionRelease: 0.01 });
    // On thin board a tongue long for the box's width cannot turn in past square dust flaps: it presses them down while it passes, and
    // they come back up under the lid. Our own fold, by the clash checker; nothing of it is left when the box is shut.
    const width = Math.abs(d.scores['wall-2-3'][0] - d.scores['wall-1-2'][0]), long = Math.abs(Math.min(...d.faces.tongue.map(p => p.y)) - d.scores.tongue[1]) / width;
    // Longer than the box is wide it cannot be bent square first: it turns with the lid from the start.
    if (long > 1) Object.assign(panels.find(p => p.id === 'tongue')!, { foldFollow: 'tuck', foldStage: LID });
    // A tongue typed longer than the box's own needs them against the walls on any board, until the lid is all but shut.
    // Dust flaps typed longer than the box is high would go through its bottom.
    const longer = press === 'longer';
    if (longer || (press === 'own' && caliper <= 1 + 1e-9 && long > 0.25)) {
        const down = longer ? 88 : Math.min(80, 38 + 53 * Math.max(0, long - 0.42));
        for (const p of panels) if (p.parentId && p.id.startsWith('dust-')) p.foldBiasCurve = { from: LID[0], offsets: [0, ...Array<number>(longer ? 11 : 5).fill(down), 0] };
    }
    const faces = panels.map(p => p.polygon);
    return {
        panels,
        cutPath: [polygonsToPath(d.cut), ...d.openCut.map(openPath)].join(' '),
        creasePaths: Object.keys(d.scores).map(id => {
            const { a, b } = score(id as keyof Drawing['scores']);
            return openPath([a, b]);
        }),
        safePath: polygonsToPath(offset(faces.map(thinned), -SAFE_MM)), bleed, bleedPath: bleed <= 0 ? '' : polygonsToPath([d.printEdge(bleed)]), dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
    };
}

export function generateAmpouleLockTop(params: BoxParams): DielineResult {
    const { L, W, H, own, board, rules } = ampouleLockTop10201801Details(params);
    // A size the customer has set in the Details panel replaces the rule's, and moves the ones it limits with it.
    const f = flapsChanged(params) ? resolveFlaps(params) : null, { stock, mine } = f ? ampouleLockTopWith(L, W, board, rules, f) : { stock: board, mine: rules };
    const drawing = ampouleLockTopDrawing(L, W, H, stock, mine);
    return { ...sheet(drawing, f?.bleed ?? board.bleedMm, stock.t, mine.dust > rules.dust + 1e-6 && mine.dust >= H - stock.t ? 'none' : mine.tongue > rules.tongue + 1e-6 ? 'longer' : 'own'), sizes: ampouleLockTop10201801Sizes(L, W, H, board, own, params.measuredEditorStock, params.typedThickness) };
}
