import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '@/types/design';
import { arcPoints, pt, rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { sheetGrid } from './sheetGrid';
import { dims, hinge } from './parts';

/**
 * Pacdora 360120 "Shoulder box / neck box": five sheets, the tray's board and wrap, the neck's board and wrap (one strip
 * round the tray, its two ends lying on the tray's front) and the liner.
 *
 * Read through Pacdora's knife data on 2026-12-30 at sizes from 80 x 50 x 40 to 913 x 613 x 365 and boards from 0.5 to
 * 5 mm (fixtures/dielines/knife-360120.json). The steps lie between two read sizes and are put on the round number there:
 * 60 (61.3 and 54.1 read), 100 (106.5 and 91.3) and 200 (213 and 182.6).
 */
export function shoulderNeck360120Sizes(L: number, W: number, D: number, t: number) {
    const deep = D >= 59.9999;
    // What the neck's ends would be by the depth alone, in whole millimetres…
    const own = Math.ceil(D / 2 + t - 4.725);
    // …how far the magnets stand in from the tray wall's rim…
    const magnetIn = deep ? Math.min(30, Math.ceil(D - 1e-6) / 2 - 7.5) : Math.max(12.5, own - 10);
    // …and the end with the magnets, which must hold a magnet of 15 mm below them. The other end gives way.
    const end = Math.max(own, magnetIn + 7.5);
    return {
        end, otherEnd: Math.min(own, D - end), magnetIn,
        /** The magnets' middles off the middle of the length; one in the middle of a short box. */
        magnetOff: L >= 99.9999 ? Math.round(2 * (L / 4 + 2.5) + 1e-6) / 2 : 0,
        neckLong: W + 1.5 + 2 * t, neckShort: D + 1.5 + 2 * t, neckWidth: Math.max(L + 6, L + 2 * t),
        /** The tray wrap's wall comes to whole tenths: 102.6 on the 102.15 mm the box opens with, 102.7 on 102.2. */
        trayWall: Math.round(10 * (D + 0.45) + 1e-6) / 10,
        /** The turn-ins of the tray's wrap and of the neck's sides. */
        trayTurnIn: Math.min(L >= 199.9999 ? 30 : 20, Math.floor(Math.min(L, W, D) / 2 + 1e-6)),
        neckTurnIn: deep ? 30 : Math.max(20, own),
        ear: Math.min(20, Math.max(10, Math.round(W / 6))),
        /** How much the neck wrap's cut-off corners reach in from its folds: read board by board, a step each half millimetre. */
        cutIn: Math.SQRT2 * [2.8, 2.8, 3.2, 3.5, 3.9, 4.25, 4.6, 5.1, 5.5, 5.9][Math.min(9, Math.max(0, Math.ceil(2 * t - 1e-6) - 1))],
        linerWidth: Math.max(L, L - 6 + 2 * t), linerFace: W + 1.2, linerEnd: end - t - 0.15,
    };
}

type Seg = { a: Pt; b: Pt };
const seg = (x1: number, y1: number, x2: number, y2: number): Seg => ({ a: pt(x1, y1), b: pt(x2, y2) });

/** A round in straight pieces at most 0.02 mm off it, angles in degrees. */
const round360120 = (x: number, y: number, r: number, from: number, to: number): Pt[] =>
    arcPoints(pt(x, y), r, (from * Math.PI) / 180, (to * Math.PI) / 180, Math.max(2, Math.ceil((Math.abs(to - from) * Math.PI) / 360 / Math.acos(1 - 0.02 / Math.max(r, 0.05)))));

/** A panel turned over the line x = cx or y = cy (null keeps that axis). */
function turned(p: Panel, rename: (id: string) => string, name: string, cx: number | null, cy: number | null): Panel {
    const f = (q: Pt) => pt(cx === null ? q.x : 2 * cx - q.x, cy === null ? q.y : 2 * cy - q.y);
    const fs = (s: Seg) => ({ a: f(s.a), b: f(s.b) });
    const polygon = p.polygon.map(f);
    return {
        ...p, id: rename(p.id), name, parentId: p.parentId && rename(p.parentId),
        polygon: (cx === null) === (cy === null) ? polygon : polygon.reverse(),
        ...(p.hinge ? { hinge: fs(p.hinge) } : {}), ...(p.creases ? { creases: p.creases.map(fs) } : {}), ...(p.slits ? { slits: p.slits.map(fs) } : {}),
    };
}

const MAGNET_R = 7.5;

function trayBoard(L: number, W: number, D: number, s: ReturnType<typeof shoulderNeck360120Sizes>): Panel[] {
    const wall = (name: string, polygon: Pt[], at: Seg): Panel => ({
        id: `base-board-${name}`, name: `Base board ${name}`, polygon, hinge: hinge(at.a, at.b), parentId: 'base-board-floor', foldAngle: 90, side: 'outside', part: 'base-board',
    });
    const [X, Y] = [D + L, D + W];
    const front = wall('front', rect(D, Y, L, D), seg(D, Y, X, Y));
    front.holes = (s.magnetOff ? [-s.magnetOff, s.magnetOff] : [0]).map((off) => round360120(D + L / 2 + off, Y + D - s.magnetIn, MAGNET_R, 0, 360).slice(0, -1));
    return [
        { id: 'base-board-floor', name: 'Base board floor', polygon: rect(D, D, L, W), foldAngle: 0, side: 'outside', part: 'base-board' },
        wall('back', rect(D, 0, L, D), seg(D, D, X, D)), front,
        wall('left', rect(0, D, D, W), seg(D, D, D, Y)), wall('right', rect(X, D, D, W), seg(X, D, X, Y)),
    ];
}

function trayWrap(L: number, W: number, D: number, t: number, s: ReturnType<typeof shoulderNeck360120Sizes>): Panel[] {
    const [A, B, h, T] = [L + 0.7, W + 0.7, s.trayWall, s.trayTurnIn];
    const part = 'base' as const;
    /** The turn-in over a rim that is `long` wide, out from y = 0. */
    const turnIn = (long: number): Pt[] => [
        pt(0, 0), pt(long, 0), pt(long, 0.1), ...round360120(long - t, 0.1, t, 0, 90),
        pt(long - t, t + 0.1 + T), pt(t, t + 0.1 + T), ...round360120(t, 0.1, t, 90, 180),
    ];
    const front: Panel = { id: 'base-front', name: 'Base Front', polygon: rect(0, B, A, h), hinge: hinge(pt(0, B), pt(A, B)), parentId: 'base-bottom', foldAngle: 90, side: 'outside', part };
    const left: Panel = { id: 'base-left', name: 'Base Left', polygon: rect(-h, 0, h, B), hinge: hinge(pt(0, 0), pt(0, B)), parentId: 'base-bottom', foldAngle: 90, side: 'outside', part };
    // Over the rim and down the inside of the wall: one 180 degree turn in 3D, the rim's second crease drawn.
    const frontIn: Panel = {
        id: 'base-turnin-front', name: 'Base Turn-in front', polygon: turnIn(A).map((q) => pt(q.x, q.y + B + h)), hinge: hinge(pt(0, B + h), pt(A, B + h)), parentId: 'base-front', foldAngle: 180, side: 'inside',
        creases: [seg(t, B + h + t + 0.1, A - t, B + h + t + 0.1)], part,
    };
    const leftIn: Panel = {
        id: 'base-turnin-left', name: 'Base Turn-in left', polygon: turnIn(B).map((q) => pt(-h - q.y, q.x)), hinge: hinge(pt(-h, 0), pt(-h, B)), parentId: 'base-left', foldAngle: 180, side: 'inside',
        creases: [seg(-h - t - 0.1, t, -h - t - 0.1, B - t)], part,
    };
    const drop = s.ear * Math.tan(Math.PI / 12);
    const ear: Panel = {
        id: 'base-ear-front-left', name: 'Base Corner ear front left', polygon: [pt(0, B), pt(-s.ear, B + drop), pt(-s.ear, B + h - drop), pt(0, B + h)],
        hinge: hinge(pt(0, B), pt(0, B + h)), parentId: 'base-front', foldAngle: 90, side: 'inside', part,
    };
    const across = (id: string) => id.replace('left', 'right'), over = (id: string) => id.replace('front', 'back');
    const earRight = turned(ear, across, 'Base Corner ear front right', A / 2, null);
    return [
        { id: 'base-bottom', name: 'Base Bottom', polygon: rect(0, 0, A, B), foldAngle: 0, side: 'outside', part },
        turned(front, over, 'Base Back', null, B / 2), front, left, turned(left, across, 'Base Right', A / 2, null),
        frontIn, turned(frontIn, over, 'Base Turn-in back', null, B / 2), leftIn, turned(leftIn, across, 'Base Turn-in right', A / 2, null),
        ear, earRight, turned(ear, over, 'Base Corner ear back left', null, B / 2), turned(earRight, over, 'Base Corner ear back right', null, B / 2),
    ];
}

/** A strip of panels one under the other, each hung on the one before. */
function strip(part: 'sleeve-a-board' | 'liner' | 'sleeve-a', label: string, from: number, to: number, panels: [string, number][]): Panel[] {
    let y = 0;
    return panels.map(([name, height], i): Panel => {
        const top = y;
        y += height;
        return {
            id: `${part}-${name}`, name: `${label} ${name.replace(/-/g, ' ')}`, polygon: rect(from, top, to - from, height), side: 'outside', part,
            ...(i ? { hinge: hinge(pt(from, top), pt(to, top)), parentId: `${part}-${panels[i - 1][0]}`, foldAngle: 90, foldStage: [0.1 + i * 0.15, 0.35 + i * 0.15] as [number, number] } : { foldAngle: 0 }),
        };
    });
}

/** Paper past the neck board's two free edges, mm. */
const END_TURN_IN = 20;

function neckWrap(t: number, s: ReturnType<typeof shoulderNeck360120Sizes>): Panel[] {
    const T = s.neckTurnIn, k = s.cutIn, width = s.neckWidth + 0.3 + 2 * T, G = t + 0.1;
    const centre = strip('sleeve-a', 'Neck wrap', T, width - T, [
        ['end', END_TURN_IN + s.end + 0.3], ['long-wall', s.neckLong + 0.3], ['short-wall', s.neckShort + 0.3], ['long-wall-2', s.neckLong + 0.3], ['end-2', s.otherEnd + 0.3 + END_TURN_IN],
    ]);
    const height = Math.max(...centre[4].polygon.map((q) => q.y));
    // The corners are cut off at 45 degrees as far as the free edge's fold, the side turn-ins there lean by 10 degrees.
    const lean = (T - k) * Math.tan(Math.PI / 18);
    const free = (at: (y: number) => number): Pick<Panel, 'polygon' | 'creases'> => ({
        polygon: [
            pt(T + END_TURN_IN - k, at(0)), pt(width - T - END_TURN_IN + k, at(0)), pt(width - T, at(END_TURN_IN - k)),
            pt(width - T, at(-1)), pt(T, at(-1)), pt(T, at(END_TURN_IN - k)),
        ],
        creases: [seg(T, at(END_TURN_IN), width - T, at(END_TURN_IN)), seg(T, at(END_TURN_IN - G), width - T, at(END_TURN_IN - G))],
    });
    const ends: Partial<Record<string, (y: number) => number>> = {
        'sleeve-a-end': (y) => (y < 0 ? centre[1].polygon[0].y : y), 'sleeve-a-end-2': (y) => (y < 0 ? centre[4].polygon[0].y : height - y),
    };
    return centre.flatMap((panel) => {
        const at = ends[panel.id], [y0, y1] = [Math.min(...panel.polygon.map((q) => q.y)), Math.max(...panel.polygon.map((q) => q.y))];
        const main: Panel = at ? { ...panel, ...free(at) } : panel;
        if (at && at(0) > at(-1)) main.polygon = [...main.polygon].reverse();
        const inner = at ? at(-1) : y0, corner = at ? at(END_TURN_IN) : y1;
        const left: Panel = {
            id: `${panel.id}-turnin-left`, name: `${panel.name} turn-in left`, hinge: at ? hinge(pt(T, at(END_TURN_IN - k)), pt(T, inner)) : hinge(pt(T, y0), pt(T, y1)), parentId: panel.id,
            polygon: at ? [pt(T, at(END_TURN_IN - k)), pt(T - k, corner), pt(0, at(END_TURN_IN + lean)), pt(0, inner), pt(T, inner)] : rect(0, y0, T, y1 - y0),
            foldAngle: 180, foldStage: [0.55, 0.8], side: 'inside', part: 'sleeve-a',
            creases: [
                seg(T - G, inner, T - G, corner),
                // The next panel's crease runs on across the turn-in; on the end panels the free edge's fold does as well.
                ...(panel.hinge ? [seg(0, y0, T, y0)] : []), ...(at ? [seg(T - k, corner, T, corner)] : []),
            ],
        };
        return [main, left, turned(left, (id) => id.replace('-left', '-right'), `${panel.name} turn-in right`, width / 2, null)];
    });
}

export function generateShoulderNeck360120(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const board = params.rigid?.boardThickness === undefined ? t || 2 : toMm(params.rigid.boardThickness, params.unit);
    const s = shoulderNeck360120Sizes(L, W, D, board);

    const neckBoard = strip('sleeve-a-board', 'Neck board', 0, s.neckWidth, [
        ['end', s.end], ['long-wall', s.neckLong], ['short-wall', s.neckShort], ['long-wall-2', s.neckLong], ['end-2', s.otherEnd],
    ]);
    // Half rounds that show where the magnets go: their arc alone is cut, bulging into the panel.
    neckBoard[0].slits = (s.magnetOff ? [-s.magnetOff, s.magnetOff] : [0]).flatMap((off) => {
        const arc = round360120(s.neckWidth / 2 + off, s.linerEnd - s.magnetIn, MAGNET_R, 0, 180);
        return arc.slice(1).map((b, i) => ({ a: arc[i], b }));
    });
    // Pacdora draws both neck sheets with the magnets' end at the bottom.
    const upright = (sheet: Panel[]) => sheet.map((panel) => turned(panel, (id) => id, panel.name, null, 0));
    const { panels, labels } = sheetGrid([
        [['Hard board of bottom box', trayBoard(L, W, D, s)], ['Wrapping paper of bottom box', trayWrap(L, W, D, board, s)]],
        [['Hard board of neck', upright(neckBoard)], ['Wrapping paper of neck', upright(neckWrap(board, s))]],
        [['Liner', strip('liner', 'Liner', 0, s.linerWidth, [['end-flap', s.linerEnd], ['face', s.linerFace], ['end-flap-2', s.linerEnd]])]],
    ]);
    const chipboard: ChipboardPiece[] = [
        { part: 'base-board', name: 'Tray board (one piece, V-grooved)', width: round(L + 2 * D, 1), height: round(W + 2 * D, 1), quantity: 1 },
        { part: 'sleeve-a-board', name: 'Neck board strip', width: round(s.neckWidth, 1), height: round(s.end + s.otherEnd + 2 * s.neckLong + s.neckShort, 1), quantity: 1 },
    ];
    return {
        ...buildDielineResult(panels, {
            parts: ['base-board', 'base', 'sleeve-a-board', 'sleeve-a', 'liner'],
            combinedSheet: true,
            sheetLabels: labels,
            sizes: {
                inner: { length: round(L - 0.3 - 2 * board, 2), width: round(W - 0.3 - 2 * board, 2), depth: round(D - 0.15 - board, 2) },
                knife: { length: round(L, 2), width: round(W, 2), depth: round(D, 2) },
                outer: { length: round(s.neckWidth + 0.3, 2), width: round(W + 1.8 + 2 * board, 2), depth: round(D + 1.8 + 2 * board, 2) },
                foldOffset: round(board, 2),
            },
        }),
        chipboard,
        dxfBleed: true,
    };
}
