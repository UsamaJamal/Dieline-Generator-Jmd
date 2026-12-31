import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { bounds, distance, offset, polygonToPath, polygonsToPath, pt, segmentToPath, signedArea, union } from '../geometry';
import { betweenGrades, STEPS, type GradeRule } from '../betweenGrades';
import profiles from '../reference/bakery-156221-editor.json';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { dims, hinge } from './parts';

const steps: GradeRule = { breaks: [0.335, 0.525], grades: 4, by: ['board', 'ease', 'whole', 'half'] };

// The public White 350 drawing keeps its calibrated generator. Only
// measured replacements at the original Manufacture size use this data.
export function bakery156221Row(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (p.style !== 'hinged-lid-tray' || p.construction !== 'folding' || p.unit !== 'mm' || !p.measuredPaperPreset
        || !p.options?.window || Object.entries(p.options).some(([key, v]) => key !== 'window' && v)
        || !stock || !Object.hasOwn(profiles, stock)
        || !p.flapSizes?.standard || Object.entries(p.flapSizes).some(([key, v]) => key !== 'standard' && key !== 'bleed' && v !== undefined)) return;
    const { L, W, D, t } = dims(p);
    if (Math.abs(L - 200) + Math.abs(W - 150) + Math.abs(D - 51) > 1e-6) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(row.t - t) < 1e-6) return row;
    return betweenGrades(profiles, stock, t, steps);
}

/**
 * How far the board moves each crease from where it is in White 350, for the box in another size: the sheet was
 * measured in every stock at 200 × 150 × 51, and there the size and the board do not mix (customSize.test.ts).
 */
export function bakery156221Board(p: BoxParams) {
    if (!p.measuredPaperPreset || !p.options?.window) return;
    const { L, W, D, t } = dims(p);
    if (Math.abs(L - 200) + Math.abs(W - 150) + Math.abs(D - 51) < 1e-6) return;
    const row = bakery156221Row({ ...p, unit: 'mm', length: 200, width: 150, depth: 51, thickness: t, flapSizes: { standard: true } });
    if (!row) return;
    const at = ({ scores: s, panels, w, h }: Pick<Reading, 'scores' | 'panels' | 'w' | 'h'>) => {
        const [x, y] = [s[3][0], s[1][1]];
        const inset = s[4][0] - x;
        const side = Math.max(...svgPathToPolylines(panels.at(-1)!)[0].pts.map((q) => q.x));
        return {
            inset, notchEnd: (w - 200 + 2 * inset) / 2, low: s[11][1] - y, sideHeight: x - s[18][0], innerWall: side - s[19][0],
            lidFront: s[8][1] - y, liner: s[8][1], band: s[14][1] - s[12][1], platformDepth: s[16][1] - s[14][1], legH: h - s[16][1], bandInset: s[17][0] - x,
        };
    };
    const [own, white] = [at(row), at(profiles['white-custom'])];
    // Past 0.525 mm the wall rolls in over a shoulder: its inner part is a board lower than the outer one. The shoulder
    // of 0.55 mm is its own, the others are 160160's; on the measured sheet the locks reach further out and hide it.
    if (t > 0.525) own.innerWall = own.sideHeight - t + (t < 0.6 ? 1.5 : STEPS.shoulder(t));
    return { ...Object.fromEntries(Object.entries(own).map(([key, v]) => [key, v - white[key as keyof typeof white]])) as typeof own, bleedMm: row.bleedMm };
}

type Reading = NonNullable<ReturnType<typeof bakery156221Row>>;

// The Details display uses the same transverse scores and outer knife
// edges as the drawing, including the narrow web between paired scores.
export function bakery156221Flaps(params: BoxParams) {
    const row = bakery156221Row(params);
    if (!row) return;
    const wall = svgPathToPolylines(row.panels.at(-1)!)[0].pts;
    const side = row.scores[19][0];
    const chamfer = row.scores[23]?.[0] ?? wall[2].x;
    return {
        bleed: row.bleedMm,
        platform: row.scores[14][1] - row.scores[11][1],
        liner: row.scores[7][1],
        innerWall: Math.max(...wall.map(p => p.x)) - side,
        innerChamfer: chamfer - side,
    };
}

