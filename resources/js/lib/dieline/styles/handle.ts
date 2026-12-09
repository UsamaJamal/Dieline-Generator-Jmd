import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { bottomPanels, roundedRect, slot, withWindow } from './options';
import { chamferFlap, clamp, dims, flap, hinge, LEFT, RIGHT, UP } from './parts';

/** Sample points along a circular arc (angles in radians, 2D dieline y-down). */
function arcPts(cx: number, cy: number, r: number, startAngle: number, endAngle: number, steps = 6) {
    const out = [];
    for (let i = 0; i <= steps; i++) {
        const a = startAngle + ((endAngle - startAngle) * i) / steps;
        out.push(pt(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
    return out;
}

/** Sample a cubic outline curve as straight segments for the dieline and folded mesh. */
function appendCubic(points: Pt[], start: Pt, c1: Pt, c2: Pt, end: Pt, steps = 6) {
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        points.push(pt(
            u ** 3 * start.x + 3 * u ** 2 * t * c1.x + 3 * u * t ** 2 * c2.x + t ** 3 * end.x,
            u ** 3 * start.y + 3 * u ** 2 * t * c1.y + 3 * u * t ** 2 * c2.y + t ** 3 * end.y,
        ));
    }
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

type Motion = Pick<Panel, 'foldStage' | 'foldHoldFlat' | 'foldBiasDeg' | 'foldCurve' | 'foldFollow' | 'stackLayer' | 'stackFade'>;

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
    // A snap lock bottom's flaps carry their own order and stacking (SNAP_LOCK_MOTION in options.ts),
    // unless explicitly overridden in `top`.
    return panels.map((p) => (top[p.id] ? { ...p, ...top[p.id] } : p.id.startsWith('bottom-') && p.foldStage !== undefined ? p : { ...p, ...motion(p.id) }));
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
 * Options: `bottom` (default snap-lock with Pacdora-style 1-2-3 bottom closure), `window` in the front.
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
            const peak = W * (131.392 / 150);
            const archR = W * (20 / 150);
            const archCy = -peak + archR;
            const slotW = Math.max(2, W * 0.02);
            const slotH = W * (56 / 150);
            const slotCy = -W * (78 / 150);
            panels.push({
                id: `top-gable-${n}`,
                name: `Gable Flap ${n}`,
                polygon: [pt(xs, 0), ...arcPts(xs + W / 2, archCy, archR, Math.PI * 1.15, Math.PI * 1.85, 8), pt(xs + W, 0)],
                hinge: hinge(pt(xs, 0), pt(xs + W, 0)),
                parentId: `side-${n}`,
                foldAngle: 30,
                side: 'inside',
                holes: [roundedRect(xs + W / 2 - slotW / 2, slotCy - slotH / 2, slotW, slotH, slotW / 2, 4)],
            });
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

    const bottomOpt = options.bottom ?? 'snap-lock';
    const tabMax = gable ? Math.max(25, W * 0.265) : undefined;
    const bottom = bottomPanels(bottomOpt, x, L, W, D, t, 'front', W, tabMax);
    // Use standard snap lock bottom for both gable and carry-handle boxes
    // No special merging or modifications needed - keep it exactly like Snap Lock Bottom Box
    panels.push(...bottom);

    // Top: on the handle box the dust flaps go in first; then both top panels close together, the
    // handle plies staying upright (handle angle = -top angle) until they meet back to back.
    const roofStage: [number, number] = gable ? [0.66, 0.88] : [0.72, 0.96];
    const handleStage: [number, number] = roofStage;
    const top: Record<string, Motion> = {
        'top-gable-1': { foldStage: [0.85, 0.99] },
        'top-gable-2': { foldStage: [0.85, 0.99] },
        'top-back': { foldStage: roofStage },
        'top-front': { foldStage: roofStage },
        'handle-back': { foldStage: handleStage },
        'handle-front': { foldStage: handleStage },
        'top-dust-1': { foldStage: [0.6, 0.76], foldBiasDeg: 0.5 },
        'top-dust-2': { foldStage: [0.6, 0.76], foldBiasDeg: 0.5 },
        // No custom gable bottom motion - use standard snap lock motion from bottomPanels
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
 * half-roofs rising into twin carry-handle panels.
 *
 * Assembly sequence (matches the Pacdora 3D animation):
 *   0–25%  four walls/pillars fold up
 *  25–50%  the two roof panels and carry handles rise and meet
 *  50–75%  the center strip passes through the handle slots while side cards stay straight
 *  75–100% side cards and the real locking ears snap into the edges LAST
 */
export function trayCarryHandlePanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const options = params.options ?? {};

    const inset   = Math.min(1.5, L * 0.02);
    const wallW   = L - 2 * inset;
    const roof    = Math.max(10, W / 2 - 0.5);   // top-panel depth (half-width)
    const handle  = Math.max(20, W / 2);           // handle-panel height

    /* ── locking ear geometry ───────────────────────────────────── */
    const earR       = Math.min(W / 10, D * 0.3, wallW * 0.15);
    const earCenter  = D + W / 4;
    const earLeft    = -earCenter - earR;
    const earRight   = -earCenter + earR;
    const earBaseR   = Math.min(8, W * (8 / 150), D * 0.16);
    const shoulderX  = -(D + inset + 2);
    const notchScale = D / 52;
    const notchPt    = (o: Pt, x: number, y: number) =>
        pt(o.x + x * notchScale, o.y + y * notchScale);

    const backEarStart = -D + inset;
    const backEarArc   = backEarStart + earR;
    const backEarBase  = -2 * inset;
    const backEarLip   = -D / 2 - 1;
    const backEarC     = pt(earRight, backEarLip);
    const backEarB     = notchPt(backEarC, 2.747352, 0.833134);
    const backNotchP2  = notchPt(backEarC, 0.511048, 0.627818);
    const backNotchP1  = notchPt(backEarC, 1.695965, 0.487144);

    const frontEarStart = W + 2 * inset;
    const frontEarArc   = frontEarStart + earR;
    const frontEarBase  = W + D - inset;
    const frontEarLip   = W + D / 2 + 1;
    const frontEarC     = pt(earRight, frontEarLip);
    const frontEarB     = notchPt(frontEarC, 2.747352, 0.833134);
    const frontNotchP1  = notchPt(frontEarC, 1.695965, 0.487144);
    const frontNotchP2  = notchPt(frontEarC, 0.511048, 0.627818);

    /* ── wall polygons ──────────────────────────────────────────── */
    const backWallPoly: Pt[] = [
        pt(0, 0),
        ...arcPts(0, -inset, inset, Math.PI / 2, 0, 4).slice(1),
        pt(inset, -inset), pt(inset, -D), pt(L - inset, -D), pt(L - inset, -inset),
        ...arcPts(L, -inset, inset, Math.PI, Math.PI / 2, 4).slice(1),
        pt(L, 0),
    ];
    const frontWallPoly: Pt[] = [
        pt(0, W),
        ...arcPts(0, W + inset, inset, -Math.PI / 2, 0, 4).slice(1),
        pt(inset, W + inset), pt(inset, W + D), pt(L - inset, W + D), pt(L - inset, W + inset),
        ...arcPts(L, W + inset, inset, -Math.PI, -Math.PI / 2, 4).slice(1),
        pt(L, W),
    ];

    /* ── locking ear polygons ───────────────────────────────────── */
    const backEarLeftPoly: Pt[] = [
        pt(inset, -2 * inset),
        pt(earLeft + earBaseR, backEarBase),
        ...arcPts(earLeft + earBaseR, backEarBase - earBaseR, earBaseR, Math.PI / 2, Math.PI, 6).slice(1),
        pt(earLeft, backEarArc),
        ...arcPts(-earCenter, backEarArc, earR, Math.PI, Math.PI * 2, 10).slice(1),
        ...(() => {
            const pts: Pt[] = [];
            appendCubic(pts, backEarC, notchPt(backEarC, 0, 0.431989), notchPt(backEarC, 0.186244, 0.343007), backNotchP2, 4);
            appendCubic(pts, backNotchP2, notchPt(backEarC, 0.835852, 0.912629), notchPt(backEarC, 1.267678, 1.043581), backNotchP1, 4);
            appendCubic(pts, backNotchP1, notchPt(backEarC, 2.124252, 0.930708), notchPt(backEarC, 2.507415, 0.692363), backEarB, 4);
            return pts.slice(1);
        })(),
        pt(shoulderX, backEarStart),
        pt(inset, -D),
    ];
    const frontEarLeftPoly: Pt[] = [
        pt(inset, frontEarStart),
        pt(shoulderX, frontEarStart),
        frontEarB,
        ...(() => {
            const pts: Pt[] = [];
            appendCubic(pts, frontEarB, notchPt(frontEarC, 2.507415, 0.692363), notchPt(frontEarC, 2.124252, 0.930708), frontNotchP1, 4);
            appendCubic(pts, frontNotchP1, notchPt(frontEarC, 1.267678, 1.043581), notchPt(frontEarC, 0.835852, 0.912629), frontNotchP2, 4);
            appendCubic(pts, frontNotchP2, notchPt(frontEarC, 0.186244, 0.343007), notchPt(frontEarC, 0, 0.431989), frontEarC, 4);
            return pts.slice(1);
        })(),
        pt(earRight, frontEarArc),
        ...arcPts(-earCenter, frontEarArc, earR, 0, -Math.PI, 10).slice(1),
        pt(earLeft, frontEarBase - earBaseR),
        ...arcPts(earLeft + earBaseR, frontEarBase - earBaseR, earBaseR, Math.PI, Math.PI / 2, 6).slice(1),
        pt(inset, frontEarBase),
    ];
    const mirrorEarX = (pts: Pt[]) =>
        pts.slice().reverse().map((p) => pt(L - p.x, p.y));

    /* ── base + 4 walls + 4 ears + 2 side walls ────────────────── */
    const panels: Panel[] = [
        { id: 'base',  name: 'Base',  polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back', name: 'Back', polygon: backWallPoly,
            hinge: hinge(pt(0, 0), pt(L, 0)), parentId: 'base', foldAngle: 90, side: 'outside',
        },
        {
            id: 'front', name: 'Front', polygon: frontWallPoly,
            hinge: hinge(pt(0, W), pt(L, W)), parentId: 'base', foldAngle: 90, side: 'outside',
        },
        {
            id: 'back-ear-left', name: 'Back Lock Ear Left', polygon: backEarLeftPoly,
            hinge: hinge(pt(inset, -D), pt(inset, -inset)),
            parentId: 'back', foldAngle: 90, side: 'inside', stackLayer: 1,
        },
        {
            id: 'back-ear-right', name: 'Back Lock Ear Right', polygon: mirrorEarX(backEarLeftPoly),
            hinge: hinge(pt(L - inset, -D), pt(L - inset, -inset)),
            parentId: 'back', foldAngle: 90, side: 'inside', stackLayer: 1,
        },
        {
            id: 'front-ear-left', name: 'Front Lock Ear Left', polygon: frontEarLeftPoly,
            hinge: hinge(pt(inset, W + inset), pt(inset, W + D)),
            parentId: 'front', foldAngle: 90, side: 'inside', stackLayer: 1,
        },
        {
            id: 'front-ear-right', name: 'Front Lock Ear Right', polygon: mirrorEarX(frontEarLeftPoly),
            hinge: hinge(pt(L - inset, W + inset), pt(L - inset, W + D)),
            parentId: 'front', foldAngle: 90, side: 'inside', stackLayer: 1,
        },
        {
            id: 'left', name: 'Left', polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)), parentId: 'base', foldAngle: 90, side: 'outside',
        },
        {
            id: 'right', name: 'Right', polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)), parentId: 'base', foldAngle: 90, side: 'outside',
        },
    ];

    /* ── top panels + handle panels ─────────────────────────────── */
    const earW        = Math.min(15, wallW * 0.08);
    const handleEarR  = earW / 2;
    const earStem     = handle * (48.931 / 75);
    const stepY       = handle * (50 / 75);
    const notchInset  = inset + earW + handleEarR * 0.19;
    const topInset    = inset + Math.min(23.94, wallW * 0.12);
    const cutH        = Math.min(handle * (33 / 75), handle - 12);
    const cutR        = cutH / 2;
    const cutStraight = Math.max(10, Math.min(69, wallW - 2 * earW - 2 * cutR - 20));
    const cx   = L / 2;
    const hx0  = cx - cutStraight / 2;
    const hx1  = cx + cutStraight / 2;

    for (const id of ['back', 'front'] as const) {
        const dir   = id === 'back' ? -1 : 1;
        const yWall = dir < 0 ? -D      : W + D;
        const yRoof = yWall + dir * roof;
        const yMid  = yRoof - cutR;
        const yTop  = yRoof - cutH;
        const yBot  = yRoof - 0.15;
        const rY    = cutR - 0.15;

        const hole = id === 'back'
            ? roundedRect(cx - (cutStraight + cutH) / 2, yRoof - cutH, cutStraight + cutH, cutH - 0.15, cutR, 6)
            : roundedRect(cx - (cutStraight + cutH) / 2, yRoof + 0.15, cutStraight + cutH, cutH - 0.15, cutR, 6);
        // The reference dieline has a cut line across the middle of each pill opening. Keep it
        // as a slit on the handle itself; putting it on the top panel leaves it outside the panel.
        const ovalCenterY = id === 'back' ? yMid : yRoof + 0.15 + (cutH - 0.15) / 2;
        // The upper/back handle has the relief cut across its opening. The lower/front
        // handle stays clean; its opening is only the rounded cut-out itself.
        const slits = id === 'back' ? [{ a: pt(hx0 - cutR, ovalCenterY), b: pt(hx1 + cutR, ovalCenterY) }] : undefined;

        const handleCreases = [
            { a: pt(inset, yRoof), b: pt(hx0, yRoof) },
            { a: pt(hx1, yRoof), b: pt(L - inset, yRoof) },
            ...(id === 'back' ? [{ a: pt(hx0, yTop), b: pt(hx1, yTop) }] : []),
        ];

        const handlePoly = dir < 0
            ? [
                pt(inset,          yRoof),
                ...arcPts(inset + handleEarR, yRoof - earStem, handleEarR, Math.PI, 2 * Math.PI, 6),
                pt(notchInset,     yRoof - stepY),
                pt(topInset,       yRoof - handle),
                pt(L - topInset,   yRoof - handle),
                pt(L - notchInset, yRoof - stepY),
                ...arcPts(L - inset - handleEarR, yRoof - earStem, handleEarR, Math.PI, 2 * Math.PI, 6),
                pt(L - inset,      yRoof),
              ]
            : [
                pt(L - inset,      yRoof),
                ...arcPts(L - inset - handleEarR, yRoof + earStem, handleEarR, 0, Math.PI, 6),
                pt(L - notchInset, yRoof + stepY),
                pt(L - topInset,   yRoof + handle),
                pt(topInset,       yRoof + handle),
                pt(notchInset,     yRoof + stepY),
                ...arcPts(inset + handleEarR, yRoof + earStem, handleEarR, 0, Math.PI, 6),
                pt(inset,          yRoof),
              ];

        panels.push(
            {
                id: `top-${id}`,
                name: `Top ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: rect(inset, dir < 0 ? yRoof : yWall, wallW, roof),
                hinge:   hinge(pt(inset, yWall), pt(L - inset, yWall)),
                parentId: id, foldAngle: 90, side: 'outside',
            },
            {
                id: `handle-${id}`,
                name: `Handle ${id === 'back' ? 'Back' : 'Front'}`,
                polygon: handlePoly,
                hinge:   hinge(pt(inset, yRoof), pt(L - inset, yRoof)),
                hingeKind: 'bend',
                // Only the upper/back handle carries the relief crease. The lower/front
                // handle must remain clean around its opening.
                ...(id === 'back' ? { creases: handleCreases } : {}),
                parentId: `top-${id}`, foldAngle: -90, side: 'outside',
                holes: [hole],
                ...(slits ? { slits } : {}),
            },
        );
    }

    /* ── side top-flaps (Pacdora curved shoulder + center slot) ─── */
    const flapLen    = Math.max(20, W / 2 - 2);
    const flatH      = W * (32.604192 / 150);
    const tipInset   = flapLen * (7.176 / 73);
    const shoulder   = W * (13.612994 / 150);
    const slotW      = Math.min(flapLen - 8, D * (56.678632 / 52));
    const slotOffset = D * (28.25 / 52);
    const slotH      = Math.min(4, W * 0.05);

    for (const sideId of ['left', 'right'] as const) {
        const isLeft         = sideId === 'left';
        const hx             = isLeft ? -D : L + D;
        const dir            = isLeft ? -1 : 1;
        const xTip           = hx + dir * flapLen;
        const xShoulder      = xTip - dir * tipInset;
        const y0             = (W - flatH) / 2;
        const y1             = (W + flatH) / 2;
        const topShoulder    = pt(xShoulder, y0 - shoulder);
        const bottomShoulder = pt(xShoulder, y1 + shoulder);
        const curveInset     = flapLen * (2.68491 / 73);
        const polygon: Pt[]  = [pt(hx, 0), topShoulder];
        appendCubic(
            polygon,
            topShoulder,
            pt(xTip - dir * curveInset, y0 - shoulder + shoulder * (3.076111 / 13.612994)),
            pt(xTip, y0 - shoulder + shoulder * (8.169408 / 13.612994)),
            pt(xTip, y0),
        );
        polygon.push(pt(xTip, y1));
        appendCubic(
            polygon,
            pt(xTip, y1),
            pt(xTip, y1 + shoulder * (5.443586 / 13.612994)),
            pt(xTip - dir * curveInset, y1 + shoulder * (10.536883 / 13.612994)),
            bottomShoulder,
        );
        polygon.push(pt(hx, W));
        panels.push({
            id: `${sideId}-flap`,
            name: `${isLeft ? 'Left' : 'Right'} Top Flap`,
            polygon,
            hinge: hinge(pt(hx, 0), pt(hx, W)),
            parentId: sideId, foldAngle: 90, side: 'outside',
            holes: [slot(hx + dir * slotOffset, W / 2, slotW, slotH)],
        });
    }

    /* ── fold-stage choreography (Pacdora step-by-step from images) ────────── */
    const stages: Record<string, Motion> = {
        // Pacdora-style choreography: each physical operation gets its own window, with
        // a short pause between operations so the close reads as separate steps.
        // Step 1: side walls rise together.
        left:              { foldStage: [0.00, 0.18] },
        right:             { foldStage: [0.00, 0.18] },

        // Step 2: front and back walls complete the tray perimeter.
        back:              { foldStage: [0.16, 0.38] },
        front:             { foldStage: [0.16, 0.38] },

        // Step 3: side flaps fold inward.
        'left-flap':       { foldStage: [0.34, 0.54] },
        'right-flap':      { foldStage: [0.34, 0.54] },

        // Step 4: roof/top panels rise into the Pacdora tent before they close flat.
        // Keeping this late gives the intermediate triangular frame seen in the reference.
        'top-back':        { foldStage: [0.62, 0.88] },
        'top-front':       { foldStage: [0.62, 0.88] },

        // Step 5: handles rise and meet as the roof finishes closing.
        'handle-back':     { foldStage: [0.68, 0.96] },
        'handle-front':    { foldStage: [0.68, 0.96] },

        // Step 6: locking ears snap in last.
        'back-ear-left':   { foldStage: [0.94, 1.00] },
        'back-ear-right':  { foldStage: [0.94, 1.00] },
        'front-ear-left':  { foldStage: [0.94, 1.00] },
        'front-ear-right': { foldStage: [0.94, 1.00] },
    };

    const withWin = withWindow(panels, 'front', options.window);
    return withWin.map((p) => {
        const stage = stages[p.id];
        if (stage) return { ...p, ...stage };
        // Any panel NOT in stages should stay flat (not fold) until its parent moves it.
        // Give unlisted panels a foldStage that keeps them "open" for the full animation
        // so they don't pop closed on their own.
        return p;
    });
}

export function generateGable(params: BoxParams): DielineResult {
    return buildDielineResult(handleBoxPanels(params, 'gable'));
}

export function generateCarryHandle(params: BoxParams): DielineResult {
    return buildDielineResult(trayCarryHandlePanels(params));
}

/**
 * Flip top box — Pacdora "Flip Top Box with Front Tab Lock".
 * Net layout (target image):
 *
 *        [tab]
 *   [b]  [c oval]  [d]      row 0: D tall  — lid
 *   [e]    [f]     [g]      row 1: W tall  — front wall
 *   [h]    [i]     [j]      row 2: W tall  — back wall
 *   [k]    [l]     [m]      row 3: D tall  — base
 *          [n]              snap-lock
 *
 *  Side flap width = D on each side.
 *  Each side flap row is a separate panel with octagonal (bevelled) outline.
 */
export function flipTopPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);

    // ── Y coordinates ────────────────────────────────────────────────
    const y0 = 0;
    const y1 = y0 + D;   // lid bottom
    const y2 = y1 + W;   // front-wall bottom
    const y3 = y2 + W;   // back-wall bottom
    const y4 = y3 + D;   // base bottom

    // ── side-flap geometry: octagonal (all 4 corners bevelled) ───────
    const bev = Math.min(D * 0.25, W * 0.18, 13);
    const fw  = D;

    const lf = (yT: number, yB: number): Pt[] => [
        pt(0,          yT),
        pt(-fw + bev,  yT),
        pt(-fw,        yT + bev),
        pt(-fw,        yB - bev),
        pt(-fw + bev,  yB),
        pt(0,          yB),
    ];
    const rf = (yT: number, yB: number): Pt[] => [
        pt(L,              yT),
        pt(L,              yB),
        pt(L + fw - bev,   yB),
        pt(L + fw,         yB - bev),
        pt(L + fw,         yT + bev),
        pt(L + fw - bev,   yT),
    ];

    // ── oval handle hole on lid ───────────────────────────────────────
    const hW = clamp(L * 0.38, 40, 95);
    const hH = clamp(D * 0.38, 10, 20);
    const holePoly = roundedRect(
        L / 2 - hW / 2, y0 + D / 2 - hH / 2,
        hW, hH, hH / 2, 6,
    );

    // ── small tab on lid top edge ─────────────────────────────────────
    const tW  = clamp(L * 0.08, 10, 22);
    const tH  = clamp(D * 0.26, 7, 13);
    const tX0 = L / 2 - tW / 2;
    const tX1 = L / 2 + tW / 2;

    // ── snap-lock at base bottom ──────────────────────────────────────
    const sW  = clamp(L * 0.24, 20, 56);
    const sD  = clamp(D * 0.58, 12, 34);
    const sX0 = L / 2 - sW / 2;
    const sX1 = L / 2 + sW / 2;

    const panels: Panel[] = [

        // ── ANCHOR: front wall [f] ────────────────────────────────────
        {
            id: 'front', name: 'Front Wall',
            polygon: rect(0, y1, L, W),
            foldAngle: 0, side: 'outside',
        },

        // ── ROW 0: lid [c] ────────────────────────────────────────────
        {
            id: 'lid', name: 'Lid',
            polygon: rect(0, y0, L, D),
            hinge: hinge(pt(0, y1), pt(L, y1)),
            parentId: 'front', foldAngle: 90, side: 'outside',
            holes: [holePoly],
        },
        {
            id: 'lid-front-tab', name: 'Top Tab',
            polygon: [
                pt(tX0, y0),              pt(tX1, y0),
                pt(tX1, y0 - tH * 0.45),
                pt(tX1 - tH * 0.28, y0 - tH),
                pt(tX0 + tH * 0.28, y0 - tH),
                pt(tX0, y0 - tH * 0.45),
            ],
            hinge: hinge(pt(tX0, y0), pt(tX1, y0)),
            parentId: 'lid', foldAngle: 0, side: 'outside',
        },
        // lid side flaps [b, d]
        { id: 'lid-left',  name: 'Lid Left',  polygon: lf(y0, y1), hinge: hinge(pt(0, y0), pt(0, y1)), parentId: 'lid',   foldAngle: 90, side: 'inside' },
        { id: 'lid-right', name: 'Lid Right', polygon: rf(y0, y1), hinge: hinge(pt(L, y0), pt(L, y1)), parentId: 'lid',   foldAngle: 90, side: 'inside' },

        // ── ROW 1: front wall side flaps [e, g] ───────────────────────
        { id: 'front-left',  name: 'Front Left',  polygon: lf(y1, y2), hinge: hinge(pt(0, y1), pt(0, y2)), parentId: 'front', foldAngle: 90, side: 'inside' },
        { id: 'front-right', name: 'Front Right', polygon: rf(y1, y2), hinge: hinge(pt(L, y1), pt(L, y2)), parentId: 'front', foldAngle: 90, side: 'inside' },

        // ── ROW 2: back wall [i] + side flaps [h, j] ─────────────────
        {
            id: 'back', name: 'Back Wall',
            polygon: rect(0, y2, L, W),
            hinge: hinge(pt(0, y2), pt(L, y2)),
            parentId: 'front', foldAngle: 90, side: 'outside',
        },
        { id: 'back-left',  name: 'Back Left',  polygon: lf(y2, y3), hinge: hinge(pt(0, y2), pt(0, y3)), parentId: 'back', foldAngle: 90, side: 'inside' },
        { id: 'back-right', name: 'Back Right', polygon: rf(y2, y3), hinge: hinge(pt(L, y2), pt(L, y3)), parentId: 'back', foldAngle: 90, side: 'inside' },

        // ── ROW 3: base [l] + side flaps [k, m] ──────────────────────
        {
            id: 'base', name: 'Base',
            polygon: rect(0, y3, L, D),
            hinge: hinge(pt(0, y3), pt(L, y3)),
            parentId: 'back', foldAngle: 90, side: 'outside',
        },
        { id: 'base-left',  name: 'Base Left',  polygon: lf(y3, y4), hinge: hinge(pt(0, y3), pt(0, y4)), parentId: 'base', foldAngle: 90, side: 'inside' },
        { id: 'base-right', name: 'Base Right', polygon: rf(y3, y4), hinge: hinge(pt(L, y3), pt(L, y4)), parentId: 'base', foldAngle: 90, side: 'inside' },

        // ── SNAP-LOCK [n] at base bottom ──────────────────────────────
        {
            id: 'bottom-back', name: 'Snap Lock',
            polygon: [
                pt(1,    y4), pt(L-1,  y4),
                pt(L-1,  y4 + sD * 0.48),
                pt(sX1,  y4 + sD * 0.48),
                pt(sX1,  y4 + sD),
                pt(sX0,  y4 + sD),
                pt(sX0,  y4 + sD * 0.48),
                pt(1,    y4 + sD * 0.48),
            ],
            hinge: hinge(pt(0, y4), pt(L, y4)),
            parentId: 'base', foldAngle: 90, side: 'outside',
        },
        {
            id: 'bottom-front', name: 'Snap Tab',
            polygon: [
                pt(sX0 - 1, y4), pt(sX1 + 1, y4),
                pt(sX1 - 3,  y4 + sD * 0.48),
                pt(sX0 + 3,  y4 + sD * 0.48),
            ],
            hinge: hinge(pt(sX0 - 1, y4), pt(sX1 + 1, y4)),
            parentId: 'base', foldAngle: 90, side: 'outside',
        },
    ];

    // ── fold-stage choreography ───────────────────────────────────────
    const stages: Record<string, [number, number]> = {
        'front-left':    [0.02, 0.18],
        'front-right':   [0.02, 0.18],
        'back':          [0.20, 0.40],
        'back-left':     [0.20, 0.38],
        'back-right':    [0.20, 0.38],
        'base':          [0.40, 0.58],
        'base-left':     [0.40, 0.56],
        'base-right':    [0.40, 0.56],
        'bottom-back':   [0.46, 0.62],
        'bottom-front':  [0.54, 0.65],
        'lid-left':      [0.68, 0.82],
        'lid-right':     [0.68, 0.82],
        'lid':           [0.72, 0.96],
        'lid-front-tab': [0.74, 0.94],
    };

    return panels.map((p) => {
        const s = stages[p.id];
        return s ? { ...p, foldStage: s } : p;
    });
}

export function generateFlipTop(params: BoxParams): DielineResult {
    return buildDielineResult(flipTopPanels(params));
}
