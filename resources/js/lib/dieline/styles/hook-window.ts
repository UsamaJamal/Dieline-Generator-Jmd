import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { hookTongueEditor, stockDrawing } from './hookTongueEditor';
import { pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { smoothAt } from './options';
import { dims, hinge } from './parts';

/**
 * Square hanging toy box with a window, laid out like Pacdora's hook box with a window (dieline 102622,
 * read off its 102 × 102 × 102 mm, 0.5 mm file). Four walls in a row, the front with the window third:
 *
 *               [hang tab, two plies and a tuck]          [top lid + tuck]
 *   (glue)  back        side (dust flaps)        front (window)        side (dust flaps)
 *                                                [bottom lid + tuck]
 *
 * The hang tab stands up from the back; its second ply folds down behind the first (both holes line up)
 * and its little tuck goes into the box against the back. Both lids hang from the front and tuck in
 * against the back. The front is a board higher than the other walls, so the lids lie on their edges.
 * Sizes are crease to crease, as on Pacdora.
 *
 * Measured on the one file there is: everything at that size. What did not change with it (the tab's
 * 40 mm plies and hole, the glue flap, the tucks' 15 mm and their 8 mm locks, the dust flaps' corners) is
 * kept at other sizes; the dust flaps reach half across, the window is the front's middle half.
 */

type Key = [time: number, angle: number];
function motion(...keys: Key[]): Pick<Panel, 'foldAngle' | 'foldStage' | 'foldCurve'> {
    const [from, to] = [keys[0][0], keys[keys.length - 1][0]];
    return {
        foldAngle: keys[keys.length - 1][1],
        foldStage: [from, to],
        ...(keys.length > 2 ? { foldCurve: keys.slice(1, -1).map(([time, angle]) => ({ at: smoothAt(from, to, time), angle })) } : {}),
    };
}

/** The order of the 3D, as Pacdora's slider shows it. */
export const HOOK_WINDOW_MOTION = {
    sideLeft: [[0, 0], [0.1, 90]],
    back: [[0.04, 0], [0.14, 90]],
    glue: [[0.1, 0], [0.16, 90]],
    sideRight: [[0.12, 0], [0.2, 90]],
    ply: [[0.24, 0], [0.36, 180]],
    bottomDust: [[0.4, 0], [0.5, 90]],
    bottomTuck: [[0.48, 0], [0.54, 90]],
    bottomLid: [[0.52, 0], [0.64, 90]],
    topDust: [[0.66, 0], [0.78, 90]],
    topTuck: [[0.82, 0], [0.9, 90]],
    topLid: [[0.88, 0], [1, 90]],
} satisfies Record<string, Key[]>;
const M = HOOK_WINDOW_MOTION;

/** Sizes on Pacdora's sheet that did not come from the box's size. */
export const HOOK_WINDOW = {
    /** Each ply of the hang tab, and the round of its top corners. */
    ply: 40,
    plyRadius: 20,
    /** The tab's tuck, its taper and how far in from the tab's sides it starts. */
    plyTuck: 20,
    plyTuckTaper: 3.53,
    plyTuckInset: 2,
    /** The hole: a slot 30 × 5 with a round bump of 4 on its edge, 14 from the tab's fold. */
    slot: 30,
    slotHeight: 5,
    bump: 4,
    slotFromFold: 14,
    glue: 16,
    glueAngle: 15,
    tuck: 15,
    tuckRadius: 7.5,
    /** How far the tucks are cut free of their lids at each end (their locks). */
    lock: 8,
} as const;

/** A corner rounded the way Pacdora draws it: a quadratic pulled to the square corner, as `n` points after p0. */
function round3(p0: Pt, corner: Pt, p1: Pt, n = 12): Pt[] {
    const c1 = { x: p0.x + ((corner.x - p0.x) * 2) / 3, y: p0.y + ((corner.y - p0.y) * 2) / 3 };
    const c2 = { x: p1.x + ((corner.x - p1.x) * 2) / 3, y: p1.y + ((corner.y - p1.y) * 2) / 3 };
    return Array.from({ length: n }, (_, i) => {
        const s = (i + 1) / n;
        const u = 1 - s;
        const x = u * u * u * p0.x + 3 * u * u * s * c1.x + 3 * u * s * s * c2.x + s * s * s * p1.x;
        const y = u * u * u * p0.y + 3 * u * u * s * c1.y + 3 * u * s * s * c2.y + s * s * s * p1.y;
        return pt(round(x, 4), round(y, 4));
    });
}

export function hookWindowPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const S = HOOK_WINDOW;
    // Written as on Pacdora's file: x across the sheet from the back's left crease, y up from its foot.
    const P = (x: number, y: number) => pt(round(x, 4), round(-y, 4));
    const Q = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, n?: number) => round3(P(x0, y0), P(cx, cy), P(x1, y1), n);

    const H = D - 2 * t;
    // 102622 keeps the outside cut 0.5 mm short on every paper stock.
    const seam = stockDrawing(params) ? .5 : t;
    const [xb, xc, xd, xe] = [L, L + W, 2 * L + W, 2 * L + 2 * W - seam];
    const h = t / 2;

    /* The back, the hang tab's first ply on its top edge (a crease the 3D does not fold). */
    const ply = S.ply;
    const pr = Math.min(S.plyRadius, L / 4);
    const back: Panel = {
        id: 'back',
        name: 'Back',
        polygon: [P(0, 0), P(xb, 0), P(xb, H), P(xb, H + ply - pr), ...Q(xb, H + ply - pr, xb, H + ply, xb - pr, H + ply, 16), P(pr, H + ply), ...Q(pr, H + ply, 0, H + ply, 0, H + ply - pr, 16), P(0, H)],
        hinge: hinge(P(xb, 0), P(xb, H)),
        parentId: 'side-left',
        ...motion(...M.back),
        creases: [{ a: P(0, H), b: P(xb, H) }],
        holes: [hangHole(L / 2, H + ply - S.slotFromFold, -1)],
        side: 'outside',
    };
    function hangHole(cx: number, edge: number, s: 1 | -1): Pt[] {
        // `edge`: the slot's side the bump is on; s: the way the slot lies from it (-1 down the sheet).
        const [half, r, b] = [S.slot / 2, S.slotHeight / 2, S.bump];
        const far = edge + s * S.slotHeight;
        return [
            P(cx - half, edge + s * r),
            ...Q(cx - half, edge + s * r, cx - half, edge, cx - half + r, edge),
            P(cx - b, edge),
            ...Q(cx - b, edge, cx - b, edge - s * b, cx, edge - s * b),
            ...Q(cx, edge - s * b, cx + b, edge - s * b, cx + b, edge),
            P(cx + half - r, edge),
            ...Q(cx + half - r, edge, cx + half, edge, cx + half, edge + s * r),
            ...Q(cx + half, edge + s * r, cx + half, far, cx + half - r, far),
            P(cx - half + r, far),
            ...Q(cx - half + r, far, cx - half, far, cx - half, edge + s * r).slice(0, -1),
        ];
    }

    /* The tab's second ply, folded down behind the first, and its tuck (a crease the 3D does not fold). */
    const [fold, plyEnd] = [H + ply, H + 2 * ply];
    const [ti, tt] = [S.plyTuckInset, S.plyTuckTaper];
    const ply2: Panel = {
        id: 'hang-ply',
        name: 'Hang Tab (second ply)',
        polygon: [
            P(pr, fold),
            P(xb - pr, fold),
            ...Q(xb - pr, fold, xb, fold, xb, fold + pr, 16),
            P(xb, plyEnd - ti),
            P(xb - ti, plyEnd),
            P(xb - ti - tt, plyEnd + S.plyTuck),
            P(ti + tt, plyEnd + S.plyTuck),
            P(ti, plyEnd),
            P(0, plyEnd - ti),
            P(0, fold + pr),
            ...Q(0, fold + pr, 0, fold, pr, fold, 16).slice(0, -1),
        ],
        hinge: hinge(P(pr, fold), P(xb - pr, fold)),
        parentId: 'back',
        // After the walls, as on Pacdora; in a box too shallow for it to swing past the front, while the sheet is flat.
        ...motion(...(W < ply + S.plyTuck + 2 ? ([[0, 0], [0.04, 180]] as Key[]) : M.ply)),
        // Just short of flat, so the plies do not sit in one plane.
        foldBiasDeg: -0.3,
        creases: [{ a: P(ti, plyEnd), b: P(xb - ti, plyEnd) }],
        holes: [hangHole(L / 2, fold + S.slotFromFold, 1)],
        side: 'inside',
    };

    const glueTaper = S.glue * Math.tan((S.glueAngle * Math.PI) / 180);
    const glue: Panel = {
        id: 'glue',
        name: 'Glue Flap',
        polygon: [P(0, H), P(-S.glue, H - glueTaper), P(-S.glue, glueTaper), P(0, 0)],
        hinge: hinge(P(0, H), P(0, 0)),
        parentId: 'back',
        ...motion(...M.glue),
        side: 'inside',
    };

    /* The side walls: a little round at their corners by the front, whose creases run half a board past theirs. */
    const sideLeft: Panel = {
        id: 'side-left',
        name: 'Left Side',
        polygon: [P(xb, 0), P(xc - h, 0), ...Q(xc - h, 0, xc, 0, xc, -h, 2), P(xc, H + h), ...Q(xc, H + h, xc, H, xc - h, H, 2), P(xb, H)],
        hinge: hinge(P(xc, -h), P(xc, H + h)),
        parentId: 'front',
        ...motion(...M.sideLeft),
        side: 'outside',
    };
    const sideRight: Panel = {
        id: 'side-right',
        name: 'Right Side',
        polygon: [P(xd, -h), ...Q(xd, -h, xd, 0, xd + h, 0, 2), P(xe, 0), P(xe, H), P(xd + h, H), ...Q(xd + h, H, xd, H, xd, H + h, 2)],
        hinge: hinge(P(xd, H + h), P(xd, -h)),
        parentId: 'front',
        ...motion(...M.sideRight),
        side: 'outside',
    };

    /*
     * A dust flap, half across the box. `back`: its edge by the back, `front`: the front's crease; y0 its
     * crease, s: 1 up the sheet, -1 down. Its corner by the back is cut away, so the tucks go past it.
     */
    const reach = Math.max(L / 2, 24);
    const dustFlap = (back: number, front: number, y0: number, s: 1 | -1): Pt[] => {
        const d = Math.sign(front - back);
        const X = (v: number) => back + d * v;
        const Y = (v: number) => y0 + s * v;
        const slant = 3 + ((reach - 18.88) * 7.42) / 32.12;
        const F = (v: number) => front - d * v;
        return [
            P(X(0), Y(0)),
            P(X(0), Y(6)),
            P(X(3), Y(9)),
            P(X(slant), Y(reach - 9.88)),
            ...round3(P(X(slant), Y(reach - 9.88)), P(X(slant + 1.52 * 1.5), Y(reach)), P(X(slant + 12.42), Y(reach)), 4),
            P(F(3.5), Y(reach)),
            P(F(3.5), Y(3)),
            P(F(0.42), Y(0.07)),
            ...round3(P(F(0.42), Y(0.07)), P(F(0.35), Y(0)), P(F(h), Y(0)), 2),
        ];
    };
    const dust = (id: string, name: string, parentId: string, polygon: Pt[], a: Pt, b: Pt, m: Key[]): Panel => ({
        id,
        name,
        polygon,
        hinge: hinge(a, b),
        parentId,
        ...motion(...m),
        side: 'inside',
    });
    // The left side's top flap stands a board clear of the back: the tab's tuck comes down there.
    const dusts = [
        dust('dust-top-left', 'Top Left Dust Flap', 'side-left', dustFlap(xb + 2 * t, xc, H, 1), P(xb + t, H), P(xc - h, H), M.topDust),
        dust('dust-bottom-left', 'Bottom Left Dust Flap', 'side-left', dustFlap(xb + t, xc, 0, -1), P(xc - h, 0), P(xb + t, 0), M.bottomDust),
        dust('dust-top-right', 'Top Right Dust Flap', 'side-right', dustFlap(xe, xd, H, 1), P(xe, H), P(xd + h, H), M.topDust),
        dust('dust-bottom-right', 'Bottom Right Dust Flap', 'side-right', dustFlap(xe, xd, 0, -1), P(xd + h, 0), P(xe, 0), M.bottomDust),
    ];

    /* The front, its window the middle half, and the lids on it. */
    const [fw, fh] = [L / 2, D / 2];
    const wr = Math.min(fw, fh) / 8;
    const [wx, wy] = [xc + L / 4, -t + D / 4];
    const window: Pt[] = [
        P(wx, wy + wr),
        ...Q(wx, wy + wr, wx, wy, wx + wr, wy),
        P(wx + fw - wr, wy),
        ...Q(wx + fw - wr, wy, wx + fw, wy, wx + fw, wy + wr),
        P(wx + fw, wy + fh - wr),
        ...Q(wx + fw, wy + fh - wr, wx + fw, wy + fh, wx + fw - wr, wy + fh),
        P(wx + wr, wy + fh),
        ...Q(wx + wr, wy + fh, wx, wy + fh, wx, wy + fh - wr),
    ];
    const front: Panel = {
        id: 'front',
        name: 'Front',
        polygon: [P(xc, -t), P(xd, -t), P(xd, -h), P(xd, H + h), P(xd, H + t), P(xc, H + t), P(xc, H + h), P(xc, -h)],
        foldAngle: 0,
        holes: [window],
        side: 'outside',
    };

    /*
     * A lid of `len` from the crease y0 (s: 1 up the sheet), and its tuck. The tuck is cut free of the lid
     * for `lock` at each end, on a line 1.5 boards past its crease, the cut running a board into the lid.
     */
    const lidAndTuck = (id: 'top' | 'bottom', y0: number, len: number, s: 1 | -1, lid: Key[], tuck: Key[]): Panel[] => {
        const Y = (v: number) => y0 + s * v;
        const c = len; // the tuck's crease
        const nick = c + 1.5 * t;
        const k = S.lock;
        const rr = Math.min(0.5, k);
        const shoulder = (x0: number, d: 1 | -1): Pt[] => [P(x0 + d * (k - rr), Y(nick)), ...Q(x0 + d * (k - rr), Y(nick), x0 + d * k, Y(nick), x0 + d * k, Y(nick - rr), 2)];
        const left = shoulder(xc, 1);
        const right = shoulder(xd, -1);
        const name = id === 'top' ? 'Top' : 'Bottom';
        const lidPolygon = [P(xc, Y(0)), P(xd, Y(0)), P(xd, Y(nick)), P(xd - t, Y(nick)), ...right, P(xd - k, Y(c)), P(xc + k, Y(c)), ...[...left].reverse(), P(xc + t, Y(nick)), P(xc, Y(nick))];
        const tr = Math.min(S.tuckRadius, S.tuck / 2);
        const far = c + S.tuck;
        const tuckPolygon = [
            P(xc + k, Y(c)),
            ...[...left].reverse(),
            P(xc + t, Y(nick)),
            P(xc + t, Y(far - tr)),
            ...Q(xc + t, Y(far - tr), xc + t, Y(far), xc + t + tr, Y(far)),
            P(xd - t - tr, Y(far)),
            ...Q(xd - t - tr, Y(far), xd - t, Y(far), xd - t, Y(far - tr)),
            P(xd - t, Y(nick)),
            ...right,
            P(xd - k, Y(c)),
        ];
        return [
            {
                id: `${id}-lid`,
                name: `${name} Lid`,
                polygon: lidPolygon,
                hinge: s === 1 ? hinge(P(xc, Y(0)), P(xd, Y(0))) : hinge(P(xd, Y(0)), P(xc, Y(0))),
                parentId: 'front',
                ...motion(...lid),
                slits: [
                    { a: P(xc + k, Y(c)), b: P(xc + k, Y(c - t)) },
                    { a: P(xd - k, Y(c)), b: P(xd - k, Y(c - t)) },
                ],
                side: 'outside',
            },
            {
                id: `${id}-tuck`,
                name: `${name} Tuck Flap`,
                polygon: tuckPolygon,
                hinge: s === 1 ? hinge(P(xc + k, Y(c)), P(xd - k, Y(c))) : hinge(P(xd - k, Y(c)), P(xc + k, Y(c))),
                parentId: `${id}-lid`,
                ...motion(...tuck),
                // Once folded, it flexes with its lid to go in past the dust flaps.
                foldFollow: 'tuck-insert',
                side: 'inside',
            },
        ];
    };

    const panels = [
        front,
        sideLeft,
        back,
        ply2,
        glue,
        sideRight,
        ...dusts,
        // The bottom lid is half a board longer than the top one.
        ...lidAndTuck('bottom', -t, W - 2.5 * t, -1, M.bottomLid, M.bottomTuck),
        ...lidAndTuck('top', H + t, W - 3.5 * t, 1, M.topLid, M.topTuck),
    ];
    // Every outline the same way round as the front's.
    const area = (q: Pt[]) => q.reduce((sum, a, i) => sum + a.x * q[(i + 1) % q.length].y - q[(i + 1) % q.length].x * a.y, 0);
    const way = Math.sign(area(front.polygon));
    return panels.map((p) => (Math.sign(area(p.polygon)) === way ? p : { ...p, polygon: [...p.polygon].reverse() }));
}

