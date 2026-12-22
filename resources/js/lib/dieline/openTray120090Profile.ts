import type { BoxParams, Pt } from '@/types/design';
import { cleanPolygon, offset, polygonsToPath, pt, rect, signedArea } from './geometry';
import { SAFE_MM } from './result';
import { svgPathToPolylines } from './svgPath';
import { fourfold } from './measuredOpenTrayCase';

// 120090, 306 × 201 × 51.5 mm Manufacture. The four corner reliefs
// share a tangent point, measured relative to the adjacent base corner.
type Grade = {
    t: number; tuck: number; inner: number; rim: number; setback: number;
    gap: number; radius: number; drop: number; lead: number; cx: number; cy: number;
};
// All paper choices use a 151 mm floor return and a 2 mm rim.
// Use only the observed pairs of inner wall and setback for each grade.
const paper = (t: number, inner: number, setback: number): Grade => ({
    t, inner, setback, tuck: 151, rim: 2, gap: .5, radius: .5, drop: 3, lead: 2.5, cx: .3, cy: .9,
});
const grades: Record<string, Grade> = {
    'art-200g': paper(0.2, 51.2, 0),
    'art-350g': paper(0.32, 51.06, 0),
    'art-custom': paper(0.2, 51.2, 0),
    'corrugated-a': { t: 5, tuck: 138, inner: 44.5, rim: 15, setback: 5, gap: 3, radius: 3, drop: 6, lead: 3, cx: 0, cy: 6 },
    'corrugated-b': { t: 3, tuck: 144, inner: 47.5, rim: 9, setback: 3, gap: 2, radius: 2, drop: 4, lead: 2, cx: 0, cy: 4 },
    'corrugated-be': { t: 4, tuck: 141, inner: 46, rim: 12, setback: 4, gap: 2.5, radius: 2.5, drop: 5, lead: 2.5, cx: 0, cy: 5 },
    'corrugated-c': { t: 4, tuck: 141, inner: 46, rim: 12, setback: 4, gap: 2.5, radius: 2.5, drop: 5, lead: 2.5, cx: 0, cy: 5 },
    'corrugated-custom': { t: 1.5, tuck: 148, inner: 49.5, rim: 5, setback: 1.5, gap: 1, radius: 1, drop: 3, lead: 2, cx: 0.41143783, cy: 1.91143783 },
    'corrugated-e': { t: 1.5, tuck: 148, inner: 49.5, rim: 5, setback: 1.5, gap: 1, radius: 1, drop: 3, lead: 2, cx: 0.41143783, cy: 1.91143783 },
    'corrugated-f': { t: 1.2, tuck: 149.5, inner: 49.6, rim: 3.5, setback: 1, gap: 0.5, radius: 0.5, drop: 3, lead: 2.5, cx: 0.3, cy: 0.9 },
    'kraft-190g': paper(0.26, 51.13, 0),
    'kraft-250g': paper(0.33, 51.04, 0),
    'kraft-350g': paper(0.46, 50.88, 0.3),
    'kraft-custom': paper(0.5, 50.8, 0.5),
    'white-210g': paper(0.27, 51.11, 0),
    'white-250g': paper(0.35, 51, 0.2),
    'white-300g': paper(0.42, 50.91, 0.25),
    'white-350g': paper(0.5, 50.8, 0.5),
    'white-400g': { ...paper(0.55, 50.75, 0.5), gap: .35, radius: .35, lead: 2.65, cx: .22329251, cy: .61951893 },
    'white-custom': paper(0.5, 50.8, 0.5),
};

export function openTray120090Caliper(p: BoxParams, stock: string) {
    if (p.style !== 'tray' || p.construction !== 'folding' || p.unit !== 'mm' || !p.measuredPaperPreset ||
        p.length !== 306 || p.width !== 201 || p.depth !== 51.5 || p.options || p.flapSizes || !Object.hasOwn(grades, stock)) return;
    return grades[stock].t;
}

export function openTray120090Stock(p: BoxParams, stock: string) {
    if (openTray120090Caliper(p, stock) === p.thickness) return grades[stock];
}

