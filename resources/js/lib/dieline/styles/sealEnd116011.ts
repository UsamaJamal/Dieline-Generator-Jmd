import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { distance, polygonToPath, pt, roundPt, segmentToPath, signedArea, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import publicSize from '../reference/seal-end-116011-120.6.json';
import profiles from '../reference/seal-end-116011-editor.json';

// Public stock defaults apply when choosing a stock. Rendering a saved
// design still requires an exact match with its stored caliper.
export function publicSealStock(p: BoxParams, stock: string) {
    if (!p.sealEndStock || p.style !== 'seal-end' || p.construction !== 'folding' || p.unit !== 'mm'
        || p.length !== 120.6 || p.width !== 60.6 || p.depth !== 160.6
        || !Object.hasOwn(publicSize.stock, stock)) return;
    const key = publicSize.stock[stock as keyof typeof publicSize.stock];
    return publicSize.profiles[key as keyof typeof publicSize.profiles];
}

/** 116011 Manufacture, standard tooling at the two measured sizes. */
export function sealEndProfile(p: BoxParams) {
    const stock = p.sealEndStock;
    if (!stock || !Object.hasOwn(profiles, stock) || p.style !== 'seal-end' || p.construction !== 'folding'
        || p.unit !== 'mm'
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes ?? {}).some(([k, v]) => k !== 'bleed' && v !== undefined)) return;
    const sample = publicSealStock(p, stock);
    if (sample && sample.t === p.thickness) return sample;
    if (p.length !== 120 || p.width !== 80 || p.depth !== 150) return;
    const key = stock === 'corrugated-custom' && (p.thickness === .8 || p.thickness === .9)
        ? stock + '-' + p.thickness : stock;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) <= 1e-7) return row;
}

// Reading order of the 27 editable faces, from the glue seam to the last side.
const order = [
    'glue', 'back', 'top-back', 'top-back-lip', 'top-glue-ext', 'top-glue-lip', 'bottom-back',
    'side-1', 'top-dust-side-1', 'top-gusset-side-1-a', 'top-gusset-side-1-b',
    'top-gusset-side-1-lip-a', 'top-gusset-side-1-lip-b', 'bottom-dust-side-1',
    'front', 'top-front', 'top-front-lip', 'top-front-fold', 'top-front-tab', 'bottom-front',
    'side-2', 'top-dust-side-2', 'top-gusset-side-2-a', 'top-gusset-side-2-b',
    'top-gusset-side-2-lip-a', 'top-gusset-side-2-lip-b', 'bottom-dust-side-2',
];

// Derive the cut and all 35 scores from the individual face boundaries.
// The reference perimeter and score list are reserved for the DXF test.
export function measuredSealEnd(params: BoxParams, panels: Panel[], bleed: number): DielineResult | undefined {
    const row = sealEndProfile(params);
    if (!row) return;

    const edges = new Map<string, Panel>();
    const key = (p: Pt) => p.x + ',' + p.y;
    const scores: string[] = [];
    row.faces.forEach((path, i) => {
        const panel = panels.find(p => p.id === order[i])!;
        const vertices = svgPathToPolylines(path, { precise: true })[0].pts.map(p => roundPt(p));
        const face = vertices.filter((v, j) => !j || distance(v, vertices[j - 1]) > 0);
        if (!distance(face[0], face.at(-1)!)) face.pop();
        panel.polygon = signedArea(face) * signedArea(panel.polygon) < 0 ? face.reverse() : face;
        delete panel.creases;
        delete panel.hinge;

        // Every shared edge is either a parent hinge or an extra score
        // joining adjacent gussets. Open edges belong to the outer cut.
        face.forEach((a, j) => {
            const b = face[(j + 1) % face.length];
            const edge = [key(a), key(b)].sort().join('/');
            const other = edges.get(edge);
            if (!other) {
                edges.set(edge, panel);
                return;
            }
            const score = { a, b };
            scores.push(segmentToPath(score));
            if (panel.parentId === other.id) panel.hinge = score;
            else if (other.parentId === panel.id) other.hinge = score;
            else (panel.creases ??= []).push(score);
        });
    });

    const measuredMargin = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measuredMargin ? 0 : bleed, tidyBleed: true });
    const margin = measuredMargin
        ? svgPathToPolylines(row.bleed, { precise: true }).map(c => polygonToPath(c.pts.map(q => pt(q.x - bleed, q.y - bleed)))).join(' ')
        : sheet.bleedPath;
    return {
        ...sheet, bleed, dxfBleed: bleed > 0, bleedPath: bleed ? margin : '',
        cutPath: union(sheet.panels.map(p => p.polygon)).map(polygonToPath).join(' '),
        creasePaths: scores,
    };
}
