import { Clipper, FillRule, Path64, Paths64 } from 'clipper2-js';
import type { BoxParams, DielineResult, FoldCurvePoint, Panel, Pt } from '@/types/design';
import { offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { gussetedPolygonTubeBoard, gussetedPolygonTubeOwnFlaps, gussetedPolygonTubeSizes } from './gussetedPolygonTube181230Profile';
import { gussetedPolygonTubeDrawing, triangleFloorPointed, type GussetedPolygonTubeDrawing } from './gussetedPolygonTubeDrawing';
import { dims, hinge } from './parts';

/**
 * Gusseted polygonal tube box with integrated lid, Pacdora dieline 181230 (60 x 200 mm Manufacture default, five sides,
 * 350 g white paperboard).
 *
 * One sheet: the walls of a regular prism in a row. The floor hangs on the middle wall and is glued on the dust flaps of
 * the others. Above the walls the board runs on as far as the middle of the lid: closed, each wall's share lies flat with
 * its corner on the middle and the spare board between two of them is folded away as a pleat, like a closed milk carton's.
 *
 * Every line is drawn by rule from the size and the board (gussetedPolygonTubeDrawing).
 * See docs/pacdora-reverse-engineering/gusseted-polygon-tube-181230.md.
 */

/** In Pacdora's order (its 3D stopped at eight places on 30 December 2026): dust flaps, walls, floor, lid. */
export const POLYGON_TUBE_STEPS = {
    dust: [0, 0.3] as [number, number],
    walls: [0.3, 0.66] as [number, number],
    floor: [0.66, 0.84] as [number, number],
    lid: [0.84, 1] as [number, number],
};
/** The share of the lid's fold over which it closes with its pleats standing up; then they lie down. */
const PLEATS_UP = 0.75;
/** How far (degrees) a pleat's upper and lower layer stay off the lid when shut, so that no two faces share a plane. */
const PLEAT_REST = { upper: 3, lower: 2 };

type V3 = [number, number, number];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a: V3, ka: number, b: V3, kb: number): V3 => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => mix(a, 1 / Math.hypot(...a), a, 0);
const degrees = (v: number) => (v * 180) / Math.PI;
const smooth = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
const unsmooth = (v: number) => 0.5 - Math.sin(Math.asin(1 - 2 * v) / 3);

/**
 * The pleat at a corner while the two lid faces beside it stand at `lidDeg` (0 upright, 90 flat) and the walls at
 * `2 * half`: how far its upper half bends on the lid face before the corner, its lower half on the one after it and the
 * lid's glue flap on the lower half (degrees; positive is into the box). Its outer edge stays whole and stands outwards.
 */
