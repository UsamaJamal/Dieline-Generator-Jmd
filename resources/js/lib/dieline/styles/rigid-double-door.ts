import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { bounds, pt, rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { arc, mirrored, tangentAngle } from './rigid-lid-base';
import { measuredDoorCore, rigidDoorCad } from './rigidDoorCad';
import { rigid362030 } from './rigid-362030';
import { sheetGrid } from './sheetGrid';

/**
 * Double door rigid gift box, from Pacdora's 362081 (its .ai sheet: 123 × 103 × 41.5 mm manufacture size,
 * 120 × 100 × 40 inside, 1.5 mm board). A tray stands on a bottom board; two doors, each half the top
 * with a side wall and half of the front and back, turn down from the bottom's left and right edges.
 *
 * - Interior box: a one-piece board tray, its wrap (turn-ins as deep as the box) and the paper on its floor.
 * - Exterior box: the two doors' boards and the bottom board under one wrap, with the bottom in its middle,
 *   then on each side a hinge strip, the side wall and half the top with its front and back halves.
 * - Two connection papers: over each hinge from the bottom board up the inside of the side wall.
 *
 * Inputs are the inside size (L × W × D), like the other rigid boxes.
 */

/** Both wraps are cut this much bigger than their boards (mm). */
const WRAP = 0.5;
/** The rim over a board's edge is the board plus this, or a little less on the ears and the doors' front edges (mm). */
const RIM = 0.1;
const SMALL_RIM = -0.05;
/** Corner ear width (mm). */
const EAR = 15;
/** Ends of the papers glued to a flat board taper this much (degrees). */
const TAPER = Math.tan((15 * Math.PI) / 180);
/** The tray's bottom corner relief: this far out along the corner (mm)… the doors' a little nearer. */
const TRAY_RELIEF = 1.2;
const DOOR_RELIEF = 1;
const RELIEF_R = 0.5;
/**
 * Measured on Pacdora 362080 and 362081 at 0.5–3 mm board (docs/pacdora-reverse-engineering/double-door-*.md):
 * the tray's wrap is cut bigger than its board in steps, on the walls and on the floor…
 */
const trayWrapAllowance = (board: number) => (board >= 3 - 1e-6 ? { wall: 1, floor: 0.8 } : board >= 2 - 1e-6 ? { wall: 0.8, floor: 0.7 } : { wall: WRAP, floor: WRAP });
/** …its corner reliefs and the short walls' linings open with the board, from 0.5 mm (to 1.5 mm board) up to 1.5 mm (from 2.5 mm)… */
const trayRelief = (board: number) => Math.min(1.5, Math.max(RELIEF_R, board - 1));
/** …and the hinge strip between the bottom board and a door's side wall is 1.7 boards, to a tenth (halves down): 2.5 mm at 1.5 mm. */
const hingeStrip = (board: number) => Math.ceil(17 * board - 0.5 - 1e-9) / 10;
/** Length × width of the magnets' seats in the doors' meeting edges (mm). */
const MAGNET = { long: 10, deep: 5 };

export type DoubleDoorSizes = {
    board: number;
    turnIn: number;
    /** The tray's board: its floor and the height of its walls, outside. */
    tray: { length: number; width: number; height: number };
    /** One door's board: half the top across, the box's outside depth, and its side wall's height. */
    door: { top: number; width: number; height: number };
    bottom: { length: number; width: number };
    /** The strip of wrap between the bottom board and a side wall: it bends round the bottom's edge. */
    strip: number;
};

export function doubleDoorSizes(params: BoxParams): DoubleDoorSizes {
    const { L, W, D, t } = dims(params);
    const mm = (v: number | undefined, fallback: number) => (v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit));
    const board = mm(params.rigid?.boardThickness, t || 2);
    const turnIn = Math.max(6, mm(params.rigid?.turnIn, 15));
    const play = Math.max(0.3, mm(params.rigid?.lidClearance, 1.4));
    const tray = { length: L + 2 * board, width: W + 2 * board, height: D + board };
    const width = tray.width + 2 * board + Math.max(0.2, play - 0.3);
    return {
        board,
        turnIn,
        tray,
        door: { top: (tray.length + play) / 2 + board, width, height: tray.height + board + play },
        bottom: { length: tray.length + play, width },
        strip: hingeStrip(board),
    };
}

