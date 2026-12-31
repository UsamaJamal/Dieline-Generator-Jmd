import type { DesignPartKey, Panel } from '../../../types/design';
import { pt } from '../geometry';

/**
 * Pacdora's "long tube" drawer box: a board tube closed at one end by a finger-jointed board (the
 * drawer) in a shorter, larger tube closed at the other end (the case), each in its own wrap.
 * 36021001 and 360210 are both cut by these rules; they differ in names, sheet layout and fold tree.
 *
 * Read from Pacdora's Manufacture knife at 130 sizes and boards of each of the two, 2026-12-30
 * (fixtures/dielines/knife-36021001.json, knife-360210.json).
 */

/** The wrap is this much larger than the board it covers, on every row but the first (mm). */
const PAPER = 0.6;
/** How far a 45 degree cut is moved by the 0.5 mm round it ends in: 0.5 x (sqrt 2 - 1) (mm). */
const RELIEF = 0.2071;

const whole = (v: number) => Math.floor(v + 0.5 + 1e-9);

/** Case panels against the drawer's: a board and 1 mm on each side. */
export const longTubeFit = (board: number, clearance = 2) => 2 * board + clearance;

/** The case is 30 mm shorter than the drawer, never under 40 mm. */
export const longTubeCaseLength = (L: number) => Math.max(40, L - 30);

/** Strip of wrap over the open end's board edge: the board and 0.5 mm, in 0.1 mm steps. */
export const longTubeEdge = (board: number) => Number((Math.round((board + 0.7 - 1.15) * 10) / 10 + 0.9).toFixed(1));

/** The flaps Pacdora chooses for a size. Both wraps get the same turn-in and side flaps, fitted to the case. */
export function longTubeFlaps(L: number, W: number, D: number, board: number) {
    const row = D + longTubeFit(board) + PAPER;
    return {
        /** Flap glued inside the open end; each wrap keeps it to half of its smaller panel. */
        glue: L <= 150 ? 15 : L < 250 ? 20 : 30,
        /** Seam turn-in below the last row. */
        turnIn: Math.min(row / 2, Math.min(25, Math.max(20, whole(row / 4)))),
        /** Side flaps under the end cover. */
        side: Math.min(Math.max(L, W) < 200 ? 15 : 20, whole(L / 4), whole(W / 4), whole(row / 3)),
    };
}

export type XY = [number, number];
export type Kind = 'case' | 'drawer';

