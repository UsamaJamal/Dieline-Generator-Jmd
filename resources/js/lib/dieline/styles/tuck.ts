import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { bottomPanels, slot, withWindow } from './options';
import {
    clamp,
    dims,
    flap,
    hinge,
    LEFT,
    pacdoraDustFlap,
    pacdoraLidPolygon,
    pacdoraTuckFlap,
    TUCK_DROP,
    TUCK_INSET,
    TUCK_NICK,
    tuckShoulderSlits,
    UP,
} from './parts';

/**
 * Tuck end cartons (folding boxboard). Inside size: length (front panel width),
 * width (side panel width) and depth (height). Layout, origin at the back panel's top-left:
 *
 *            [top tuck]
 *            [top lid ] [dust]            [dust]
 *    [glue]  [  back  ] [side 1] [ front ] [side 2]
 *            [bot lid*]  [dust]  [bot lid*] [dust]
 *
 * Reverse tuck: top lid on the back, bottom lid on the front.
 * Straight tuck: both lids on the back.
 *
 * Options: `bottom` swaps the tuck bottom for a snap lock or auto lock bottom; `hangTab`
 * grows a two-ply hang tab with a euro slot out of the back panel (the top lid moves to the
 * front); `window` cuts a window in the front panel.
 */
export function tuckEndPanels(params: BoxParams, mode: 'reverse' | 'straight'): Panel[] {
    const { L, W, D } = dims(params);
    const t = dims(params).t;
    const options = params.options ?? {};
    const bottom = options.bottom ?? 'tuck';
    const hang = !!options.hangTab;

    const glue = clamp(W * 0.3, 8, 14);
    const glueTaper = Math.min(glue * 0.25, D / 8);
    const tuck = Math.min(clamp(W * 0.35, 8, 25), D / 2);
    const tuckChamfer = tuck * 0.45;
    const shoulder = Math.min(6, L * 0.07);
    const dust = Math.min(L * 0.45, W * 0.9);
    const dustTaper = Math.min(dust * 0.3, W * 0.2);
    const tab = clamp(D * 0.3, 25, 50);

    const xBack = 0;
    const xSide1 = L;
    const xFront = L + W;
    const xSide2 = 2 * L + W;

    // Straight tuck (and hang-tab reverse tuck) places the top lid on the front panel, matching Pacdora.
    const topParent = hang || mode === 'straight' ? 'front' : 'back';
    const xTop = topParent === 'front' ? xFront : xBack;

    const back: Panel = {
        id: 'back',
        name: 'Back',
        polygon: rect(xBack, hang ? -tab : 0, L, hang ? D + tab : D),
        hinge: hinge(pt(xSide1, 0), pt(xSide1, D)),
        parentId: 'side-1',
        foldAngle: 90,
        side: 'outside',
    };
    if (hang) {
        const euroW = Math.min(L * 0.4, 32);
        back.holes = [slot(xBack + L / 2, -tab / 2, euroW, 8)];
    }

    const panels: Panel[] = [
        back,
        {
            id: 'side-1',
            name: 'Side 1',
            polygon: rect(xSide1, 0, W, D),
            hinge: hinge(pt(xFront, 0), pt(xFront, D)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(xFront, 0, L, D),
            foldAngle: 0,
            side: 'outside',
            ...(mode === 'straight' && bottom === 'tuck'
                ? { holes: [slot(xFront + L / 2, D - 2.2, Math.min(L * 0.18, 16), 2.2)] }
                : {}),
        },
        {
            id: 'side-2',
            name: 'Side 2',
            polygon: rect(xSide2, 0, W, D),
            hinge: hinge(pt(xSide2, 0), pt(xSide2, D)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
            hinge: hinge(pt(0, 0), pt(0, D)),
            parentId: 'back',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'top-lid',
            name: 'Top Lid',
            polygon: pacdoraLidPolygon(pt(xTop, 0), pt(xTop + L, 0), UP, W, shoulder, TUCK_DROP),
            hinge: hinge(pt(xTop, 0), pt(xTop + L, 0)),
            parentId: topParent,
            foldAngle: 90,
            side: 'outside',
            slits: tuckShoulderSlits(pt(xTop, -W), pt(xTop + L, -W), UP, shoulder, TUCK_DROP, TUCK_NICK),
        },
        {
            id: 'top-tuck',
            name: 'Top Tuck',
            polygon: pacdoraTuckFlap(pt(xTop, -W), pt(xTop + L, -W), UP, tuck, Math.min(11, tuck * 0.7), TUCK_INSET, shoulder, TUCK_DROP),
            hinge: hinge(pt(xTop + shoulder, -W + TUCK_DROP), pt(xTop + L - shoulder, -W + TUCK_DROP)),
            parentId: 'top-lid',
            foldAngle: 90,
            side: 'inside',
        },
    ];

    // Reverse tuck: the bottom lid is on the other long panel from the top lid; straight: the same one.
    const bottomOn = mode === 'reverse' ? (topParent === 'back' ? 'front' : 'back') : topParent;
    const walls = { back: xBack, side1: xSide1, front: xFront, side2: xSide2 };
    const bottoms = bottomPanels(bottom, walls, L, W, D, t, bottomOn);
    if (bottom === 'tuck') {
        // Keep the original panel order (lid, tuck, then dust flaps after the top ones).
        panels.push(...bottoms.filter((p) => !p.id.startsWith('bottom-dust')));
    }

    // Dust flaps on both side panels, top and bottom.
    for (const [sideId, x] of [
        ['side-1', xSide1],
        ['side-2', xSide2],
    ] as const) {
        const n = sideId.slice(-1);
        const lidAtA = (topParent === 'back' && n === '1') || (topParent === 'front' && n === '2');
        panels.push({
            id: `top-dust-${n}`,
            name: `Top Dust Flap ${n}`,
            polygon: pacdoraDustFlap(pt(x, 0), pt(x + W, 0), UP, dust, lidAtA, hang ? 1.5 : 0),
            hinge: hinge(pt(x, 0), pt(x + W, 0)),
            parentId: sideId,
            foldAngle: 92,
            side: 'inside',
        });
        if (bottom === 'tuck') panels.push(bottoms.find((p) => p.id === `bottom-dust-${n}`)!);
    }
    if (bottom !== 'tuck') panels.push(...bottoms);

    if (hang) {
        // Second ply of the hang tab, folded down behind the first and glued.
        const euroW = Math.min(L * 0.4, 32);
        panels.push({
            id: 'hang-tab',
            name: 'Hang Tab (inner ply)',
            polygon: rect(xBack, -2 * tab, L, tab),
            hinge: hinge(pt(xBack, -tab), pt(xBack + L, -tab)),
            parentId: 'back',
            foldAngle: 180,
            side: 'inside',
            holes: [slot(xBack + L / 2, -1.5 * tab, euroW, 8)],
        });
    }

    return withWindow(panels.map(withTiming(bottom, hang)), 'front', options.window);
}

/** When the bottom closes: after the tube is formed, before the top dust flaps (TUCK_STAGES in three/foldTree.ts). */
const BOTTOM_WINDOW: [number, number] = [0.45, 0.72];

/**
 * Fold timing for the panels the shared tuck stages (TUCK_STAGES) do not cover: the hang tab's
 * second ply is glued down at the factory while the sheet is still flat, and a self-locking
 * bottom closes inside BOTTOM_WINDOW. The snap lock's own order and stacking (SNAP_LOCK_MOTION)
 * are kept, just fitted into that window; the auto lock's side flaps close before its two
 * hooked flaps, which hook over them. With a hang tab the back wall carries on above the box, so
 * a top tuck bent square before its lid shuts would swing through it: there the tuck follows its
 * lid instead, curling in past square as it slides down the inside of the back wall.
 */
function withTiming(bottom: string, hang: boolean) {
    const [from, to] = BOTTOM_WINDOW;
    // SNAP_LOCK_MOTION runs from 0.3 (back flap) to 0.68 (lock tab).
    const fit = (v: number) => from + ((v - 0.3) / (0.68 - 0.3)) * (to - from);
    return (p: Panel): Panel => {
        if (p.id === 'hang-tab') return { ...p, foldStage: [0, 0.1], foldBiasDeg: -0.3 };
        if (hang && p.id === 'top-tuck') return { ...p, foldFollow: 'tuck', foldBiasDeg: 0.45 };
        if (p.id === 'top-tuck' || p.id === 'bottom-tuck') return { ...p, foldFollow: 'tuck-insert' };
        if (!p.id.startsWith('bottom-')) return p;
        if (bottom === 'snap-lock' && p.foldStage) return { ...p, foldStage: [fit(p.foldStage[0]), fit(p.foldStage[1])] };
        if (bottom === 'auto-lock') {
            const side = p.id.includes('side');
            return {
                ...p,
                foldStage: side ? [from, from + 0.15] : [to - 0.15, to],
                foldBiasDeg: side ? 0.5 : p.id === 'bottom-back' ? 0.2 : -0.2,
            };
        }
        return p;
    };
}

export function generateReverseTuck(params: BoxParams): DielineResult {
    return buildDielineResult(tuckEndPanels(params, 'reverse'));
}

export function generateStraightTuck(params: BoxParams): DielineResult {
    return buildDielineResult(tuckEndPanels(params, 'straight'));
}
