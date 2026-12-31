// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design } from '@/types/design';
import { BoxBasics } from './BoxSettings';

const book = { style: 'rigid-book-handle', construction: 'rigid', unit: 'mm', length: 184, width: 104, depth: 42, thickness: 2, rigid: { boardThickness: 2, turnIn: 20 } } as BoxParams;
const flipTop = { style: 'flip-top-fixed', construction: 'folding', unit: 'mm', length: 333, width: 101, depth: 41, thickness: 1.5 } as BoxParams;

function Basics() {
    const source = useEditorStore((s) => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}

it('the size mode in Box Details: the fields and heading follow it, the box stores its Manufacture size, other boxes have none', () => {
    const store = useEditorStore.getState, original = store().design, host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const load = (params: BoxParams, material: Design['material'] = original.material) => act(() => store().loadDesign({ ...original, material, source: { kind: 'parametric', params } }));
    const stored = () => { const p = (store().design.source as { params: BoxParams }).params; return [p.length, p.width, p.depth]; };
    const fields = () => Array.from(host.querySelectorAll<HTMLInputElement>('input[type="number"]')).slice(0, 3);
    const shown = () => fields().map((i) => i.value);
    const type = (input: HTMLInputElement, value: string) => act(() => {
        input.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.blur();
    });
    const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-label="Size mode"]');
    const pick = (label: string) => {
        act(() => trigger()!.click());
        act(() => Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]')).find((o) => o.textContent === label)!.click());
    };
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    try {
        load(book);
        act(() => root.render(<Basics />));
        expect(trigger()!.textContent).toBe('Manufacture dimensions');
        expect(host.querySelector('section')!.textContent).toContain('Manufacture dimensions');
        expect(fields().map((i) => i.min)).toEqual(['50', '50', '25']);

        pick('Outer dimensions');
        expect(host.querySelector('section')!.textContent).toContain('Outer dimensions');
        expect([shown(), stored()]).toEqual([['184', '104', '42'], [171, 97.5, 35.5]]);
        // The least is the number typed in every mode, read on Pacdora on 31 December 2026.
        expect(fields().map((i) => i.min)).toEqual(['50', '50', '25']);
        // As read on Pacdora: Outer 200 x 150 x 60 in 3 mm is drawn as 187 x 141.5 x 51.5.
        type(fields()[0], '200'); type(fields()[1], '150'); type(fields()[2], '60');
        const board = host.querySelector<HTMLInputElement>('input[aria-label="Thickness"]')!;
        type(board, '3');
        expect([shown(), stored()]).toEqual([['200', '150', '60'], [187, 141.5, 51.5]]);
        type(fields()[0], '10');
        expect(shown()[0]).toBe('50');

        load(flipTop, 'corrugated-e');
        pick('Inner dimensions');
        expect(shown()).toEqual(['333', '101', '41']);
        type(fields()[0], '301'); type(fields()[1], '69'); type(fields()[2], '39');
        expect(stored()).toEqual([333, 101, 41]);

        // Read on Pacdora's 360090: Inner picked on its default, the numbers left alone, is 217.2 x 167.2 x 23.
        load({ ...book, style: 'rigid-luxury-360090', length: 208.6, width: 158.6 } as BoxParams);
        pick('Inner dimensions');
        expect([shown(), stored()]).toEqual([['208.6', '158.6', '42'], [217.2, 167.2, 23]]);

        load({ ...book, style: 'rigid-square-drawer', length: 200, width: 150 } as BoxParams);
        expect(trigger()).toBeNull();
    } finally {
        act(() => root.unmount());
        host.remove();
        store().loadDesign(original);
        vi.unstubAllGlobals();
    }
});
