import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { chamferFlap, clamp, dims, DOWN, fillet, flap, hinge, LEFT, UP } from './parts';

/**
 * Extra folding-carton styles, all built from public/standard carton geometry
 * (not copied from any catalog). Inside size is length L (front width), width W
 * (side width) and depth D (height).
 *
 * Shared body: a four-wall tube back|side1|front|side2 with a glue joint on the
 * back panel's left edge, matching the tuck-end layout used elsewhere in this lib.
 */
function wallTube(L: number, W: number, D: number, glue: number): { panels: Panel[]; x: Record<string, number> } {
    const glueTaper = Math.min(glue * 0.6, D / 4);
    const x = { back: 0, side1: L, front: L + W, side2: 2 * L + W };
    const walls: [string, string, number, number][] = [
        ['back', 'Back', x.back, L],
        ['side-1', 'Side 1', x.side1, W],
        ['front', 'Front', x.front, L],
        ['side-2', 'Side 2', x.side2, W],
    ];
    const panels: Panel[] = [];
    let parent = '';
    for (const [id, name, px, w] of walls) {
        panels.push({
            id,
            name,
            polygon: rect(px, 0, w, D),
            ...(parent ? { hinge: hinge(pt(px, 0), pt(px, D)), parentId: parent } : {}),
            foldAngle: parent ? 90 : 0,
            side: 'outside',
        });
        parent = id;
    }
    panels.push({
        id: 'glue',
        name: 'Glue Joint',
        polygon: flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
        hinge: hinge(pt(0, 0), pt(0, D)),
        parentId: 'back',
        foldAngle: 90,
        side: 'inside',
    });
    return { panels, x };
}

/** The tube (glued at the factory) is squared up first, before any end flap moves. */
const TUBE_STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.36],
    front: [0, 0.36],
    'side-2': [0, 0.36],
    glue: [0, 0.36],
};

/** Gives each listed panel its fold window; the rest keep theirs. */
function withStages(panels: Panel[], stages: Record<string, [number, number]>): Panel[] {
    return panels.map((p) => (stages[p.id] ? { ...p, foldStage: stages[p.id] } : p));
}

const smoothStep = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
};

/** Samples along a panel's motion: close enough that panels moving as one mechanism keep in step. */
const CURVE_STEPS = 40;

type CurvedFold = Pick<Panel, 'foldStage' | 'foldCurve' | 'foldCurveEase' | 'foldAngle'>;

function sampleSimpleCurve(start: number, end: number, fn: (t: number) => number): CurvedFold {
    const foldCurve: { at: number; angle: number }[] = [];
    for (let i = 1; i < CURVE_STEPS; i++) {
        const u = i / CURVE_STEPS;
        foldCurve.push({ at: smoothStep(u), angle: fn(smoothStep(u)) });
    }
    return { foldStage: [start, end], foldCurve, foldCurveEase: 'linear', foldAngle: fn(1) };
}

/** Bends a top gusset/glue panel to 90° during tube formation, then tracks the gable origami angle `fn(t)` to `finalAngle`. */
function twoStageTopCurve(
    tubeStart: number,
    tubeEnd: number,
    topStart: number,
    topEnd: number,
    fn: (t: number) => number,
): CurvedFold {
    const span = topEnd - tubeStart;
    const foldCurve: { at: number; angle: number }[] = [];
    for (let i = 1; i <= CURVE_STEPS; i++) {
        const u = i / CURVE_STEPS;
        foldCurve.push({ at: smoothStep(((tubeEnd - tubeStart) * u) / span), angle: 90 * smoothStep(u) });
    }
    foldCurve.push({ at: smoothStep((topStart - tubeStart) / span), angle: 90 });
    for (let i = 1; i < CURVE_STEPS; i++) {
        const u = i / CURVE_STEPS;
        const p = topStart + (topEnd - topStart) * u;
        foldCurve.push({ at: smoothStep((p - tubeStart) / span), angle: fn(smoothStep(u)) });
    }
    return { foldStage: [tubeStart, topEnd], foldCurve, foldCurveEase: 'linear', foldAngle: fn(1) };
}

/**
 * Measures read off Pacdora's seal end carton at 120.6 × 60.6 × 160.6 mm, 0.5 mm board (14.878 ×
 * 12.0551 in overall). One size only: `band` and `dust` as shares are our reading of it.
 */
