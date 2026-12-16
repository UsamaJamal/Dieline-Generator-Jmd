import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { polygonDetails } from '../constructionFlaps';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { dims, hinge } from './parts';

/**
 * Footprint of an octagon box that fills a length × width rectangle (45° chamfers). `edges` run
 * round the box starting with the back; `outline` is the footprint drawn standing on the back
 * edge (0,0)→(back,0), growing up.
 */
export function polygonFootprint(L: number, W: number) {
    const c = Math.min(L, W) / (2 + Math.SQRT2);
    const a = L - 2 * c;
    const b = W - 2 * c;
    const d = c * Math.SQRT2;
    return {
        edges: [a, d, b, d, a, d, b, d],
        turn: 45,
        back: a,
        outline: [pt(0, 0), pt(a, 0), pt(a + c, -c), pt(a + c, -W + c), pt(a, -W), pt(0, -W), pt(-c, -W + c), pt(-c, -c)],
        slope: 1,
    };
}

/**
 * Pacdora's tuck end polygon boxes (hexagon and regular octagon, 120.6 mm sides, 161.6 mm tall)
 * share these sizes. The back wall stands 0.5 mm above the others at each end (the lids sit on
 * the dust flaps), and the glue flap is 16 mm wide, tapered 15°. A tuck flap's crease is 0.75 mm
 * inside the lid's edge and 8 mm short of each corner, where a 7 mm slit frees its ends, rounded
 * r8. A 0.5 mm nick at each crease end runs on into the lid. The hexagon's dust flaps are
 * trapezoids 60 mm deep.
 */
type Details = ReturnType<typeof polygonDetails>;

/**
 * A lid hinged on the back wall, with tuck flaps on some of its edges. `corners` run clockwise
 * on the sheet from the hinge's start; the hinge is the last corner to the first. `skew` moves
 * the right end of each tuck crease and the nick beside it, as Pacdora draws the octagon's.
 */
function tuckLid(
    panels: Panel[],
    lid: {
        details: Details;
        end: 'top' | 'bottom';
        corners: Pt[];
        tuckSides: number[];
        farSide: number;
        backId: string;
        stage: [number, number];
        tuckStage: [number, number];
        skew?: { crease: number; nick: number; nickOut: number };
        /** Render layer of the far tuck (lib/three/layers.ts): 1 draws it a board thickness further in. */
        tuckLayer?: number;
    },
) {
    const f = lid.details;
    const half = f.lockRadius.value;
    const gap = f.tuckGap.value;
    const tuckIn = f.lockOffset.value;
    const { end, corners } = lid;
    const lidId = `${end}-lid`;
    const outline: Pt[] = [];
    const slits: { a: Pt; b: Pt }[] = [];
    const skew = lid.skew ?? { crease: 0, nick: 0, nickOut: -half };
    corners.forEach((s, i) => {
        outline.push(s);
        if (!lid.tuckSides.includes(i)) return;
        const e = corners[(i + 1) % corners.length];
        const len = Math.hypot(e.x - s.x, e.y - s.y);
        const u = pt((e.x - s.x) / len, (e.y - s.y) / len);
        // Along the edge and out of the lid (clockwise on the sheet, outward is to the left).
        const at = (along: number, outward: number) => pt(s.x + u.x * along + u.y * outward, s.y + u.y * along - u.x * outward);
        const reach = f.tuck.value - tuckIn;
        const r = f.tuckRadius.value;
        const endCut = f.lock.value;
        const slit = endCut - half;
        const [h0, h1] = [at(endCut, -tuckIn), at(len - endCut + skew.crease, -tuckIn)];
        const nick = at(len - endCut + skew.nick, skew.nickOut);
        const bevel = at(endCut, -half);
        outline.push(at(slit, 0), bevel, h0, h1, nick, at(len - slit, 0));
        const notch = f.lockNotch.value;
        if (notch > 0) slits.push({ a: h0, b: at(endCut, -tuckIn - notch) }, { a: h1, b: at(len - endCut, -tuckIn - notch) });
        const round = (cs: number, cn: number, from: number, to: number) => arcPoints(pt(cs, cn), r, from, to, 12).map((q) => at(q.x, q.y));
        const far = i === lid.farSide;
        const which = far ? 'Far' : i < lid.farSide ? 'Left' : 'Right';
        panels.push({
            id: far ? `${end}-tuck` : `${end}-tuck-${which.toLowerCase()}`,
            name: `${end === 'top' ? 'Top' : 'Bottom'} ${which} Tuck`,
            polygon: [
                h0,
                bevel,
                at(slit, 0),
                at(gap, 0),
                ...(r ? round(gap + r, reach - r, Math.PI, Math.PI / 2) : [at(gap, reach)]),
                ...(r ? round(len - gap - r, reach - r, Math.PI / 2, 0) : [at(len - gap, reach)]),
                at(len - gap, 0),
                at(len - slit, 0),
                nick,
                h1,
            ],
            hinge: hinge(h0, h1),
            parentId: lidId,
            foldAngle: 90,
            ...(far ? { foldFollow: 'tuck' as const, ...(lid.tuckLayer ? { stackLayer: lid.tuckLayer } : {}) } : { foldStage: lid.tuckStage }),
            side: 'inside',
        });
    });
    panels.push({
        id: lidId,
        name: end === 'top' ? 'Top Lid' : 'Bottom Lid',
        polygon: outline,
        hinge: hinge(corners[corners.length - 1], corners[0]),
        parentId: lid.backId,
        foldAngle: 90,
        foldStage: lid.stage,
        side: 'outside',
        slits,
    });
}

