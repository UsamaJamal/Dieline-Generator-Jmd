import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { add, arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, roundedRect, slot, withWindow } from './options';
import { chamferFlap, clamp, dims, DOWN, flap, hinge, LEFT, RIGHT, UP } from './parts';
import { trayPanels, withTrayStages } from './trays';

/**
 * Self-locking tray (FEFCO 0422 family, glue free). The front and back walls are double: the
 * inner wall folds down inside the outer one, trapping the side walls' corner flaps, and its
 * two lock tabs push into slots in the base. Origin at the base's top-left:
 *
 *               [ inner back ]
 *         [cf]  [ back wall  ]  [cf]
 *   [left]      [    base    ]      [right]
 *         [cf]  [ front wall ]  [cf]
 *               [ inner front]
 */
export function selfLockTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const tabH = Math.max(2 * t, 3);
    const tabW = clamp(L * 0.12, 8, 30);
    const tabChamfer = tabH * 0.4;
    const inner = D - tabH;
    const corner = Math.min(L * 0.4, D * 2);
    const cornerTaper = Math.min(corner * 0.3, D * 0.3);
    const slotH = Math.max(2 * t, 2);
    const tabXs = [L * 0.25 - tabW / 2, L * 0.75 - tabW / 2];

    // Inner wall hinged on the outer wall's rim at y = rim, growing away from the base (dir -1 = up).
    const innerWall = (id: 'back' | 'front', rim: number, dir: 1 | -1): Panel => {
        const free = rim + dir * inner;
        const tip = free + dir * tabH;
        const tabs = tabXs.flatMap((x) => [pt(x, free), pt(x + tabChamfer, tip), pt(x + tabW - tabChamfer, tip), pt(x + tabW, free)]);
        const polygon: Pt[] = [pt(t, rim), pt(t, free), ...tabs, pt(L - t, free), pt(L - t, rim)];
        return {
            id: `inner-${id}`,
            name: `Inner ${id === 'back' ? 'Back' : 'Front'} Wall`,
            polygon,
            hinge: hinge(pt(t, rim), pt(L - t, rim)),
            parentId: id,
            foldAngle: 180,
            // One inner wall at a time: swinging over together they would meet above the base.
            foldStage: id === 'back' ? [0.62, 0.81] : [0.81, 1],
            side: 'inside',
        };
    };

    // Erecting order: the side walls rise with their corner flaps folded in square, then the outer
    // end walls rise outside those flaps, and last the inner end walls fold down over them.

    // The lock tabs land on the base just inside the long edges.
    const slots = tabXs.flatMap((x) => [rect(x - 0.5, t, tabW + 1, slotH), rect(x - 0.5, W - t - slotH, tabW + 1, slotH)]);

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside', holes: slots },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, -D, L, D),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        innerWall('back', -D, -1),
        innerWall('front', W + D, 1),
    ];

    // Corner flaps on the side walls' ends: tapered at the rim end, they fold in along the long walls.
    const corners: [string, 'left' | 'right', number, number, Pt][] = [
        ['left-back', 'left', 0, -D, UP],
        ['left-front', 'left', 0, -D, DOWN],
        ['right-back', 'right', L, L + D, UP],
        ['right-front', 'right', L, L + D, DOWN],
    ];
    for (const [id, parentId, xBase, xRim, out] of corners) {
        const y = out === UP ? 0 : W;
        panels.push({
            id: `corner-${id}`,
            name: `Corner Flap ${id.replace('-', ' ')}`,
            polygon: flap(pt(xBase, y), pt(xRim, y), out, corner, 0, cornerTaper),
            hinge: hinge(pt(xBase, y), pt(xRim, y)),
            parentId,
            foldAngle: 90,
            foldStage: [0.18, 0.42],
            side: 'inside',
        });
    }
    return panels;
}

export function generateSelfLockTray(params: BoxParams): DielineResult {
    return buildDielineResult(selfLockTrayPanels(params));
}

/**
 * Bakery display box with window (Pacdora style):
 * - Double-wall left & right side walls that lock over front/back hooked wings.
 * - Top lid with optional rounded display window, backed by an inner window frame
 *   that folds 180° underneath and leaves a rounded thumb-lock tab at the lid's front edge.
 * - Front wall with a locking slot and an inner folded display platform with tapered legs.
 */
