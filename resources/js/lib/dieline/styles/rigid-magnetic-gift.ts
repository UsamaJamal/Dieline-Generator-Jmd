import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { circle } from './options';
import { dims, hinge } from './parts';
import { arc, mirrored } from './rigid-lid-base';
import giftSheets from '../reference/rigid-36101102-editor.json';
import { coreProfile, rigidCoreSheets } from './rigidCoreSheets';
import { sheetGrid } from './sheetGrid';

/**
 * Magnetic gift box, from Pacdora's 36101102 (its .ai sheet: 302 × 215 × 76 mm manufacture size,
 * 298 × 211 × 73.85 inside, 2 mm board). A tray stands on the bottom of a one-piece cover: bottom, spine,
 * top and a front flap that magnets hold to the tray's front.
 *
 * - Interior box: a one-piece board tray with seats for the magnets, its wrap and the paper on its floor.
 * - Cover box: the board, its wrap, and the paper inside the flap and the top, a little way down the spine.
 *
 * Inputs are the inside size (L × W × D), like the other rigid boxes.
 */

/** The tray's wrap is cut this much bigger than its board: across the floor, and up each wall (mm)… */
const TRAY_WRAP = { floor: 0.7, wall: 0.3 };
/** …and the cover's, over its length and on its two ends. */
const COVER_WRAP = { length: 0.6, end: 0.3 };
/** The rim over a board's edge is the board plus this (mm). */
const RIM = 0.4;
/** The tray's turn-ins line its walls to this far above the floor; the glue edge past that lies on the floor. */
const LINING_GAP = 0.15;
const GLUE_EDGE = 5;
/** Corner ear width (mm). */
const EAR = 20;
/** The papers on the floor and inside the cover are this much smaller than the room for them (mm). */
const FLOOR_PLAY = 1;
const COVER_PLAY = 9.4;
/** The paper inside the cover starts this far from the flap's edge and runs this far down the spine (mm). */
const FLAP_MARGIN = 7.7;
const SPINE_PAPER = 30;
/** Magnet seats in the tray's front wall: how far their centres are from its ends and from the floor (mm). */
const MAGNET = { radius: 7.5, inset: 27.5, up: 22.5 };
/** Where the flap's magnets go: short marks this far from its edge (mm). */
const MARK = { from: 14, long: 4 };
/** Creases in the cover's board stop this far from its ends, and the tray's cut corners hold on by as much (mm). */
const BRIDGE = 4;
/** 36012001's corner ears lean in at both ends (degrees). */
const EAR_LEAN = Math.tan((15 * Math.PI) / 180);
/** The long turn-ins' ends taper (degrees). */
const TAPER = Math.tan((10 * Math.PI) / 180);

