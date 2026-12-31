import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { dividerMonolithicLimit } from '../dividerMonolithicBoard';
import { resolveFlaps } from '../flaps';
import { arcPoints, polygonsToPath, pt, rect, union } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';

/**
 * Inserts/Dividers Monolithic (Pacdora 310330): one sheet of two strips.
 *
 *            half-L  top-L  side-L | sleeve | side-R  top-R  half-R      height S
 *   tab | cover | back wall | base L×W | front wall | ledge | drop | foot   height W
 *
 * The lower strip rolls round the length into a tube with a hollow column at its
 * front. The upper strip hangs from the base by a quarter-ring gusset only (two arcs
 * and a 45° crease); it is turned under the base and wraps the rest of the
 * tube across the width, its two halves meeting in the middle as a divider whose
 * bump comes up through the slot in the cover.
 *
 * Every rule was fitted to the live drawings in reference/divider-monolithic-310330.json:
 * sizes one side at a time on E 1.5 and N 1, and calipers from 0.27 to 3 on one box, then
 * (2026-12-30) to 121 more sizes and boards from 40 to 606 mm; a dozen of those are kept in
 * fixtures/dielines/knife-310330.json. N, F, E, B and custom board of one caliper draw alike.
 *
 * Where the size is too small for the chosen board, Pacdora draws a thinner one (`dividerMonolithicLimit`) but keeps the
 * chosen board's `offset` (E-flute at 101 mm long is drawn at 1 mm with E's offset of 1). So does this, from `thickness`.
 */

const r05 = (v: number) => Math.round(v * 2 + 1e-9) / 2;
const r1 = (v: number) => Math.round(v + 1e-9);
const seg = (x0: number, y0: number, x1: number, y1: number) => ({ a: pt(x0, y0), b: pt(x1, y1) });

export function dividerMonolithicSizes(params: BoxParams) {
    const { L, W, D, t: board } = dims(params);
    const t = Math.min(board, dividerMonolithicLimit(L, W, D));
    // Read at every paper and every tenth from 0.2 to 3: 4t/3 cut down to a tenth below a millimetre
    // (whole tenths fall to the one under, 0.9 to 1.1), to a millimetre from there up; half of it.
    // It follows the chosen board even where the size has the rest drawn on a thinner one.
    const offset = board < 1 ? Math.floor((40 * board) / 3 - 1e-6) / 20 : Math.floor((4 * board) / 3 + 1e-9) / 2;
    /** The short relief cuts at the notches, the tab and the lock slot. */
    const stub = t <= 0.5 ? t : Math.min(t, offset);
    const bump = t + (t <= 0.5 ? t : offset);
    const halfCut = r05(1.5 * t);
    const slotHeight = Math.max(3, Math.ceil(4 * t + 2 - 1e-9) / 2);
    const earIn = Math.min(5, Math.max(1.5, r05(2 * t)));

    // The ledge/foot flaps are round(L/5) long, but never deeper than the box: on a shallow,
    // long box (D < L/5, e.g. 400x152x22) Pacdora caps them at D. This also shortens the sleeve
    // (L - ledge - 2t), so it sets both the sheet width and height. Verified against Pacdora's
    // live editor at 400x152x22 (915 x 528). Every catalogue size has D >= round(L/5), so unchanged.
    // Nor are they shorter than 20 (read at 40 to 81 long).
    const ledge = Math.min(Math.max(20, r1(L / 5)), D);
    const sleeve = L - ledge - 2 * t;
    const sleeveWidth = W + 2 * t;
    const notch = r1(sleeve / 3);
    const notchTop = (sleeve - notch) / 2;

    // Kept inside the upper strip, which its eighth turn climbs by r/√2, when the box is far wider than long
    // (our limit, not read: Pacdora's width never passes the length).
    const ringOuter = Math.min(r1(sleeveWidth / 2), Math.floor(sleeve * Math.SQRT2));
    const ringInner = Math.max(10, r1(0.375 * ringOuter));

    // The tab follows the width as floor((W + 6) / 8) (a thickness-independent +6, read off a
    // Pacdora width sweep: W 125->16, 137->17, 153->19, 165->21, and 202x152 stays 19 at t 1/1.5/3),
    // but no wider than a third of the height (20 at H 60) or 25, and never under three times its slanted
    // shoulder (9 at t 1.5 on a narrow or a shallow box).
    const tabWidth = Math.max(3 * earIn, Math.min(Math.floor((W + 6) / 8 + 1e-9), r1(D / 3), 25));
    const tabInner = Math.min(50, r1(W / 4));
    // The ear is tabInner/20 rounded UP to a quarter, capped at 2 (read off Pacdora tabs across W:
    // tabInner 25->1.25, 28/30->1.5, 31-35->1.75, 36+->2). ceil(tabInner/5)/4 is tabInner/20 to 0.25.
    const ear = Math.min(2, Math.ceil(tabInner / 5 - 1e-9) / 4);
    const tabDrop = Math.ceil(tabInner / 10 - 1e-9) / 2;
    const tabRadius = Math.min(r1(tabWidth / 3), r1(tabInner / 5));
    /** How far the lock slot reaches past the tab's crease at each end: it clears the ear when the
     * ear is deep (>= 1.75), else stops half a millimetre short. The slot height is tabInner +
     * 2*catchReach, measured to match Pacdora's exported DXF across W. */
    const catchReach = ear >= 1.75 ? ear : ear - 0.5;

    return {
        L, W, D, t, offset, coverOver: t + offset - board, stub, bump, halfCut, slotHeight, earIn, ledge, sleeve, sleeveWidth, notchTop, ringOuter, ringInner,
        tabWidth, tabInner, ear, tabDrop, tabRadius, catchReach,
        // The cover slot is one longer than the notch; its place steps by tenths.
        slotLength: notch + 1, slotInset: notchTop + Math.round((1.5 * t - 0.5) * 10) / 10,
        // On a wide, shallow box the holes shrink to nothing. Read at W 152 only: 5 at H 25.1, none at H 20; that it
        // goes by the width (7 at 40 x 40 x 20) and not the length (25 at 606 long) is read, the exact share is not.
        holeRadius: Math.max(0, Math.min(r1(W / 6), r1(D / 3), r1(D - tabInner / 2 - offset))),
    };
}