export function hingedLidTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const inset = Math.min(0.5, L * 0.01);
    const innerInset = Math.min(1.0, L * 0.02);

    // Hooked lock wings on back and front walls (constrained within side wall length W).
    const wingW = Math.min(2 * D + 3, W * 0.92);
    const yWingClearTop = Math.min(1.3, D * 0.04);
    const yWingClearBot = Math.min(3.0, D * 0.08);
    const wingH = Math.max(8, D - yWingClearTop - yWingClearBot);
    const earR = Math.min(wingW * 0.145, wingH * 0.45);
    const botR = Math.min(wingW * 0.08, wingH * 0.25);

    const lockWing = (x0: number, y0: number, y1: number, dir: -1 | 1, notchTop: boolean) => {
        const yTop = notchTop ? y0 + yWingClearTop : y1 - yWingClearTop;
        const yBot = notchTop ? y1 - yWingClearBot : y0 + yWingClearBot;
        const ySign = notchTop ? 1 : -1;
        const x1 = x0 + dir * wingW;
        const xStart = x0 + dir * Math.min(3.5, wingW * 0.05);
        const xVStart = x0 + dir * (wingW * 0.527);
        const xVTip = x0 + dir * (wingW * 0.702);
        const yVTip = yTop + ySign * (wingH * 0.54);
        const xEarIn = x0 + dir * (wingW * 0.71);
        const cxEar = x1 - dir * earR;
        const cyEar = yTop + ySign * earR;
        const earPts: Pt[] = [];
        for (let i = 0; i <= 8; i++) {
            const a = Math.PI * (1 - i / 8);
            earPts.push(pt(cxEar + dir * earR * Math.cos(a), cyEar - ySign * earR * Math.sin(a)));
        }
        const cxBot = x1 - dir * botR;
        const cyBot = yBot - ySign * botR;
        const botPts: Pt[] = [];
        for (let i = 0; i <= 5; i++) {
            const a = (Math.PI / 2) * (i / 5);
            botPts.push(pt(cxBot + dir * botR * Math.cos(a), cyBot + ySign * botR * Math.sin(a)));
        }

        const raw = [
            pt(x0, yTop),
            pt(xStart, yTop),
            pt(xVStart, yTop),
            pt(xVTip, yVTip),
            pt(xEarIn, cyEar),
            ...earPts,
            pt(x1, cyBot),
            ...botPts,
            pt(xStart, yBot),
            pt(x0, yBot),
        ];
        return notchTop ? raw : raw.reverse();
    };

    // Lid, thumb-lock tab, and inner window frame.
    const lidTop = -D - W;
    const tabW = clamp(L * 0.25, 24, 60);
    const tabX1 = L / 2 - tabW / 2;
    const tabX2 = L / 2 + tabW / 2;
    const tabNeckIn = 2;
    const tabH = clamp(D * 0.5, 12, 26);
    const tabTopIn = Math.min(4, tabW * 0.12);
    const tabR = Math.min(6.5, tabH * 0.3, (tabW - 2 * tabTopIn) * 0.4);
    const tabLeftArc = arcPoints(pt(tabX1 + tabTopIn + tabR, lidTop - tabH + tabR), tabR, Math.PI, Math.PI * 1.5, 5);
    const tabRightArc = arcPoints(pt(tabX2 - tabTopIn - tabR, lidTop - tabH + tabR), tabR, Math.PI * 1.5, Math.PI * 2, 5);

    const tabCurve = [
        pt(tabX1, lidTop),
        pt(tabX1 - tabNeckIn, lidTop - 1.5),
        ...tabLeftArc,
        ...tabRightArc,
        pt(tabX2 + tabNeckIn, lidTop - 1.5),
        pt(tabX2, lidTop),
    ];

    const innerH = Math.max(20, W - 1.5);
    const innerTop = lidTop - innerH;
    const hasWindow = !!params.options?.window;
    const winCutMx = Math.max(innerInset + 6, L * 0.16);
    const winCutTopMargin = clamp(W * 0.15, 8, 24);
    const winCutBot = lidTop - tabH - 0.5;
    const winCutTop = innerTop + winCutTopMargin;
    const innerWinHole =
        hasWindow && winCutBot - winCutTop >= 12 && L - 2 * winCutMx >= 20
            ? [rect(winCutMx, winCutTop, L - 2 * winCutMx, winCutBot - winCutTop)]
            : undefined;

    const lidInnerPoly: Pt[] = [
        pt(inset, lidTop),
        pt(tabX1, lidTop),
        pt(tabX1 - tabNeckIn, lidTop - 1.5),
        ...tabLeftArc,
        ...tabRightArc,
        pt(tabX2 + tabNeckIn, lidTop - 1.5),
        pt(tabX2, lidTop),
        pt(L - inset, lidTop),
        pt(L - innerInset, lidTop - 3),
        pt(L - innerInset, innerTop),
        pt(innerInset, innerTop),
        pt(innerInset, lidTop - 3),
    ];

    // Lid rounded window (outside panel).
    const lidWinMx = Math.max(8, (L - 2 * inset) * 0.165);
    const lidWinMy = Math.max(8, W * 0.165);
    const lidWinW = L - 2 * inset - 2 * lidWinMx;
    const lidWinH = W - 2 * lidWinMy;
    const lidWinHole =
        hasWindow && lidWinW >= 15 && lidWinH >= 15
            ? [roundedRect(inset + lidWinMx, lidTop + lidWinMy, lidWinW, lidWinH, Math.min(13, lidWinW / 6, lidWinH / 6), 6)]
            : undefined;

    // Front wall slot & inner folded display platform.
    const slotW = Math.min(tabW + 4, L - 2 * inset - 8);
    const slotH = 2.0;
    const frontSlot = slot(L / 2, W + D - slotH / 2 - 0.3, slotW, slotH);

    const platInset = Math.max(2.0, L * 0.012);
    const neckH = clamp(D * 0.48, 8, 30);
    const platY = W + D + neckH;
    const platH = Math.max(20, W - 6.0);
    const legH = Math.min(D - neckH - 1.5, clamp(D * 0.44, 8, 28));
    const legTaper = Math.min(6.35, legH * 0.3, platH * 0.15, (L - 2 * platInset) * 0.15);

    const panels: Panel[] = [
        {
            id: 'base',
            name: 'Base',
            polygon: rect(0, 0, L, W),
            foldAngle: 0,
            side: 'outside',
        },
        // ── Step 1 (0.00–0.14): wings pre-fold while all walls are still flat ──
        {
            id: 'back-wing-left',
            name: 'Back Lock Wing Left',
            polygon: lockWing(inset, -D, 0, -1, true),
            hinge: hinge(pt(inset, -D + yWingClearTop), pt(inset, -yWingClearBot)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.0, 0.14],
            side: 'inside',
        },
        {
            id: 'back-wing-right',
            name: 'Back Lock Wing Right',
            polygon: lockWing(L - inset, -D, 0, 1, true),
            hinge: hinge(pt(L - inset, -D + yWingClearTop), pt(L - inset, -yWingClearBot)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.0, 0.14],
            side: 'inside',
        },
        {
            id: 'front-wing-left',
            name: 'Front Lock Wing Left',
            polygon: lockWing(inset, W, W + D, -1, true),
            hinge: hinge(pt(inset, W + yWingClearTop), pt(inset, W + D - yWingClearBot)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.0, 0.14],
            side: 'inside',
        },
        {
            id: 'front-wing-right',
            name: 'Front Lock Wing Right',
            polygon: lockWing(L - inset, W, W + D, 1, true),
            hinge: hinge(pt(L - inset, W + yWingClearTop), pt(L - inset, W + D - yWingClearBot)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.0, 0.14],
            side: 'inside',
        },
        // ── Step 2 (0.08–0.18): platform legs fold while platform is still flat ──
        {
            id: 'front-platform-left',
            name: 'Platform Support Left',
            polygon: flap(pt(platInset, platY), pt(platInset, platY + platH), LEFT, legH, legTaper),
            hinge: hinge(pt(platInset, platY), pt(platInset, platY + platH)),
            parentId: 'front-platform',
            foldAngle: 90,
            foldStage: [0.08, 0.18],
            side: 'inside',
        },
        {
            id: 'front-platform-right',
            name: 'Platform Support Right',
            polygon: flap(pt(L - platInset, platY), pt(L - platInset, platY + platH), RIGHT, legH, legTaper),
            hinge: hinge(pt(L - platInset, platY), pt(L - platInset, platY + platH)),
            parentId: 'front-platform',
            foldAngle: 90,
            foldStage: [0.08, 0.18],
            side: 'inside',
        },
        {
            id: 'front-platform-back',
            name: 'Platform Support Back',
            polygon: flap(pt(platInset, platY + platH), pt(L - platInset, platY + platH), DOWN, legH, legTaper),
            hinge: hinge(pt(platInset, platY + platH), pt(L - platInset, platY + platH)),
            parentId: 'front-platform',
            foldAngle: 90,
            foldStage: [0.08, 0.18],
            side: 'inside',
        },
        // ── Step 3 (0.18–0.30): platform folds 90° ──
        {
            id: 'front-platform',
            name: 'Inner Display Platform',
            polygon: rect(platInset, platY, L - 2 * platInset, platH),
            hinge: hinge(pt(platInset, platY), pt(L - platInset, platY)),
            parentId: 'front-neck',
            foldAngle: -90,
            foldStage: [0.18, 0.30],
            side: 'outside',
        },
        // ── Step 4 (0.14–0.32): back wall rises, carrying pre-folded wings ──
        {
            id: 'back',
            name: 'Back Wall',
            polygon: rect(inset, -D, L - 2 * inset, D),
            hinge: hinge(pt(inset, 0), pt(L - inset, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.14, 0.30],
            side: 'outside',
        },
        // ── Step 5 (0.14–0.32): front wall rises, carrying pre-folded wings ──
        {
            id: 'front',
            name: 'Front Wall',
            polygon: rect(inset, W, L - 2 * inset, D),
            hinge: hinge(pt(inset, W), pt(L - inset, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.14, 0.30],
            side: 'outside',
            holes: [frontSlot],
        },
        // ── Step 6 (0.30–0.46): front-neck folds 180°, carrying fully-formed platform ──
        {
            id: 'front-neck',
            name: 'Front Fold-Over Lip',
            polygon: rect(platInset, W + D, L - 2 * platInset, neckH),
            hinge: hinge(pt(platInset, W + D), pt(L - platInset, W + D)),
            parentId: 'front',
            foldAngle: 180,
            foldStage: [0.30, 0.46],
            side: 'inside',
        },
        // ── Step 7 (0.46–0.60): left & right walls rise over the locked wings ──
        {
            id: 'left',
            name: 'Left Wall',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.46, 0.60],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right Wall',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.46, 0.60],
            side: 'outside',
        },
        // ── Step 8 (0.60–0.72): outer lock walls fold 180° flat against side walls ──
        {
            id: 'left-outer',
            name: 'Left Lock Wall',
            polygon: [
                pt(-D, 0),
                pt(-D - 2.5, 0.5),
                pt(-2 * D + 0.5, 0.5),
                pt(-2 * D + 0.5, W - 0.5),
                pt(-D - 2.5, W - 0.5),
                pt(-D, W),
            ],
            hinge: hinge(pt(-D, 0), pt(-D, W)),
            parentId: 'left',
            foldAngle: -180,
            foldStage: [0.60, 0.72],
            side: 'inside',
        },
        {
            id: 'right-outer',
            name: 'Right Lock Wall',
            polygon: [
                pt(L + D, 0),
                pt(L + D + 2.5, 0.5),
                pt(L + 2 * D - 0.5, 0.5),
                pt(L + 2 * D - 0.5, W - 0.5),
                pt(L + D + 2.5, W - 0.5),
                pt(L + D, W),
            ],
            hinge: hinge(pt(L + D, 0), pt(L + D, W)),
            parentId: 'right',
            foldAngle: -180,
            foldStage: [0.60, 0.72],
            side: 'inside',
        },
        // ── Step 9 (0.62–0.76): lid inner frame folds flat before lid swings ──
        {
            id: 'lid-inner',
            name: 'Lid Inner Frame',
            polygon: lidInnerPoly,
            hinge: hinge(pt(inset, lidTop), pt(tabX1, lidTop)),
            creases: [hinge(pt(tabX2, lidTop), pt(L - inset, lidTop))],
            parentId: 'lid',
            foldAngle: 180,
            foldStage: [0.62, 0.76],
            side: 'inside',
            ...(innerWinHole ? { holes: innerWinHole } : {}),
        },
        // ── Step 10 (0.76–0.96): lid closes ──
        {
            id: 'lid',
            name: 'Lid',
            polygon: rect(inset, lidTop, L - 2 * inset, W),
            hinge: hinge(pt(inset, -D), pt(L - inset, -D)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.76, 0.96],
            side: 'outside',
            ...(lidWinHole ? { holes: lidWinHole } : {}),
        },
        // ── Step 11 (0.76–1.00): lid tab tucks into front slot ──
        {
            id: 'lid-tab',
            name: 'Lid Lock Tab',
            polygon: tabCurve,
            hinge: hinge(pt(tabX1, lidTop), pt(tabX2, lidTop)),
            parentId: 'lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            foldStage: [0.76, 1],
            side: 'inside',
        },
    ];

    return panels;
}