export type MagneticGiftSizes = {
    board: number;
    /** The tray's board: its floor and the height of its walls, outside. */
    tray: { length: number; width: number; height: number };
    /** The cover's board, flap edge to bottom edge. */
    cover: { length: number; flap: number; top: number; spine: number; bottom: number };
    /** How far the cover's wrap goes past the board's edge, its thickness included. */
    turn: number;
    /** The same past its flap's and its bottom's edge, when that is less. */
    endTurn?: number;
    /** The jewelry box (rigid-jewelry.ts): its tray's turn-ins go this far down the walls, with no edge glued to the floor. */
    short?: number;
    /** The jewelry drawer (rigid-jewelry-drawer.ts): a tray with no magnets' seats, and a slot for a pull in its right wall. */
    pull?: { width: number; length: number };
    /** Magnet seat centre height above the tray floor (mm); default near the floor (36101102). */
    magnetUp?: number;
    /** Magnet centres across the tray floor (mm from its left edge); cover marks centre on these. */
    magnetXs?: number[];
    /** Wrap oversize overrides where a template's DXF differs from 36101102's. */
    wrapOversize?: {
        trayFloor: number; coverLength: number; coverEnd: number; spinePaper: number;
        /** Tray wall oversize (default 0.3), rim extra over board (default 0.4),
         * and cover face oversize per face (36012001: 0.5 / 0.1 / 0.3). */
        trayFloorWidth?: number; trayWall?: number; rimExtra?: number; face?: number;
    };
    /** 36012001 DXF detail: tapered ears this wide, lining rounds of radius = board,
     * rectangular walls, cover turn-ins mitred this far past the face, no ear tabs. */
    exactWrap?: { ear: number; mitre: number };
    /** Tray board is a plain cross, no corner waste panels (36012001). */
    noCornerWaste?: boolean;
    /** Cover board grooves run the full width; flap magnets are half arcs on the bottom flap (36012001). */
    fullGrooves?: boolean;
    /** 36012001: a second half flap past the cover bottom, meeting the front flap. */
    bottomFlap?: number;
    /** Cover liner measured outright: width and flap/top/flap panels (36012001). */
    coverLiner?: { width: number; flap: number; top: number };
    /** No separate floor liner sheet (36012001's DXF has five sheets). */
    noFloorLiner?: boolean;
    /** Magnet mark distance from the flap edge when measured (36012001). */
    magnetFromEdge?: number;
    /** Front lining stops at the short depth instead of covering magnet seats. */
    noFrontCover?: boolean;
    /** Waste-nick bridge / groove stop where a template's DXF differs (36101101: min(4, 2 x board)). */
    bridge?: number;
    /** Tray wrap lining relief radius where a template's DXF differs (36101101: board - 0.5, 0.5 floor, 3 cap). */
    reliefRadius?: number;
    /** Cover flap magnet mark centres across the cover, where they are not the tray seats offset (36101101). */
    coverMarkXs?: number[];
    /** Tray side lining inset where a template's DXF differs (36101101: 0 / 0.5 / 1 at board 0.5 / 2 / 4). */
    sideInset?: number;
    /** 36101109: the corner ears' width, how far they stay above the floor, and how far over the rim they are one piece with the wall's lining. */
    corner?: { ear: number; relief: number; start: number };
    /** Corner ear rim tab depth (36101101: the board thickness). */
    earTabDepth?: number;
    /** The jewelry gift box (rigid-jewelry-gift.ts) and the box with lid (rigid-lined-lid.ts): two plain trays, with no magnets to seat or cover, and ears this wide. */
    plain?: { ear: number };
    /** The box with lid (rigid-lined-lid.ts): plain trays, but lined down to the floor: `wall` past the board's, `lining` from the rim to the glued edge. */
    lined?: { glue: number; wall: number; lining: number };
};

function measuredGift(params: BoxParams) {
    return params.rigidCoreProfile === 36101102 && params.style === 'rigid-magnetic-gift'
        && params.length === 302 && params.width === 215 && params.depth + params.thickness === 76
        && params.rigid?.turnIn === 30 && params.rigid.lidClearance === 1.5 && params.rigid.magnet === true
        && params.unit === 'mm' && params.rigid.boardThickness === params.thickness && params.thickness in giftSheets
        && !params.options && !params.flapSizes;
}

export function magneticGiftSizes(params: BoxParams): MagneticGiftSizes {
    const { L, W, D, t } = dims(params);
    const mm = (v: number | undefined, fallback: number) => (v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit));
    const board = mm(params.rigid?.boardThickness, t || 2);
    const play = Math.max(0.3, mm(params.rigid?.lidClearance, 1.5));
    const tray = { length: L, width: W, height: D + board };
    const top = tray.width + 2 * board + play;
    // On 36101102 all four board drawings retain a 308 mm cover length.
    const length = measuredGift(params) ? 308 : tray.length + 2 * board + play + 0.5;
    const cover = { length, flap: tray.height + board + play - 1, top, spine: tray.height + 2 * board + play, bottom: top };
    const turnIn = Math.max(6, mm(params.rigid?.turnIn, 30));
    return { board, tray, cover, turn: board + Math.min(turnIn, cover.length * 0.45, cover.top * 0.45) };
}

/** The jewelry box's tray has two magnets up to this length (mm): Pacdora's has two at 155 and three at 160. */
const TWO_MAGNETS = 155;
const magnetRadius = (wall: number) => Math.min(MAGNET.radius, Math.max(2, wall / 2 - 3));

/** Magnets along the front, from its left end: three, or fewer when the box is too short for them. */
export function magneticMagnetXs(length: number, radius: number, two = false): number[] {
    const inset = Math.min(MAGNET.inset, length / 4);
    const apart = length / 2 - inset;
    if (2 * apart < 2 * radius + 8) return [length / 2];
    return two || apart < 2 * radius + 8 ? [inset, length - inset] : [inset, length / 2, length - inset];
}