/** The bottom lid's corners: the top's, mirrored across the walls' middle and still clockwise. */
const mirrorLid = (top: Pt[], D: number) => [...top].reverse().map((q) => pt(q.x, D - q.y));

/** Glue flap on the first wall's free edge, 1 mm short of the walls' ends. */
function glueFlap(f: Details, D: number, turn: number, parentId: string): Panel {
    const width = f.glue.value;
    const taper = width * Math.tan((f.glueAngle.value * Math.PI) / 180);
    const y0 = 1;
    return {
        id: 'glue',
        name: 'Glue Flap',
        polygon: [pt(0, y0), pt(-width, y0 + taper), pt(-width, D - y0 - taper), pt(0, D - y0)],
        hinge: hinge(pt(0, y0), pt(0, D - y0)),
        parentId,
        foldAngle: turn,
        foldStage: [0.1, 0.3],
        foldBiasDeg: 0.4,
        side: 'inside',
    };
}

/**
 * Octagon box laid out like Pacdora's (tuck end box variations, regular octagon). On the sheet,
 * from the glue flap: diagonal, side, diagonal, back, diagonal, side, diagonal, front. Both lids
 * are octagons hinged on the back wall, top and bottom. Each lid has a tuck flap on its two sides
 * and its far edge: the walls there carry no dust flap. The four diagonal walls each carry a
 * right-angled triangle of dust flap at either end. The front is 0.5 mm narrower (it closes the
 * ring over the glue flap).
 */