/**
 * Where the turn-ins of two edges meet at a board's corner they are cut apart: a round end just past the
 * edge, opening to one board each side. Points are (along the edge from the corner, past the edge).
 */
function slot(board: number) {
    const at = Math.min(1, board * (2 / 3));
    const r = at / 2;
    const open = pt(board, board);
    const c = pt(0, at);
    const side = [...arc(c.x, c.y, r, -Math.PI / 2, tangentAngle(open, c, r, -1), 3), open];
    const last = side[side.length - 2];
    return {
        /** Past the edge, where the paper is first cut. */
        tip: at - r,
        side,
        /** How far from the corner the cut is, so a crease ends there, this far past the edge. */
        reach: (past: number) => last.x + ((past - last.y) * (open.x - last.x)) / (open.y - last.y),
    };
}

const panelOf = (part: Panel['part'], id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
    ...{ id, name, polygon, foldAngle: 0, side: 'outside', part },
    ...more,
});

/** A board tray in one piece: the floor with a wall on each side, all inside the corners of the next. */
function trayBoard(L: number, W: number, H: number): Panel[] {
    const p = 'base-board';
    const wall = (name: string, polygon: Pt[], a: Pt, b: Pt) => panelOf(p, `${p}-${name}`, `Tray board ${name}`, polygon, { hinge: hinge(a, b), parentId: `${p}-floor`, foldAngle: 90 });
    return [
        panelOf(p, `${p}-floor`, 'Tray board floor', rect(0, 0, L, W)),
        wall('back', rect(0, -H, L, H), pt(0, 0), pt(L, 0)),
        wall('front', rect(0, W, L, H), pt(0, W), pt(L, W)),
        wall('left', rect(-H, 0, H, W), pt(0, 0), pt(0, W)),
        wall('right', rect(L, 0, H, W), pt(L, 0), pt(L, W)),
    ];
}

