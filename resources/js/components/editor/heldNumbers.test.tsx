// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import readings from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-mode-limits.json';
import limits from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-inches-limits.json';
import { generateDieline, validateParams } from '@/lib/dieline';
import { withBoard } from '@/lib/dieline/boxKind';
import { bounds } from '@/lib/dieline/geometry';
import { pathLines } from '@/lib/dieline/pacdoraReading';
import { manufactureSize } from '@/lib/dieline/sizeMode';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { BoxBasics } from './BoxSettings';
import { pickBasicDimensions } from './dielineAnnotations';
import { inOtherUnit } from './UnitSwitch';

/** 36101108: the numbers Pacdora leaves in the size fields and on the drawing where it holds the box itself (31 December 2026). */
const store = useEditorStore.getState, original = store().design;
const now = () => (store().design.source as { params: BoxParams }).params;
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;

function Basics() {
    const source = useEditorStore((s) => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}
const start = ([length, width, depth]: number[], thickness: number, sizeMode: string) => act(() => {
    const box = { style: 'rigid-lotion-flip-top', construction: 'rigid', unit: 'mm', length, width, depth, thickness, sizeMode, rigid: { boardThickness: thickness, turnIn: 20 } } as BoxParams;
    store().loadDesign({ ...original, source: { kind: 'parametric', params: { ...box, ...manufactureSize(box, { length, width, depth }) } } });
});
const fields = () => Array.from(host.querySelectorAll<HTMLInputElement>('input[type="number"]')).slice(0, 3);
const shown = () => fields().map((i) => Number(i.value));
const type = (side: string, value: number) => act(() => {
    const input = fields()[['length', 'width', 'depth'].indexOf(side)];
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.blur();
});
/** Length, width and height on the drawing. */
const labels = () => pickBasicDimensions(generateDieline(now()), 'outside', now()).map((d) => d.valueMm).sort((a, b) => a - b);
const own = () => [now().length, now().width, now().depth].map((v) => Math.round(v * 100) / 100);

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root.render(<Basics />));
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
    store().loadDesign(original);
    vi.unstubAllGlobals();
});

