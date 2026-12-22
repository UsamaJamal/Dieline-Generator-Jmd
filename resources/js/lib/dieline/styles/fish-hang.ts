import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { measuredFish, measuredFishBleed } from './fishHang189020';
import { dims, hinge } from './parts';

/**
 * Hanging fish-shaped box, laid out like Pacdora's polygonal box dieline 189020 (read off its
 * 80.6 × 20.6 × 180.6 mm, 0.5 mm file). A flat fish: two eight-sided faces with walls between them.
 *
 *          [flap]                [top wall + its diagonal wall]
 *   fish face (fin, tail)  wall  plain face  wall  glue        head piece (cut apart)
 *                                [diagonal wall + bottom wall + diagonal wall]
 *
 * The plain face lies on the table. Its top and bottom edges carry strips that bend round three of
 * its diagonals; the fourth diagonal, at the head by the joining wall, is closed by a separate piece
 * whose wings slide in against both faces. Each diagonal wall locks with a small tab through a slot
 * in the crease beside it. The fish face is a board narrower on the glue side, so the wall there
 * stands outside it; its fin, tail and hanging hole are part of it.
 *
 * Length × width × height are crease to crease (80.6 × 20.6 × 180.6 on the file). The corners are cut
 * 0.8 × 2 times the width in (16.48 × 41.2 on the file) and the diagonal flaps are half the width:
 * the file's numbers are those exactly, so they are taken to grow with the width; the fin reaches a
 * quarter of the length out. Tabs, slots, the glue flap and the tail keep the file's sizes.
 */

const stage = ([from, to]: readonly [number, number], angle: number): Pick<Panel, 'foldAngle' | 'foldStage'> => ({ foldAngle: angle, foldStage: [from, to] });

/**
 * The order of the 3D, as Pacdora's slider shows it, on the body's own progress (the whole slider's
 * first half): the strips stand up, the walls rise and the fish face swings over, then the strips
 * bend round the diagonals and lock. The head piece folds and goes in over the second half.
 */
export const FISH_HANG_MOTION = {
    strips: [0, 0.12],
    flaps: [0.02, 0.14],
    wallRight: [0.12, 0.3],
    glue: [0.2, 0.36],
    wallLeft: [0.16, 0.46],
    front: [0.3, 0.72],
    topFlap: [0.6, 0.74],
    diagonals: [0.78, 0.94],
    tabs: [0.7, 0.78],
} as const;

/** Where on the whole slider the body has finished, and the head piece's folding and moving in. */
export const FISH_HANG_STEPS = { body: 0.5, headFold: [0.5, 0.6], headIn: [0.62, 1] } as const;

export const FISH_HANG = {
    /** The joining tabs: hinge half width (a board in from the strip's edge), half width at the edge, 1 out, and at the tip 4.5 out. */
    tabHinge: 4.45,
    tabEdge: 4.64,
    tabShoulder: 5,
    tabTip: 4,
    tabReach: 4.5,
    /** The slot beside each tab: half its length on the crease, half at its far side (0.75 into the flap), half at its ends (a board into the face). */
    slotGap: 4.95,
    slotFar: 4.5,
    slotEnd: 5.25,
    slotDepth: 0.75,
    glue: 16,
    glueAngle: 15,
    /** The tail under the fish face: its neck, how far it flares out each side and down, its rounded foot. */
    neck: 8.24,
    flare: 12.86,
    flareDrop: 25.72,
    tail: 41.2,
    tailRadius: 5,
    hole: 5,
    holeDrop: 16.48,
    /** The head piece: its wings, the flat bit at their top, the tab at the wall end, and the gap to the glue flap on the sheet. */
    wing: 26.1,
    wingFlat: 5,
    headTab: 20.6,
    capNeck: 5,
    headGap: 10,
} as const;

