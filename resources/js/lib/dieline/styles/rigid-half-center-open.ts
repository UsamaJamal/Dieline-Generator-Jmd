import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, polygonToPath, pt, rect, round, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { mirrored } from './rigid-lid-base';
import { place } from './sheetGrid';

/**
 * Luxury jewelry gift box (Pacdora 36208001), from its DXF at the default
 * 130 x 100 x 45 mm Manufacture size on 2 mm board (fixture
 * luxury-jewelry-gift-box-36208001-130x100x45-board-2mm-reference.dxf,
 * 2026-12-28). Inner 126 x 96 x 43, outer 134.3 x 104.3 x 49.3 at the
 * default; no material chooser (rigid wrap paper over greyboard).
 *
 * Seven sheets, in the DXF's order:
 * - base: the tray wrap cross — floor 130.7 x 100.7, walls 45.8, 15 mm
 *   turn-ins over a 2.1 groove, 15 mm corner ears with their own turn-ins
 *   and a relief slit at every corner.
 * - lid: the exterior wrap — bottom 131.9 x 105.6 in the middle, a 3.4
 *   hinge strip and 48.9 side wall each side, then each door's top
 *   68.2 x 105.6 with 48.9 front/back wings, corner ears, chamfered
 *   turn-ins and the meeting-edge turn-in strip. The two doors meet at
 *   the centre of the top, front and back.
 * - connect-left / connect-right: the connection papers over the hinges,
 *   15 + 3.4 + 15 by 105.6, tapered at the glue end.
 * - base-board: the tray board cross, floor 130 x 100, walls 45. No bleed.
 * - lid-board: the two door boards side by side (one cut between them),
 *   each a 67.7 x 105.1 top with a 5 x 10 magnet notch in the meeting
 *   edge, a 48.4 side wall and 67.7 x 48.4 front/back halves. No bleed.
 * - bottom-board: 131.4 x 105.1. No bleed.
 *
 * Wrap sheets carry 3 mm bleed, traced from the DXF bleed layer. Board
 * thickness t is editable: the turn-in groove is t + 0.1, the hinge strip
 * 1.7t, the door side wall D + 1.7t and the bottom width W + 2t + 1.1, so
 * every thickness changes the cut, crease and bleed geometry. Only the
 * default thickness and size are measured; other thicknesses and sizes
 * follow those formulas (unverified live).
 */
export const HALF_CENTER_OPEN_PARTS = ['base', 'lid', 'connect-left', 'connect-right', 'base-board', 'lid-board', 'bottom-board'] as const;

type Seg = { a: Pt; b: Pt };
const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });

export function generateRigidHalfCenterOpen(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const t = params.rigid?.boardThickness !== undefined
        ? (params.unit === 'in' ? params.rigid.boardThickness * 25.4 : params.rigid.boardThickness)
        : dims(params).t;
    const f = resolveFlaps(params);
    const bleed = f.bleed ?? 3;
    const turnIn = f.giftTurnIn ?? 15;
    const earW = f.giftEar ?? 15;
    const glue = f.glue ?? 15;

    const groove = t + 0.1;
    const strip = 1.7 * t;
    const panel = (part: DesignPartKey, id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
        id, name, polygon, foldAngle: 0, side: 'outside', part, ...more,
    });

    /* ------------------------------------------------------------- tray wrap */
    const floorL = L + 0.7;
    const floorW = W + 0.7;
    const wall = D + 0.8;
    const ti = turnIn + groove; // turn-in plus its groove, sheet edge to wall
    const tx0 = ti + wall; // floor left
    const tx1 = tx0 + floorL; // floor right
    const ty0 = ti + wall; // floor top
    const ty1 = ty0 + floorW; // floor bottom
    const trayW = tx1 + wall + ti;
    const trayH = ty1 + wall + ti;
    const cx = trayW / 2;
    const cy = trayH / 2;

    // The relief slit between a long wall's turn-in and the corner ear's:
    // a 1 mm radius arc over the floor corner, sampled.
    const backLining: Pt[] = [
        pt(tx0 + 2, 0), pt(tx1 - 2, 0), pt(tx1 - 2, ti - 3), pt(tx1 - 1.325, ti - 2.1),
        pt(tx1 - 0.8, ti - 1.4), ...arcPoints(pt(tx1, ti - 2), 1, Math.atan2(0.6, -0.8), Math.PI / 2, 4),
        pt(tx1, ti), pt(tx0, ti), pt(tx0, ti - 1),
        ...arcPoints(pt(tx0, ti - 2), 1, Math.PI / 2, Math.atan2(0.6, 0.8), 4),
        pt(tx0 + 0.8, ti - 1.4), pt(tx0 + 1.325, ti - 2.1), pt(tx0 + 2, ti - 3),
    ];
    const backEarTurnIn: Pt[] = [
        pt(tx0 - earW, groove), pt(tx0 - 2, groove), pt(tx0 - 2, ti - 3),
        pt(tx0 - 1.212, ti - 1.95), pt(tx0 - 0.8, ti - 1.4),
        ...arcPoints(pt(tx0, ti - 2), 1, Math.atan2(0.6, -0.8), Math.PI / 2, 4),
        pt(tx0, ti), pt(tx0 - earW, ti),
    ];
    const backEar: Pt[] = [
        pt(tx0 - earW, ti), pt(tx0, ti), pt(tx0, ty0), pt(tx0 - 0.7, ty0),
        ...arcPoints(pt(tx0 - 1.7, ty0), 1, 0, -Math.atan2(0.901, 0.433), 4),
        pt(tx0 - earW, ty0 - 7.5),
    ];
    const leftWall: Pt[] = [
        pt(ti, ty0 + 1), pt(tx0 - 1.7, ty0 + 1),
        ...arcPoints(pt(tx0 - 1.7, ty0), 1, Math.PI / 2, 0, 4),
        pt(tx0, ty0), pt(tx0, ty1), pt(tx0 - 0.7, ty1),
        ...arcPoints(pt(tx0 - 1.7, ty1), 1, 0, -Math.PI / 2, 4),
        pt(ti, ty1 - 1),
    ];
    const leftLining: Pt[] = [
        pt(0, ty0 + 1.5), pt(turnIn - 0.5, ty0 + 1.5), pt(turnIn, ty0 + 1.381),
        pt(turnIn + groove - 0.5, ty0 + 1), pt(ti, ty0 + 1), pt(ti, ty1 - 1),
        pt(turnIn + groove - 0.5, ty1 - 1), pt(turnIn, ty1 - 1.381),
        pt(turnIn - 0.5, ty1 - 1.5), pt(0, ty1 - 1.5),
    ];

    const base: Panel[] = [panel('base', 'base-bottom', 'Tray Bottom', rect(tx0, ty0, floorL, floorW))];
    const backWall = panel('base', 'base-back', 'Tray Back', rect(tx0, ti, floorL, wall),
        { parentId: 'base-bottom', hinge: hinge(pt(tx0, ty0), pt(tx1, ty0)), foldAngle: 90 });
    const backLiningPanel = panel('base', 'base-lining-back', 'Tray Lining Back', backLining, {
        parentId: 'base-back', hinge: hinge(pt(tx0, ti), pt(tx1, ti)), foldAngle: 180, side: 'inside',
        creases: [seg(tx0 + 1.325, turnIn, tx1 - 1.325, turnIn)],
        bends: [seg(tx0, ti - 1, tx0, ti), seg(tx1, ti - 1, tx1, ti)],
    });
    const earPanel = panel('base', 'base-ear-back-left', 'Tray Corner Ear Back Left', backEar, {
        parentId: 'base-back', hinge: hinge(pt(tx0, ti), pt(tx0, ty0)), foldAngle: 90, side: 'inside',
        bends: [seg(tx0 - 0.7, ty0, tx0, ty0)],
    });
    const earTurnInPanel = panel('base', 'base-ear-back-left-tab', 'Tray Corner Ear Back Left Turn-in', backEarTurnIn, {
        parentId: 'base-ear-back-left', hinge: hinge(pt(tx0 - earW, ti), pt(tx0, ti)), foldAngle: 180, side: 'inside',
        creases: [seg(tx0 - earW, ti - 1.95, tx0 - 1.212, ti - 1.95)],
        bends: [seg(tx0, ti - 1, tx0, ti)],
    });
    const leftWallPanel = panel('base', 'base-left', 'Tray Left', leftWall, {
        parentId: 'base-bottom', hinge: hinge(pt(tx0, ty0), pt(tx0, ty1)), foldAngle: 90,
        bends: [seg(tx0 - 0.7, ty0, tx0, ty0), seg(tx0 - 0.7, ty1, tx0, ty1)],
    });
    const leftLiningPanel = panel('base', 'base-lining-left', 'Tray Lining Left', leftLining, {
        parentId: 'base-left', hinge: hinge(pt(ti, ty0 + 1), pt(ti, ty1 - 1)), foldAngle: 180, side: 'inside',
        creases: [seg(turnIn, ty0 + 1.381, turnIn, ty1 - 1.381)],
    });
    base.push(backWall, mirrored(backWall, 'base-front', 'Tray Front', 'base-bottom', null, cy));
    base.push(backLiningPanel, mirrored(backLiningPanel, 'base-lining-front', 'Tray Lining Front', 'base-front', null, cy));
    base.push(leftWallPanel, mirrored(leftWallPanel, 'base-right', 'Tray Right', 'base-bottom', cx, null));
    base.push(leftLiningPanel, mirrored(leftLiningPanel, 'base-lining-right', 'Tray Lining Right', 'base-right', cx, null));
    for (const [key, wallId, mx, my] of [
        ['back-left', 'base-back', null, null], ['back-right', 'base-back', cx, null],
        ['front-left', 'base-front', null, cy], ['front-right', 'base-front', cx, cy],
    ] as const) {
        const name = `Tray Corner Ear ${key.replace('-', ' ')}`;
        base.push(
            mirrored(earPanel, `base-ear-${key}`, name, wallId, mx, my),
            mirrored(earTurnInPanel, `base-ear-${key}-tab`, `${name} Turn-in`, `base-ear-${key}`, mx, my),
        );
    }

    /* ----------------------------------------------------------- cover wrap */
    const bottomL = L + 1.4;
    const bottomW = W + 2 * t + 1.1;
    const bw = bottomL + 0.5; // wrap bottom panel
    const B = bottomW + 0.5; // wrap band height
    const sideH = D + strip; // door side wall board
    const a = sideH + 0.5; // wrap side wall / wing height
    const doorT = bottomL / 2 + t; // door top board
    const m = doorT + 0.5; // wrap door top
    const wingGroove = t - 0.05;
    const wingTi = turnIn + 0.15 + wingGroove; // wing turn-in plus groove
    // x stations, left to right
    const lx1 = turnIn + groove; // left door top left
    const lx2 = lx1 + m; // left side wall left
    const lx3 = lx2 + a; // left hinge strip left
    const bx0 = lx3 + strip; // bottom left
    const bx1 = bx0 + bw; // bottom right
    const rx0 = bx1 + strip; // right side wall left
    const rx1 = rx0 + a; // right door top left
    const rx2 = rx1 + m; // right groove left
    const lidW = rx2 + groove + turnIn;
    // y stations, top to bottom
    const wy0 = wingTi; // back wing top
    const my0 = wy0 + a; // main band top
    const my1 = my0 + B; // main band bottom
    const wy1 = my1 + a; // front wing bottom
    const lidH = wy1 + wingTi;
    const lcx = lidW / 2;
    const lcy = lidH / 2;

    const lid: Panel[] = [panel('lid', 'lid-bottom', 'Bottom', rect(bx0, my0, bw, B))];
    const flapBack = panel('lid', 'lid-flap-back', 'Bottom Turn-in Back',
        rect(lx3, my0 - ti, bx1 + strip - lx3, ti), {
            parentId: 'lid-bottom', hinge: hinge(pt(lx3, my0), pt(bx1 + strip, my0)), foldAngle: 180, side: 'inside',
            creases: [seg(lx3, my0 - groove, bx1 + strip, my0 - groove)],
        });
    lid.push(flapBack, mirrored(flapBack, 'lid-flap-front', 'Bottom Turn-in Front', 'lid-bottom', null, lcy));

    const stripRight = panel('lid', 'lid-strip-right', 'Right Hinge Strip', rect(bx1, my0, strip, B),
        { parentId: 'lid-bottom', hinge: hinge(pt(bx1, my0), pt(bx1, my1)), foldAngle: 45 });
    const sideRight = panel('lid', 'lid-side-right', 'Right Door Side', [
        pt(rx0, my0), pt(rx0 + 2, my0 + 1), pt(rx1 - 1.5, my0 + 1),
        ...arcPoints(pt(rx1 - 1.5, my0), 1, Math.PI / 2, 0, 4),
        pt(rx1, my0), pt(rx1, my1), pt(rx1 - 0.5, my1),
        ...arcPoints(pt(rx1 - 1.5, my1), 1, 0, -Math.PI / 2, 4),
        pt(rx0 + 2, my1 - 1), pt(rx0, my1),
    ], {
        parentId: 'lid-strip-right', hinge: hinge(pt(rx0, my0), pt(rx0, my1)), foldAngle: 45,
        bends: [seg(rx1 - 0.5, my0, rx1, my0), seg(rx1 - 0.5, my1, rx1, my1)],
    });
    const topRight = panel('lid', 'lid-top-right', 'Right Door Top', rect(rx1, my0, m, B),
        { parentId: 'lid-side-right', hinge: hinge(pt(rx1, my0), pt(rx1, my1)), foldAngle: 90 });
    // The meeting-edge turn-in strip, chamfered at the corners, notched
    // where the wings fold past it.
    const notch = (yEdge: number, dir: 1 | -1): Pt[] => [
        pt(rx2 + groove + turnIn, yEdge), pt(rx2 + groove + 0.9, yEdge),
        pt(rx2 + groove, yEdge + dir * 0.675), pt(rx2 + groove - 0.7, yEdge + dir * 1.2),
        ...arcPoints(pt(rx2 + groove - 0.1, yEdge + dir * 2), 1,
            Math.atan2(-dir * 0.8, -0.6), Math.atan2(-dir * 0.8, -0.6) - dir * 2 * Math.atan2(0.8, 0.6), 6),
        pt(rx2 + groove - 0.7, yEdge + dir * 2.8), pt(rx2 + groove, yEdge + dir * 3.325),
        pt(rx2 + groove + 0.9, yEdge + dir * 4), pt(rx2 + groove + turnIn, yEdge + dir * 4),
    ];
    // Split at the wing folds so each stretch folds with its own face in 3D.
    const liningRight = panel('lid', 'lid-lining-right', 'Right Door Meeting Turn-in', [
        pt(rx2, my0 - 2), ...notch(my0 - 2, 1), ...notch(my1 + 2, -1).reverse(), pt(rx2, my1 + 2),
    ], {
        parentId: 'lid-top-right', hinge: hinge(pt(rx2, my0), pt(rx2, my1)), foldAngle: 180, side: 'inside',
        creases: [seg(rx2 + groove, my0 + 1.325, rx2 + groove, my1 - 1.325)],
        bends: [seg(rx2, my0 - 2, rx2 + groove + 0.9, my0 - 2), seg(rx2, my1 + 2, rx2 + groove + 0.9, my1 + 2)],
    });
    const liningRightBack = panel('lid', 'lid-wing-right-back-lining', 'Right Door Meeting Turn-in Back', [
        pt(rx2, wy0 - 5.614), pt(lidW, wy0 + 11.486), pt(lidW, my0 - 2), pt(rx2, my0 - 2),
    ], {
        parentId: 'lid-wing-right-back', hinge: hinge(pt(rx2, wy0), pt(rx2, my0 - 2)), foldAngle: 180, side: 'inside',
        creases: [seg(rx2 + groove, wy0, rx2 + groove, my0 - 1.325)],
        bends: [seg(rx2, wy0 - 5.614, rx2, wy0), seg(rx2, my0 - 2, rx2 + groove + 0.9, my0 - 2)],
    });
    const wingBack = panel('lid', 'lid-wing-right-back', 'Right Door Back', rect(rx1, wy0, m, a),
        { parentId: 'lid-top-right', hinge: hinge(pt(rx1, my0), pt(rx2, my0)), foldAngle: 90 });
    const wingEar = panel('lid', 'lid-wing-right-back-ear', 'Right Door Back Corner Ear', [
        pt(rx1, wy0), pt(rx1 - earW, wy0 + 4.019), pt(rx1 - earW, my0 - 4.653),
        pt(rx1 - 1.241, my0 - 0.966),
        ...arcPoints(pt(rx1 - 1.5, my0), 1, Math.atan2(-0.966, 0.259), 0, 4),
        pt(rx1, my0),
    ], {
        parentId: 'lid-wing-right-back', hinge: hinge(pt(rx1, wy0), pt(rx1, my0)), foldAngle: 90, side: 'inside',
        bends: [seg(rx1 - 0.5, my0, rx1, my0)],
    });
    const wingTurnIn = panel('lid', 'lid-wing-right-back-turnin', 'Right Door Back Turn-in', [
        pt(rx1, wy0), pt(rx1, wy0 - 0.5), pt(rx1 + 1, wy0 - 2.6), pt(rx1 + 1, 0),
        pt(rx2 - 11.486, 0), pt(rx2, wy0 - 5.614), pt(rx2, wy0),
    ], {
        parentId: 'lid-wing-right-back', hinge: hinge(pt(rx1, wy0), pt(rx2, wy0)), foldAngle: 180, side: 'inside',
        creases: [seg(rx1 + 0.69, turnIn + 0.15, rx2, turnIn + 0.15)],
        bends: [seg(rx2, wy0 - 5.614, rx2, wy0)],
    });
    const rightDoor = [stripRight, sideRight, topRight, liningRight, liningRightBack,
        mirrored(liningRightBack, 'lid-wing-right-front-lining', 'Right Door Meeting Turn-in Front', 'lid-wing-right-front', null, lcy)];
    for (const p of [wingBack, wingEar, wingTurnIn]) {
        rightDoor.push(p, mirrored(p, p.id.replace('back', 'front'), p.name.replace('Back', 'Front'),
            p.parentId?.replace('back', 'front'), null, lcy));
    }
    lid.push(...rightDoor);
    lid.push(...rightDoor.map((p) => mirrored(p,
        p.id.replace('right', 'left'), p.name.replace('Right', 'Left'),
        p.parentId?.replace('right', 'left'), lcx, null)));

    /* ------------------------------------------------------ connection papers */
    const taper = Math.tan((15 * Math.PI) / 180);
    const connection = (side: 'left' | 'right'): Panel[] => {
        const part = `connect-${side}` as DesignPartKey;
        const name = side === 'left' ? 'Left' : 'Right';
        const tab = panel(part, `connect-${side}-tab`, `${name} Glue Flap`, [
            pt(0, (glue - 2) * taper), pt(glue - 2, 0), pt(glue, 0), pt(glue, B),
            pt(glue - 2, B), pt(0, B - (glue - 2) * taper),
        ], { parentId: `connect-${side}-strip`, hinge: hinge(pt(glue, 0), pt(glue, B)), foldAngle: 45, side: 'inside' });
        const hingeStrip = panel(part, `connect-${side}-strip`, `${name} Hinge Lining`,
            rect(glue, 0, strip, B),
            { parentId: `connect-${side}-wall`, hinge: hinge(pt(glue + strip, 0), pt(glue + strip, B)), foldAngle: 45, side: 'inside' });
        const wallPanel = panel(part, `connect-${side}-wall`, `${name} Door Side Lining`, [
            pt(glue + strip, 0), pt(glue + strip + 2, 2), pt(glue + strip + turnIn, 2),
            pt(glue + strip + turnIn, B - 2), pt(glue + strip + 2, B - 2), pt(glue + strip, B),
        ]);
        const panels = [tab, hingeStrip, wallPanel];
        return side === 'left' ? panels
            : panels.map((p) => mirrored(p, p.id, p.name, p.parentId, (glue * 2 + strip) / 2, null));
    };
    const connectLeft = connection('left');
    const connectRight = connection('right');

    /* ---------------------------------------------------------------- boards */
    const baseBoard: Panel[] = [
        panel('base-board', 'base-board-floor', 'Tray Board Floor', rect(D, D, L, W)),
        panel('base-board', 'base-board-back', 'Tray Board Back', rect(D, 0, L, D),
            { parentId: 'base-board-floor', hinge: hinge(pt(D, D), pt(D + L, D)), foldAngle: 90 }),
        panel('base-board', 'base-board-front', 'Tray Board Front', rect(D, D + W, L, D),
            { parentId: 'base-board-floor', hinge: hinge(pt(D, D + W), pt(D + L, D + W)), foldAngle: 90 }),
        panel('base-board', 'base-board-left', 'Tray Board Left', rect(0, D, D, W),
            { parentId: 'base-board-floor', hinge: hinge(pt(D, D), pt(D, D + W)), foldAngle: 90 }),
        panel('base-board', 'base-board-right', 'Tray Board Right', rect(D + L, D, D, W),
            { parentId: 'base-board-floor', hinge: hinge(pt(D + L, D), pt(D + L, D + W)), foldAngle: 90 }),
    ];

    // One door board: top at the left (magnet notch in its meeting edge),
    // side wall, front/back halves above and below the side wall.
    const doorBoard = (side: 'left' | 'right'): Panel[] => {
        const midY = doorT + bottomW / 2;
        const top: Pt[] = [
            pt(0, doorT), pt(doorT, doorT), pt(doorT, doorT + bottomW), pt(0, doorT + bottomW),
            pt(0, midY + 5), pt(5, midY + 5), pt(5, midY - 5), pt(0, midY - 5),
        ];
        const panels = [
            panel('lid-board', `lid-board-${side}-side`, `${side === 'left' ? 'Left' : 'Right'} Door Board Side`,
                rect(doorT, doorT, sideH, bottomW)),
            panel('lid-board', `lid-board-${side}-top`, `${side === 'left' ? 'Left' : 'Right'} Door Board Top`, top,
                { parentId: `lid-board-${side}-side`, hinge: hinge(pt(doorT, doorT), pt(doorT, doorT + bottomW)), foldAngle: 90 }),
            panel('lid-board', `lid-board-${side}-magnet`, `${side === 'left' ? 'Left' : 'Right'} Door Magnet`,
                rect(0, midY - 5, 5, 10)),
            panel('lid-board', `lid-board-${side}-back`, `${side === 'left' ? 'Left' : 'Right'} Door Board Back`,
                rect(doorT, 0, sideH, doorT),
                { parentId: `lid-board-${side}-side`, hinge: hinge(pt(doorT, doorT), pt(doorT + sideH, doorT)), foldAngle: 90 }),
            panel('lid-board', `lid-board-${side}-front`, `${side === 'left' ? 'Left' : 'Right'} Door Board Front`,
                rect(doorT, doorT + bottomW, sideH, doorT),
                { parentId: `lid-board-${side}-side`, hinge: hinge(pt(doorT, doorT + bottomW), pt(doorT + sideH, doorT + bottomW)), foldAngle: 90 }),
        ];
        return side === 'left' ? panels
            : panels.map((p) => mirrored(p, p.id, p.name, p.parentId, doorT + sideH, null));
    };
    const lidBoard = [...doorBoard('left'), ...doorBoard('right')];
    const bottomBoard = [panel('bottom-board', 'bottom-board', 'Bottom Board', rect(0, 0, bottomL, bottomW))];

    /* ------------------------------------------------- bleed outlines (DXF) */
    const b = bleed;
    const bleedPolys: Record<string, Pt[]> = {
        base: [
            pt(tx1 + 1, groove - b), pt(tx1 + earW + b, groove - b), pt(tx1 + earW + b, ty0 - 5.618),
            pt(tx1 + 10.518, ty0 - 2), pt(trayW - ti + 0.852, ty0 - 2), pt(trayW - ti + 2.952, ty0 - 1.5),
            pt(trayW + b, ty0 - 1.5), pt(trayW + b, ty1 + 1.5), pt(trayW - ti + 2.886, ty1 + 1.5),
            pt(trayW - ti + 0.287, ty1 + 2), pt(tx1 + 10.561, ty1 + 2.039), pt(tx1 + earW + b, ty1 + 5.613),
            pt(tx1 + earW + b, trayH - groove + b), pt(tx1 + 1, trayH - groove + b), pt(tx1 + 1, trayH + b),
            pt(tx0 - 1, trayH + b), pt(tx0 - 1, trayH - groove + b), pt(tx0 - earW - b, trayH - groove + b),
            pt(tx0 - earW - b, ty1 + 5.618), pt(tx0 - 10.518, ty1 + 2), pt(ti - 0.852, ty1 + 2),
            pt(ti - 2.952, ty1 + 1.5), pt(-b, ty1 + 1.5), pt(-b, ty0 - 1.5), pt(ti - 2.952, ty0 - 1.5),
            pt(ti - 0.852, ty0 - 2), pt(tx0 - 10.561, ty0 - 2.039), pt(tx0 - earW - b, ty0 - 5.613),
            pt(tx0 - earW - b, groove - b), pt(tx0 - 1, groove - b), pt(tx0 - 1, -b), pt(tx1 + 1, -b),
        ],
        lid: [
            pt(rx2 - 10.243, lidH + b), pt(rx1 - 2, lidH + b), pt(rx1 - 2, wy1 + 3.278),
            pt(rx1 - 2.386, wy1 + 2.466), pt(rx1 - earW - b, wy1 - 1.717), pt(rx1 - earW - b, my1 + 2.372),
            pt(rx1 - earW - b + 1.34, my1 + 2), pt(bx1 + strip + b, my1 + 2), pt(bx1 + strip + b, my1 + ti + b),
            pt(lx3 - b, my1 + ti + b), pt(lx3 - b, my1 + 2.001), pt(lx2 + earW + 1.812, my1 + 2.032),
            pt(lx2 + earW + b, my1 + 2.351), pt(lx2 + earW + b, wy1 - 1.717), pt(lx2 + 2.386, wy1 + 2.466),
            pt(lx2 + 2, wy1 + 3.278), pt(lx2 + 2, lidH + b), pt(lx1 + 10.243, lidH + b),
            pt(-b, lidH - 27.343), pt(-b, my1 - 1), pt(-b, my0 + 1), pt(-b, wy0 + 10.243),
            pt(lx1 + 10.243, -b), pt(lx2 + 2, -b), pt(lx2 + 2, wy0 - 3.278), pt(lx2 + 2.386, wy0 - 2.466),
            pt(lx2 + earW + b, wy0 + 1.717), pt(lx2 + earW + b, my0 - 2.372), pt(lx2 + earW + 1.66, my0 - 2),
            pt(lx3 - b, my0 - 2), pt(lx3 - b, my0 - ti - b), pt(bx1 + strip + b, my0 - ti - b),
            pt(bx1 + strip + b, my0 - 2.001), pt(rx1 - earW - 1.812, my0 - 2.032), pt(rx1 - earW - b, my0 - 2.351),
            pt(rx1 - earW - b, wy0 + 1.717), pt(rx1 - 2.386, wy0 - 2.466), pt(rx1 - 2, wy0 - 3.278),
            pt(rx1 - 2, -b), pt(rx2 - 10.243, -b), pt(lidW + b, wy0 + 10.243), pt(lidW + b, lidH - 27.343),
        ],
        'connect-left': [
            pt(glue + strip + 3.243, -1), pt(glue + strip + turnIn + b, -1),
            pt(glue + strip + turnIn + b, B + 1), pt(glue + strip + 3.243, B + 1),
            pt(glue + strip + 1.243, B + b), pt(glue - 2.395, B + b), pt(-b, B - 1.181),
            pt(-b, 1.181), pt(glue - 2.395, -b), pt(glue + strip + 1.243, -b),
        ],
        'connect-right': [
            pt(strip + turnIn + 2.395, -b), pt(glue + strip + turnIn + b, 1.181),
            pt(glue + strip + turnIn + b, B - 1.181), pt(strip + turnIn + 2.395, B + b),
            pt(turnIn - 1.243, B + b), pt(turnIn - 3.243, B + 1), pt(-b, B + 1),
            pt(-b, -1), pt(turnIn - 3.243, -1), pt(turnIn - 1.243, -b),
        ],
        'base-board': [],
        'lid-board': [],
        'bottom-board': [],
    };
    const groups: [DesignPartKey, string, Panel[]][] = [
        ['base-board', 'Hard board paper of interior box', baseBoard],
        ['base', 'Wrapping paper of interior box', base],
        ['lid-board', 'Hard board paper of exterior box', lidBoard],
        ['lid', 'Outside - Wrapping paper of exterior box', lid],
        ['bottom-board', 'Bottom hard board of exterior box', bottomBoard],
        ['connect-left', 'Left - Connection paper', connectLeft],
        ['connect-right', 'Right - Connection paper', connectRight],
    ];
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    for (const [part, , panels] of groups) {
        const local = buildDielineResult(panels, { bleed });
        partPaths[part] = {
            cutPath: local.cutPath,
            creasePaths: local.creasePaths,
            bleedPath: bleedPolys[part].length && bleed > 0 ? polygonToPath(bleedPolys[part]) : '',
        };
    }
    // Placement like the other rigid boxes: interior row over exterior row
    // over the bottom board and connection papers, columns as wide as
    // their widest sheet, 60 mm apart. The green bleed on the combined
    // sheet is each wrap sheet's own DXF bleed outline placed with it;
    // the boards have none.
    const byPart = Object.fromEntries(groups.map(([part, name, group]) => [part, { name, group }]));
    const rows = [
        [byPart['base-board'], byPart.base],
        [byPart['lid-board'], byPart.lid],
        [byPart['bottom-board'], byPart['connect-left'], byPart['connect-right']],
    ];
    const rowParts: DesignPartKey[][] = [
        ['base-board', 'base'],
        ['lid-board', 'lid'],
        ['bottom-board', 'connect-left', 'connect-right'],
    ];
    const gap = 60;
    const sizeOf = (group: Panel[]) => bounds(group.map((p) => p.polygon));
    const colX = [0];
    for (let c = 1; c < 3; c++) {
        colX.push(colX[c - 1] + Math.max(...rows.map((row) => (row[c - 1] ? sizeOf(row[c - 1].group).width : 0))) + gap);
    }
    const panels: Panel[] = [];
    const labels: { text: string; x: number; y: number; width: number }[] = [];
    const bleedPaths: string[] = [];
    let y = 0;
    rows.forEach((row, r) => {
        row.forEach(({ name, group }, c) => {
            const bb = sizeOf(group);
            panels.push(...place(group, colX[c], y));
            labels.push({ text: name, x: colX[c], y: y - 8, width: bb.width });
            const poly = bleedPolys[rowParts[r][c]];
            if (poly.length && bleed > 0) {
                bleedPaths.push(polygonToPath(translate(poly, colX[c] - bb.minX, y - bb.minY)));
            }
        });
        y += Math.max(...row.map(({ group }) => sizeOf(group).height)) + gap + 30;
    });
    const r = (v: number) => round(v, 3);
    const chipboard: ChipboardPiece[] = [
        { part: 'base-board', name: 'Tray board (one piece, V-grooved)', width: r(L + 2 * D), height: r(W + 2 * D), quantity: 1 },
        { part: 'lid-board', name: 'Door board (one piece, V-grooved)', width: r(doorT + sideH), height: r(bottomW + 2 * doorT), quantity: 2 },
        { part: 'bottom-board', name: 'Bottom board', width: r(bottomL), height: r(bottomW), quantity: 1 },
    ];
    return {
        ...buildDielineResult(panels, {
            parts: [...HALF_CENTER_OPEN_PARTS],
            combinedSheet: true,
            sheetLabels: labels,
            bleed,
            sizes: {
                inner: { length: L - 2 * t, width: W - 2 * t, depth: D - t },
                knife: { length: L, width: W, depth: D },
                // Pacdora outer at the default board; other boards follow
                // the same two-boards-plus-wrap formula (unverified live).
                outer: { length: L + 0.3 + 2 * t, width: W + 0.3 + 2 * t, depth: D + 0.3 + 2 * t },
                foldOffset: 0,
            },
        }),
        bleedPath: bleedPaths.filter(Boolean).join(' '),
        partPaths,
        dxfBleed: true,
        chipboard,
    };
}