function octagonPanels(params: BoxParams): Panel[] {
    const { L, D } = dims(params);
    const across = L * (1 + Math.SQRT2);
    const fp = polygonFootprint(across, across);
    const [a, d, b] = fp.edges;
    const c = d / Math.SQRT2;
    const details = polygonDetails(params);
    const half = 0.5;

    // Walls P1..P8 left to right; P4 is the back (footprint edge 0), P8 the front (edge 4).
    const widths = [d, b, d, a, d, b, d, a - half];
    const X = [0];
    widths.forEach((w) => X.push(X[X.length - 1] + w));
    const edge = (k: number) => (k + 4) % 8;
    const id = (k: number) => `wall-${edge(k)}`;
    const names: Record<number, string> = { 4: 'Back', 8: 'Front' };

    const panels: Panel[] = [];
    for (let k = 1; k <= 8; k++) {
        const [x0, x1] = [X[k - 1], X[k]];
        let polygon = rect(x0, half, x1 - x0, D - 2 * half);
        // The diagonals beside the back reach up (or down) to the back's corner, where their dust
        // flaps meet the lid's edge.
        if (k === 3) polygon = [pt(x0, half), pt(x1 - half, half), pt(x1, 0), pt(x1, D - half), pt(x0, D - half)];
        if (k === 5) polygon = [pt(x0, half), pt(x1, half), pt(x1, D - half), pt(x0 + half, D - half), pt(x0, D)];
        if (k === 4) polygon = rect(x0, 0, x1 - x0, D);
        const left = k < 4;
        const hingeX = left ? x1 : x0;
        panels.push({
            id: id(k),
            name: names[k] ?? `Wall ${edge(k)}`,
            polygon,
            foldAngle: k === 4 ? 0 : fp.turn,
            ...(k === 4
                ? {}
                : {
                      hinge: hinge(pt(hingeX, k === 3 ? 0 : half), pt(hingeX, k === 5 ? D : D - half)),
                      parentId: id(left ? k + 1 : k - 1),
                      foldStage: [0, 0.3] as [number, number],
                  }),
            side: 'outside',
        });
    }

    panels.push(glueFlap(details, D, fp.turn, id(1)));

    // Dust flaps: a right-angled triangle on each diagonal wall. Beside the back, the far side of
    // the triangle is the lid's edge, and the corner at the back is cut one way at the top and
    // the other way at the bottom.
    const dust = (k: number, end: 'top' | 'bottom', stage: [number, number]) => {
        const l = X[k - 1] + (k === 1 ? 0 : k === 5 ? half : 0.25);
        const r = X[k] - (k === 3 ? half : 0.25);
        const y = end === 'top' ? half : D - half;
        const out = end === 'top' ? -1 : 1;
        const ratio = details.dust.value / ((L - 0.25) / 2);
        const lean = (from: Pt, t: number, dir: 1 | -1) => pt(from.x + dir * t, from.y + out * t * ratio);
        let polygon: Pt[];
        if (k === 3 || k === 5) {
            const corner = pt(k === 3 ? X[3] : X[4], end === 'top' ? 0 : D);
            const t = (k === 3 ? corner.x - l : r - corner.x) / 2 + half / 2;
            const apex = k === 3 ? lean(pt(l, y), t, 1) : lean(pt(r, y), t, -1);
            // Top left and bottom right: the wall's corner is cut on the slant; else the flap takes it.
            const slant = (k === 3) === (end === 'top');
            polygon =
                k === 3
                    ? slant
                        ? [pt(l, y), apex, corner, pt(r, y)]
                        : [pt(l, y), pt(r, y), pt(corner.x, y), corner, apex]
                    : slant
                      ? [pt(l, y), corner, apex, pt(r, y)]
                      : [pt(l, y), pt(corner.x, y), corner, apex, pt(r, y)];
        } else {
            polygon = [pt(l, y), lean(pt(l, y), (r - l) / 2, 1), pt(r, y)];
        }
        panels.push({
            id: `${end}-dust-${edge(k)}`,
            name: `${end === 'top' ? 'Top' : 'Bottom'} Dust Flap ${edge(k)}`,
            polygon,
            hinge: hinge(pt(l, y), pt(r, y)),
            parentId: id(k),
            foldAngle: 90,
            foldStage: stage,
            side: 'inside',
        });
    };
    for (const k of [1, 3, 5, 7]) {
        dust(k, 'bottom', [0.3, 0.42]);
        dust(k, 'top', [0.58, 0.7]);
    }

    // Lids: the octagon. Its two sides and its far edge (sides 1, 3, 5) carry tuck flaps.
    const top = [
        pt(X[3], 0),
        pt(X[3] - c, -c),
        pt(X[3] - c, -c - b),
        pt(X[3], -across),
        pt(X[4], -across),
        pt(X[4] + c, -c - b),
        pt(X[4] + c, -c),
        pt(X[4], 0),
    ];
    const lid = { details, tuckSides: [1, 3, 5], farSide: 3, backId: id(4), skew: { crease: 0.128, nick: 0.31, nickOut: -0.04 } };
    tuckLid(panels, { ...lid, end: 'top', corners: top, stage: [0.7, 0.9], tuckStage: [0.64, 0.72] });
    tuckLid(panels, { ...lid, end: 'bottom', corners: mirrorLid(top, D), stage: [0.42, 0.58], tuckStage: [0.36, 0.44] });

    return withWindow(panels, id(8), params.options?.window);
}

/**
 * Hexagon box laid out like Pacdora's (tuck end box variations, hexagon). On the sheet, from the
 * glue flap: front, then the walls round to the back (P4), then the last two. The front and the
 * back are the full side; the other four walls are 0.5 mm narrower. Both lids are hexagons hinged
 * on the back wall, top and bottom, each with one tuck flap on its far edge, into the front. The
 * four walls beside them carry trapezoid dust flaps 60 mm deep, their sides at 30° so
 * neighbouring flaps meet along the corner.
 */