/** The tab's lower half from ear to its left edge: the slanting side's line and its rounded corner. */
function tabCorner(s: ReturnType<typeof dividerMonolithicSizes>, grow = 0) {
    const { tabWidth, earIn, tabRadius: r, tabInner, ear, tabDrop } = s;
    const earX = tabWidth - earIn;
    // Half heights from the tab's middle.
    const [atEar, atEdge] = [tabInner / 2 + ear, tabInner / 2 - tabDrop];
    const slope = (atEar - atEdge) / earX;
    const root = Math.hypot(1, slope);
    // Centre of the corner circle, r from the edge x = 0 and from the slanting side.
    const cy = atEdge + slope * r - r * root;
    const lineAt = (x: number) => atEdge + slope * x + grow * root;
    const R = r + grow;
    // From the slanting side round to the left edge, y up from the middle.
    const from = Math.atan2(1, -slope);
    return { earX, cy, R, r, from, lineAt };
}

export function dividerMonolithicPanels(params: BoxParams): Panel[] {
    const s = dividerMonolithicSizes(params);
    const { L, W, D, t, offset, stub, bump, halfCut, ledge, sleeve: S, sleeveWidth, notchTop, ringOuter, ringInner } = s;

    // Lower strip.
    const xTab = s.tabWidth;
    const xCover = xTab + L - t;
    const xBase = xCover + D + t;
    const xFront = xBase + L;
    const xLedge = xFront + D;
    const xDrop = xLedge + ledge;
    const xFoot = xDrop + D - t;
    const xEnd = xFoot + ledge - t;
    const [y0, y1, yMid] = [S, S + W, S + W / 2];

    // Upper strip, from its own back panel outwards.
    const xSleeve = xBase + offset;
    const xSleeveR = xSleeve + sleeveWidth;
    const side = D + 2 * t;
    const cover = W / 2 + s.coverOver;
    const half = D - halfCut;
    const [sideL, sideR] = [xSleeve - side, xSleeveR + side];
    const [topL, topR] = [sideL - cover, sideR + cover];

    // Tab.
    const c = tabCorner(s);
    const curve = arcPoints(pt(c.r, 0), c.r, c.from, Math.PI, 16).map((p) => pt(p.x, p.y + c.cy));
    const lower = [pt(xTab, s.tabInner / 2), pt(c.earX, s.tabInner / 2 + s.ear), ...curve];
    const tab = [...lower, ...[...lower].reverse().map((p) => pt(p.x, -p.y))].map((p) => pt(p.x, p.y + yMid));
    const [tabTop, tabBottom] = [yMid - s.tabInner / 2, yMid + s.tabInner / 2];

    // The lock slot the tab enters: cut `bump` into the ledge, its ends run back over the crease.
    const [catchTop, catchBottom] = [yMid - s.tabInner / 2 - s.catchReach, yMid + s.tabInner / 2 + s.catchReach];
    const rise = (offset * bump) / (stub + bump);
    const lockEdge = [pt(xLedge, catchTop - rise), pt(xLedge + bump, catchTop), pt(xLedge + bump, catchBottom), pt(xLedge, catchBottom + rise)];

    // The bump between a sleeve top and its half: `dir` +1 on the left, -1 on the right.
    const nose = (x: number, dir: 1 | -1): Pt[] => {
        const far = S - notchTop;
        const q = arcPoints(pt(0, 0), bump, -Math.PI / 2, 0, 12);
        return [
            ...q.map((p) => pt(x + dir * p.x, notchTop + bump + p.y)),
            ...[...q].reverse().map((p) => pt(x + dir * p.x, far - bump - p.y)),
        ];
    };
    const [noseL, noseR] = [nose(topL, 1), nose(topR, -1)];

    // Quarter-ring gusset about a point on the base's top edge.
    const cx = xSleeve + offset;
    const ring = (r: number) => arcPoints(pt(cx, y0), r, 0, -Math.PI / 4, 24);
    const [outer, inner] = [ring(ringOuter), ring(ringInner)];
    const diagonal = { a: inner[inner.length - 1], b: outer[outer.length - 1] };

    const slotRight = xCover - s.slotInset;
    const slotTop = yMid - s.slotHeight / 2;
    const disc = (y: number) => arcPoints(pt((xDrop + xFoot) / 2, y), s.holeRadius, 0, 2 * Math.PI, 144).slice(0, -1);
    const stubs = (x: number, dir: 1 | -1, ys: number[]) => (stub ? ys.map((y) => seg(x, y, x + dir * stub, y)) : []);

    const [ringStage, sleeveStage, topStage]: [number, number][] = [[0, 0.3], [0.28, 0.48], [0.4, 0.62]];
    const back = { side: 'outside' as const };
    return [
        { id: 'base', name: 'Base', polygon: rect(xBase, y0, L, W), foldAngle: 0, ...back },
        { id: 'back-wall', name: 'Back wall', polygon: rect(xCover, y0, D + t, W), parentId: 'base', hinge: seg(xBase, y0, xBase, y1), foldAngle: 90, foldStage: [0.62, 0.8], ...back },
        {
            id: 'cover', name: 'Cover', polygon: rect(xTab, y0, L - t, W), parentId: 'back-wall', hinge: seg(xCover, y0, xCover, y1), foldAngle: 90, foldStage: [0.72, 0.94], ...back,
            holes: [rect(slotRight - s.slotLength, slotTop, s.slotLength, s.slotHeight)],
            slits: stubs(xTab, 1, [tabTop, tabBottom]),
        },
        { id: 'tab', name: 'Lock tab', polygon: tab, parentId: 'cover', hinge: seg(xTab, tabTop, xTab, tabBottom), foldAngle: 90, foldStage: [0.86, 1], ...back },
        {
            id: 'front-wall', name: 'Front wall', polygon: [pt(xFront, y0), pt(xLedge, y0), ...lockEdge, pt(xLedge, y1), pt(xFront, y1)],
            parentId: 'base', hinge: seg(xFront, y0, xFront, y1), foldAngle: 90, foldStage: [0.3, 0.55], ...back,
            slits: stub ? [seg(xLedge - stub, catchTop - offset, xLedge, catchTop - rise), seg(xLedge - stub, catchBottom + offset, xLedge, catchBottom + rise)] : [],
        },
        {
            id: 'ledge', name: 'Ledge', polygon: [pt(xLedge, y0), pt(xDrop, y0), pt(xDrop, y1), pt(xLedge, y1), ...[...lockEdge].reverse()],
            parentId: 'front-wall', hinge: seg(xLedge, y0, xLedge, y1), hingeGaps: [seg(xLedge, catchTop - rise, xLedge, catchBottom + rise)],
            foldAngle: 90, foldStage: [0.22, 0.45], ...back,
        },
        { id: 'drop', name: 'Inner wall', polygon: rect(xDrop, y0, D - t, W), parentId: 'ledge', hinge: seg(xDrop, y0, xDrop, y1), foldAngle: 90, foldStage: [0.12, 0.35], ...back, holes: s.holeRadius > 0 ? [disc(y0 + W / 4), disc(y0 + (3 * W) / 4)] : [] },
        { id: 'foot', name: 'Foot', polygon: rect(xFoot, y0, xEnd - xFoot, W), parentId: 'drop', hinge: seg(xFoot, y0, xFoot, y1), foldAngle: 90, foldStage: [0.05, 0.25], ...back },

        // Turned under the base and back again, so the sleeve lies a quarter turn round, two boards
        // below it (its layer); that also seats the divider top one board under the cover.
        { id: 'gusset', name: 'Gusset', polygon: [...inner, ...[...outer].reverse()], parentId: 'base', hinge: { a: inner[0], b: outer[0] }, foldAngle: -180, foldStage: ringStage, stackLayer: 1, ...back },
        {
            id: 'sleeve', name: 'Sleeve', polygon: [pt(xSleeve, y0), pt(xSleeve, 0), pt(xSleeveR, 0), pt(xSleeveR, y0), ...outer, ...[...inner].reverse()],
            parentId: 'gusset', hinge: diagonal, foldAngle: 180, foldStage: ringStage, stackLayer: -2, ...back,
        },
        { id: 'side-left', name: 'Sleeve side', polygon: rect(sideL, 0, side, S), parentId: 'sleeve', hinge: seg(xSleeve, 0, xSleeve, S), foldAngle: 90, foldStage: sleeveStage, ...back },
        { id: 'side-right', name: 'Sleeve side', polygon: rect(xSleeveR, 0, side, S), parentId: 'sleeve', hinge: seg(xSleeveR, 0, xSleeveR, S), foldAngle: 90, foldStage: sleeveStage, ...back },
        {
            id: 'top-left', name: 'Divider top', polygon: [pt(sideL, 0), pt(sideL, S), pt(topL, S), ...[...noseL].reverse(), pt(topL, 0)],
            parentId: 'side-left', hinge: seg(sideL, 0, sideL, S), foldAngle: 90, foldStage: topStage, stackLayer: 2, ...back,
        },
        {
            id: 'top-right', name: 'Divider top', polygon: [pt(sideR, 0), pt(sideR, S), pt(topR, S), ...[...noseR].reverse(), pt(topR, 0)],
            parentId: 'side-right', hinge: seg(sideR, 0, sideR, S), foldAngle: 90, foldStage: topStage, stackLayer: 2, ...back,
        },
        {
            id: 'half-left', name: 'Divider half', polygon: [pt(topL - half, 0), pt(topL, 0), ...noseL, pt(topL, S), pt(topL - half, S)],
            parentId: 'top-left', hinge: seg(topL, 0, topL, S), hingeGaps: [seg(topL, notchTop, topL, S - notchTop)],
            slits: stubs(topL, -1, [notchTop, S - notchTop]), foldAngle: 90, foldStage: [0.3, 0.5], ...back,
        },
        {
            id: 'half-right', name: 'Divider half', polygon: [pt(topR + half, 0), pt(topR, 0), ...noseR, pt(topR, S), pt(topR + half, S)],
            parentId: 'top-right', hinge: seg(topR, 0, topR, S), hingeGaps: [seg(topR, notchTop, topR, S - notchTop)],
            slits: stubs(topR, 1, [notchTop, S - notchTop]), foldAngle: 90, foldStage: [0.3, 0.5], ...back,
        },
    ];
}

