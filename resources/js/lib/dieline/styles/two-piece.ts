import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { bounds, pt, rect, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, withWindow } from './options';
import { clamp, dims, flap, hinge, RIGHT } from './parts';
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

/**
 * Folding drawer box: a sleeve (tube open at both ends, cross-section length × depth, as long
 * as the width) and a tray that slides inside it, with a finger hole in its front wall.
 * Option: `window` in the sleeve top.
 */
export function drawerPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const c = t + 0.5;
    const glue = clamp(L * 0.12, 8, 15);
    const glueTaper = Math.min(glue * 0.6, W / 4);

    const sleeve: Panel[] = [
        { id: 'bottom', name: 'Bottom', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'side-right',
            name: 'Side Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'bottom',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'top',
            name: 'Top',
            polygon: rect(L + D, 0, L, W),
            hinge: hinge(pt(L + D, 0), pt(L + D, W)),
            parentId: 'side-right',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'side-left',
            name: 'Side Left',
            polygon: rect(2 * L + D, 0, D, W),
            hinge: hinge(pt(2 * L + D, 0), pt(2 * L + D, W)),
            parentId: 'top',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: flap(pt(2 * L + 2 * D, 0), pt(2 * L + 2 * D, W), RIGHT, glue, glueTaper),
            hinge: hinge(pt(2 * L + 2 * D, 0), pt(2 * L + 2 * D, W)),
            parentId: 'side-left',
            foldAngle: 90,
            side: 'inside',
        },
    ];

    // Drawer: slightly smaller than the sleeve inside, laid out under the sleeve.
    const dl = L - 2 * c;
    const dw = W - c;
    const dd = D - c;
    const tray = trayPanels(dl, dw, dd).map((p) => {
        if (p.id !== 'front') return p;
        const r = Math.min(10, dd * 0.25, dl * 0.15);
        return { ...p, holes: [circle(dl / 2, dw + dd - Math.max(r + 3, dd * 0.4), r)] };
    });
    const drawer = asPart(tray, 'drawer', 'drawer-', D, W + GAP + dd);

    return withWindow([...asPart(sleeve, 'sleeve', 'sleeve-', 0, 0), ...drawer], 'sleeve-top', params.options?.window);
}

export function generateDrawer(params: BoxParams): DielineResult {
    return buildDielineResult(drawerPanels(params), { parts: ['sleeve', 'drawer'] });
}
