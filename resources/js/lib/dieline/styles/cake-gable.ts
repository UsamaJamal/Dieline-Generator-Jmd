import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { cakeGableKnob, cakeGableRoof } from '../flapSpecs';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt } from '../geometry';
import { buildDielineResult } from '../result';
import { cake11229001Profiles, cake11229001Row } from './cake11229001Profile';
import { measuredHandleSheet } from './measuredHandleSheet';
import { roundedRect } from './options';
import { cakeJoint } from '../pacdoraSteps';
import { dims, fillet, hinge } from './parts';

/**
 * Cake box with a window, laid out like Pacdora's (dieline 11229001, read off its 220 × 110 × 120 mm,
 * 0.5 mm sheet): a carton with a pitched roof that ends in a handle, held shut by its ends.
 *
 *          back      side 1    front      side 2
 *          handle              handle                with a knob at each end
 *          roof     \ end /    roof      \ end /     the ends have a slot for the two handles' knobs
 *   [glue][wall]    [wall]    [window]   [wall]
 *          notch     side      tongue     side       bottom flaps
 *
 * `depth` is the height of the walls, up to the eaves.
 */

const DEG = Math.PI / 180;
/** The order of Pacdora's 3D in seven equal steps: two for the walls, three for the bottom, the roof, the ends. */
const STEP = 1 / 7;
const step = (n: number): [number, number] => [(n - 1) * STEP, Math.min(1, n * STEP)];

/** The two points where a line from `p` touches the circle: the one on the left and the one on the right, seen from `p`. */
function tangents(p: Pt, c: Pt, r: number): [Pt, Pt] {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    const to = Math.atan2(c.y - p.y, c.x - p.x);
    const off = Math.asin(Math.min(1, r / d));
    const reach = Math.sqrt(Math.max(0, d * d - r * r));
    const at = (a: number) => pt(p.x + reach * Math.cos(a), p.y + reach * Math.sin(a));
    return [at(to - off), at(to + off)];
}

