import { boardThickness, dimensionLimits, flapFields, flapGroups, formDimensionMax, formDimensionMin, generateDieline, isCount, pacdoraFormSize, roundThickness, withBoard, withSquareFloor, validateParams } from '@/lib/dieline';
import { fitRigidBoard } from '@/lib/dieline/boardRange';
import { buildAssembly } from '@/lib/three/assembly';
import { clampThickness, greyboardsFor, pickedThickness, thicknessRange } from '@/lib/three/materials';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, FlapKey } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from './pickerMaterialGroups';

/**
 * Whatever the editor offers, it must draw. Each box is taken through the editor's own store, size by size, and every
 * stock of its menu and every thickness beside it (least, middle, most) asked for, then every field of its Details panel
 * at its least and most. This says nothing about the drawing being Pacdora's: only that there is one, flat and in 3D.
 */
const folding = (style: BoxParams['style'], length: number, width: number, depth: number, thickness = 0.5): BoxParams => ({ style, construction: 'folding', unit: 'mm', length, width, depth, thickness });
const rigid = (style: BoxParams['style'], length: number, width: number, depth: number, magnet?: boolean): BoxParams =>
    ({ style, construction: 'rigid', unit: 'mm', length, width, depth, thickness: 2, rigid: { boardThickness: 2, turnIn: 20, ...(magnet ? { magnet } : {}) } });

/** The products' defaults (ProductSeeder). */
const BOXES: Record<string, BoxParams> = {
    '11208301': folding('cake-handle', 150, 150, 151),
    '112043': folding('tuck-end-handle', 120.6, 60.6, 200.6),
    '360130': rigid('rigid-flip-top-luxury', 254, 200, 100, true),
    '156260': folding('flip-top-folio', 211, 302, 62, 1.5),
    '366012': rigid('rigid-box-with-lid', 279, 189, 114),
    '360090': rigid('rigid-luxury-360090', 208.6, 158.6, 42),
    '156000': folding('fefco-0471', 165, 102, 83.5, 1.5),
    '102051': folding('hanging-flip-top-window', 120, 20, 160),
    '16302001': folding('slide-square-gift', 100, 100, 100),
    '360151': rigid('rigid-luxury-360151', 111.6, 107.6, 107.6),
    '204030': folding('six-grid', 304, 204, 130, 1.5),
    '203010': folding('lock-end', 322, 204, 102, 3),
    '36201102': rigid('rigid-square-drawer', 100, 100, 25),
    '361030': rigid('rigid-book-handle', 184, 104, 42),
    '36101108': rigid('rigid-lotion-flip-top', 184, 104, 42.15),
    '150440': folding('flip-top-fixed', 333, 101, 41, 1.5),
    '128024': folding('gift-sleeve-128024', 200.6, 110.6, 50.6),
    '10201801': folding('ampoule-lock-top', 50, 50, 70),
    '181230': folding('gusseted-polygon-tube', 60, 60, 200),
    '184130': folding('rotating-gift', 100.6, 60.6, 21.1),
};
const SIDES = ['length', 'width', 'depth'] as const;

const store = () => useEditorStore.getState();
const params = () => (store().design.source as { params: BoxParams }).params;
const open = (box: BoxParams) => store().setSource({ kind: 'parametric', params: structuredClone(box) });

/** A size typed into its field, as BoxSettings commits it: brought up to the form's least, the other sides and the board following. */
function type(side: (typeof SIDES)[number], mm: number) {
    const value = Math.max(formDimensionMin(params(), side), Math.min(mm, formDimensionMax(params(), side) ?? dimensionLimits(params(), side).max));
    if (value === params()[side]) return;
    const typed = withSquareFloor(params(), { [side]: value });
    const sized = { ...typed, ...pacdoraFormSize({ ...params(), ...typed }) };
    store().updateParams({ ...sized, ...fitRigidBoard({ ...params(), ...sized }) });
}

/** What is wrong with the box as it is drawn, or nothing. */
function fault(box: BoxParams): string | null {
    try {
        const result = generateDieline(box);
        if (!result.cutPath || /NaN|Infinity|undefined/.test(result.cutPath)) return 'no cut';
        if (!result.creasePaths.length || /NaN|Infinity|undefined/.test(result.creasePaths.join())) return 'no crease';
        const pieces = buildAssembly(box.style, result, 0.5, boardThickness(box));
        if (!pieces.length || !pieces.every((piece) => piece.position.every(Number.isFinite) && piece.result.panels.length)) return 'no 3D';
        return null;
    } catch (error) {
        return (error as Error).message;
    }
}

const SIZES: [string, (box: BoxParams) => [number, number, number]][] = [
    ['default', (b) => [b.length, b.width, b.depth]],
    ['least', () => [1, 1, 1]],
    ['most', () => [9999, 9999, 9999]],
    ['small', () => [100, 80, 60]],
    ['middle', () => [212, 150, 90]],
    ['large', () => [601, 400, 300]],
    ['long and narrow', () => [1000, 60, 60]],
    ['longest and narrowest', () => [9999, 1, 1]],
    ['low', (b) => [b.length, b.width, 1]],
    ['large and low', () => [601, 400, 1]],
    ['tall', (b) => [b.length, b.width, 600]],
    ['least floor, most height', () => [1, 1, 9999]],
];

