import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { polygonCorrugatedBoard, polygonDetails, polygonPaperBoard } from '../constructionFlaps';
import { arcPoints, bounds, measuredDimensionValue, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { hexagon112700EffectiveParams, measuredPolygon, measuredPolygonParams, polygonProfile } from './polygonEditor';
import { hex112730Editor } from './hex112730Editor';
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
        roundShoulders?: boolean;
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
        const shoulder = (x: number, start: number, end: number) =>
            arcPoints(pt(x, -half), half, start, end, 6).map(q => at(q.x, q.y));
        const left = lid.roundShoulders ? shoulder(slit, Math.PI / 2, 0) : [at(slit, 0), bevel];
        const right = lid.roundShoulders ? shoulder(len - slit, Math.PI, Math.PI / 2) : [nick, at(len - slit, 0)];
        outline.push(...left, h0, h1, ...right);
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
                ...left.slice().reverse(),
                at(gap, 0),
                ...(r ? round(gap + r, reach - r, Math.PI, Math.PI / 2) : [at(gap, reach)]),
                ...(r ? round(len - gap - r, reach - r, Math.PI / 2, 0) : [at(len - gap, reach)]),
                at(len - gap, 0),
                ...right.slice().reverse(),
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

/** Leave the wall joined across the short unscored returns at the dust-flap corners. */
function wallGaps(x: number, D: number, step: number, top: boolean, bottom: boolean) {
    const gaps = [];
    if (top) gaps.push(hinge(pt(x, 0), pt(x, step * 1.5)));
    if (bottom) gaps.push(hinge(pt(x, D), pt(x, D - step * 1.5)));
    return gaps;
}

/** Glue flap on the first wall's free edge. */
function glueFlap(f: Details, D: number, turn: number, parentId: string, y0: number): Panel {
    const width = f.glue.value;
    const taper = width * Math.tan((f.glueAngle.value * Math.PI) / 180);
    return {
        id: 'glue',
        name: 'Glue Flap',
        polygon: [pt(0, y0), pt(-width, y0 + taper), pt(-width, D - y0 - taper), pt(0, D - y0)],
        hinge: hinge(pt(0, y0), pt(0, D - y0)),
        parentId,
        foldAngle: turn,
        foldStage: [0.1, 0.3],
        foldBiasDeg: 0.4,
        // Behind the wall it is glued to; its bias keeps it just out of that wall's plane.
        stackLayer: 1,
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
    const board = polygonCorrugatedBoard(params);
    const paper = polygonPaperBoard(params);
    const step = board ?? (paper?.t === .20 ? .20 : .5);
    const trim = board ? 1 : 0.5;

    // Walls P1..P8 left to right; P4 is the back (footprint edge 0), P8 the front (edge 4).
    const widths = [d, b, d, a, d, b, d, a - trim];
    const X = [0];
    widths.forEach((w) => X.push(X[X.length - 1] + w));
    const edge = (k: number) => (k + 4) % 8;
    const id = (k: number) => `wall-${edge(k)}`;
    const names: Record<number, string> = { 4: 'Back', 8: 'Front' };

    const panels: Panel[] = [];
    for (let k = 1; k <= 8; k++) {
        const [x0, x1] = [X[k - 1], X[k]];
        let polygon = rect(x0, step, x1 - x0, D - 2 * step);
        if (k === 1 && paper?.t === .20) {
            // 113010 Art 200: the two small concave corners on panel H.
            polygon = [
                pt(x0, step), ...arcPoints(pt(x1, step), .1, Math.PI, Math.PI / 2, 6),
                ...arcPoints(pt(x1, D - step), .1, -Math.PI / 2, -Math.PI, 6), pt(x0, D - step),
            ];
        }
        // The diagonals beside the back reach up (or down) to the back's corner, where their dust
        // flaps meet the lid's edge.
        if (k === 3) polygon = [pt(x0, step), pt(x1 - step, step), pt(x1, 0), pt(x1, D - step), pt(x0, D - step)];
        if (k === 5) polygon = [pt(x0, step), pt(x1, step), pt(x1, D - step), pt(x0 + step, D - step), pt(x0, D)];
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
                      hinge: hinge(pt(hingeX, k === 3 && !board ? 0 : step), pt(hingeX, k === 5 && !board ? D : D - step)),
                      ...(board || (k === 1 && paper?.t === .20) ? { hingeGaps: wallGaps(hingeX, D, step, k !== 3, k !== 3 && k !== 5) } : {}),
                      parentId: id(left ? k + 1 : k - 1),
                      foldStage: [0, 0.3] as [number, number],
                  }),
            side: 'outside',
        });
    }

    panels.push(glueFlap(details, D, fp.turn, id(1), 2 * step));

    // Dust flaps: a right-angled triangle on each diagonal wall. Beside the back, the far side of
    // the triangle is the lid's edge, and the corner at the back is cut one way at the top and
    // the other way at the bottom.
    const dust = (k: number, end: 'top' | 'bottom', stage: [number, number]) => {
        const l = X[k - 1] + (k === 1 ? 0 : k === 5 ? step : step / 2);
        const r = X[k] - (k === 3 ? step : step / 2);
        const y = end === 'top' ? step : D - step;
        const out = end === 'top' ? -1 : 1;
        const ratio = details.dust.value / ((L - 0.25) / 2);
        const lean = (from: Pt, t: number, dir: 1 | -1) => pt(from.x + dir * t, from.y + out * t * ratio);
        let polygon: Pt[];
        if (k === 3 || k === 5) {
            const corner = pt(k === 3 ? X[3] : X[4], end === 'top' ? 0 : D);
            const t = (k === 3 ? corner.x - l : r - corner.x) / 2 + step / 2;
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
    const lid = { details, tuckSides: [1, 3, 5], farSide: 3, backId: id(4), roundShoulders: !!paper,
        skew: board || paper ? undefined : { crease: 0.128, nick: 0.31, nickOut: -0.04 } };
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
    const { L: s, D, t } = dims(params);
    const details = polygonDetails(params);
    const board = polygonCorrugatedBoard(params);
    const paper = polygonPaperBoard(params);
    const step = board ?? (paper?.t === .20 ? 0 : .5);
    // The four trimmed walls lose 1 mm each from t = 0.6 (custom kraft
    // 0.6-0.8 included), 0.5 mm below it: sheet width drops 2 mm at 0.6
    // whatever the family, while board step geometry starts at 0.8.
    const trim = t >= 0.6 - 1e-7 ? 1 : 0.5;
    const turn = 60;
    const rise = (s * Math.sqrt(3)) / 2;

    // Walls P1..P6 left to right; P4 is the back (edge 0), P1 the front (edge 3).
    const widths = [s, s - trim, s - trim, s, s - trim, s - trim];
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
        let polygon = rect(x0, step, x1 - x0, D - 2 * step);
        // Beside the back, one corner each runs on the slant to the back's corner: P5's top, P3's bottom.
        if (step && k === 5) polygon = [pt(x0, 0), pt(x0 + step, step), pt(x1, step), pt(x1, D - step), pt(x0, D - step)];
        if (step && k === 3) polygon = [pt(x0, step), pt(x1, step), pt(x1, D), pt(x1 - step, D - step), pt(x0, D - step)];
        if (k === 4) polygon = rect(x0, 0, x1 - x0, D);
        panels.push({
            id: id(k),
            name: names[k] ?? `Wall ${edge(k)}`,
            polygon,
            foldAngle: k === 4 ? 0 : turn,
            ...(k === 4
                ? {}
                : {
                      hinge: hinge(pt(hingeX, k === 5 && !board ? 0 : step), pt(hingeX, k === 3 && !board ? D : D - step)),
                      ...(board && (k === 2 || k === 6) ? { hingeGaps: wallGaps(hingeX, D, step, true, true) } : {}),
                      parentId: id(left ? k + 1 : k - 1),
                      foldStage: [0, 0.3] as [number, number],
                  }),
            side: 'outside',
        });
    }

    const seam = glueFlap(details, D, turn, id(1), 2 * step);
    // 112700 White 350. The demo's HL normal is 117.584231° in
    // the front wall frame. Its parent faces exactly away from the front.
    if (measuredHexagonPose(params, 120.6)) seam.foldBiasDeg = 2.415769;
    panels.push(seam);

    // Dust flaps on the four walls beside the lid's slanted edges.
    const depth = details.dust.value;
    const lean = depth * Math.tan(Math.PI / 6);
    for (const k of [2, 3, 5, 6]) {
        const l = X[k - 1] + (k === 2 || k === 5 ? step : step / 2);
        const r = X[k] - (k === 3 ? step : k === 6 ? 0 : step / 2);
        for (const end of ['top', 'bottom'] as const) {
            const y = end === 'top' ? step : D - step;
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
    const lid = { details, tuckSides: [2], farSide: 2, backId: id(4), tuckStage: [0, 1] as [number, number], tuckLayer: 1, roundShoulders: !!paper };
    tuckLid(panels, { ...lid, end: 'top', corners: top, stage: [0.7, 0.9] });
    tuckLid(panels, { ...lid, end: 'bottom', corners: mirrorLid(top, D), stage: [0.42, 0.58] });

    return withWindow(panels, id(1), params.options?.window);
}

// The editor maps the variation's visible height to depth before generation.
// Never reuse the demo pose on another stock of the same thickness.
function measuredHexagonPose(p: BoxParams, side: number) {
    return p.white350Pose && p.unit === 'mm' && p.construction === 'folding'
        && p.length === side && p.depth === 161.6 && p.thickness === 0.5
        && !Object.entries(p.options ?? {}).some(([key, value]) => key === 'sides' ? value !== 6 : !!value)
        && !Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'standard' && value !== undefined);
}

/**
 * Pacdora's custom-dimension hexagonal tuck variation (template 112730). This is intentionally a
 * separate construction from the regular hexagon carton above: its DXF has six 60.6 mm body bays,
 * 20 mm shoulder flaps, long rounded end panels on the first bay, and one perforated hexagonal
 * closure. `length` is the hexagon side; the editor maps `width` to `depth` for the 161.6 mm body.
 */
function hexagonTuckVariationPanels(params: BoxParams): Panel[] {
    const { L: side, D: height } = dims(params);
    const scale = side / 60.6;
    const cornerClearance = 0.5 * scale;
    const glueWidth = 13 * scale;
    const glueTaper = glueWidth * Math.tan(Math.PI / 12);
    const endPanelDepth = 100.5 * scale;
    const dustDepth = 20 * scale;
    const dustShoulder = 11.41 * scale;
    const shoulderX = 10.97 * scale;
    const dustRadius = 0.5 * scale;
    const hexRise = (side * Math.sqrt(3)) / 2;

    // Pacdora's sheet runs from a 13 mm glue seam into six panels. The last bay is cut 0.5 mm
    // short so the folded ring closes without forcing the seam outward.
    const widths = [side, side, side, side, side, side - cornerClearance];
    const X = [0];
    widths.forEach((width) => X.push(X[X.length - 1] + width));
    const panelId = (k: number) => `wall-${(k + 2) % 6}`;
    const panels: Panel[] = [];

    // The four shallow shoulder flaps have the 0.5 mm corner reliefs in the DXF.
    const dustFlap = (k: number, x0: number, x1: number, y: number, end: 'top' | 'bottom') => {
        const top = end === 'top';
        const dir = top ? -1 : 1;
        const leftRelief = k !== 5;
        const rightRelief = k !== 3 && k !== 6;
        const reliefCenterY = y + dir * dustRadius;
        const relief = (x: number, left: boolean): Pt[] => {
            const start = left ? Math.PI / 2 : 5 * Math.PI / 6;
            const finish = left ? Math.PI / 6 : Math.PI / 2;
            return arcPoints(pt(x, reliefCenterY), dustRadius, top ? start : -start, top ? finish : -finish, 4);
        };
        // DXF reliefs are arcs centred just outside the crease, with endpoints on it.
        // At the lid the two panels share the same sloping cut, without a relief arc.
        const leftEdge = leftRelief ? relief(x0, true) : [pt(x0, y), pt(x0, y + dir * 2 * cornerClearance)];
        const rightEdge = rightRelief ? relief(x1, false) : k === 3 ? [pt(x1, y + dir * 2 * cornerClearance), pt(x1, y)] : [pt(x1, y)];
        const leftTip = pt(x0 + (k === 5 ? shoulderX : dustShoulder + Math.sqrt(3) * dustRadius / 2), y + dir * dustDepth);
        const rightTip = pt(x1 - (k === 3 ? shoulderX : k === 6 ? dustShoulder + 0.14 * scale : dustShoulder + Math.sqrt(3) * dustRadius / 2), y + dir * dustDepth);
        const polygon = [...leftEdge, leftTip, rightTip, ...rightEdge];
        panels.push({
            id: `${end}-dust-${(k + 2) % 6}`,
            name: `${end === 'top' ? 'Top' : 'Bottom'} Shoulder Flap`,
            polygon,
            // The DXF's crease runs the complete wall width; only the flap cut edge is
            // relieved at its corners. Keep the crease independent of the inset cut polygon.
            hinge: hinge(pt(X[k - 1], y), pt(X[k], y)),
            parentId: panelId(k),
            foldAngle: 90,
            foldStage: top ? [0.58, 0.7] : [0.3, 0.42],
            side: 'inside',
        });
    };

    // Walls 1–6, with wall 4 as the fixed back. Short scoring lines stop 1 mm before the long
    // end-cap hinges, as they do in the reference DXF.
    for (let k = 1; k <= 6; k++) {
        const x0 = X[k - 1];
        const x1 = X[k];
        const root = k === 4;
        const y0 = root ? 0 : k === 1 ? cornerClearance : 2 * cornerClearance;
        const y1 = root ? height : height - y0;
        const left = k < 4;
        const hingeX = left ? x1 : x0;
        const name = k === 1 ? 'Front' : k === 4 ? 'Back' : `Wall ${(k + 2) % 6}`;
        // The DXF joins the long end flap to its adjacent shoulder with quarter-circle
        // reliefs, rather than square steps in the wall outline.
        const wallOutline = k === 1
            ? [
                  ...arcPoints(pt(x0, cornerClearance), cornerClearance, Math.PI / 2, 0, 4),
                  ...arcPoints(pt(x1, cornerClearance), cornerClearance, Math.PI, Math.PI / 2, 4),
                  ...arcPoints(pt(x1, height - cornerClearance), cornerClearance, -Math.PI / 2, -Math.PI, 4),
                  ...arcPoints(pt(x0, height - cornerClearance), cornerClearance, 0, -Math.PI / 2, 4),
              ]
            : rect(x0, y0, x1 - x0, y1 - y0);
        panels.push({
            id: panelId(k),
            name,
            polygon: wallOutline,
            ...(root
                ? {
                      foldAngle: 0,
                      creases: [
                          { a: pt(x0, 0), b: pt(x0, 2 * cornerClearance) },
                          { a: pt(x1, 0), b: pt(x1, 2 * cornerClearance) },
                          { a: pt(x0, height - 2 * cornerClearance), b: pt(x0, height) },
                          { a: pt(x1, height - 2 * cornerClearance), b: pt(x1, height) },
                      ],
                  }
                : {
                      hinge: hinge(pt(hingeX, 2 * cornerClearance), pt(hingeX, height - 2 * cornerClearance)),
                      parentId: panelId(left ? k + 1 : k - 1),
                      foldAngle: 60,
                      foldStage: [0, 0.3] as [number, number],
                  }),
            side: 'outside',
        });

        if (k === 1) {
            const tabStart = x0 + cornerClearance;
            const tabEnd = x1 - cornerClearance;
            const radius = 3 * scale;
            const roundedLongFlap = (end: 'top' | 'bottom'): Pt[] => {
                const topTip = cornerClearance - endPanelDepth;
                const bottomTip = height - cornerClearance + endPanelDepth;
                const points = end === 'top' ? [pt(tabStart, cornerClearance), pt(tabStart, topTip + radius)] : [pt(tabStart, height - cornerClearance), pt(tabStart, bottomTip - radius)];
                if (end === 'top') {
                    const leftCenter = pt(tabStart + radius, topTip + radius);
                    points.push(...arcPoints(leftCenter, radius, Math.PI, Math.PI * 1.5, 5).slice(1));
                    points.push(pt(tabEnd - radius, topTip));
                    points.push(...arcPoints(pt(tabEnd - radius, topTip + radius), radius, -Math.PI / 2, 0, 5).slice(1));
                    points.push(pt(tabEnd, cornerClearance));
                } else {
                    const leftCenter = pt(tabStart + radius, bottomTip - radius);
                    points.push(...arcPoints(leftCenter, radius, Math.PI, Math.PI / 2, 5).slice(1));
                    points.push(pt(tabEnd - radius, bottomTip));
                    points.push(...arcPoints(pt(tabEnd - radius, bottomTip - radius), radius, Math.PI / 2, 0, 5).slice(1));
                    points.push(pt(tabEnd, height - cornerClearance));
                }
                return points;
            };
            for (const end of ['top', 'bottom'] as const) {
                const y = end === 'top' ? cornerClearance : height - cornerClearance;
                panels.push({
                    id: `${end}-end-panel`,
                    name: `${end === 'top' ? 'Top' : 'Bottom'} End Panel`,
                    polygon: roundedLongFlap(end),
                    hinge: hinge(pt(tabStart, y), pt(tabEnd, y)),
                    parentId: panelId(k),
                    foldAngle: 90,
                    foldStage: end === 'top' ? [0.58, 0.7] : [0.3, 0.42],
                    side: 'inside',
                });
            }
        }

        if ([2, 3, 5, 6].includes(k)) {
            const flapY = 2 * cornerClearance;
            dustFlap(k, x0, x1, flapY, 'top');
            dustFlap(k, x0, x1, height - flapY, 'bottom');
        }
    }

    // The seam is 13 mm wide and tapers 15° at each end (matching the DXF's 3.49 mm relief).
    panels.push({
        id: 'glue',
        name: 'Glue Flap',
        polygon: [pt(0, 2 * cornerClearance), pt(-glueWidth, 2 * cornerClearance + glueTaper), pt(-glueWidth, height - 2 * cornerClearance - glueTaper), pt(0, height - 2 * cornerClearance)],
        hinge: hinge(pt(0, 2 * cornerClearance), pt(0, height - 2 * cornerClearance)),
        parentId: panelId(1),
        foldAngle: 60,
        // 112730 has a narrower tab and a separate HL orientation.
        ...(measuredHexagonPose(params, 60.6) && { foldBiasDeg: 2.836216 }),
        foldStage: [0.1, 0.3],
        side: 'inside',
    });

    // Six-sided top/bottom end caps with the DXF's 20 mm shoulder returns at the hinge edge.
    const backLeft = X[3];
    const backRight = X[4];
    const hex = [
        pt(backLeft, 0),
        pt(backLeft - shoulderX, 2 * cornerClearance - dustDepth),
        pt(backLeft - side / 2, -hexRise),
        pt(backLeft, -2 * hexRise),
        pt(backRight, -2 * hexRise),
        pt(backRight + side / 2, -hexRise),
        pt(backRight + shoulderX, 2 * cornerClearance - dustDepth),
        pt(backRight, 0),
    ];
    const topSlits: { a: Pt; b: Pt }[] = [];
    const capCenterX = (backLeft + backRight) / 2;
    // Keep the perforated locking strip proportional to the actual hexagon lid width. The
    // 115.42 / 121.2 ratio matches the reference dieline at its 60.6 mm side, while deriving
    // the strip span from the current lid geometry makes it follow length edits automatically.
    const lidWidth = backRight - backLeft + side;
    const slotSpan = lidWidth * (115.42 / 121.2);
    const firstSlotX = capCenterX - slotSpan / 2;
    // Keep the perforation itself at its manufacturing size (3 mm cuts on a 6 mm pitch).
    // The number of repeats changes with the available span, rather than stretching each dash.
    const slotYNear = -hexRise + 5;
    const slotYFar = -hexRise - 5;
    const slotPitch = 6;
    const slotCount = Math.max(1, Math.floor((slotSpan + 3) / slotPitch));
    const addSlotPair = (x: number, width: number) => {
        topSlits.push({ a: pt(x, slotYNear), b: pt(x + width, slotYNear) });
        topSlits.push({ a: pt(x, slotYFar), b: pt(x + width, slotYFar) });
    };
    for (let i = 0; i < slotCount; i++) {
        const x = firstSlotX + slotPitch * i;
        // Preserve the wider terminal perforation shown in the reference, while letting the
        // number of repeated marks adapt if the available lid width changes substantially.
        const width = i === slotCount - 1 ? slotSpan - slotPitch * i : 3;
        addSlotPair(x, width);
        if (i > 0) {
            topSlits.push({ a: pt(x, slotYFar), b: pt(x - 2, slotYFar + 2) });
            topSlits.push({ a: pt(x, slotYNear), b: pt(x - 2, slotYNear - 2) });
        }
    }

    panels.push({
        id: 'top-lid',
        name: 'Top Hexagon Closure',
        polygon: hex,
        hinge: hinge(pt(backRight, 0), pt(backLeft, 0)),
        parentId: panelId(4),
        foldAngle: 90,
        foldStage: [0.7, 0.9],
        side: 'outside',
        slits: topSlits,
    });
    panels.push({
        id: 'bottom-lid',
        name: 'Bottom Hexagon Closure',
        polygon: [...hex].reverse().map((p) => pt(p.x, height - p.y)),
        hinge: hinge(pt(backLeft, height), pt(backRight, height)),
        parentId: panelId(4),
        foldAngle: 90,
        foldStage: [0.42, 0.58],
        side: 'outside',
    });

    return panels;
}

/** Generate Pacdora's standalone hexagonal tuck variation from its dimensional construction. */
export function generateHexagonTuckVariation(params: BoxParams): DielineResult {
    const panels = hexagonTuckVariationPanels(params);
    const measured = hex112730Editor(params, panels);
    if (measured) return measured;

    // Round the full cap span once for the editor. The export rounds to
    // microns, which can otherwise turn 371.524558 into 371.525 then 371.53.
    const sheet = buildDielineResult(panels, { bleed: 3 });
    const labelMm = measuredDimensionValue(bounds(panels.map(p => p.polygon)).height);
    if (labelMm !== measuredDimensionValue(sheet.overallSize.height)) {
        sheet.editorHeight = { mm: sheet.overallSize.height, labelMm };
    }
    return sheet;
}

/**
 * Hexagon / octagon box with tuck ends, both laid out like Pacdora's. They are regular and sized
 * like Pacdora's: `length` is the side, `depth` the height, and `width` is ignored
 * (lib/dieline/size.ts). Options: `sides` (6 or 8), `window` in the front wall.
 */
export function polygonPanels(params: BoxParams): Panel[] {
    return params.options?.sides === 8 ? octagonPanels(params) : hexagonPanels(hexagon112700EffectiveParams(params));
}

export function generatePolygon(params: BoxParams): DielineResult {
    const profile = polygonProfile(params);
    if (profile) {
        const panels = polygonPanels({ ...measuredPolygonParams(params, profile), flapSizes: undefined });
        return measuredPolygon(profile, panels, polygonDetails(params).bleed.value);
    }
    // 112700 parametric: paper bleed 3 mm, corrugated 5 mm (read at C-flute
    // 250 x 161.6); the octagon keeps the builder default unless set.
    const bleed = params.options?.sides === 6 || params.flapSizes?.bleed !== undefined
        ? polygonDetails(params).bleed.value : undefined;
    return buildDielineResult(polygonPanels(params), { bleed, keepCreasesSeparate: params.options?.sides === 6 });
}