// Flat artwork masks. The two wall arcs and the four ear arcs share their
// endpoints on the short corner scores. Keep them separate for safe margins.
function openTray120090Regions(g: Grade) {
    const { tuck, inner, rim, setback, gap, radius, drop, lead, cx, cy } = g;
    const d = 51.5, h = 304, y = d + setback, x = tuck + inner;
    const base = x + rim + d, w = 306 + 2 * base;
    const ear = base + gap - 80, crease = base + gap;
    const arc = `A${radius} ${radius} 0 0 0`;
    const ring = (path: string) => cleanPolygon(svgPathToPolylines(path, { precise: true })[0].pts);
    const back = ring(`M${base} ${d} ${arc} ${crease} ${d - radius} L${crease} 0 L${w - crease} 0 L${w - crease} ${d - radius} ${arc} ${w - base} ${d} Z`);
    const corner = ring(`M${crease} ${d - radius} ${arc} ${base + cx} ${d - cy} L${base - lead} ${d - drop} L${ear} ${d - drop} L${ear} ${gap} L${base} ${gap} L${crease} 0 Z`);
    const left = [
        rect(base - d, d, d, 201),
        [pt(x, y), pt(base - d, d), pt(base - d, h - d), pt(x, h - y)],
        rect(tuck, y, inner, h - 2 * y),
        rect(0, y, tuck, h - 2 * y),
    ];
    const right = (poly: Pt[]) => poly.map(p => pt(w - p.x, p.y));
    const front = (poly: Pt[]) => poly.map(p => pt(p.x, h - p.y));
    return [
        rect(base, d, 306, 201), ...left, ...left.map(right), back, front(back),
        corner, right(corner), front(corner), front(right(corner)),
    ].map(poly => signedArea(poly) < 0 ? poly.reverse() : poly);
}

export function openTray120090Layers(g: Grade) {
    const { tuck, inner, rim, setback, gap, radius, drop, lead, cx, cy } = g;
    const depth = 51.5, bleed = 5, height = 304;
    const base = depth + rim + inner + tuck;
    const width = 306 + 2 * base, ear = base + gap - 80;
    const side = depth + setback;
    const cutPath = fourfold([
        [width / 2, 0], [base + gap, 0], [base, gap], [ear, gap],
        [ear, depth - drop], [base - lead, depth - drop], [base + cx, depth - cy],
        [base, depth], [base - depth, depth], [tuck + inner, side], [0, side], [0, height / 2],
    ], width, height, radius);
    const miter = bleed * (1 - Math.SQRT2);
    // On A-flute the 11 mm between the ear and the return leaves a
    // 1 mm opening after both 5 mm bleeds. Intersect each shifted edge
    // with the offset slope of the rim. Smaller grades close this gap.
    const earLimit = depth - drop + bleed;
    const returnLimit = side - bleed;
    const opening: [number, number][] = [];
    if (earLimit < returnLimit) {
        const end = tuck + inner - bleed * setback / (Math.hypot(rim, setback) + rim);
        opening.push([ear - bleed, earLimit], [end + (returnLimit - earLimit) * rim / setback, earLimit],
            [end, returnLimit]);
    } else {
        opening.push([ear - bleed, returnLimit]);
    }
    const bleedPath = fourfold([
        [width / 2, -bleed], [base + gap + miter, -bleed], [base + miter, gap - bleed],
        [ear - bleed, gap - bleed], ...opening, [-bleed, returnLimit], [-bleed, height / 2],
    ], width, height);
    const wall = height - depth;
    const scores = [
        [base, depth, width - base, depth], [width - base, depth, width - base, wall],
        [width - base, wall, base, wall], [base, wall, base, depth],
        [base - depth, wall, base - depth, depth], [tuck + inner, height - side, tuck + inner, side],
        [tuck, height - side, tuck, side],
        [width - base + depth, depth, width - base + depth, wall], [width - tuck - inner, side, width - tuck - inner, height - side],
        [width - tuck, side, width - tuck, height - side],
        [base + gap, depth - radius, base + gap, 0], [width - base - gap, 0, width - base - gap, depth - radius],
        [width - base - gap, wall + radius, width - base - gap, height], [base + gap, height, base + gap, wall + radius],
    ];
    const creasePaths = scores.map(([x, y, a, b]) => `M${x} ${y} L${a} ${b}`);
    const regions = openTray120090Regions(g);
    const safePath = polygonsToPath(offset(regions, -SAFE_MM));
    return { regions, scores, cutPath, creasePaths, bleedPath, safePath, bleed, dxfBleed: true, overallSize: { width, height }, solidCreasePaths: undefined };
}