/** Every thickness each stock of the menu can have at the size on show, as [stock, params]: as picked, then the least, middle and most of its range. */
function offered(): [string, BoxParams][] {
    const at = params();
    const range = (stock: string, from: BoxParams): [string, BoxParams][] => {
        const own = thicknessRange(from, stock);
        if (!own || own.fixed) return [];
        return [own.min, (own.min + own.max) / 2, own.max].map((mm) => {
            open(from);
            store().updateParams(withBoard(from, roundThickness(mm, 'mm'), 'manufacture'));
            return [stock, params()];
        });
    };
    if (at.construction === 'rigid') {
        // A grade the size does not take is brought inside its range by the picker.
        const grades = greyboardsFor(at).map((board): [string, BoxParams] => [board.value, { ...at, ...withBoard(at, clampThickness(board.thicknessMm!, thicknessRange(at, 'greyboard-2')), 'manufacture') }]);
        return [...grades, ...range('greyboard-2', at)];
    }
    return pickerMaterialGroups(at)
        .flatMap((group) => group.items)
        .filter((item) => !item.disabled)
        .flatMap((item) => {
            open(at);
            store().setMaterial(item.value as never, pickedThickness(at, item.value, item.thicknessMm));
            const picked = params();
            return [[item.value, picked] as [string, BoxParams], ...range(item.value, picked)];
        });
}

/**
 * Every combination is put to the editor's own check. One takes up to a whole second to draw, so only these sizes are drawn,
 * in their thinnest and thickest board, and the slowest boxes' Details fields only at their most; DRAW_ALL=1 draws every combination (18 minutes; done on 30 December 2026, nothing but the boxes then still over their most).
 */
const DRAWN = ['least', 'large and low', 'most'];
const DRAW_ALL = !!process.env.DRAW_ALL;
const SLOW = ['128024', '156260', '112043'];

/**
 * Boxes whose most grows with the board (2000 inside), so that a size typed at the most is over it once a thinner board is picked, and of which it
 * is not read what Pacdora does then. None is left: on 360130, 360151, 184130, 36101108 and 112043 the size stays (31 December 2026).
 */
const OVER_ITS_MOST_ON_THINNER_BOARD: string[] = [];
const overItsMost = (fault: string) => /^(most|longest and narrowest|least floor, most height), .*: ((Length|Width|Depth) must be between (15|20) and 200\d(\.\d+)? mm\. ?)+$/.test(fault);

describe('every stock and thickness the editor offers is drawn', () => {
    it.each(Object.entries(BOXES))('%s', { timeout: DRAW_ALL ? 3_600_000 : 600_000 }, (id, box) => {
        const faults: string[] = [];
        for (const [name, of] of SIZES) {
            open(box);
            of(box).forEach((mm, i) => type(SIDES[i], mm));
            const all: [string, BoxParams][] = [['as typed', params()], ...offered()];
            const boards = all.map(([, p]) => boardThickness(p));
            const ends = [Math.min(...boards), Math.max(...boards)];
            const drawn = new Set<string>();
            for (const [stock, p] of all) {
                const key = JSON.stringify(p);
                if (drawn.has(key)) continue;
                drawn.add(key);
                const wrong = validateParams(p).join(' ') || (DRAW_ALL || (DRAWN.includes(name) && ends.includes(boardThickness(p))) ? fault(p) : null);
                if (wrong) faults.push(`${name}, ${p.length} x ${p.width} x ${p.depth}, ${stock} ${boardThickness(p)} mm: ${wrong}`);
            }
        }
        const known = faults.filter(overItsMost);
        expect(faults.filter((f) => !known.includes(f))).toEqual([]);
        expect(known.length > 0).toBe(OVER_ITS_MOST_ON_THINNER_BOARD.includes(id));
    });
});

describe('every Details field is drawn at its least and its most', () => {
    it.each(Object.entries(BOXES))('%s', { timeout: 120_000 }, (id, box) => {
        const faults: string[] = [];
        open(box);
        const keys = new Set(flapGroups(params()).flatMap((group) => [...(group.own ? [] : [group.size]), ...group.more.filter((f) => !f.readOnly).map((f) => f.key)]));
        store().resetFlapSizes();
        const fields = flapFields(params());
        for (const key of keys as Set<FlapKey>) {
            for (const end of !DRAW_ALL && SLOW.includes(id) ? (['max'] as const) : (['min', 'max'] as const)) {
                open(box);
                store().resetFlapSizes();
                const field = fields[key];
                const value = isCount(key) ? Math.round(field[end]) : field[end];
                if (!Number.isFinite(value)) faults.push(`${key} ${end}: ${value}`);
                if (value === field.value) continue;
                store().setFlapSize(key, value);
                const wrong = fault(params());
                if (wrong) faults.push(`${key} ${end} ${value}: ${wrong}`);
            }
        }
        expect(faults).toEqual([]);
    });
});