const SEAL_END = {
    /** Glue flap width, also of its piece along the top; its end edges lean by `glueLean` deg. */
    glue: 16,
    glueLean: 15,
    /** The top glue piece's lower edge leans this far off the wall crease, clear of the gusset (deg). */
    topGlueLean: 35,
    /** Height of the slanted top band (share of W, whole mm). */
    band: 0.7,
    /** Height of the ridge above the band. */
    ridge: 20,
    /** The front's seal tab turns over the ridge on a strip this wide, then runs down behind it. */
    fold: 3,
    tab: 20,
    /** Bottom dust flaps: height as a share of the front seal flap, lean, and step in from the creases. */
    dust: 2 / 3,
    dustLean: 8,
    dustInset: 1,
    /** Lean of the back seal flap's sides (deg); the front one is straight. */
    backLean: 3,
    corner: 6,
};

/** A bottom flap between the crease points a and b, its sides leaning in by `lean` deg, corners rounded. */
function sealFlap(a: Pt, b: Pt, height: number, lean: number): Pt[] {
    const radius = Math.min(SEAL_END.corner, height * 0.4, (b.x - a.x) * 0.2);
    const square = flap(a, b, DOWN, height, height * Math.tan((lean * Math.PI) / 180));
    return fillet(fillet(square, 2, radius, 10), 1, radius, 10);
}

/**
 * Seal-end box (Pacdora style):
 * - Top: continuous fold/gusset band across all 4 walls with inverted-V gusset creases on
 *   the side panels, an angled top-left glue extension, and a front top seal tab.
 * - Bottom: rounded full seal flaps on back & front, and shorter tapered rounded dust flaps
 *   on the two sides.
 */
