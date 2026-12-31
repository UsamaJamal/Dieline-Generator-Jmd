import { Clipper, Clipper64, FillRule, InternalClipper, Path64, Paths64 } from 'clipper2-js';
import type { BoxParams, BoxStyle, Pt } from '../../types/design';

/**
 * clipper2-js 1.2.x gives back one of the two lines' own end points when they meet there, and then
 * nudges that "copy" onto a scanline: the outline it is working on changes under it, and it loops
 * for ever or returns a broken outline. Hand it a real copy (points are values in the original).
 */
const intersectPoint = InternalClipper.getIntersectPoint.bind(InternalClipper);
InternalClipper.getIntersectPoint = (...lines) => {
    const { ip, success } = intersectPoint(...lines);
    return { ip: { x: ip.x, y: ip.y }, success };
};

/**
 * Geometry helpers for the dieline engine.
 *
 * Conventions (shared with the 2D editor and the 3D builder):
 * - All coordinates are millimetres.
 * - X grows to the right, Y grows downwards (same as SVG and Fabric).
 * - Polygons are closed implicitly: the last point connects back to the first.
 */

/**
 * clipper2-js keeps its sweep lines in a sorted list and searches and sorts all of it for every line added, a third
 * of the time of an outline with many rounds. Put each line in its place instead: the list comes out the same.
 */
type SweepLines = { items: number[]; add(item: number): void };
const sweepLines = (new Clipper64() as unknown as { _scanlineList: SweepLines })._scanlineList;
(Object.getPrototypeOf(sweepLines) as SweepLines).add = function (this: SweepLines, item: number) {
    let low = 0;
    let high = this.items.length;
    while (low < high) {
        const mid = (low + high) >> 1;
        if (this.items[mid] < item) low = mid + 1;
        else high = mid;
    }
    if (this.items[low] !== item) this.items.splice(low, 0, item);
};

/** Decimal places kept when rounding output coordinates (0.001 mm). */
export const PRECISION = 3;

/** Clipper works on integers, so coordinates are scaled by this factor first. */
const CLIPPER_SCALE = 1000;

export const MM_PER_INCH = 25.4;

export function pt(x: number, y: number): Pt {
    return { x, y };
}

