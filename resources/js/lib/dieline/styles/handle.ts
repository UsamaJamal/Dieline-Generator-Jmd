import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { bottomPanels, slot, withWindow } from './options';
import { chamferFlap, clamp, dims, flap, hinge, LEFT, UP } from './parts';

/** The four walls in a row with a glue flap on the back's left edge (as the tuck end cartons). */
export function wallRow(L: number, W: number, D: number): Panel[] {
    const glue = clamp(W * 0.3, 8, 15);
    const glueTaper = Math.min(glue * 0.6, D / 4);
    return [
        { id: 'back', name: 'Back', polygon: rect(0, 0, L, D), foldAngle: 0, side: 'outside' },
        {
            id: 'side-1',
            name: 'Side 1',
            polygon: rect(L, 0, W, D),
            hinge: hinge(pt(L, 0), pt(L, D)),
            parentId: 'back',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(L + W, 0, L, D),
            hinge: hinge(pt(L + W, 0), pt(L + W, D)),
            parentId: 'side-1',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'side-2',
            name: 'Side 2',
            polygon: rect(2 * L + W, 0, W, D),
            hinge: hinge(pt(2 * L + W, 0), pt(2 * L + W, D)),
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
    ];
}

export const WALLS = (L: number, W: number) => ({ back: 0, side1: L, front: L + W, side2: 2 * L + W });

type Motion = Pick<Panel, 'foldStage' | 'foldBiasDeg' | 'foldCurve' | 'foldFollow'>;

/**
 * Fold choreography shared by the cartons below, in the order hands erect them (as the tuck end
 * cartons in tuck.ts): the wall row closes into a tube around the glue flap, then the bottom
 * (side flaps in first, the long flaps over them), then the top closure given by `top`.
 */
function withMotion(panels: Panel[], top: Record<string, Motion>): Panel[] {
    const snapLock = panels.some((p) => p.id === 'bottom-front-tab');
    const motion = (id: string): Motion | undefined => {
        if (top[id]) {
            if (!snapLock) return top[id];
            // Keep top closures after the 25%–75% Pacdora snap-lock bottom completes.
            if (id === 'top-dust-1' || id === 'top-dust-2') return { ...top[id], foldStage: [0.75, 0.87] };
            if (id === 'lid-front' || id === 'lid-left' || id === 'lid-right') return { ...top[id], foldStage: [0.75, 0.88] };
            if (id === 'top-back' || id === 'top-front' || id === 'handle-back' || id === 'handle-front' || id === 'lid') {
                return { ...top[id], foldStage: [0.83, 0.99] };
            }
            return top[id];
        }
        switch (id) {
            case 'side-1':
                return { foldStage: snapLock ? [0, 0.17] : [0, 0.22] };
            case 'front':
                return { foldStage: snapLock ? [0.04, 0.21] : [0.05, 0.26] };
            case 'side-2':
                return { foldStage: snapLock ? [0.08, 0.25] : [0.1, 0.3] };
            case 'glue':
                return { foldStage: snapLock ? [0.08, 0.25] : [0.1, 0.3], foldBiasDeg: 0.4 };
            // Tuck bottom.
            case 'bottom-dust-1':
            case 'bottom-dust-2':
                return { foldStage: [0.28, 0.44], foldBiasDeg: 0.5 };
            case 'bottom-lid':
                return { foldStage: [0.4, 0.58], foldBiasDeg: -0.25 };
            case 'bottom-tuck':
                return { foldFollow: 'tuck', foldBiasDeg: 0.45 };
            // Auto lock: each side flap goes in, then the long flap whose glue tab lies on it comes
            // up under it (AUTO_LOCK_LAYERS in options.ts). (Snap lock flaps bring their own motion.)
            case 'bottom-side-1':
                return { foldStage: [0.3, 0.37] };
            case 'bottom-back':
            case 'bottom-back-glue-tab':
                return { foldStage: [0.37, 0.44] };
            case 'bottom-side-2':
                return { foldStage: [0.44, 0.51] };
            case 'bottom-front':
            case 'bottom-front-glue-tab':
                return { foldStage: [0.51, 0.58] };
        }
        return undefined;
    };
    // A snap lock bottom's flaps carry their own order and stacking (SNAP_LOCK_MOTION in options.ts).
    return panels.map((p) => (p.id.startsWith('bottom-') && p.foldStage !== undefined ? p : { ...p, ...motion(p.id) }));
}

/** Height of the handle panels above the top of the box (mm). */
export function handleHeight(L: number, W: number): number {
    return clamp(Math.min(W, L) * 0.45, 25, 60);
}

/** Rise of the gable roof above the walls: the roof slopes at 30°. */
export const gableRise = (W: number) => W / (2 * Math.sqrt(3));

/**
 * Gable box (roof top with a carry handle) and carry handle box (FEFCO 0217 family, flat top
 * with an upright handle). Both have the two long walls running up into handle panels that
 * meet back to back, with a handle hole through both.
 *   - gable: the long walls' top flaps form a 30° roof; the side walls end in gable triangles
 *   - carry-handle: the top flaps fold flat and meet in the middle over the side dust flaps
 * Options: `bottom` (default auto lock for gable, snap lock for the handle box), `window` in the front.
 */
export function handleBoxPanels(params: BoxParams, kind: 'gable' | 'carry-handle'): Panel[] {
    const { L, W, D, t } = dims(params);
    const options = params.options ?? {};
    const gable = kind === 'gable';
    const handle = handleHeight(L, W);
    const panels = wallRow(L, W, D);
    const x = WALLS(L, W);

    // Top flap from each long wall: a 30° roof (fold 60° from upright) or a flat top (90°).
    const roof = gable ? W / Math.sqrt(3) : W / 2;
    const roofFold = gable ? 60 : 90;
    const holeW = Math.min(clamp(L * 0.4, 30, 90), L - 16);
    const holeH = clamp(handle * 0.3, 10, 22);

    for (const id of ['back', 'front'] as const) {
        const x0 = id === 'back' ? x.back : x.front;
        panels.push(
            {
                id: `top-${id}`,
                name: `${gable ? 'Roof' : 'Top'} ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: rect(x0, -roof, L, roof),
                hinge: hinge(pt(x0, 0), pt(x0 + L, 0)),
                parentId: id,
                foldAngle: roofFold,
                side: 'outside',
            },
            {
                id: `handle-${id}`,
                name: `Handle ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: rect(x0, -roof - handle, L, handle),
                hinge: hinge(pt(x0, -roof), pt(x0 + L, -roof)),
                parentId: `top-${id}`,
                // Back up to upright: the two handles meet back to back.
                foldAngle: -roofFold,
                side: 'outside',
                ...(holeW >= 20 ? { holes: [slot(x0 + L / 2, -roof - handle * 0.6, holeW, holeH)] } : {}),
            },
        );
    }

    for (const n of ['1', '2'] as const) {
        const xs = n === '1' ? x.side1 : x.side2;
        if (gable) {
            // Side wall ends in a gable triangle under the roof.
            const side = panels.find((p) => p.id === `side-${n}`)!;
            side.polygon = [pt(xs, 0), pt(xs + W / 2, -gableRise(W)), pt(xs + W, 0), pt(xs + W, D), pt(xs, D)];
        } else {
            const dust = Math.min(L * 0.4, W * 0.9);
            panels.push({
                id: `top-dust-${n}`,
                name: `Top Dust Flap ${n}`,
                polygon: flap(pt(xs, 0), pt(xs + W, 0), UP, dust, Math.min(dust * 0.3, W * 0.2)),
                hinge: hinge(pt(xs, 0), pt(xs + W, 0)),
                parentId: `side-${n}`,
                foldAngle: 90,
                side: 'inside',
            });
        }
    }

    panels.push(...bottomPanels(options.bottom ?? (gable ? 'auto-lock' : 'snap-lock'), x, L, W, D, t, 'front'));

    // Top: on the handle box the dust flaps go in first; then both top panels close together, the
    // handle plies staying upright (handle angle = -top angle) until they meet back to back.
    const roofStage: [number, number] = [0.72, 0.96];
    const top: Record<string, Motion> = {
        'top-back': { foldStage: roofStage },
        'top-front': { foldStage: roofStage },
        'handle-back': { foldStage: roofStage },
        'handle-front': { foldStage: roofStage },
        'top-dust-1': { foldStage: [0.6, 0.76], foldBiasDeg: 0.5 },
        'top-dust-2': { foldStage: [0.6, 0.76], foldBiasDeg: 0.5 },
    };
    return withWindow(withMotion(panels, top), 'front', options.window);
}

export function generateGable(params: BoxParams): DielineResult {
    return buildDielineResult(handleBoxPanels(params, 'gable'));
}

export function generateCarryHandle(params: BoxParams): DielineResult {
    return buildDielineResult(handleBoxPanels(params, 'carry-handle'));
}

/**
 * Flip top box: a one-piece carton whose lid is hinged on the back wall and closes over the
 * outside of the front and side walls with three lips (a board thickness of clearance).
 * Options: `bottom` (default snap lock), `window` in the lid.
 */
export function flipTopPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const options = params.options ?? {};
    const c = t;
    const lip = Math.min(clamp(D * 0.3, 12, 40), D * 0.6);
    const lidTop = -W - c;
    const panels = wallRow(L, W, D);

    panels.push(
        {
            id: 'lid',
            name: 'Lid',
            polygon: rect(-c, lidTop, L + 2 * c, W + c),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'back',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'lid-front',
            name: 'Lid Front Lip',
            polygon: chamferFlap(pt(-c, lidTop), pt(L + c, lidTop), UP, lip, lip * 0.3),
            hinge: hinge(pt(-c, lidTop), pt(L + c, lidTop)),
            parentId: 'lid',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'lid-left',
            name: 'Lid Left Lip',
            polygon: flap(pt(-c, lidTop), pt(-c, 0), LEFT, lip, lip * 0.3, lip * 0.6),
            hinge: hinge(pt(-c, lidTop), pt(-c, 0)),
            parentId: 'lid',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'lid-right',
            name: 'Lid Right Lip',
            polygon: flap(pt(L + c, lidTop), pt(L + c, 0), { x: 1, y: 0 }, lip, lip * 0.3, lip * 0.6),
            hinge: hinge(pt(L + c, lidTop), pt(L + c, 0)),
            parentId: 'lid',
            foldAngle: 90,
            side: 'outside',
        },
    );

    panels.push(...bottomPanels(options.bottom ?? 'snap-lock', WALLS(L, W), L, W, D, t, 'front'));

    // The lips are turned down first, then the lid swings shut with them outside the walls.
    const lipStage: [number, number] = [0.62, 0.8];
    const top: Record<string, Motion> = {
        'lid-front': { foldStage: lipStage },
        'lid-left': { foldStage: lipStage },
        'lid-right': { foldStage: lipStage },
        lid: { foldStage: [0.72, 0.98] },
    };
    return withWindow(withMotion(panels, top), 'lid', options.window);
}

export function generateFlipTop(params: BoxParams): DielineResult {
    return buildDielineResult(flipTopPanels(params));
}