export function generateSealEnd(params: BoxParams): DielineResult {
    // Sizes typed in inches are rounded to four places: back to the hundredth of a mm they stand for.
    const size = dims(params);
    const [L, W, D, t] = [size.L, size.W, size.D, size.t].map((v) => Math.round(v * 100) / 100);
    const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);
    const glue = Math.min(SEAL_END.glue, W * 0.4);
    const glueTaper = Math.min(glue * tan(SEAL_END.glueLean), D / 4);
    const x = { back: 0, side1: L, front: L + W, side2: 2 * L + W };

    const topBandH = Math.max(Math.round(W * SEAL_END.band), W * 0.65);
    const topLipH = SEAL_END.ridge;
    const topTotalH = topBandH + topLipH;
    // The front's ridge is a board higher, for its tab to turn over the other layers.
    const tabCrease = topTotalH + t;
    const tabEdge = tabCrease + SEAL_END.fold + SEAL_END.tab;
    const topGlueBevel = glue / tan(SEAL_END.topGlueLean);
    const sinG = Math.min(0.95, W / (2 * topBandH));
    const gableRad = Math.asin(sinG);
    const gableAngle = (gableRad * 180) / Math.PI;

    // Exact rigid-origami gable linkage so side triangles and V-gussets meet edge-to-edge at every frame.
    const phiRadAt = (t: number) => {
        const theta = gableRad * t;
        const cosPhi = Math.min(1, Math.max(-1, (1 - sinG * Math.sin(theta)) / Math.cos(theta)));
        return Math.acos(cosPhi);
    };
    const phiDegAt = (t: number) => (phiRadAt(t) * 180) / Math.PI;
    const alphaDegAt = (t: number) => {
        const theta = gableRad * t;
        const phi = phiRadAt(t);
        const dx = -topBandH * Math.sin(phi);
        const dy = topBandH * (Math.cos(phi) - Math.cos(theta));
        const dz = W / 2 - topBandH * Math.sin(theta);
        const len = Math.hypot(dx, dy, dz) || 1;
        return (Math.acos(Math.max(-1, Math.min(1, dx / len))) * 180) / Math.PI;
    };
    // The upright ridge pieces over the gussets: each ends at the middle of the side, where it meets
    // its other half, and not past it.
    const lipDegAt = (t: number) => {
        const half = W / 2;
        const left = half - topBandH * Math.sin(gableRad * t);
        return 180 - (Math.asin(Math.max(0, Math.min(1, left / half))) * 180) / Math.PI;
    };
    const psiFoldAt = (t: number) => {
        const theta = gableRad * t;
        const phi = phiRadAt(t);
        const cx = 0;
        const cy = topBandH * Math.cos(theta);
        const cz = topBandH * Math.sin(theta);
        const bx = -topBandH * Math.sin(phi);
        const by = topBandH * Math.cos(phi);
        const bz = W / 2;
        const gx = by * cz - bz * cy;
        const gy = bz * cx - bx * cz;
        const gz = bx * cy - by * cx;
        const glen = Math.hypot(gx, gy, gz) || 1;
        const dot = (-Math.cos(phi) * gx - Math.sin(phi) * gy) / glen;
        return -(Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
    };

    // The ridge piece on the free gusset stays upright over the gusset's top edge as that swings in.
    const ridgeFoldAt = (u: number) => {
        const theta = gableRad * u;
        const phi = phiRadAt(u);
        const rise = [0, Math.cos(theta), Math.sin(theta)];
        const edge = [-Math.sin(phi), Math.cos(phi) - rise[1], W / (2 * topBandH) - rise[2]];
        const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);
        const across = (v: number[]) => v.map((c, i) => c - (dot(v, edge) / dot(edge, edge)) * edge[i]);
        const [up, on] = [across([0, 1, 0]), across(rise)];
        return (Math.acos(Math.max(-1, Math.min(1, dot(up, on) / (Math.hypot(...up) * Math.hypot(...on))))) * 180) / Math.PI;
    };

    // The flaps shut one on the other: the sides first, then the back, the front last. Each closes
    // a board below the one before.
    const bottom = { front: D, back: D - t, side: D - 2 * t };
    const frontSealH = W - t;
    const backSealH = W - 2 * t;
    const bottomDustH = Math.min(frontSealH * SEAL_END.dust, L * 0.495);
    // The last wall is a board narrower, to glue inside the first.
    const lastW = W - t;

    const topStart = 0.63;
    const topEnd = 0.9;

    const panels: Panel[] = [
        {
            id: 'back',
            name: 'Back',
            polygon: rect(x.back, 0, L, bottom.back),
            hinge: hinge(pt(x.side1, 0), pt(x.side1, bottom.side)),
            parentId: 'side-1',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'side-1',
            name: 'Side 1',
            polygon: rect(x.side1, 0, W, bottom.side),
            hinge: hinge(pt(x.front, 0), pt(x.front, bottom.side)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(x.front, 0, L, D),
            foldAngle: 0,
            side: 'outside',
        },
        {
            id: 'side-2',
            name: 'Side 2',
            polygon: rect(x.side2, 0, lastW, bottom.side),
            hinge: hinge(pt(x.side2, 0), pt(x.side2, bottom.side)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Joint',
            polygon: flap(pt(0, 0), pt(0, bottom.back), LEFT, glue, glueTaper),
            hinge: hinge(pt(0, 0), pt(0, bottom.back)),
            parentId: 'back',
            foldAngle: 90,
            side: 'inside',
        },
        // Top continuous band panels (gable slant + vertical ridge fin on back/front, gussets on sides).
        {
            id: 'top-glue-ext',
            name: 'Top Glue Extension',
            polygon: [pt(0, 0), pt(-glue, -topGlueBevel), pt(-glue, -topBandH), pt(0, -topBandH)],
            hinge: hinge(pt(0, -topBandH), pt(0, 0)),
            parentId: 'top-back',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0.24, 0.34, topStart, topEnd, alphaDegAt),
        },
        {
            id: 'top-glue-lip',
            name: 'Top Glue Lip',
            polygon: [pt(0, -topBandH), pt(-glue, -topBandH), pt(-glue, -topTotalH), pt(0, -topTotalH)],
            hinge: hinge(pt(0, -topTotalH), pt(0, -topBandH)),
            parentId: 'top-back-lip',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0.24, 0.34, topStart, topEnd, lipDegAt),
            // It folds with the ridge, so its edge to the piece below is a crease and not a cut.
            creases: [{ a: pt(0, -topBandH), b: pt(-glue, -topBandH) }],
        },
        {
            id: 'top-back',
            name: 'Top Seal back',
            polygon: rect(x.back, -topBandH, L, topBandH),
            hinge: hinge(pt(x.back, 0), pt(x.back + L, 0)),
            parentId: 'back',
            foldAngle: gableAngle,
            side: 'outside',
            creases: [{ a: pt(x.side1, -topBandH), b: pt(x.side1, 0) }],
        },
        {
            id: 'top-back-lip',
            name: 'Top Ridge back',
            polygon: rect(x.back, -topTotalH, L, topLipH),
            hinge: hinge(pt(x.back, -topBandH), pt(x.back + L, -topBandH)),
            parentId: 'top-back',
            foldAngle: -gableAngle,
            side: 'outside',
            stackLayer: 0,
            creases: [{ a: pt(x.side1, -topTotalH), b: pt(x.side1, -topBandH) }],
        },
        {
            id: 'top-dust-side-1',
            name: 'Top Gable side-1',
            polygon: [pt(x.side1, 0), pt(x.side1 + W, 0), pt(x.side1 + W / 2, -topBandH)],
            hinge: hinge(pt(x.side1, 0), pt(x.side1 + W, 0)),
            parentId: 'side-1',
            side: 'outside',
            ...sampleSimpleCurve(topStart, topEnd, phiDegAt),
        },
        {
            id: 'top-gusset-side-1-a',
            name: 'Top Gusset side-1 Left',
            polygon: [pt(x.side1, 0), pt(x.side1, -topBandH), pt(x.side1 + W / 2, -topBandH)],
            hinge: hinge(pt(x.side1, 0), pt(x.side1, -topBandH)),
            parentId: 'top-back',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0.12, 0.26, topStart, topEnd, alphaDegAt),
            creases: [{ a: pt(x.side1, 0), b: pt(x.side1 + W / 2, -topBandH) }],
        },
        {
            id: 'top-gusset-side-1-lip-a',
            name: 'Top Gusset side-1 Lip Left',
            polygon: rect(x.side1, -topTotalH, W / 2, topLipH),
            hinge: hinge(pt(x.side1, -topTotalH), pt(x.side1, -topBandH)),
            parentId: 'top-back-lip',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0.12, 0.26, topStart, topEnd, lipDegAt),
            creases: [
                { a: pt(x.side1, -topBandH), b: pt(x.side1 + W / 2, -topBandH) },
                { a: pt(x.side1 + W / 2, -topBandH), b: pt(x.side1 + W / 2, -topTotalH) },
            ],
        },
        {
            id: 'top-gusset-side-1-b',
            name: 'Top Gusset side-1 Right',
            polygon: [pt(x.front, 0), pt(x.side1 + W / 2, -topBandH), pt(x.front, -topBandH)],
            hinge: hinge(pt(x.front, 0), pt(x.front, -topBandH)),
            parentId: 'top-front',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0, 0.14, topStart, topEnd, alphaDegAt),
            creases: [{ a: pt(x.front, 0), b: pt(x.side1 + W / 2, -topBandH) }],
        },
        {
            id: 'top-gusset-side-1-lip-b',
            name: 'Top Gusset side-1 Lip Right',
            polygon: rect(x.side1 + W / 2, -topTotalH, W / 2, topLipH),
            hinge: hinge(pt(x.front, -topTotalH), pt(x.front, -topBandH)),
            parentId: 'top-front-lip',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0, 0.14, topStart, topEnd, lipDegAt),
            creases: [{ a: pt(x.side1 + W / 2, -topBandH), b: pt(x.front, -topBandH) }],
        },
        {
            id: 'top-front',
            name: 'Top Seal front',
            polygon: rect(x.front, -topBandH, L, topBandH),
            hinge: hinge(pt(x.front, 0), pt(x.front + L, 0)),
            parentId: 'front',
            foldAngle: gableAngle,
            side: 'outside',
            creases: [{ a: pt(x.side2, -topBandH), b: pt(x.side2, 0) }],
        },
        {
            id: 'top-front-lip',
            name: 'Top Ridge front',
            polygon: rect(x.front, -tabCrease, L, topLipH + t),
            hinge: hinge(pt(x.front, -topBandH), pt(x.front + L, -topBandH)),
            parentId: 'top-front',
            foldAngle: -gableAngle,
            side: 'outside',
            stackLayer: 0,
            creases: [{ a: pt(x.side2, -topTotalH), b: pt(x.side2, -topBandH) }],
        },
        {
            id: 'top-front-fold',
            name: 'Top Front Seal Tab',
            faceOf: 'top-front-tab',
            polygon: rect(x.front, -(tabCrease + SEAL_END.fold), L, SEAL_END.fold),
            hinge: hinge(pt(x.front, -tabCrease), pt(x.front + L, -tabCrease)),
            parentId: 'top-front-lip',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'top-front-tab',
            name: 'Top Front Seal Tab',
            polygon: rect(x.front, -tabEdge, L, SEAL_END.tab),
            hinge: hinge(pt(x.front, -(tabCrease + SEAL_END.fold)), pt(x.front + L, -(tabCrease + SEAL_END.fold))),
            parentId: 'top-front-fold',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'top-dust-side-2',
            name: 'Top Gable side-2',
            polygon: [pt(x.side2, 0), pt(x.side2 + lastW, 0), pt(x.side2 + W / 2, -topBandH)],
            hinge: hinge(pt(x.side2, 0), pt(x.side2 + lastW, 0)),
            parentId: 'side-2',
            side: 'outside',
            ...sampleSimpleCurve(topStart, topEnd, phiDegAt),
        },
        {
            id: 'top-gusset-side-2-a',
            name: 'Top Gusset side-2 Left',
            polygon: [pt(x.side2, 0), pt(x.side2, -topBandH), pt(x.side2 + W / 2, -topBandH)],
            hinge: hinge(pt(x.side2, 0), pt(x.side2, -topBandH)),
            parentId: 'top-front',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0.32, 0.42, topStart, topEnd, alphaDegAt),
            creases: [{ a: pt(x.side2, 0), b: pt(x.side2 + W / 2, -topBandH) }],
        },
        {
            id: 'top-gusset-side-2-lip-a',
            name: 'Top Gusset side-2 Lip Left',
            polygon: rect(x.side2, -topTotalH, W / 2, topLipH),
            hinge: hinge(pt(x.side2, -topTotalH), pt(x.side2, -topBandH)),
            parentId: 'top-front-lip',
            side: 'inside',
            stackLayer: 0,
            ...twoStageTopCurve(0.32, 0.42, topStart, topEnd, lipDegAt),
            creases: [
                { a: pt(x.side2, -topBandH), b: pt(x.side2 + W / 2, -topBandH) },
                { a: pt(x.side2 + W / 2, -topBandH), b: pt(x.side2 + W / 2, -topTotalH) },
            ],
        },
        {
            id: 'top-gusset-side-2-b',
            name: 'Top Gusset side-2 Right',
            polygon: [pt(x.side2 + lastW, 0), pt(x.side2 + W / 2, -topBandH), pt(x.side2 + lastW, -topBandH)],
            hinge: hinge(pt(x.side2 + W / 2, -topBandH), pt(x.side2 + lastW, 0)),
            parentId: 'top-dust-side-2',
            side: 'inside',
            stackLayer: 0,
            ...sampleSimpleCurve(topStart, topEnd, psiFoldAt),
        },
        {
            id: 'top-gusset-side-2-lip-b',
            name: 'Top Gusset side-2 Lip Right',
            polygon: rect(x.side2 + W / 2, -topTotalH, lastW - W / 2, topLipH),
            hinge: hinge(pt(x.side2 + W / 2, -topBandH), pt(x.side2 + lastW, -topBandH)),
            parentId: 'top-gusset-side-2-b',
            ...sampleSimpleCurve(topStart, topEnd, ridgeFoldAt),
            side: 'inside',
            stackLayer: 0,
        },
        // Bottom flaps: rounded full seal flaps on back & front, shorter tapered rounded dust flaps on sides.
        {
            id: 'bottom-back',
            name: 'Bottom Seal back',
            polygon: sealFlap(pt(x.back, bottom.back), pt(x.back + L, bottom.back), backSealH, SEAL_END.backLean),
            hinge: hinge(pt(x.back, bottom.back), pt(x.back + L, bottom.back)),
            parentId: 'back',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'bottom-dust-side-1',
            name: 'Bottom Dust side-1',
            polygon: sealFlap(pt(x.side1 + SEAL_END.dustInset, bottom.side), pt(x.side1 + W - SEAL_END.dustInset, bottom.side), bottomDustH, SEAL_END.dustLean),
            hinge: hinge(pt(x.side1 + SEAL_END.dustInset, bottom.side), pt(x.side1 + W - SEAL_END.dustInset, bottom.side)),
            parentId: 'side-1',
            foldAngle: 92,
            side: 'inside',
        },
        {
            id: 'bottom-front',
            name: 'Bottom Seal front',
            polygon: sealFlap(pt(x.front, bottom.front), pt(x.front + L, bottom.front), frontSealH, 0),
            hinge: hinge(pt(x.front, bottom.front), pt(x.front + L, bottom.front)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'bottom-dust-side-2',
            name: 'Bottom Dust side-2',
            polygon: sealFlap(pt(x.side2 + SEAL_END.dustInset, bottom.side), pt(x.side2 + W - SEAL_END.dustInset, bottom.side), bottomDustH, SEAL_END.dustLean),
            hinge: hinge(pt(x.side2 + SEAL_END.dustInset, bottom.side), pt(x.side2 + W - SEAL_END.dustInset, bottom.side)),
            parentId: 'side-2',
            foldAngle: 92,
            side: 'inside',
        },
    ];

    return buildDielineResult(
        withStages(panels, {
            'side-1': [0, 0.14],
            back: [0.12, 0.26],
            glue: [0.24, 0.34],
            'side-2': [0.32, 0.42],
            'bottom-dust-side-1': [0.4, 0.5],
            'bottom-dust-side-2': [0.4, 0.5],
            'bottom-back': [0.46, 0.55],
            'bottom-front': [0.53, 0.62],
            'top-back': [topStart, topEnd],
            'top-back-lip': [topStart, topEnd],
            'top-front': [topStart, topEnd],
            'top-front-lip': [topStart, topEnd],
            'top-front-fold': [0.9, 0.96],
            'top-front-tab': [0.92, 0.98],
        }),
        { bleed: 5 },
    );
}