export function cakeGablePanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const { roof, rise, inset } = cakeGableRoof(params, f);
    /** The last wall is a little narrower, so the glue joint does not bulge. */
    const W2 = W - (params.measuredPaperPreset ? cakeJoint(t) : Math.max(0.5, t));
    const x = { back: 0, side1: L, front: L + W, side2: 2 * L + W };
    const end = x.side2 + W2;

    /* Where two walls meet at the foot a round cut takes the corner: a circle a little below the crease. */
    const r = f.baseRadius;
    const drop = f.baseRaise;
    const half = Math.sqrt(Math.max(0, r * r - drop * drop)); // of its width at the crease
    const foot = D - (r - drop); // its top
    const corner = (cx: number, from: number, to: number) => arcPoints(pt(cx, D + drop), r, from * DEG, to * DEG, 4);
    /** The circle where it meets the crease, and where the flap's side runs down from it (degrees). */
    const atCrease = Math.asin(Math.min(1, drop / r)) / DEG;

    const wall = (id: string, name: string, x0: number, w: number, cutRight = true): Pick<Panel, 'id' | 'name' | 'polygon' | 'side'> => ({
        ...{ id, name, side: 'outside' },
        polygon: [
            pt(x0, 0),
            pt(x0 + w, 0),
            ...(cutRight ? corner(x0 + w, 270, 180 + atCrease) : [pt(x0 + w, D)]),
            ...corner(x0, 360 - atCrease, 270),
        ],
    });
    const post = (x0: number) => hinge(pt(x0, 0), pt(x0, foot));

    /* The roof leans in until both handles stand back to back over the middle; the ends follow its slope. */
    const lean = Math.asin(Math.min(1, (W / 2 - t) / roof)) / DEG;
    const endLean = Math.atan(inset / Math.sqrt(roof * roof - (W / 2 - t) ** 2)) / DEG;
    const relief = f.slitRadius;

    const ridge = f.ridge;
    const knob = f.hookRadius;
    const middle = cakeGableKnob(t, f);
    const slope = f.tabAngle * DEG;
    const handle = (x0: number): Pt[] => {
        /** One half, from the ridge over the knob to the top: `u` in from the roof's corner, `v` up from the ridge. */
        const valley = pt(2 * knob + f.rootRadius, middle);
        const foot2 = pt(valley.x + f.rootRadius * Math.cos(slope), middle - f.rootRadius * Math.sin(slope));
        const top = pt(foot2.x + (ridge - foot2.y) * Math.tan(slope), ridge);
        const round = arcPoints(pt(knob, middle), knob, Math.PI, 0, 16);
        const dip = f.rootRadius > 0.01 ? arcPoints(valley, f.rootRadius, Math.PI, 2 * Math.PI - slope, 4) : [];
        const side = fillet([foot2, top, pt(top.x + 10, ridge)], 1, 0.5, 3).slice(0, -1);
        const line = [pt(0, 0), ...round, ...dip.slice(1, -1), ...side];
        const left = line.map((q) => pt(x0 + inset + q.x, -roof - q.y));
        return [...left, ...left.map((q) => pt(2 * x0 + L - q.x, q.y)).reverse()];
    };
    const grip = (x0: number): Pt[] => {
        const [a, b, top] = [x0 + (L - f.handleWidth) / 2, x0 + (L + f.handleWidth) / 2, -roof - f.handleHeight];
        const round = fillet(fillet([pt(a, -roof), pt(a, top), pt(b, top), pt(b, -roof)], 2, f.handleRadius, 8, 0.5), 1, f.handleRadius, 8, 0.5);
        return round;
    };
    const cover = (id: 'back' | 'front', name: string): Panel[] => {
        const x0 = x[id];
        const eave = pt(x0 + L, 0);
        const ridgeEnd = pt(eave.x - inset, -roof);
        const c = pt(eave.x, -relief);
        // Where the roof's edge meets the relief at its right corner.
        const touch = relief > 0.01 ? tangents(ridgeEnd, c, relief)[1] : eave;
        const turn = Math.atan2(touch.y - c.y, touch.x - c.x);
        return [
            {
                id: `${id}-roof`,
                name: `${name} Roof`,
                polygon: [pt(x0, 0), pt(x0 + inset, -roof), ridgeEnd, ...(relief > 0.01 ? arcPoints(c, relief, turn > 0 ? turn : turn + 2 * Math.PI, Math.PI / 2, 4).slice(0, -1) : []), eave],
                hinge: hinge(pt(x0, 0), eave),
                parentId: id,
                foldAngle: lean,
                foldStage: step(6),
                side: 'outside',
            },
            {
                id: `${id}-handle`,
                name: `${name} Handle`,
                polygon: handle(x0),
                hinge: hinge(pt(x0 + inset, -roof), ridgeEnd),
                parentId: `${id}-roof`,
                // Back upright, whatever the roof's lean.
                foldAngle: -lean,
                foldStage: step(6),
                side: 'outside',
                holes: [grip(x0)],
            },
        ];
    };

    /* An end: it leans in along the roof's edges, its slot over the knobs of both handles. */
    const slotFrom = rise / Math.cos(slope);
    const slotTo = (rise + middle) / Math.cos(slope);
    const high = slotTo + f.handleTop;
    const ending = (n: '1' | '2', x0: number, w: number, cutRight: boolean): Panel => {
        const mid = x0 + W / 2;
        const tip = pt(mid, -high + f.tabTopRadius);
        /** One side, from the foot up: round the relief, then straight to the round top. */
        const side = (dir: 1 | -1, cut: boolean): Pt[] => {
            const base = pt(dir < 0 ? x0 : x0 + w, 0);
            if (!cut || relief <= 0.01) return [base, tangents(base, tip, f.tabTopRadius)[dir < 0 ? 0 : 1]];
            // The line touches both circles, with the relief on its outer side.
            const c = pt(base.x, -relief);
            const d = Math.hypot(tip.x - c.x, tip.y - c.y);
            const to = Math.atan2(tip.y - c.y, tip.x - c.x);
            const a = to - dir * (Math.PI / 2 - Math.asin(Math.min(1, (relief + f.tabTopRadius) / d)));
            const b = a + Math.PI;
            const from = Math.PI / 2;
            let sweep = a - from;
            while (sweep > Math.PI) sweep -= 2 * Math.PI;
            while (sweep < -Math.PI) sweep += 2 * Math.PI;
            return [...arcPoints(c, relief, from, from + sweep, 4), pt(tip.x + f.tabTopRadius * Math.cos(b), tip.y + f.tabTopRadius * Math.sin(b))];
        };
        const left = side(-1, true);
        const right = side(1, cutRight);
        const angle = (q: Pt) => Math.atan2(q.y - tip.y, q.x - tip.x);
        const [a, b] = [angle(left[left.length - 1]), angle(right[right.length - 1])];
        const over = arcPoints(tip, f.tabTopRadius, a > 0 ? a - 2 * Math.PI : a, b, 20).slice(1, -1);
        return {
            id: `end-${n}`,
            name: `End ${n}`,
            polygon: [...left, ...over, ...right.reverse()],
            hinge: hinge(pt(x0, 0), pt(x0 + w, 0)),
            parentId: `side-${n}`,
            foldAngle: endLean,
            foldStage: step(7),
            side: 'outside',
            holes: [roundedRect(mid - f.slot / 2, -slotTo, f.slot, slotTo - slotFrom, f.slot / 2, 6)],
        };
    };

    /* The bottom: the side flaps go in first, the flap with the tongue over them, the notched one last. */
    const mid = W / 2;
    const reach = mid + f.notchDepth;
    const shoulder = f.shoulder;
    const tongueFrom = shoulder + Math.max(0.25, t / 2);
    const flap = (id: string, name: string, parentId: string, x0: number, w: number, n: number, layer: number, outline: Pt[], cutRight = true): Panel => ({
        ...{ id, name, parentId },
        polygon: outline.map((q) => pt(x0 + q.x, D + q.y)),
        hinge: hinge(pt(x0 + half, D), pt(x0 + w - (cutRight ? half : 0), D)),
        foldAngle: 90,
        foldStage: step(n),
        stackLayer: layer,
        side: layer === 2 ? 'inside' : 'outside',
    });
    /** A flap's straight side beside the round corner, from the crease down. */
    const down = (w: number) => arcPoints(pt(w, drop), r, (180 + atCrease) * DEG, Math.PI, 3);
    const downLeft = arcPoints(pt(0, drop), r, -atCrease * DEG, 0, 3);

    const notched = [...down(L), pt(L - r, reach), pt(L - shoulder, reach), pt(L - shoulder, mid), pt(shoulder, mid), pt(shoulder, reach), pt(r, reach), ...[...downLeft].reverse()];
    const at = down(L).length;
    const back = fillet(fillet(notched, at + 4, f.sideTabRadius, 8), at + 1, f.sideTabRadius, 8);
    const tongue = [pt(L - half, 0), pt(L - tongueFrom, mid), pt(L - tongueFrom, reach), pt(tongueFrom, reach), pt(tongueFrom, mid), pt(half, 0)];
    const front = fillet(fillet(tongue, 3, f.tongueRadius, 8), 2, f.tongueRadius, 8);
    /** From the back wall's side to the front's: sloped, then a foot beside the front. */
    const deep = shoulder + f.sideTab;
    const sideOf = (w: number): Pt[] => {
        const edge = mid + f.lockOffset;
        return fillet([pt(edge, shoulder), pt(edge, deep), pt(w - r, deep)], 1, f.sideTabRadius, 8);
    };

    return [
        { ...wall('back', 'Back', x.back, L), hinge: post(x.side1), parentId: 'side-1', foldAngle: 90, foldStage: step(1) },
        { ...wall('side-1', 'Side 1', x.side1, W), hinge: post(x.front), parentId: 'front', foldAngle: 90, foldStage: step(1) },
        { ...wall('front', 'Front', x.front, L), foldAngle: 0, holes: [roundedRect(x.front + L / 10, D / 6, L * 0.8, (D * 2) / 3, Math.min(8, L / 12, D / 12), 6)] },
        // Last, over the glue flap.
        { ...wall('side-2', 'Side 2', x.side2, W2, false), hinge: post(x.side2), parentId: 'front', foldAngle: 90, foldStage: step(2) },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: [pt(0, 0), pt(-f.glue, f.glue * Math.tan(f.glueAngle * DEG)), pt(-f.glue, foot - f.glue * Math.tan(f.glueAngle * DEG)), pt(0, foot)],
            hinge: post(0),
            parentId: 'back',
            foldAngle: 90,
            foldStage: step(1),
            side: 'inside',
        },
        ...cover('back', 'Back'),
        ending('1', x.side1, W, true),
        ...cover('front', 'Front'),
        ending('2', x.side2, W2, false),
        flap('bottom-back', 'Bottom Flap Back (notch)', 'back', x.back, L, 5, 0, back),
        flap('bottom-side-1', 'Bottom Flap Side 1', 'side-1', x.side1, W, 3, 2, [pt(half, 0), ...sideOf(W), ...[...down(W)].reverse()]),
        flap('bottom-front', 'Bottom Flap Front (tongue)', 'front', x.front, L, 4, 1, front),
        // Its foot is beside the front wall too: the other way round.
        flap('bottom-side-2', 'Bottom Flap Side 2', 'side-2', x.side2, W2, 3, 2, [...downLeft, ...sideOf(W).map((q) => pt(W - q.x, q.y)).reverse(), pt(end - x.side2, 0)], false),
    ];
}

