import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { fingerLidGrowth } from '../flapSpecs';
import { bounds, round, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';
import { moved, rollTray } from './roll-lid-base';

/** Both trays, the base left of the lid. `finger` 0 leaves the lid's finger holes out. */
function trays(params: BoxParams, finger: number): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const grow = fingerLidGrowth(t, f.shoulder, f.foldOffset);
    const shared = { t, shoulder: f.shoulder, slot: f.slot, slotDepth: f.slotDepth, radius: f.slotRadius, offset: f.foldOffset };
    const base = rollTray('base', { length: L, width: W, height: D, corner: f.cornerFlap, end: f.endFlap, tab: f.tab }, shared);
    const lid = rollTray('lid', { length: L + grow, width: W + grow, height: D + 2 * t, corner: f.lidCornerFlap, end: f.lidEndFlap, tab: f.lidTab }, { ...shared, finger });
    const [a, b] = [base, lid].map((g) => bounds(g.map((p) => p.polygon)));
    return [...base, ...moved(lid, a.maxX + f.partGap - b.minX)];
}

/**
 * Box with lid and finger holes (Pacdora 160161, from its 361 × 261 × 52 mm sheet in 1.5 mm E-flute): the two
 * trays with rolled double walls of the board game box, with a finger hole through the top of the lid's short
 * walls. Sized crease to crease; its allowances are its own (docs/pacdora-reverse-engineering/finger-lid-160161.md).
 */
export function generateFingerLidBase(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const panels = trays(params, f.thumbRadius);
    // The bleed goes round the sheet, not into the holes.
    const b = bounds(panels.map((p) => p.polygon));
    const whole = new Map(trays(params, 0).map((p) => [p.id, translate(p.polygon, -b.minX, -b.minY)]));
    const grow = fingerLidGrowth(t, f.shoulder, f.foldOffset);
    const wall = 2 * (t - f.foldOffset);
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    return buildDielineResult(panels, {
        parts: ['lid', 'base'],
        combinedSheet: true,
        bleed: f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        bleedPolygon: (p) => whole.get(p.id) ?? p.polygon,
        sizes: {
            inner: size(L - 2 * f.shoulder - wall, W - 2 * f.shoulder - wall, D - 2 * f.foldOffset),
            knife: size(L, W, D),
            outer: size(L + grow + wall, W + grow + wall, D + 2 * t + wall),
            foldOffset: round(f.foldOffset),
        },
    });
}