export function add(a: Pt, b: Pt): Pt {
    return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Pt, b: Pt): Pt {
    return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(p: Pt, factor: number): Pt {
    return { x: p.x * factor, y: p.y * factor };
}

export function distance(a: Pt, b: Pt): number {
    return Math.hypot(b.x - a.x, b.y - a.y);
}

export function round(value: number, places = PRECISION): number {
    const f = 10 ** places;
    const r = Math.round(value * f) / f;
    // Avoid "-0" in generated SVG / JSON.
    return Object.is(r, -0) ? 0 : r;
}

export function roundPt(p: Pt, places = PRECISION): Pt {
    return { x: round(p.x, places), y: round(p.y, places) };
}

export function toMm(value: number, unit: 'mm' | 'in'): number {
    return unit === 'in' ? value * MM_PER_INCH : value;
}

export function fromMm(value: number, unit: 'mm' | 'in'): number {
    return unit === 'in' ? value / MM_PER_INCH : value;
}

/**
 * The boxes that take a size typed in inches as Pacdora does: turned to millimetres and rounded to 0.01 mm before
 * anything is drawn (7.875 in is 200.025 mm, drawn 200.02; a 0.04 in board 1.02). Read on Pacdora's 360130 at four
 * inch sizes on 28 December 2026 (fixtures/dielines/flip-top-luxury-rigid-box-360130-inches.json); the other nine
 * are taken to follow the same rule, which was not read on them. Every other box keeps its unrounded inches.
 */
const ROUNDS_INCHES: ReadonlySet<BoxStyle> = new Set<BoxStyle>([
    'cake-handle', 'tuck-end-handle', 'six-grid', 'lock-end', 'flip-top-fixed', 'ampoule-lock-top', 'gift-sleeve-128024', 'gusseted-polygon-tube', 'rotating-gift', 'rigid-flip-top-luxury', 'flip-top-folio', 'rigid-box-with-lid',
    'rigid-luxury-360090', 'fefco-0471', 'hanging-flip-top-window', 'slide-square-gift', 'rigid-luxury-360151', 'rigid-square-drawer', 'rigid-book-handle', 'rigid-lotion-flip-top',
]);

/**
 * Of these, the boxes an exact half was read on, and there it always goes down, in every size mode: 4.375 in (111.125 mm) is drawn 111.12
 * (31 December 2026). The six others (11208301, 112043, 156260, 156000, 102051, 16302001) keep toFixed's way up until such a half is read on them.
 */
const HALF_INCHES_DOWN: ReadonlySet<BoxStyle> = new Set<BoxStyle>([
    'rigid-book-handle', 'ampoule-lock-top', 'rotating-gift', 'gusseted-polygon-tube', 'rigid-lotion-flip-top', 'six-grid', 'lock-end', 'gift-sleeve-128024', 'flip-top-fixed',
    'rigid-square-drawer', 'rigid-luxury-360090', 'rigid-flip-top-luxury', 'rigid-box-with-lid', 'rigid-luxury-360151',
]);

/** Whether this box's typed inches are drawn to the hundredth of a millimetre (`ROUNDS_INCHES`). */
export const roundsInches = ({ style, unit }: Partial<Pick<BoxParams, 'style' | 'unit'>>): boolean => unit === 'in' && !!style && ROUNDS_INCHES.has(style);

/** A box's length, width, height or board thickness in the millimetres it is drawn with. A size in mm is never touched. */
export function sizeToMm(value: number, box: Partial<Pick<BoxParams, 'style' | 'unit'>>): number {
    const mm = toMm(value, box.unit ?? 'mm');
    // As toFixed rounds: 3.375 in (85.725 mm) is drawn 85.72 and 5.125 in 130.17 (156000, 29 December 2026).
    if (!roundsInches(box)) return mm;
    return Number((box.style && HALF_INCHES_DOWN.has(box.style) ? mm - 1e-9 : mm).toFixed(2));
}

/** A size in its unit as the editor shows it: 4 decimals in inches (as Pacdora), 1 in mm. */
export function roundSize(value: number, unit: 'mm' | 'in'): number {
    return round(value, unit === 'in' ? 4 : 1);
}

export function convertStoredDimension(value: number, from: 'mm' | 'in', to: 'mm' | 'in'): number {
    return from === to ? value : round(fromMm(toMm(value, from), to), 8);
}

/** Presentation precision for measured dimensions, never a geometry input. */
export function measuredDimensionValue(valueMm: number, unit: 'mm' | 'in' = 'mm'): number {
    return round(fromMm(valueMm, unit), unit === 'in' ? 4 : 2);
}

export function formatMeasuredDimension(valueMm: number, unit: 'mm' | 'in' = 'mm'): string {
    return `${measuredDimensionValue(valueMm, unit)} ${unit}`;
}

/** A board's thickness in its unit: 4 decimals in inches, 2 in mm (210 g paperboard is 0.27 mm, 0.0106 in). */
export function roundThickness(value: number, unit: 'mm' | 'in'): number {
    return round(value, unit === 'in' ? 4 : 2);
}

/** Axis-aligned rectangle as a clockwise (in screen space) polygon. */
export function rect(x: number, y: number, width: number, height: number): Pt[] {
    return [pt(x, y), pt(x + width, y), pt(x + width, y + height), pt(x, y + height)];
}

export function translate(polygon: Pt[], dx: number, dy: number): Pt[] {
    return polygon.map((p) => pt(p.x + dx, p.y + dy));
}

/** Signed area (shoelace). Positive = clockwise on screen (Y down). */
export function signedArea(polygon: Pt[]): number {
    let sum = 0;
    for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i];
        const b = polygon[(i + 1) % polygon.length];
        sum += a.x * b.y - b.x * a.y;
    }
    return sum / 2;
}

export function area(polygon: Pt[]): number {
    return Math.abs(signedArea(polygon));
}

export function centroid(polygon: Pt[]): Pt {
    const a = signedArea(polygon);
    if (Math.abs(a) < 1e-9) {
        const s = polygon.reduce((acc, p) => add(acc, p), pt(0, 0));
        return scale(s, 1 / polygon.length);
    }
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < polygon.length; i++) {
        const p = polygon[i];
        const q = polygon[(i + 1) % polygon.length];
        const cross = p.x * q.y - q.x * p.y;
        cx += (p.x + q.x) * cross;
        cy += (p.y + q.y) * cross;
    }
    return pt(cx / (6 * a), cy / (6 * a));
}

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };

export function bounds(polygons: Pt[][]): Bounds {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const poly of polygons) {
        for (const p of poly) {
            minX = Math.min(minX, p.x);
            minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x);
            maxY = Math.max(maxY, p.y);
        }
    }
    if (!Number.isFinite(minX)) {
        return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    }
    // Coordinates are kept to PRECISION decimals, so a size is too: rounding
    // here drops subtraction noise (e.g. a 341.6 x 241.6 tray floor measured
    // as 341.59999999999997 x 241.60000000000002) from overall/per-piece sizes.
    // Only subtraction noise is dropped: a size that is a true fraction (645.414214) keeps its digits.
    const snap = (v: number) => (Math.abs(v - round(v)) < 1e-9 ? round(v) : v);
    return { minX, minY, maxX, maxY, width: snap(maxX - minX), height: snap(maxY - minY) };
}

/** Even-odd point-in-polygon test. Points exactly on an edge may go either way. */
export function pointInPolygon(p: Pt, polygon: Pt[]): boolean {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i];
        const b = polygon[j];
        if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
            inside = !inside;
        }
    }
    return inside;
}

/* ------------------------------------------------------------------ */
/* Clipper2 wrappers                                                   */
/* ------------------------------------------------------------------ */

/**
 * In Clipper's integers, without points that fall on the one before them: Clipper is meant to drop
 * those, but clipper2-js 1.2.x compares points by reference, keeps them, and can then loop for ever.
 */
function toPath64(polygon: Pt[]): Path64 {
    const path = new Path64();
    const same = (a: { x: number; y: number } | undefined, b: { x: number; y: number }) => !!a && a.x === b.x && a.y === b.y;
    for (const p of polygon) {
        const q = { x: Math.round(p.x * CLIPPER_SCALE), y: Math.round(p.y * CLIPPER_SCALE) };
        if (!same(path[path.length - 1], q)) path.push(q);
    }
    while (path.length > 1 && same(path[0], path[path.length - 1])) path.pop();
    return path;
}

function toPaths64(polygons: Pt[][]): Paths64 {
    const paths = new Paths64();
    for (const poly of polygons) {
        const path = toPath64(poly);
        // Nor one so thin that rounding leaves it without an area.
        if (path.length >= 3 && signedArea(path) !== 0) paths.push(path);
    }
    return paths;
}

function fromPaths64(paths: Paths64): Pt[][] {
    return paths.map((path) => path.map((p) => roundPt(pt(p.x / CLIPPER_SCALE, p.y / CLIPPER_SCALE))));
}

/** Remove consecutive duplicate vertices, 180° hairline spikes, and strictly collinear points. */
export function cleanPolygon(polygon: Pt[]): Pt[] {
    let pts = [...polygon];
    let changed = true;
    while (changed && pts.length >= 3) {
        changed = false;
        const deduped: Pt[] = [];
        for (const p of pts) {
            const last = deduped[deduped.length - 1];
            if (!last || distance(last, p) > 1e-3) deduped.push(p);
            else changed = true;
        }
        if (deduped.length > 1 && distance(deduped[0], deduped[deduped.length - 1]) <= 1e-3) {
            deduped.pop();
            changed = true;
        }
        const out: Pt[] = [];
        for (let i = 0; i < deduped.length; i++) {
            const prev = deduped[(i - 1 + deduped.length) % deduped.length];
            const cur = deduped[i];
            const next = deduped[(i + 1) % deduped.length];
            const v1 = sub(cur, prev);
            const v2 = sub(next, cur);
            const l1 = Math.hypot(v1.x, v1.y);
            const l2 = Math.hypot(v2.x, v2.y);
            if (l1 < 1e-3 || l2 < 1e-3) {
                changed = true;
                continue;
            }
            // Drop collinear straight pass-throughs AND sharp 180° hairline spikes (prev ≈ next or zero-width foldback).
            const cross = Math.abs(v1.x * v2.y - v1.y * v2.x) / (l1 * l2);
            const dot = (v1.x * v2.x + v1.y * v2.y) / (l1 * l2);
            if (cross < 1e-4 && (dot > 0 || dot < -0.9999)) {
                changed = true;
                continue;
            }
            out.push(roundPt(cur));
        }
        pts = out;
    }
    return pts.length >= 3 && area(pts) > 0.5 ? pts : [];
}

