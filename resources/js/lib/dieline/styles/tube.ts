import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';
import { sheetGrid } from './sheetGrid';

/**
 * Paper tube box (cylinder): the common retail tube, a lid and a base of the same diameter that
 * meet in a flush seam over an inner tube (the neck). Structure and proportions follow PackMojo's
 * cardboard tube dieline (packmojo.com/help/cardboard-tube-dieline-design-guide):
 *
 * - Outer tube: one printed wrap, as wide as the tube is round plus a glue overlap. From the top:
 *   the curled edge, the lid, the body and the base's curled edge. The covered tube is cut through
 *   between lid and body, so that line is a cut and the print runs on across the seam.
 * - Inner tube (neck): glued inside the body, standing on the base cap. Its top part is the neck
 *   the lid slides over, up to just under the lid cap.
 * - Lid cap and base cap: discs inside the outer tube, set in behind the curled edges.
 *
 * Sized by the inside of the neck (`length` = diameter) and the height between the caps (`depth`).
 * `width` is kept equal to the diameter and ignored. `thickness` is the chipboard of all the parts.
 */

/** Glue overlap down the side of every wrap (mm). */
const OVERLAP = 8;
/** Strip of the wrap that curls in over each end of the tube (mm), when none is set. */
const DEFAULT_EDGE = 10;
/** Outside radius of the curled edge, in boards. */
const CURL_BOARDS = 1.2;
/** Slip fit of the lid over the neck, on the diameter (mm), when none is set. */
const DEFAULT_CLEARANCE = 0.5;
/** Caps are cut this much smaller than the tube they go into, on the diameter (mm). */
const CAP_CLEARANCE = 0.3;
/** Space between the neck's top edge and the lid cap (mm). */
const NECK_GAP = 0.5;
/** The lid is this share of the tube's height, when none is set. */
const LID_SHARE = 0.25;
/** The neck stands out of the body at least this much, and goes into it at least as much (mm). */
const MIN_NECK = 10;
/** Sides of the polygon a cap's circle is drawn with. */
const CIRCLE_STEPS = 96;
/** Wrap paper drawn in 3D, in boards (it is glued on the tube, not a board of its own). */
const PAPER = 0.12;

/** The printed sheets, in the order they are laid out. */
export const TUBE_PARTS = ['tube', 'neck', 'lid-cap', 'base-cap'] as const;

/** Parts of the slider's own fold (assembly.ts) that roll the sheets and then curl the edges. */
export const TUBE_ROLL: [number, number] = [0, 0.6];
export const TUBE_CURL: [number, number] = [0.6, 1];

export type TubeSizes = {
    board: number;
    /** Outside radius of the outer tube (lid and body). */
    outer: number;
    /** Outside radius of the inner tube. */
    neck: number;
    /** Radius of the lid and base caps. */
    cap: number;
    /** Wall heights between the curled edges' creases and the seam. */
    lidHeight: number;
    bodyHeight: number;
    neckHeight: number;
    /** Strip of paper beyond each end of the outer tube, and the radius it curls in with. */
    edge: number;
    curl: number;
    /** How far the caps' outer faces are set in from those creases. */
    recess: number;
};

export function tubeSizes(params: BoxParams): TubeSizes {
    const { L: diameter, D: height, t: board } = dims(params);
    const r = params.rigid;
    const mm = (v: number | undefined, fallback: number) =>
        v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit);
    const neck = diameter / 2 + board;
    const outer = neck + mm(r?.lidClearance, DEFAULT_CLEARANCE) / 2 + board;
    // The strip goes round the curl (half a turn) and down the inside onto the cap.
    const curl = board * CURL_BOARDS;
    const edge = Math.max(mm(r?.turnIn, DEFAULT_EDGE), Math.PI * curl + 2);
    const recess = edge - Math.PI * curl;
    const cap = recess + board;
    const wall = height + 2 * cap;
    const lidHeight = clamp(mm(r?.lidDepth, wall * LID_SHARE), cap + NECK_GAP + MIN_NECK, wall - cap - MIN_NECK);
    return {
        board,
        outer,
        neck,
        cap: outer - board - CAP_CLEARANCE / 2,
        lidHeight,
        bodyHeight: wall - lidHeight,
        neckHeight: height - NECK_GAP,
        edge,
        curl,
        recess,
    };
}

const circle = (r: number): Pt[] =>
    Array.from({ length: CIRCLE_STEPS }, (_, i) => {
        const a = (2 * Math.PI * i) / CIRCLE_STEPS;
        return pt(r + r * Math.sin(a), r - r * Math.cos(a));
    });

/** The tube's wall keeps its outside face on the rolled radius: the board goes inwards from it. */
const WALL = { stackLayer: 1, stackLayerFrom: 1 } as const;
/** Paper only, on the outside face… */
const EDGE = { boardScale: PAPER, stackLayer: PAPER, stackLayerFrom: PAPER } as const;
/** …and the overlap, which ends up glued under the wrap's other edge. */
const GLUE = { boardScale: PAPER, stackLayer: 0.4 + PAPER, stackLayerFrom: PAPER } as const;