export const magneticPanelOf = (part: Panel['part'], id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
    ...{ id, name, polygon, foldAngle: 0, side: 'outside', part },
    ...more,
});

/**
 * The tray's board in one piece: the floor with a wall on each side. Its corners are cut free of the walls
 * but for a bridge near the sheet's edge, so the sheet stays whole until it is folded.
 */
export function trayBoard({ tray, board: t, short, pull, magnetUp, magnetXs, noCornerWaste, bridge: bridgeOverride, plain }: Pick<MagneticGiftSizes, 'tray' | 'board' | 'short' | 'pull' | 'magnetUp' | 'magnetXs' | 'noCornerWaste' | 'bridge' | 'plain'>): Panel[] {
    const { length: L, width: W, height: H } = tray;
    const p = 'base-board';
    const radius = magnetRadius(H);
    const up = magnetUp ?? Math.min(MAGNET.up, H / 2);
    const seats = pull || plain ? [] : (magnetXs ?? magneticMagnetXs(L, radius, !!short && L <= TWO_MAGNETS)).map((x) => circle(x, W + up, radius));
    // The slot's ends are cut 1 mm past its corners.
    const slot = pull?.length ? {
        holes: [rect(L + (H - pull.width) / 2, (W - pull.length) / 2, pull.width, pull.length)],
        slits: [-1, 1].flatMap((x) => [-1, 1].map((y) => {
            const [cx, cy] = [L + H / 2 + (x * pull.width) / 2, W / 2 + (y * pull.length) / 2];
            return { a: pt(cx, cy), b: pt(cx + x, cy) };
        })),
    } : undefined;
    const wall = (name: string, polygon: Pt[], a: Pt, b: Pt, more: Partial<Panel> = {}) =>
        magneticPanelOf(p, `${p}-${name}`, `Tray board ${name}`, polygon, { hinge: hinge(a, b), parentId: `${p}-floor`, foldAngle: 90, ...more });
    const bridge = Math.min(plain ? 2 * t : bridgeOverride ?? (short && t < 2 ? 3 : BRIDGE), BRIDGE, H / 4);
    const corner = magneticPanelOf(p, `${p}-corner-back-left`, 'Tray board corner back left', [pt(0, 0), pt(-H, 0), pt(-H, -H / 2), pt(-H / 2, -H), pt(0, -H)], {
        bends: [
            { a: pt(0, -H + bridge), b: pt(0, -H + 2 * bridge) },
            { a: pt(-H + bridge, 0), b: pt(-H + 2 * bridge, 0) },
        ],
    });
    const at = (name: string, cx: number | null, cy: number | null) => mirrored(corner, `${p}-corner-${name}`, `Tray board corner ${name.replace('-', ' ')}`, undefined, cx, cy);
    return [
        magneticPanelOf(p, `${p}-floor`, 'Tray board floor', rect(0, 0, L, W)),
        wall('back', rect(0, -H, L, H), pt(0, 0), pt(L, 0)),
        wall('front', rect(0, W, L, H), pt(0, W), pt(L, W), seats.length ? { holes: seats } : {}),
        wall('left', rect(-H, 0, H, W), pt(0, 0), pt(0, W)),
        wall('right', rect(L, 0, H, W), pt(L, 0), pt(L, W), slot),
        ...(noCornerWaste ? [] : [corner, at('back-right', L / 2, null), at('front-left', null, W / 2), at('front-right', L / 2, W / 2)]),
    ];
}

export const magneticTrayBoard = trayBoard;

