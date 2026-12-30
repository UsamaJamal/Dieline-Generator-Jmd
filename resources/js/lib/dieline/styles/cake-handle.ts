import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { bounds, distance, offset, polygonsToPath, pt, segmentToPath, signedArea, toMm } from '../geometry';
import { printEdge } from '../printEdge';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { cakeHandle11208301Board, cakeHandle11208301Row } from './cakeHandle11208301Profile';
import { cakeHandleDrawing, type CakeHandleDrawing as Drawing } from './cakeHandleDrawing';
import { dims, hinge } from './parts';

/**
 * Cake box with handle, Pacdora dieline 11208301 (150 × 150 × 151 mm Manufacture default).
 *
 *            flap 1    handle 2    flap 3    handle 4     the tall flaps have a slot for both handles
 *   [glue]  [wall 1]   [wall 2]   [wall 3]   [wall 4]
 *            lock 1    dust 2      lock 3    dust 4       crash lock bottom
 *
 * Walls 1 and 3 carry the tall slotted closing flaps and the bottom flaps with a diagonal glue tab.
 * Walls 2 and 4 carry the half flaps whose arched handles stand up through those slots.
 *
 * At the Manufacture default every layer comes from the recorded editor drawing of the selected
 * stock: the cut, crease and bleed lines are Pacdora's own, not derived from the panels. Any other
 * size or caliper is drawn by the same construction from its measurements (cakeHandleDrawing).
 * See docs/pacdora-reverse-engineering/cake-handle-11208301.md.
 */

/** A 56 mm handle arc stays within 0.002 mm of its chords at this sampling. */
const ARC_SEGMENTS = 384;
const parse = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: ARC_SEGMENTS });

function ring(points: Pt[]) {
    const out = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

/**
 * Wall 2 stays put. Fold progress: walls, bottom, the two handle flaps, then the slotted flaps over them.
 * The bottom goes dust flaps first, then one lock flap after the other: they reach past the middle.
 */
const WALLS: [number, number] = [0, .25];
const DUST: [number, number] = [.25, .33];
const LOCK_1: [number, number] = [.33, .42];
const LOCK_3: [number, number] = [.42, .5];
const HANDLES: [number, number] = [.5, .75];
const CLOSE: [number, number] = [.75, 1];

type Part = {
    id: string; name: string; face: number; score?: number; second?: number; parent?: string;
    angle?: number; stage?: [number, number]; side?: Panel['side']; slot?: number;
};

// Face, score and cut indices are positions in the editor drawing's own layers.
const PARTS: Part[] = [
    { id: 'wall-2', name: 'Wall 2', face: 5 },
    { id: 'wall-1', name: 'Wall 1', face: 0, score: 1, parent: 'wall-2', stage: WALLS },
    { id: 'wall-3', name: 'Wall 3', face: 8, score: 6, parent: 'wall-2', stage: WALLS },
    { id: 'wall-4', name: 'Wall 4', face: 12, score: 11, parent: 'wall-3', stage: WALLS },
    { id: 'glue', name: 'Glue Flap', face: 1, score: 3, parent: 'wall-1', stage: WALLS, side: 'inside' },
    { id: 'bottom-2', name: 'Bottom Dust Flap 2', face: 15, score: 7, parent: 'wall-2', stage: DUST },
    { id: 'bottom-4', name: 'Bottom Dust Flap 4', face: 16, score: 15, parent: 'wall-4', stage: DUST },
    { id: 'bottom-1', name: 'Bottom Lock Flap 1', face: 3, score: 2, parent: 'wall-1', stage: LOCK_1 },
    { id: 'bottom-1-tab', name: 'Bottom Glue Tab 1', face: 4, score: 4, parent: 'bottom-1', angle: 0, stage: LOCK_1 },
    { id: 'bottom-3', name: 'Bottom Lock Flap 3', face: 10, score: 12, parent: 'wall-3', stage: LOCK_3 },
    { id: 'bottom-3-tab', name: 'Bottom Glue Tab 3', face: 11, score: 13, parent: 'bottom-3', angle: 0, stage: LOCK_3 },
    { id: 'top-2', name: 'Handle Flap 2', face: 6, score: 5, parent: 'wall-2', stage: HANDLES },
    { id: 'handle-2', name: 'Handle 2', face: 7, score: 8, second: 9, parent: 'top-2', angle: -90, stage: HANDLES },
    { id: 'top-4', name: 'Handle Flap 4', face: 13, score: 14, parent: 'wall-4', stage: HANDLES },
    { id: 'handle-4', name: 'Handle 4', face: 14, score: 16, second: 17, parent: 'top-4', angle: -90, stage: HANDLES },
    { id: 'top-1', name: 'Slotted Flap 1', face: 2, score: 0, parent: 'wall-1', stage: CLOSE, slot: 1 },
    { id: 'top-3', name: 'Slotted Flap 3', face: 9, score: 10, parent: 'wall-3', stage: CLOSE, slot: 2 },
];

/** `left`: how far a lock hook reaches out past the glue flap's edge, which is where the drawing's own x starts. */
type Layers = { faces: Pt[][]; cuts: Pt[][]; bleed: Pt[][]; safePath: () => string; left: number; width: number; height: number };
const sampled = new WeakMap<Drawing, Layers>();

/** A recorded outline without its glue flap: it ends with the flap's corner, side and top and the way back to the start. */
const cakeHandleOutline = (cut: string) => cut.slice(0, cut.lastIndexOf('Q')) + ' Z';

/** Works a value out when it is first asked for, once. */
function once<T>(make: () => T) {
    let made: { value: T } | undefined;
    return () => (made ??= { value: make() }).value;
}

/** How far (mm) the face the safe line is worked out from may run off the real one: the line itself is only a guide. */
const SAFE_WITHIN = 0.05;

/** The points of a face that its shape needs, to SAFE_WITHIN: its rounds are drawn with hundreds, and the inset's time grows with their cube. */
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
    const half = Math.floor(face.length / 2);
    return face.length < 8 ? face : [...kept(0, half), ...kept(half, face.length)];
}

