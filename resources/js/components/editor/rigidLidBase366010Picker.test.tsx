// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import products from '@/fixtures/products.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { BoxBasics } from './BoxSettings';

function Basics() {
    const source = useEditorStore(s => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}

it('366010 rigid lid and luxury lid presets show only the Pacdora custom thickness control', () => {
    const store = useEditorStore.getState();
    const original = store.design;
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const current = () => {
        const source = useEditorStore.getState().design.source;
        return source.kind === 'parametric' ? source.params : null;
    };
    try {
        for (const slug of ['rigid-lid-base', 'luxury-box-with-lid']) {
            const params = products.find(p => p.slug === slug)!.params as BoxParams;
            act(() => store.loadDesign({ ...original, source: { kind: 'parametric', params } }));
            act(() => root.render(<Basics />));

            for (const hidden of ['Choose board', 'Choose wrap paper', 'Finish', 'Lamination', 'Foil', 'Chipboard', 'Turn-in', 'Clearance', 'Rigid construction']) {
                expect(host.textContent, slug + ': ' + hidden).not.toContain(hidden);
            }
            expect(host.textContent).toContain('Custom thickness');
            expect(host.textContent).toContain('(0.5~4mm)');
            const thickness = host.querySelector<HTMLInputElement>('input[aria-label="Thickness"]')!;
            expect(thickness.min).toBe('0.5');
            expect(thickness.max).toBe('4');
            expect(thickness.value).toBe('2');
            expect(host.querySelectorAll('input[aria-label="Thickness"]')).toHaveLength(1);

            act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Thicker"]')!.click());
            expect(current()?.thickness).toBeCloseTo(2.1);
            expect(current()?.rigid?.boardThickness).toBeCloseTo(2.1);
            act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Thinner"]')!.click());
            expect(current()?.thickness).toBe(2);
            expect(current()?.rigid?.boardThickness).toBe(2);
        }
    } finally {
        act(() => root.unmount());
        host.remove();
        store.loadDesign(original);
        vi.unstubAllGlobals();
    }
});
