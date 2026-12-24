import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt } from '@/types/design';
import { bounds, polygonToPath, pt, segmentToPath } from '../geometry';
import { buildDielineResult } from '../result';
import reference from '../reference/rigid-vslot-36018006.json';
import { sheetGrid } from './sheetGrid';

/**
 * Pacdora 36018006 "Square jewelry box": a V-grooved rigid lid and base with a middle frame, eight
 * sheets. This is the team's DXF export of the untouched default (55 × 55 × 27 mm Manufacture,
 * 1.5 mm greyboard, 0.15 mm wrap, 3 mm bleed), drawn entity for entity. Lines are
 * [x1, y1, x2, y2] and arcs [cx, cy, r, a0, a1] in each sheet's own frame (see the JSON's meta).
 */
type Sheet = { width: number; height: number; outline: number[][]; cuts: number[][]; folds: number[][]; bleeds: number[][] };

export const VSLOT_36018006_PARTS = ['base-board', 'base', 'lid-board', 'lid', 'sleeve-a-board', 'sleeve-a', 'sleeve-b-board', 'sleeve-b'] as const;
type Part = (typeof VSLOT_36018006_PARTS)[number];

/** Local sheet names; rows follow Pacdora's order (board on the left, its wrap on the right). */
const ROWS: [Part, string][][] = [
    [['base-board', 'Hard board of bottom box'], ['base', 'Wrapping paper of bottom box']],
    [['lid-board', 'Hard board of top box'], ['lid', 'Wrapping paper of top box']],
    [['sleeve-a-board', 'Left - hard board of frame'], ['sleeve-a', 'Left - wrapping paper of frame']],
    [['sleeve-b-board', 'Right - hard board of frame'], ['sleeve-b', 'Right - wrapping paper of frame']],
];

const sheets = reference.sheets as Record<Part, Sheet>;
const { input, boardMm, bleedMm } = reference.meta;

/** The measured default: Manufacture 55 × 55 × 27 mm on 1.5 mm greyboard, nothing edited. */
export function matchesVslot36018006Default(params: BoxParams): boolean {
    const board = params.rigid?.boardThickness ?? params.thickness;
    return params.style === 'rigid-vslot-frame' && params.unit === 'mm' && params.construction === 'rigid'
        && params.length === input[0] && params.width === input[1] && params.depth === input[2]
        && Math.abs(board - boardMm) < 1e-9
        && !Object.values(params.options ?? {}).some(Boolean)
        && !Object.entries(params.flapSizes ?? {}).some(([key, value]) => key !== 'standard' && value !== undefined);
}

const ARC_STEPS = 48;

/** One DXF entity as a repo polyline path, moved by (x, y). */
function entityPath(entity: number[], x: number, y: number): string {
    if (entity.length === 4) {
        return segmentToPath({ a: pt(entity[0] + x, entity[1] + y), b: pt(entity[2] + x, entity[3] + y) });
    }
    const [cx, cy, r, a0, a1] = entity;
    const points: Pt[] = Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
        const a = ((a0 + ((a1 - a0) * i) / ARC_STEPS) * Math.PI) / 180;
        return pt(cx + r * Math.cos(a) + x, cy + r * Math.sin(a) + y);
    });
    return polygonToPath(points).replace(/ Z$/, '');
}

function sheetPaths(sheet: Sheet, x: number, y: number) {
    return {
        cutPath: sheet.cuts.map((e) => entityPath(e, x, y)).join(' '),
        creasePaths: sheet.folds.map((e) => entityPath(e, x, y)),
        bleedPath: sheet.bleeds.map((e) => entityPath(e, x, y)).join(' '),
    };
}

/** Each sheet is one flat printable area: the fold order of the eight sheets is not modelled here. */
function sheetPanel(part: Part, name: string): Panel {
    return {
        id: part,
        name,
        polygon: sheets[part].outline.map(([x, y]) => pt(x, y)),
        foldAngle: 0,
        side: 'outside',
        part: part as DesignPartKey,
    };
}

export function generateRigidVslot36018006Default(_params: BoxParams): DielineResult {
    const { panels, labels } = sheetGrid(ROWS.map((row) => row.map(([part, name]) => [name, [sheetPanel(part, name)]] as [string, Panel[]])));
    const chipboard: ChipboardPiece[] = VSLOT_36018006_PARTS.filter((part) => part.endsWith('-board')).map((part) => ({
        part: part as DesignPartKey,
        name: ROWS.flat().find(([key]) => key === part)![1],
        width: sheets[part].width,
        height: sheets[part].height,
        quantity: 1,
    }));
    const result = buildDielineResult(panels, {
        parts: [...VSLOT_36018006_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: bleedMm,
    });
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = VSLOT_36018006_PARTS.map((part) => {
        const box = bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
        partPaths[part] = sheetPaths(sheets[part], 0, 0);
        return sheetPaths(sheets[part], box.minX, box.minY);
    });
    return {
        ...result,
        partPaths,
        chipboard,
        dxfBleed: true,
        bleed: bleedMm,
        cutPath: combined.map((s) => s.cutPath).join(' '),
        creasePaths: combined.flatMap((s) => s.creasePaths),
        bleedPath: combined.map((s) => s.bleedPath).filter(Boolean).join(' '),
    };
}