/** Sample points along a circular arc from `startRad` to `endRad` (inclusive). */
export function arcPoints(center: Pt, radius: number, startRad: number, endRad: number, segments = 10): Pt[] {
    const steps = Math.max(2, segments);
    const out: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
        const a = startRad + ((endRad - startRad) * i) / steps;
        out.push(pt(center.x + radius * Math.cos(a), center.y + radius * Math.sin(a)));
    }
    return out;
}

/**
 * Union of solid polygons. Each input is treated as filled whatever its winding
 * (inputs are re-oriented first, otherwise opposite windings would cancel out under
 * the non-zero rule). Returns outer outlines and any holes.
 */
/**
 * The parts of `subject` (outlines and holes, even-odd) that lie inside `clip`. Returns outer
 * outlines and holes, unsorted.
 */
export function intersect(subject: Pt[][], clip: Pt[][]): Pt[][] {
    return fromPaths64(Clipper.Intersect(toPaths64(subject), toPaths64(clip), FillRule.EvenOdd));
}

/** `subject` (even-odd: a second loop inside the first is a hole) with `clip` taken away. */
export function difference(subject: Pt[][], clip: Pt[][]): Pt[][] {
    return fromPaths64(Clipper.Difference(toPaths64(subject), toPaths64(clip), FillRule.EvenOdd));
}

export function union(polygons: Pt[][]): Pt[][] {
    const solid = polygons.filter((p) => p.length >= 3 && Math.abs(signedArea(p)) > 1e-9).map((p) => (signedArea(p) < 0 ? [...p].reverse() : p));
    if (solid.length === 0) {
        return [];
    }
    return fromPaths64(Clipper.Union(toPaths64(solid), undefined, FillRule.NonZero))
        .map(cleanPolygon)
        .filter((p) => p.length >= 3 && Math.abs(signedArea(p)) > 1e-4);
}

/** Outline edges shorter than this (mm) are left out of the bleed sweep. */
const BLEED_MIN_EDGE = 0.05;

/** The polygon without points closer than `min` to the last one kept (nor to the first). */
function withoutTinyEdges(poly: Pt[], min: number): Pt[] {
    const out: Pt[] = [];
    for (const p of poly) {
        if (!out.length || distance(out[out.length - 1], p) >= min) out.push(p);
    }
    while (out.length > 3 && distance(out[0], out[out.length - 1]) < min) out.pop();
    return out.length >= 3 ? out : poly;
}

/** Outlines with more points than this are eroded piece by piece (erodeConcave). */
const MAX_POINTS_AT_ONCE = 48;

/** Longest miter allowed, as a multiple of delta; sharper corners get bevelled. */
const MITER_LIMIT = 2;

function edgeBandPieces(poly: Pt[], delta: number, tidy = false): Pt[][] {
    const { bands, corners } = edgeBands(poly, delta, tidy);
    return [...bands, ...corners];
}

/**
 * A band 2 × delta wide along every edge of the polygon, and a piece filling each corner between them.
 * `tidy` leaves out the pieces on the side the edges turn to: the bands overlap there, and next to an
 * edge shorter than delta the piece would stick out of them as a spur.
 */
function edgeBands(poly: Pt[], delta: number, tidy = false): { bands: Pt[][]; corners: Pt[][] } {
    const bands: Pt[][] = [];
    const corners: Pt[][] = [];
    const edges = polygonEdges(poly);
    const normals = edges
        .map(({ a, b }) => {
            const len = distance(a, b);
            if (len < 1e-4) return null;
            const u = scale(sub(b, a), 1 / len);
            return pt(-u.y, u.x);
        })
        .filter((n): n is Pt => n !== null);
    if (normals.length !== edges.length) return { bands, corners };

    edges.forEach(({ a, b }, i) => {
        const n = scale(normals[i], delta);
        bands.push([add(a, n), add(b, n), sub(b, n), sub(a, n)]);
    });
    edges.forEach(({ a: v }, i) => {
        const n1 = normals[(i - 1 + edges.length) % edges.length];
        const n2 = normals[i];
        const turn = n1.x * n2.y - n1.y * n2.x;
        for (const s of [1, -1]) {
            if (tidy && turn * s > 1e-9) continue;
            const p1 = add(v, scale(n1, s * delta));
            const p2 = add(v, scale(n2, s * delta));
            const cos = n1.x * n2.x + n1.y * n2.y;
            const miterLen = cos > -0.999 ? Math.sqrt(2 / (1 + cos)) : Infinity;
            if (miterLen <= MITER_LIMIT) {
                const m = scale(add(n1, n2), (s * delta) / (1 + cos));
                corners.push([v, p1, add(v, m), p2]);
            } else {
                corners.push([v, p1, p2]);
            }
        }
    });
    return { bands, corners };
}

