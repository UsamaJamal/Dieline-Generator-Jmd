import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { bottomPanels, fillet, slot, withWindow } from './options';
import { clamp, dims, DOWN, edgeWithThumbNotch, flap, hinge, LEFT, RIGHT, roundedTuckFlap, UP } from './parts';

function orientCw(poly: Pt[]): Pt[] {
    return signedArea(poly) < 0 ? [...poly].reverse() : poly;
}

/** Dust flap with small shoulder setback near the hinge so the tuck lock ears clear cleanly. */
function dustFlap(a: Pt, b: Pt, out: Pt, height: number, taper: number, shoulder: number): Pt[] {
    const u = b.x > a.x ? RIGHT : LEFT;
    const sh = Math.min(shoulder, height * 0.25);
    const innerTaper = Math.min(taper * 0.25, sh);
    if (sh < 0.5) return flap(a, b, out, height, taper);
    return orientCw([
        a,
        pt(a.x + u.x * innerTaper, a.y + out.y * sh),
        pt(a.x + u.x * taper, a.y + out.y * height),
        pt(b.x - u.x * taper, b.y + out.y * height),
        pt(b.x - u.x * innerTaper, b.y + out.y * sh),
        b,
    ]);
}

/**
 * Top dust flap of a tuck-top, auto-bottom carton, drawn the way the industry does (Pacdora
 * 102010): on the lid's side (`lidSide`, the hinge end next to the lid wall) it rises almost
 * straight from a small shoulder, so it sits flat against the lid's hinge; on the other side,
 * where the tuck flap slides in past it, it steps in with a chamfer and leans in all the way to a
 * rounded top corner. `a`→`b` is the hinge, `lidSide` says which end is next to the lid wall.
 */
function autoBottomDust(a: Pt, b: Pt, out: Pt, height: number, lidSide: 'a' | 'b'): Pt[] {
    const w = Math.hypot(b.x - a.x, b.y - a.y);
    const shoulder = clamp(w * 0.058, 1, 3.5);
    const step = clamp(w * 0.05, 0.8, 3);
    const lean = 0.23; // the tuck side leans in this much per mm of height
    const r = clamp(height * 0.24, 2, 9);
    const top = Math.max(shoulder + 2, w - step - lean * (height - 3 * step));
    // u across from the lid side, v out from the hinge.
    const local = fillet(
        [pt(0, 0), pt(shoulder, shoulder), pt(shoulder + 1, height), pt(top, height), pt(w - step, 3 * step), pt(w, 2 * step), pt(w, 0)],
        3,
        r,
    );
    const from = lidSide === 'a' ? a : b;
    const to = lidSide === 'a' ? b : a;
    const ux = (to.x - from.x) / w;
    const uy = (to.y - from.y) / w;
    return orientCw(local.map((q) => pt(from.x + ux * q.x + out.x * q.y, from.y + uy * q.x + out.y * q.y)));
}

/**
 * Tuck end cartons (folding boxboard). Inside size: length (front panel width),
 * width (side panel width) and depth (height).
 *
 * Built on the neutral centerline (`foldPlane: 'center'`) with:
 * - Thickness compensation (`L + t`, `W + t`, `D + t`) so folded cavity equals `L × W × D`
 * - Rounded ECMA/Pacdora tuck flaps with side friction ear-lock reliefs
 * - Semicircular thumb notches on receiving wall openings
 * - Sequenced folding choreography; the tuck flaps follow their lids (foldFollow) and slide in behind the wall
 */