export function generateHingedLidTray(params: BoxParams): DielineResult {
    return buildDielineResult(hingedLidTrayPanels(params));
}

/**
 * Counter display box (Pacdora display_tray_box): open tray with a full-height double-wall back
 * and low double-wall front lip, each with two locking tabs that push into slots in the base,
 * plus sloping side walls and tucked corner flaps.
 */
export function displayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const lip = Math.min(clamp(D * 0.5, 15, 60), D * 0.65);
    const tabH = Math.max(2 * t, 3.75);
    const tabW = clamp(L * 0.16, 12, 36);
    const tabChamfer = 1.5;
    const tabXs = [L * 0.3 - tabW / 2, L * 0.7 - tabW / 2];
    const slotH = Math.max(2 * t, 4.5);
    const baseInset = Math.min(1.5, L * 0.01);

    const innerWall = (id: 'back' | 'front', rim: number, height: number, dir: 1 | -1): Panel => {
        const innerH = Math.max(10, height - tabH);
        const free = rim + dir * innerH;
        const tip = free + dir * tabH;
        const tabs = tabXs.flatMap((x) => [
            pt(x, free),
            pt(x + tabChamfer, tip),
            pt(x + tabW - tabChamfer, tip),
            pt(x + tabW, free),
        ]);
        const polygon: Pt[] = [pt(baseInset, rim), pt(baseInset, free), ...tabs, pt(L - baseInset, free), pt(L - baseInset, rim)];
        return {
            id: `inner-${id}`,
            name: `Inner ${id === 'back' ? 'Back' : 'Front'} Wall`,
            polygon,
            hinge: hinge(pt(baseInset, rim), pt(L - baseInset, rim)),
            parentId: id,
            foldAngle: 180,
            foldStage: id === 'back' ? [0.6, 0.79] : [0.81, 1],
            side: 'inside',
        };
    };

    const slots = tabXs.flatMap((x) => [
        slot(x + tabW / 2, t + slotH / 2, tabW + 1, slotH),
        slot(x + tabW / 2, W - t - slotH / 2, tabW + 1, slotH),
    ]);

    const backCorner = Math.min(W * 0.48, D * 0.8);
    const frontCorner = Math.min(W * 0.48, D * 0.8);
    const backTaper = 0;
    const frontTaper = 0;

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside', holes: slots },
        {
            id: 'front',
            name: 'Front Lip',
            polygon: rect(0, -lip, L, lip),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.6],
            side: 'outside',
        },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.6],
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: [pt(0, 0), pt(-lip, 0), pt(-D, W * 0.5), pt(-D, W), pt(0, W)],
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: [pt(L, 0), pt(L, W), pt(L + D, W), pt(L + D, W * 0.5), pt(L + lip, 0)],
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        innerWall('front', -lip, lip, -1),
        innerWall('back', W + D, D, 1),
    ];

    const corners: [string, 'left' | 'right', number, number, number, Pt][] = [
        ['front-left', 'left', 0, -lip, frontCorner, UP],
        ['back-left', 'left', 0, -D, backCorner, DOWN],
        ['front-right', 'right', L, L + lip, frontCorner, UP],
        ['back-right', 'right', L, L + D, backCorner, DOWN],
    ];
    for (const [id, parentId, xBase, xRim, size, out] of corners) {
        const y = out === UP ? 0 : W;
        const taper = out === UP ? backTaper : frontTaper;
        panels.push({
            id: `corner-${id}`,
            name: `Corner Flap ${id.replace('-', ' ')}`,
            polygon: flap(pt(xBase, y), pt(xRim, y), out, size, 0, taper),
            hinge: hinge(pt(xBase, y), pt(xRim, y)),
            parentId,
            foldAngle: 90,
            foldStage: [0.18, 0.42],
            side: 'inside',
        });
    }
    return panels;
}

export function generateDisplay(params: BoxParams): DielineResult {
    return buildDielineResult(displayPanels(params));
}

/**
 * Box insert (platform): a top with a grid of product holes on four legs. It is the tray
 * net turned upside down in the box (see styleOrientation). Option: `holes` grid and shape.
 */
export function insertPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const grid = params.options?.holes ?? { rows: 2, cols: 3, shape: 'round' as const };
    const rows = clamp(Math.round(grid.rows), 1, 12);
    const cols = clamp(Math.round(grid.cols), 1, 12);
    const cellL = L / cols;
    const cellW = W / rows;
    const size = Math.min(cellL, cellW) * 0.65;
    const holes: Pt[][] = [];
    if (size >= 5) {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cx = cellL * (c + 0.5);
                const cy = cellW * (r + 0.5);
                holes.push(grid.shape === 'square' ? roundedRect(cx - size / 2, cy - size / 2, size, size, size * 0.12) : circle(cx, cy, size / 2));
            }
        }
    }
    return withTrayStages(trayPanels(L, W, D)).map((p) => (p.id === 'base' ? { ...p, name: 'Top', holes } : p));
}

export function generateInsert(params: BoxParams): DielineResult {
    return buildDielineResult(insertPanels(params));
}