/**
 * Gable-top box (gift / takeaway). The two side panels rise into triangular gable
 * ends; the front and back panels carry roof panels that fold up to the ridge, one
 * with a glue lip. The base is a seal-end bottom.
 */
export function generateGable(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const glue = clamp(W * 0.3, 8, 15);
    const { panels, x } = wallTube(L, W, D, glue);

    const peak = clamp(W * 0.5, 15, W); // gable height above the wall top
    const slant = Math.hypot(W / 2, peak); // roof panel length
    const lip = clamp(L * 0.08, 6, 15); // ridge glue lip

    // Triangular gable ends on the two side panels.
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        const tri: Pt[] = [pt(px, 0), pt(px + W, 0), pt(px + W / 2, -peak)];
        panels.push({
            id: `gable-${sideId}`,
            name: `Gable End ${sideId}`,
            polygon: tri,
            hinge: hinge(pt(px, 0), pt(px + W, 0)),
            parentId: sideId,
            foldAngle: 90,
            side: 'outside',
        });
    }

    // Roof panels on back and front; back roof carries the ridge glue lip.
    for (const wall of ['back', 'front'] as const) {
        const px = x[wall];
        panels.push({
            id: `roof-${wall}`,
            name: `Roof ${wall}`,
            polygon: rect(px, -slant, L, slant),
            hinge: hinge(pt(px, 0), pt(px + L, 0)),
            parentId: wall,
            foldAngle: 90,
            side: 'outside',
        });
    }
    panels.push({
        id: 'ridge-lip',
        name: 'Ridge Glue Lip',
        polygon: flap(pt(x.back, -slant), pt(x.back + L, -slant), UP, lip, lip * 0.4),
        hinge: hinge(pt(x.back, -slant), pt(x.back + L, -slant)),
        parentId: 'roof-back',
        foldAngle: 90,
        side: 'inside',
    });

    // Seal-end base.
    const seal = W / 2;
    const dust = Math.min(W * 0.5, L * 0.45);
    for (const wall of ['back', 'front'] as const) {
        panels.push({
            id: `bottom-${wall}`,
            name: `Bottom Seal ${wall}`,
            polygon: rect(x[wall], D, L, seal),
            hinge: hinge(pt(x[wall], D), pt(x[wall] + L, D)),
            parentId: wall,
            foldAngle: 90,
            side: 'outside',
        });
    }
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        panels.push({
            id: `bottom-dust-${sideId}`,
            name: `Bottom Dust ${sideId}`,
            polygon: flap(pt(px, D), pt(px + W, D), DOWN, dust, Math.min(dust * 0.3, W * 0.2)),
            hinge: hinge(pt(px, D), pt(px + W, D)),
            parentId: sideId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    return buildDielineResult(panels);
}

/**
 * Tuck-top auto-bottom (snap-lock bottom) carton. Reverse-tuck top; the bottom is a
 * self-locking base: the two length panels fold in as the main base, the two side
 * panels carry angled lock flaps that hook when the box is popped open.
 *
 * The lock geometry here is a standard representative snap-lock, suitable for preview
 * and layout; a factory may fine-tune the hook angle per board.
 */
export function generateAutoBottom(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const glue = clamp(W * 0.3, 8, 15);
    const { panels, x } = wallTube(L, W, D, glue);

    const tuck = Math.min(clamp(W * 0.35, 8, 25), D / 2);
    const tuckChamfer = tuck * 0.45;
    const dust = Math.min(L * 0.45, W * 0.9);
    const dustTaper = Math.min(dust * 0.3, W * 0.2);

    // Reverse-tuck top: lid on the back, tuck flap, dust flaps on the sides.
    panels.push(
        {
            id: 'top-lid',
            name: 'Top Lid',
            polygon: rect(x.back, -W, L, W),
            hinge: hinge(pt(x.back, 0), pt(x.back + L, 0)),
            parentId: 'back',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'top-tuck',
            name: 'Top Tuck',
            polygon: chamferFlap(pt(x.back, -W), pt(x.back + L, -W), UP, tuck, tuckChamfer),
            hinge: hinge(pt(x.back, -W), pt(x.back + L, -W)),
            parentId: 'top-lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            side: 'inside',
        },
    );
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        panels.push({
            id: `top-dust-${sideId}`,
            name: `Top Dust ${sideId}`,
            polygon: flap(pt(px, 0), pt(px + W, 0), UP, dust, dustTaper),
            hinge: hinge(pt(px, 0), pt(px + W, 0)),
            parentId: sideId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    // Snap-lock bottom. Main base flaps on back and front reach ~0.6·W with an
    // angled inner corner; side lock flaps are trapezoids that hook under them.
    const base = W * 0.62;
    const sideLock = W * 0.52;
    const hook = Math.min(L * 0.25, base * 0.6);

    // Back base flap: angled on the glue (left) side.
    panels.push({
        id: 'base-back',
        name: 'Base Back',
        polygon: [pt(x.back, D), pt(x.back + L, D), pt(x.back + L, D + base), pt(x.back + hook, D + base), pt(x.back, D + base - hook)],
        hinge: hinge(pt(x.back, D), pt(x.back + L, D)),
        parentId: 'back',
        foldAngle: 90,
        side: 'inside',
    });
    // Front base flap: mirror of the back flap (angled on the right side).
    panels.push({
        id: 'base-front',
        name: 'Base Front',
        polygon: [pt(x.front, D), pt(x.front + L, D), pt(x.front + L, D + base - hook), pt(x.front + L - hook, D + base), pt(x.front, D + base)],
        hinge: hinge(pt(x.front, D), pt(x.front + L, D)),
        parentId: 'front',
        foldAngle: 90,
        side: 'inside',
    });
    // Side lock flaps: trapezoids that tuck/hook under the base flaps.
    for (const sideId of ['side-1', 'side-2'] as const) {
        const px = x[sideId === 'side-1' ? 'side1' : 'side2'];
        panels.push({
            id: `lock-${sideId}`,
            name: `Lock ${sideId}`,
            polygon: [pt(px, D), pt(px + W, D), pt(px + W - sideLock * 0.5, D + sideLock), pt(px + sideLock * 0.5, D + sideLock)],
            hinge: hinge(pt(px, D), pt(px + W, D)),
            parentId: sideId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    return buildDielineResult(
        withStages(panels, {
            ...TUBE_STAGES,
            // Snap-lock bottom one flap at a time: the side lock flaps, then the back base flap, then the
            // front one. Then the top: dust flaps in, lid shut with its tuck following it.
            'lock-side-1': [0.36, 0.5],
            'lock-side-2': [0.36, 0.5],
            'base-back': [0.5, 0.64],
            'base-front': [0.64, 0.78],
            'top-dust-side-1': [0.72, 0.84],
            'top-dust-side-2': [0.72, 0.84],
            'top-lid': [0.84, 1],
        }),
    );
}

/** Four-corner tray, with full-length folds and four diagonal corner creases. */
export function generateFourCornerTray(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    // Pacdora reference: the slit opens gradually toward the outer edge.
    const taper = Math.min(D * 0.07, W * 0.2, D * 0.2);
    const radius = Math.min(3, D * 0.08);
    const corner = Math.min(1.5, D * 0.03, L * 0.01, W * 0.01);
    const notch = Math.min(L * 0.025, D * 0.15);
    const reach = Math.min(D, L / 2);
    const arc = (cx: number, cy: number, r: number, from: number, to: number): Pt[] =>
        Array.from({ length: 9 }, (_, i) => pt(cx + r * Math.cos(from + (to - from) * i / 8), cy + r * Math.sin(from + (to - from) * i / 8)));

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: [
            ...arc(L, 0, corner, Math.PI, Math.PI / 2),
            ...arc(L, W, corner, -Math.PI / 2, -Math.PI),
            ...arc(0, W, corner, 0, -Math.PI / 2),
            ...arc(0, 0, corner, Math.PI / 2, 0),
        ], foldAngle: 0, side: 'outside' },
        {
            id: 'back', name: 'Back',
            polygon: [pt(corner, 0), pt(L - corner, 0), pt(L - corner, -D), ...arc(L / 2, -D, notch, 0, Math.PI), pt(corner, -D)],
            hinge: hinge(pt(corner, 0), pt(L - corner, 0)),
            solidCreases: [hinge(pt(corner, 0), pt(corner + reach, -D)), hinge(pt(L - corner, 0), pt(L - corner - reach, -D))],
            parentId: 'base', foldAngle: 90, foldStage: [0, 0.4], side: 'outside',
        },
        {
            id: 'front', name: 'Front',
            polygon: [pt(corner, W), pt(corner, W + D), ...arc(L / 2, W + D, notch, Math.PI, Math.PI * 2), pt(L - corner, W + D), pt(L - corner, W)],
            hinge: hinge(pt(corner, W), pt(L - corner, W)),
            solidCreases: [hinge(pt(corner, W), pt(corner + reach, W + D)), hinge(pt(L - corner, W), pt(L - corner - reach, W + D))],
            parentId: 'base', foldAngle: 90, foldStage: [0, 0.4], side: 'outside',
        },
        {
            id: 'left', name: 'Left', polygon: [pt(0, corner), pt(0, W - corner), pt(-D, W - corner - taper), pt(-D, corner + taper)],
            hinge: hinge(pt(0, corner), pt(0, W - corner)), parentId: 'base', foldAngle: 90, foldStage: [0.62, 1], side: 'outside',
        },
        {
            id: 'right', name: 'Right', polygon: [pt(L, corner), pt(L + D, corner + taper), pt(L + D, W - corner - taper), pt(L, W - corner)],
            hinge: hinge(pt(L, corner), pt(L, W - corner)), parentId: 'base', foldAngle: 90, foldStage: [0.62, 1], side: 'outside',
        },
    ];

    // The outer corners of the four tabs are rounded; their inner corners meet
    // the wall folds exactly, leaving the narrow cut between each tab and side.
    for (const [end, y, direction] of [['back', 0, -1], ['front', W, 1]] as const) {
        for (const [side, x, sign] of [['left', corner, -1], ['right', L - corner, 1]] as const) {
            const outer = sign === -1 ? -D : L + D;
            const innerY = y + direction * corner;
            const tip = y + direction * D;
            const local = [
                pt(x, innerY), pt(x, tip), pt(outer - sign * radius, tip - direction * taper),
                ...arc(outer - sign * radius, tip - direction * (taper + radius), radius,
                    direction * Math.PI / 2, sign === 1 ? 0 : direction * Math.PI),
                pt(outer, innerY + direction * (taper + radius)),
                ...arc(outer - sign * radius, innerY + direction * (taper + radius), radius,
                    sign === 1 ? 0 : direction * Math.PI, sign === 1 ? -direction * Math.PI / 2 : direction * Math.PI * 1.5),
            ];
            panels.push({
                id: `tab-${end}-${side}`, name: `Corner Tab ${end} ${side}`, polygon: local,
                hinge: hinge(pt(x, innerY), pt(x, tip)), parentId: end,
                foldAngle: 90, foldStage: [0.3, 0.62], side: 'inside',
            });
        }
    }
    return buildDielineResult(panels);
}