/** Outer tube wrap: curled edge, lid, (cut) body, curled edge; the overlap down the right side. */
function outerWrap(s: TubeSizes): Panel[] {
    const C = 2 * Math.PI * s.outer;
    const panels: Panel[] = [];
    for (const key of ['lid', 'base'] as const) {
        const lid = key === 'lid';
        const height = lid ? s.lidHeight : s.bodyHeight;
        const y = lid ? s.edge : s.edge + s.lidHeight;
        const crease = lid ? y : y + height;
        const edgeY = lid ? 0 : crease;
        const top = lid ? 0 : y;
        // Both halves roll about the same line, the middle of the front, so the seam is at the back.
        const roll: Panel['roll'] = {
            a: pt(C / 2, y),
            b: pt(C / 2, y + height),
            radius: s.outer,
            stage: TUBE_ROLL,
            rim: { end: lid ? 'a' : 'b', radius: s.curl, stage: TUBE_CURL },
        };
        const common = { foldAngle: 0, foldStage: TUBE_ROLL, part: 'tube', roll } as const;
        const id = `tube-${key}`;
        panels.push(
            { ...common, ...WALL, id, name: lid ? 'Lid' : 'Body', polygon: rect(0, y, C, height), side: 'outside' },
            {
                ...common,
                ...EDGE,
                id: `${id}-edge`,
                name: lid ? 'Lid curled edge' : 'Base curled edge',
                polygon: rect(0, edgeY, C, s.edge),
                hinge: hinge(pt(0, crease), pt(C, crease)),
                parentId: id,
                side: 'outside',
            },
            {
                ...common,
                ...GLUE,
                id: `${id}-glue`,
                name: lid ? 'Lid overlap' : 'Body overlap',
                polygon: rect(C, top, OVERLAP, height + s.edge),
                hinge: hinge(pt(C, top), pt(C, top + height + s.edge)),
                creases: [{ a: pt(C, crease), b: pt(C + OVERLAP, crease) }],
                parentId: id,
                side: 'inside',
            },
        );
    }
    return panels;
}

/** Inner tube wrap. The line across it is where the body's top edge comes: the neck is above it. */
function neckWrap(s: TubeSizes): Panel[] {
    const C = 2 * Math.PI * s.neck;
    const H = s.neckHeight;
    const band = s.lidHeight - s.recess - s.board - NECK_GAP;
    const roll: Panel['roll'] = { a: pt(C / 2, 0), b: pt(C / 2, H), radius: s.neck, stage: TUBE_ROLL };
    const common = { foldAngle: 0, foldStage: TUBE_ROLL, part: 'neck', roll } as const;
    return [
        {
            ...common,
            ...WALL,
            id: 'neck',
            name: 'Inner tube (neck)',
            polygon: rect(0, 0, C, H),
            creases: [{ a: pt(0, band), b: pt(C, band) }],
            side: 'outside',
        },
        {
            ...common,
            ...GLUE,
            id: 'neck-glue',
            name: 'Inner tube overlap',
            polygon: rect(C, 0, OVERLAP, H),
            hinge: hinge(pt(C, 0), pt(C, H)),
            parentId: 'neck',
            creases: [{ a: pt(C, band), b: pt(C + OVERLAP, band) }],
            side: 'inside',
        },
    ];
}

const cap = (part: 'lid-cap' | 'base-cap', s: TubeSizes): Panel[] => [
    { id: part, name: part === 'lid-cap' ? 'Lid cap' : 'Base cap', polygon: circle(s.cap), foldAngle: 0, side: 'outside', part },
];

/** Cutting list: the tubes as their developed size (the middle of the board) and the discs. */
export function tubeChipboard(s: TubeSizes): ChipboardPiece[] {
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const around = (outside: number) => r2(2 * Math.PI * (outside - s.board / 2));
    const disc = r2(2 * s.cap);
    return [
        { part: 'tube', name: 'Outer tube, lid (rolled)', width: around(s.outer), height: r2(s.lidHeight), quantity: 1 },
        { part: 'tube', name: 'Outer tube, body (rolled)', width: around(s.outer), height: r2(s.bodyHeight), quantity: 1 },
        { part: 'neck', name: 'Inner tube (rolled)', width: around(s.neck), height: r2(s.neckHeight), quantity: 1 },
        { part: 'lid-cap', name: 'Lid cap (disc)', width: disc, height: disc, quantity: 1 },
        { part: 'base-cap', name: 'Base cap (disc)', width: disc, height: disc, quantity: 1 },
    ];
}

export function generateTube(params: BoxParams): DielineResult {
    const s = tubeSizes(params);
    const { panels, labels } = sheetGrid([
        [
            ['OUTER TUBE', outerWrap(s)],
            ['INNER TUBE (NECK)', neckWrap(s)],
        ],
        [
            ['LID CAP', cap('lid-cap', s)],
            ['BASE CAP', cap('base-cap', s)],
        ],
    ]);
    return {
        ...buildDielineResult(panels, { parts: [...TUBE_PARTS], combinedSheet: true, sheetLabels: labels }),
        chipboard: tubeChipboard(s),
    };
}
