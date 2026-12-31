import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { withWindow } from './options';
import { askedBoard } from '../drawnBoard';
import { backOpen106010Caliper, backOpen106010TabReach } from './backOpen106010Flaps';
import { guideTuckInsertion, tuckEndPanels } from './tuck';

/**
 * Pacdora 106010 "Back open boxes auto lock bottom" (cartridge).
 * First built from Pacdora's DXFs (2026-12-24: 120.6 x 60.6 x 161.6 mm on 350g white, sheet 377.9 x 284.75; two more
 * sizes and four flutes), since 30 December 2026 drawn by the rules of backOpen106010Flaps.ts, checked against
 * Pacdora's own answers at 123 sizes and boards (knife-106010.test.ts).
 *
 * The lid is hinged on the FRONT panel so the tuck goes in at the back; the dust flaps mirror each other about it.
 * Unlike 105014 there is no front lock tab and no slot in the tuck. Greyed on Pacdora: corrugated C, BE, A and
 * multiwall; N, F, E, B and Custom enabled. Bleed: 3 mm on paperboard/art/kraft, 5 mm on corrugated.
 */
export function backOpen106010Bleed(params: BoxParams): number {
    if (params.flapSizes?.bleed !== undefined) return resolveFlaps(params).bleed;
    return params.measuredEditorStock?.startsWith('corrugated-') ? 5 : 3;
}

const DEG = Math.PI / 180;
const near = (v: number) => Math.round(v + 1e-6);
/** Straight pieces of a round: never more than 0.012 mm off it, with a corner at each middle. */
const pieces = (r: number, turn: number) => 2 * Math.max(1, Math.ceil(Math.abs(turn) / (4 * Math.acos(Math.max(0, 1 - 0.012 / Math.max(r, 0.012))))));
/** Round points on the sheet (y down); angles run from the right, then down, in radians. */
const arc = (x: number, y: number, r: number, from: number, to: number): Pt[] => (r > 1e-6 ? arcPoints(pt(x, y), r, from, to, pieces(r, to - from)) : [pt(x, y)]);

/** The corner at `b` between `a` and `c`, rounded: the points from where the round starts to where it ends. */
function rounded(a: Pt, b: Pt, c: Pt, r: number): Pt[] {
    const u = Math.atan2(a.y - b.y, a.x - b.x), v = Math.atan2(c.y - b.y, c.x - b.x);
    let open = v - u;
    if (open > Math.PI) open -= 2 * Math.PI;
    if (open < -Math.PI) open += 2 * Math.PI;
    const half = Math.abs(open) / 2;
    if (r <= 1e-6 || Math.PI / 2 - half < 1e-6) return [b];
    const reach = r / Math.sin(half), mid = u + open / 2, turn = Math.PI - Math.abs(open);
    const from = u - (Math.sign(open) * Math.PI) / 2;
    return arc(b.x + reach * Math.cos(mid), b.y + reach * Math.sin(mid), r, from, from - Math.sign(open) * turn);
}

