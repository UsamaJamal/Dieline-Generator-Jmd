import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, polygonToPath, pt, rect, round, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { OPEN_GIFT_MAGNET_HEIGHT, OPEN_GIFT_PEAK_TURN_IN, openGiftEarStart, openGiftFootStep, openGiftMagnetAt, openGiftSizes, openGiftSlot } from './openGift36011001Rules';
import { dims, hinge } from './parts';
import { place } from './sheetGrid';

/**
 * Open gift box (Pacdora 36011001), from its DXF at the default
 * 184 x 104 x 42 mm on 2 mm greyboard (fixture
 * open-gift-36011001-184x104x42-greyboard-2mm-reference.dxf, 2026-12-24).
 *
 * Six sheets, in the DXF's order (bottom to top there):
 * - back-strip: 180.7 x 32.1 wrap strip, two 15 mm faces round a 2.1 groove.
 * - base: the tray's side wrap band — glue 15, walls 104.7 / 184.7 / 104.7,
 *   glue 15; wall height 42.7, a 17.1 turn-in over the rim (notched at every
 *   corner, creased at 15) and 20 mm ears under the floor. Its bleed is the
 *   rectangle round the turn-in and walls only, not the ears.
 * - liner: 186 wide; a peaked flap, the 109 face and a 30 turn-in.
 * - lid: the cover wrap, 234.2 wide — 20 turn-ins round 2.1 grooves and the
 *   190 cover (peaked flap, 109 front, 47 spine, 109 back, chamfered turn-in).
 * - base-board: the tray board cross, floor 184 x 104, walls 42, a 15 mm
 *   magnet hole in the front wall. No bleed (board).
 * - lid-board: the cover board, 190 wide — peaked flap (22 + 21 peak, magnet
 *   hole), 109 front, 47 spine, 109 back. No bleed (board).
 *
 * Wrap sheets carry 3 mm bleed. The sizes above are the default's; how every
 * one of them moves with the box and the board is in openGift36011001Rules.ts,
 * read from Pacdora's knife data on 2026-12-30.
 */
export const OPEN_GIFT_PARTS = ['back-strip', 'base', 'liner', 'lid', 'base-board', 'lid-board'] as const;

type Seg = { a: Pt; b: Pt };
const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });

export function generateOpenGift36011001(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const t = params.rigid?.boardThickness !== undefined
        ? (params.unit === 'in' ? params.rigid.boardThickness * 25.4 : params.rigid.boardThickness)
        : dims(params).t;
    const f = resolveFlaps(params);
    const bleed = f.bleed ?? 3;
    const own = openGiftSizes(L, W, D, t);
    const { coverL, face, spine, peak, groove } = own;
    const glue = f.glue ?? own.glue;
    const turnIn = f.giftTurnIn ?? own.glue + groove;
    const ear = f.giftEar ?? own.ear;
    const flapStraight = f.giftFlap ?? own.straight;
    const magnetR = f.giftMagnet ?? 7.5;
    const slot = openGiftSlot(t, groove);
    const hole = (cx: number, cy: number): Pt[][] =>
        (D >= OPEN_GIFT_MAGNET_HEIGHT ? [arcPoints(pt(cx, cy), magnetR, 0, Math.PI * 2, 48)] : []);

    const panel = (part: DesignPartKey, id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
        id, name, polygon, foldAngle: 0, side: 'outside', part, ...more,
    });

    /* ---------------------------------------------------------- back strip */
    const stripL = L + 0.7 - 2 * slot.half;
    const stripFace = own.glue;
    const backStrip: Panel[] = [
        panel('back-strip', 'back-strip-groove', 'Back Strip Groove', rect(0, stripFace, stripL, groove)),
        panel('back-strip', 'back-strip-top', 'Back Strip Top', rect(0, 0, stripL, stripFace),
            { parentId: 'back-strip-groove', hinge: hinge(pt(0, stripFace), pt(stripL, stripFace)), foldAngle: 90 }),
        panel('back-strip', 'back-strip-bottom', 'Back Strip Bottom', rect(0, stripFace + groove, stripL, stripFace),
            { parentId: 'back-strip-groove', hinge: hinge(pt(0, stripFace + groove), pt(stripL, stripFace + groove)), foldAngle: 90 }),
    ];

    /* ------------------------------------------------------------- base band */
    const wallH = D + 0.7;
    const segW = [glue, W + 0.7, L + 0.7, W + 0.7, glue];
    const segNames = ['glue-left', 'left', 'front', 'right', 'glue-right'];
    const xs = [0];
    segW.forEach((w) => xs.push(xs[xs.length - 1] + w));
    const bandW = xs[xs.length - 1];
    const earStart = openGiftEarStart(t);
    const earInset = ear - earStart;
    const slotAtFold = slot.onFold.x;
    // The glue flaps' ears run out at 45 degrees; an ear the user made shorter shortens them too.
    const glueEar = ear < own.ear ? Math.min(earStart + glue, ear) : earStart + glue;
    const base: Panel[] = [];
    segNames.forEach((name, i) => {
        const [x0, x1] = [xs[i], xs[i + 1]];
        const wallId = `base-wall-${name}`;
        const isGlue = i === 0 || i === segNames.length - 1;
        // Turn-in with half the corner slot on each internal side, down to its round end above the corner crease.
        const notch = (x: number, dir: 1 | -1): Pt[] => [
            pt(x + dir * slot.half, 0), ...slot.points.map((q) => pt(x + dir * q.x, turnIn - q.y)),
        ];
        const leftNotch = i > 0 ? notch(x0, 1) : [pt(x0, 0)];
        const rightNotch = i < segNames.length - 1 ? notch(x1, -1).reverse() : [pt(x1, 0)];
        base.push(panel('base', `base-turnin-${name}`, `Base Turn-in ${name}`,
            [...leftNotch, pt(x0, turnIn), pt(x1, turnIn), ...rightNotch],
            {
                parentId: wallId, hinge: hinge(pt(x0, turnIn), pt(x1, turnIn)), foldAngle: 180, side: 'inside',
                // The slot stops above the crease; the panel edge below it
                // is one piece of board with the next turn-in, not a cut (DXF).
                bends: [...(i > 0 ? [seg(x0, turnIn - slot.tip, x0, turnIn)] : []), ...(i < segNames.length - 1 ? [seg(x1, turnIn - slot.tip, x1, turnIn)] : [])],
                creases: [seg(x0 + (i > 0 ? slotAtFold : 0), turnIn - groove, x1 - (i < segNames.length - 1 ? slotAtFold : 0), turnIn - groove)],
            }));
        base.push(panel('base', wallId, `Base Wall ${name}`, rect(x0, turnIn, x1 - x0, wallH),
            i === 2 ? {} : {
                parentId: i < 2 ? `base-wall-${segNames[i + 1]}` : `base-wall-${segNames[i - 1]}`,
                hinge: hinge(pt(i < 2 ? x1 : x0, turnIn), pt(i < 2 ? x1 : x0, turnIn + wallH)),
                foldAngle: 90,
            }));
        const earPoly = isGlue
            ? (i === 0
                ? [pt(x0, turnIn + wallH), pt(x1, turnIn + wallH), pt(x1, turnIn + wallH + earStart), pt(x0, turnIn + wallH + glueEar)]
                : [pt(x0, turnIn + wallH), pt(x1, turnIn + wallH), pt(x1, turnIn + wallH + glueEar), pt(x0, turnIn + wallH + earStart)])
            : [pt(x0, turnIn + wallH), pt(x1, turnIn + wallH), pt(x1, turnIn + wallH + earStart), pt(x1 - earInset, turnIn + wallH + ear), pt(x0 + earInset, turnIn + wallH + ear), pt(x0, turnIn + wallH + earStart)];
        base.push(panel('base', `base-ear-${name}`, `Base Ear ${name}`, earPoly,
            {
                parentId: wallId, hinge: hinge(pt(x0, turnIn + wallH), pt(x1, turnIn + wallH)), foldAngle: 90, side: 'inside',
                // The ear's diagonal starts a little below the crease; the stub above it
                // is one piece of board with the next ear, not a cut (DXF).
                bends: [...(i > 0 ? [seg(x0, turnIn + wallH, x0, turnIn + wallH + earStart)] : []), ...(i < segNames.length - 1 ? [seg(x1, turnIn + wallH, x1, turnIn + wallH + earStart)] : [])],
            }));
    });

    /* ---------------------------------------------------------------- liner */
    // Two boards narrower than the cover, its peak cut from the same slope.
    const linerW = coverL - 2 * t;
    const linerPeak = (peak * linerW) / coverL;
    const linerFlap = linerPeak + flapStraight - 2 * t;
    const linerEnd = linerFlap + face + own.linerTurnIn;
    const liner: Panel[] = [
        panel('liner', 'liner-face', 'Liner Face', rect(0, linerFlap, linerW, face)),
        panel('liner', 'liner-flap', 'Liner Flap',
            [pt(0, linerFlap), pt(0, linerPeak), pt(linerW / 2, 0), pt(linerW, linerPeak), pt(linerW, linerFlap)],
            { parentId: 'liner-face', hinge: hinge(pt(0, linerFlap), pt(linerW, linerFlap)), foldAngle: 90 }),
        panel('liner', 'liner-turnin', 'Liner Turn-in', rect(0, linerFlap + face, linerW, own.linerTurnIn),
            { parentId: 'liner-face', hinge: hinge(pt(0, linerFlap + face), pt(linerW, linerFlap + face)), foldAngle: 180, side: 'inside' }),
    ];

    /* ------------------------------------------------------------ lid wrap */
    const sideTurnIn = own.coverTurnIn;
    const cx0 = sideTurnIn + groove;
    const cx1 = cx0 + coverL;
    const lidW = cx1 + groove + sideTurnIn;
    const midX = lidW / 2;
    // The peak's paper: the board's own slope, a groove outside it, then a turn-in whose ends lean over by the slope
    // once more, so that it folds flat onto the board.
    const lean = Math.atan2(peak, coverL / 2);
    const out = (from: Pt, angle: number, length: number): Pt => pt(from.x - Math.sin(angle) * length, from.y - Math.cos(angle) * length);
    const footStep = openGiftFootStep(t);
    // Measured from the crease between the front and the flap, then moved down to make the sheet start at its top.
    const drawn = (frontY: number) => {
        const foot = pt(cx0, frontY - flapStraight);
        const top = pt(midX, foot.y - peak);
        const notch = out(top, 0, groove / Math.cos(lean));
        const outerFoot = out(foot, lean, groove);
        const step = out(outerFoot, lean - Math.PI / 4, footStep * Math.SQRT1_2);
        return {
            foot, top, notch, outerFoot, step,
            shoulder: out(step, 2 * lean, (OPEN_GIFT_PEAK_TURN_IN - footStep / 2) / Math.cos(lean)),
            tip: out(notch, 2 * lean, OPEN_GIFT_PEAK_TURN_IN / Math.cos(lean)),
        };
    };
    const above = drawn(0);
    const frontY = -Math.min(above.shoulder.y, above.tip.y, above.notch.y);
    const lidFlap = drawn(frontY);
    const mirrored = (q: Pt): Pt => pt(2 * midX - q.x, q.y);
    const spineY = frontY + face;
    const backY = spineY + spine;
    const backEndY = backY + face;
    // The bottom turn-in's corners are cut at 45 degrees, this far past the cover's outer corner.
    const cornerGap = 0.507;
    const chamfer = 2 * sideTurnIn - cornerGap;
    const inFoot = groove + cornerGap;
    const outFoot = 2 * groove + cornerGap;
    const lid: Panel[] = [];
    const leftFlap = [lidFlap.foot, lidFlap.outerFoot, lidFlap.step, lidFlap.shoulder, lidFlap.tip];
    const lidFlapPoly: Pt[] = [pt(cx0, frontY), ...leftFlap, lidFlap.notch, ...leftFlap.map(mirrored).reverse(), pt(cx1, frontY)];
    lid.push(panel('lid', 'lid-back', 'Lid Back',
        [pt(cx0, backY), pt(cx1, backY), pt(cx1, backEndY + outFoot), pt(cx1 - (chamfer - groove - sideTurnIn), backEndY + groove + sideTurnIn),
            pt(cx0 + (chamfer - groove - sideTurnIn), backEndY + groove + sideTurnIn), pt(cx0, backEndY + outFoot)],
        { creases: [seg(cx0, backEndY, cx1, backEndY), seg(cx0, backEndY + groove, cx1, backEndY + groove)] }));
    lid.push(panel('lid', 'lid-spine', 'Lid Spine', rect(cx0, spineY, coverL, spine),
        { parentId: 'lid-back', hinge: hinge(pt(cx0, backY), pt(cx1, backY)), foldAngle: 90 }));
    lid.push(panel('lid', 'lid-front', 'Lid Front', rect(cx0, frontY, coverL, face),
        { parentId: 'lid-spine', hinge: hinge(pt(cx0, spineY), pt(cx1, spineY)), foldAngle: 90 }));
    lid.push(panel('lid', 'lid-flap', 'Lid Flap', lidFlapPoly,
        {
            parentId: 'lid-front', hinge: hinge(pt(cx0, frontY), pt(cx1, frontY)), foldAngle: 90,
            creases: [
                { a: lidFlap.outerFoot, b: lidFlap.notch },
                { a: lidFlap.notch, b: mirrored(lidFlap.outerFoot) },
                { a: lidFlap.notch, b: lidFlap.top },
                { a: lidFlap.foot, b: lidFlap.top },
                { a: lidFlap.top, b: mirrored(lidFlap.foot) },
            ],
        }));
    // Side turn-ins and grooves: one strip each side, running the whole
    // cover and into the chamfered bottom turn-in.
    for (const side of ['left', 'right'] as const) {
        const gx0 = side === 'left' ? sideTurnIn : cx1;
        const gx1 = side === 'left' ? cx0 : cx1 + groove;
        const tx0 = side === 'left' ? 0 : cx1 + groove;
        const tx1 = side === 'left' ? sideTurnIn : lidW;
        const top = lidFlap.foot.y;
        const groovePoly = side === 'left'
            ? [pt(gx0, top), pt(gx1, top), pt(gx1, backEndY + outFoot), pt(gx0, backEndY + inFoot)]
            : [pt(gx0, top), pt(gx1, top), pt(gx1, backEndY + inFoot), pt(gx0, backEndY + outFoot)];
        const turnPoly = side === 'left'
            ? [pt(tx0, top), pt(tx1, top), pt(tx1, backEndY + inFoot), pt(tx0, backEndY - (chamfer - groove - sideTurnIn))]
            : [pt(tx0, top), pt(tx1, top), pt(tx1, backEndY - (chamfer - groove - sideTurnIn)), pt(tx0, backEndY + inFoot)];
        lid.push(panel('lid', `lid-groove-${side}`, `Lid Groove ${side}`, groovePoly,
            {
                parentId: 'lid-front',
                hinge: hinge(pt(side === 'left' ? gx1 : gx0, top), pt(side === 'left' ? gx1 : gx0, backEndY)),
                foldAngle: 90, side: 'inside',
                creases: [
                    seg(gx0, frontY, gx1, frontY), seg(gx0, spineY, gx1, spineY), seg(gx0, backY, gx1, backY),
                    seg(side === 'left' ? gx0 - inFoot : gx0, backEndY, side === 'left' ? gx1 : gx1 + inFoot, backEndY),
                    seg(side === 'left' ? gx1 : gx0, backEndY, side === 'left' ? gx1 : gx0, backEndY + outFoot),
                    seg(side === 'left' ? gx0 - cornerGap : gx0, backEndY + groove, side === 'left' ? gx1 : gx1 + cornerGap, backEndY + groove),
                ],
                bends: [seg(side === 'left' ? gx0 : gx1, backEndY, side === 'left' ? gx0 : gx1, backEndY + inFoot)],
            }));
        lid.push(panel('lid', `lid-turnin-${side}`, `Lid Turn-in ${side}`, turnPoly,
            {
                parentId: `lid-groove-${side}`,
                hinge: hinge(pt(side === 'left' ? tx1 : tx0, top), pt(side === 'left' ? tx1 : tx0, backEndY)),
                foldAngle: 180, side: 'inside',
                creases: [seg(tx0, frontY, tx1, frontY), seg(tx0, spineY, tx1, spineY), seg(tx0, backY, tx1, backY),
                    seg(side === 'left' ? tx1 : tx0, backEndY, side === 'left' ? tx1 : tx0, backEndY + inFoot)],
            }));
    }

    /* ----------------------------------------------------------- base board */
    const baseBoard: Panel[] = [
        panel('base-board', 'base-board-floor', 'Base Board Floor', rect(D, D, L, W)),
        panel('base-board', 'base-board-back', 'Base Board Back', rect(D, 0, L, D),
            { parentId: 'base-board-floor', hinge: hinge(pt(D, D), pt(D + L, D)), foldAngle: 90 }),
        panel('base-board', 'base-board-front', 'Base Board Front', rect(D, D + W, L, D),
            {
                parentId: 'base-board-floor', hinge: hinge(pt(D, D + W), pt(D + L, D + W)), foldAngle: 90,
                holes: hole(D + L / 2, D + W + D / 2),
            }),
        panel('base-board', 'base-board-left', 'Base Board Left', rect(0, D, D, W),
            { parentId: 'base-board-floor', hinge: hinge(pt(D, D), pt(D, D + W)), foldAngle: 90 }),
        panel('base-board', 'base-board-right', 'Base Board Right', rect(D + L, D, D, W),
            { parentId: 'base-board-floor', hinge: hinge(pt(D + L, D), pt(D + L, D + W)), foldAngle: 90 }),
    ];

    /* ------------------------------------------------------------ lid board */
    const boardPeak = peak;
    const boardFlapH = flapStraight + boardPeak;
    const lidBoard: Panel[] = [
        panel('lid-board', 'lid-board-back', 'Lid Board Back', rect(0, boardFlapH + face + spine, coverL, face)),
        panel('lid-board', 'lid-board-spine', 'Lid Board Spine', rect(0, boardFlapH + face, coverL, spine),
            { parentId: 'lid-board-back', hinge: hinge(pt(0, boardFlapH + face + spine), pt(coverL, boardFlapH + face + spine)), foldAngle: 90 }),
        panel('lid-board', 'lid-board-front', 'Lid Board Front', rect(0, boardFlapH, coverL, face),
            { parentId: 'lid-board-spine', hinge: hinge(pt(0, boardFlapH + face), pt(coverL, boardFlapH + face)), foldAngle: 90 }),
        panel('lid-board', 'lid-board-flap', 'Lid Board Flap',
            [pt(0, boardFlapH), pt(0, boardPeak), pt(coverL / 2, 0), pt(coverL, boardPeak), pt(coverL, boardFlapH)],
            {
                parentId: 'lid-board-front', hinge: hinge(pt(0, boardFlapH), pt(coverL, boardFlapH)), foldAngle: 90,
                holes: hole(coverL / 2, boardFlapH - openGiftMagnetAt(flapStraight)),
            }),
    ];

    /* ------------------------------------------------- bleed outlines (DXF) */
    const b = bleed;
    const linerBleed = b / Math.cos(lean) - b * Math.tan(lean);
    const { foot, shoulder, tip, notch: peakNotch } = lidFlap;
    const bleedPolys: Record<string, Pt[]> = {
        'back-strip': rect(-b, -b, stripL + 2 * b, stripFace * 2 + groove + 2 * b),
        // Round the turn-in and walls only; the ears carry no bleed.
        base: rect(-b, -b, bandW + 2 * b, turnIn + wallH + 2 * b),
        liner: [
            pt(-b, linerPeak - linerBleed), pt(linerW / 2, -b / Math.cos(lean)), pt(linerW + b, linerPeak - linerBleed),
            pt(linerW + b, linerEnd + b), pt(-b, linerEnd + b),
        ],
        lid: [
            pt(-b, foot.y - b), pt(shoulder.x - b, shoulder.y - b), pt(tip.x + b, tip.y - b), pt(midX, peakNotch.y - 2 * b),
            pt(mirrored(tip).x - b, tip.y - b), pt(mirrored(shoulder).x + b, shoulder.y - b), pt(lidW + b, foot.y - b),
            pt(lidW + b, backEndY - (chamfer - groove - sideTurnIn) + b), pt(cx1 - (chamfer - groove - sideTurnIn) + b, backEndY + groove + sideTurnIn + b),
            pt(cx0 + (chamfer - groove - sideTurnIn) - b, backEndY + groove + sideTurnIn + b), pt(-b, backEndY - (chamfer - groove - sideTurnIn) + b),
        ],
        'base-board': [],
        'lid-board': [],
    };
    // At the measured default the liner/lid bleed vertices above are the DXF's
    // own (3 mm); other bleed widths scale the offset from the cut outline.
    const groups: [DesignPartKey, string, Panel[]][] = [
        ['back-strip', 'Back - Wrapping paper of interior box', backStrip],
        ['base', 'Wrapping paper of interior box', base],
        ['liner', 'Inside - Wrapping paper of cover box', liner],
        ['lid', 'Outside - Wrapping paper of cover box', lid],
        ['base-board', 'Hard board paper of interior box', baseBoard],
        ['lid-board', 'Hard board paper of cover box', lidBoard],
    ];
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    for (const [part, , panels] of groups) {
        const local = buildDielineResult(panels, { bleed });
        const { minX, minY } = bounds(panels.map((p) => p.polygon));
        partPaths[part] = {
            cutPath: local.cutPath,
            creasePaths: local.creasePaths,
            bleedPath: bleedPolys[part].length ? polygonToPath(translate(bleedPolys[part], -minX, -minY)) : '',
        };
    }
    // Pacdora placement (live screenshot 2026-12-28): interior row over
    // cover row — hard board | wrapping | back strip, then hard board |
    // inside wrapping | outside wrapping. Columns as wide as their widest
    // sheet, 60 mm apart like 360210/36021001. The green bleed on the
    // combined sheet is each wrap sheet's own DXF bleed outline placed
    // with it (the tray ears carry none); the boards have none.
    const byPart = Object.fromEntries(groups.map(([part, name, group]) => [part, { name, group }]));
    const rows = [
        [byPart['base-board'], byPart.base, byPart['back-strip']],
        [byPart['lid-board'], byPart.liner, byPart.lid],
    ];
    const rowParts: DesignPartKey[][] = [
        ['base-board', 'base', 'back-strip'],
        ['lid-board', 'liner', 'lid'],
    ];
    const gap = 60;
    const sizeOf = (group: Panel[]) => bounds(group.map((p) => p.polygon));
    const colX = [0];
    for (let c = 1; c < 3; c++) {
        colX.push(colX[c - 1] + Math.max(...rows.map((row) => sizeOf(row[c - 1].group).width)) + gap);
    }
    const panels: Panel[] = [];
    const labels: { text: string; x: number; y: number; width: number }[] = [];
    const bleedPaths: string[] = [];
    let y = 0;
    rows.forEach((row, r) => {
        row.forEach(({ name, group }, c) => {
            const b = sizeOf(group);
            panels.push(...place(group, colX[c], y));
            labels.push({ text: name, x: colX[c], y: y - 8, width: b.width });
            const poly = bleedPolys[rowParts[r][c]];
            if (poly.length && bleed > 0) {
                bleedPaths.push(polygonToPath(translate(poly, colX[c] - b.minX, y - b.minY)));
            }
        });
        y += Math.max(...row.map(({ group }) => sizeOf(group).height)) + gap + 30;
    });
    const r = (v: number) => round(v, 3);
    const chipboard: ChipboardPiece[] = [
        { part: 'base-board', name: 'Tray board (one piece, V-grooved)', width: r(L + 2 * D), height: r(W + 2 * D), quantity: 1 },
        { part: 'lid-board', name: 'Cover board (one piece, V-grooved)', width: r(coverL), height: r(boardFlapH + 2 * face + spine), quantity: 1 },
    ];
    return {
        ...buildDielineResult(panels, {
            parts: [...OPEN_GIFT_PARTS],
            combinedSheet: true,
            sheetLabels: labels,
            bleed,
            sizes: {
                inner: { length: L, width: W, depth: D },
                knife: { length: L, width: W, depth: D },
                outer: { length: coverL + 0.3, width: face + 0.3, depth: spine + 0.3 },
                foldOffset: 0,
            },
        }),
        bleedPath: bleedPaths.filter(Boolean).join(' '),
        partPaths,
        dxfBleed: true,
        chipboard,
    };
}