const arc = (cx: number, cy: number, r: number, fromDeg: number, toDeg: number, steps = 12): XY[] => {
    const out: XY[] = [];
    for (let i = 0; i <= steps; i++) {
        const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
        out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return out;
};

/** What is left on each side of a finger-jointed panel's middle stretch (half the panel, whole mm). */
const quarter = (panel: number) => (panel - whole(panel / 2)) / 2;

interface Link {
    parent: string;
    a: XY;
    b: XY;
    fold?: number;
}

function mk(id: string, name: string, part: DesignPartKey, poly: XY[], link?: Link): Panel {
    return {
        id,
        name,
        polygon: poly.map(([x, y]) => pt(x, y)),
        ...(link ? { parentId: link.parent, hinge: { a: pt(link.a[0], link.a[1]), b: pt(link.b[0], link.b[1]) } } : {}),
        foldAngle: link ? (link.fold ?? 90) : 0,
        side: 'outside',
        part,
    };
}

const rect = (x: number, y: number, w: number, h: number): XY[] => [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
];

/**
 * A strip of exactly four 10 mm stretches (40 mm, the shortest strip) ends on a recess with nothing
 * left over: Pacdora still cuts the fifth stretch's end, a line one board long in the corner.
 */
const leftoverCut = (width: number, y: number, dir: 1 | -1, t: number, from: 'left' | 'right') => {
    const x = from === 'left' ? width : 0;
    return Math.abs(width - 40) < 1e-6 ? [{ a: pt(x, y), b: pt(x, y + dir * t) }] : [];
};

/** Seam teeth along a strip's short end, left to right at height `y`, stepping `dir` into the strip, counted from side `from`. */
function seamTeeth(width: number, y: number, dir: 1 | -1, t: number, from: 'left' | 'right', phase = 0): XY[] {
    const pitch = Math.max(10, whole(width / 5));
    const cuts = [0];
    // Five stretches at most: the last one takes what is left over.
    while (cuts.length < 5 && cuts[cuts.length - 1] + pitch < width - 1e-6) cuts.push(cuts[cuts.length - 1] + pitch);
    cuts.push(width);
    const stretches = cuts.slice(1).map((x1, i) => ({ x0: cuts[i], x1, recessed: (i + phase) % 2 === 1 }));
    const inOrder = from === 'left'
        ? stretches
        : stretches.map(({ x0, x1, recessed }) => ({ x0: width - x1, x1: width - x0, recessed })).reverse();
    const pts: XY[] = [[0, y]];
    for (const { x0, x1, recessed } of inOrder) {
        if (recessed) pts.push([x0, y + dir * t], [x1, y + dir * t], [x1, y]);
        else pts.push([x1, y]);
    }
    return pts;
}

/**
 * One board tube strip: four panels stacked down the sheet, finger teeth
 * on the end edge (`teeth` side), the other long edge straight, seam
 * teeth on both short ends.
 */
export function boardStrip(kind: Kind, part: DesignPartKey, width: number, panels: number[], t: number, teeth: 'left' | 'right'): Panel[] {
    const ys = [0];
    for (const p of panels) ys.push(ys[ys.length - 1] + p);
    const total = ys[4];
    const label = kind === 'case' ? 'Case' : 'Drawer';
    return panels.map((panel, i) => {
        const y0 = ys[i];
        const y1 = ys[i + 1];
        const a = quarter(panel);
        const left: XY[] = teeth === 'left'
            ? [[0, y1], [0, y1 - a], [t, y1 - a], [t, y0 + a], [0, y0 + a], [0, y0]]
            : [[0, y1], [0, y0]];
        const right: XY[] = teeth === 'right'
            ? [[width, y0], [width, y0 + a], [width - t, y0 + a], [width - t, y1 - a], [width, y1 - a], [width, y1]]
            : [[width, y0], [width, y1]];
        const top: XY[] = i === 0 ? seamTeeth(width, 0, 1, t, 'left', 1) : [[0, y0], [width, y0]];
        // The two short ends carry opposite seam-tooth phases so they interlock. The first is
        // counted from the left on both strips, the last from the closed end.
        const bottom: XY[] = i === 3 ? seamTeeth(width, total, -1, t, teeth).reverse() : [[width, y1], [0, y1]];
        // Trace clockwise from the top-left corner without repeating corners.
        // A recessed seam segment at a corner leaves no spike to the corner:
        // the long edge stops at the recess, as the DXF cuts it.
        const traced: XY[] = [...top, ...right.slice(1), ...bottom.slice(1), ...left.slice(1, -1)];
        const poly = traced.filter(([x, y], index) => {
            const corner = (x === 0 || x === width) && (y === 0 || y === total);
            if (!corner) return true;
            const prev = traced[(index + traced.length - 1) % traced.length];
            const next = traced[(index + 1) % traced.length];
            return !(prev[0] === x && next[0] === x);
        });
        // Only the last edge starts on a full stretch, so only its fourth stretch is a recess.
        const slits = i === 3 ? leftoverCut(width, total, -1, t, teeth) : [];
        const face = mk(
            `${kind}-board-face-${i + 1}`,
            `${label} Board Face ${i + 1}`,
            part,
            poly,
            i === 0 ? undefined : { parent: `${kind}-board-face-${i}`, a: [0, y0], b: [width, y0] },
        );
        return slits.length ? { ...face, slits } : face;
    });
}

/** An end board: protrudes one board in the middle stretch of every edge. */
export function endBoard(id: string, name: string, part: DesignPartKey, w: number, h: number, t: number): Panel {
    const a = quarter(w);
    const b = quarter(h);
    const poly: XY[] = [
        [t, t], [a, t], [a, 0], [w - a, 0], [w - a, t], [w - t, t],
        [w - t, b], [w, b], [w, h - b], [w - t, h - b], [w - t, h - t],
        [w - a, h - t], [w - a, h], [a, h], [a, h - t], [t, h - t],
        [t, h - b], [0, h - b], [0, b], [t, b],
    ];
    return mk(id, name, part, poly);
}

export type WrapOpts = {
    board: number;
    /** Big end-cover flap width as drawn on this piece. */
    endFlap: number;
    sideFlap: number;
    glue: number;
    turnIn: number;
    bleed: number;
};

/**
 * One wrap sheet. The case wrap has its end-cover flap on the left and
 * glue flaps on the right; the drawer wrap is the mirror image, apart from
 * its mitres (see `mitre`) and its end flap, drawn 0.5 mm past the crease.
 */
export function wrapSheet(kind: Kind, part: DesignPartKey, stripWidth: number, panels: number[], opts: WrapOpts): { panels: Panel[]; bleed: XY[] } {
    const isCase = kind === 'case';
    const label = isCase ? 'Case' : 'Drawer';
    const central = stripWidth + PAPER;
    const edge = longTubeEdge(opts.board);
    const glue = Math.min(opts.glue, (Math.min(...panels) + PAPER) / 2);
    const round = Math.min(opts.board, glue);
    const ys = [0, panels[0]];
    for (let i = 1; i < 4; i++) ys.push(ys[i] + panels[i] + PAPER);
    // Central strip creases. Case: end flap | central | edge strip | glue.
    // Drawer: glue | edge strip | central | end flap.
    const cx0 = isCase ? opts.endFlap : glue + edge;
    const cx1 = cx0 + central;
    const glueCrease = isCase ? cx1 + edge : cx0 - edge;
    const glueEdge = isCase ? glueCrease + glue : glueCrease - glue;
    const endCrease = isCase ? cx0 : cx1;
    const endEdge = isCase ? 0 : cx1 + 0.5 + opts.endFlap;
    const sideEdge = isCase ? cx0 - opts.sideFlap : cx1 + opts.sideFlap;
    const s = isCase ? -1 : 1; // direction from the central strip to the end/side flaps
    const g = -s; // direction to the glue flaps
    const out: Panel[] = [];

    for (let i = 0; i < 4; i++) {
        out.push(mk(
            `${kind}-face-${i + 1}`,
            `${label} Face ${i + 1}`,
            part,
            rect(cx0, ys[i], central, ys[i + 1] - ys[i]),
            i === 0 ? undefined : { parent: `${kind}-face-${i}`, a: [cx0, ys[i]], b: [cx1, ys[i]] },
        ));
        // The edge strip the glue flaps fold over the board edge on.
        const stripX = isCase ? cx1 : glueCrease;
        out.push(mk(
            `${kind}-edge-${i + 1}`,
            `${label} Edge Strip ${i + 1}`,
            part,
            rect(stripX, ys[i], edge, ys[i + 1] - ys[i]),
            { parent: `${kind}-face-${i + 1}`, a: [isCase ? cx1 : cx0, ys[i]], b: [isCase ? cx1 : cx0, ys[i + 1]] },
        ));
        // Glue flap with corner arcs as deep as the board at both creases.
        const arcCx = glueCrease + g * round;
        const gluePoly: XY[] = [
            [glueCrease, ys[i]],
            ...arc(arcCx, ys[i], round, isCase ? 180 : 0, isCase ? 90 : 90).slice(1),
            [glueEdge, ys[i] + round],
            [glueEdge, ys[i + 1] - round],
            [arcCx, ys[i + 1] - round],
            ...arc(arcCx, ys[i + 1], round, 270, isCase ? 180 : 360).slice(1),
        ];
        out.push(mk(
            `${kind}-glue-${i + 1}`,
            `${label} Glue Flap ${i + 1}`,
            part,
            gluePoly,
            { parent: `${kind}-edge-${i + 1}`, a: [glueCrease, ys[i]], b: [glueCrease, ys[i + 1]] },
        ));
    }

    // Big end-cover flap on the second row, 0.5 mm clear of both creases.
    const flapRoot = isCase ? cx0 - 0.5 : cx1 + 0.5;
    const endPoly: XY[] = isCase
        ? [
            [0, ys[1] + 0.5],
            [flapRoot, ys[1] + 0.5],
            ...arc(flapRoot, ys[1], 0.5, 90, 0).slice(1),
            [cx0, ys[2]],
            ...arc(flapRoot, ys[2], 0.5, 0, -90).slice(1),
            [0, ys[2] - 0.5],
        ]
        : [
            [endEdge, ys[1] + 0.5],
            [flapRoot, ys[1] + 0.5],
            ...arc(flapRoot, ys[1], 0.5, 90, 180).slice(1),
            [cx1, ys[2]],
            ...arc(flapRoot, ys[2], 0.5, 180, 270).slice(1),
            [endEdge, ys[2] - 0.5],
        ];
    out.push(mk(`${kind}-end-flap`, `${label} End Cover Flap`, part, endPoly, {
        parent: `${kind}-face-2`,
        a: [endCrease, ys[1]],
        b: [endCrease, ys[2]],
    }));

    // Side flaps on the other three rows. The notch where a side flap
    // meets a crease steps 2.5 mm (or one board, when thicker) in, then runs at 45 degrees to a 0.5 mm
    // arc on the crease; the long mitres are 45 degrees on the drawer
    // wrap and shallower on the case wrap's last row.
    const notch = Math.max(2.5, opts.board);
    const arcPt = (y: number, dir: 1 | -1): XY => [endCrease + s * 0.1464, y + dir * 0.3536];
    const notchPt = (y: number, dir: 1 | -1): XY => [endCrease + s * (notch - RELIEF), y + dir * notch];
    /** Height of a long mitre at the flap's edge, from the row's crease. */
    const mitre = (row: number, at: 'top' | 'bottom') => {
        if (row === 0) return opts.sideFlap;
        if (row === 3) return (isCase ? opts.sideFlap / Math.SQRT2 : opts.sideFlap) + (at === 'top' ? RELIEF : 0);
        return opts.sideFlap + (isCase ? -RELIEF : RELIEF);
    };
    for (const i of [0, 2, 3]) {
        const y0 = ys[i];
        const y1 = ys[i + 1];
        const top: XY[] = i === 0
            ? [[endCrease, y0], [sideEdge, y0 + opts.sideFlap]]
            : [
                [endCrease, y0],
                ...arc(endCrease + s * 0.5, y0, 0.5, isCase ? 0 : 180, isCase ? 45 : 135).slice(1),
                notchPt(y0, 1),
                [sideEdge, y0 + notch],
            ];
        const bottom: XY[] = i === 3
            ? [
                [sideEdge, y1 - mitre(3, 'bottom')],
                [endCrease, y1],
            ]
            : [
                [sideEdge, y1 - notch],
                notchPt(y1, -1),
                arcPt(y1, -1),
                ...arc(endCrease + s * 0.5, y1, 0.5, isCase ? -45 : 225, isCase ? 0 : 180).slice(1),
            ];
        // Rows 2 and 3 meet at a crease with a long mitre on both sides
        // instead of the 2.5 mm notch: rebuild those ends.
        if (i === 2) {
            bottom.splice(0, bottom.length,
                [sideEdge, y1 - mitre(2, 'bottom')],
                arcPt(y1, -1),
                ...arc(endCrease + s * 0.5, y1, 0.5, isCase ? -45 : 225, isCase ? 0 : 180).slice(1));
        }
        if (i === 3) {
            top.splice(0, top.length,
                [endCrease, y0],
                ...arc(endCrease + s * 0.5, y0, 0.5, isCase ? 0 : 180, isCase ? 45 : 135).slice(1),
                [sideEdge, y0 + mitre(3, 'top')]);
        }
        out.push(mk(
            `${kind}-side-flap-${i + 1}`,
            `${label} Side Flap ${i + 1}`,
            part,
            [...top, ...bottom],
            { parent: `${kind}-face-${i + 1}`, a: [endCrease, y0], b: [endCrease, y1] },
        ));
    }

    // Seam turn-in trapezoid below the fourth row, tapering at 10 degrees.
    const taper = opts.turnIn * Math.tan((10 * Math.PI) / 180);
    out.push(mk(
        `${kind}-turnin`,
        `${label} Seam Turn-in`,
        part,
        [[cx0, ys[4]], [cx1, ys[4]], [cx1 - taper, ys[4] + opts.turnIn], [cx0 + taper, ys[4] + opts.turnIn]],
        { parent: `${kind}-face-4`, a: [cx0, ys[4]], b: [cx1, ys[4]] },
    ));

    // Bleed outline, vertex by vertex from the DXF: Pacdora offsets the
    // wrap outline with mitred joins, runs the glue side straight past its
    // crease notches, and cuts the glue-flap arc corners with the two
    // short segments below (2.80/2.18 mm from the glue crease at 3 mm
    // bleed, scaled with the bleed). Diagonal vertices are the offset
    // lines of the flap mitres and turn-in slopes, intersected with the
    // bleed edges.
    const b = opts.bleed;
    const k = b / 3;
    const H = ys[4] + opts.turnIn;
    type Line = { a: number; b: number; c: number };
    const offsetLine = (p: XY, q: XY, hint: XY): Line => {
        const dx = q[0] - p[0];
        const dy = q[1] - p[1];
        const length = Math.hypot(dx, dy) || 1;
        let nx = -dy / length;
        let ny = dx / length;
        if (nx * hint[0] + ny * hint[1] < 0) { nx = -nx; ny = -ny; }
        return { a: nx, b: ny, c: nx * p[0] + ny * p[1] + b };
    };
    const meet = (l: Line, m: Line): XY => {
        const det = l.a * m.b - m.a * l.b;
        return [(l.c * m.b - m.c * l.b) / det, (l.a * m.c - m.a * l.c) / det];
    };
    const atX = (l: Line, x: number): XY => [x, (l.c - l.a * x) / l.b];
    const atY = (l: Line, y: number): XY => [(l.c - l.b * y) / l.a, y];
    const diag0 = offsetLine([endCrease, 0], [sideEdge, opts.sideFlap], [s, -1]);
    const diag2 = offsetLine([sideEdge, ys[3] - mitre(2, 'bottom')], arcPt(ys[3], -1), [s, 1]);
    const diag3Top = offsetLine(arcPt(ys[3], 1), [sideEdge, ys[3] + mitre(3, 'top')], [s, -1]);
    const diag3Bottom = offsetLine(
        [sideEdge, ys[4] - mitre(3, 'bottom')],
        [endCrease, ys[4]],
        [s, 1],
    );
    const slopeLeft = offsetLine([cx0, ys[4]], [cx0 + taper, H], [-1, 0]);
    const slopeRight = offsetLine([cx1, ys[4]], [cx1 - taper, H], [1, 0]);
    const sideBleedX = sideEdge + s * b;
    const glueBleedX = glueEdge + g * b;
    const bleed: XY[] = isCase
        ? [
            [glueCrease + 2.8 * k, -1.09 * k],
            [glueCrease + 2.18 * k, -b],
            atY(diag0, -b),
            atX(diag0, sideBleedX),
            [sideBleedX, ys[1] - (b - 0.5)],
            [-b, ys[1] - (b - 0.5)],
            [-b, ys[2] + (b - 0.5)],
            [sideBleedX, ys[2] + (b - 0.38)],
            atX(diag2, sideBleedX),
            [cx0 - 4.51 * k, ys[3] - 0.24 * k],
            atX(diag3Top, sideBleedX),
            atX(diag3Bottom, sideBleedX),
            meet(diag3Bottom, slopeLeft),
            atY(slopeLeft, H + b),
            atY(slopeRight, H + b),
            atY(slopeRight, ys[4] + b),
            [glueCrease + 2.18 * k, ys[4] + b],
            [glueCrease + 2.8 * k, ys[4] + 1.09 * k],
            [glueBleedX, ys[4] + 0.98 * k],
            [glueBleedX, -0.98 * k],
        ]
        : [
            [glueBleedX, -0.98 * k],
            [glueBleedX, ys[4] + 0.98 * k],
            [glueCrease - 2.8 * k, ys[4] + 1.09 * k],
            [glueCrease - 2.18 * k, ys[4] + b],
            atY(slopeLeft, ys[4] + b),
            atY(slopeLeft, H + b),
            atY(slopeRight, H + b),
            meet(slopeRight, diag3Bottom),
            atX(diag3Bottom, sideBleedX),
            atX(diag3Top, sideBleedX),
            [cx1 + 4.12 * k, ys[3] - 0.09 * k],
            atX(diag2, sideBleedX),
            [sideBleedX, ys[2] + (b - 0.5)],
            [endEdge + b, ys[2] + (b - 0.5)],
            [endEdge + b, ys[1] - (b - 0.5)],
            [sideBleedX, ys[1] - (b - 0.38)],
            atX(diag0, sideBleedX),
            atY(diag0, -b),
            [glueCrease - 2.18 * k, -b],
            [glueCrease - 2.8 * k, -1.09 * k],
        ];
    return { panels: out, bleed };
}
