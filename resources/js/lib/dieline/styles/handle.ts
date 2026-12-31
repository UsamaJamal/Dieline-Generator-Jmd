import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { carryBoard, carryHandleSettings } from '../carryHandleSettings';
import { pt, rect, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { measuredFrontTab } from './frontTab151120';
import { measuredGable112290 } from './gable112290Editor';
import { carry121082Profile } from './carry121082Editor';
import { fefco112310Reference } from './fefco112310Reference';
import { pacdoraFlipTopBackDustPath, pacdoraFlipTopLockPath, pacdoraFlipTopPaths } from './flipTopReference';
import { svgPathToPolylines } from '../svgPath';
import { bottomPanels, roundedRect, slot, smoothAt, withWindow } from './options';
import { clamp, dims, flap, hinge, LEFT, UP } from './parts';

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

/**
 * The angle (radians) at which a line from `from` touches a circle: of the two, the one a quarter
 * turn clockwise (as drawn) from the direction to `from`.
 */
function tangentAngle(center: Pt, r: number, from: Pt) {
    return Math.atan2(from.y - center.y, from.x - center.x) + Math.acos(r / Math.hypot(from.x - center.x, from.y - center.y));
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
                return { foldStage: snapLock ? [0.08, 0.25] : [0.1, 0.3], foldBiasDeg: 0.4, stackLayer: 1 };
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
    const fefco = params.style === 'fefco-0217';
    // Pacdora 112290 (gable + window + snap-lock bottom): the stored
    // Manufacture-size reference verifies the wall split and flap shapes at
    // 300 x 150 x 180 mm; the same rules drive every other size so the net
    // does not jump when a dimension leaves the recorded size. Other gable
    // variants keep the generic shapes below.
    const window112290 = params.style === 'gable' && gable && !!options.window && (options.bottom ?? 'snap-lock') === 'snap-lock';
    // Free side wall trim by board: 0.5 mm through White 400 (0.55 mm,
    // recorded overall width 944.5 mm), 1 mm from custom 0.6 mm through
    // BE flute (944 mm), 2 mm on A flute (943 mm).
    const freeTrim = t <= .555 ? .5 : t < 5 - 1e-9 ? 1 : 2;
    const detail = (key: 'fefcoGlue' | 'fefcoSnap' | 'fefcoHandle' | 'fefcoSlot' | 'fefcoOffset', fallback: number, min: number, max: number) => {
        const value = params.flapSizes?.[key];
        return clamp(fefco && typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : fallback, min, max);
    };
    // Pacdora 112310 recorded handle-panel heights at 302 x 152 x 182 mm, by board
    // thickness (same table flapFields shows, incl. E at its 2 mm top: 75,
    // live Chrome 2026-12-25); without it a flap edit that leaves the
    // recorded drawing would jump the handle from 75.5 to the generic 76.5 mm.
    const recordedHandle = fefco && params.measuredPaperPreset && params.unit === 'mm' && L === 302 && W === 152 && D === 182
        ? ({ 0.2: 76, 0.26: 76, 0.27: 76, 0.32: 76, 0.33: 76, 0.35: 76, 0.42: 76, 0.46: 76, 0.5: 76, 0.55: 76, 1: 75.5, 1.2: 75.5, 1.5: 75.5, 2: 75, 3: 74.5, 4: 74, 5: 73.5 } as Record<number, number>)[params.thickness]
        : undefined;
    const handle = gable ? detail('fefcoHandle', fefco ? recordedHandle ?? W / 2 + 0.5 : Math.max(20, W / 2), 5, Math.min(L / 2, D)) : handleHeight(L, W);
    const panels = wallRow(L, W, D);
    const x = WALLS(L, W);

    if (gable) {
        const glue = detail('fefcoGlue', fefco || window112290 ? Math.min(45, W * 0.3) : clamp(W * 0.3 - 0.5, 12, 44.5), 2, Math.min(60, W / 2));
        const glueTaper = Math.min(glue * Math.tan((15 * Math.PI) / 180), D / 4);
        const gluePanel = panels.find((p) => p.id === 'glue')!;
        gluePanel.polygon = flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper);
    }

    // Top flap from each long wall: a 30° roof (fold 60° from upright) or a flat top (90°).
    const roof = fefco ? Math.max(1, W / 2 - 0.5) : gable ? W / Math.sqrt(3) : W / 2;
    const roofFold = gable ? 60 : 90;
    const roofInset = gable && !fefco ? Math.min(W / 6, L * 0.12) : 0;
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
            // 112290 recorded handle: straight sides rise 47/75 of the handle,
            // a semicircular ear of radius 13/75, then a diagonal to a top
            // edge inset 43/75; the grip opening is an open notch 38/75 deep
            // reaching the fold, square at the fold and rounded (SR) at top.
            const earH = handle * (fefco ? 47 / 75.5 : window112290 ? 47 / 75 : 42 / 75);
            const earR = fefco || window112290 ? Math.min(hw * 0.08, handle * (13 / 75)) : Math.min(hw * 0.08, handle * (18 / 75));
            const stepW = handle * (fefco ? 17.4 / 75.5 : window112290 ? 17 / 75 : 12 / 75);
            handlePoly = window112290 ? [
                pt(hx0, -roof),
                pt(hx0, -roof - earH),
                ...arcPts(hx0 + earR, -roof - earH, earR, Math.PI, Math.PI * 2, 24),
                pt(hx0 + 2 * earR + stepW, -roof - handle),
                pt(hx1 - 2 * earR - stepW, -roof - handle),
                ...arcPts(hx1 - earR, -roof - earH, earR, Math.PI, Math.PI * 2, 24),
                pt(hx1, -roof),
            ] : [
                pt(hx0, -roof),
                ...arcPts(hx0 + earR, -roof - earH, earR, Math.PI, Math.PI * (fefco ? 2 : 1.8), fefco ? 48 : 8),
                pt(hx0 + 2 * earR + stepW, -roof - handle),
                pt(hx1 - 2 * earR - stepW, -roof - handle),
                ...arcPts(hx1 - earR, -roof - earH, earR, Math.PI * (fefco ? 1 : 1.2), Math.PI * 2, fefco ? 48 : 8),
                pt(hx1, -roof),
            ];
            const cutW = fefco ? Math.min(90, L * 0.3) : Math.min(L / 3, Math.max(20, hw - 2 * (2 * earR + stepW) - 10));
            const cutH = fefco ? Math.min(30, handle * 0.4, cutW) : handle * (38 / 75);
            const cutR = fefco ? Math.min(cutW / 2, (cutH - 0.15) / 2) : Math.min(12, cutW * 0.15, cutH * 0.35);
            const cx = x0 + L / 2;
            handleHoles = window112290 ? [[
                pt(cx - cutW / 2, -roof),
                pt(cx - cutW / 2, -roof - cutH + cutR),
                ...arcPts(cx - cutW / 2 + cutR, -roof - cutH + cutR, cutR, Math.PI, Math.PI * 1.5, 12),
                pt(cx + cutW / 2 - cutR, -roof - cutH),
                ...arcPts(cx + cutW / 2 - cutR, -roof - cutH + cutR, cutR, Math.PI * 1.5, Math.PI * 2, 12),
                pt(cx + cutW / 2, -roof),
            ]] : [roundedRect(cx - cutW / 2, -roof - (fefco ? handle * 0.7 : cutH), cutW, cutH - 0.15, cutR, fefco ? 24 : 4)];
            handleCreases = fefco ? [{ a: pt(hx0, -roof), b: pt(hx1, -roof) }] : [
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
            const peak = fefco ? roof + W / 12 : W * (131.392 / 150);
            const archR = W * (20 / 150);
            const archCy = -peak + archR;
            // Pacdora 112310 slot width (HX) in the recorded drawings is 3 mm
            // for paper/N/F/E, 4 mm at E-flute's 2 mm top (live Chrome
            // 2026-12-25) and 6 / 8 / 10 mm at the recorded B / C-BE / A
            // calipers; it is not twice the Offset (N-flute Offset is 1 mm
            // but its slot is still 3 mm). An explicit Offset edit still
            // drives the slot, as before; only the default is recorded.
            const recordedSlot = params.measuredPaperPreset && L === 302 && W === 152 && D === 182
                ? ({ 0.2: 3, 0.26: 3, 0.27: 3, 0.32: 3, 0.33: 3, 0.35: 3, 0.42: 3, 0.46: 3, 0.5: 3, 0.55: 3, 1: 3, 1.2: 3, 1.5: 3, 2: 4, 3: 6, 4: 8, 5: 10 } as Record<number, number>)[params.thickness]
                : undefined;
            // 112290 slide slot (HX) follows the board, not the width:
            // 3 mm on paper/N/F/E, then 6 / 8 / 10 mm at B / C-BE / A.
            // Its top sits 25 mm below the gable peak and its foot at W/3.
            const slotW = fefco ? Math.max(0.2, params.flapSizes?.fefcoOffset !== undefined ? 2 * detail('fefcoOffset', 1.5, 0, 5) : recordedSlot ?? 3)
                : window112290 ? Math.max(3, 2 * t) : Math.max(2, W * 0.02);
            const slotH = window112290 ? Math.max(10, peak - 25 - W / 3) : W * (56 / 150);
            const slotCy = window112290 ? -(peak - 25 + W / 3) / 2 : -W * (78 / 150);
            const flapW = window112290 && n === '2' ? W - freeTrim : W;
            panels.push({
                id: `top-gable-${n}`,
                name: `Gable Flap ${n}`,
                polygon: [pt(xs, 0), ...arcPts(xs + W / 2, archCy, archR, Math.PI * 1.15, Math.PI * 1.85, fefco || window112290 ? 32 : 8), pt(xs + flapW, 0)],
                hinge: hinge(pt(xs, 0), pt(xs + flapW, 0)),
                ...(fefco ? { hingeGaps: [{ a: pt(xs + W / 2 - slotW / 2, 0), b: pt(xs + W / 2 + slotW / 2, 0) }] } : {}),
                parentId: `side-${n}`,
                foldAngle: 30,
                side: 'inside',
                ...(fefco
                    ? { slits: (() => {
                        const cx = xs + W / 2;
                        const radius = slotW / 2;
                        const inset = detail('fefcoSlot', 25, 3, Math.min(W / 2, D / 2));
                        const top = -Math.max(radius * 2, peak - inset);
                        const outline = [pt(cx - radius, 0), ...arcPts(cx, top + radius, radius, Math.PI, Math.PI * 2, 8), pt(cx + radius, 0)];
                        return outline.slice(1).map((b, i) => ({ a: outline[i], b }));
                    })() }
                    : { holes: [roundedRect(xs + W / 2 - slotW / 2, slotCy - slotH / 2, slotW, slotH, slotW / 2, window112290 ? 16 : 4)] }),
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
    // Pacdora 112310 K1 is 30 at the recorded 302 x 152 x 182 mm size, not W * 0.2 = 30.4.
    const tabMax = gable ? detail('fefcoSnap', fefco && params.measuredPaperPreset && L === 302 && W === 152 && D === 182 ? 30 : Math.max(4, W * 0.2), 2, W / 2) : undefined;
    const bottom = bottomPanels(bottomOpt, x, L, W, D, t, 'front', W, tabMax);
    if (window112290) {
        // Recorded 112290 snap-lock shape at every size: side flaps step at
        // W/2 with an 8 mm corner (MR), the tongue is L-W-0.5 wide and the
        // back notch clears it by MR a side; corner radius (BR) and relief
        // (RY) follow the board tiers in the recorded grade table. Panel
        // motion/stacking still comes from the shared snap-lock template.
        const corner = t <= 1.2 ? .5 : t <= 2 ? 1 : t <= 3 ? 2 : t <= 4 ? 2.5 : 3;
        const relief = t <= 1.2 ? .3 : t <= 2 ? .7 : t <= 3 ? 1.3 : t <= 4 ? 1.7 : 2;
        const gap = corner, inset = relief + .1;
        const tab = clamp(W * 0.2, 4, tabMax ?? W / 2);
        const deep = W / 2 + tab;
        const mr = Math.min(8, deep / 3, W / 4);
        const tabW = clamp(L - W - .5, 10, Math.max(10, L - 2 * gap));
        const notchW = Math.min(tabW + 2 * mr + .5, Math.max(10, L - 2 * gap - 2 * mr));
        const arc = (cx: number, cy: number, a0: number, a1: number) => arcPts(cx, cy, mr, a0, a1, 12);
        // Local side-flap outline, a = distance from the front-wall edge.
        const sideLocal = [
            pt(inset, 0), pt(gap, relief), pt(gap, deep), pt(W / 2 - mr, deep),
            ...arc(W / 2, deep, Math.PI, Math.PI * 1.5),
            pt(W / 2, W / 2), pt(W - inset, 0),
        ];
        const sideFlap = (x0: number, frontOnLeft: boolean) => {
            const placed = sideLocal.map((q) => pt(frontOnLeft ? x0 + q.x : x0 + W - q.x, D + q.y));
            let area = 0;
            placed.forEach((q, i) => { const r = placed[(i + 1) % placed.length]; area += q.x * r.y - r.x * q.y; });
            return area < 0 ? placed.reverse() : placed;
        };
        const backLocal = [
            pt(inset, 0), pt(gap, relief), pt(gap, deep), pt((L - notchW) / 2 - mr, deep),
            ...arc((L - notchW) / 2, deep, Math.PI, Math.PI * 1.5),
            pt((L - notchW) / 2, W / 2), pt((L + notchW) / 2, W / 2), pt((L + notchW) / 2, deep - mr),
            ...arc((L + notchW) / 2, deep, Math.PI * 1.5, Math.PI * 2),
            pt(L - gap, deep), pt(L - gap, relief), pt(L - inset, 0),
        ];
        const shapes: Record<string, Pt[]> = {
            'bottom-side-1': sideFlap(x.side1, false),
            // Recorded 112290: this flap ends flush with the trimmed free
            // wall (944.5 / 944 / 943 mm overall), not at W - inset. The
            // relief inset tiers (0.4 / 0.8 / 1.4 / 1.8 / 2.1) otherwise
            // push the overall width past the wall on paper and E-flute
            // and step it at calipers where Pacdora's width does not move;
            // the overall height never moves with thickness.
            'bottom-side-2': sideFlap(x.side2, true).map((p) => pt(Math.min(p.x, x.side2 + W - freeTrim), p.y)),
            'bottom-back': backLocal.map((q) => pt(x.back + q.x, D + q.y)),
            'bottom-front': [pt(x.front + inset, D), pt(x.front + (L - tabW) / 2, D + W / 2),
                pt(x.front + (L + tabW) / 2, D + W / 2), pt(x.front + L - inset, D)],
            'bottom-front-tab': [
                pt(x.front + (L - tabW) / 2, D + W / 2), pt(x.front + (L - tabW) / 2, D + deep - mr),
                ...arc(x.front + (L - tabW) / 2 + mr, D + deep - mr, Math.PI, Math.PI / 2),
                pt(x.front + (L + tabW) / 2 - mr, D + deep),
                ...arc(x.front + (L + tabW) / 2 - mr, D + deep - mr, Math.PI / 2, 0),
                pt(x.front + (L + tabW) / 2, D + W / 2),
            ],
        };
        for (const panel of bottom) if (shapes[panel.id]) panel.polygon = shapes[panel.id];
        const tabPanel = bottom.find((panel) => panel.id === 'bottom-front-tab');
        if (tabPanel) tabPanel.hinge = hinge(pt(x.front + (L - tabW) / 2, D + W / 2), pt(x.front + (L + tabW) / 2, D + W / 2));
    }
    panels.push(...bottom);
    if (window112290) {
        // Only the free side wall itself is trimmed; its gable and bottom
        // flaps already end at the trimmed edge / gap above.
        const ratio = (W - freeTrim) / W;
        const move = (p: Pt) => pt(x.side2 + (p.x - x.side2) * ratio, p.y);
        const side2 = panels.find((panel) => panel.id === 'side-2')!;
        side2.polygon = side2.polygon.map(move);
        if (side2.hinge) side2.hinge = { a: move(side2.hinge.a), b: move(side2.hinge.b) };
    }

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
              return { ...p, holes: [...(p.holes ?? []), roundedRect(x.front + (L - winW) / 2, (D - winH) / 2, winW, winH, winR, window112290 ? 16 : 4)] };
          })
        : withWindow(panels, 'front', options.window);
    return withMotion(withWin, top);
}

/**
 * Takeaway tray box with carry handle (Pacdora style): center base with four walls,
 * four corner locking tabs on the side walls, slotted side top flaps, and front/back
 * half-roofs rising into twin carry-handle panels.
 *
 * Assembly sequence: fold the four locking ears, raise the handle walls, raise the
 * side walls and slotted flaps, then close the roofs and bring the handles together.
 *
 * Pacdora model 121082, 203 × 150 × 52 mm. Keep the base size and wall depth
 * fixed when the roof leaves change width and height for the selected material.
 */
export function trayCarryHandlePanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const options = params.options ?? {};

    const { inset, gap, radius, ear } = carryBoard(params);
    const root = inset - radius;
    const wallW   = L - 2 * inset;
    const fields  = carryHandleSettings(params);
    const roof    = (W - gap) / 2;
    const handle  = Math.max(20, W / 2);           // handle-panel height

    /* ── locking ear geometry ───────────────────────────────────── */
    const earR       = ear?.cap ?? Math.min(W / 10, D * 0.3, wallW * 0.15);
    const earLeft    = ear?.left ?? -(D + W / 4) - earR;
    const earRight   = earLeft + (ear ? 30 : 2 * earR);
    const earBaseR   = Math.min(8, W * (8 / 150), D * 0.16);
    const shoulderX  = ear?.tip ?? -(D + inset + 2);
    const relief     = ear?.relief ?? 2 * inset;
    const notchDepth = ear?.notch ?? D / 2 + 1;

    const backEarStart = -D + inset;
    const backEarArc   = backEarStart + earR;
    const backEarLip   = -notchDepth;
    const backEarBase  = -relief;

    const frontEarStart = W + relief;
    const frontEarArc   = frontEarStart + earR;
    const frontEarBase  = W + D - inset;
    const frontEarLip   = W + notchDepth;

    // Back and front ears share the same root relief. The thicker board has
    // a straight between the two quarter rounds at the tip of the ear.
    const rootJoin = (front: boolean) => {
        const end = pt(inset - relief, -relief);
        const angle = tangentAngle(pt(root, -radius), radius, end);
        const corner = arcPts(root, -radius, radius, 0, angle, 6);
        return [...corner, end].map(({ x, y }) => pt(x, front ? W - y : y));
    };
    const cap = (y: number) => [
        ...arcPts(earLeft + earR, y, earR, Math.PI, 1.5 * Math.PI, 12),
        ...arcPts(earRight - earR, y, earR, 1.5 * Math.PI, 2 * Math.PI, 12).slice(earRight - earLeft > 2 * earR + 1e-6 ? 0 : 1),
    ];

    // The bottom of the ear's slot: round, and the sloping shoulder runs off it without a corner.
    const notch = (lip: number, shoulderY: number) => {
        const c = pt(earRight + inset, lip);
        return arcPts(c.x, c.y, inset, Math.PI, tangentAngle(c, inset, pt(shoulderX, shoulderY)), 10);
    };

    /* ── wall polygons ──────────────────────────────────────────── */
    const backWallPoly: Pt[] = [
        pt(root, 0),
        ...arcPts(root, -radius, radius, Math.PI / 2, 0, 4).slice(1),
        pt(inset, -radius), pt(inset, -D), pt(L - inset, -D), pt(L - inset, -radius),
        ...arcPts(L - root, -radius, radius, Math.PI, Math.PI / 2, 4).slice(1),
        pt(L - root, 0),
    ];
    const frontWallPoly: Pt[] = [
        pt(root, W),
        ...arcPts(root, W + radius, radius, -Math.PI / 2, 0, 4).slice(1),
        pt(inset, W + radius), pt(inset, W + D), pt(L - inset, W + D), pt(L - inset, W + radius),
        ...arcPts(L - root, W + radius, radius, -Math.PI, -Math.PI / 2, 4).slice(1),
        pt(L - root, W),
    ];

    /* ── locking ear polygons ───────────────────────────────────── */
    const backEarLeftPoly: Pt[] = [
        ...(ear ? rootJoin(false) : arcPts(0, -inset, inset, 0, -Math.PI / 2, 4)),
        ...arcPts(earLeft + earBaseR, backEarBase - earBaseR, earBaseR, Math.PI / 2, Math.PI, 8),
        ...cap(backEarArc),
        ...notch(backEarLip, backEarStart),
        pt(shoulderX, backEarStart),
        pt(0, backEarStart),
        pt(inset, -D),
    ];
    const frontEarLeftPoly: Pt[] = [
        ...(ear ? rootJoin(true) : arcPts(0, W + inset, inset, 0, Math.PI / 2, 4)),
        pt(shoulderX, frontEarStart),
        ...notch(frontEarLip, frontEarStart).reverse(),
        ...cap(frontEarArc).reverse(),
        ...arcPts(earLeft + earBaseR, frontEarBase - earBaseR, earBaseR, Math.PI, Math.PI / 2, 8),
        pt(0, frontEarBase),
        pt(inset, W + D),
    ];
    const mirrorEarX = (pts: Pt[]) =>
        pts.slice().reverse().map((p) => pt(L - p.x, p.y));

    /* ── base + 4 walls + 4 ears + 2 side walls ────────────────── */
    const panels: Panel[] = [
        { id: 'base',  name: 'Base',  polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back', name: 'Back', polygon: backWallPoly,
            hinge: hinge(pt(root, 0), pt(L - root, 0)), parentId: 'base', foldAngle: 90, side: 'outside',
        },
        {
            id: 'front', name: 'Front', polygon: frontWallPoly,
            hinge: hinge(pt(root, W), pt(L - root, W)), parentId: 'base', foldAngle: 90, side: 'outside',
        },
        {
            id: 'back-ear-left', name: 'Back Lock Ear Left', polygon: backEarLeftPoly,
            hinge: hinge(pt(inset, -D), pt(inset, -radius)),
            parentId: 'back', foldAngle: 90, side: 'inside', stackLayer: 1,
        },
        {
            id: 'back-ear-right', name: 'Back Lock Ear Right', polygon: mirrorEarX(backEarLeftPoly),
            hinge: hinge(pt(L - inset, -D), pt(L - inset, -radius)),
            parentId: 'back', foldAngle: 90, side: 'inside', stackLayer: 1,
        },
        {
            id: 'front-ear-left', name: 'Front Lock Ear Left', polygon: frontEarLeftPoly,
            hinge: hinge(pt(inset, W + radius), pt(inset, W + D)),
            parentId: 'front', foldAngle: 90, side: 'inside', stackLayer: 1,
        },
        {
            id: 'front-ear-right', name: 'Front Lock Ear Right', polygon: mirrorEarX(frontEarLeftPoly),
            hinge: hinge(pt(L - inset, W + radius), pt(L - inset, W + D)),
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
    const earW        = Math.min(15, wallW * 0.08, handle * 0.2);
    const handleEarR  = earW / 2;
    const crownSegments = 24;
    const CUT_STEPS = 12; // a quarter of the hand hole, and of the flap that covers half of it
    // T2 joins the 15 mm crown to a 7.5 × 25 slope via a tangent fillet.
    const slope = Math.atan(7.5 / 25);
    const earStem = ear ? 50 - radius * (1 - Math.sin(slope)) : handle * (48.931 / 75);
    const topInset = inset + (ear ? earW + radius * Math.cos(slope) + 7.5 : Math.min(23.937, wallW * .12));
    const cutH        = fields.gableHT.value;
    const cutR        = cutH / 2;
    const cutStraight = fields.gableSD.value - cutH;
    const cx   = L / 2;
    const hx0  = cx - cutStraight / 2;
    const hx1  = cx + cutStraight / 2;

    for (const id of ['back', 'front'] as const) {
        const dir   = id === 'back' ? -1 : 1;
        const yWall = dir < 0 ? -D      : W + D;
        const yRoof = yWall + dir * roof;
        const openingTop = id === 'back' ? yRoof - cutH : yRoof;
        const hole = roundedRect(cx - cutStraight / 2 - cutR, openingTop,
            cutStraight + cutH, cutH, cutR, CUT_STEPS);
        // Left half, from the roof crease up its ear and round into the slanted end, for the back one.
        const stemY = -earStem;
        const cornerC = pt(inset + earW, stemY - radius);
        const half = [
            pt(inset, 0),
            ...arcPts(inset + handleEarR, stemY, handleEarR, Math.PI, 2 * Math.PI, crownSegments),
            ...arcPts(cornerC.x, cornerC.y, radius, Math.PI / 2, tangentAngle(cornerC, radius, pt(topInset, -handle)), 6).slice(1),
            pt(topInset, -handle),
        ];
        const backHandle = [...half, ...half.slice().reverse().map((p) => pt(L - p.x, p.y))];
        const handlePoly = dir < 0 ? backHandle.map((p) => pt(p.x, yRoof + p.y)) : backHandle.slice().reverse().map((p) => pt(p.x, yRoof - p.y));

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
                creases: [
                    { a: pt(inset, yRoof), b: pt(hx0, yRoof) },
                    { a: pt(hx1, yRoof), b: pt(L - inset, yRoof) },
                ],
                parentId: `top-${id}`, foldAngle: -90, side: 'outside',
                holes: [hole],
            },
        );

        // One retained lip folds through the matching open hole in the other handle.
        if (id === 'back') {
            const mid = openingTop + cutR;
            const left = hx0;
            const right = hx1;
            panels.push({
                id: 'back-grip-upper', name: 'Handle grip flap',
                polygon: [
                    ...arcPts(left, mid, cutR, Math.PI, 1.5 * Math.PI, CUT_STEPS),
                    ...arcPts(right, mid, cutR, 1.5 * Math.PI, 2 * Math.PI, CUT_STEPS),
                ],
                parentId: 'handle-back', hinge: hinge(pt(left, openingTop), pt(right, openingTop)),
                foldAngle: 90, foldStage: [0.82, 1], side: 'outside',
            });
        }
    }
    /* ── side top-flaps (Pacdora curved shoulder + center slot) ─── */
    const flapLen    = fields.gableHR1.value;
    const flatH      = W * (32.604192 / 150);
    const tipInset   = flapLen * (7.176 / 73);
    const shoulder   = W * (13.612994 / 150);
    // In the folded end view, the slot swings around the side-wall hinge.
    // Seat its lip on the inner quadrant of the crown, just past the high point.
    const crownX = inset + handleEarR;
    const seatOnCrown = 0;
    const lockAngle = Math.atan2(crownX + handleEarR * Math.cos(seatOnCrown), earStem + handleEarR * Math.sin(seatOnCrown));
    // The slot starts at the crease and ends just past the ears' tops, which spring through it.
    const slotH = Math.min(4, flatH / 4);
    const slotEnd = Math.min(flapLen - slotH, earStem + handleEarR + 0.069);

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
            12,
        );
        polygon.push(pt(xTip, y1));
        appendCubic(
            polygon,
            pt(xTip, y1),
            pt(xTip, y1 + shoulder * (5.443586 / 13.612994)),
            pt(xTip - dir * curveInset, y1 + shoulder * (10.536883 / 13.612994)),
            bottomShoulder,
            12,
        );
        polygon.push(pt(hx, W));
        panels.push({
            id: `${sideId}-flap`,
            name: `${isLeft ? 'Left' : 'Right'} Top Flap`,
            polygon,
            hinge: hinge(pt(hx, 0), pt(hx, W)),
            parentId: sideId, foldAngle: lockAngle * 180 / Math.PI, side: 'outside',
            holes: [roundedRect(isLeft ? hx - slotEnd : hx, (W - slotH) / 2, slotEnd, slotH, slotH / 2, 8)],
        });
    }

    /* ── fold-stage choreography (Pacdora step-by-step from images) ────────── */
    const stages: Record<string, Motion> = {
        // First stand the four locking ears on the flat net.
        'back-ear-left':   { foldStage: [0.00, 0.14] },
        'back-ear-right':  { foldStage: [0.00, 0.14] },
        'front-ear-left':  { foldStage: [0.00, 0.14] },
        'front-ear-right': { foldStage: [0.00, 0.14] },
        // Raise the handle walls, followed by the two short tray walls.
        back:              { foldStage: [0.14, 0.32] },
        front:             { foldStage: [0.14, 0.32] },
        left:              { foldStage: [0.36, 0.51] },
        right:             { foldStage: [0.36, 0.51] },
        // The end cards rise with their walls, then lean over the joined handle ears.
        'left-flap':       { foldStage: [0.68, 0.72] },
        'right-flap':      { foldStage: [0.68, 0.72] },
        // The handles remain upright as the two roof panels close.
        'top-back':        { foldStage: [0.51, 0.68] },
        'top-front':       { foldStage: [0.51, 0.68] },
        'handle-back':     { foldStage: [0.51, 0.68] },
        'handle-front':    { foldStage: [0.51, 0.68] },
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
    const value = params.flapSizes?.bleed;
    const panels = handleBoxPanels(params, 'gable');
    const measured = measuredGable112290(params);
    if (measured) return measured(panels,
        typeof value === 'number' && Number.isFinite(value) ? clamp(toMm(value, params.unit), 0, 10) : undefined);
    if (params.style !== 'fefco-0217') {
        // A bleed edit applies at every size, and 112290 bleed follows the
        // board (3 mm paper, 5 mm corrugated in the recorded grades), not
        // the 3 mm default the generic result used for every stock.
        const edited = typeof value === 'number' && Number.isFinite(value) ? clamp(toMm(value, params.unit), 0, 10) : undefined;
        const window112290 = params.style === 'gable' && !!params.options?.window && (params.options.bottom ?? 'snap-lock') === 'snap-lock';
        const bleed = edited ?? (window112290 ? (dims(params).t <= .8 ? 3 : 5) : undefined);
        const sheet = buildDielineResult(panels, bleed === undefined ? {} : { bleed });
        return window112290 && bleed === 0 ? { ...sheet, bleedPath: '' } : sheet;
    }
    const hole = panels.find((panel) => panel.id === 'handle-front')?.holes?.[0];
    const topY = hole ? Math.min(...hole.map((point) => point.y)) : 0;
    const topEdge = hole?.filter((point) => Math.abs(point.y - topY) < 0.0001).sort((a, b) => a.x - b.x);
    const creaseHoleEdges = topEdge && topEdge.length >= 2 ? [{ a: topEdge[0], b: topEdge[topEdge.length - 1] }] : [];
    const fallback = { ...buildDielineResult(panels, { creaseHoleEdges, bleed: typeof value === 'number' && Number.isFinite(value) ? clamp(toMm(value, params.unit), 0, 10) : 5 }), dxfBleed: true };
    return fefco112310Reference(params, panels, fallback) ?? fallback;
}