export function fishHangPanels(params: BoxParams): Panel[] {
    const { L, W, D: H, t } = dims(params);
    const measured = measuredFish(params);
    // 189020. The head wall loses one caliper per side. Its two wings
    // take up the difference. The slot crosses the crease between its
    // inner and outer ends. Corrugated tabs have longer shoulder runs.
    const S = measured ? {
        ...FISH_HANG,
        wing: 25.6 + t,
        tabEdge: 4.45 + .55 * t / measured.shoulder,
        tabReach: measured.reach - t,
        slotEnd: 4.5 + measured.slotDepth,
        slotGap: 4.5 + measured.slotDepth ** 2 / (measured.slotDepth + t),
        slotDepth: measured.slotDepth,
    } : FISH_HANG;
    const shoulder = measured ? measured.shoulder - t : 1;
    const M = FISH_HANG_MOTION;
    // Written as on Pacdora's file: x across the sheet from the fish face's top left corner, y up from the bottom strip's foot.
    const P = (x: number, y: number) => pt(round(x, 4), round(-y, 4));

    const dx = Math.min(0.8 * W, L / 2 - 5);
    const dy = Math.min(2 * W, H / 2 - 5);
    const diag = Math.hypot(dx, dy);
    const tilt = (Math.atan2(dy, dx) * 180) / Math.PI;

    const top = L - 2 * dx;
    const xFR = top + dx;
    const [xBL, xBR] = [xFR + W, xFR + W + L];
    const xRW = xBR + W;
    const [yB, yT] = [W - t, W - t + H];
    const [yv0, yv1] = [yB + dy, yT - dy];
    const [sL, sR] = [xBL + dx, xBR - dx];
    const strip = W - t;

    const back: Panel = {
        id: 'back',
        name: 'Back Face',
        polygon: [P(sL, yT), P(sR, yT), P(xBR, yv1), P(xBR, yv0), P(sR, yB), P(sL, yB), P(xBL, yv0), P(xBL, yv1)],
        foldAngle: 0,
        side: 'outside',
    };

    /* The wall that joins the faces, and the fish face on it. */
    const wallLeft: Panel = {
        id: 'wall-left',
        name: 'Side Wall',
        polygon: [P(xFR, yv0), P(xBL, yv0), P(xBL, yv1), P(xFR, yv1)],
        hinge: hinge(P(xBL, yv0), P(xBL, yv1)),
        parentId: 'back',
        ...stage(M.wallLeft, 90),
        side: 'outside',
    };

    const trim = measured ? (measured.paper ? .5 : 1) : t;
    const xl = -dx + trim;
    const slope = dy / dx;
    const fr = L / 4;
    const tip = yv0 + 0.2 * (yv1 - yv0);
    const k = 0.5523;
    // The measured fin joins a 12.59375 mm round to an ellipse.
    const curve = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, count: number) =>
        Array.from({ length: count + 1 }, (_, i) => {
            const angle = a + (b - a) * i / count;
            return P(cx + rx * Math.cos(angle), cy + ry * Math.sin(angle));
        });
    const endAngle = Math.atan(.75);
    const fin: Pt[] = measured ? [
        ...curve(xl - fr / 2, tip - .375 * fr, .625 * fr, .625 * fr, endAngle, Math.PI - endAngle, 48),
        ...curve(xl, tip, fr, yv1 - tip, Math.PI, Math.PI / 2, 96).slice(1),
    ] : [
        P(xl, tip),
        ...cubic([xl, tip], [xl - 0.1181 * fr, tip + 0.1573 * fr], [xl - 0.3032 * fr, tip + 0.2501 * fr], [xl - fr / 2, tip + 0.2501 * fr]),
        ...cubic([xl - fr / 2, tip + 0.2501 * fr], [xl - 0.6968 * fr, tip + 0.2501 * fr], [xl - 0.8819 * fr, tip + 0.1573 * fr], [xl - fr, tip]),
        ...cubic([xl - fr, tip], [xl - fr, tip + k * (yv1 - tip)], [xl - k * fr, yv1], [xl, yv1], 24),
    ];
    const [neck, foot] = [yB - S.neck, yB - S.tail];
    const flareY = yB - S.neck - S.flareDrop;
    const radius = S.tailRadius;
    const centre = (neck - foot - radius * (1 + Math.sqrt(5))) / 2;
    const tangent = Math.atan(.5);
    const tail: Pt[] = measured ? [
        P(top, neck),
        ...curve(top + centre, foot + radius, radius, radius, tangent, -Math.PI / 2, 40),
        ...curve(-centre, foot + radius, radius, radius, -Math.PI / 2, -Math.PI - tangent, 40),
        P(0, neck),
    ] : [
        P(top, neck),
        P(top + S.flare, flareY),
        ...cubic([top + S.flare, flareY], [top + S.flare + 0.78, flareY - 1.55], [top + S.flare + 0.69, flareY - 3.39], [top + S.flare - 0.22, flareY - 4.87]),
        ...cubic([top + S.flare - 0.22, flareY - 4.87], [top + S.flare - 1.13, flareY - 6.34], [top + S.flare - 2.74, foot], [top + S.flare - 4.47, foot]),
        P(-S.flare + 4.47, foot),
        ...cubic([-S.flare + 4.47, foot], [-S.flare + 2.74, foot], [-S.flare + 1.13, flareY - 6.34], [-S.flare + 0.22, flareY - 4.87]),
        ...cubic([-S.flare + 0.22, flareY - 4.87], [-S.flare - 0.69, flareY - 3.39], [-S.flare - 0.78, flareY - 1.55], [-S.flare, flareY]),
        P(0, neck),
    ];
    const front: Panel = {
        id: 'front',
        name: 'Fish Face',
        polygon: [
            P(0, yT),
            P(top, yT),
            P(xFR, yv1),
            P(xFR, yv0),
            P(top, yB),
            ...tail,
            P(0, yB),
            P(xl, yB + (dx - trim) * slope),
            ...fin.slice(0, -1),
            P(xl, yv1),
            P(xl, yT - (dx - trim) * slope),
        ],
        hinge: hinge(P(xFR, yv0), P(xFR, yv1)),
        parentId: 'wall-left',
        ...stage(M.front, 90),
        holes: [circle(top / 2, yB - S.holeDrop, S.hole)],
        side: 'outside',
    };
    const topFlap: Panel = {
        id: 'top-flap',
        name: 'Top Flap',
        polygon: [P(0, yT), P(0, yT + W), P(top, yT + W), P(top, yT)],
        hinge: hinge(P(0, yT), P(top, yT)),
        parentId: 'front',
        ...stage(M.topFlap, 90),
        side: 'outside',
    };

    /* The other wall and its glue flap, which goes in under the fish face's edge. */
    const wallRight: Panel = {
        id: 'wall-right',
        name: 'Side Wall',
        polygon: [P(xBR, yv0), P(xRW, yv0), P(xRW, yv1), P(xBR, yv1)],
        hinge: hinge(P(xBR, yv0), P(xBR, yv1)),
        parentId: 'back',
        ...stage(M.wallRight, 90),
        side: 'outside',
    };
    const taper = S.glue * Math.tan((S.glueAngle * Math.PI) / 180);
    const glue: Panel = {
        id: 'glue',
        name: 'Glue Flap',
        polygon: [P(xRW, yv0), P(xRW + S.glue, yv0 + taper), P(xRW + S.glue, yv1 - taper), P(xRW, yv1)],
        hinge: hinge(P(xRW, yv0), P(xRW, yv1)),
        parentId: 'wall-right',
        ...stage(M.glue, 90),
        stackLayer: 1,
        side: 'outside',
    };

    /* The strips: a straight wall on the face's top or bottom edge, a diagonal wall at each end that bends round. */
    const tabs: Panel[] = [];
    const notch = (cx: number, edge: number, s: 1 | -1): Pt[] => [P(cx - S.tabEdge, edge), P(cx - S.tabHinge, edge - s * t), P(cx + S.tabHinge, edge - s * t), P(cx + S.tabEdge, edge)];
    const tab = (id: string, parentId: string, cx: number, edge: number, s: 1 | -1): Panel => ({
        id,
        name: 'Lock Tab',
        polygon: [
            P(cx - S.tabHinge, edge - s * t),
            P(cx - S.tabEdge, edge),
            P(cx - S.tabShoulder, edge + s * shoulder),
            P(cx - S.tabTip, edge + s * S.tabReach),
            P(cx + S.tabTip, edge + s * S.tabReach),
            P(cx + S.tabShoulder, edge + s * shoulder),
            P(cx + S.tabEdge, edge),
            P(cx + S.tabHinge, edge - s * t),
        ],
        hinge: hinge(P(cx - S.tabHinge, edge - s * t), P(cx + S.tabHinge, edge - s * t)),
        parentId,
        ...stage(M.tabs, 90),
        stackLayer: 1,
        slits: [-1, 1].map((e) => ({ a: P(cx + e * S.tabHinge, edge - 2 * s * t), b: P(cx + e * S.tabHinge, edge - s * t) })),
        side: 'outside',
    });
    // A diagonal wall from x0 to x1 (x1 at the bend), between y0 (on the face) and y1, a tab on both edges.
    const diagonal = (id: string, parentId: string, x0: number, x1: number, y0: number, y1: number): Panel => {
        const cx = (x0 + x1) / 2;
        const [lo, hi] = [Math.min(y0, y1), Math.max(y0, y1)];
        const [a, b] = x0 < x1 ? [x0, x1] : [x1, x0];
        tabs.push(tab(`${id}-tab-out`, id, cx, hi, 1), tab(`${id}-tab-in`, id, cx, lo, -1));
        return {
            id,
            name: 'Diagonal Wall',
            polygon: [P(a, lo), ...notch(cx, lo, -1), P(b, lo), P(b, hi), ...notch(cx, hi, 1).reverse(), P(a, hi)],
            hinge: hinge(P(x1, lo), P(x1, hi)),
            parentId,
            ...stage(M.diagonals, tilt),
            side: 'outside',
        };
    };
    const topWall: Panel = {
        id: 'top-wall',
        name: 'Top Wall',
        polygon: [P(sL, yT), P(sR, yT), P(sR, yT + strip), P(sL, yT + strip)],
        hinge: hinge(P(sL, yT), P(sR, yT)),
        parentId: 'back',
        ...stage(M.strips, 90),
        stackLayer: 1,
        side: 'outside',
    };
    const bottomWall: Panel = {
        id: 'bottom-wall',
        name: 'Bottom Wall',
        polygon: [P(sL, 0), P(sR, 0), P(sR, yB), P(sL, yB)],
        hinge: hinge(P(sL, yB), P(sR, yB)),
        parentId: 'back',
        ...stage(M.strips, 90),
        side: 'outside',
    };
    const diagonals = [
        diagonal('diagonal-top-right', 'top-wall', sR + diag, sR, yT, yT + strip),
        diagonal('diagonal-bottom-left', 'bottom-wall', sL - diag, sL, 0, yB),
        diagonal('diagonal-bottom-right', 'bottom-wall', sR + diag, sR, 0, yB),
    ];

    /*
     * The flaps on the diagonal creases, half the width, inside the diagonal walls. Each crease has the
     * slot for a wall's tab at its middle. `a` is the corner on the face's straight edge, `b` the end
     * of its side; `square`: both ends at right angles to the crease (else the `a` end along the edge).
     */
    const flap = (id: string, parentId: string, a: [number, number], b: [number, number], s: 1 | -1, square: boolean): Panel => {
        const w = W / 2;
        // Out of the face, at right angles to the crease; s: which side of a→b that is.
        const [ex, ey] = [(b[0] - a[0]) / diag, (b[1] - a[1]) / diag];
        const [nx, ny] = [-ey * s, ex * s];
        const at = (d: number, n: number) => P(a[0] + ex * d + nx * n, a[1] + ey * d + ny * n);
        const mid = diag / 2;
        // Not square: the flap's end at a runs on along the face's edge, to where its far side meets it.
        const onEdge = (-ny * w) / ey;
        return {
            id,
            name: 'Diagonal Flap',
            polygon: [P(...a), square ? at(0, w) : P(a[0] + ex * onEdge + nx * w, a[1]), at(diag, w), P(...b)],
            hinge: hinge(P(...a), P(...b)),
            parentId,
            // Compressed diagonals put the back flaps in the side
            // walls' path. Raise those walls before turning the flaps.
            ...stage(!measured && H < W && parentId === 'back' ? [.46, .58] : M.flaps, 90),
            stackLayer: 1,
            hingeGaps: [{ a: at(mid - S.slotGap, 0), b: at(mid + S.slotGap, 0) }],
            slits: [
                [at(mid - S.slotEnd, -t), at(mid - S.slotFar, S.slotDepth)],
                [at(mid - S.slotFar, S.slotDepth), at(mid + S.slotFar, S.slotDepth)],
                [at(mid + S.slotFar, S.slotDepth), at(mid + S.slotEnd, -t)],
            ].map(([p, q]) => ({ a: p, b: q })),
            side: 'outside',
        };
    };
    const flaps = [
        flap('flap-top-right', 'back', [sR, yT], [xBR, yv1], 1, false),
        flap('flap-bottom-right', 'back', [sR, yB], [xBR, yv0], -1, false),
        flap('flap-bottom-left', 'back', [sL, yB], [xBL, yv0], 1, false),
        flap('flap-fish', 'front', [top, yB], [xFR, yv0], -1, true),
    ];

    /* The head piece, cut apart beside the glue flap: a wall the height of the inside, wings and a tab at each end. */
    const hx = xRW + S.glue + S.headGap + S.wing;
    const hw = W - 2 * t;
    const [h0, h1] = [yv0 - diag, yv0];
    const r = hw / 2;
    const head: Panel = {
        id: 'head-wall',
        name: 'Head Wall',
        polygon: [P(hx, h0), P(hx + hw, h0), P(hx + hw, h1), P(hx, h1)],
        foldAngle: 0,
        side: 'outside',
    };
    const headParts: Panel[] = [
        head,
        {
            id: 'head-wing-left',
            name: 'Head Wing',
            polygon: [P(hx, h0), P(hx - S.wing, h0), P(hx - S.wing, h0 + dy), P(hx - S.wing + S.wingFlat, h0 + dy), P(hx, h1)],
            hinge: hinge(P(hx, h0), P(hx, h1)),
            parentId: 'head-wall',
            foldAngle: 90,
            foldStage: [0, 0.6],
            side: 'outside',
        },
        {
            id: 'head-wing-right',
            name: 'Head Wing',
            polygon: [P(hx + hw, h1), P(hx + hw + S.wing - S.wingFlat, h0 + dy), P(hx + hw + S.wing, h0 + dy), P(hx + hw + S.wing, h0), P(hx + hw, h0)],
            hinge: hinge(P(hx + hw, h0), P(hx + hw, h1)),
            parentId: 'head-wall',
            foldAngle: 90,
            foldStage: [0, 0.6],
            side: 'outside',
        },
        {
            id: 'head-tab',
            name: 'Head Tab',
            polygon: [P(hx, h0), P(hx, h0 - S.headTab), P(hx + hw, h0 - S.headTab), P(hx + hw, h0)],
            hinge: hinge(P(hx, h0), P(hx + hw, h0)),
            parentId: 'head-wall',
            foldAngle: 90 - tilt,
            foldStage: [0.4, 1],
            stackLayer: 1,
            side: 'outside',
        },
        {
            id: 'head-cap',
            name: 'Head Tab',
            polygon: [P(hx, h1), P(hx, h1 + S.capNeck), ...cubicArc(hx + r, h1 + S.capNeck, r).map(([x, y]) => P(x, y)), P(hx + hw, h1 + S.capNeck), P(hx + hw, h1)],
            hinge: hinge(P(hx, h1), P(hx + hw, h1)),
            parentId: 'head-wall',
            foldAngle: tilt,
            foldStage: [0.4, 1],
            stackLayer: 1,
            side: 'outside',
        },
    ];

    return [back, wallLeft, front, topFlap, wallRight, glue, topWall, bottomWall, ...diagonals, ...tabs, ...flaps, ...headParts];

    function cubic(p0: [number, number], c1: [number, number], c2: [number, number], p1: [number, number], n = 12): Pt[] {
        return Array.from({ length: n }, (_, i) => {
            const s = (i + 1) / n;
            const u = 1 - s;
            const x = u * u * u * p0[0] + 3 * u * u * s * c1[0] + 3 * u * s * s * c2[0] + s * s * s * p1[0];
            const y = u * u * u * p0[1] + 3 * u * u * s * c1[1] + 3 * u * s * s * c2[1] + s * s * s * p1[1];
            return P(x, y);
        });
    }
    function circle(cx: number, cy: number, radius: number): Pt[] {
        const n = measured ? 128 : 48;
        return Array.from({ length: n }, (_, i) => P(cx + radius * Math.cos((i / n) * 2 * Math.PI), cy + radius * Math.sin((i / n) * 2 * Math.PI)));
    }
    // The cap's half circle over (cx, cy), from its left end round the top to the right (ends left out).
    function cubicArc(cx: number, cy: number, radius: number): [number, number][] {
        const n = measured ? 96 : 24;
        return Array.from({ length: n - 1 }, (_, i) => {
            const a = Math.PI - ((i + 1) / n) * Math.PI;
            return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
        });
    }
}

export function generateFishHang(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const size = (l: number, w: number, d: number) => ({ length: round(L + l * t), width: round(W + w * t), depth: round(D + d * t) });
    const sheet = buildDielineResult(fishHangPanels(params), {
        sizes: { inner: size(-1.2, -1.2, -1.2), knife: size(0, 0, 0), outer: size(0.8, 0.8, 0.8), foldOffset: round(t) },
    });
    const profile = measuredFish(params);
    return profile ? { ...sheet, bleed: profile.bleedMm, dxfBleed: true, bleedPath: measuredFishBleed(profile) } : sheet;
}