/** The tray's wrap: its turn-ins line the walls and are glued to the floor; the long walls' ears go round the corners. */
export function trayWrap({ board: t, tray, short, wrapOversize, noFrontCover, exactWrap, reliefRadius, sideInset, earTabDepth, corner, plain, lined }: MagneticGiftSizes): Panel[] {
    const floor = wrapOversize?.trayFloor ?? TRAY_WRAP.floor;
    const [A, B, h] = [tray.length + floor, tray.width + (wrapOversize?.trayFloorWidth ?? floor), tray.height + (lined?.wall ?? wrapOversize?.trayWall ?? TRAY_WRAP.wall)];
    const rim = t + (plain ? 0.5 : wrapOversize?.rimExtra ?? RIM);
    const deep = rim + (exactWrap && short ? short : Math.max(2, lined?.lining ?? Math.min(short ?? Infinity, tray.height - t - LINING_GAP)));
    /** How far in from the corners the short walls' linings start, and the rounds over the rim. */
    const o = exactWrap ? 0 : sideInset ?? (plain && t < 1 ? 0 : (short || lined) && t >= 3 ? 1 : 0.5);
    const E = corner?.ear ?? exactWrap?.ear ?? plain?.ear ?? Math.min(EAR, B * 0.35, short ?? Infinity);
    /** A lining's corner is rounded over the rim, so it is this much narrower than its wall. */
    const r = exactWrap ? t : reliefRadius ?? (plain ? Math.min(3, Math.max(t - 0.5, Math.min(1, t))) : short ? Math.max(0.1, Math.min(t - 0.5, rim - o)) : Math.min(1.5, rim * 0.625));
    const glue = Math.min(lined?.glue ?? GLUE_EDGE, A / 4, B / 4);
    const P = 'base';

    const back = magneticPanelOf(P, 'base-back', 'Tray Back', rect(0, -h, A, h), { hinge: hinge(pt(0, 0), pt(A, 0)), parentId: 'base-bottom', foldAngle: 90 });
    const left = magneticPanelOf(
        P,
        'base-left',
        'Tray Left',
        exactWrap ? rect(-h, 0, h, B)
            : [pt(0, 0), pt(0, B), pt(-0.15, B), pt(-0.15 - o, B - o), pt(-h, B - o), pt(-h, o), pt(-0.15 - o, o), pt(-0.15, 0)],
        { hinge: hinge(pt(0, 0), pt(0, B)), parentId: 'base-bottom', foldAngle: 90, ...(exactWrap ? {} : { bends: [{ a: pt(0, 0), b: pt(-0.15, 0) }, { a: pt(0, B), b: pt(-0.15, B) }] }), ...(corner ? { creases: [{ a: pt(0, B), b: pt(-0.15, B) }] } : {}) },
    );
    const start = Math.max(0.1, rim - r);
    // The long walls' round is smaller where the ears leave it less room.
    const longR = corner ? Math.min(r, rim - corner.start) : r;
    const longStart = corner ? rim - longR : start;
    /** Beside the ears' tabs: folded with them, or cut from them (the jewelry gift box). */
    const ends = [0, A].map((x) => ({ a: pt(x, -h), b: pt(x, -h - (corner?.start ?? (o || 0.3))) }));
    const backLining = magneticPanelOf(
        P,
        'base-lining-back',
        'Tray Lining back',
        [
            ...[pt(0, -h), pt(A, -h), ...arc(A - longR, -h - longStart, longR, 0, -Math.PI / 2),
                // Pacdora steps from a smaller round to the lining on one side and slants on the other.
                ...(longR < r - 1e-6 ? [pt(A - r, -h - rim)] : [])],
            // Short ones widen again below the rim, to the wall's whole length.
            ...(short && !exactWrap ? [pt(A, -h - rim - r), pt(A, -h - deep), pt(0, -h - deep), pt(0, -h - rim - r)] : [pt(A - r, -h - deep), pt(r, -h - deep)]),
            ...arc(longR, -h - longStart, longR, -Math.PI / 2, -Math.PI),
        ],
        {
            ...{ hinge: hinge(pt(0, -h), pt(A, -h)), parentId: 'base-back', foldAngle: 180, side: 'inside' },
            creases: [{ a: pt(r, -h - rim), b: pt(A - r, -h - rim) }, ...(exactWrap || (plain && !lined) ? [] : ends)],
        },
    );
    const backGlue = magneticPanelOf(P, 'base-glue-back', 'Tray Glue edge back', [pt(r, -h - deep), pt(A - r, -h - deep), pt(A - r - glue, -h - deep - glue), pt(r + glue, -h - deep - glue)], {
        ...{ hinge: hinge(pt(r, -h - deep), pt(A - r, -h - deep)), parentId: 'base-lining-back', foldAngle: -90, side: 'inside' },
    });
    // The short walls' linings start half a millimetre in from the corners, as the walls do.
    const n = o + r;
    const leftLining = magneticPanelOf(
        P,
        'base-lining-left',
        'Tray Lining left',
        [
            ...[pt(-h, B - (exactWrap ? 0 : plain || corner ? o : 0.5)), pt(-h, exactWrap ? 0 : plain || corner ? o : 0.5), ...arc(-h - start, n, r, -Math.PI / 2, -Math.PI)],
            ...[pt(-h - deep, n), pt(-h - deep, B - n)],
            ...arc(-h - start, B - n, r, Math.PI, Math.PI / 2),
        ],
        { hinge: hinge(pt(-h, o), pt(-h, B - o)), parentId: 'base-left', foldAngle: 180, side: 'inside', creases: [{ a: pt(-h - rim, n), b: pt(-h - rim, B - n) }] },
    );
    const leftGlue = magneticPanelOf(P, 'base-glue-left', 'Tray Glue edge left', [pt(-h - deep, B - n), pt(-h - deep, n), pt(-h - deep - glue, n + glue), pt(-h - deep - glue, B - n - glue)], {
        ...{ hinge: hinge(pt(-h - deep, n), pt(-h - deep, B - n)), parentId: 'base-lining-left', foldAngle: -90, side: 'inside' },
    });
    const relief = corner?.relief ?? Math.min(plain ? Math.max(2.5, t) : t + 0.5, h / 4);
    const ear = magneticPanelOf(P, 'base-ear-back-left', 'Tray Corner ear back left',
        // 36012001's ears lean in by 15 degrees at both ends.
        exactWrap ? [pt(0, 0), pt(0, -h), pt(-E, -h + E * EAR_LEAN), pt(-E, -E * EAR_LEAN)]
            : [pt(0, 0), pt(0, -h), pt(-E, -h), pt(-E, -relief), pt(-0.15 - relief, -relief), pt(-0.15, 0)], {
        ...{ hinge: hinge(pt(0, 0), pt(0, -h)), parentId: 'base-back', foldAngle: 90, side: 'inside' },
    });
    const earTab = magneticPanelOf(P, 'base-ear-back-left-tab', 'Tray Corner ear back left rim', [pt(0, -h), pt(0, -h - (corner?.start ?? (o || 0.3))), ...(plain ? [pt(-t, -h - t)] : short ? [pt(-t, -h - o - t + 0.5)] : earTabDepth !== undefined ? [pt(-earTabDepth, -h - earTabDepth)] : [pt(-2, -h - 2)]), pt(-E, -h)], {
        ...{ hinge: hinge(pt(-E, -h), pt(0, -h)), parentId: 'base-ear-back-left', foldAngle: 90, side: 'inside' },
    });

    const [cx, cy] = [A / 2, B / 2];
    const panels = [magneticPanelOf(P, 'base-bottom', 'Tray Bottom', rect(0, 0, A, B))];
    // The front's covers the magnets' seats, down to their lower edge.
    const cover = short && !noFrontCover && !plain ? Math.max(0, Math.min(tray.height - t - LINING_GAP, tray.height - Math.min(MAGNET.up, tray.height / 2) + magnetRadius(tray.height)) - (deep - rim)) : 0;
    const longer = (panel: Panel): Panel => (cover ? { ...panel, polygon: panel.polygon.map((p) => (Math.abs(p.y + h + deep) < 1e-6 ? pt(p.x, p.y - cover) : p)) } : panel);
    for (const panel of [back, backLining, ...(short ? [] : [backGlue])]) {
        const front = (v: string) => v.replace('back', 'front').replace('Back', 'Front');
        panels.push(panel, mirrored(longer(panel), front(panel.id), front(panel.name), front(panel.parentId!), corner && panel === backLining ? cx : null, cy));
    }
    for (const panel of [left, leftLining, ...(short ? [] : [leftGlue])]) {
        const right = (v: string) => v.replace('left', 'right').replace('Left', 'Right');
        // Pacdora creases the step at one corner of 36101109's floor only.
        panels.push(panel, mirrored(corner && panel === left ? { ...panel, creases: undefined } : panel, right(panel.id), right(panel.name), right(panel.parentId!), cx, null));
    }
    for (const [key, wall, mx, my] of [['back-left', 'back', null, null], ['back-right', 'back', cx, null], ['front-left', 'front', null, cy], ['front-right', 'front', cx, cy]] as const) {
        const name = `Tray Corner ear ${key.replace('-', ' ')}`;
        panels.push(mirrored(ear, `base-ear-${key}`, name, `base-${wall}`, mx, my), ...(exactWrap ? [] : [mirrored(earTab, `base-ear-${key}-tab`, `${name} rim`, `base-ear-${key}`, mx, my)]));
    }
    return panels;
}

