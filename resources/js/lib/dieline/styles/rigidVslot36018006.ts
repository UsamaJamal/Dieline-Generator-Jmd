import { Clipper, FillRule, Path64, Paths64 } from 'clipper2-js';
import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt } from '@/types/design';
import { bounds, MM_PER_INCH, polygonToPath, pt, rect, segmentToPath, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { sheetGrid } from './sheetGrid';
// TEMP-STUB until rigidVslot36018006Frame.ts exists
const vslotFrameParts = (..._: number[]): VslotPart[] => [];

/**
 * Pacdora 36018006 "Square jewelry box" (engine BoutiqueboxVSlotCoverMainSix): a V-grooved rigid
 * lid and base (equal) with a two-piece middle frame, eight sheets. Manufacture-only template.
 *
 * This file draws the four lid/base sheets parametrically and lays out all eight; the four frame
 * sheets come from rigidVslot36018006Frame.ts. Every constant below was measured in Pacdora's
 * editor on 2026-12-23 (see reference/rigid-vslot-36018006-editor.json and
 * docs/pacdora-reverse-engineering/square-jewelry-36018006.md); nothing is scaled from a fixed net.
 */

/**
 * One sheet of Pacdora 36018006 in its own local frame: cut bounding box starts at (0,0), Y down,
 * bleed goes negative, `bleedPath` is empty for greyboards, `panels` carry `part: key`,
 * `label` is Pacdora's sheet name. Paths use the repo's `M x y L x y … Z` polyline format.
 */
export type VslotPart = {
    key: DesignPartKey;
    label: string;
    panels: Panel[];
    cutPath: string;
    creasePaths: string[];
    bleedPath: string;
    width: number;
    height: number;
};

/** The sheets in Pacdora's order: board then wrap for bottom, top, left frame, right frame. */
export const VSLOT_PARTS = ['base-board', 'base', 'lid-board', 'lid', 'sleeve-a-board', 'sleeve-a', 'sleeve-b-board', 'sleeve-b'] as const;

/** Pacdora's wrap stock "Boutique custom": 0.15 mm, not editable in the template. */
export const VSLOT_PAPER_MM = 0.15;
/** Bleed drawn round every wrap (boards have none). */
export const VSLOT_BLEED_MM = 3;

/** The wrap's centre panel is this much longer and wider than the entered L / W (55 → 55.7). */
const WRAP_PLAN_ALLOWANCE = 0.7;
/** The wrap's wall panel is this much higher than the entered H (27 → 27.3). */
const WRAP_WALL_ALLOWANCE = 0.3;
/**
 * Turn-in over the wall's edge: 15 mm, and 20 mm on all four walls once L reaches 100 mm
 * (L 99.5 → 15, 100 → 20; W does not count: 55 × 300 and 64 × 120 keep 15). On a low wall it is
 * H − board instead (H 10 at 0.5 mm → 9.5; H 13.5 at 0.6 → 12.9).
 */
const TURN_IN = 15;
const TURN_IN_LONG = 20;
const LONG_BOX_FROM = 100;
/** Corner tab that goes round on to the neighbouring wall: 20 mm, or H − board (H 19 at 1 mm → 18). */
const CORNER_TAB = 20;
/** The corner tab stops this far short of the floor crease, then runs to it at 45°. */
const CORNER_TAB_RELIEF = 2.5;
/** Pacdora flattens an outline's arcs like this before it offsets it for the bleed (measured). */
const BLEED_ARC_SEGMENTS = (radius: number) => (radius < 0.75 ? 6 : 5);
/** Vertices this close (mm) to the line through their neighbours are dropped before the offset. */
const BLEED_CLEAN_MM = 0.1;
/** Segments per quarter circle in the drawn cut line (chord error under 0.002 mm for r ≤ 1). */
const CUT_ARC_SEGMENTS = 16;

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;

/** Lengths that depend on the greyboard only. */
export function vslotCoverAllowances(t: number) {
    // The paper's allowance for the board edge steps in 0.1 mm: 0.5 mm board → 0.5, 0.55 → 0.5,
    // 0.6 → 0.5 (sic), 0.65 → 0.6, 0.7 → 0.7, 0.75 → 0.7, 0.8 → 0.8, 0.9 → 0.9, 1 → 1, 1.5 → 1.5
    // (18 calipers measured). Pacdora's own arithmetic leaves 0.6 a step low; this expression,
    // evaluated in the same floating point, reproduces every measured step.
    const edgeBoard = r6(Math.floor((t + 0.7) * 10) / 10 - 0.7);
    /** Strip between the two creases on the wall's edge. */
    const edge = edgeBoard + 0.5;
    /** Corner radius of the turn-ins: 0.5 mm below a 1 mm board, 1 mm from 1 mm up (1 and 1.5 measured). */
    const radius = t < 1 ? 0.5 : 1;
    /** From 1 mm board the left and right walls are drawn this much narrower at each end. */
    const inset = radius - 0.5;
    // Slit at each corner between the edge strip and the corner tab: 0.3 mm (0.5–0.6 mm board),
    // 0.4 (0.65–0.7), 0.5 (0.75 and thicker).
    const slit = Math.min(0.5, Math.max(0.3, Math.ceil(r6((t - 0.3) * 10)) / 10));
    return { edge, radius, inset, slit };
}

type Arc = { c: Pt; r: number; a0: number; a1: number };
/** A corner of an outline, or an arc (degrees, y down) that starts at the node before it. */
export type VslotOutlineNode = Pt | Arc;
type Node = VslotOutlineNode;
const isArc = (n: Node): n is Arc => 'c' in n;

/** The outline as points, each arc cut into `segments(r)` equal parts (its start point is the node before it). */
function flatten(nodes: Node[], segments: (r: number) => number): Pt[] {
    const out: Pt[] = [];
    for (const n of nodes) {
        if (!isArc(n)) {
            out.push(n);
            continue;
        }
        const count = segments(n.r);
        for (let i = 1; i <= count; i++) {
            const a = ((n.a0 + ((n.a1 - n.a0) * i) / count) * Math.PI) / 180;
            out.push(pt(n.c.x + n.r * Math.cos(a), n.c.y + n.r * Math.sin(a)));
        }
    }
    return out;
}

/**
 * Removes near-collinear and near-coincident vertices the way the open-source Clipper library's
 * CleanPolygon does (one pass round the ring, restarting behind every removal). The order and the
 * start vertex matter: the measured bleed keeps exactly the arc points this leaves.
 */
export function vslotCleanRing(ring: Pt[], distance: number): Pt[] {
    const n = ring.length;
    const d2 = distance * distance;
    const next = ring.map((_, i) => (i + 1) % n);
    const prev = ring.map((_, i) => (i + n - 1) % n);
    const kept = ring.map(() => false);
    const close = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= d2;
    const offLine = (p: Pt, a: Pt, b: Pt) => {
        const A = a.y - b.y;
        const B = b.x - a.x;
        const C = A * p.x + B * p.y - (A * a.x + B * a.y);
        return (C * C) / (A * A + B * B);
    };
    const nearCollinear = (a: Pt, b: Pt, c: Pt) => {
        const k = Math.abs(a.x - b.x) > Math.abs(a.y - b.y) ? 'x' : 'y';
        if (a[k] > b[k] === a[k] < c[k]) return offLine(a, b, c) < d2;
        if (b[k] > a[k] === b[k] < c[k]) return offLine(b, a, c) < d2;
        return offLine(c, a, b) < d2;
    };
    let size = n;
    let at = 0;
    const drop = (i: number) => {
        const before = prev[i];
        next[before] = next[i];
        prev[next[i]] = before;
        kept[before] = false;
        size--;
        return before;
    };
    while (!kept[at] && next[at] !== prev[at]) {
        if (close(ring[at], ring[prev[at]])) at = drop(at);
        else if (close(ring[prev[at]], ring[next[at]])) {
            drop(next[at]);
            at = drop(at);
        } else if (nearCollinear(ring[prev[at]], ring[at], ring[next[at]])) at = drop(at);
        else {
            kept[at] = true;
            at = next[at];
        }
    }
    const out: Pt[] = [];
    for (let i = 0; i < size; i++, at = next[at]) out.push(ring[at]);
    return out;
}

const CLIPPER_SCALE = 1e5;
/** A corner's mitre may reach this many bleeds from the vertex; sharper corners are squared off. */
const MITER_LIMIT = 2;

/**
 * The ring grown by `delta` with mitred corners, before overlaps are merged (Clipper's classic
 * polygon offset: a mitre at each convex vertex, and at each concave one the two shifted edge ends
 * joined through the vertex itself so that the union leaves no gap).
 */
function mitredRing(ring: Pt[], delta: number): Pt[] {
    const n = ring.length;
    const normals = ring.map((p, i) => {
        const q = ring[(i + 1) % n];
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        return pt((q.y - p.y) / len, -(q.x - p.x) / len);
    });
    const out: Pt[] = [];
    for (let j = 0; j < n; j++) {
        const [p, nk, nj] = [ring[j], normals[(j + n - 1) % n], normals[j]];
        let sinA = nk.x * nj.y - nj.x * nk.y;
        const cosA = nk.x * nj.x + nk.y * nj.y;
        if (Math.abs(sinA * delta) < 1e-5) {
            if (cosA > 0) {
                out.push(pt(p.x + nk.x * delta, p.y + nk.y * delta));
                continue;
            }
        } else sinA = Math.max(-1, Math.min(1, sinA));
        if (sinA * delta < 0) {
            out.push(pt(p.x + nk.x * delta, p.y + nk.y * delta), p, pt(p.x + nj.x * delta, p.y + nj.y * delta));
        } else if (1 + cosA >= 2 / (MITER_LIMIT * MITER_LIMIT)) {
            const q = delta / (1 + cosA);
            out.push(pt(p.x + (nk.x + nj.x) * q, p.y + (nk.y + nj.y) * q));
        } else {
            const dx = Math.tan(Math.atan2(sinA, cosA) / 4);
            out.push(pt(p.x + delta * (nk.x - nk.y * dx), p.y + delta * (nk.y + nk.x * dx)), pt(p.x + delta * (nj.x + nj.y * dx), p.y + delta * (nj.y - nj.x * dx)));
        }
    }
    return out;
}

/**
 * Pacdora's bleed for one wrap outline: the cleaned outline grown by `bleed` with mitred corners;
 * notches narrower than the bleed close up. `nodes` is the cut outline in Pacdora's own order.
 */
export function vslotBleed(nodes: VslotOutlineNode[], bleed = VSLOT_BLEED_MM): Pt[][] {
    const cleaned = vslotCleanRing(flatten(nodes, BLEED_ARC_SEGMENTS), BLEED_CLEAN_MM);
    const ring = signedArea(cleaned) < 0 ? [...cleaned].reverse() : cleaned;
    const path = new Path64();
    for (const p of mitredRing(ring, bleed)) {
        const q = { x: Math.round(p.x * CLIPPER_SCALE), y: Math.round(p.y * CLIPPER_SCALE) };
        const last = path[path.length - 1];
        if (!last || last.x !== q.x || last.y !== q.y) path.push(q);
    }
    const paths = new Paths64();
    paths.push(path);
    return Clipper.Union(paths, undefined, FillRule.Positive)
        .map((poly) => poly.map((p) => pt(p.x / CLIPPER_SCALE, p.y / CLIPPER_SCALE)))
        .filter((poly) => poly.length >= 3 && signedArea(poly) > 1e-6);
}

const open = (points: Pt[]) => polygonToPath(points).replace(/ Z$/, '');
const cw = (points: Pt[]) => (signedArea(points) < 0 ? [...points].reverse() : points);
const seg = (x1: number, y1: number, x2: number, y2: number) => ({ a: pt(x1, y1), b: pt(x2, y2) });

/**
 * Greyboard of the lid or the base: one V-grooved sheet, floor L × W with four walls H high.
 * Sheet (L + 2H) × (W + 2H); each corner square is chamfered at H/2; the groove ends are cut
 * through for 2t, left uncut for 2t, then cut to the floor corner (t 0.5 → 0–1 / 2–H, 1 → 0–2 / 4–H,
 * 1.5 → 0–3 / 6–H). Linear in L, W, H and t in every sample.
 */
function coverBoard(key: 'base-board' | 'lid-board', label: string, L: number, W: number, H: number, t: number): VslotPart {
    const width = L + 2 * H;
    const height = W + 2 * H;
    const chamfer = H / 2;
    const [x0, x1, y0, y1] = [H, H + L, H, H + W];
    const outline = [pt(0, chamfer), pt(chamfer, 0), pt(width - chamfer, 0), pt(width, chamfer), pt(width, height - chamfer), pt(width - chamfer, height), pt(chamfer, height), pt(0, height - chamfer)];
    const [nick, bridge] = [2 * t, 4 * t];
    const grooves = [
        ...[x0, x1].flatMap((x) => [seg(x, 0, x, nick), seg(x, bridge, x, y0), seg(x, height - nick, x, height), seg(x, y1, x, height - bridge)]),
        ...[y0, y1].flatMap((y) => [seg(0, y, nick, y), seg(bridge, y, x0, y), seg(width - nick, y, width, y), seg(x1, y, width - bridge, y)]),
    ];
    const id = (name: string) => `${key}-${name}`;
    const who = key === 'lid-board' ? 'Lid board' : 'Base board';
    const wall = (name: string, title: string, polygon: Pt[], hinge: { a: Pt; b: Pt }): Panel => ({ id: id(name), name: `${who} ${title}`, polygon, hinge, parentId: id('floor'), foldAngle: 90, side: 'outside', part: key });
    const panels: Panel[] = [
        { id: id('floor'), name: `${who} ${key === 'lid-board' ? 'Top' : 'Bottom'}`, polygon: rect(x0, y0, L, W), foldAngle: 0, side: 'outside', part: key },
        wall('back', 'Back', rect(x0, 0, L, H), seg(x0, y0, x1, y0)),
        wall('front', 'Front', rect(x0, y1, L, H), seg(x0, y1, x1, y1)),
        wall('left', 'Left', rect(0, y0, H, W), seg(x0, y0, x0, y1)),
        wall('right', 'Right', rect(x1, y0, H, W), seg(x1, y0, x1, y1)),
    ];
    return {
        key,
        label,
        panels,
        cutPath: [polygonToPath(outline), ...grooves.map(segmentToPath)].join(' '),
        creasePaths: [seg(x0, y0, x1, y0), seg(x1, y0, x1, y1), seg(x1, y1, x0, y1), seg(x0, y1, x0, y0)].map(segmentToPath),
        bleedPath: '',
        width,
        height,
    };
}

/**
 * Wrapping paper of the lid or the base. Centre (L + 0.7) × (W + 0.7), walls H + 0.3, then on every
 * wall an edge strip and a turn-in with rounded corners; the back and front walls carry the four
 * corner tabs (20 mm, tapered, relieved 2.5 mm at 45° above the floor crease) and their slits.
 */
function coverWrap(key: 'base' | 'lid', label: string, L: number, W: number, H: number, t: number): VslotPart {
    const { edge: e, radius: r, inset: d, slit: s } = vslotCoverAllowances(t);
    const T = Math.min(L >= LONG_BOX_FROM ? TURN_IN_LONG : TURN_IN, H - t);
    const E = Math.min(CORNER_TAB, H - t);
    const wall = H + WRAP_WALL_ALLOWANCE;
    const [a, c] = [VSLOT_PAPER_MM, CORNER_TAB_RELIEF];
    const [x0, y0] = [T + e + wall, T + e + wall];
    const [x1, y1] = [x0 + L + WRAP_PLAN_ALLOWANCE, y0 + W + WRAP_PLAN_ALLOWANCE];
    const [width, height] = [x1 + x0, y1 + y0];
    const xr = x1 + wall; // crease at the top of the right wall
    const yb = height - T; // crease of the front turn-in
    const arc = (cx: number, cy: number, a0: number, a1: number): Arc => ({ c: pt(cx, cy), r, a0, a1 });

    // Pacdora's own vertex order (clockwise on screen from the left wall's top corner), repeated
    // points included: the bleed's clean-up pass depends on it.
    const outline: Node[] = [
        pt(T + e, y0 + d), pt(x0 - a - d, y0 + d), pt(x0 - a, y0), pt(x0 - a - c, y0 - c), pt(x0 - E, y0 - c), pt(x0 - E, T + e),
        pt(x0 - t, T + e - t), pt(x0, T + e - s), pt(x0, T + r), arc(x0 + r, T + r, 180, 270), pt(x0 + r, T), pt(x0, T - r), pt(x0, 0),
        pt(x1, 0), pt(x1, T - r), pt(x1 - r, T), pt(x1 - r, T), arc(x1 - r, T + r, 270, 360), pt(x1, T + e - s), pt(x1 + t, T + e - t),
        pt(x1 + E, T + e), pt(x1 + E, y0 - c), pt(x1 + a + c, y0 - c), pt(x1 + a, y0), pt(x1 + a + d, y0 + d), pt(xr, y0 + d),
        pt(xr + e - r, y0 + d), arc(xr + e - r, y0 + d + r, 270, 360), pt(xr + e, y0 + d + r), pt(width, y0 + d + r),
        pt(width, y1 - d - r), pt(xr + e, y1 - d - r), pt(xr + e, y1 - d - r), arc(xr + e - r, y1 - d - r, 0, 90), pt(x1 + a + d, y1 - d), pt(x1 + a, y1),
        pt(x1 + a + c, y1 + c), pt(x1 + E, y1 + c), pt(x1 + E, yb - e), pt(x1 + t, yb - e + t), pt(x1, yb - e + s), pt(x1, yb - r),
        arc(x1 - r, yb - r, 0, 90), pt(x1 - r, yb), pt(x1, yb + r), pt(x1, height), pt(x0, height), pt(x0, yb + r), pt(x0 + r, yb), pt(x0 + r, yb),
        arc(x0 + r, yb - r, 90, 180), pt(x0, yb - e + s), pt(x0 - t, yb - e + t), pt(x0 - E, yb - e), pt(x0 - E, y1 + c), pt(x0 - a - c, y1 + c),
        pt(x0 - a, y1), pt(x0 - a - d, y1 - d), pt(T + e, y1 - d), pt(T + r, y1 - d), arc(T + r, y1 - d - r, 90, 180), pt(T, y1 - d - r),
        pt(0, y1 - d - r), pt(0, y0 + d + r), pt(T, y0 + d + r), pt(T, y0 + d + r), arc(T + r, y0 + d + r, 180, 270), pt(T + e, y0 + d),
    ];
    const cut = flatten(outline, () => CUT_ARC_SEGMENTS).filter((p, i, all) => i === 0 || Math.hypot(p.x - all[i - 1].x, p.y - all[i - 1].y) > 1e-9);
    if (Math.hypot(cut[0].x - cut[cut.length - 1].x, cut[0].y - cut[cut.length - 1].y) < 1e-9) cut.pop();
    const slits = [seg(x0, T + e, x0, T + e - s), seg(x1, T + e, x1, T + e - s), seg(x0, yb - e, x0, yb - e + s), seg(x1, yb - e, x1, yb - e + s)];
    const creases = [
        seg(x0, y0, x1, y0), seg(x1, y0, x1, y1), seg(x1, y1, x0, y1), seg(x0, y1, x0, y0),
        seg(T + e, y1 - d, T + e, y0 + d), seg(T, y1 - d - r, T, y0 + d + r), seg(xr, y0 + d, xr, y1 - d), seg(xr + e, y0 + d + r, xr + e, y1 - d - r),
        seg(x0, y0, x0, T + e), seg(x0, T + e, x1, T + e), seg(x1, T + e, x1, y0), seg(x0 + r, T, x1 - r, T), seg(x0 - E, T + e, x0, T + e), seg(x1, T + e, x1 + E, T + e),
        seg(x1, y1, x1, yb - e), seg(x1, yb - e, x0, yb - e), seg(x0, yb - e, x0, y1), seg(x1 - r, yb, x0 + r, yb), seg(x0, yb - e, x0 - E, yb - e), seg(x1 + E, yb - e, x1, yb - e),
    ];

    // Faces as Pacdora lists them (21): drawn once for the left and the back, mirrored for the others.
    const id = (name: string) => `${key}-${name}`;
    const who = key === 'lid' ? 'Lid' : 'Base';
    const fine = (nodes: Node[]) => flatten(nodes, () => CUT_ARC_SEGMENTS);
    const mirrorX = (p: Pt) => pt(width - p.x, p.y);
    const mirrorY = (p: Pt) => pt(p.x, height - p.y);
    const panels: Panel[] = [{ id: id('floor'), name: `${who} ${key === 'lid' ? 'Top' : 'Bottom'}`, polygon: rect(x0, y0, x1 - x0, y1 - y0), foldAngle: 0, side: 'outside', part: key }];
    const add = (name: string, title: string, polygon: Pt[], hinge: { a: Pt; b: Pt }, parent: string, foldAngle: number, side: Panel['side'], map?: (p: Pt) => Pt) => {
        const m = map ?? ((p: Pt) => p);
        panels.push({ id: id(name), name: `${who} ${title}`, polygon: cw(polygon.map(m)), hinge: { a: m(hinge.a), b: m(hinge.b) }, parentId: id(parent), foldAngle, side, part: key });
    };
    for (const [sideName, title, map] of [['left', 'Left', undefined], ['right', 'Right', mirrorX]] as const) {
        add(sideName, `${title} wall`, [pt(T + e, y0 + d), pt(x0 - a - d, y0 + d), pt(x0 - a, y0), pt(x0, y0), pt(x0, y1), pt(x0 - a, y1), pt(x0 - a - d, y1 - d), pt(T + e, y1 - d)], seg(x0, y0, x0, y1), 'floor', 90, 'outside', map);
        add(`${sideName}-edge`, `${title} board edge`, fine([pt(T, y0 + d + r), arc(T + r, y0 + d + r, 180, 270), pt(T + e, y0 + d), pt(T + e, y1 - d), pt(T + r, y1 - d), arc(T + r, y1 - d - r, 90, 180)]), seg(T + e, y0 + d, T + e, y1 - d), sideName, 90, 'inside', map);
        add(`turnin-${sideName}`, `${title} turn-in`, rect(0, y0 + d + r, T, y1 - y0 - 2 * (d + r)), seg(T, y0 + d + r, T, y1 - d - r), `${sideName}-edge`, 90, 'inside', map);
    }
    for (const [sideName, title, map] of [['back', 'Back', undefined], ['front', 'Front', mirrorY]] as const) {
        const both = (p: Pt) => (map ? map(mirrorX(p)) : mirrorX(p));
        add(sideName, `${title} wall`, rect(x0, T + e, x1 - x0, y0 - T - e), seg(x0, y0, x1, y0), 'floor', 90, 'outside', map);
        add(`${sideName}-edge`, `${title} board edge`, fine([pt(x0, T + e), pt(x0, T + r), arc(x0 + r, T + r, 180, 270), pt(x1 - r, T), arc(x1 - r, T + r, 270, 360), pt(x1, T + e)]), seg(x0, T + e, x1, T + e), sideName, 90, 'inside', map);
        add(`turnin-${sideName}`, `${title} turn-in`, [pt(x0 + r, T), pt(x0, T - r), pt(x0, 0), pt(x1, 0), pt(x1, T - r), pt(x1 - r, T)], seg(x0 + r, T, x1 - r, T), `${sideName}-edge`, 90, 'inside', map);
        for (const [corner, cornerTitle, m] of [['left', 'left', map], ['right', 'right', both]] as const) {
            add(`${sideName}-tab-${corner}`, `${title} ${cornerTitle} corner tab`, [pt(x0, y0), pt(x0 - a, y0), pt(x0 - a - c, y0 - c), pt(x0 - E, y0 - c), pt(x0 - E, T + e), pt(x0, T + e)], seg(x0, y0, x0, T + e), sideName, 90, 'inside', m);
            add(`${sideName}-tab-${corner}-edge`, `${title} ${cornerTitle} corner tab edge`, [pt(x0 - E, T + e), pt(x0 - t, T + e - t), pt(x0, T + e - s), pt(x0, T + e)], seg(x0 - E, T + e, x0, T + e), `${sideName}-tab-${corner}`, 180, 'inside', m);
        }
    }

    return {
        key,
        label,
        panels,
        cutPath: [polygonToPath(cut), ...slits.map(segmentToPath)].join(' '),
        creasePaths: creases.map(segmentToPath),
        bleedPath: vslotBleed(outline).map(polygonToPath).join(' '),
        width,
        height,
    };
}

/** Pacdora's names above the four lid/base sheets. */
const COVER_LABELS = {
    'base-board': 'Hard board paper of bottom box',
    base: 'Wrapping paper of bottom box',
    'lid-board': 'Hard board paper of top box',
    lid: 'Wrapping paper of top box',
} as const;

/**
 * The four lid/base sheets for Manufacture L × W × H (mm) and greyboard t (mm), in Pacdora's order.
 * Lid and base are identical drawings (confirmed on every sample).
 */
export function vslotCoverParts(L: number, W: number, H: number, t: number): VslotPart[] {
    return [
        coverBoard('base-board', COVER_LABELS['base-board'], L, W, H, t),
        coverWrap('base', COVER_LABELS.base, L, W, H, t),
        coverBoard('lid-board', COVER_LABELS['lid-board'], L, W, H, t),
        coverWrap('lid', COVER_LABELS.lid, L, W, H, t),
    ];
}

/** Manufacture L, W, H and the greyboard in mm. */
export function vslotSizes(params: BoxParams) {
    const mm = (v: number) => (params.unit === 'in' ? v * MM_PER_INCH : v);
    return { L: mm(params.length), W: mm(params.width), H: mm(params.depth), t: mm(params.rigid?.boardThickness ?? params.thickness) };
}

/** A part's paths moved to (x, y) on the combined sheet. */
function moved(path: string, x: number, y: number): string {
    return svgPathToPolylines(path, { precise: true })
        .map(({ pts, closed }) => {
            const d = polygonToPath(pts.map((p) => pt(p.x + x, p.y + y)));
            return closed ? d : d.replace(/ Z$/, '');
        })
        .join(' ');
}

/** One part as a sheet of its own (single-part export, tests). */
export function vslotPartSheet(part: VslotPart): DielineResult {
    return {
        panels: part.panels,
        cutPath: part.cutPath,
        creasePaths: part.creasePaths,
        bleedPath: part.bleedPath,
        safePath: '',
        overallSize: { width: part.width, height: part.height },
        bleed: VSLOT_BLEED_MM,
        dxfBleed: true,
    };
}

export function generateRigidVslot36018006(params: BoxParams): DielineResult {
    const { L, W, H, t } = vslotSizes(params);
    const parts = [...vslotCoverParts(L, W, H, t), ...vslotFrameParts(L, W, H, t)];
    const byKey = new Map(parts.map((part) => [part.key, part]));
    const rows = [0, 2, 4, 6].map((i) => VSLOT_PARTS.slice(i, i + 2).map((key): [string, Panel[]] => [byKey.get(key)!.label, byKey.get(key)!.panels]));
    const { panels, labels } = sheetGrid(rows);
    const result = buildDielineResult(panels, { parts: [...VSLOT_PARTS], combinedSheet: true, sheetLabels: labels, bleed: VSLOT_BLEED_MM });
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const placed = parts.map((part) => {
        const box = bounds(result.panels.filter((p) => p.part === part.key).map((p) => p.polygon));
        const local = bounds(part.panels.map((p) => p.polygon));
        const [x, y] = [box.minX - local.minX, box.minY - local.minY];
        partPaths[part.key] = { cutPath: part.cutPath, creasePaths: part.creasePaths, bleedPath: part.bleedPath };
        return { cutPath: moved(part.cutPath, x, y), creasePaths: part.creasePaths.map((d) => moved(d, x, y)), bleedPath: part.bleedPath ? moved(part.bleedPath, x, y) : '' };
    });
    const r1 = (v: number) => Math.round(v * 10) / 10;
    const chipboard: ChipboardPiece[] = parts
        .filter((part) => part.key.endsWith('-board'))
        .map((part) => ({ part: part.key, name: `${part.label} (one piece, V-grooved)`, width: r1(part.width), height: r1(part.height), quantity: 1 }));
    return {
        ...result,
        cutPath: placed.map((p) => p.cutPath).join(' '),
        creasePaths: placed.flatMap((p) => p.creasePaths),
        bleedPath: placed.map((p) => p.bleedPath).filter(Boolean).join(' '),
        partPaths,
        chipboard,
        dxfBleed: true,
        bleed: VSLOT_BLEED_MM,
    };
}