/**
 * Grow polygons by `delta` mm (bleed). Merges touching panels first so internal shared seams
 * never create miter wedges, then sweeps each boundary edge and corner and cleans up tiny
 * Clipper sliver polygons / duplicate points.
 *
 * Note: clipper2-js 1.2.x `InflatePaths` returns broken outlines, so it is not used here.
 */
function grow(polygons: Pt[][], delta: number, tidy: boolean): Pt[][] {
    const base = union(polygons)
        .map(cleanPolygon)
        .filter((p) => p.length >= 3);
    if (base.length === 0) return [];
    const keep = (p: Pt[]) => p.length >= 3 && (signedArea(p) > 0 || area(p) > 25);
    const pieces: Pt[][] = [...base];
    for (const poly of base) pieces.push(...edgeBandPieces(poly, delta, tidy));
    // Large unions of overlapping edge sweeps can stall Clipper for certain dimensions.
    // Merge small batches so no single operation has to process the whole sweep at once.
    let accumulated = pieces.slice(0, 1);
    for (let i = 1; i < pieces.length; i += 8) accumulated = union([...accumulated, ...pieces.slice(i, i + 8)]);
    const grown = accumulated.map(cleanPolygon).filter(keep);
    // Clipper's union of all the pieces at once can come back broken, long slanted edges cutting
    // across the sheet, when the outline has hair-thin steps (sizes converted from inches leave
    // 0.01 mm ones). Then every corner of the sheet is no longer inside it: sweep again without
    // the thin steps, merging the edge bands first and the corner pieces after.
    if (base.every((poly) => poly.every((q) => grown.some((g) => pointInPolygon(q, g))))) return grown;
    const sweeps = base.map((poly) => edgeBands(withoutTinyEdges(poly, BLEED_MIN_EDGE), delta, tidy));
    const banded = union([...base, ...sweeps.flatMap((s) => s.bands)]);
    return union([...banded, ...sweeps.flatMap((s) => s.corners)])
        .map(cleanPolygon)
        .filter(keep);
}

function lineIntersection(p1: Pt, d1: Pt, p2: Pt, d2: Pt): Pt | null {
    const cross = d1.x * d2.y - d1.y * d2.x;
    if (Math.abs(cross) < 1e-12) return null;
    const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / cross;
    return add(p1, scale(d1, t));
}

function isConvexPolygon(polygon: Pt[]): boolean {
    if (polygon.length < 3) return false;
    const sign = Math.sign(signedArea(polygon));
    if (sign === 0) return false;
    for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i];
        const b = polygon[(i + 1) % polygon.length];
        const c = polygon[(i + 2) % polygon.length];
        const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
        if (Math.abs(cross) > 1e-6 && Math.sign(cross) !== sign) return false;
    }
    return true;
}

function erodeConcave(polygon: Pt[], delta: number): Pt[][] {
    const orient = signedArea(polygon) < 0 ? [...polygon].reverse() : polygon;
    const cleaned = cleanPolygon(orient);
    if (cleaned.length < 3) return [];
    const pieces = edgeBandPieces(cleaned, delta);
    let left = toPaths64([cleaned]);
    if (cleaned.length <= MAX_POINTS_AT_ONCE) {
        const band = union(pieces);
        if (!band.length) return [];
        left = Clipper.Difference(left, toPaths64(band), FillRule.NonZero);
    } else {
        // Merging all the pieces of an outline with many rounded corners can stall Clipper for certain
        // dimensions (see grow): take them off a few at a time.
        const solid = pieces.filter((p) => Math.abs(signedArea(p)) > 1e-9).map((p) => (signedArea(p) < 0 ? [...p].reverse() : p));
        for (let i = 0; i < solid.length; i += 8) left = Clipper.Difference(left, toPaths64(solid.slice(i, i + 8)), FillRule.NonZero);
    }
    return fromPaths64(left).map(cleanPolygon).filter((p) => p.length >= 3 && signedArea(p) > 0);
}