/** The tray's wrap: its turn-ins line the walls to the floor; the long walls' ears go round the corners. */
function trayWrap({ board: t, turnIn, tray }: DoubleDoorSizes, edgeWrap?: { turn: number; ear: number }): Panel[] {
    const add = trayWrapAllowance(t);
    const R = trayRelief(t);
    const [A, B, h] = [tray.length + add.floor, tray.width + add.floor, tray.height + add.wall];
    const rim = t + RIM;
    const deep = rim + (edgeWrap?.turn ?? tray.height - t + add.wall);
    const E = Math.min(edgeWrap?.ear ?? EAR, B * 0.35, h - 1);
    turnIn = edgeWrap?.turn ?? turnIn;
    const cut = slot(t);
    const relief = pt(-(TRAY_RELIEF - RELIEF_R + R), 0);
    const earCorner = pt(-E, -E / 2);
    const tip = pt(relief.x + R, 0);
    const P = 'base';

    const back = panelOf(P, 'base-back', 'Tray Back', rect(0, -h, A, h), { hinge: hinge(pt(0, 0), pt(A, 0)), parentId: 'base-bottom', foldAngle: 90 });
    const left = panelOf(
        P,
        'base-left',
        'Tray Left',
        [pt(0, 0), pt(0, B), ...arc(relief.x, B, R, 0, -Math.PI / 2), pt(-h, B - R), pt(-h, R), ...arc(relief.x, 0, R, Math.PI / 2, 0)],
        { hinge: hinge(pt(0, 0), pt(0, B)), parentId: 'base-bottom', foldAngle: 90, bends: [{ a: pt(0, 0), b: tip }, { a: pt(0, B), b: pt(tip.x, B) }] },
    );
    const backLining = panelOf(
        P,
        'base-lining-back',
        'Tray Lining back',
        [
            ...[pt(0, -h), pt(A, -h)],
            ...cut.side.map((q) => pt(A - q.x, -h - q.y)),
            ...[pt(A - t, -h - deep), pt(t, -h - deep)],
            ...cut.side.map((q) => pt(q.x, -h - q.y)).reverse(),
        ],
        {
            ...{ hinge: hinge(pt(0, -h), pt(A, -h)), parentId: 'base-back', foldAngle: 180, side: 'inside' },
            creases: [{ a: pt(cut.reach(rim), -h - rim), b: pt(A - cut.reach(rim), -h - rim) }],
            bends: [{ a: pt(0, -h), b: pt(0, -h - cut.tip) }, { a: pt(A, -h), b: pt(A, -h - cut.tip) }],
        },
    );
    // The short walls' linings: a little narrower than the wall once over the rim.
    const [n0, n1] = [R, R + RELIEF_R];
    const atRim = n0 + ((rim - 0.5) / (t + 0.1)) * (n1 - n0);
    const over = (past: number, inset: number) => [pt(-h - past, inset), pt(-h - past, B - inset)];
    const [a, b, c, d] = [over(0, n0), over(0.5, n0), over(t + 0.6, n1), over(deep, n1)];
    const leftLining = panelOf(P, 'base-lining-left', 'Tray Lining left', [a[0], a[1], b[1], c[1], d[1], d[0], c[0], b[0]], {
        ...{ hinge: hinge(a[0], a[1]), parentId: 'base-left', foldAngle: 180, side: 'inside' },
        creases: [{ a: pt(-h - rim, atRim), b: pt(-h - rim, B - atRim) }],
    });
    const ear = panelOf(
        P,
        'base-ear-back-left',
        'Tray Corner ear back left',
        [pt(0, 0), pt(0, -h), pt(-E, -h), earCorner, ...arc(relief.x, relief.y, R, tangentAngle(earCorner, relief, R, 1), 0)],
        { hinge: hinge(pt(0, 0), pt(0, -h)), parentId: 'base-back', foldAngle: 90, side: 'inside' },
    );
    const earRim = t + SMALL_RIM;
    const earTab = panelOf(
        P,
        'base-ear-back-left-tab',
        'Tray Corner ear back left turn-in',
        [pt(0, -h), ...cut.side.map((q) => pt(-q.x, -h - q.y)), pt(-t, -h - turnIn), pt(-E, -h - turnIn), pt(-E, -h)],
        {
            ...{ hinge: hinge(pt(-E, -h), pt(0, -h)), parentId: 'base-ear-back-left', foldAngle: 180, side: 'inside' },
            creases: [{ a: pt(-E, -h - earRim), b: pt(-cut.reach(earRim), -h - earRim) }],
        },
    );

    const [cx, cy] = [A / 2, B / 2];
    const panels = [
        panelOf(P, 'base-bottom', 'Tray Bottom', rect(0, 0, A, B)),
        ...[back, mirrored(back, 'base-front', 'Tray Front', 'base-bottom', null, cy)],
        ...[left, mirrored(left, 'base-right', 'Tray Right', 'base-bottom', cx, null)],
        ...[backLining, mirrored(backLining, 'base-lining-front', 'Tray Lining front', 'base-front', null, cy)],
        ...[leftLining, mirrored(leftLining, 'base-lining-right', 'Tray Lining right', 'base-right', cx, null)],
    ];
    for (const [key, wall, mx, my] of [['back-left', 'back', null, null], ['back-right', 'back', cx, null], ['front-left', 'front', null, cy], ['front-right', 'front', cx, cy]] as const) {
        const name = `Tray Corner ear ${key.replace('-', ' ')}`;
        panels.push(mirrored(ear, `base-ear-${key}`, name, `base-${wall}`, mx, my), mirrored(earTab, `base-ear-${key}-tab`, `${name} turn-in`, `base-ear-${key}`, mx, my));
    }
    // The paper on the tray's floor is cut from the same sheet, under the wrap.
    const floor = { width: tray.length - 2 * t - 0.9, height: tray.width - 2 * t - 0.9 };
    if (!edgeWrap) panels.push(panelOf('liner', 'liner-floor', 'Tray Floor lining', rect(cx - floor.width / 2, B + h + deep + 10, floor.width, floor.height)));
    return panels;
}