function layers(d: Drawing): Layers {
    let hit = sampled.get(d);
    if (!hit) {
        const drawn = d.cut.map(cut => ring(parse(cut)[0].pts));
        // The sheet starts at its leftmost cut: on a wall narrower than its lock flap that is the hook, not the glue flap.
        const left = Math.max(0, -bounds(drawn).minX);
        const placed = (points: Pt[]) => (left ? points.map(p => pt(p.x + left, p.y)) : points);
        const faces = d.faces.map(face => placed(ring(parse(face)[0].pts)));
        const cuts = drawn.map(placed);
        // The editor draws its bleed in a frame shifted by the bleed width.
        const bleed = d.bleed ? parse(d.bleed).map(path => ring(path.pts.map(p => pt(p.x - d.bleedMm, p.y - d.bleedMm)))) : [];
        const { width, height } = bounds(cuts);
        hit = { faces, cuts, bleed, safePath: once(() => polygonsToPath(offset(faces.map(thinned), -SAFE_MM))), left, width, height };
        sampled.set(d, hit);
    }
    return hit;
}

function measuredSheet(d: Drawing, bleed: number): DielineResult {
    const { faces, cuts, bleed: recorded, safePath, left, width, height } = layers(d);
    const copy = (points: Pt[]) => points.map(p => pt(p.x, p.y));
    const score = (i: number) => {
        const [x, y, u, v] = d.scores[i];
        return hinge(pt(x + left, y), pt(u + left, v));
    };
    const panels = PARTS.map((part): Panel => {
        const panel: Panel = {
            id: part.id, name: part.name, polygon: copy(faces[part.face]),
            foldAngle: part.parent ? part.angle ?? 90 : 0, side: part.side ?? 'outside',
        };
        if (part.parent) panel.parentId = part.parent;
        if (part.stage) panel.foldStage = part.stage;
        if (part.score !== undefined) {
            panel.hinge = score(part.score);
            // A handle is held by two short creases, one each side of its hand hole.
            if (part.second !== undefined) {
                const other = score(part.second);
                const ends = [panel.hinge.a, panel.hinge.b, other.a, other.b].sort((p, q) => p.x - q.x);
                panel.creases = [panel.hinge, other];
                panel.hinge = hinge(ends[0], ends[3]);
            }
        }
        if (part.slot !== undefined) panel.holes = [copy(cuts[part.slot])];
        return panel;
    });
    const bleedPath = once(() => bleed <= 0 ? ''
        : recorded.length && Math.abs(bleed - d.bleedMm) < 1e-9 ? polygonsToPath(recorded)
        // Any other follows the same cut: the glue flap carries no print.
        : polygonsToPath(printEdge(d.print ?? cakeHandleOutline(d.cut[0]), bleed).map(path => path.map(p => pt(p.x + left, p.y)))));
    const sheet: DielineResult = {
        panels, cutPath: polygonsToPath(cuts), creasePaths: d.scores.map((_, i) => segmentToPath(score(i))),
        safePath: '', bleed, bleedPath: '', dxfBleed: bleed > 0, overallSize: { width, height },
        // Pacdora's sheet label runs from the glue flap's edge to the last wall's and leaves a hook past it out
        // (415 beside a cut of 424 at 50 x 150 x 20.6 on F-flute, 30 December 2026).
        ...(left > 1e-6 ? { editorLeft: left, editorWidth: Number((width - left).toFixed(6)) } : {}),
    };
    // Offsetting the sampled faces is slow, so the safe and bleed lines are worked out when first read:
    // a range sweep reads cut and crease alone at a hundred sizes.
    return Object.defineProperties(sheet, {
        safePath: { enumerable: true, configurable: true, get: safePath },
        bleedPath: { enumerable: true, configurable: true, get: bleedPath },
    });
}

export function generateCakeHandle(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const drawing: Drawing = cakeHandle11208301Row(params) ?? cakeHandleDrawing(L, W, D, cakeHandle11208301Board(params));
    const set = params.flapSizes?.bleed;
    const bleed = set === undefined || set === null || !Number.isFinite(Number(set)) ? drawing.bleedMm : Math.max(0, toMm(Number(set), params.unit));
    return measuredSheet(drawing, bleed);
}