export function pleatFold(half: number, lidDeg: number): { upper: number; lower: number; glue: number } {
    const th = (lidDeg * Math.PI) / 180, [c, s] = [Math.cos(th), Math.sin(th)];
    // At the corner: x along the wall after it, y up, z into the box from that wall; then the same for the wall before it.
    const [C, S] = [Math.cos(2 * half), Math.sin(2 * half)];
    const after = { along: [1, 0, 0] as V3, into: [0, 0, 1] as V3 }, before = { along: [C, 0, -S] as V3, into: [S, 0, C] as V3 };
    const up: V3 = [0, 1, 0];
    const face = ({ along, into }: typeof after) => ({ along, rise: mix(up, c, into, s), inside: mix(into, c, up, -s) });
    const [A, B] = [face(after), face(before)];
    // The lid faces' slanting edges to the middle, and the pleat's outer edge as far from each as on the sheet.
    const toMiddle = { after: mix(A.along, Math.sin(half), A.rise, Math.cos(half)), before: mix(B.along, -Math.sin(half), B.rise, Math.cos(half)) };
    const sum = mix(toMiddle.after, 1, toMiddle.before, 1), share = Math.cos(half) / (1 + dot(toMiddle.after, toMiddle.before));
    const flat = 1 - share * share * dot(sum, sum);
    const side = cross(toMiddle.before, toMiddle.after), size = Math.hypot(...side);
    // Away from the inside of both faces.
    const out = size < 1e-9 ? mix(A.inside, -1, up, 0) : mix(side, (dot(side, A.inside) > 0 ? -1 : 1) / size, side, 0);
    const edge = mix(sum, share, out, Math.sqrt(Math.max(0, flat)));
    const turn = (axis: V3, rest: V3, inside: V3, to: V3) => {
        const over = unit(mix(rest, 1, axis, -dot(rest, axis)));
        return degrees(Math.atan2(dot(to, inside), dot(to, over)));
    };
    const upper = turn(toMiddle.before, B.rise, B.inside, edge), lower = turn(toMiddle.after, A.rise, A.inside, edge);
    // The lower half's own plane, and the glue flap's way across it: on past the edge, turned onto the upper half.
    const lowerOver = unit(mix(toMiddle.after, 1, edge, -dot(toMiddle.after, edge))), upperOver = unit(mix(toMiddle.before, 1, edge, -dot(toMiddle.before, edge)));
    const rest = mix(lowerOver, -1, edge, 0), sheetOver = unit(mix(A.rise, 1, toMiddle.after, -dot(A.rise, toMiddle.after)));
    const turned = (lower * Math.PI) / 180;
    const lowerInside = mix(A.inside, Math.cos(turned), sheetOver, -Math.sin(turned));
    return { upper, lower, glue: degrees(Math.atan2(dot(upperOver, lowerInside), dot(upperOver, rest))) };
}

/** The pleat over the lid's own share of the fold: up while the lid closes, then down on the next face. */
function pleatAt(half: number, share: number) {
    if (share <= PLEATS_UP) return pleatFold(half, (90 * share) / PLEATS_UP);
    const down = (share - PLEATS_UP) / (1 - PLEATS_UP), up = pleatFold(half, 90);
    return {
        upper: up.upper + (-PLEAT_REST.upper - up.upper) * down,
        lower: up.lower + (-180 + PLEAT_REST.lower - up.lower) * down,
        glue: up.glue + (Math.sign(up.glue) * 180 - up.glue) * down,
    };
}

const POINTS = 96;
const curve = (angle: (at: number) => number, points = POINTS): Pick<Panel, 'foldCurve' | 'foldCurveEase'> => ({
    foldCurve: Array.from({ length: points }, (_, i): FoldCurvePoint => ({ at: (i + 1) / points, angle: angle((i + 1) / points) })),
    foldCurveEase: 'linear',
});

function ring(points: Pt[]) {
    const out = points.map((q) => pt(q.x, q.y));
    return signedArea(out) < 0 ? out.reverse() : out;
}

/** A dust flap's face: one so deep that its two ends cross stops where they do. */
function dustFace([a, b, c, d]: Pt[]): Pt[] {
    if (d.x < c.x - 1e-6) return ring([a, b, c, d]);
    const [p, q] = [{ x: d.x - a.x, y: d.y - a.y }, { x: c.x - b.x, y: c.y - b.y }];
    const u = ((b.x - a.x) * q.y - (b.y - a.y) * q.x) / (p.x * q.y - p.y * q.x);
    return ring([a, b, pt(a.x + p.x * u, a.y + p.y * u)]);
}

