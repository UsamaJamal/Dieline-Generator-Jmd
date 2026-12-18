import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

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
 * Length × width × height are crease to crease. Of the file's sizes the bands (4), the slots (4 × 40, from
 * 20 to 60 off the cover's edge) and the tabs (2.5 boards out, a board narrower each side) are taken as
 * fixed, the tube's width as half the height (31): a guess, the file has one size only.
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

export function insertCoveredPanels(params: BoxParams): Panel[] {
    const { L, W, D: H, t } = dims(params);
    const M = INSERT_COVERED_MOTION;
    const band = INSERT_COVERED.band;
    const top = H / 2;
    const inner = H - band - 1.5 * t;
    const foot = top - t;
    const strip = top - t;
    const endWall = inner - band;
    const reach = 2.5 * t;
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
        // The wings stop a board short of the wall: the band's end is cut on the slant.
        const short = far + dir * t;
        for (const [s, xs] of [
            ['left', xL],
            ['right', xR],
        ] as const) {
            const id = (part: string) => `cover-${n}-${s}-${part}`;
            const slotY = [edge - dir * slotFrom, edge - dir * (slotFrom + slot)];
            const slotX = [xs[2], xs[2] + (xs[1] > xs[2] ? band : -band)];
            panels.push(
                { id: id('band'), name: 'Wing', polygon: [pt(xs[0], edge), pt(xs[0], far), pt(xs[1], short), pt(xs[1], edge)], hinge: hinge(pt(xs[0], edge), pt(xs[0], far)), parentId: `cover-${n}`, foldAngle: 90, foldStage: stage(M.band), side: 'outside' },
                {
                    id: id('top'),
                    name: 'Wing',
                    polygon: [pt(xs[1], edge), pt(xs[1], short), pt(xs[2], short), pt(xs[2], edge)],
                    holes: [[pt(slotX[0], slotY[0]), pt(slotX[1], slotY[0]), pt(slotX[1], slotY[1]), pt(slotX[0], slotY[1])]],
                    hinge: hinge(pt(xs[1], edge), pt(xs[1], short)),
                    parentId: id('band'),
                    foldAngle: 90,
                    foldStage: stage(M.top),
                    side: 'outside',
                },
                { id: id('inner'), name: 'Wing', polygon: [pt(xs[2], edge), pt(xs[2], short), pt(xs[3], short), pt(xs[3], edge)], hinge: hinge(pt(xs[2], edge), pt(xs[2], short)), parentId: id('top'), foldAngle: -90, foldStage: stage(M.inner), side: 'outside' },
                { id: id('foot'), name: 'Wing', polygon: [pt(xs[3], edge), pt(xs[3], short), pt(xs[4], short), pt(xs[4], edge)], hinge: hinge(pt(xs[3], edge), pt(xs[3], short)), parentId: id('inner'), foldAngle: -90, foldStage: stage(M.foot), side: 'outside' },
            );
        }
    }

    // The base's end pieces: a band, a strip over the tube's foot, a wall with two tabs into the slots.
    const [b0, b1] = [y[2] + t, y[3] - t];
    const tabs = [y[2] + cover - slotFrom - slot, y[2] + cover - slotFrom, y[3] - cover + slotFrom, y[3] - cover + slotFrom + slot];
    for (const [s, x0, sx] of [
        ['left', G, -1],
        ['right', G + L, 1],
    ] as const) {
        const X = (d: number) => x0 + sx * d;
        const [xb, xs, xw, xt] = [X(band), X(band + strip), X(band + strip + endWall), X(band + strip + endWall + reach)];
        const edge: Pt[] = [pt(xw, b0), pt(xw, tabs[0]), pt(xt, tabs[0] + t), pt(xt, tabs[1] - t), pt(xw, tabs[1]), pt(xw, tabs[2]), pt(xt, tabs[2] + t), pt(xt, tabs[3] - t), pt(xw, tabs[3]), pt(xw, b1)];
        panels.push(
            { id: `end-${s}-band`, name: 'End', polygon: [pt(x0, y[2]), pt(x0, y[3]), pt(xb, b1), pt(xb, b0)], hinge: hinge(pt(x0, y[2]), pt(x0, y[3])), parentId: 'base', foldAngle: 90, foldStage: stage(M.endBand), side: 'outside' },
            { id: `end-${s}-strip`, name: 'End', polygon: rect(Math.min(xb, xs), b0, strip, b1 - b0), hinge: hinge(pt(xb, b0), pt(xb, b1)), parentId: `end-${s}-band`, foldAngle: 90, foldStage: stage(M.endStrip), side: 'outside' },
            { id: `end-${s}-wall`, name: 'End', polygon: [pt(xs, b0), ...edge, pt(xs, b1)], hinge: hinge(pt(xs, b0), pt(xs, b1)), parentId: `end-${s}-strip`, foldAngle: -90, foldStage: stage(M.endWall), side: 'outside' },
        );
    }
    return panels;
}

export function generateInsertCovered(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const size = (d: number) => ({ length: round(L + d * t), width: round(W + d * t), depth: round(D + d * t) });
    return buildDielineResult(insertCoveredPanels(params), {
        bleed: 5,
        sizes: { inner: size(-1), knife: size(0), outer: size(1), foldOffset: round(t) },
    });
}
