import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import white from '../reference/buckle-156410-white-350g.json';
import thick from '../reference/buckle-156410-e-2mm.json';
import standard from '../reference/buckle-156410.json';
import materials from '../reference/buckle-156410-materials.json';
import { SAFE_MM } from '../result';
import { bounds, offset, polygonsToPath, union, type Segment } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import { generateLockFlipTop } from './lock-flip-top';
import { dims } from './parts';
import { BUCKLE_TREE, bucklePanels, nameFaces, splitFaces } from './buckle156410Faces';

// Pacdora 156410 "Flip-top box with interlocking buckles", Manufacture 150 × 132 × 82 mm.
// Three stocks come from the downloaded DXF exports (fixtures/dielines/pacdora-156410, x - 30 and
// 604 - y); the other eleven from the editor drawing captured for each material option
// (reference/pacdora-captures/156410-mat-*.json). Both frames start at the cut's top-left corner.
// The DXF face loops follow cut/score intersections; loop 16 is the empty buckle slot.
const dxfNames = [
    'left', 'back', 'dust-rear-left', 'lid-left', 'lid', 'tuck', 'lid-right',
    'dust-rear-right', 'right', 'glue-right', 'front', 'dust-front-right',
    'front-return', 'front-inner', 'dust-front-left', 'glue-left', '',
    'left-return', 'right-return', 'base',
];
const knifeNameOf = Object.fromEntries(Object.entries(BUCKLE_TREE).map(([knife, spec]) => [spec.id, knife]));

type Row = (typeof materials)[keyof typeof materials];
type Drawing = {
    t: number;
    cuts: { pts: Pt[]; closed: boolean }[];
    folds: Segment[];
    bleed: Pt[][];
    /** Face loops by knife name (B, BL, …) and the cut-outs inside them. */
    faces: Record<string, Pt[]>;
    holes: Pt[][];
};

export const BUCKLE_STOCKS = Object.keys(materials) as (keyof typeof materials)[];

export function buckleRow(stock: string | undefined): Row | undefined {
    return stock && Object.hasOwn(materials, stock) ? materials[stock as keyof typeof materials] : undefined;
}

/** The recorded caliper of a stock option: paperboard is fixed on Pacdora, flutes start here. */
export function buckleCaliper(stock: string | undefined) {
    return buckleRow(stock)?.t;
}

export const isBucklePaperboard = (stock: string) => !stock.startsWith('corrugated-');

const toPt = ([x, y]: number[]): Pt => ({ x, y });
const cache = new Map<string, Drawing>();

/** A captured editor drawing as repo geometry: arcs flattened, bleed moved back from its own group. */
function captureDrawing(stock: string): Drawing | undefined {
    const row = buckleRow(stock);
    if (!row) return;
    const key = 'capture:' + stock;
    if (!cache.has(key)) {
        const cuts = row.cut.flatMap((d) => svgPathToPolylines(d, { precise: true }));
        const folds = row.scores.map(([x1, y1, x2, y2]) => ({ a: { x: x1, y: y1 }, b: { x: x2, y: y2 } }));
        const bleed = svgPathToPolylines(row.bleed, { precise: true }).map((c) => c.pts.map((p) => ({ x: p.x - row.bleedMm, y: p.y - row.bleedMm })));
        const loops = cuts.filter((c) => c.closed || (c.pts.length > 2 && Math.hypot(c.pts[0].x - c.pts[c.pts.length - 1].x, c.pts[0].y - c.pts[c.pts.length - 1].y) < 1e-3)).map((c) => c.pts);
        const slits = cuts.filter((c) => !c.closed && c.pts.length === 2).map((c) => ({ a: c.pts[0], b: c.pts[1] }));
        const split = splitFaces(loops, folds, slits);
        cache.set(key, { t: row.t, cuts, folds, bleed, faces: nameFaces(split.faces, { w: row.w, h: row.h }), holes: split.holes });
    }
    return cache.get(key);
}

function dxfDrawing(key: string, ref: typeof standard, t: number, faceSource?: string): Drawing {
    if (!cache.has(key)) {
        const faces: Record<string, Pt[]> = {};
        ref.faces.forEach((loop, i) => { if (dxfNames[i]) faces[knifeNameOf[dxfNames[i]]] = loop.map(toPt); });
        const captured = faceSource ? captureDrawing(faceSource) : undefined;
        cache.set(key, {
            t, cuts: ref.cuts.map((c) => ({ pts: c.map(toPt), closed: false })),
            folds: ref.folds.map((f) => ({ a: toPt(f[0]), b: toPt(f[1]) })), bleed: ref.bleeds.map((b) => b.map(toPt)),
            faces, holes: captured?.holes ?? [],
        });
    }
    return cache.get(key)!;
}

