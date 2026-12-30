import type { BoxParams, DielineResult, FlapKey, Panel, Pt } from '../../../types/design';
import materials from '../reference/sleeve-150120-materials.json';
import { SAFE_MM } from '../result';
import { bounds, offset, polygonsToPath, union, type Segment } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import { generateSleeve } from './trays';
import { dims } from './parts';
import { nameFaces, sleevePanels, splitFaces, SLEEVE_TREE_SIZE } from './sleeve150120Faces';

// Pacdora 150120 "Sleeve Box with Tuck Front", Manufacture 300 × 200 × 60 mm.
// Sixteen stocks captured from the editor drawing per material option
// (reference/pacdora-captures/150120-mat-*.json); paperboard carries a 3 mm bleed with one cut
// loop, flutes a 5 mm bleed with the tuck/lock slots as extra loops. 350g kraft is not offered
// yet: its capture is pending (Pacdora gated the material behind a sign-in wall).

type Row = (typeof materials)[keyof typeof materials];
type Drawing = {
    t: number;
    cuts: { pts: Pt[]; closed: boolean }[];
    folds: Segment[];
    bleed: Pt[][];
    faces: Record<string, Pt[]>;
    holes: Pt[][];
};

export const SLEEVE_STOCKS = Object.keys(materials) as (keyof typeof materials)[];

export function sleeveRow(stock: string | undefined): Row | undefined {
    return stock && Object.hasOwn(materials, stock) ? materials[stock as keyof typeof materials] : undefined;
}

/** The recorded caliper of a stock option: paperboard is fixed on Pacdora, flutes start here. */
export function sleeveCaliper(stock: string | undefined) {
    return sleeveRow(stock)?.t;
}

export const isSleevePaperboard = (stock: string) => !stock.startsWith('corrugated-');

const cache = new Map<string, Drawing>();
const area = (loop: Pt[]) => {
    let s = 0;
    for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; s += a.x * b.y - b.x * a.y; }
    return Math.abs(s) / 2;
};

/** A captured editor drawing as repo geometry: arcs flattened, bleed moved back from its own group. */
function captureDrawing(stock: string): Drawing | undefined {
    const row = sleeveRow(stock);
    if (!row) return;
    const key = 'capture:' + stock;
    if (!cache.has(key)) {
        const cuts = row.cut.flatMap((d) => svgPathToPolylines(d, { precise: true }));
        const folds = row.scores.map(([x1, y1, x2, y2]) => ({ a: { x: x1, y: y1 }, b: { x: x2, y: y2 } }));
        const bleed = svgPathToPolylines(row.bleed, { precise: true }).map((c) => c.pts.map((p) => ({ x: p.x - row.bleedMm, y: p.y - row.bleedMm })));
        const isClosed = (c: { pts: Pt[]; closed: boolean }) => c.closed || (c.pts.length > 2 && Math.hypot(c.pts[0].x - c.pts[c.pts.length - 1].x, c.pts[0].y - c.pts[c.pts.length - 1].y) < 1e-3);
        const closed = cuts.filter(isClosed).map((c) => c.pts);
        // Open cut chains (paperboard tuck/lock slots) are slit walls; each segment of the chain counts.
        const slits = cuts.filter((c) => !isClosed(c) && c.pts.length >= 2).flatMap((c) => c.pts.slice(1).map((p, i) => ({ a: c.pts[i], b: p })));
        // The sheet holds two piece outlines (tray and sleeve); small closed loops are the flute
        // tuck/lock slot cut-outs. Both outlines are split along the creases; the slots become holes.
        const outlines = closed.filter((l) => area(l) > 20000);
        const slotLoops = closed.filter((l) => area(l) <= 20000);
        const split = outlines.length ? splitFaces(outlines, folds, slits) : { faces: [], holes: [] };
        cache.set(key, {
            t: row.t, cuts, folds, bleed,
            faces: nameFaces(split.faces, { w: row.w, h: row.h }),
            holes: [...split.holes, ...slotLoops],
        });
    }
    return cache.get(key);
}

/**
 * The measured stock for the live design. The editor may hand us a bare family ("white", "kraft",
 * …) before a grade is chosen, so resolve to the grade whose caliper matches the current thickness
 * (within the family when one is named). Returns undefined for a thickness no captured stock has.
 */
function resolveStock(params: BoxParams): string | undefined {
    const { t } = dims(params);
    const raw = params.measuredEditorStock;
    if (raw && sleeveRow(raw) && Math.abs(t - sleeveRow(raw)!.t) < 1e-6) return raw;
    const fam = typeof raw === 'string' ? raw.split('-')[0] : undefined;
    const entries = Object.entries(materials) as [string, Row][];
    const byFam = fam ? entries.find(([k, r]) => k.startsWith(fam) && Math.abs(r.t - t) < 1e-6) : undefined;
    return (byFam ?? entries.find(([, r]) => Math.abs(r.t - t) < 1e-6))?.[0];
}