/** Every panel's outline and crease as Pacdora draws them; y = 0 is the lid's crease, x = 0 the glue flap's edge. */
function sheetPanels(params: BoxParams): Record<string, Partial<Panel>> {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params), b = backOpen106010Caliper(t);
    // Asked for a flute on a size too small for one, Pacdora draws 0.5 mm card with the whole of it beside the dust flap.
    const dustGap = askedBoard(params) > t && t < 0.51 && params.flapSizes?.dustGap === undefined ? t : f.dustGap;
    const x0 = f.glue, x1 = x0 + L, x2 = x1 + W, x3 = x2 + L, x4 = x3 + W - b.trim;
    const top = f.dustOffset, end = D - (b.relief - b.reliefDrop), half = D + W / 2;
    const meet = Math.atan2(b.reliefDrop, b.gap);
    // The two halves of the round cut over a wall's bottom corner.
    const right = (x: number) => arc(x, D + b.reliefDrop, b.relief, -Math.PI / 2, meet - Math.PI);
    const left = (x: number) => arc(x, D + b.reliefDrop, b.relief, -meet, -Math.PI / 2);
    const out: Record<string, Partial<Panel>> = {};

    // The dust flaps' lid corner, for the flap left of the lid; the other one mirrors it.
    const lidFoot = pt(-f.dustLidGap, top - f.dustLidFoot), r = f.dustRelief;
    let corner = [pt(0, 0)], from = 0, slit = 0;
    if (r > top + 1e-6) {
        const away = Math.hypot(lidFoot.x + r, lidFoot.y);
        const touch = Math.atan2(lidFoot.y, lidFoot.x + r) + 2 * Math.PI - Math.acos(Math.min(1, r / away));
        const cross = Math.PI - Math.asin(top / r);
        const all = [arc(-r, 0, r, touch, cross), arc(-r, 0, r, cross, 0)];
        corner = all[1];
        from = corner[0].x;
        slit = from - all[0][0].x;
        out.root = { polygon: all[0] };
    } 
    const root = out.root?.polygon ?? [pt(from, top)];
    delete out.root;

    // Walls and glue flap.
    out.back = { polygon: [pt(x0, top), pt(x1, top), ...right(x1), ...left(x0)], hinge: hinge(pt(x1, top), pt(x1, end)) };
    out['side-1'] = { polygon: [pt(x1, top), ...(top > 1e-6 ? corner.map((q) => pt(x2 + q.x, q.y)) : [pt(x2, 0)]), ...right(x2), ...left(x1)], hinge: hinge(pt(x2, 0), pt(x2, end)) };
    out.front = { polygon: [pt(x2, 0), pt(x3, 0), ...right(x3), ...left(x2)] };
    out['side-2'] = { polygon: [...(top > 1e-6 ? corner.map((q) => pt(x3 - q.x, q.y)).reverse() : [pt(x3, 0)]), pt(x4, top), pt(x4, D), ...left(x3)], hinge: hinge(pt(x3, 0), pt(x3, end)) };
    const foot = Math.max(f.glue, near((4 * f.glue) / 3)), lean = f.glue * Math.tan(f.glueAngle * DEG);
    out.glue = {
        polygon: [pt(x0, top), pt(0, top + lean), ...arc(foot, end - Math.sqrt(foot * foot - (foot - f.glue) ** 2), foot, Math.PI, Math.PI / 2 + Math.asin((foot - f.glue) / foot))],
        hinge: hinge(pt(x0, top), pt(x0, end)),
    };

    // Lid and tuck: a lock cut each side, its end rounded and run on into the lid.
    const crease = f.lockOffset - W, lock = f.lock, cr = Math.min(f.lockRadius, lock, f.lockOffset + f.lockNotch);
    const cutLeft = arc(x2 + lock - cr, cr - W, cr, -Math.PI / 2, 0), cutRight = arc(x3 - lock + cr, cr - W, cr, -Math.PI, -Math.PI / 2);
    // The slit starts where the round ends, if that is not past the crease already.
    const onCrease = (points: Pt[]) => points.filter((q) => q.y < crease - 1e-9);
    out['top-lid'] = {
        polygon: [pt(x2, 0), pt(x2, -W), ...onCrease(cutLeft), pt(x2 + lock, crease), pt(x3 - lock, crease), ...onCrease(cutRight), pt(x3, -W), pt(x3, 0)],
        hinge: hinge(pt(x2, 0), pt(x3, 0)),
        slits: [x2 + lock, x3 - lock].map((x) => ({ a: pt(x, Math.min(crease, cr - W)), b: pt(x, crease + f.lockNotch) })),
    };
    const tip = crease - f.tuck, shift = Math.tan(f.tuckAngle * DEG) * (f.tuck - f.lockOffset);
    const [l, m] = [x2 + f.tuckGap, x3 - f.tuckGap];
    out['top-tuck'] = {
        polygon: [
            pt(l, -W), ...rounded(pt(l, -W), pt(l + shift, tip), pt(m - shift, tip), f.tuckRadius),
            ...rounded(pt(l + shift, tip), pt(m - shift, tip), pt(m, -W), f.tuckRadius), pt(m, -W),
            ...onCrease(cutRight).reverse(), pt(x3 - lock, crease), pt(x2 + lock, crease), ...onCrease(cutLeft).reverse(),
        ],
        hinge: hinge(pt(x2 + lock, crease), pt(x3 - lock, crease)),
    };

    // Dust flaps, drawn for the one left of the lid from its wall's outer corner; that corner is a board further in there.
    const dust = (outer: number, gap: number, wall: number, sign: 1 | -1) => {
        const at = (x: number, y: number) => pt(wall + sign * x, y);
        const side = outer + gap, shoulder = top - f.dustFoot, slope = shoulder - f.dustShoulderHeight, tall = top - f.dust;
        const a = at(side + f.dustShoulderWidth, slope), c = at(-f.dustLidTop, tall);
        const peak = at(side + f.dustShoulderWidth + Math.max(0, slope - tall) * Math.tan(f.dustAngle * DEG), tall);
        const start = gap ? side + slit : outer;
        return {
            polygon: [at(side, top), at(side, shoulder), a, ...rounded(a, peak, c, f.dustRadius), c, at(lidFoot.x, lidFoot.y), ...root.map((q) => at(q.x, q.y))],
            hinge: hinge(at(start, top), at(from, top)),
            // Pacdora draws nothing on the bit of the flap's foot before its crease.
            ...(gap && slit > 1e-6 ? { bends: [{ a: at(side, top), b: at(start, top) }] } : {}),
        };
    };
    out['top-dust-1'] = dust(x1 - x2, dustGap, x2, 1);
    out['top-dust-2'] = dust(x3 - x4, 0, x3, -1);

    // Auto lock bottom.
    const gap = f.autoGap, notch = f.autoRelief * Math.SQRT1_2, board = (t * Math.SQRT1_2) / 2, bottom = half + f.autoHook;
    const inSide = Math.tan(f.autoSideAngle * DEG) * (W / 2), slant = Math.tan(f.autoAngle * DEG);
    const flank = (id: string, l: number, m: number) => {
        out[id] = { polygon: [pt(l, D), pt(m, D), pt(m - W / 2, half), pt(l + inSide, half)], hinge: hinge(pt(l, D), pt(m, D)) };
    };
    flank('bottom-side-1', x1 + gap, x2 - gap);
    flank('bottom-side-2', x3 + gap, x4);
    const main = (id: string, l: number, m: number) => {
        const side = (y: number) => pt(l + b.relief + slant * (y - D - b.reliefDrop), y), mid = l + L / 2;
        const relief = pt(m - gap - notch, D + notch), tab = pt(relief.x + board, relief.y + board), fold = pt(tab.x - (half - tab.y), half);
        const edge = Math.max(tab.x, m - f.autoTabGap), hook = f.autoHook, reach = backOpen106010TabReach(W, t, hook, f.autoTabGap), tuckIn = pt(mid, half + f.autoStep), low = pt(mid - (hook - f.autoStep), bottom);
        out[id] = {
            polygon: [pt(l + gap, D), ...arc(l, D + b.reliefDrop, b.relief, -meet, 0).filter((q) => q.x > l + gap + 1e-6), side(half), pt(mid, half), fold, tab, relief, pt(m - gap, D)],
            hinge: hinge(pt(l + gap, D), pt(m - gap, D)),
        };
        out[`${id}-hook`] = {
            polygon: [side(half), pt(mid, half), ...rounded(pt(mid, half), tuckIn, low, f.autoRadius), low, side(bottom)],
            hinge: hinge(side(half), pt(mid, half)),
        };
        out[`${id}-glue-tab`] = {
            polygon: [tab, pt(edge, tab.y + edge - tab.x), ...rounded(pt(edge, half), pt(edge, half + reach), pt(mid, half + reach), f.autoTabRadius), pt(fold.x + reach, half + reach), fold],
            hinge: hinge(tab, fold),
        };
    };
    main('bottom-back', x0, x1);
    main('bottom-front', x2, x3);
    return out;
}

/** The fold tree, its angles and timing, with the outlines Pacdora draws. */
function backOpenPanels(params: BoxParams): Panel[] {
    const net: BoxParams = { ...params, options: { ...params.options, bottom: 'auto-lock', hangTab: false }, flapSizes: undefined };
    const shapes = sheetPanels(params);
    return tuckEndPanels(net, 'straight').map((panel) => {
        const { polygon: _polygon, hinge: _hinge, slits: _slits, bends: _bends, ...rest } = panel;
        return { ...rest, ...shapes[panel.id] } as Panel;
    });
}

export function generateBackOpen106010(params: BoxParams): DielineResult {
    const panels = withWindow(backOpenPanels(params), 'front', params.options?.window);
    guideTuckInsertion(panels, dims(params).W);
    const bleed = backOpen106010Bleed(params);
    // Pacdora's DXF bleed wraps the whole cut outline, glue flap included.
    const result = buildDielineResult(panels, { bleed, tidyBleed: true, bleedIncludesGlue: true });
    return { ...result, bleedPath: bleed > 0 ? result.bleedPath : '', dxfBleed: bleed > 0 };
}
