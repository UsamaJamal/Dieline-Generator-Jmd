import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { bottomPanels, roundedRect, slot, withWindow } from './options';
import { chamferFlap, clamp, dims, flap, hinge, LEFT, UP } from './parts';

/** Sample points along a circular arc (angles in radians, 2D dieline y-down). */
function arcPts(cx: number, cy: number, r: number, startAngle: number, endAngle: number, steps = 6) {
    const out = [];
    for (let i = 0; i <= steps; i++) {
        const a = startAngle + ((endAngle - startAngle) * i) / steps;
        out.push(pt(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
    return out;
}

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
    const handle = gable ? Math.max(20, W / 2) : handleHeight(L, W);
    const panels = wallRow(L, W, D);
    const x = WALLS(L, W);

    if (gable) {
        const glue = clamp(W * 0.3, 12, 45);
        const glueTaper = Math.min(glue * Math.tan((15 * Math.PI) / 180), D / 4);
        const gluePanel = panels.find((p) => p.id === 'glue')!;
        gluePanel.polygon = flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper);
    }

    // Top flap from each long wall: a 30° roof (fold 60° from upright) or a flat top (90°).
    const roof = gable ? W / Math.sqrt(3) : W / 2;
    const roofFold = gable ? 60 : 90;
    const roofInset = gable ? Math.min(W / 6, L * 0.12) : 0;
    const holeW = Math.min(clamp(L * 0.4, 30, 90), L - 16);
    const holeH = clamp(handle * 0.3, 10, 22);

    for (const id of ['back', 'front'] as const) {
        const x0 = id === 'back' ? x.back : x.front;
        const hx0 = x0 + roofInset;
        const hx1 = x0 + L - roofInset;
        const hw = hx1 - hx0;

        let handlePoly = rect(hx0, -roof - handle, hw, handle);
        let handleHoles = holeW >= 20 ? [slot(x0 + L / 2, -roof - handle * 0.6, holeW, holeH)] : undefined;
        let handleCreases: { a: ReturnType<typeof pt>; b: ReturnType<typeof pt> }[] | undefined;

        if (gable) {
            const earH = handle * (42 / 75);
            const earR = Math.min(hw * 0.08, handle * (18 / 75));
            const stepW = handle * (12 / 75);
            handlePoly = [
                pt(hx0, -roof),
                ...arcPts(hx0 + earR, -roof - earH, earR, Math.PI, Math.PI * 1.8, 8),
                pt(hx0 + 2 * earR + stepW, -roof - handle),
                pt(hx1 - 2 * earR - stepW, -roof - handle),
                ...arcPts(hx1 - earR, -roof - earH, earR, Math.PI * 1.2, Math.PI * 2, 8),
                pt(hx1, -roof),
            ];
            const cutW = Math.min(L / 3, Math.max(20, hw - 2 * (2 * earR + stepW) - 10));
            const cutH = handle * (38 / 75);
            const cutR = Math.min(12, cutW * 0.15, cutH * 0.35);
            const cx = x0 + L / 2;
            handleHoles = [roundedRect(cx - cutW / 2, -roof - cutH, cutW, cutH - 0.15, cutR, 4)];
            handleCreases = [
                { a: pt(hx0, -roof), b: pt(cx - cutW / 2, -roof) },
                { a: pt(cx + cutW / 2, -roof), b: pt(hx1, -roof) },
            ];
        }

        panels.push(
            {
                id: `top-${id}`,
                name: `${gable ? 'Roof' : 'Top'} ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: gable ? [pt(x0, 0), pt(hx0, -roof), pt(hx1, -roof), pt(x0 + L, 0)] : rect(x0, -roof, L, roof),
                hinge: hinge(pt(x0, 0), pt(x0 + L, 0)),
                parentId: id,
                foldAngle: roofFold,
                side: 'outside',
            },
            {
                id: `handle-${id}`,
                name: `Handle ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: handlePoly,
                hinge: hinge(pt(hx0, -roof), pt(hx1, -roof)),
                ...(gable ? { hingeKind: 'bend' as const, creases: handleCreases } : {}),
                parentId: `top-${id}`,
                // Back up to upright: the two handles meet back to back.
                foldAngle: -roofFold,
                side: 'outside',
                ...(handleHoles ? { holes: handleHoles } : {}),
            },
        );
    }

    for (const n of ['1', '2'] as const) {
        const xs = n === '1' ? x.side1 : x.side2;
        if (gable) {
            const side = panels.find((p) => p.id === `side-${n}`)!;
            const peak = W * (131.392 / 150);
            const archR = W * (20 / 150);
            const archCy = -peak + archR;
            const slotW = Math.max(2, W * 0.02);
            const slotH = W * (56 / 150);
            const slotCy = -W * (78 / 150);
            side.polygon = [pt(xs, 0), ...arcPts(xs + W / 2, archCy, archR, Math.PI * 1.15, Math.PI * 1.85, 8), pt(xs + W, 0), pt(xs + W, D), pt(xs, D)];
            side.holes = [roundedRect(xs + W / 2 - slotW / 2, slotCy - slotH / 2, slotW, slotH, slotW / 2, 4)];
            side.creases = [{ a: pt(xs, 0), b: pt(xs + W, 0) }];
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

    panels.push(...bottomPanels(options.bottom ?? (gable ? 'snap-lock' : 'snap-lock'), x, L, W, D, t, 'front'));

    // Top: on the handle box the dust flaps go in first; then both top panels close together, the
    // handle plies staying upright (handle angle = -top angle) until they meet back to back.
    const roofStage: [number, number] = [0.72, 0.96];
    const handleStage: [number, number] = gable ? [0.74, 0.98] : roofStage;
    const top: Record<string, Motion> = {
        'top-back': { foldStage: roofStage },
        'top-front': { foldStage: roofStage },
        'handle-back': { foldStage: handleStage },
        'handle-front': { foldStage: handleStage },
        'top-dust-1': { foldStage: [0.6, 0.76], foldBiasDeg: 0.5 },
        'top-dust-2': { foldStage: [0.6, 0.76], foldBiasDeg: 0.5 },
    };

    const withWin = gable
        ? panels.map((p) => {
              if (p.id !== 'front' || !options.window) return p;
              const winW = L * 0.8;
              const winH = D * (2 / 3);
              const winR = Math.min(12, winW * 0.05, winH * 0.1);
              if (winW < 15 || winH < 15) return p;
              return { ...p, holes: [...(p.holes ?? []), roundedRect(x.front + (L - winW) / 2, (D - winH) / 2, winW, winH, winR, 4)] };
          })
        : withWindow(panels, 'front', options.window);
    return withMotion(withWin, top);
}

/**
 * Takeaway tray box with carry handle (Pacdora style): center base with four walls,
 * four corner locking tabs on the side walls, slotted side top flaps, and front/back
 * half-roofs rising into twin carry-handle panels (with a fold-over grip tab on the back).
 */
export function trayCarryHandlePanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const options = params.options ?? {};
    const inset = Math.min(1.5, L * 0.02);
    const wallW = L - 2 * inset;
    const roof = Math.max(10, W / 2 - 0.5);
    const handle = Math.max(20, W / 2);

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(inset, -D, wallW, D),
            hinge: hinge(pt(inset, 0), pt(L - inset, 0)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(inset, W, wallW, D),
            hinge: hinge(pt(inset, W), pt(L - inset, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
    ];

    const earW = Math.min(15, wallW * 0.08);
    const earR = earW / 2;
    const earStem = handle * (48.931 / 75);
    const stepY = handle * (50 / 75);
    const notchInset = inset + earW + earR * 0.19;
    const topInset = inset + Math.min(23.94, wallW * 0.12);
    const cutH = Math.min(handle * (33 / 75), handle - 12);
    const cutR = cutH / 2;
    const cutStraight = Math.max(10, Math.min(69, wallW - 2 * earW - 2 * cutR - 20));
    const cx = L / 2;
    const hx0 = cx - cutStraight / 2;
    const hx1 = cx + cutStraight / 2;

    for (const id of ['back', 'front'] as const) {
        const dir = id === 'back' ? -1 : 1;
        const yWall = dir < 0 ? -D : W + D;
        const yRoof = yWall + dir * roof;
        const hole = roundedRect(cx - (cutStraight + cutH) / 2, dir < 0 ? yRoof - cutH : yRoof + 0.15, cutStraight + cutH, cutH - 0.15, cutR, 6);
        const creases = [
            { a: pt(inset, yRoof), b: pt(hx0, yRoof) },
            { a: pt(hx1, yRoof), b: pt(L - inset, yRoof) },
        ];
        const handlePoly =
            dir < 0
                ? [
                      pt(inset, yRoof),
                      ...arcPts(inset + earR, yRoof - earStem, earR, Math.PI, 2 * Math.PI, 6),
                      pt(notchInset, yRoof - stepY),
                      pt(topInset, yRoof - handle),
                      pt(L - topInset, yRoof - handle),
                      pt(L - notchInset, yRoof - stepY),
                      ...arcPts(L - inset - earR, yRoof - earStem, earR, Math.PI, 2 * Math.PI, 6),
                      pt(L - inset, yRoof),
                  ]
                : [
                      pt(L - inset, yRoof),
                      ...arcPts(L - inset - earR, yRoof + earStem, earR, 0, Math.PI, 6),
                      pt(L - notchInset, yRoof + stepY),
                      pt(L - topInset, yRoof + handle),
                      pt(topInset, yRoof + handle),
                      pt(notchInset, yRoof + stepY),
                      ...arcPts(inset + earR, yRoof + earStem, earR, 0, Math.PI, 6),
                      pt(inset, yRoof),
                  ];

        panels.push(
            {
                id: `top-${id}`,
                name: `Top ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: rect(inset, dir < 0 ? yRoof : yWall, wallW, roof),
                hinge: hinge(pt(inset, yWall), pt(L - inset, yWall)),
                parentId: id,
                foldAngle: 90,
                side: 'outside',
            },
            {
                id: `handle-${id}`,
                name: `Handle ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: handlePoly,
                hinge: hinge(pt(inset, yRoof), pt(L - inset, yRoof)),
                hingeKind: 'bend',
                creases,
                parentId: `top-${id}`,
                foldAngle: -90,
                side: 'outside',
                holes: [hole],
            },
        );
    }

    const flapLen = Math.max(20, W / 2 - 2);
    const flatH = W * (32.604 / 150);
    const tipInset = flapLen * (7.176 / 73);
    const shoulder = W * (13.6 / 150);
    const slotW = Math.min(flapLen - 8, D + 4.5);
    const slotH = Math.min(4, W * 0.05);

    for (const sideId of ['left', 'right'] as const) {
        const isLeft = sideId === 'left';
        const hx = isLeft ? -D : L + D;
        const dir = isLeft ? -1 : 1;
        const xTip = hx + dir * flapLen;
        const xShoulder = xTip - dir * tipInset;
        const y0 = (W - flatH) / 2;
        const y1 = (W + flatH) / 2;
        panels.push({
            id: `${sideId}-flap`,
            name: `${isLeft ? 'Left' : 'Right'} Top Flap`,
            polygon: [
                pt(hx, 0),
                pt(xShoulder, Math.max(0, y0 - shoulder)),
                pt(xTip, y0),
                pt(xTip, y1),
                pt(xShoulder, Math.min(W, y1 + shoulder)),
                pt(hx, W),
            ],
            hinge: hinge(pt(hx, 0), pt(hx, W)),
            parentId: sideId,
            foldAngle: 90,
            side: 'outside',
            holes: [slot(hx + dir * (2 + slotW / 2), W / 2, slotW, slotH)],
        });
    }

    const tabH = Math.max(12, D - 4.5);
    const tabW = Math.max(10, D - 4);
    const tabR = Math.min(12, tabW * 0.3, tabH * 0.3);

    for (const [id, parentId, isLeft, isBack] of [
        ['corner-back-left', 'left', true, true],
        ['corner-back-right', 'right', false, true],
        ['corner-front-left', 'left', true, false],
        ['corner-front-right', 'right', false, false],
    ] as const) {
        const inX = isLeft ? -inset : L + inset;
        const outX = isLeft ? -D + 2.5 : L + D - 2.5;
        const dirX = isLeft ? -1 : 1;
        const dirY = isBack ? -1 : 1;
        const y0 = isBack ? 0 : W;
        const yOuter = y0 + dirY * tabH;
        const yNotch = y0 + dirY * (tabH * 0.55);
        panels.push({
            id,
            name: `Corner Tab ${id.replace('corner-', '').replace('-', ' ')}`,
            polygon: [
                pt(inX, y0),
                pt(inX, yOuter - dirY * tabR),
                pt(inX + dirX * tabR, yOuter),
                pt(outX - dirX * tabR, yOuter),
                pt(outX, yNotch),
                pt(outX, y0),
            ],
            hinge: hinge(pt(inX, y0), pt(outX, y0)),
            parentId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    const stages: Record<string, Motion> = {
        left: { foldStage: [0, 0.25] },
        right: { foldStage: [0, 0.25] },
        'corner-back-left': { foldStage: [0.2, 0.42], foldBiasDeg: 0.4 },
        'corner-back-right': { foldStage: [0.2, 0.42], foldBiasDeg: 0.4 },
        'corner-front-left': { foldStage: [0.2, 0.42], foldBiasDeg: 0.4 },
        'corner-front-right': { foldStage: [0.2, 0.42], foldBiasDeg: 0.4 },
        back: { foldStage: [0.38, 0.58] },
        front: { foldStage: [0.38, 0.58] },
        'left-flap': { foldStage: [0.55, 0.72], foldBiasDeg: 0.4 },
        'right-flap': { foldStage: [0.55, 0.72], foldBiasDeg: 0.4 },
        'top-back': { foldStage: [0.72, 0.96] },
        'top-front': { foldStage: [0.72, 0.96] },
        'handle-back': { foldStage: [0.72, 0.96] },
        'handle-front': { foldStage: [0.72, 0.96] },
    };

    const withWin = withWindow(panels, 'front', options.window);
    return withWin.map((p) => ({ ...p, ...stages[p.id] }));
}

export function generateGable(params: BoxParams): DielineResult {
    return buildDielineResult(handleBoxPanels(params, 'gable'));
}

export function generateCarryHandle(params: BoxParams): DielineResult {
    return buildDielineResult(trayCarryHandlePanels(params));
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
        {
            id: 'lid-front-tab',
            name: 'Front Tab Lock',
            polygon: flap(
                pt(L * 0.36, lidTop - lip),
                pt(L * 0.64, lidTop - lip),
                UP,
                Math.min(lip * 0.7, W * 0.22),
                Math.min(lip * 0.2, L * 0.04),
            ),
            hinge: hinge(pt(L * 0.36, lidTop - lip), pt(L * 0.64, lidTop - lip)),
            parentId: 'lid-front',
            foldAngle: 0,
            side: 'outside',
        },
    );

    panels.push(...bottomPanels(options.bottom ?? 'snap-lock', WALLS(L, W), L, W, D, t, 'front'));

    // The lips are turned down first, then the lid swings shut with them outside the walls.
    const lipStage: [number, number] = [0.62, 0.8];
    const top: Record<string, Motion> = {
        'lid-front': { foldStage: lipStage },
        'lid-front-tab': { foldStage: lipStage },
        'lid-left': { foldStage: lipStage },
        'lid-right': { foldStage: lipStage },
        lid: { foldStage: [0.72, 0.98] },
    };
    return withWindow(withMotion(panels, top), 'lid', options.window);
}

export function generateFlipTop(params: BoxParams): DielineResult {
    return buildDielineResult(flipTopPanels(params));
}
