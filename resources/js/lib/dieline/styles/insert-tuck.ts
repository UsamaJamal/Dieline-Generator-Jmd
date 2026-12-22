import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { measuredInsert } from './insertEditorPresets';
import { dims, hinge } from './parts';
import { tuck310190Input, tuck310190Stock } from './tuck310190Profile';

/**
 * Tuck end folding insert, laid out like Pacdora's inserts / dividers dieline 310190 (read off its 11.8898 ×
 * 7.9528 × 2.0472 in = 302 × 202 × 52 mm, E-flute file). Top to bottom of the sheet:
 *
 *                          [ tuck, H, cut in at 45° ]
 *                          [ front, H + t           ]
 *   flap  side flap        [ lid, L × W             ]        side flap  flap
 *                          [ back wall, H           ]
 *   foot inner top wall    [ base, L - 2t × W - t   ]    wall top inner foot
 *
 * The base's ends roll up into a hollow tube each (wall, top, inner wall, foot back to the end), the back
 * wall and lid shut over them, the lid's side flaps come down outside the ends and its front comes down with
 * the tuck going in under the base. On Pacdora the side flaps' outer part stays in line with them, standing
 * out past the base, so it does here.
 *
 * Length × width × height are crease to crease on the lid. Every size on the file is one of L, W, H give or take
 * a board; the tube's width, the tuck and the side flaps' outer part are H (52) on it, which is taken as the rule.
 */

/** The order of the 3D, as Pacdora's slider shows it. */
export const INSERT_TUCK_MOTION = {
    endWall: [0, 0.1],
    endTop: [0.05, 0.16],
    endInner: [0.1, 0.22],
    endFoot: [0.16, 0.28],
    back: [0.28, 0.44],
    lid: [0.28, 0.44],
    sides: [0.44, 0.62],
    front: [0.78, 0.9],
    tuck: [0.86, 1],
} as const;

const stage = (s: readonly [number, number]) => [s[0], s[1]] as [number, number];

export function insertTuckPanels(input: BoxParams): Panel[] {
    const params = tuck310190Input(input);
    const measured = measuredInsert(params);
    const { L, W, D: H, t } = dims(params);
    const M = INSERT_TUCK_MOTION;
    const X0 = 4 * H - 4 * t;
    const [lid0, lid1] = [X0 - t, X0 - t + L];
    const yFront = H;
    const yLid = yFront + H + t;
    const yBack = yLid + W;
    const yBase = yBack + H;
    const yEnd = yBase + W - t;

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(X0, yBase, L - 2 * t, W - t), foldAngle: 0, side: 'outside' },
        { id: 'back', name: 'Back', polygon: rect(X0, yBack, L - 2 * t, H), hinge: hinge(pt(X0, yBase), pt(X0 + L - 2 * t, yBase)), parentId: 'base', foldAngle: 90, foldStage: stage(M.back), side: 'outside' },
        { id: 'lid', name: 'Lid', polygon: rect(lid0, yLid, L, W), hinge: hinge(pt(X0, yBack), pt(X0 + L - 2 * t, yBack)), parentId: 'back', foldAngle: 90, foldStage: stage(M.lid), side: 'outside' },
        { id: 'front', name: 'Front', polygon: rect(lid0, yFront, L, H + t), hinge: hinge(pt(lid0, yLid), pt(lid1, yLid)), parentId: 'lid', foldAngle: 90, foldStage: stage(M.front), side: 'outside' },
        { id: 'tuck', name: 'Tuck', polygon: [pt(lid0, yFront), pt(lid0 + H, 0), pt(lid1 - H, 0), pt(lid1, yFront)], hinge: hinge(pt(lid0, yFront), pt(lid1, yFront)), parentId: 'front', foldAngle: 90, foldStage: stage(M.tuck), side: 'outside' },
    ];

    if (measured) {
        // Split the lid and base at the ends of their shorter scores.
        // Otherwise the 3D renderer treats the whole joined edge as cut.
        const x1 = X0 + L - 2 * t;
        panels[0].polygon = [
            pt(X0, yBase), pt(x1, yBase), pt(x1, yBase + t), pt(x1, yEnd), pt(X0, yEnd), pt(X0, yBase + t),
        ];
        panels[2].polygon = [
            pt(lid0, yLid), pt(lid1, yLid), pt(lid1, yLid + t), pt(lid1, yBack),
            pt(x1, yBack), pt(X0, yBack), pt(lid0, yBack), pt(lid0, yLid + t),
        ];
    }

    for (const [s, sx, x0, lx] of [
        ['left', -1, X0, lid0],
        ['right', 1, X0 + L - 2 * t, lid1],
    ] as const) {
        // The base's end: wall, top, inner wall and foot, rolled into a tube inside the end.
        const widths = [H - t, H, H - 2 * t, H - t];
        const names = ['wall', 'top', 'inner', 'foot'] as const;
        // On the 1.5 mm preset, rolling from the outer wall first sends
        // both feet through the base. Curl each foot before raising the wall.
        const stages = measured
            ? [[.135, .28], [.085, .24], [.045, .17], [0, .085]] as const
            : [M.endWall, M.endTop, M.endInner, M.endFoot];
        let x = x0;
        names.forEach((name, i) => {
            const next = x + sx * widths[i];
            panels.push({
                id: `end-${s}-${name}`,
                name: 'End',
                polygon: rect(Math.min(x, next), yBase + t, widths[i], yEnd - yBase - t),
                hinge: hinge(pt(x, yBase + t), pt(x, yEnd)),
                parentId: i ? `end-${s}-${names[i - 1]}` : 'base',
                foldAngle: 90,
                foldStage: stage(stages[i]),
                side: 'outside',
            });
            x = next;
        });

        // The lid's side flap: down outside the end, and its outer part (cut in at 45° by the front) in line with it.
        const [a, b] = [lx + sx * (H + t), lx + sx * (2 * H + t)];
        panels.push(
            { id: `side-${s}`, name: 'Side Flap', polygon: rect(Math.min(lx, a), yLid + t, H + t, W - t), hinge: hinge(pt(lx, yLid + t), pt(lx, yBack)), parentId: 'lid', foldAngle: 90, foldStage: stage(M.sides), side: 'outside' },
            { id: `side-${s}-flap`, name: 'Side Flap', polygon: [pt(a, yBack), pt(b, yBack), pt(b, yLid + t + H), pt(a, yLid + t)], hinge: hinge(pt(a, yLid + t), pt(a, yBack)), parentId: `side-${s}`, foldAngle: 0, side: 'outside' },
        );
    }
    return panels;
}

export function generateInsertTuck(input: BoxParams): DielineResult {
    const params = tuck310190Input(input);
    const stock = tuck310190Stock(params);
    const { L, W, D, t } = dims(params);
    const size = (d: number) => ({ length: round(L + d * t), width: round(W + d * t), depth: round(D + d * t) });
    const sheet = buildDielineResult(insertTuckPanels(params), {
        bleed: stock?.bleedMm ?? 5,
        sizes: { inner: size(-2), knife: size(0), outer: size(0), foldOffset: round(t) },
    });
    return stock ? { ...sheet, dxfBleed: true } : sheet;
}
