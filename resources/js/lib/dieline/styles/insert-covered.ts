import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { insertDrawingParams, measuredInsert } from './insertEditorPresets';
import { dims, hinge } from './parts';
import { covered310270Stock } from './covered310270Profile';

/**
 * Full-covered insert / divider, laid out like Pacdora's dieline 310270 (read off its 11.8898 × 7.9528 ×
 * 2.4409 in = 302 × 202 × 62 mm, E-flute file).
 *
 *   wing  wing  wing  band  [ cover, half the width ]  band  wing  wing  wing
 *                           [ wall, the height       ]
 *   tab-end  end  band      [ base, L × W            ]      band  end  tab-end
 *                           [ wall                   ]
 *   wing  wing  wing  band  [ cover                  ]  band  wing  wing  wing
 *
 * The front and back walls rise with their covers; each cover's wings fold into a hollow square-ish tube
 * (a band, its top, its inner wall, its foot back to the end) that hangs inside the box at the end once the
 * covers shut over the top, meeting in the middle. Last the base's end pieces come up: a band, a strip
 * over the tube's foot, and an inner wall whose two tabs go through slots in the tube's top.
 *
 * Length × width × height are crease to crease. The original E-flute file has 4 × 40 mm slots, 20 mm
 * from the cover edge, and 3.75 mm tabs. Other measured grades have their own slot and tab dimensions.
 * Unmarked designs keep the original 4 mm band and 2.5-caliper tab allowance.
 */

export const INSERT_COVERED = { band: 4, slotFrom: 20, slot: 40 } as const;

/** The order of the 3D, as Pacdora's slider shows it. */
export const INSERT_COVERED_MOTION = {
    walls: [0, 0.2],
    band: [0.2, 0.3],
    top: [0.26, 0.38],
    inner: [0.34, 0.46],
    foot: [0.42, 0.54],
    covers: [0.55, 0.78],
    /** The end pieces fold all three creases together and go in at the end, through the tube as on Pacdora. */
    endBand: [0.8, 1],
    endStrip: [0.8, 1],
    endWall: [0.8, 1],
} as const;

const stage = (s: readonly [number, number]) => [s[0], s[1]] as [number, number];