/**
 * Shrink a convex polygon by `delta` mm with mitred corners (safe zone).
 * Returns null when the polygon disappears.
 */
function shrinkConvex(polygon: Pt[], delta: number): Pt[] | null {
    const edges = polygonEdges(polygon);
    if (edges.length < 3) return null;
    const orientation = Math.sign(signedArea(polygon));
    // Inward normal: for a clockwise (screen) polygon it is the right-hand normal of each edge.
    const lines = edges.map(({ a, b }) => {
        const d = scale(sub(b, a), 1 / distance(a, b));
        const inward = orientation > 0 ? pt(-d.y, d.x) : pt(d.y, -d.x);
        return { p: add(a, scale(inward, delta)), d };
    });
    const out: Pt[] = [];
    for (let i = 0; i < lines.length; i++) {
        const prev = lines[(i - 1 + lines.length) % lines.length];
        const cur = lines[i];
        const x = lineIntersection(prev.p, prev.d, cur.p, cur.d);
        if (x) out.push(roundPt(x));
    }
    const shrunk = out.filter((p, i) => distance(p, out[(i + 1) % out.length]) > 1e-6);
    if (shrunk.length < 3) return null;
    const a = signedArea(shrunk);
    // Collapsed or inverted: the polygon was thinner than 2×delta.
    if (Math.sign(a) !== orientation || Math.abs(a) < 1e-6) return null;
    // An inverted edge means a side vanished; check every edge still runs the same way.
    for (let i = 0; i < shrunk.length && shrunk.length === edges.length; i++) {
        const before = sub(edges[i].b, edges[i].a);
        const after = sub(shrunk[(i + 1) % shrunk.length], shrunk[i]);
        if (before.x * after.x + before.y * after.y < 0) return null;
    }
    return shrunk;
}

function shrinkPolygon(polygon: Pt[], delta: number): Pt[][] {
    if (isConvexPolygon(polygon)) {
        const shrunk = shrinkConvex(polygon, delta);
        return shrunk ? [shrunk] : [];
    }
    return erodeConcave(polygon, delta);
}

/**
 * Offset closed polygons by `delta` mm: positive grows and merges them (bleed),
 * negative shrinks each panel on its own (safe zone, handling both convex and concave panels).
 * Polygons that shrink away are dropped. `tidy` keeps a wide bleed free of spurs (see edgeBands).
 */
export function offset(polygons: Pt[][], delta: number, tidy = false): Pt[][] {
    if (polygons.length === 0 || delta === 0) {
        return polygons.map((p) => p.map((q) => roundPt(q)));
    }
    if (delta > 0) {
        return grow(polygons, delta, tidy).filter((poly) => poly.length >= 3);
    }
    return polygons.flatMap((p) => shrinkPolygon(p, -delta));
}

/* ------------------------------------------------------------------ */
/* Segments: used to split panel edges into cut vs crease lines        */
/* ------------------------------------------------------------------ */

export type Segment = { a: Pt; b: Pt };

export function polygonEdges(polygon: Pt[]): Segment[] {
    const edges: Segment[] = [];
    for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i];
        const b = polygon[(i + 1) % polygon.length];
        if (distance(a, b) > 1e-9) {
            edges.push({ a, b });
        }
    }
    return edges;
}

type LineGroup = {
    /** unit direction, normalised so that it points into the +x half-plane (or +y when vertical) */
    dir: Pt;
    /** a point on the line closest to the origin */
    origin: Pt;
    intervals: [number, number][];
};

const EPS = 1e-6;