/** The two doors' boards, side walls together: half the top at the far end, half the front and back on each side of the wall. */
function doorBoards({ door }: DoubleDoorSizes): Panel[] {
    const p = 'lid-board';
    const { top: T, width: W, height: H } = door;
    const [y0, y1, middle] = [T, T + W, T + W / 2];
    const { long, deep } = MAGNET;
    const seat = rect(0, middle - long / 2, deep, long);
    const id = (name: string) => `${p}-left-${name}`;
    const left = [
        panelOf(p, id('side'), 'Left door board side', rect(T, y0, H, W)),
        panelOf(p, id('top'), 'Left door board top', [pt(0, y0), pt(T, y0), pt(T, y1), pt(0, y1), seat[3], seat[2], seat[1], seat[0]], { hinge: hinge(pt(T, y0), pt(T, y1)), parentId: id('side'), foldAngle: 90 }),
        panelOf(p, id('back'), 'Left door board back', rect(T, 0, H, T), { hinge: hinge(pt(T, y0), pt(T + H, y0)), parentId: id('side'), foldAngle: 90 }),
        panelOf(p, id('front'), 'Left door board front', rect(T, y1, H, T), { hinge: hinge(pt(T, y1), pt(T + H, y1)), parentId: id('side'), foldAngle: 90 }),
        panelOf(p, id('magnet'), 'Left door magnet', seat),
    ];
    const other = (v: string) => v.replace('left', 'right').replace('Left', 'Right');
    return [...left, ...left.map((q) => mirrored(q, other(q.id), other(q.name), q.parentId && other(q.parentId), T + H, null))];
}