export function insertCoveredPanels(input: BoxParams): Panel[] {
    const params = insertDrawingParams(input);
    const measured = measuredInsert(params);
    const stock = covered310270Stock(params);
    const openSlots = measured || stock;
    const { L, W, D: H, t } = dims(params);
    const M = INSERT_COVERED_MOTION;
    const band = stock?.band ?? INSERT_COVERED.band;
    const inset = stock?.inset ?? t;
    const taper = stock?.taper ?? t;
    const top = H / 2;
    const inner = H - band - 1.5 * t;
    const foot = top - t;
    const strip = top - t;
    const endWall = inner - band;
    const reach = stock?.reach ?? 2.5 * t;
    const G = band + top + inner + foot;
    const cover = W / 2;
    const wing = cover - t;
    const slotFrom = Math.min(INSERT_COVERED.slotFrom, wing * 0.25);
    const slot = Math.min(INSERT_COVERED.slot, wing * 0.45);
    const y = [0, cover, cover + H, cover + H + W, cover + 2 * H + W, 2 * cover + 2 * H + W];
    const xL = [G, G - band, G - band - top, foot, 0];
    const xR = [G + L, G + L + band, G + L + band + top, G + L + band + top + inner, 2 * G + L];

    const panels: Panel[] = [{ id: 'base', name: 'Base', polygon: rect(G, y[2], L, W), foldAngle: 0, side: 'outside' }];

    for (const [n, near, far, edge] of [
        [1, y[2], y[1], y[0]],
        [2, y[3], y[4], y[5]],
    ] as const) {
        const dir = Math.sign(far - near);
        const lo = (a: number, b: number) => Math.min(a, b);
        panels.push({ id: `wall-${n}`, name: 'Wall', polygon: rect(G, lo(near, far), L, H), hinge: hinge(pt(G, near), pt(G + L, near)), parentId: 'base', foldAngle: 90, foldStage: stage(M.walls), side: 'outside' });
        panels.push({ id: `cover-${n}`, name: 'Cover', polygon: rect(G, lo(far, edge), L, cover), hinge: hinge(pt(G, far), pt(G + L, far)), parentId: `wall-${n}`, foldAngle: 90, foldStage: stage(M.covers), side: 'outside' });
        // The band's slanted end sets the wing inset.
        const short = far + dir * inset;
        for (const [s, xs] of [
            ['left', xL],
            ['right', xR],
        ] as const) {
            const id = (part: string) => `cover-${n}-${s}-${part}`;
            const slotY = [edge - dir * slotFrom, edge - dir * (slotFrom + slot)];
            const slotX = [xs[2], xs[2] + (xs[1] > xs[2] ? band : -band)];
            // On the measured stocks the slot opens directly onto the
            // crease. Keep its two scored lengths separate in the preview.
            const slotEdge = hinge(pt(xs[2], slotY[1]), pt(xs[2], short));
            const slotCorners = [pt(slotX[0], slotY[0]), pt(slotX[1], slotY[0]), pt(slotX[1], slotY[1]), pt(slotX[0], slotY[1])];
            panels.push(
                { id: id('band'), name: 'Wing', polygon: [pt(xs[0], edge), pt(xs[0], far), pt(xs[1], short), pt(xs[1], edge)], hinge: hinge(pt(xs[0], edge), pt(xs[0], far)), parentId: `cover-${n}`, foldAngle: 90, foldStage: stage(M.band), side: 'outside' },
                {
                    id: id('top'),
                    name: 'Wing',
                    polygon: [pt(xs[1], edge), pt(xs[1], short), pt(xs[2], short),
                        ...(openSlots ? [...slotCorners].reverse() : []), pt(xs[2], edge)],
                    ...(openSlots ? { joinedEdges: [slotEdge] } : { holes: [slotCorners] }),
                    hinge: hinge(pt(xs[1], edge), pt(xs[1], short)),
                    parentId: id('band'),
                    foldAngle: 90,
                    foldStage: stage(M.top),
                    side: 'outside',
                },
                {
                    id: id('inner'), name: 'Wing',
                    polygon: [pt(xs[2], edge), ...(openSlots ? slotY.map(v => pt(xs[2], v)) : []),
                        pt(xs[2], short), pt(xs[3], short), pt(xs[3], edge)],
                    hinge: hinge(pt(xs[2], edge), pt(xs[2], openSlots ? slotY[0] : short)),
                    ...(openSlots && { creases: [slotEdge], joinedEdges: [slotEdge] }),
                    parentId: id('top'), foldAngle: -90, foldStage: stage(M.inner), side: 'outside',
                },
                { id: id('foot'), name: 'Wing', polygon: [pt(xs[3], edge), pt(xs[3], short), pt(xs[4], short), pt(xs[4], edge)], hinge: hinge(pt(xs[3], edge), pt(xs[3], short)), parentId: id('inner'), foldAngle: -90, foldStage: stage(M.foot), side: 'outside' },
            );
        }
    }

    // The base's end pieces: a band, a strip over the tube's foot, a wall with two tabs into the slots.
    const [b0, b1] = [y[2] + inset, y[3] - inset];
    const tabs = [y[2] + cover - slotFrom - slot, y[2] + cover - slotFrom, y[3] - cover + slotFrom, y[3] - cover + slotFrom + slot];
    for (const [s, x0, sx] of [
        ['left', G, -1],
        ['right', G + L, 1],
    ] as const) {
        const X = (d: number) => x0 + sx * d;
        const [xb, xs, xw, xt] = [X(band), X(band + strip), X(band + strip + endWall), X(band + strip + endWall + reach)];
        const edge: Pt[] = [pt(xw, b0), pt(xw, tabs[0]), pt(xt, tabs[0] + taper), pt(xt, tabs[1] - taper), pt(xw, tabs[1]), pt(xw, tabs[2]), pt(xt, tabs[2] + taper), pt(xt, tabs[3] - taper), pt(xw, tabs[3]), pt(xw, b1)];
        panels.push(
            { id: `end-${s}-band`, name: 'End', polygon: [pt(x0, y[2]), pt(x0, y[3]), pt(xb, b1), pt(xb, b0)], hinge: hinge(pt(x0, y[2]), pt(x0, y[3])), parentId: 'base', foldAngle: 90, foldStage: stage(M.endBand), side: 'outside' },
            { id: `end-${s}-strip`, name: 'End', polygon: rect(Math.min(xb, xs), b0, strip, b1 - b0), hinge: hinge(pt(xb, b0), pt(xb, b1)), parentId: `end-${s}-band`, foldAngle: 90, foldStage: stage(M.endStrip), side: 'outside' },
            { id: `end-${s}-wall`, name: 'End', polygon: [pt(xs, b0), ...edge, pt(xs, b1)], hinge: hinge(pt(xs, b0), pt(xs, b1)), parentId: `end-${s}-strip`, foldAngle: -90, foldStage: stage(M.endWall), side: 'outside' },
        );
    }
    if (measured) {
        // Guide the folded-back wall inside the tube. The foot sits 1.5
        // calipers above the base. Share the remaining clearance between
        // the two ends of the wall until the tabs are inside the slots.
        const lift = 1.5 * t + (inner - endWall - reach) / 2;
        const tilt = Math.asin((band - lift) / strip) * 180 / Math.PI;
        const turn = (a: number, b: number, c: number) => [{ at: .45, angle: a }, { at: .8, angle: b }, { at: 1, angle: c }];
        for (const p of panels) {
            if (!p.id.startsWith('end-')) continue;
            if (p.id.endsWith('-band')) p.foldCurve = turn(90, 90, 90);
            if (p.id.endsWith('-strip')) p.foldCurve = turn(90, 90 + tilt, 90);
            if (p.id.endsWith('-wall')) p.foldCurve = turn(-165, -90 - tilt, -90);
        }
    }
    // For thin stock the locking tab projects less than the lift
    // remaining on a 60° band. Swing the strip level with the wall
    // folded back, stand the wall up inside the tube, then raise the
    // band for the final vertical insertion through the slot.
    if (t > 0 && t < band * (1 - Math.sin(Math.PI / 3)) && endWall > 0) {
        const turn = (a: number, b: number, c: number) => [{ at: .45, angle: a }, { at: .8, angle: b }, { at: 1, angle: c }];
        for (const p of panels) {
            if (!p.id.startsWith('end-')) continue;
            if (p.id.endsWith('-band')) p.foldCurve = turn(60, 60, 90);
            if (p.id.endsWith('-strip')) p.foldCurve = turn(120, 120, 90);
            if (p.id.endsWith('-wall')) p.foldCurve = turn(-165, -90, -90);
        }
    }
    return panels;
}

export function generateInsertCovered(input: BoxParams): DielineResult {
    const params = insertDrawingParams(input);
    const { L, W, D, t } = dims(params);
    const size = (d: number) => ({ length: round(L + d * t), width: round(W + d * t), depth: round(D + d * t) });
    const sheet = buildDielineResult(insertCoveredPanels(params), {
        bleed: 5,
        sizes: { inner: size(-1), knife: size(0), outer: size(1), foldOffset: round(t) },
    });
    return measuredInsert(params) || covered310270Stock(params) ? { ...sheet, dxfBleed: true } : sheet;
}