/** The cover's four faces down the sheet: where each starts, and the last one ends. */
export const magneticTrayWrap = trayWrap;

function faces(...sizes: number[]): number[] {
    return sizes.reduce((at, size) => [...at, at[at.length - 1] + size], [0]);
}

export function coverBoard({ cover, tray, board, short, magnetXs, bottomFlap, magnetFromEdge, fullGrooves, bridge: bridgeOverride, coverMarkXs }: MagneticGiftSizes): Panel[] {
    const L = cover.length;
    const [y0, y1, y2, y3, y4, y5] = [...faces(cover.flap, cover.top, cover.spine, cover.bottom), cover.flap + cover.top + cover.spine + cover.bottom + (bottomFlap ?? 0)];
    const p = 'lid-board';
    const bridge = bridgeOverride ?? (short && board < 2 ? 3 : BRIDGE);
    const end = fullGrooves ? 0 : Math.min(bridge, L / 10);
    const groove = (y: number) => hinge(pt(end, y), pt(L - end, y));
    // Over the tray's seats: as much further from the edge as they are from the floor.
    const from = magnetFromEdge ?? (short ? Math.max(2, Math.min(MAGNET.up, tray.height / 2) - MAGNET.up + MARK.from) : Math.min(MARK.from, cover.flap / 4));
    const markXs = coverMarkXs ?? (magnetXs ? magnetXs.map((x) => x + (cover.length - tray.length) / 2) : magneticMagnetXs(L, magnetRadius(tray.height), !!short && tray.length <= TWO_MAGNETS));
    // 36012001's flap magnets are r7.5 semicircles in the DXF: arc only,
    // no diameter line, bulging toward the fold. Draw them as cut slits
    // along the arc so no closed hole path adds the diameter.
    const slits = fullGrooves
        ? markXs.flatMap((x) => {
            const pts = arc(x, from, MAGNET.radius, 0, Math.PI, 24);
            return pts.slice(1).map((b, i) => ({ a: pts[i], b }));
        })
        : markXs.map((x) => ({ a: pt(x, from), b: pt(x, from + (short || bridgeOverride !== undefined ? bridge : MARK.long)) }));
    const panels = [
        magneticPanelOf(p, `${p}-bottom`, 'Cover board bottom', rect(0, y3, L, y4 - y3)),
        magneticPanelOf(p, `${p}-spine`, 'Cover board spine', rect(0, y2, L, y3 - y2), { hinge: groove(y3), parentId: `${p}-bottom`, foldAngle: 90 }),
        magneticPanelOf(p, `${p}-top`, 'Cover board top', rect(0, y1, L, y2 - y1), { hinge: groove(y2), parentId: `${p}-spine`, foldAngle: 90 }),
        magneticPanelOf(p, `${p}-flap`, 'Cover board front flap', rect(0, y0, L, y1), { hinge: groove(y1), parentId: `${p}-top`, foldAngle: 90, slits }),
        ...(bottomFlap ? [magneticPanelOf(p, `${p}-bottom-flap`, 'Cover board bottom flap', rect(0, y4, L, y5 - y4), { hinge: groove(y4), parentId: `${p}-bottom`, foldAngle: 90 })] : []),
    ];
    if (!fullGrooves) return panels;
    // Pacdora draws the 36012001 cover board with the magnet flap at the
    // bottom of the sheet (half arcs under its crease, bulging up toward
    // it), the reverse of the panel order above, so flip the sheet
    // vertically. The DXF folds sit 88/273.5/459/644.5 from the magnet
    // flap's edge at the default board, magnets centred 55.85 from it.
    const flip = (q: Pt) => pt(q.x, y5 - q.y);
    return panels.map((panel) => ({
        ...panel,
        polygon: panel.polygon.map(flip).reverse(),
        ...(panel.hinge ? { hinge: { a: flip(panel.hinge.a), b: flip(panel.hinge.b) } } : {}),
        ...(panel.slits ? { slits: panel.slits.map((s) => ({ a: flip(s.a), b: flip(s.b) })) } : {}),
    }));
}