export function tuckEndPanels(params: BoxParams, mode: 'reverse' | 'straight'): Panel[] {
    const { L, W, D, t } = dims(params);
    const options = params.options ?? {};
    const bottom = options.bottom ?? 'tuck';
    const hang = !!options.hangTab;

    const Lk = L + t;
    const Wk = W + t;
    const Dk = D + t;

    // Tuck top over a self-locking (snap / auto lock) bottom: the industry's "tuck end, auto bottom"
    // carton (Pacdora 102010), whose top differs from a plain tuck end's: a shallower tuck (a quarter
    // of the width), lean dust flaps and no thumb notch.
    const autoBottom = bottom !== 'tuck';

    const glue = clamp(W * 0.3, 8, 15);
    const glueTaper = Math.min(glue * 0.6, D / 4);
    const tuck = Math.min(autoBottom ? clamp(Wk * 0.25, 8, 25) : clamp(W * 0.35, 8, 25), D / 2);
    const tuckR = autoBottom ? clamp(tuck * 0.53, 3, 10) : clamp(tuck * 0.45, 3, 10);
    const tuckInset = clamp(t * 2, 0.8, 2.5);
    const tuckLock = clamp(t * 2.5, 1.2, 3.5);
    const dust = Math.min(L * 0.45, Wk * 0.85);
    const dustTaper = Math.min(dust * 0.3, Wk * 0.22);
    const dustShoulder = clamp(t * 2.2, 0.8, 3);
    const tab = clamp(D * 0.3, 25, 50);
    const notchR = Math.min(clamp(L * 0.09, 5, 11), D * 0.13);

    const xBack = 0;
    const xSide1 = Lk;
    const xFront = Lk + Wk;
    const xSide2 = 2 * Lk + Wk;

    const topParent = hang ? 'front' : 'back';
    const bottomOn = mode === 'reverse' ? (topParent === 'back' ? 'front' : 'back') : topParent;
    const xTop = hang ? xFront : xBack;

    // Thumb notches belong on the open edge opposite the lid (never on the hang-tab back top).
    const frontTopNotch = !hang && !autoBottom;
    const frontBottomNotch = bottom === 'tuck' && bottomOn === 'back';
    const backBottomNotch = bottom === 'tuck' && bottomOn === 'front';

    const wallPolygon = (x0: number, yTop: number, topNotch: boolean, bottomNotch: boolean): Pt[] => {
        const top = topNotch ? edgeWithThumbNotch(pt(x0, yTop), pt(x0 + Lk, yTop), DOWN, notchR, 8) : [pt(x0, yTop), pt(x0 + Lk, yTop)];
        const bot = bottomNotch ? edgeWithThumbNotch(pt(x0 + Lk, Dk), pt(x0, Dk), UP, notchR, 8) : [pt(x0 + Lk, Dk), pt(x0, Dk)];
        return [...top, ...bot];
    };

    const back: Panel = {
        id: 'back',
        name: 'Back',
        polygon: wallPolygon(xBack, hang ? -tab : 0, false, backBottomNotch),
        foldAngle: 0,
        side: 'outside',
    };
    if (hang) {
        const euroW = Math.min(L * 0.4, 32);
        back.holes = [slot(xBack + Lk / 2, -tab / 2, euroW, 8)];
    }

    const panels: Panel[] = [
        back,
        {
            id: 'side-1',
            name: 'Side 1',
            polygon: rect(xSide1, 0, Wk, Dk),
            hinge: hinge(pt(xSide1, 0), pt(xSide1, Dk)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.0, 0.22],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: wallPolygon(xFront, 0, frontTopNotch, frontBottomNotch),
            hinge: hinge(pt(xFront, 0), pt(xFront, Dk)),
            parentId: 'side-1',
            foldAngle: 90,
            foldStage: [0.05, 0.26],
            side: 'outside',
        },
        {
            id: 'side-2',
            name: 'Side 2',
            polygon: rect(xSide2, 0, Wk, Dk),
            hinge: hinge(pt(xSide2, 0), pt(xSide2, Dk)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.1, 0.3],
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: flap(pt(0, 0), pt(0, Dk), LEFT, glue, glueTaper),
            hinge: hinge(pt(0, 0), pt(0, Dk)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.1, 0.3],
            foldBiasDeg: 0.4,
            side: 'inside',
        },
        {
            id: 'top-lid',
            name: 'Top Lid',
            polygon: rect(xTop, -Wk, Lk, Wk),
            hinge: hinge(pt(xTop, 0), pt(xTop + Lk, 0)),
            parentId: topParent,
            foldAngle: 90,
            foldStage: [0.72, 0.92],
            foldBiasDeg: -0.25,
            side: 'outside',
        },
        {
            id: 'top-tuck',
            name: 'Top Tuck',
            polygon: orientCw(
                roundedTuckFlap(pt(xTop, -Wk), pt(xTop + Lk, -Wk), UP, tuck, tuckR, {
                    inset: tuckInset,
                    lockDepth: tuckLock,
                    segments: 6,
                }),
            ),
            hinge: hinge(pt(xTop, -Wk), pt(xTop + Lk, -Wk)),
            parentId: 'top-lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            foldBiasDeg: 0.45,
            side: 'inside',
        },
    ];

    const walls = { back: xBack, side1: xSide1, front: xFront, side2: xSide2 };
    const bottoms = bottomPanels(bottom, walls, Lk, Wk, Dk, t, bottomOn).map((p): Panel => {
        if (p.id === 'bottom-lid') {
            return { ...p, foldStage: [0.4, 0.58], foldBiasDeg: -0.25 };
        }
        if (p.id === 'bottom-tuck') {
            const xl = bottomOn === 'front' ? xFront : xBack;
            return {
                ...p,
                polygon: orientCw(
                    roundedTuckFlap(pt(xl, Dk + Wk), pt(xl + Lk, Dk + Wk), DOWN, tuck, tuckR, {
                        inset: tuckInset,
                        lockDepth: tuckLock,
                        segments: 6,
                    }),
                ),
                foldFollow: 'tuck',
                foldBiasDeg: 0.45,
            };
        }
        if (p.id.startsWith('bottom-dust-')) {
            const xs = p.id.endsWith('1') ? xSide1 : xSide2;
            return {
                ...p,
                polygon: dustFlap(pt(xs, Dk), pt(xs + Wk, Dk), DOWN, dust, dustTaper, dustShoulder),
                foldStage: [0.28, 0.44],
                foldBiasDeg: 0.5,
            };
        }
        // 1-2-3 bottom: its flaps carry their own (Pacdora) order and stacking, see SNAP_LOCK_MOTION.
        if (bottom === 'snap-lock') return p;
        return {
            ...p,
            foldStage: p.id.includes('side') ? [0.28, 0.46] : [0.42, 0.6],
            foldBiasDeg: p.id.includes('side') ? 0.5 : p.id === 'bottom-back' ? 0.2 : -0.2,
        };
    });

    if (bottom === 'tuck') {
        panels.push(...bottoms.filter((p) => !p.id.startsWith('bottom-dust')));
    }

    for (const [sideId, x] of [
        ['side-1', xSide1],
        ['side-2', xSide2],
    ] as const) {
        const n = sideId.slice(-1);
        panels.push({
            id: `top-dust-${n}`,
            name: `Top Dust Flap ${n}`,
            polygon: autoBottom
                ? // Straight on the end next to the lid's wall, leaning on the other (Pacdora 102010).
                  autoBottomDust(pt(x, 0), pt(x + Wk, 0), UP, Math.min(Wk * 0.63, L * 0.45), sideId === 'side-1' ? 'a' : 'b')
                : dustFlap(pt(x, 0), pt(x + Wk, 0), UP, dust, dustTaper, dustShoulder),
            hinge: hinge(pt(x, 0), pt(x + Wk, 0)),
            parentId: sideId,
            foldAngle: 90,
            foldStage: [0.58, 0.76],
            foldBiasDeg: 0.5,
            side: 'inside',
        });
        if (bottom === 'tuck') panels.push(bottoms.find((p) => p.id === `bottom-dust-${n}`)!);
    }
    if (bottom !== 'tuck') panels.push(...bottoms);

    if (hang) {
        const euroW = Math.min(L * 0.4, 32);
        panels.push({
            id: 'hang-tab',
            name: 'Hang Tab (inner ply)',
            polygon: rect(xBack, -2 * tab, Lk, tab),
            hinge: hinge(pt(xBack, -tab), pt(xBack + Lk, -tab)),
            parentId: 'back',
            foldAngle: 180,
            // The second ply is glued down at the factory while the sheet is still flat.
            foldStage: [0, 0.16],
            foldBiasDeg: -0.3,
            side: 'inside',
            holes: [slot(xBack + Lk / 2, -1.5 * tab, euroW, 8)],
        });
    }

    return withWindow(panels, 'front', options.window);
}

function buildTuckResult(params: BoxParams, mode: 'reverse' | 'straight'): DielineResult {
    const { L, W, D, t } = dims(params);
    return buildDielineResult(tuckEndPanels(params, mode), {
        foldPlane: 'center',
        sizes: {
            inner: { length: round(L), width: round(W), depth: round(D) },
            knife: { length: round(L + t), width: round(W + t), depth: round(D + t) },
            outer: { length: round(L + 2 * t), width: round(W + 2 * t), depth: round(D + 2 * t) },
            foldOffset: round(t),
        },
    });
}

export function generateReverseTuck(params: BoxParams): DielineResult {
    return buildTuckResult(params, 'reverse');
}

export function generateStraightTuck(params: BoxParams): DielineResult {
    return buildTuckResult(params, 'straight');
}
