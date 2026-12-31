import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, polygonToPath, polygonsToPath, pt, rect, round, signedArea, translate, union } from '../geometry';
import { printEdge } from '../printEdge';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { mirrored, tangentAngle } from './rigid-lid-base';
import { place } from './sheetGrid';
import { telescopeWrapFit } from './telescopeWrap';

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
 * Wrap sheets carry 3 mm bleed round their cut (printEdge); at the default it is the DXF's own bleed layer.
 * Every allowance that moves with the size or the board is in `halfCenterOpenFit`, read through Pacdora's knife data on
 * 2026-12-30 at 126 sizes and boards from 0.5 to 5 mm (fixtures/dielines/knife-36208001.json).
 */
export const HALF_CENTER_OPEN_PARTS = ['base', 'lid', 'connect-left', 'connect-right', 'base-board', 'lid-board', 'bottom-board'] as const;

/** What steps with the board and the width. All lengths are millimetres. */
function halfCenterOpenFit(W: number, t: number) {
    // The reliefs' rounds, and how far their round end stands off a fold: as on the telescope boxes.
    const { reliefR: r, reliefAt, slotTip } = telescopeWrapFit(t);
    return {
        r, slotTip,
        /** The tray's side walls and ears start this far in from the floor's corner. */
        earGap: reliefAt - r,
        /** The tray wrap's floor over the board's, both sides together, and its wall over the board's. */
        face: t < 1.9999 ? 0.5 : t < 2.9999 ? 0.7 : 0.8,
        wall: t < 1.9999 ? 0.5 : t < 2.9999 ? 0.8 : 1,
        /** Half the mouth of a slot: a board, in whole quarters. */
        slotHalf: t < 1.9999 ? 1.5 : Math.min(3.75, Math.round(4 * t) / 4),
        /** The side turn-ins step in by this much. */
        step: Math.floor((t + 1.0001) / 2) / 2,
        /**
         * The hinge strip: close on 1.7 boards, in whole tenths. The two constants are fitted to Pacdora's strips at all
         * 46 boards from 0.5 to 5 mm; a plain 1.7 is a tenth too wide at 3.8 and 4.8 mm.
         */
        strip: Math.round(10 * (1.698 * t - 0.003)) / 10,
        /** The cover's bottom board over the tray's width and two boards. Read at 91.7 and 100, 112.8 and 120: it steps between. */
        bottomExtra: W >= 119.9999 ? 1.3 : W >= 99.9999 ? 1.1 : 0.8,
    };
}

type Seg = { a: Pt; b: Pt };
const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });

export function generateRigidHalfCenterOpen(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const t = params.rigid?.boardThickness !== undefined
        ? (params.unit === 'in' ? params.rigid.boardThickness * 25.4 : params.rigid.boardThickness)
        : dims(params).t;
    const f = resolveFlaps(params);
    const bleed = f.bleed ?? 3;
    const turnIn = f.giftTurnIn;
    const earW = f.giftEar;
    const glue = f.glue;
    const { r, slotTip, earGap, face, wall: wallExtra, slotHalf, step, strip, bottomExtra } = halfCenterOpenFit(W, t);

    const groove = t + 0.1; // the outer of the two creases over a board's edge…
    const inner = t - 0.05; // …and the inner one, on the ears and the doors' wings
    // Fine enough that the bleed's corners, three millimetres further out, stay on their round as well.
    const steps = (turn: number) => Math.max(2, Math.ceil(Math.abs(turn) / (2 * Math.acos(1 - 0.04 / (r + 3)))));
    const arc = (c: Pt, from: number, to: number) => arcPoints(c, r, from, to, steps(to - from));

    // One side of a slot between two turn-ins, out from the fold (v) and off the slot's middle (u): its round end, then
    // straight at the mouth's corner. `at(v)` is where that straight line crosses a crease: past the corner on a thick
    // board, where Pacdora's cut runs out to the crease and back.
    const mouth = pt(slotHalf, slotTip + 2 * r);
    const tip = pt(0, slotTip + r);
    const slotAngle = tangentAngle(mouth, tip, r, -1);
    const touch = pt(r * Math.cos(slotAngle), tip.y + r * Math.sin(slotAngle));
    const at = (v: number) => touch.x + ((mouth.x - touch.x) * (v - touch.y)) / (mouth.y - touch.y);
    const slotSide = (crease: number): Pt[] => [
        ...arc(tip, -Math.PI / 2, slotAngle), pt(at(crease), crease), mouth,
    ];
    const panel = (part: DesignPartKey, id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
        id, name, polygon, foldAngle: 0, side: 'outside', part, ...more,
    });

    /* ------------------------------------------------------------- tray wrap */
    const floorL = L + face;
    const floorW = W + face;
    const wall = D + wallExtra;
    const ti = turnIn + groove; // turn-in plus its groove, sheet edge to wall
    const tx0 = ti + wall; // floor left
    const tx1 = tx0 + floorL; // floor right
    const ty0 = ti + wall; // floor top
    const ty1 = ty0 + floorW; // floor bottom
    const trayW = tx1 + wall + ti;
    const trayH = ty1 + wall + ti;
    const cx = trayW / 2;
    const cy = trayH / 2;

    const lining = slotSide(groove);
    const backLining: Pt[] = [
        pt(tx0 + slotHalf, 0), pt(tx1 - slotHalf, 0), ...[...lining].reverse().map((q) => pt(tx1 - q.x, ti - q.y)),
        pt(tx1, ti), pt(tx0, ti), ...lining.map((q) => pt(tx0 + q.x, ti - q.y)),
    ];
    const backEarTurnIn: Pt[] = [
        pt(tx0 - earW, ti - turnIn), pt(tx0 - slotHalf, ti - turnIn),
        ...slotSide(inner).reverse().map((q) => pt(tx0 - q.x, ti - q.y)),
        pt(tx0, ti), pt(tx0 - earW, ti),
    ];
    const earFar = pt(tx0 - earW, ty0 - turnIn / 2);
    const earRound = pt(tx0 - earGap - r, ty0);
    const backEar: Pt[] = [
        pt(tx0 - earW, ti), pt(tx0, ti), pt(tx0, ty0), pt(tx0 - earGap, ty0),
        ...arc(earRound, 0, tangentAngle(earFar, earRound, r, 1)), earFar,
    ];
    const leftWall: Pt[] = [
        pt(ti, ty0 + r), ...arc(earRound, Math.PI / 2, 0),
        pt(tx0, ty0), pt(tx0, ty1), pt(tx0 - earGap, ty1),
        ...arc(pt(earRound.x, ty1), 0, -Math.PI / 2), pt(ti, ty1 - r),
    ];
    // The side turn-ins step in on a slant that crosses the crease here.
    const slant = r + (step * (groove - step)) / groove;
    const leftLining: Pt[] = [
        pt(0, ty0 + r + step), pt(turnIn - step, ty0 + r + step), pt(turnIn, ty0 + slant),
        pt(ti - step, ty0 + r), pt(ti, ty0 + r), pt(ti, ty1 - r),
        pt(ti - step, ty1 - r), pt(turnIn, ty1 - slant),
        pt(turnIn - step, ty1 - r - step), pt(0, ty1 - r - step),
    ];

    const base: Panel[] = [panel('base', 'base-bottom', 'Tray Bottom', rect(tx0, ty0, floorL, floorW))];
    const backWall = panel('base', 'base-back', 'Tray Back', rect(tx0, ti, floorL, wall),
        { parentId: 'base-bottom', hinge: hinge(pt(tx0, ty0), pt(tx1, ty0)), foldAngle: 90 });
    const backLiningPanel = panel('base', 'base-lining-back', 'Tray Lining Back', backLining, {
        parentId: 'base-back', hinge: hinge(pt(tx0, ti), pt(tx1, ti)), foldAngle: 180, side: 'inside',
        creases: [seg(tx0 + at(groove), turnIn, tx1 - at(groove), turnIn)],
        bends: [seg(tx0, ti - slotTip, tx0, ti), seg(tx1, ti - slotTip, tx1, ti)],
    });
    const earPanel = panel('base', 'base-ear-back-left', 'Tray Corner Ear Back Left', backEar, {
        parentId: 'base-back', hinge: hinge(pt(tx0, ti), pt(tx0, ty0)), foldAngle: 90, side: 'inside',
        bends: [seg(tx0 - earGap, ty0, tx0, ty0)],
    });
    const earTurnInPanel = panel('base', 'base-ear-back-left-tab', 'Tray Corner Ear Back Left Turn-in', backEarTurnIn, {
        parentId: 'base-ear-back-left', hinge: hinge(pt(tx0 - earW, ti), pt(tx0, ti)), foldAngle: 180, side: 'inside',
        creases: [seg(tx0 - earW, ti - inner, tx0 - at(inner), ti - inner)],
        bends: [seg(tx0, ti - slotTip, tx0, ti)],
    });
    const leftWallPanel = panel('base', 'base-left', 'Tray Left', leftWall, {
        parentId: 'base-bottom', hinge: hinge(pt(tx0, ty0), pt(tx0, ty1)), foldAngle: 90,
        bends: [seg(tx0 - earGap, ty0, tx0, ty0), seg(tx0 - earGap, ty1, tx0, ty1)],
    });
    const leftLiningPanel = panel('base', 'base-lining-left', 'Tray Lining Left', leftLining, {
        parentId: 'base-left', hinge: hinge(pt(ti, ty0 + r), pt(ti, ty1 - r)), foldAngle: 180, side: 'inside',
        creases: [seg(turnIn, ty0 + slant, turnIn, ty1 - slant)],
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
    const bottomW = W + 2 * t + bottomExtra;
    const bw = bottomL + 0.5; // wrap bottom panel
    const B = bottomW + 0.5; // wrap band height
    const sideH = D + t + 1.4; // door side wall board
    const a = sideH + 0.5; // wrap side wall / wing height
    const doorT = bottomL / 2 + t; // door top board
    const m = doorT + 0.5; // wrap door top
    const wingTi = ti; // wing turn-in plus groove
    // The wings' outer corners are cut off at 45 degrees, this far down the meeting edge.
    const cutOff = Math.min(wingTi, 0.2 + (2 + Math.SQRT1_2) * t);
    const tan15 = Math.tan(Math.PI / 12);
    const sideR = pt(0.5 + r, r); // where the side walls' reliefs turn, in from the door top's corner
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
        pt(rx0, my0), pt(rx0 + 2, my0 + r),
        ...arc(pt(rx1 - sideR.x, my0), Math.PI / 2, 0),
        pt(rx1, my0), pt(rx1, my1), pt(rx1 - 0.5, my1),
        ...arc(pt(rx1 - sideR.x, my1), 0, -Math.PI / 2),
        pt(rx0 + 2, my1 - r), pt(rx0, my1),
    ], {
        parentId: 'lid-strip-right', hinge: hinge(pt(rx0, my0), pt(rx0, my1)), foldAngle: 45,
        bends: [seg(rx1 - 0.5, my0, rx1, my0), seg(rx1 - 0.5, my1, rx1, my1)],
    });
    const topRight = panel('lid', 'lid-top-right', 'Right Door Top', rect(rx1, my0, m, B),
        { parentId: 'lid-side-right', hinge: hinge(pt(rx1, my0), pt(rx1, my1)), foldAngle: 90 });
    // The meeting-edge turn-in strip, chamfered at the corners, notched
    // where the wings fold past it.
    const notch = (y: number): Pt[] => [
        pt(lidW, y - slotHalf), ...[...lining].reverse().map((q) => pt(rx2 + q.y, y - q.x)),
        ...lining.slice(1).map((q) => pt(rx2 + q.y, y + q.x)), pt(lidW, y + slotHalf),
    ];
    // Pacdora creases the fold beside each notch; ours was cut there. It stands on the other product with this box
    // (luxury-jewelry-gift-box, marked with its Pacdora number), whose drawing is not to move; here it is left out.
    const beside: Seg[] = params.rigidCoreProfile === 36208001 ? [] : [seg(rx2, my0 - slotHalf, rx2, my0), seg(rx2, my1, rx2, my1 + slotHalf)];
    // Split at the wing folds so each stretch folds with its own face in 3D.
    const liningRight = panel('lid', 'lid-lining-right', 'Right Door Meeting Turn-in', [
        pt(rx2, my0 - slotHalf), ...notch(my0), ...notch(my1), pt(rx2, my1 + slotHalf),
    ], {
        parentId: 'lid-top-right', hinge: hinge(pt(rx2, my0), pt(rx2, my1)), foldAngle: 180, side: 'inside',
        creases: [seg(rx2 + groove, my0 + at(groove), rx2 + groove, my1 - at(groove)), ...beside],
        bends: [seg(rx2, my0 - slotHalf, rx2 + mouth.y, my0 - slotHalf), seg(rx2, my1 + slotHalf, rx2 + mouth.y, my1 + slotHalf)],
    });
    const liningRightBack = panel('lid', 'lid-wing-right-back-lining', 'Right Door Meeting Turn-in Back', [
        pt(rx2, wy0 - cutOff), pt(lidW, wy0 + wingTi - cutOff), pt(lidW, my0 - slotHalf), pt(rx2, my0 - slotHalf),
    ], {
        parentId: 'lid-wing-right-back', hinge: hinge(pt(rx2, wy0), pt(rx2, my0 - slotHalf)), foldAngle: 180, side: 'inside',
        creases: [seg(rx2 + groove, wy0, rx2 + groove, my0 - at(groove))],
        bends: [seg(rx2, wy0 - cutOff, rx2, wy0), seg(rx2, my0 - slotHalf, rx2 + mouth.y, my0 - slotHalf)],
    });
    const wingBack = panel('lid', 'lid-wing-right-back', 'Right Door Back', rect(rx1, wy0, m, a),
        { parentId: 'lid-top-right', hinge: hinge(pt(rx1, my0), pt(rx2, my0)), foldAngle: 90 });
    const wingEar = panel('lid', 'lid-wing-right-back-ear', 'Right Door Back Corner Ear', [
        pt(rx1, wy0), pt(rx1 - earW, wy0 + earW * tan15),
        pt(rx1 - earW, my0 - r * Math.cos(Math.PI / 12) - (earW - sideR.x + r * Math.sin(Math.PI / 12)) * tan15),
        ...arc(pt(rx1 - sideR.x, my0), (-5 * Math.PI) / 12, 0),
        pt(rx1, my0),
    ], {
        parentId: 'lid-wing-right-back', hinge: hinge(pt(rx1, wy0), pt(rx1, my0)), foldAngle: 90, side: 'inside',
        bends: [seg(rx1 - 0.5, my0, rx1, my0)],
    });
    const wingTurnIn = panel('lid', 'lid-wing-right-back-turnin', 'Right Door Back Turn-in', [
        pt(rx1, wy0), pt(rx1, wy0 - 0.5), pt(rx1 + t / 2, wy0 - 0.5 - groove), pt(rx1 + t / 2, 0),
        pt(rx2 - (wingTi - cutOff), 0), pt(rx2, wy0 - cutOff), pt(rx2, wy0),
    ], {
        parentId: 'lid-wing-right-back', hinge: hinge(pt(rx1, wy0), pt(rx2, wy0)), foldAngle: 180, side: 'inside',
        creases: [seg(rx1 + ((t / 2) * (inner - 0.5)) / groove, wy0 - inner, rx2, wy0 - inner)],
        bends: [seg(rx2, wy0 - cutOff, rx2, wy0)],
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
    const connection = (side: 'left' | 'right'): Panel[] => {
        const part = `connect-${side}` as DesignPartKey;
        const name = side === 'left' ? 'Left' : 'Right';
        const tab = panel(part, `connect-${side}-tab`, `${name} Glue Flap`, [
            pt(0, (glue - 2) * tan15), pt(glue - 2, 0), pt(glue, 0), pt(glue, B),
            pt(glue - 2, B), pt(0, B - (glue - 2) * tan15),
        ], { parentId: `connect-${side}-strip`, hinge: hinge(pt(glue, 0), pt(glue, B)), foldAngle: 45, side: 'inside' });
        const hingeStrip = panel(part, `connect-${side}-strip`, `${name} Hinge Lining`,
            rect(glue, 0, strip, B),
            { parentId: `connect-${side}-wall`, hinge: hinge(pt(glue + strip, 0), pt(glue + strip, B)), foldAngle: 45, side: 'inside' });
        const wallPanel = panel(part, `connect-${side}-wall`, `${name} Door Side Lining`, [
            pt(glue + strip, 0), pt(glue + strip + 2, t), pt(glue + strip + turnIn, t),
            pt(glue + strip + turnIn, B - t), pt(glue + strip + 2, B - t), pt(glue + strip, B),
        ]);
        const panels = [tab, hingeStrip, wallPanel];
        // Pacdora's left paper has its glue flap on the right and its right one on the left (read 2026-12-31: layerNames lists
        // TopFacepaperB, the left one on its sheet, before TopFacepaperA).
        return side === 'right' ? panels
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

    /* ------------------------------------------------------- bleed outlines */
    const edge = (sheet: Panel[]) => union(sheet.map((p) => p.polygon)).flatMap((outline) => (outline.length > 2 && signedArea(outline) > 0 ? printEdge(polygonToPath(outline), bleed) : []));
    // In the DXF the bleed at the tray's front right corner, and at that one alone, takes the turn-in's slant straight from
    // the fold instead of from the step its cut starts it at.
    const stepped = (q: Pt) => step > 0 && ([[ti - step, r], [turnIn, slant]] as const).some(([x, y]) => Math.abs(2 * cx - q.x - x) < 1e-3 && Math.abs(ty1 - q.y - y) < 1e-3);
    const bleedPolys: Record<string, Pt[][]> = {
        base: edge(base.map((p) => (p.id === 'base-lining-right' ? { ...p, polygon: p.polygon.filter((q) => !stepped(q)) } : p))), lid: edge(lid), 'connect-left': edge(connectLeft), 'connect-right': edge(connectRight),
        'base-board': [], 'lid-board': [], 'bottom-board': [],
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
            bleedPath: polygonsToPath(bleedPolys[part]),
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
    rows.forEach((sheets, row) => {
        sheets.forEach(({ name, group }, c) => {
            const bb = sizeOf(group);
            panels.push(...place(group, colX[c], y));
            // The left connection paper's name runs on over the empty rest of its column, as on Pacdora.
            const wide = rowParts[row][c] === 'connect-left' ? colX[c + 1] - colX[c] - gap : bb.width;
            labels.push({ text: name, x: colX[c], y: y - 8, width: wide });
            for (const poly of bleedPolys[rowParts[row][c]]) bleedPaths.push(polygonToPath(translate(poly, colX[c] - bb.minX, y - bb.minY)));
        });
        y += Math.max(...sheets.map(({ group }) => sizeOf(group).height)) + gap + 30;
    });
    const mm = (v: number) => round(v, 3);
    const chipboard: ChipboardPiece[] = [
        { part: 'base-board', name: 'Tray board (one piece, V-grooved)', width: mm(L + 2 * D), height: mm(W + 2 * D), quantity: 1 },
        { part: 'lid-board', name: 'Door board (one piece, V-grooved)', width: mm(doorT + sideH), height: mm(bottomW + 2 * doorT), quantity: 2 },
        { part: 'bottom-board', name: 'Bottom board', width: mm(bottomL), height: mm(bottomW), quantity: 1 },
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
                // Pacdora's own at every board from 0.5 to 5 mm.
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