function lineKey(seg: Segment): { dir: Pt; origin: Pt; t0: number; t1: number } {
    let d = sub(seg.b, seg.a);
    const len = Math.hypot(d.x, d.y);
    d = scale(d, 1 / len);
    if (d.x < -EPS || (Math.abs(d.x) <= EPS && d.y < 0)) {
        d = scale(d, -1);
    }
    // Perpendicular foot from origin onto the line.
    const t = seg.a.x * d.x + seg.a.y * d.y;
    const origin = sub(seg.a, scale(d, t));
    const ta = t;
    const tb = seg.b.x * d.x + seg.b.y * d.y;
    return { dir: d, origin, t0: Math.min(ta, tb), t1: Math.max(ta, tb) };
}

function mergeIntervals(intervals: [number, number][]): [number, number][] {
    const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
    const out: [number, number][] = [];
    for (const iv of sorted) {
        const last = out[out.length - 1];
        if (last && iv[0] <= last[1] + EPS) {
            last[1] = Math.max(last[1], iv[1]);
        } else {
            out.push([iv[0], iv[1]]);
        }
    }
    return out;
}

function subtractIntervals(base: [number, number][], remove: [number, number][]): [number, number][] {
    let result = base;
    for (const [r0, r1] of remove) {
        const next: [number, number][] = [];
        for (const [b0, b1] of result) {
            if (r1 <= b0 + EPS || r0 >= b1 - EPS) {
                next.push([b0, b1]);
                continue;
            }
            if (r0 > b0 + EPS) next.push([b0, r0]);
            if (r1 < b1 - EPS) next.push([r1, b1]);
        }
        result = next;
    }
    return result;
}

function groupByLine(segments: Segment[]): LineGroup[] {
    const groups: LineGroup[] = [];
    for (const seg of segments) {
        const k = lineKey(seg);
        let group = groups.find((g) => Math.abs(g.dir.x - k.dir.x) < EPS && Math.abs(g.dir.y - k.dir.y) < EPS && distance(g.origin, k.origin) < 1e-4);
        if (!group) {
            group = { dir: k.dir, origin: k.origin, intervals: [] };
            groups.push(group);
        }
        group.intervals.push([k.t0, k.t1]);
    }
    return groups;
}

/**
 * Merge collinear, overlapping segments and remove the parts covered by `exclude`.
 * Used to turn "every panel edge" into "cut lines" by removing the hinge (crease) segments,
 * so the cutter never runs twice over the same line.
 */
export function mergeSegments(segments: Segment[], exclude: Segment[] = []): Segment[] {
    const groups = groupByLine(segments);
    const excludeGroups = groupByLine(exclude);
    const out: Segment[] = [];
    for (const g of groups) {
        let intervals = mergeIntervals(g.intervals);
        const ex = excludeGroups.find(
            (e) => Math.abs(e.dir.x - g.dir.x) < EPS && Math.abs(e.dir.y - g.dir.y) < EPS && distance(e.origin, g.origin) < 1e-4,
        );
        if (ex) {
            intervals = subtractIntervals(intervals, mergeIntervals(ex.intervals));
        }
        for (const [t0, t1] of intervals) {
            if (t1 - t0 > EPS) {
                out.push({ a: roundPt(add(g.origin, scale(g.dir, t0))), b: roundPt(add(g.origin, scale(g.dir, t1))) });
            }
        }
    }
    return out;
}

/* ------------------------------------------------------------------ */
/* SVG path strings                                                    */
/* ------------------------------------------------------------------ */

function fmt(n: number): string {
    return String(round(n));
}

export function polygonToPath(polygon: Pt[]): string {
    if (polygon.length === 0) return '';
    const [first, ...rest] = polygon;
    return `M${fmt(first.x)} ${fmt(first.y)}` + rest.map((p) => ` L${fmt(p.x)} ${fmt(p.y)}`).join('') + ' Z';
}

export function polygonsToPath(polygons: Pt[][]): string {
    return polygons.map(polygonToPath).filter(Boolean).join(' ');
}

export function segmentToPath(seg: Segment): string {
    return `M${fmt(seg.a.x)} ${fmt(seg.a.y)} L${fmt(seg.b.x)} ${fmt(seg.b.y)}`;
}

/**
 * Join segments that share end points into polylines, so the SVG/PDF has fewer, longer paths.
 */
