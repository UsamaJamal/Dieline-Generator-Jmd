import type { BoxParams, DielineResult, Pt } from '@/types/design';
import { bounds, offset, polygonToPath, polygonsToPath, pt, segmentToPath, signedArea } from '../geometry';
import roof from '../reference/tuck-110890-editor.json';
import lid from '../reference/tuck-110900-editor.json';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { dims, hinge } from './parts';

type Score = ReturnType<typeof hinge>;
type Faces = Record<string, Pt[]>;
const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 0.00001;

function clean(points: Pt[]) {
    const out = points.filter((p, i) => !i || !near(p, points[i - 1]));
    if (out.length > 1 && near(out[0], out[out.length - 1])) out.pop();
    return out;
}

// Creases often end in the middle of a straight edge or a corner relief.
// Follow the outer cut clockwise between the two labelled endpoints. Split
// the relevant chord at each endpoint rather than adding a bridge over it.
function edgeRuns(points: Pt[]) {
    function position(p: Pt) {
        let best = Infinity,
            index = 0;
        for (let i = 0; i < points.length; i++) {
            const a = points[i],
                b = points[(i + 1) % points.length];
            const dx = b.x - a.x,
                dy = b.y - a.y;
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
            const d = (a.x + t * dx - p.x) ** 2 + (a.y + t * dy - p.y) ** 2;
            if (d < best) {
                best = d;
                index = i + t;
            }
        }
        return index;
    }
    return (a: Pt, b: Pt) => {
        if (near(a, b)) return [a];
        const start = position(a),
            end = position(b);
        const last = end < start ? end + points.length : end;
        const path = [a];
        for (let i = Math.floor(start) + 1; i < last; i++) path.push(points[i % points.length]);
        path.push(b);
        return clean(path);
    };
}
type Run = ReturnType<typeof edgeRuns>;

// On both drawings the four foot scores run from right to left. The arc
// above either end belongs to a wall. Its remainder belongs to the foot.
function bottom(faces: Faces, run: Run, foot: Score[], ends: Pt[]) {
    const walls = ['back', 'side-1', 'front', 'side-2'];
    const feet = ['base-back', 'base-left', 'base-front', 'base-right'];
    foot.forEach(({ a, b }, i) => {
        faces[feet[i]] = run(a, b);
        faces[walls[i]].push(...run(ends[i + 1], a), ...run(b, ends[i]));
    });
}

function roofFaces(run: Run, s: Score[], slits: Pt[][]): Faces {
    const faces: Faces = {
        glue: run(s[20].a, s[20].b),
        'Roof seam': run(s[25].a, s[25].b),
    };
    for (const [i, side] of ['Back', 'Front'].entries()) {
        const f = s.slice(i * 13);
        const [left, right] = [slits[i][0], f[3].b];
        const [x, y] = [f[4].a, f[4].b];
        faces[side + ' tab'] = [...run(left, y), x];
        faces[side + ' lock'] = [...run(y, right), x];
        faces[side + ' roof'] = [left, x, right, f[9].b, f[0].b, f[0].a];
        faces[side + ' wing left'] = [f[9].b, f[10].a, f[10].b, f[9].a];
        faces[side + ' gusset left'] = [f[10].a, f[5].b, f[5].a, f[10].b];
        faces[side + ' gusset right'] = [f[6].a, f[11].b, f[11].a, f[6].b];
        faces[side + ' wing right'] = [f[11].b, f[12].a, f[12].b, f[11].a];
        faces[i ? 'front' : 'back'] = [f[0].a, f[0].b];
        faces[i ? 'side-2' : 'side-1'] = [f[5].a, f[5].b, f[6].b];
    }
    bottom(faces, run, [s[2], s[8], s[15], s[21]], [s[2].b, s[1].b, s[7].b, s[14].b, s[20].b]);
    return faces;
}

