import type { DielineResult, Panel, Pt } from '@/types/design';
import { bounds, distance, mergeSegments, offset, pointInPolygon, polygonEdges, polygonsToPath, segmentToPath, segmentsToPath, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import type { house113000Profile } from './house113000Profile';
import { hinge } from './parts';

type Drawing = NonNullable<ReturnType<typeof house113000Profile>>;

// Editor mask order. Keep the artwork IDs and the back wall as root.
const layout: [id: string, parent?: string, score?: number][] = [
    ['glue', 'back', 3], ['back'], ['side-1', 'back', 6], ['front', 'side-1', 10], ['side-2', 'front', 8],
    ['roof-glue', 'roof-0', 13], ['roof-0', 'back', 0], ['roof-1', 'side-1', 4],
    ['roof-2', 'front', 7], ['roof-3', 'side-2', 11],
    ['roof-1-left', 'roof-1', 15], ['roof-1-right', 'roof-1', 16],
    ['roof-3-left', 'roof-3', 19], ['roof-3-right', 'roof-3', 20],
    ['bottom-0', 'back', 1], ['bottom-0-wing', 'bottom-0', 21],
    ['bottom-1', 'side-1', 5], ['bottom-1-wing', 'bottom-1', 22],
    ['bottom-2', 'front', 9], ['bottom-2-wing', 'bottom-2', 23],
    ['bottom-3', 'side-2', 12], ['bottom-3-wing', 'bottom-3', 24],
];

const rad = Math.PI / 180;
const angle = (cos: number) => Math.acos(Math.max(-1, Math.min(1, cos))) / rad;

function gables(panels: Panel[], row: Drawing) {
    const height = row.scores[0][1];
    const width = (score: number) => row.scores[score][2] - row.scores[score][0];
    const turn = Math.asin(width(11) / (2 * height));
    const slope = (u: number) => turn * u * u;
    const move = (panel: Panel, curve: (u: number) => number) => {
        panel.foldStage = [.66, 1];
        panel.foldAngle = curve(1);
        panel.foldCurveEase = 'linear';
        panel.foldCurve = Array.from({ length: 89 }, (_, i) => ({ at: (i + 1) / 90, angle: curve((i + 1) / 90) }));
    };
    for (const [roof, score, wing] of [[6, 4, 10], [8, 11, 12]]) {
        const s = width(score) / (2 * height);
        // The diagonal and the half-width of the gable are fixed. As the roof
        // turns in, its edge must remain on the triangular wing's outer edge.
        const gable = (u: number) => angle((1 - s * Math.sin(slope(u))) / Math.cos(slope(u)));
        const diagonal = (u: number) => -angle(1 - (s + 1 / s) * Math.sin(slope(u)));
        move(panels[roof], u => slope(u) / rad);
        move(panels[roof + 1], gable);
        move(panels[wing], diagonal);
        move(panels[wing + 1], diagonal);
        if (score === 11) {
            // The roof glue first follows the wall and then the closing wing.
            const glue = panels[5];
            const smooth = (v: number) => v * v * (3 - 2 * v);
            glue.foldStage = [0, 1];
            glue.foldAngle = 180;
            // Inside faces meet at the roof, with the glue between the roof
            // and final wing. The trimmed end wall already seats that wing
            // partway in, so only apply the remaining board thickness.
            const inset = (width(4) - width(11)) * Math.cos(turn);
            glue.stackLayer = 0;
            panels[wing + 1].stackLayer = inset / row.t - 1;
            glue.foldCurveEase = 'linear';
            glue.foldCurve = Array.from({ length: 199 }, (_, i) => {
                const p = (i + 1) / 200;
                const turn = p <= .27 ? 90 * smooth(p / .27) : p <= .66 ? 90
                    : angle(-Math.sin(gable(smooth((p - .66) / .34)) * rad) / s);
                return { at: smooth(p), angle: turn };
            });
        }
    }
}

function polygon(pts: Pt[]) {
    const points = pts.filter((p, i) => !i || distance(p, pts[i - 1]) > 1e-6);
    if (distance(points[0], points.at(-1)!) < 1e-6) points.pop();
    return signedArea(points) < 0 ? points.reverse() : points;
}

export function measuredHouse113000(row: Drawing, bleed = row.bleedMm): DielineResult {
    const score = ([x, y, u, v]: number[]) => hinge({ x, y }, { x: u, y: v });
    const scores = row.scores.map(score);
    const face = (index: number, arcSegments = 160) =>
        polygon(svgPathToPolylines(row.faces[index], { precise: true, arcSegments })[0].pts);
    const panels = layout.map(([id, parentId, index], i): Panel => {
        const bottom = i >= 14, wing = bottom && i % 2 === 1;
        const flap = Math.floor((i - 14) / 2);
        // The short flap tucks in first. Both reinforcements go under
        // the full-length front, which reaches the cut in the back.
        const start = .27 + [0, 1, 3, 2][flap] * .095;
        const name = bottom ? (wing ? 'Lock wing' : 'Bottom flap')
            : i >= 10 ? 'Roof corner' : i >= 6 ? (i % 2 ? 'Gable end' : 'Roof')
                : ['Glue flap', 'Back', 'Side 1', 'Front', 'Side 2', 'Roof glue'][i];
        return {
            id, name, side: id === 'glue' ? 'inside' : 'outside', polygon: face(i), parentId,
            hinge: index === undefined ? undefined : scores[index],
            foldAngle: !parentId || wing ? 0 : 90,
            foldStage: bottom ? [start, start + .095] : [0, .27],
            ...(bottom ? { stackLayer: [2, 1, 0, 1][flap] } : {}),
            ...(wing ? { foldCurve: [{ at: .5, angle: -25 }], faceOf: parentId } : {}),
            // Earlier House Gift projects lie flat in the preview.
            // Stand up just this new back-rooted drawing.
            ...(!parentId ? { lean: 90 } : {}),
        };
    });
    gables(panels, row);
    // These four physical joins complete loops outside the hinge tree.
    // Hide exposed flute on both sides of each continuous crease.
    for (const [a, b, i] of [[1, 14, 2], [6, 10, 14], [8, 11, 17], [8, 12, 18]]) {
        for (const j of [a, b]) (panels[j].joinedEdges ??= []).push(scores[i]);
    }
    const [, slit, ...holes] = svgPathToPolylines(row.cut, { precise: true, arcSegments: 128 });
    const loops = holes.map(path => polygon(path.pts));
    for (const loop of loops) {
        const target = panels.find(p => pointInPolygon(loop[0], p.polygon))!;
        (target.holes ??= []).push(loop);
    }
    // The open slit has two short cuts into the back flap. For a
    // punched slot its complete perimeter already belongs to the wall
    // and the flap. Redrawing it would double-cut the rounded ends.
    const lock = slit.closed ? [] : slit.pts.slice(1).map((b, i) => hinge(slit.pts[i], b));
    const outline = mergeSegments(panels.flatMap(p => polygonEdges(p.polygon)), [...scores, ...lock]);
    const cutPath = segmentsToPath([...outline, ...lock]) + ' ' + polygonsToPath(loops);
    const creasePaths = scores.map(segmentToPath);
    const bleedPath = bleed === row.bleedMm
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true }).map(path =>
            path.pts.map(p => ({ x: p.x - bleed, y: p.y - bleed }))))
        : bleed > 0 ? polygonsToPath(offset(panels.filter(p => !p.id.endsWith('glue')).map(p => p.polygon), bleed, true)) : '';
    const safePath = polygonsToPath(offset(panels.map((_, i) => face(i, 32)), -SAFE_MM));
    const { width, height } = bounds(panels.map(p => p.polygon));
    return { panels, cutPath, creasePaths, bleed, bleedPath, safePath, dxfBleed: bleed > 0, overallSize: { width, height } };
}
