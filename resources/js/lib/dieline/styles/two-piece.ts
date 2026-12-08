import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { bounds, pt, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims } from './parts';
import { trayPanels } from './trays';

/** Moves panels by (dx, dy), prefixes their ids and tags them with a part. */
function asPart(panels: Panel[], part: NonNullable<Panel['part']>, prefix: string, dx: number, dy: number): Panel[] {
    const id = (s: string) => `${prefix}${s}`;
    const move = (p: { x: number; y: number }) => pt(p.x + dx, p.y + dy);
    return panels.map((p) => ({
        ...p,
        id: id(p.id),
        name: `${part[0].toUpperCase()}${part.slice(1)} ${p.name}`,
        parentId: p.parentId ? id(p.parentId) : undefined,
        polygon: translate(p.polygon, dx, dy),
        hinge: p.hinge ? { a: move(p.hinge.a), b: move(p.hinge.b) } : undefined,
        ...(p.holes ? { holes: p.holes.map((h) => translate(h, dx, dy)) } : {}),
        part,
    }));
}

const GAP = 10;

/**
 * Folding lid & base (telescope, FEFCO 0300 family): two trays on one sheet. The lid is a
 * board thickness + 0.5 mm bigger on every side so it slides over the base, and covers the
 * top part of the base walls. Option: `window` in the lid top.
 */
export function lidBasePanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const c = t + 0.5;
    const lidDepth = Math.min(clamp(D * 0.4, 15, 60), D);
    const base = asPart(trayPanels(L, W, D), 'base', '', 0, 0);
    const baseBox = bounds(base.map((p) => p.polygon));
    const lid = asPart(trayPanels(L + 2 * c, W + 2 * c, lidDepth), 'lid', 'lid-', baseBox.maxX + GAP + lidDepth, 0);
    return withWindow([...base, ...lid], 'lid-base', params.options?.window);
}

export function generateLidBase(params: BoxParams): DielineResult {
    return buildDielineResult(lidBasePanels(params), { parts: ['base', 'lid'] });
}
