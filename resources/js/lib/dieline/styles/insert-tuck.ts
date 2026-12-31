import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { measuredInsert } from './insertEditorPresets';
import { dims, hinge } from './parts';
import { tuck310190Caliper, tuck310190Input } from './tuck310190Profile';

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

    // Pacdora 310190: pointed flaps at small sizes, flat at large
    // (scratch inspection 2026-12-31). The tuck's 45° mitres meet at
    // an apex when L < 2H instead of crossing into a reversed flat
    // edge; at L >= 2H the flat edge is L - 2H wide, as captured.
    const tuckInset = Math.min(H, L / 2);
    const tuckPolygon = tuckInset < H
        ? [pt(lid0, yFront), pt((lid0 + lid1) / 2, yFront - tuckInset), pt(lid1, yFront)]
        : [pt(lid0, yFront), pt(lid0 + H, 0), pt(lid1 - H, 0), pt(lid1, yFront)];
    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(X0, yBase, L - 2 * t, W - t), foldAngle: 0, side: 'outside' },
        { id: 'back', name: 'Back', polygon: rect(X0, yBack, L - 2 * t, H), hinge: hinge(pt(X0, yBase), pt(X0 + L - 2 * t, yBase)), parentId: 'base', foldAngle: 90, foldStage: stage(M.back), side: 'outside' },
        { id: 'lid', name: 'Lid', polygon: rect(lid0, yLid, L, W), hinge: hinge(pt(X0, yBack), pt(X0 + L - 2 * t, yBack)), parentId: 'back', foldAngle: 90, foldStage: stage(M.lid), side: 'outside' },
        { id: 'front', name: 'Front', polygon: rect(lid0, yFront, L, H + t), hinge: hinge(pt(lid0, yLid), pt(lid1, yLid)), parentId: 'lid', foldAngle: 90, foldStage: stage(M.front), side: 'outside' },
        { id: 'tuck', name: 'Tuck', polygon: tuckPolygon, hinge: hinge(pt(lid0, yFront), pt(lid1, yFront)), parentId: 'front', foldAngle: 90, foldStage: stage(M.tuck), side: 'outside' },
    ];

    {
        // Split the lid and base at the ends of their shorter scores, at
        // every size and caliper, as the captured faces do. Otherwise the
        // 3D renderer treats the whole joined edge as cut. The outline is
        // unchanged: the extra vertices are collinear with the cut.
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
        // Same pointed rule: when the hinge length W - t is under H the
        // 45° cut meets the back edge at an apex W - t out, instead of
        // crossing it into a reversed outer edge.
        const [a, b] = [lx + sx * (H + t), lx + sx * (2 * H + t)];
        const outerFlap = W - t < H
            ? [pt(a, yBack), pt(a + sx * (W - t), yBack), pt(a, yLid + t)]
            : [pt(a, yBack), pt(b, yBack), pt(b, yLid + t + H), pt(a, yLid + t)];
        panels.push(
            { id: `side-${s}`, name: 'Side Flap', polygon: rect(Math.min(lx, a), yLid + t, H + t, W - t), hinge: hinge(pt(lx, yLid + t), pt(lx, yBack)), parentId: 'lid', foldAngle: 90, foldStage: stage(M.sides), side: 'outside' },
            { id: `side-${s}-flap`, name: 'Side Flap', polygon: outerFlap, hinge: hinge(pt(a, yLid + t), pt(a, yBack)), parentId: `side-${s}`, foldAngle: 0, side: 'outside' },
        );
    }
    return panels;
}

export function generateInsertTuck(input: BoxParams): DielineResult {
    const params = tuck310190Input(input);
    const { L, W, D, t } = dims(params);
    const size = (d: number) => ({ length: round(L + d * t), width: round(W + d * t), depth: round(D + d * t) });
    // Pacdora 310190 re-inspection 2026-12-31: bleed 5 mm per side
    // (measured, restoring the captured value; the earlier ~3 reading
    // was wrong), no safe line. A bleed the customer set wins.
    // Overall is the generic L + 8H - 10t by 2W + 3H while the tuck
    // is flat (L >= 2H); custom thickness moves X only, Y fixed.
    const set = params.flapSizes?.bleed;
    const bleed = set !== undefined && Number.isFinite(set) ? toMm(set, input.unit) : 5;
    const sheet = buildDielineResult(insertTuckPanels(params), {
        bleed,
        sizes: { inner: size(-2), knife: size(0), outer: size(0), foldOffset: round(t) },
    });
    // The bleed outline exports at the preset at any caliper the menu
    // allows (custom corrugated to 15 mm included), not only at a
    // captured stock caliper.
    // No safe line on Pacdora 310190 in any inspected state.
    return tuck310190Caliper(params) !== undefined ? { ...sheet, safePath: '', dxfBleed: true } : { ...sheet, safePath: '' };
}