function hexagonPanels(params: BoxParams): Panel[] {
    const { L: s, D } = dims(params);
    const details = polygonDetails(params);
    const half = 0.5;
    const turn = 60;
    const rise = (s * Math.sqrt(3)) / 2;

    // Walls P1..P6 left to right; P4 is the back (edge 0), P1 the front (edge 3).
    const widths = [s, s - half, s - half, s, s - half, s - half];
    const X = [0];
    widths.forEach((w) => X.push(X[X.length - 1] + w));
    const edge = (k: number) => (k + 2) % 6;
    const id = (k: number) => `wall-${edge(k)}`;
    const names: Record<number, string> = { 4: 'Back', 1: 'Front' };

    const panels: Panel[] = [];
    for (let k = 1; k <= 6; k++) {
        const [x0, x1] = [X[k - 1], X[k]];
        const left = k < 4;
        const hingeX = left ? x1 : x0;
        let polygon = rect(x0, half, x1 - x0, D - 2 * half);
        // Beside the back, one corner each runs on the slant to the back's corner: P5's top, P3's bottom.
        if (k === 5) polygon = [pt(x0, 0), pt(x0 + half, half), pt(x1, half), pt(x1, D - half), pt(x0, D - half)];
        if (k === 3) polygon = [pt(x0, half), pt(x1, half), pt(x1, D), pt(x1 - half, D - half), pt(x0, D - half)];
        if (k === 4) polygon = rect(x0, 0, x1 - x0, D);
        panels.push({
            id: id(k),
            name: names[k] ?? `Wall ${edge(k)}`,
            polygon,
            foldAngle: k === 4 ? 0 : turn,
            ...(k === 4
                ? {}
                : {
                      hinge: hinge(pt(hingeX, k === 5 ? 0 : half), pt(hingeX, k === 3 ? D : D - half)),
                      parentId: id(left ? k + 1 : k - 1),
                      foldStage: [0, 0.3] as [number, number],
                  }),
            side: 'outside',
        });
    }

    panels.push(glueFlap(details, D, turn, id(1)));

    // Dust flaps on the four walls beside the lid's slanted edges.
    const depth = details.dust.value;
    const lean = depth * Math.tan(Math.PI / 6);
    for (const k of [2, 3, 5, 6]) {
        const l = X[k - 1] + (k === 2 || k === 5 ? half : 0.25);
        const r = X[k] - (k === 3 ? half : k === 6 ? 0 : 0.25);
        for (const end of ['top', 'bottom'] as const) {
            const y = end === 'top' ? half : D - half;
            const tip = end === 'top' ? y - depth : y + depth;
            panels.push({
                id: `${end}-dust-${edge(k)}`,
                name: `${end === 'top' ? 'Top' : 'Bottom'} Dust Flap ${edge(k)}`,
                polygon: [pt(l, y), pt(l + lean, tip), pt(r - lean, tip), pt(r, y)],
                hinge: hinge(pt(l, y), pt(r, y)),
                parentId: id(k),
                foldAngle: 90,
                foldStage: end === 'top' ? [0.58, 0.7] : [0.3, 0.42],
                side: 'inside',
            });
        }
    }

    // Lids: the hexagon on the back wall. Its far edge (side 2) carries the tuck flap.
    const top = [pt(X[3], 0), pt(X[3] - s / 2, -rise), pt(X[3], -2 * rise), pt(X[4], -2 * rise), pt(X[4] + s / 2, -rise), pt(X[4], 0)];
    // The lid is about 0.9 mm wider than the ring across the flats (the four narrower walls), so its
    // tuck lies right against the front wall: draw it a board thickness in, clear of the wall.
    const lid = { details, tuckSides: [2], farSide: 2, backId: id(4), tuckStage: [0, 1] as [number, number], tuckLayer: 1 };
    tuckLid(panels, { ...lid, end: 'top', corners: top, stage: [0.7, 0.9] });
    tuckLid(panels, { ...lid, end: 'bottom', corners: mirrorLid(top, D), stage: [0.42, 0.58] });

    return withWindow(panels, id(1), params.options?.window);
}

/**
 * Hexagon / octagon box with tuck ends, both laid out like Pacdora's. They are regular and sized
 * like Pacdora's: `length` is the side, `depth` the height, and `width` is ignored
 * (lib/dieline/size.ts). Options: `sides` (6 or 8), `window` in the front wall.
 */
export function polygonPanels(params: BoxParams): Panel[] {
    return params.options?.sides === 8 ? octagonPanels(params) : hexagonPanels(params);
}

export function generatePolygon(params: BoxParams): DielineResult {
    return buildDielineResult(polygonPanels(params), { bleed: params.flapSizes?.bleed === undefined ? undefined : polygonDetails(params).bleed.value });
}