export const magneticCoverBoard = coverBoard;

/** The cover's wrap: its four faces, with a turn-in on each free edge. */
export function coverWrap({ board: t, cover, turn, wrapOversize, bottomFlap, endTurn, exactWrap }: MagneticGiftSizes): Panel[] {
    const A = cover.length + (wrapOversize?.coverLength ?? COVER_WRAP.length);
    const end = wrapOversize?.coverEnd ?? COVER_WRAP.end;
    const face = wrapOversize?.face;
    const y = face !== undefined
        ? faces(...[cover.flap, cover.top, cover.spine, cover.bottom, ...(bottomFlap ? [bottomFlap] : [])].map((s) => s + face))
        : bottomFlap ? faces(cover.flap + end, cover.top, cover.spine, cover.bottom, bottomFlap + end) : faces(cover.flap + end, cover.top, cover.spine, cover.bottom + end);
    const rim = t + (wrapOversize?.rimExtra ?? RIM);
    const deep = turn - rim;
    const P = 'lid';
    const names = (bottomFlap ? [['flap', 'Front Flap'], ['top', 'Top'], ['spine', 'Spine'], ['bottom', 'Bottom'], ['bottom-flap', 'Bottom Flap']] : [['flap', 'Front Flap'], ['top', 'Top'], ['spine', 'Spine'], ['bottom', 'Bottom']]) as readonly (readonly [string, string])[];
    const panels: Panel[] = [];
    names.forEach(([key, name], i) => {
        const [a, b] = [y[i], y[i + 1]];
        const parent = names[i + 1]?.[0];
        panels.unshift(magneticPanelOf(P, `lid-${key}`, name, rect(0, a, A, b - a), parent ? { hinge: hinge(pt(0, b), pt(A, b)), parentId: `lid-${parent}`, foldAngle: 90 } : {}));
    });
    names.forEach(([key, name], i) => {
        const [a, b] = [y[i], y[i + 1]];
        // At the board's corners the paper is cut at 45°, then tapers.
        const slope = deep * TAPER;
        // 36012001: the taper starts where the end's mitre meets the fold.
        const mitre = exactWrap?.mitre ?? 0;
        const taper = (turn - mitre) * TAPER;
        const first = exactWrap && i === 0 ? [pt(0, a), pt(-mitre, a), pt(-turn, a + taper)]
            : i === 0 ? [pt(0, a), pt(0, a - rim), pt(-rim, a), pt(-turn, a + slope)] : [pt(0, a), pt(-turn, a)];
        const last = exactWrap && i === names.length - 1 ? [pt(-turn, b - taper), pt(-mitre, b), pt(0, b)]
            : i === names.length - 1 ? [pt(-turn, b - slope), pt(-rim, b), pt(0, b + rim), pt(0, b)] : [pt(-turn, b), pt(0, b)];
        const creases = [{ a: pt(-rim, a), b: pt(-rim, b) }];
        if (exactWrap && i === 0) creases.push({ a: pt(-mitre, a), b: pt(0, a) });
        else creases.push({ a: pt(i === 0 ? -rim : -turn, a), b: pt(0, a) });
        if (exactWrap && i === names.length - 1) creases.push({ a: pt(-mitre, b), b: pt(0, b) });
        else creases.push({ a: pt(i === names.length - 1 ? -rim : -turn, b), b: pt(0, b) });
        const left = magneticPanelOf(P, `lid-turnin-${key}-left`, `${name} Turn-in left`, [...first, ...last], {
            ...{ hinge: hinge(pt(0, a), pt(0, b)), parentId: `lid-${key}`, foldAngle: 180, side: 'inside', creases },
        });
        panels.push(left, mirrored(left, `lid-turnin-${key}-right`, `${name} Turn-in right`, `lid-${key}`, A / 2, null));
    });
    const edgeTurn = endTurn ?? turn;
    const edgeDeep = edgeTurn - rim;
    const mitre = exactWrap?.mitre ?? 0;
    const edge = (id: string, name: string, parentId: string, at: number, way: 1 | -1) =>
        magneticPanelOf(P, id, name, exactWrap
            // 45° mitre: extends `mitre` past the face at the fold, inset
            // edgeTurn - mitre at the free edge (15.05 at t=2).
            ? [pt(-mitre, at), pt(edgeTurn - mitre, at + way * edgeTurn), pt(A - edgeTurn + mitre, at + way * edgeTurn), pt(A + mitre, at)]
            : [pt(0, at), pt(0, at + way * rim), pt(edgeDeep, at + way * edgeTurn), pt(A - edgeDeep, at + way * edgeTurn), pt(A, at + way * rim), pt(A, at)], {
            ...{ hinge: hinge(pt(0, at), pt(A, at)), parentId, foldAngle: 180, side: 'inside' },
            creases: [{ a: pt(0, at + way * rim), b: pt(A, at + way * rim) },
                ...(exactWrap ? [{ a: pt(0, at), b: pt(0, at + way * mitre) }, { a: pt(A, at), b: pt(A, at + way * mitre) }] : [])],
        });
    const lastKey = names[names.length - 1][0];
    return [...panels, edge('lid-turnin-flap', 'Front Flap Turn-in', 'lid-flap', y[0], -1), edge(`lid-turnin-${lastKey}`, `${names[names.length - 1][1]} Turn-in`, `lid-${lastKey}`, y[names.length], 1)];
}