/** Inside and outside as Pacdora gives them, in boards. */
export function generateHookWindow(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const size = (l: number, w: number, d: number) => ({ length: round(L + l * t), width: round(W + w * t), depth: round(D + d * t) });
    const row = stockDrawing(params);
    const bleed = row ? Math.min(15, Math.max(0, params.flapSizes?.bleed ?? row.bleedMm)) : undefined;
    const sheet = buildDielineResult(hookWindowPanels(params), {
        ...(bleed !== undefined ? { bleed } : {}),
        sizes: { inner: size(-1.2, -1.2, -3.2), knife: size(0, 0, 0), outer: size(0.8, 0.8, 0.8), foldOffset: round(t) },
    });
    // On shallow custom boxes the long dust flaps fill the opening.
    // Turn the tongue within the lid setback. Leave one board at the
    // wall and another above for the hanging tab's folded return.
    if (!row && !params.flapSizes && D < W) {
        const radius = 1.5 * t;
        for (const end of ['top', 'bottom']) {
            const tongue = sheet.panels.find(q => q.id === end + '-tuck')!;
            if (radius <= 0 || radius * Math.PI / 2 >= HOOK_WINDOW.tuck) continue;
            tongue.hingeKind = 'bend';
            tongue.bendSpan = [0, radius * Math.PI / 2];
            tongue.tuckInsertionClearance = t;
            tongue.tuckInsertionRelease = .01;
        }
    }
    return hookTongueEditor(params, sheet);
}