export function generateDividerMonolithic(params: BoxParams): DielineResult {
    const { bleed: b } = resolveFlaps(params);
    const sheet = buildDielineResult(dividerMonolithicPanels(params), { bleed: b, foldPlane: 'center' });
    if (b === 0) return { ...sheet, bleedPath: '', dxfBleed: true };

    // Two grown rectangles and the grown tab, whose corners Pacdora draws as quadratic
    // curves: one per corner at radius 4, two from 5 up.
    const s = dividerMonolithicSizes(params);
    const box = (ids: string[]) => {
        const points = sheet.panels.filter((p) => ids.includes(p.id)).flatMap((p) => p.polygon);
        const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
        return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    };
    const grown = (ids: string[]) => {
        const [x0, y0, x1, y1] = box(ids);
        return rect(x0 - b, y0 - b, x1 - x0 + 2 * b, y1 - y0 + 2 * b);
    };
    const [tx, ty0, tx1, ty1] = box(['tab']);
    const c = tabCorner(s, b);
    const pieces = s.tabRadius <= 4 ? 1 : 2;
    const step = (Math.PI - c.from) / pieces;
    const on = (a: number, r: number) => pt(c.r + r * Math.cos(a), c.cy + r * Math.sin(a));
    const corner: Pt[] = [];
    for (let i = 0; i < pieces; i++) {
        const a = c.from + i * step;
        const [p, q, r] = [on(a, c.R), on(a + step / 2, c.R / Math.cos(step / 2)), on(a + step, c.R)];
        for (let k = i ? 1 : 0; k <= 12; k++) {
            const u = k / 12;
            const v = 1 - u;
            corner.push(pt(v * v * p.x + 2 * u * v * q.x + u * u * r.x, v * v * p.y + 2 * u * v * q.y + u * u * r.y));
        }
    }
    const lower = [pt(tx1 - tx, c.lineAt(tx1 - tx)), ...corner];
    const mid = (ty0 + ty1) / 2;
    const tab = [...lower, ...[...lower].reverse().map((p) => pt(p.x, -p.y))].map((p) => pt(p.x + tx, p.y + mid));
    return {
        ...sheet,
        bleedPath: polygonsToPath(union([
            grown(['half-left', 'sleeve', 'half-right']), grown(['cover', 'base', 'foot']), tab,
        ])),
        dxfBleed: true,
    };
}
