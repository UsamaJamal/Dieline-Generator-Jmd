// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import products from '@/fixtures/products.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { BoxBasics } from './BoxSettings';

const params = products.find((p) => p.slug === 'skincare-box-with-lid')!.params as BoxParams;

function Basics() {
    const source = useEditorStore((s) => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}

function setNativeValue(element: HTMLInputElement | HTMLSelectElement, value: string) {
    const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
}

it('36601001 hides board/wrap, Chipboard, Turn-in and Clearance, keeps custom thickness and size mode; other rigid boxes are unchanged', () => {
    const store = useEditorStore.getState();
    const original = store.design;
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const load = (p: BoxParams) => store.loadDesign({ ...original, source: { kind: 'parametric', params: p } });
    const stored = () => {
        const source = useEditorStore.getState().design.source;
        return source.kind === 'parametric' ? source.params : null;
    };
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    try {
        load(params);
        act(() => root.render(<Basics />));

        expect(host.textContent).not.toContain('Choose board');
        expect(host.textContent).not.toContain('Choose wrap paper');
        expect(host.textContent).not.toContain('Chipboard');
        expect(host.textContent).not.toContain('Turn-in');
        expect(host.textContent).not.toContain('Clearance');
        expect(host.textContent).not.toContain('Rigid construction');
        expect(host.textContent).toContain('Custom thickness');
        expect(host.textContent).toContain('(0.5~4mm)');
        expect(host.textContent).toContain('Manufacture dimensions');

        const thickness = host.querySelector<HTMLInputElement>('input[aria-label="Thickness"]')!;
        expect(thickness.min).toBe('0.5');
        expect(thickness.max).toBe('4');
        expect(thickness.value).toBe('2');

        const sizeMode = host.querySelector<HTMLButtonElement>('button[aria-label="Size mode"]')!;
        // Size mode sits below Custom thickness, custom menu (no native select blue highlight).
        expect(thickness.compareDocumentPosition(sizeMode) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(sizeMode.className).toContain('rounded-xl');
        expect(sizeMode.className).toContain('w-full');
        expect(host.querySelector('select[aria-label="Size mode"]')).toBeNull();
        act(() => sizeMode.click());
        const options = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]'));
        expect(options.map((o) => o.textContent)).toEqual(['Manufacture dimensions', 'Inner dimensions', 'Outer dimensions']);
        // Selected option green, others light grey; hover moves the green.
        expect(options[0].className).toContain('bg-emerald-800');
        expect(options[1].className).toContain('bg-slate-100');
        act(() => options[2].dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
        expect(options[2].className).toContain('bg-emerald-800');
        expect(options[0].className).toContain('bg-slate-100');

        // Pacdora behaviour: switching to Outer keeps the entered numbers, stored manufacture moves
        // by (4t + 1.95, 4t + 1.95, 2t + 0.45) at t = 2 mm.
        act(() => options[2].click());
        expect(stored()?.skincareSizeMode).toBe('outer');
        expect([stored()?.length, stored()?.width, stored()?.depth]).toEqual([190.05, 120.05, 55.55]);
        const dimensions = () =>
            Array.from(host.querySelectorAll<HTMLInputElement>('input[type="number"]')).slice(0, 3).map((i) => i.value);
        expect(dimensions()).toEqual(['200', '130', '60']);
        expect(host.textContent).toContain('Outer dimensions');

        // A thicker board keeps the displayed outer size.
        const stepper = host.querySelector<HTMLInputElement>('input[aria-label="Thickness"]')!;
        act(() => {
            stepper.focus();
            setNativeValue(stepper, '3');
            stepper.dispatchEvent(new Event('input', { bubbles: true }));
        });
        act(() => stepper.blur());
        expect(stored()?.thickness).toBe(3);
        expect(stored()?.rigid?.boardThickness).toBe(3);
        expect([stored()?.length, stored()?.width, stored()?.depth]).toEqual([186.05, 116.05, 53.55]);
        expect(dimensions()).toEqual(['200', '130', '60']);

        // Removing the skincare option selects the generic rigid lid/base
        // controls: Pacdora 366010 shows only custom board thickness.
        act(() => load({ ...params, options: undefined, skincareSizeMode: undefined }));
        expect(host.textContent).not.toContain('Choose board');
        expect(host.textContent).not.toContain('Choose wrap paper');
        expect(host.textContent).not.toContain('Chipboard');
        expect(host.textContent).not.toContain('Turn-in');
        expect(host.textContent).not.toContain('Clearance');
        expect(host.textContent).toContain('Custom thickness');
        expect(host.querySelector('button[aria-label="Size mode"]')).toBeNull();
    } finally {
        act(() => root.unmount());
        host.remove();
        store.loadDesign(original);
        vi.unstubAllGlobals();
    }
});