describe('the numbers in the size fields of 36101108', () => {
    it.each(readings.steps.map((row) => [`${row.mode} from ${row.start.join(' x ')} in ${row.board} mm`, row] as const))('%s: say after each step what Pacdora says, over the box it draws', (_name, row) => {
        start(row.start, row.board, row.mode);
        expect(shown()).toEqual(row.start);
        for (const { type: [side, value], shown: said, pieces } of row.steps) {
            type(side as string, value as number);
            const at = `${side} ${value}`, result = generateDieline(now());
            expect(shown(), at).toEqual(said);
            labels().forEach((v, i) => expect(v, at).toBeCloseTo([...said].sort((a, b) => a - b)[i], 2));
            result.parts!.forEach((part, i) => {
                const { cutPath } = result.partPaths![part]!, b = bounds([pathLines([cutPath]).flat()]);
                expect(Math.abs(b.width - pieces[i][0]), `${at}, ${part}`).toBeLessThan(0.03);
                expect(Math.abs(b.height - pieces[i][1]), `${at}, ${part}`).toBeLessThan(0.03);
            });
        }
    });

    it('stay with another mode, board, unit or undo, and are never stored: a design opened again says its own size', () => {
        const held = () => { start([200, 150, 60], 1, 'inner'); type('length', 9999); expect([shown()[0], own()[0]]).toEqual([2000, 2000]); };
        held();
        const saved = JSON.parse(JSON.stringify(store().design));
        act(() => store().loadDesign(saved));
        expect([shown()[0], own()[0]]).toEqual([1998, 2000]);
        // As on the page in inches (inchSteps.test.tsx has the drawings): Outer holds the box anew from the same number.
        for (const [sizeMode, box] of [['outer', 1993.7], ['manufacture', 2000], ['inner', 2000]] as const) {
            held();
            act(() => store().updateParams({ sizeMode }));
            expect([shown()[0], own()[0]], sizeMode).toEqual([2000, box]);
        }
        held();
        act(() => store().updateParams({ ...withBoard(now(), 3, 'manufacture') }));
        expect(shown()).toEqual([2000, 150, 60]);
        expect(own()[0]).toBe(2000);
        // The switch to inches and back keeps them, as the page's does (next test).
        act(() => store().updateParams(inOtherUnit(now(), 'in')));
        expect(shown()[0]).toBe(78.7402);
        act(() => store().updateParams(inOtherUnit(now(), 'mm')));
        expect([shown()[0], own()[0]]).toEqual([2000, 2000]);
        held();
        type('length', 300);
        expect([shown()[0], own()[0]]).toEqual([300, 302]);
        act(() => useEditorStore.temporal.getState().undo());
        expect([shown()[0], own()[0]]).toEqual([2000, 2000]);
    });

    /**
     * Read on the page in one sitting, 31 December 2026: the numbers on its drawing after each step; the tray was drawn one and a half times
     * as wide as long at first (276, by its proportions in the picture) and 15.748 in wide on 12 in, so the number typed is kept through the switches, not the tray's own.
     */
    it('stay when the unit is switched to inches and back, and the tray widens to them later', () => {
        start([184, 104, 42.15], 2, 'manufacture');
        type('width', 400);
        expect([shown(), own()[1]]).toEqual([[184, 400, 42.15], 276]);
        type('depth', 1);
        const reads = (numbers: number[]) => { expect(shown()).toEqual(numbers); labels().forEach((v, i) => expect(v).toBeCloseTo([...numbers].sort((a, b) => a - b)[i] * (now().unit === 'in' ? 25.4 : 1), 2)); };
        reads([184, 400, 22]);
        const box = JSON.stringify(generateDieline(now()).partPaths);
        const to = (unit: 'mm' | 'in') => act(() => store().updateParams(inOtherUnit(now(), unit)));
        to('in');
        reads([7.2441, 15.748, 0.8661]);
        expect(own()[1] * 25.4).toBeCloseTo(276, 0);
        to('mm');
        reads([184, 400, 22]);
        expect(JSON.stringify(generateDieline(now()).partPaths)).toBe(box);
        to('in');
        type('length', 12);
        reads([12, 15.748, 0.8661]);
        expect(now().width).toBeCloseTo(15.748, 3);
    });

    it.each(limits.limits.map((row) => [row.start.size.join(' x '), row] as const))('say what Pacdora says in Manufacture dimensions too, from %s in', (_name, { start: { size, board }, steps }) => {
        start(size.map((v) => v * 25.4), 2, 'manufacture');
        act(() => store().updateParams(inOtherUnit(now(), 'in')));
        act(() => store().updateParams({ ...withBoard(now(), board, 'manufacture') }));
        (['length', 'width', 'depth'] as const).forEach((side, i) => type(side, size[i]));
        for (const step of steps as { type: [string, number][]; unitTo?: 'mm'; page?: (number | null)[]; pieces: number[][] }[]) {
            if (step.unitTo) act(() => store().updateParams(inOtherUnit(now(), step.unitTo!)));
            step.type.forEach(([side, value]) => type(side, value));
            const at = step.type.map((v) => v.join(' ')).join(', ');
            step.page?.forEach((v, i) => v !== null && expect(shown()[i], `${at}: side ${i}`).toBe(v));
            const result = generateDieline(now());
            result.parts!.forEach((part, i) => {
                const b = bounds([pathLines([result.partPaths![part]!.cutPath]).flat()]);
                expect(Math.abs(b.width - step.pieces[i][0]), `${at}, ${part}`).toBeLessThan(0.03);
                expect(Math.abs(b.height - step.pieces[i][1]), `${at}, ${part}`).toBeLessThan(0.03);
            });
        }
    });
});

describe('the height field of 360151 in Manufacture dimensions', () => {
    /** Typed (a height) or picked (a board) on the page one after the other, 31 December 2026: what the height says then. */
    it('is 25 mm and three boards at least when typed, and stays when a thicker board is picked', () => {
        const box = { style: 'rigid-luxury-360151', construction: 'rigid', unit: 'mm', length: 220, width: 100, depth: 40, thickness: 4, sizeMode: 'manufacture', rigid: { boardThickness: 4, turnIn: 20 } } as BoxParams;
        act(() => store().loadDesign({ ...original, source: { kind: 'parametric', params: box } }));
        const steps: [{ height?: number; board?: number }, number][] = [
            [{ height: 33 }, 37], [{ height: 25 }, 37], [{ height: 38 }, 38], [{ height: 44 }, 44], [{ board: 0.5 }, 44], [{ height: 25 }, 26.5], [{ board: 2 }, 26.5], [{ board: 3 }, 26.5], [{ board: 4 }, 26.5],
            [{ board: 0.5 }, 26.5], [{ height: 32 }, 32], [{ board: 4 }, 32], [{ board: 0.5 }, 32], [{ height: 31 }, 31], [{ board: 5 }, 31], [{ height: 25 }, 40],
        ];
        for (const [{ height, board }, says] of steps) {
            if (height !== undefined) type('depth', height); else act(() => store().updateParams({ ...withBoard(now(), board!, 'manufacture') }));
            expect([shown()[2], now().depth, validateParams(now())], JSON.stringify({ height, board })).toEqual([says, says, []]);
        }
    });
});
