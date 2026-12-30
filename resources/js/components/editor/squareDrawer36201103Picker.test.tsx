// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import products from '@/fixtures/products.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { BoxBasics } from './BoxSettings';

const params = products.find((p) => p.slug === 'square-drawer-gift-box-36201103')!.params as BoxParams;

function Basics() {
    const source = useEditorStore((s) => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}

function setNativeValue(element: HTMLInputElement | HTMLSelectElement, value: string) {
    const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
}

it('36201103 hides board/wrap, Chipboard, Turn-in and Clearance, keeps custom thickness and size mode; other rigid boxes are unchanged', () => {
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
        // Menu is explicitly anchored below the trigger, never upward.
        const menu = host.querySelector('[role="listbox"]')!;
        expect(menu.className).toContain('absolute');
        expect(menu.className).toContain('top-full');
        expect(menu.className).toContain('left-0');
        expect(menu.className).toContain('z-[110]');
        expect(menu.className).not.toContain('bottom-full');
        const options = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]'));
        expect(options.map((o) => o.textContent)).toEqual(['Manufacture dimensions', 'Inner dimensions', 'Outer dimensions']);
        // Selected option green, others light grey; hover moves the green.
        expect(options[0].className).toContain('bg-emerald-800');
        expect(options[1].className).toContain('bg-slate-100');
        act(() => options[1].dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
        expect(options[1].className).toContain('bg-emerald-800');
        expect(options[0].className).toContain('bg-slate-100');

        // Pacdora behaviour: switching mode keeps the entered numbers, stored manufacture moves.
        act(() => options[1].click());
        expect(stored()?.squareDrawerSizeMode).toBe('inner');
        expect([stored()?.length, stored()?.width, stored()?.depth]).toEqual([214.3, 214.3, 62.15]);
        const dimensions = () =>
            Array.from(host.querySelectorAll<HTMLInputElement>('input[type="number"]')).slice(0, 3).map((i) => i.value);
        expect(dimensions()).toEqual(['210', '210', '60']);
        expect(host.textContent).toContain('Inner dimensions');

        // A thicker board keeps the displayed inner size.
        const stepper = host.querySelector<HTMLInputElement>('input[aria-label="Thickness"]')!;
        act(() => {
            stepper.focus();
            setNativeValue(stepper, '3');
            stepper.dispatchEvent(new Event('input', { bubbles: true }));
        });
        act(() => stepper.blur());
        expect(stored()?.thickness).toBe(3);
        expect(stored()?.rigid?.boardThickness).toBe(3);
        expect([stored()?.length, stored()?.width, stored()?.depth]).toEqual([216.3, 216.3, 63.15]);
        expect(dimensions()).toEqual(['210', '210', '60']);

        // The same rigid drawer without the 36201103 option keeps the usual controls.
        act(() => load({ ...params, options: undefined, squareDrawerSizeMode: undefined }));
        expect(host.textContent).toContain('Choose board');
        expect(host.textContent).toContain('Choose wrap paper');
        expect(host.textContent).toContain('Chipboard');
        expect(host.textContent).toContain('Turn-in');
        expect(host.textContent).toContain('Clearance');
        expect(host.textContent).not.toContain('Custom thickness');
        expect(host.querySelector('select[aria-label="Size mode"]')).toBeNull();
    } finally {
        act(() => root.unmount());
        host.remove();
        store.loadDesign(original);
        vi.unstubAllGlobals();
    }
});