function measuredDrawing(params: BoxParams): Drawing | undefined {
    const { t } = dims(params);
    const stock = params.measuredEditorStock ?? 'corrugated-e';
    const at = (v: number) => Math.abs(t - v) < 1e-6;
    if (stock === 'white-350g' && at(.5)) return dxfDrawing('dxf:white', white, .5, 'white-350g');
    if (stock === 'corrugated-e' && at(2)) return dxfDrawing('dxf:e-2', thick, 2);
    if (stock === 'corrugated-e' && at(1.5)) return dxfDrawing('dxf:e', standard, 1.5, 'corrugated-e');
    const row = buckleRow(stock);
    return row && at(row.t) ? captureDrawing(stock) : undefined;
}

const measuredSize = (params: BoxParams) => {
    const { L, W, D } = dims(params);
    return Math.abs(L - 150) < 1e-6 && Math.abs(W - 132) < 1e-6 && Math.abs(D - 82) < 1e-6;
};

export function buckleProfile(params: BoxParams) {
    return params.style === 'buckle-lock-mailer' && params.construction === 'corrugated'
        && measuredSize(params) && !!measuredDrawing(params)
        && !Object.entries(params.options ?? {}).some(([, v]) => v)
        && !Object.entries(params.flapSizes ?? {}).some(([k, v]) => !['standard', 'bleed'].includes(k) && v !== undefined);
}

/** Pacdora offers no flap settings on this box; the editor keeps the bleed choice. */
export function buckleSettings(params: BoxParams) {
    const unit = params.unit, factor = unit === 'in' ? 25.4 : 1;
    const input = params.flapSizes?.bleed;
    const mm = typeof input === 'number' && Number.isFinite(input) ? Math.min(10, Math.max(0, input * factor)) : 5;
    return { bleed: { value: mm / factor, min: 0, max: 10 / factor, unit, mm } };
}

function sheet(drawing: Drawing, bleed: number, preview: DielineResult): DielineResult {
    const path = (pts: Pt[], closed: boolean) => 'M' + pts.map((p) => p.x + ' ' + p.y).join(' L') + (closed ? ' Z' : '');
    const flat: Panel[] = Object.entries(BUCKLE_TREE).flatMap(([knife, spec]) => drawing.faces[knife] ? [{
        id: 'lock-flip-' + spec.id, name: spec.id.replaceAll('-', ' '), side: 'outside' as const, foldAngle: 0, polygon: drawing.faces[knife],
    }] : []);
    const polygons = flat.map((p) => p.polygon);
    const { width, height } = bounds(drawing.cuts.map((c) => c.pts));
    const tree = bucklePanels(drawing.faces, drawing.folds, drawing.holes);
    return {
        panels: tree.length === Object.keys(BUCKLE_TREE).length ? tree : preview.panels,
        flatPanels: flat, bleed, overallSize: { width, height },
        safePath: polygonsToPath(offset(polygons, -SAFE_MM)),
        cutPath: drawing.cuts.map((c) => path(c.pts, c.closed)).join(' '),
        creasePaths: drawing.folds.map((f) => path([f.a, f.b], false)),
        bleedPath: !bleed ? '' : bleed === 5 ? drawing.bleed.map((b) => path(b, true)).join(' ') : polygonsToPath(offset(union(polygons), bleed, true)),
        dxfBleed: bleed > 0,
    };
}

export function generateBuckle(params: BoxParams): DielineResult {
    const preview = generateLockFlipTop({ ...params, style: 'flip-top' });
    if (!buckleProfile(params)) return preview;
    return sheet(measuredDrawing(params)!, buckleSettings(params).bleed.mm, preview);
}

/** The captured editor drawing of a stock on its own (tests: it must overlay the DXF export). */
export function buckleCaptureSheet(stock: string, bleed = 5): DielineResult | undefined {
    const drawing = captureDrawing(stock);
    if (!drawing) return;
    const row = buckleRow(stock)!;
    const preview = generateLockFlipTop({ style: 'flip-top', length: 150, width: 132, depth: 82, thickness: row.t, unit: 'mm', construction: 'corrugated' } as BoxParams);
    return sheet(drawing, bleed, preview);
}