function panelsOf(d: GussetedPolygonTubeDrawing): Panel[] {
    const { sides, half } = d.rules, turn = 360 / sides, back = d.floorWall;
    const { walls, lid } = { walls: POLYGON_TUBE_STEPS.walls, lid: POLYGON_TUBE_STEPS.lid };
    const panels: Panel[] = [];
    const add = (id: string, name: string, polygon: Pt[], fold: Partial<Panel> = {}) => panels.push({ id, name, polygon: ring(polygon), foldAngle: 0, side: 'outside', ...fold });
    const line = (a: Pt, b: Pt) => hinge(pt(a.x, a.y), pt(b.x, b.y));

    d.faces.walls.forEach(([topLeft, topRight, footRight, footLeft], i) => {
        add(`wall-${i + 1}`, i === back ? 'Back' : `Wall ${i + 1}`, d.faces.walls[i], i === back ? {} : {
            parentId: `wall-${i < back ? i + 2 : i}`, hinge: i < back ? line(topRight, footRight) : line(topLeft, footLeft), foldAngle: turn, foldStage: walls,
        });
    });
    d.faces.dusts.forEach((flap, i) => {
        if (flap) add(`dust-${i + 1}`, `Dust Flap ${i + 1}`, dustFace(flap), { parentId: `wall-${i + 1}`, hinge: line(flap[0], flap[1]), foldAngle: 90, foldStage: POLYGON_TUBE_STEPS.dust, side: 'inside' });
    });
    add('floor', 'Floor', d.faces.floor, { parentId: `wall-${back + 1}`, hinge: line(d.faces.floor[0], d.faces.floor.at(-1)!), foldAngle: 90, foldStage: POLYGON_TUBE_STEPS.floor });
    const [, glueFoot] = d.faces.glue;
    add('glue', 'Glue Flap', d.faces.glue, { parentId: 'wall-1', hinge: line(d.faces.glue[0], glueFoot), foldAngle: turn, foldStage: walls, foldBiasDeg: 0.4, stackLayer: 1, side: 'inside' });

    d.faces.lids.forEach(([left, middle, topRight, right], i) => {
        const id = `lid-${i + 1}`;
        add(id, `Lid ${i + 1}`, [left, middle, right], { parentId: `wall-${i + 1}`, hinge: line(left, right), foldAngle: 90, foldStage: lid, ...curve((at) => Math.min(90, (90 * at) / PLEATS_UP)) });
        // The part of it that goes over the next face as the pleat's upper half: one face, no crease between them.
        add(`${id}-pleat`, `Lid ${i + 1}`, [right, middle, topRight], {
            parentId: id, hinge: line(right, middle), hingeKind: 'bend', faceOf: id, foldAngle: -PLEAT_REST.upper, foldStage: lid,
            ...curve((at) => pleatAt(half, at).upper),
        });
        const [corner, outer, top] = d.faces.gussets[i];
        add(`gusset-${i + 1}`, `Lid Gusset ${i + 1}`, [corner, outer, top], {
            parentId: id, hinge: line(corner, top), foldAngle: -180 + PLEAT_REST.lower, foldStage: lid,
            ...(i > 0 ? { joinedEdges: [line(corner, outer)] } : {}),
            ...curve((at) => pleatAt(half, at).lower),
        });
    });
    // The lid's glue flap holds the last lid face's pleat: it turns with the walls first, then with the pleat.
    const share = (progress: number, [from, to]: [number, number]) => smooth((progress - from) / (to - from));
    add('lid-glue', 'Lid Glue Flap', d.faces.lidGlue, {
        parentId: 'gusset-1', hinge: line(d.faces.lidGlue[0], d.faces.lidGlue[1]), foldAngle: 180, foldStage: [0, 1], side: 'inside',
        ...curve((at) => {
            const progress = unsmooth(at), shut = share(progress, lid);
            return shut > 0 ? pleatAt(half, shut).glue : turn * share(progress, walls);
        }, POINTS * 8), // over the whole fold, of which the lid has only the last sixth
    });
    return panels;
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((q, i) => (i ? 'L' : 'M') + fmt(q.x) + ' ' + fmt(q.y)).join(' ');

/** Clipper counts in whole numbers: a thousandth of a millimetre. */
const CLIPPER_UNIT = 1000;

/**
 * The print edge: the run round the printed board moved out by the bleed on its outer side alone, an inside corner by way of
 * the corner itself, an outside corner to its point, or cut off square one bleed out where the point would be two bleeds away
 * (the floor of a three-sided box, exactly on that limit: `pointed` is its tip where Pacdora draws the point all the same).
 * What the moved run goes round clockwise is printed.
 *
 * `printEdge` draws the same line, except for a run that crosses itself: it then moves both sides out. Dust flaps set deep
 * enough on seven sides and more do cross, and Pacdora still moves the outer side alone (corners read on 30 December 2026).
 */
function bleedOf(run: Pt[], bleed: number, pointed?: Pt): Pt[][] {
    const way = run.map((p, i) => {
        const q = run[(i + 1) % run.length], length = Math.hypot(q.x - p.x, q.y - p.y);
        return pt((q.x - p.x) / length, (q.y - p.y) / length);
    });
    const moved = run.flatMap((p, i): Pt[] => {
        const u = way[(i + run.length - 1) % run.length], v = way[i], turn = u.x * v.y - u.y * v.x, along = u.x * v.x + u.y * v.y;
        const [stop, start] = [pt(p.x + u.y * bleed, p.y - u.x * bleed), pt(p.x + v.y * bleed, p.y - v.x * bleed)];
        if (turn < -1e-9) return [stop, p, start];
        if (Math.abs(turn) < 1e-9) return [stop, start];
        const half = Math.acos(Math.max(-1, Math.min(1, along))) / 2;
        const past = 1 / Math.cos(half) > 2 - 1e-6 && p !== pointed ? bleed * Math.tan(half / 2) : bleed * Math.tan(half);
        const [a, b] = [pt(stop.x + u.x * past, stop.y + u.y * past), pt(start.x - v.x * past, start.y - v.y * past)];
        return Math.hypot(a.x - b.x, a.y - b.y) < 1e-6 ? [a] : [a, b];
    });
    const path = new Path64(), whole = moved.map((q) => ({ x: Math.round(q.x * CLIPPER_UNIT), y: Math.round(q.y * CLIPPER_UNIT) }));
    // clipper2-js can loop for ever on a point that falls on the one before it.
    whole.forEach((q, i) => {
        const before = whole[(i + whole.length - 1) % whole.length];
        if (q.x !== before.x || q.y !== before.y) path.push(q as never);
    });
    const paths = new Paths64();
    paths.push(path);
    const rings = [...Clipper.Union(paths, undefined, FillRule.Positive)].map((ring) => [...ring].map((q) => pt(Number(q.x) / CLIPPER_UNIT, Number(q.y) / CLIPPER_UNIT)));
    // A gap closed all round gets no line of its own on the page.
    return rings.filter((ring) => signedArea(ring) > 0);
}

export function generateGussetedPolygonTube(params: BoxParams): DielineResult {
    const { L, D: H, t } = dims(params);
    const { bleed, ...rules } = gussetedPolygonTubeOwnFlaps(params);
    const board = gussetedPolygonTubeBoard(t, params.measuredEditorStock), d = gussetedPolygonTubeDrawing(rules, board);
    const tip = rules.sides === 3 && triangleFloorPointed(rules, board) ? d.faces.floor[1] : undefined;
    const panels = panelsOf(d);
    const { walls, lids, gussets, dusts, floor } = d.faces;
    const printed = [...walls, ...lids, ...gussets, ...dusts.flatMap((flap) => (flap ? [dustFace(flap)] : [])), floor].map(ring);
    return {
        panels,
        cutPath: d.cut.length === 1 ? polygonsToPath(d.cut) : d.cut.map(openPath).join(' '),
        creasePaths: d.creases.map(({ a, b }) => openPath([a, b])),
        safePath: polygonsToPath(offset(printed, -SAFE_MM)),
        bleed, bleedPath: polygonsToPath(bleedOf(d.printed, bleed, tip)), dxfBleed: true,
        overallSize: { width: d.width, height: d.height },
        sizes: gussetedPolygonTubeSizes(L, H),
    };
}