// Map the visible face outlines to the existing artwork IDs. Split scores
// share one axis around the tab and the opening in the front wall.
const layout: Record<string, [face: number, score?: number, other?: number]> = {
    base: [0], back: [1, 0], lid: [2, 5], 'lid-inner': [3, 8, 7], 'lid-tab': [4, 9],
    'back-wing-left': [5, 4], 'back-wing-right': [6, 6], front: [7, 2], 'front-neck': [8, 12, 11],
    'front-platform': [9, 14], 'front-platform-right': [10, 15], 'front-platform-back': [11, 16],
    'front-platform-left': [12, 17], 'front-wing-left': [13, 13], 'front-wing-right': [14, 10],
    left: [15, 3], right: [16, 1], 'left-outer': [17, 18], 'right-outer': [18, 19],
};

function ring(points: Pt[]) {
    const poly = points.filter((p, i) => !i || distance(p, points[i - 1]) > 1e-6);
    if (distance(poly[0], poly.at(-1)!) < 1e-6) poly.pop();
    return signedArea(poly) < 0 ? poly.reverse() : poly;
}

export function bakery156221Sheet(panels: Panel[], row: Reading, bleed: number): DielineResult {
    const parse = (path: string) => svgPathToPolylines(path, { precise: true, arcSegments: 192 });
    const scores = row.scores.map(([x, y, u, v]) => x > u || (x === u && y > v)
        ? hinge(pt(u, v), pt(x, y)) : hinge(pt(x, y), pt(u, v)));
    const cuts = parse(row.cut);
    const faces = row.panels.map(d => ring(parse(d)[0].pts));
    // The editor's liner fill overlaps the left tab shoulder. The blue knife
    // gives the shared edge exactly, up to the two ends of the open window.
    if (!cuts[2].closed) {
        const tab = cuts[1].pts;
        const opening = cuts[2].pts;
        const liner = faces[3];
        const start = liner.findIndex(p => distance(p, tab[0]) < 1e-6);
        const right = tab.findIndex(p => p.y <= opening[0].y);
        const left = tab.findLastIndex(p => p.y <= opening.at(-1)!.y);
        faces[3] = ring([...liner.slice(0, start), ...tab.slice(0, right), ...opening, ...tab.slice(left + 1)]);
    }
    // Erode the low-resolution display contours only for the local safety
    // guide. The tooling and all exported layers retain the dense outlines.
    const guides = row.panels.map(d => ring(svgPathToPolylines(d)[0].pts));
    const safePath = polygonsToPath(offset(guides, -SAFE_MM));
    // Double scores add narrow strips at the neck and both side returns.
    // Keep each strip in its original artwork panel and both crease lines on the sheet.
    if (faces.length === 23) {
        faces[8] = union([faces[8], faces[17], faces[18]])[0];
        faces[17] = union([faces[19], faces[21]])[0];
        faces[18] = union([faces[20], faces[22]])[0];
    }
    for (const panel of panels) {
        const [face, score, other] = layout[panel.id];
        panel.polygon = faces[face];
        if (score !== undefined) {
            panel.hinge = scores[score];
            if (other !== undefined) {
                panel.hinge = hinge(scores[score].a, scores[other].b);
                panel.creases = [scores[score], scores[other]];
            }
        }
        if (panel.id === 'lid') panel.holes = [ring(cuts[4].pts)];
        if (panel.id === 'lid-inner') {
            if (cuts[2].closed) panel.holes = [ring(cuts[2].pts)];
            else delete panel.holes;
        }
    }
    // Keep the tab and liner as separate open cuts wherever they meet.
    // Closing either would add a straight knife across the printed lid.
    const cutPath = cuts.map(path => {
        const d = polygonToPath(path.pts);
        return path.closed ? d : d.replace(/ Z$/, '');
    }).join(' ');
    const creasePaths = scores.map(segmentToPath);
    const bleedPath = bleed === row.bleedMm
        ? polygonsToPath(parse(row.bleed).map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : bleed > 0 ? polygonsToPath(offset(panels.map(p => p.polygon), bleed, true)) : '';
    const { width, height } = bounds([cuts[0].pts]);
    // The editor labels 750.525 as 750.52. Keep the actual cut at full precision.
    const editorHeight = row.labels[0] !== row.h ? { mm: height, labelMm: row.labels[0] } : undefined;
    return { panels, cutPath, creasePaths, bleed, bleedPath, safePath, dxfBleed: bleed > 0, overallSize: { width, height }, editorHeight };
}