function lidFaces(run: Run, s: Score[], [left, right]: Pt[][]): Faces {
    // Each ear slit projects a board thickness past the hinge. The overrun
    // remains an open knife line, not a zero-area spike on the printed face.
    const leftEdge = [...left.slice(0, -1), s[4].a];
    const rightEdge = [s[5].b, ...right.slice(1)];
    const l = left[0],
        r = right[right.length - 1];
    const faces: Faces = {
        glue: run(s[0].b, s[0].a),
        'Back lid': [...run(s[1].a, l), ...leftEdge, s[4].b, s[5].a, ...rightEdge, ...run(r, s[1].b)],
        'Left tab': [...run(l, s[4].b), ...leftEdge.slice().reverse()],
        'Right tab': [...run(s[5].a, r), ...rightEdge.slice().reverse()],
        'Left dust': run(s[6].a, s[6].b),
        'Right dust': run(s[13].a, s[13].b),
        'Front lid': [...run(s[9].a, s[12].a), ...run(s[12].b, s[9].b)],
        Tuck: run(s[12].a, s[12].b),
        back: [s[0].a, s[1].a, s[1].b, s[2].a],
        'side-1': [...run(s[2].a, s[6].a), s[6].b, s[7].a],
        front: [...run(s[7].a, s[9].a), ...run(s[9].b, s[10].a)],
        'side-2': [s[10].a, s[13].a, s[13].b],
    };
    bottom(faces, run, [s[3], s[8], s[11], s[14]], [s[0].b, s[2].b, s[7].b, s[10].b, s[14].a]);
    return faces;
}

// Existing demo fold tree uses a different order from the face list.
// Roof gussets pivot on their wings, independent of the redundant scores.
const roofHinges: Record<string, number> = {
    'side-1': 1,
    front: 7,
    'side-2': 14,
    glue: 20,
    'base-back': 2,
    'base-left': 8,
    'base-front': 15,
    'base-right': 21,
    'Back roof': 0,
    'Back lock': 3,
    'Back tab': 4,
    'Back wing left': 9,
    'Back gusset left': 10,
    'Back wing right': 12,
    'Back gusset right': 11,
    'Front roof': 13,
    'Front lock': 16,
    'Front tab': 17,
    'Front wing left': 22,
    'Front gusset left': 23,
    'Front wing right': 24,
    'Front gusset right': 19,
    'Roof seam': 25,
};
const lidHinges: Record<string, number> = {
    'side-1': 2,
    front: 7,
    'side-2': 10,
    glue: 0,
    'base-back': 3,
    'base-left': 8,
    'base-front': 11,
    'base-right': 14,
    'Back lid': 1,
    'Front lid': 9,
    'Left tab': 4,
    'Right tab': 5,
    'Left dust': 6,
    'Right dust': 13,
    Tuck: 12,
};

// Called only after measuredGiftTuck has checked the exact Manufacture
// dimensions, standard profile and absence of flap overrides except bleed.
export function roofLidEditor(params: BoxParams, original: DielineResult): DielineResult {
    const isRoof = params.style === 'tuck-roof-type';
    const grades = isRoof ? roof : lid;
    // Each custom selection was re-read in the editor. At the captured
    // calipers all three layers matched the corresponding named stock.
    const selected = params.measuredEditorStock;
    const stock =
        selected === 'corrugated-custom'
            ? 'corrugated-e'
            : selected === 'art-custom' || selected === 'kraft-custom' || selected === 'white-custom'
              ? 'white-350g'
              : selected;
    if (!stock || !Object.hasOwn(grades, stock) || params.construction !== 'folding' || Object.values(params.options ?? {}).some(Boolean))
        return original;
    const row = grades[stock as keyof typeof grades];
    if (Math.abs(dims(params).t - row.t) > 1e-6) return original;
    const bleed = original.bleed!;
    const contours = svgPathToPolylines(row.cut, { precise: true }).map(({ pts }) => clean(pts));
    const [outline, ...slits] = contours;
    const scores = row.scores.map(([x, y, u, v]) => hinge(pt(x, y), pt(u, v)));
    const run = edgeRuns(outline);
    const faces = isRoof ? roofFaces(run, scores, slits) : lidFaces(run, scores, slits);
    const hinges = isRoof ? roofHinges : lidHinges;
    const panels = original.panels.map((panel) => {
        const polygon = clean(faces[panel.id]);
        if (signedArea(polygon) > 0) polygon.reverse();
        return { ...panel, polygon, hinge: scores[hinges[panel.id]] };
    });
    const size = bounds([outline]);
    const margin =
        bleed === row.bleedMm
            ? svgPathToPolylines(row.bleed, { precise: true }).map(({ pts }) => clean(pts).map((p) => pt(p.x - bleed, p.y - bleed)))
            : bleed
              ? offset([outline], bleed, true)
              : [];
    return {
        ...original,
        panels,
        dxfBleed: bleed > 0,
        cutPath: contours.map((poly, i) => (i ? polygonToPath(poly).replace(/ Z$/, '') : polygonToPath(poly))).join(' '),
        creasePaths: scores.map(segmentToPath),
        bleedPath: polygonsToPath(margin),
        safePath: polygonsToPath(
            offset(
                panels.map((p) => p.polygon),
                -SAFE_MM,
            ),
        ),
        overallSize: { width: size.width, height: size.height },
    };
}