export const magneticCoverWrap = coverWrap;

/** The paper inside the cover: over the flap and the top, ending on the spine. */
export function coverPaper({ tray, cover, short, wrapOversize, coverLiner }: MagneticGiftSizes): Panel[] {
    if (coverLiner) {
        const P = 'lid-liner';
        const { width: L, flap, top } = coverLiner;
        return [
            magneticPanelOf(P, `${P}-top`, 'Top lining', rect(0, flap, L, top)),
            magneticPanelOf(P, `${P}-flap`, 'Front Flap lining', rect(0, 0, L, flap), { hinge: hinge(pt(0, flap), pt(L, flap)), parentId: `${P}-top`, foldAngle: 90 }),
            magneticPanelOf(P, `${P}-bottom-flap`, 'Bottom Flap lining', rect(0, flap + top, L, flap), { hinge: hinge(pt(0, flap + top), pt(L, flap + top)), parentId: `${P}-top`, foldAngle: 90 }),
        ];
    }
    const L = Math.max(5, tray.length - COVER_PLAY);
    const flap = Math.max(5, cover.flap - FLAP_MARGIN);
    const down = wrapOversize?.spinePaper ?? Math.min(SPINE_PAPER, short ? cover.spine - 2 : cover.spine * 0.6);
    const P = 'lid-liner';
    const [a, b] = [flap, flap + cover.top];
    return [
        magneticPanelOf(P, `${P}-top`, 'Top lining', rect(0, a, L, b - a)),
        magneticPanelOf(P, `${P}-flap`, 'Front Flap lining', rect(0, 0, L, flap), { hinge: hinge(pt(0, a), pt(L, a)), parentId: `${P}-top`, foldAngle: 90 }),
        magneticPanelOf(P, `${P}-spine`, 'Spine lining', rect(0, b, L, down), { hinge: hinge(pt(0, b), pt(L, b)), parentId: `${P}-top`, foldAngle: 90 }),
    ];
}