// The crown can extend beyond the editor's top label. Use the measured
// origin on every layer for each board, including the original White 350.
const profile: Parameters<typeof measuredHandleSheet>[1] = {
    arcSegments: 192,
    layout: {
        glue: [0, 3], back: [1, 1], 'side-1': [2, 5], front: [3], 'side-2': [4, 8],
        'back-roof': [5, 0], 'back-handle': [6, 12, 13], 'front-roof': [7, 7], 'front-handle': [8, 14, 15],
        'end-1': [9, 4], 'end-2': [10, 10],
        'bottom-side-1': [11, 6], 'bottom-side-2': [12, 11], 'bottom-back': [13, 2], 'bottom-front': [14, 9],
    },
    openings: { 'end-1': 3, 'end-2': 4, front: 5 },
};
const measuredSheets = new WeakMap(Object.values(cake11229001Profiles).map(row => [row, measuredHandleSheet(row, profile)]));
function sheetOf(row: NonNullable<ReturnType<typeof cake11229001Row>>) {
    const sheet = measuredSheets.get(row) ?? measuredHandleSheet(row, profile);
    measuredSheets.set(row, sheet);
    return sheet;
}

export function generateCakeGable(params: BoxParams): DielineResult {
    const panels = cakeGablePanels(params);
    const bleed = resolveFlaps(params).bleed;
    const row = cake11229001Row(params);
    if (row) {
        const sheet = sheetOf(row)(panels, bleed);
        // The handle crown can sit above the editor's zero. Keep it in the cut bounds.
        if (row.originY < 0) sheet.editorHeight = { mm: sheet.overallSize.height + row.originY, labelMm: row.h };
        return sheet;
    }
    return buildDielineResult(panels, { bleed, tidyBleed: params.flapSizes?.bleed !== undefined });
}
