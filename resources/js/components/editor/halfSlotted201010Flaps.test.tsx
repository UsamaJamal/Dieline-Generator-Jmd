// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import seeds from '@/fixtures/dielines/catalogue-added-20261221.json';
import { catalogueMeasurement } from '@/lib/dieline/catalogueMeasurements';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import FlapDetails from './FlapDetails';

it('201010 shows the current stock’s slot width and fold offset after a material change', async () => {
    const slug = 'half-slotted';
    const { params } = catalogueMeasurement(seeds[slug] as BoxParams, slug)!;
    const store = useEditorStore.getState();
    const host = document.createElement('div');
    const root = createRoot(host);
    const value = (name: string) => host.querySelector<HTMLInputElement>('input[aria-label="' + name + '"]')!.value;
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    try {
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params }, material: 'corrugated-b' });
        for (const [stock, thickness, slot, offset] of [
            ['corrugated-b', 3, '3', '2'],
            ['white-210g', .27, '1.08', '0'],
            ['kraft-350g', .46, '1.84', '0'],
            ['art-350g', .32, '1.28', '0'],
            ['corrugated-e', 1.5, '3', '1'],
        ] as const) {
            await act(async () => {
                store.setMaterial(stock, thickness);
                const { source } = useEditorStore.getState().design;
                if (source.kind !== 'parametric') throw new Error('Expected a carton');
                root.render(<FlapDetails params={source.params} />);
            });
            expect(value('Slot width'), stock).toBe(slot);
            expect(value('Fold line offset'), stock).toBe(offset);
        }
    } finally {
        await act(async () => root.unmount());
        store.loadDesign(store.design);
        vi.unstubAllGlobals();
    }
});