export function segmentsToPath(segments: Segment[]): string {
    const remaining = segments.map((s) => ({ ...s }));
    const polylines: Pt[][] = [];
    const same = (p: Pt, q: Pt) => distance(p, q) < 1e-4;
    while (remaining.length) {
        const seg = remaining.shift()!;
        const line: Pt[] = [seg.a, seg.b];
        let extended = true;
        while (extended) {
            extended = false;
            for (let i = 0; i < remaining.length; i++) {
                const s = remaining[i];
                const head = line[0];
                const tail = line[line.length - 1];
                if (same(s.a, tail)) line.push(s.b);
                else if (same(s.b, tail)) line.push(s.a);
                else if (same(s.b, head)) line.unshift(s.a);
                else if (same(s.a, head)) line.unshift(s.b);
                else continue;
                remaining.splice(i, 1);
                extended = true;
                break;
            }
        }
        polylines.push(line);
    }
    return polylines
        .map((line) => {
            const closed = line.length > 2 && same(line[0], line[line.length - 1]);
            const pts = closed ? line.slice(0, -1) : line;
            const d =
                `M${fmt(pts[0].x)} ${fmt(pts[0].y)}` +
                pts
                    .slice(1)
                    .map((p) => ` L${fmt(p.x)} ${fmt(p.y)}`)
                    .join('');
            return closed ? `${d} Z` : d;
        })
        .join(' ');
}

/**
 * Mirror an engine-made SVG path left-right around x = width / 2.
 * The inside of a sheet is the mirror image of its outside. Every coordinate
 * pair is mirrored, including curve control points (C commands, e.g. the
 * circles on a rigid board), not just M/L end points.
 *
 * Arc (A) commands need more than mirroring their end point: rx/ry and the
 * large-arc flag stay, the x-axis rotation is negated and the sweep flag
 * flips, or the arc bulges the wrong way. The Pacdora DXF generators
 * (112031, 158230, 36018008, 362110, 360091) emit real A commands in their
 * cut/bleed paths; the previous M/L/C-only mirror swallowed each A group
 * into the preceding command's arguments and corrupted the inside view
 * (arc radii/flags mirrored as if they were coordinates: at width 335.5
 * "A0.5 0.5 0 0 0" became "A0.5 335 0 335.5 0") while the outside stayed
 * correct. Relative commands, H/V and Q/S/T are handled the same way so
 * uploaded-dieline paths mirror correctly too.
 */
export function mirrorPathX(d: string, width: number): string {
    const argsPerSegment: Record<string, number> = {
        M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0,
    };
    const tokens = d.match(/[MLHVCSQTAZmlhvcsqtaz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
    const out: string[] = [];
    let i = 0;
    while (i < tokens.length) {
        const cmd = tokens[i++];
        if (!/[MLHVCSQTAZmlhvcsqtaz]/.test(cmd)) continue; // stray number: drop
        const upper = cmd.toUpperCase();
        const relative = cmd === cmd.toLowerCase() && upper !== 'Z';
        const count = argsPerSegment[upper];
        if (count === 0) {
            out.push(cmd);
            continue;
        }
        const segments: string[] = [];
        // A command may carry several implicit segments (e.g. "L x y x y").
        while (i < tokens.length && !/[MLHVCSQTAZmlhvcsqtaz]/.test(tokens[i])) {
            const args = tokens.slice(i, i + count).map(Number);
            if (args.length < count || args.some((n) => !Number.isFinite(n))) {
                i += args.length;
                break;
            }
            i += count;
            const mirrored = args.map((n, j) => {
                if (upper === 'A') {
                    // rx ry rotation large-arc sweep x y
                    if (j === 2) return fmt(-n);
                    if (j === 4) return n ? '0' : '1';
                    if (j === 5) return fmt(relative ? -n : width - n);
                    return fmt(n);
                }
                if (upper === 'V') return fmt(n);
                if (upper === 'H') return fmt(relative ? -n : width - n);
                // Coordinate pairs: mirror every x, keep every y.
                if (j % 2 === 0) return fmt(relative ? -n : width - n);
                return fmt(n);
            });
            segments.push(mirrored.join(' '));
        }
        if (segments.length) out.push(cmd + segments.join(' '));
    }
    return out.join(' ');
}

export function mirrorPolygonX(polygon: Pt[], width: number): Pt[] {
    return polygon.map((p) => roundPt(pt(width - p.x, p.y))).reverse();
}