export const magneticCoverPaper = coverPaper;

/** The sheets, in Pacdora's order. */
export const MAGNETIC_GIFT_PARTS = ['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner'] as const;

export function generateRigidMagneticGift(params: BoxParams): DielineResult {
    const s = magneticGiftSizes(params);
    const { board, tray, cover } = s;
    const inside = (v: number) => Math.max(5, v - 2 * board - FLOOR_PLAY);
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper of interior box', magneticTrayBoard(s)],
            ['Outside - Wrapping paper of interior box', magneticTrayWrap(s)],
            ['Inside - Wrapping paper of interior box', [magneticPanelOf('liner', 'liner-floor', 'Tray Floor lining', rect(0, 0, inside(tray.length), inside(tray.width)))]],
        ],
        [
            ['Hard board paper of cover box', magneticCoverBoard(s)],
            ['Outside - Wrapping paper of cover box', magneticCoverWrap(s)],
            ['Inside - Wrapping paper of cover box', magneticCoverPaper(s)],
        ],
    ]);
    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: r(width), height: r(height), quantity: 1 });
    const chipboard = [
        piece('base-board', 'Tray board (one piece, V-grooved)', tray.length + 2 * tray.height, tray.width + 2 * tray.height),
        piece('lid-board', 'Cover board (one piece, V-grooved)', cover.length, cover.flap + cover.top + cover.spine + cover.bottom),
    ];
    const result = { ...buildDielineResult(panels, { parts: [...MAGNETIC_GIFT_PARTS], combinedSheet: true, sheetLabels: labels }), chipboard };
    return measuredGift(params) ? rigidCoreSheets(result, coreProfile(params, giftSheets)) ?? result : result;
}