export function sleeveStock(params: BoxParams): string | undefined {
    return resolveStock(params);
}

function measuredDrawing(params: BoxParams): Drawing | undefined {
    const stock = resolveStock(params);
    return stock ? captureDrawing(stock) : undefined;
}

const measuredSize = (params: BoxParams) => {
    const { L, W, D } = dims(params);
    return Math.abs(L - 300) < 1e-6 && Math.abs(W - 200) < 1e-6 && Math.abs(D - 60) < 1e-6;
};

export function sleeveTuckProfile(params: BoxParams): boolean {
    return params.style === 'sleeve-mailer' && measuredSize(params) && !!measuredDrawing(params)
        && !Object.entries(params.options ?? {}).some(([, v]) => v);
}

/**
 * Pacdora's Details panel for 150120. All nine flap sizes are locked on Pacdora (shown, not edited),
 * so they display pinned at the captured defaults; only the bleed is chosen in the editor.
 */
const LOCKED: { key: FlapKey; mm: number }[] = [
    { key: 'sleeveCorner', mm: 80 },
    { key: 'sleeveLock', mm: 2 },
    { key: 'sleeveInner', mm: 61.5 },
    { key: 'sleeveLidSide', mm: 59.5 },
    { key: 'sleeveFront', mm: 52 },
    { key: 'sleeveLength', mm: 200 },
    { key: 'sleeveGlue', mm: 19 },
    { key: 'sleeveTray', mm: 20 },
];

export function sleeveSettings(params: BoxParams) {
    const unit = params.unit, factor = unit === 'in' ? 25.4 : 1;
    const defaultBleed = isSleevePaperboard(resolveStock(params) ?? params.measuredEditorStock ?? 'white-350g') ? 3 : 5;
    const input = params.flapSizes?.bleed;
    const mm = typeof input === 'number' && Number.isFinite(input) ? Math.min(10, Math.max(0, input * factor)) : defaultBleed;
    const fields: Record<string, { value: number; min: number; max: number; unit: string; mm: number }> = {
        bleed: { value: mm / factor, min: 0, max: 10 / factor, unit, mm },
    };
    for (const { key, mm: v } of LOCKED) fields[key] = { value: v / factor, min: v / factor, max: v / factor, unit, mm: v };
    return fields;
}

function sheet(drawing: Drawing, bleed: number, preview: DielineResult): DielineResult {
    const path = (pts: Pt[], closed: boolean) => 'M' + pts.map((p) => p.x + ' ' + p.y).join(' L') + (closed ? ' Z' : '');
    const flat: Panel[] = Object.entries(drawing.faces).map(([, polygon], i) => ({
        id: 'sleeve-flat-' + i, name: 'Face', side: 'outside' as const, foldAngle: 0, polygon,
    }));
    const polygons = flat.map((p) => p.polygon);
    const { width, height } = bounds(drawing.cuts.map((c) => c.pts));
    const tree = sleevePanels(drawing.faces, drawing.folds, drawing.holes);
    return {
        panels: tree.length === SLEEVE_TREE_SIZE ? tree : preview.panels,
        flatPanels: flat, bleed, overallSize: { width, height },
        safePath: polygons.length ? polygonsToPath(offset(polygons, -SAFE_MM)) : preview.safePath,
        cutPath: drawing.cuts.map((c) => path(c.pts, c.closed)).join(' '),
        creasePaths: drawing.folds.map((f) => path([f.a, f.b], false)),
        bleedPath: !bleed ? '' : (bleed === 3 || bleed === 5) && drawing.bleed.length ? drawing.bleed.map((b) => path(b, true)).join(' ') : polygonsToPath(offset(union(polygons), bleed, true)),
        dxfBleed: bleed > 0,
    };
}

export function generateSleeveTuck150120(params: BoxParams): DielineResult {
    const preview = generateSleeve({ ...params, style: 'sleeve' });
    if (!sleeveTuckProfile(params)) return preview;
    return sheet(measuredDrawing(params)!, sleeveSettings(params).bleed.mm, preview);
}

/** The captured editor drawing of a stock on its own (tests: it must match the capture). */
export function sleeveCaptureSheet(stock: string): DielineResult | undefined {
    const drawing = captureDrawing(stock);
    if (!drawing) return;
    const row = sleeveRow(stock)!;
    const preview = generateSleeve({ style: 'sleeve', length: 300, width: 200, depth: 60, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams);
    return sheet(drawing, row.bleedMm, preview);
}