/** The exterior box's one wrap, from left to right: left door's top and side wall, the bottom, right door's side wall and top. */
function doorWrap({ board: t, turnIn, door, bottom, strip }: DoubleDoorSizes, edgeWrap?: { turn: number; ear: number }): Panel[] {
    const P = 'lid';
    const [bw, B] = [bottom.length + WRAP, door.width + WRAP];
    const [a, m] = [door.height + WRAP, door.top + WRAP];
    const rim = t + RIM;
    const small = t + SMALL_RIM;
    const turn = rim + (edgeWrap?.turn ?? turnIn);
    const lining = edgeWrap ? turn : rim + door.top - t + WRAP;
    const cut = slot(t);
    const ear = Math.min(edgeWrap?.ear ?? EAR, a - 5);
    // The right door: its side wall starts at x = x0, its top half ends at x = E.
    const x0 = bw + strip;
    const top = x0 + a;
    const E = top + m;
    const relief = pt(top - DOOR_RELIEF, 0);
    const tip = pt(relief.x + RELIEF_R, 0);

    const stripPanel = panelOf(P, 'lid-strip-right', 'Right Hinge Strip', rect(bw, 0, strip, B), { hinge: hinge(pt(bw, 0), pt(bw, B)), parentId: 'lid-bottom', foldAngle: 45 });
    const side = panelOf(
        P,
        'lid-side-right',
        'Right Door Side',
        [
            ...[pt(x0, 0), pt(x0 + 2, RELIEF_R), ...arc(relief.x, 0, RELIEF_R, Math.PI / 2, 0), pt(top, 0)],
            ...[pt(top, B), ...arc(relief.x, B, RELIEF_R, 0, -Math.PI / 2), pt(x0 + 2, B - RELIEF_R), pt(x0, B)],
        ],
        { hinge: hinge(pt(x0, 0), pt(x0, B)), parentId: 'lid-strip-right', foldAngle: 45, bends: [{ a: tip, b: pt(top, 0) }, { a: pt(tip.x, B), b: pt(top, B) }] },
    );
    const topPanel = panelOf(P, 'lid-top-right', 'Right Door Top', rect(top, 0, m, B), { hinge: hinge(pt(top, 0), pt(top, B)), parentId: 'lid-side-right', foldAngle: 90 });
    const topLining = panelOf(
        P,
        'lid-lining-right',
        'Right Door Top lining',
        [pt(E, 0), ...cut.side.map((q) => pt(E + q.y, q.x)), pt(E + lining, t), pt(E + lining, B - t), ...cut.side.map((q) => pt(E + q.y, B - q.x)).reverse(), pt(E, B)],
        {
            ...{ hinge: hinge(pt(E, 0), pt(E, B)), parentId: 'lid-top-right', foldAngle: 180, side: 'inside' },
            creases: [{ a: pt(E + rim, cut.reach(rim)), b: pt(E + rim, B - cut.reach(rim)) }],
            bends: [{ a: pt(E, 0), b: pt(E + cut.tip, 0) }, { a: pt(E, B), b: pt(E + cut.tip, B) }],
        },
    );

    // The back half; the front one mirrors it.
    const wing = panelOf(P, 'lid-wing-right-back', 'Right Door Back', rect(top, -a, m, a), { hinge: hinge(pt(top, 0), pt(E, 0)), parentId: 'lid-top-right', foldAngle: 90 });
    const touch = -Math.PI / 2 + Math.atan(TAPER);
    const q = pt(relief.x + RELIEF_R * Math.cos(touch), RELIEF_R * Math.sin(touch));
    const wingEar = panelOf(
        P,
        'lid-wing-right-back-ear',
        'Right Door Back corner ear',
        [pt(top, 0), ...arc(relief.x, 0, RELIEF_R, 0, touch, 4), pt(top - ear, q.y - (q.x - top + ear) * TAPER), pt(top - ear, -a + ear * TAPER), pt(top, -a)],
        { hinge: hinge(pt(top, 0), pt(top, -a)), parentId: 'lid-wing-right-back', foldAngle: 90, side: 'inside' },
    );
    // The corner between its two turn-ins is cut at 45°, clear of the board by twice its thickness.
    const mitre = Math.min(2 * rim + t / Math.SQRT2, turn - 1);
    const wingTurnIn = panelOf(
        P,
        'lid-wing-right-back-turnin',
        'Right Door Back turn-in',
        [
            ...[pt(top, -a), pt(top, -a - 0.5), pt(top + t / 2, -a - t - 0.6), pt(top + t / 2, -a - turn)],
            ...[pt(E - (turn - mitre), -a - turn), pt(E, -a - mitre), pt(E, -a)],
        ],
        {
            ...{ hinge: hinge(pt(top, -a), pt(E, -a)), parentId: 'lid-wing-right-back', foldAngle: 180, side: 'inside' },
            creases: [{ a: pt(top + (Math.max(0, small - 0.5) / (t + 0.1)) * (t / 2), -a - small), b: pt(E, -a - small) }],
            bends: [{ a: pt(E, -a), b: pt(E, -a - mitre) }],
        },
    );
    const wingLining = panelOf(
        P,
        'lid-wing-right-back-lining',
        'Right Door Back lining',
        [
            ...[pt(E, -a), pt(E, -a - mitre)],
            // The narrow edge wrap keeps the 45° mitre going until the edge. The full lining needs a flat shoulder.
            ...(edgeWrap ? [pt(E + lining, -a + lining - mitre)] : [pt(E + mitre + t / 2, -a + t / 2), pt(E + lining, -a + t / 2)]),
            pt(E + lining, -t),
            ...cut.side.map((v) => pt(E + v.y, -v.x)).reverse(),
            pt(E, 0),
        ],
        { hinge: hinge(pt(E, -a), pt(E, 0)), parentId: 'lid-wing-right-back', foldAngle: 180, side: 'inside', creases: [{ a: pt(E + rim, -a), b: pt(E + rim, -cut.reach(rim)) }] },
    );
    const flap = panelOf(P, 'lid-flap-back', 'Bottom Turn-in back', rect(-strip, -turn, bw + 2 * strip, turn), {
        ...{ hinge: hinge(pt(-strip, 0), pt(bw + strip, 0)), parentId: 'lid-bottom', foldAngle: 180, side: 'inside' },
        creases: [{ a: pt(-strip, -rim), b: pt(bw + strip, -rim) }],
    });

    const front = (v: string) => v.replace('back', 'front').replace('Back', 'Front');
    const right = [stripPanel, side, topPanel, topLining];
    for (const panel of [wing, wingEar, wingTurnIn, wingLining]) right.push(panel, mirrored(panel, front(panel.id), front(panel.name), front(panel.parentId!), null, B / 2));
    const left = (v: string) => v.replace('right', 'left').replace('Right', 'Left');
    return [
        panelOf(P, 'lid-bottom', 'Bottom', rect(0, 0, bw, B)),
        ...[flap, mirrored(flap, 'lid-flap-front', 'Bottom Turn-in front', 'lid-bottom', null, B / 2)],
        ...right,
        ...right.map((panel) => mirrored(panel, left(panel.id), left(panel.name), left(panel.parentId!), bw / 2, null)),
    ];
}

