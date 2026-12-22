import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { polygonToPath, pt, segmentToPath, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import profiles from '../reference/cube-101612-editor.json';

// Both ears meet the lid in a quarter ellipse. For their ~90 mm radii the
// usual 32 chords per quadrant miss the outline by up to 0.028 mm. Replace
// only those two quarters, using the measured extremes for this stock.
function earArc(points: Pt[], top: Pt, left: boolean) {
    const i = points.findIndex(q => q.x === top.x && q.y === top.y);
    const side = left ? -1 : 1;
    let j = i;
    while (side * (points[j + side].x - points[j].x) > 0) j += side;
    const end = points[j];
    const arc = Array.from({ length: 63 }, (_, k) => {
        const t = (k + 1) * Math.PI / 128;
        return pt(top.x + (end.x - top.x) * Math.sin(t), end.y + (top.y - end.y) * Math.cos(t));
    });
    points.splice(Math.min(i, j) + 1, Math.abs(j - i) - 1, ...(left ? arc.reverse() : arc));
}

// Score ends may sit on a straight cut or in the middle of a rounded
// corner relief. Split the perimeter at the actual score coordinates.
function perimeter(outline: Pt[]) {
    const index = (p: Pt) => {
        let at = 0, best = Infinity;
        for (let i = 0; i < outline.length - 1; i++) {
            const v = outline[i], w = outline[i + 1];
            const x = w.x - v.x, y = w.y - v.y;
            const t = Math.max(0, Math.min(1, ((p.x - v.x) * x + (p.y - v.y) * y) / (x * x + y * y || 1)));
            const d = Math.hypot(p.x - v.x - t * x, p.y - v.y - t * y);
            if (d < best) { best = d; at = i + t; }
            if (best < 1e-8) break;
        }
        return at;
    };
    return (from: Pt, to: Pt) => {
        const i = index(from), j = index(to);
        // The glue flap finishes at the first vertex of the perimeter.
        const end = j === 0 ? outline.length - 1 : j;
        return [from, ...outline.slice(Math.floor(i + 1e-6) + 1, Math.ceil(end - 1e-6)), to];
    };
}

/** 101612 Manufacture. Flutes with identical sheet extents have different
 * ear radii, latch nicks, wall heights and bottom clearances. */
export function measuredCube(p: BoxParams, panels: Panel[], sizes: DielineResult['sizes']): DielineResult | undefined {
    const stock = p.measuredEditorStock;
    if (!stock || !Object.hasOwn(profiles, stock) || p.construction !== 'folding' || p.unit !== 'mm'
        || p.length !== 100.6 || p.width !== 100.6 || p.depth !== 91.6 || !p.flapSizes?.standard
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([k, v]) => !['standard', 'bleed'].includes(k) && v !== undefined)) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) > 1e-7) return;

    const scores = row.scores.map(([x, y, u, v]) => ({ a: pt(x, y), b: pt(u, v) }));
    const a = (i: number) => scores[i].a;
    const b = (i: number) => scores[i].b;
    const cuts = svgPathToPolylines(row.cut, { precise: true });
    const [outline, neckL, neckR, slotL, slotR, thumb] = cuts.map(path => path.pts);
    earArc(outline, b(4), true);
    earArc(outline, a(6), false);
    const run = perimeter(outline);
    const face = (id: string, polygon: Pt[], score?: number) => {
        const panel = panels.find(v => v.id === id)!;
        const points = polygon.filter((v,i) => !i || Math.hypot(v.x - polygon[i-1].x, v.y - polygon[i-1].y) > .0005);
        panel.polygon = signedArea(points) * signedArea(panel.polygon) < 0 ? points.reverse() : points;
        if (score !== undefined) panel.hinge = scores[score];
        return panel;
    };

    face('back', [...run(b(3), a(0)), ...run(b(0), a(1)), ...run(b(1), a(2)), ...run(b(2), a(3))]);
    face('side-left', [b(10), b(3), a(3), a(10)], 3);
    face('side-right', [a(1), a(7), b(7), b(1)], 1);
    face('glue', run(a(10), b(10)), 10);
    face('dust-left', run(a(9), b(9)), 9);
    face('dust-right', run(a(8), b(8)), 8);
    face('bottom-inner', run(a(2), b(2)), 2);
    face('bottom-outer', run(a(13), b(13)), 13);

    // The straight bridge belongs to the return. The circular edge
    // belongs to the front wall. Neither is scored through the slot.
    const front = face('front', [
        a(7), b(11), slotL[1], ...thumb.slice(1).reverse(), slotR[1], a(12), b(12), a(13), ...run(b(13), b(7)),
    ], 7);
    front.slits = [{ a: b(11), b: slotL[0] }, { a: a(12), b: slotR[0] }];
    const inner = face('front-inner', [...run(a(7), b(12)), a(12), slotR[1], slotL[1], b(11)]);
    inner.hinge = { a: a(11), b: b(12) };
    inner.hingeGaps = [{ a: b(11), b: a(12) }];

    const lid = face('lid', [a(0), b(4), a(5), b(5), a(6), b(0)], 0);
    delete panels.find(panel => panel.id === 'back')!.slits;
    lid.slits = [neckL, neckR].map(([a, b]) => ({ a, b }));
    face('ear-left', run(a(4), b(4)), 4);
    face('ear-right', run(a(6), b(6)), 6);
    face('tongue', run(a(5), b(5)), 5);

    const bleed = Math.max(0, Math.min(15, p.flapSizes.bleed ?? row.bleedMm));
    const measuredMargin = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { sizes, bleed: measuredMargin ? 0 : bleed, tidyBleed: true });
    const margin = measuredMargin
        ? svgPathToPolylines(row.bleed, { precise: true }).map(path => polygonToPath(path.pts.map(q => pt(q.x - bleed, q.y - bleed)))).join(' ')
        : sheet.bleedPath;
    return {
        ...sheet, bleed, dxfBleed: bleed > 0, bleedPath: bleed ? margin : '',
        cutPath: cuts.map(c => {
            const path = polygonToPath(c.pts);
            return c.closed ? path : path.replace(/ Z$/, '');
        }).join(' '),
        creasePaths: scores.map(segmentToPath),
    };
}