export function generateCarryHandle(params: BoxParams): DielineResult {
    const panels = trayCarryHandlePanels(params);
    const bleed = carryHandleSettings(params).gableBleed.value;
    const measured = carry121082Profile(params);
    if (measured) return measured.draw(panels, bleed);
    const grip = panels.find((panel) => panel.id === 'back-grip-upper');
    return buildDielineResult(panels, { creaseHoleEdges: grip?.hinge ? [grip.hinge] : [], bleed });
}

/** Pacdora "Flip Top Box with Front Tab Lock" net and step-by-step closure. */
export function flipTopPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    // Pacdora front-tab-lock net: two 380×290 faces joined by 57 mm walls.
    // The source dieline adds board thickness to the side margins and lower face.
    const side = D + t;
    const x0 = side;
    const x1 = x0 + L;
    const y0 = 0;
    const y1 = D;
    const y2 = D + W;
    const y3 = 2 * D + W;
    const y4 = 2 * D + 2 * W + t;
    const y5 = y4 + D;
    const shoulder = Math.min(7, side * 0.13, Math.max(1, D / 6));
    const center = x0 + L / 2;
    const slotW = Math.min(L * 0.205, D * 1.4);
    const lockEdge = svgPathToPolylines(pacdoraFlipTopLockPath(L, W, D, t))[0].pts.reverse();
    const lidUpright = 0.34;
    const arrowFolded = 0.50;

    const sidePanel = (top: number, bottom: number, left: boolean): Pt[] =>
        left
            ? [pt(x0, top), pt(x0, bottom), pt(0, bottom), pt(0, top)]
            : [pt(x1, top), pt(x1, bottom), pt(x1 + side, bottom), pt(x1 + side, top)];
    const endSidePanel = (top: number, bottom: number, left: boolean): Pt[] =>
        left
            ? [pt(x0, top), pt(x0, bottom), pt(0, bottom - shoulder), pt(0, top + shoulder)]
            : [pt(x1, top), pt(x1, bottom), pt(x1 + side, bottom - shoulder), pt(x1 + side, top + shoulder)];
    const diagonalCreases = (top: number, bottom: number, left: boolean) =>
        left
            ? [
                  { a: pt(x0, top), b: pt(0, top + side) },
                  { a: pt(0, bottom - side), b: pt(x0, bottom) },
              ]
            : [
                  { a: pt(x1, top), b: pt(x1 + side, top + side) },
                  { a: pt(x1 + side, bottom - side), b: pt(x1, bottom) },
              ];

    const panels: Panel[] = [
        // The slot belongs to the base front; the curved lock travels with the lid.
        { id: 'base', name: 'Base', polygon: rect(x0, y1, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back', name: 'Back Wall', polygon: rect(x0, y2, L, D),
            hinge: hinge(pt(x0, y2), pt(x1, y2)), parentId: 'base', foldAngle: 90, side: 'outside',
            foldStage: [0.18, lidUpright],
        },
        {
            id: 'lid', name: 'Lid', polygon: rect(x0, y3, L, W + t),
            hinge: hinge(pt(x0, y3), pt(x1, y3)), parentId: 'back', foldAngle: 90, side: 'outside',
            // Once the rim is formed, open flat behind the upright back wall, then close over the tray.
            foldStage: [arrowFolded, 1],
            foldCurve: [{ at: smoothAt(arrowFolded, 1, 0.70), angle: -90 }],
        },
        {
            id: 'front', name: 'Base Front Wall', polygon: rect(x0, y0, L, D),
            hinge: hinge(pt(x0, y1), pt(x1, y1)), parentId: 'base', foldAngle: 90, side: 'outside',
            // The lock receiver is a slit through the front wall.
            slits: [{ a: pt(center - slotW / 2, D * 0.56), b: pt(center + slotW / 2, D * 0.56) }],
            foldStage: [0.20, 0.36],
        },
        {
            id: 'lid-front-tab', name: 'Lid Lock Tab', polygon: [...lockEdge, pt(x1, y4), pt(x0, y4)],
            hinge: hinge(pt(x0, y4), pt(x1, y4)), parentId: 'lid', foldAngle: 90, side: 'outside',
            // Fold the arrow while the lid is upright so it closes outside the front wall.
            foldStage: [lidUpright, arrowFolded],
        },
    ];

    // Side flaps on both wide faces form the two depth walls when the lid closes.
    for (const [id, top, bottom, parentId, stage] of [
        ['base', y1, y2, 'base', [0.00, 0.15]],
        ['lid', y3, y4, 'lid', [0.00, 0.15]],
    ] as const) {
        for (const sideName of ['left', 'right'] as const) {
            const left = sideName === 'left';
            const key = `${id}-${sideName}`;
            panels.push({
                id: key,
                name: `${id === 'lid' ? 'Lid' : 'Base'} ${sideName === 'left' ? 'Left' : 'Right'}`,
                polygon: sidePanel(top, bottom, left),
                hinge: hinge(pt(left ? x0 : x1, top), pt(left ? x0 : x1, bottom)),
                parentId,
                foldAngle: 90,
                side: 'inside',
                creases: diagonalCreases(top, bottom, left),
                foldStage: [stage[0], stage[1]],
            });
        }
    }

    // Short gusset wings at the back wall and the two front-lock edges.
    for (const [id, top, bottom, parentId, stage] of [
        ['back', y2, y3, 'back', [0.00, 0.15]],
        ['front', y0, y1, 'front', [0.00, 0.15]],
        ['lid-front-tab', y4, y5, 'lid-front-tab', [0.00, 0.15]],
    ] as const) {
        for (const sideName of ['left', 'right'] as const) {
            const left = sideName === 'left';
            const x = left ? x0 : x1;
            panels.push({
                id: `${id}-${sideName}`,
                name: `${id === 'back' ? 'Back' : id === 'front' ? 'Front' : 'Lock'} ${sideName === 'left' ? 'Left' : 'Right'} Tab`,
                polygon: id === 'back'
                    ? svgPathToPolylines(pacdoraFlipTopBackDustPath(L, W, D, t, left))[0].pts
                    : endSidePanel(top, bottom, left),
                // Each gusset hinges from the side edge of its wall and folds with that wall,
                // matching the front pair's pivot and single-fold motion.
                hinge: hinge(pt(x, top), pt(x, bottom)),
                parentId,
                foldAngle: 90,
                side: 'inside',
                foldStage: [stage[0], stage[1]],
            });
        }
    }

    return panels;
}
export function generateFlipTop(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const panels = flipTopPanels(params);
    return measuredFrontTab(params, panels) ?? { ...buildDielineResult(panels, { bleed: 5 }), ...pacdoraFlipTopPaths(L, W, D, t) };
}