/** The paper over the left hinge, inside: glued to the bottom board, over the strip, up the side wall. The right one mirrors it. */
function connection(side: 'left' | 'right', { board: t, turnIn, door, strip }: DoubleDoorSizes, edgeWrap?: { glue: number; angle: number; reverse: boolean }): Panel[] {
    const P = `connect-${side}` as const;
    const name = side === 'left' ? 'Left' : 'Right';
    const B = door.width + WRAP;
    const glue = edgeWrap?.glue ?? turnIn;
    const taper = edgeWrap ? Math.tan(edgeWrap.angle * Math.PI / 180) : TAPER;
    const x = glue + strip;
    const end = x + door.height - t;
    const panels = [
        panelOf(P, `${P}-wall`, `${name} Door Side lining`, [pt(x, 0), pt(x + 2, t), pt(end, t), pt(end, B - t), pt(x + 2, B - t), pt(x, B)]),
        panelOf(P, `${P}-strip`, `${name} Hinge lining`, rect(glue, 0, strip, B), { hinge: hinge(pt(x, 0), pt(x, B)), parentId: `${P}-wall`, foldAngle: 45, side: 'inside' }),
        panelOf(
            P,
            `${P}-tab`,
            `${name} Glue flap`,
            [pt(glue, 0), pt(glue - 2, 0), pt(0, (glue - 2) * taper), pt(0, B - (glue - 2) * taper), pt(glue - 2, B), pt(glue, B)],
            { hinge: hinge(pt(glue, 0), pt(glue, B)), parentId: `${P}-strip`, foldAngle: 45, side: 'inside' },
        ),
    ];
    return (side === 'left') !== !!edgeWrap?.reverse ? panels : panels.map((panel) => mirrored(panel, panel.id, panel.name, panel.parentId, end / 2, null));
}

/** The sheets, in Pacdora's order. */
export const DOUBLE_DOOR_PARTS = ['base-board', 'base', 'liner', 'lid-board', 'lid', 'bottom-board', 'connect-left', 'connect-right'] as const;

export function generateRigidDoubleDoor(params: BoxParams): DielineResult {
    const s = doubleDoorSizes(params);
    const { tray, door, bottom } = s;
    // 362080 stops all printed wraps just past the board edges; 362081 lines the whole tray and doors.
    const details = params.style === 'rigid-double-door-open' ? resolveFlaps(params) : undefined;
    const connector = details && { glue: details.doorConnectionFlap, angle: details.glueAngle, reverse: !!measuredDoorCore(params, s) };
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper of interior box', trayBoard(tray.length, tray.width, tray.height)],
            ['Wrapping paper of interior box', trayWrap(s, details && { turn: details.doorInnerTurnIn, ear: details.doorInnerEar })],
        ],
        [
            ['Hard board paper of exterior box', doorBoards(s)],
            ['Outside - Wrapping paper of exterior box', doorWrap(s, details && { turn: details.doorOuterTurnIn, ear: details.doorOuterEar })],
        ],
        [
            ['Bottom hard board of exterior box', [panelOf('bottom-board', 'bottom-board', 'Bottom board', rect(0, 0, bottom.length, bottom.width))]],
            ['Left - Connection paper', connection('left', s, connector)],
            ['Right - Connection paper', connection('right', s, connector)],
        ],
    ]);
    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number, quantity = 1): ChipboardPiece => ({ part, name, width: r(width), height: r(height), quantity });
    const chipboard = [
        piece('base-board', 'Tray board (one piece, V-grooved)', tray.length + 2 * tray.height, tray.width + 2 * tray.height),
        piece('lid-board', 'Door board (one piece, V-grooved)', door.top + door.height, door.width + 2 * door.top, 2),
        piece('bottom-board', 'Bottom board', bottom.length, bottom.width),
    ];
    const parts = details ? DOUBLE_DOOR_PARTS.filter((part) => part !== 'liner') : [...DOUBLE_DOOR_PARTS];
    if (params.rigidCoreProfile === 362030) {
        // The DXF provides all manufacturing paths. The assembly needs only
        // the folded panels and can skip the generic polygon offset operations.
        return rigid362030(s, {
            panels, parts, combinedSheet: true,
            overallSize: bounds(panels.map(panel => panel.polygon)),
            cutPath: '', creasePaths: [], bleedPath: '', safePath: '',
        });
    }
    const result = buildDielineResult(panels, { parts, combinedSheet: true, sheetLabels: labels, bleed: details?.bleed ?? 3 });
    return rigidDoorCad(params, s, { ...result, chipboard, dxfBleed: true, ...(details?.bleed === 0 && { bleedPath: '' }) });
}
