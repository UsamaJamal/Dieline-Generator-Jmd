// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import seeds from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { catalogueMeasurement } from '@/lib/dieline/catalogueMeasurements';
import profiles from '@/lib/dieline/reference/octagon-158080-editor.json';
import { registerMaterials, type RegisteredMaterial } from '@/lib/three/materials';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { BoxBasics } from './BoxSettings';

function Basics() {
    const source = useEditorStore(s => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}

it('158080 keeps legacy E-only selections and offers the measured grades on a new carton', () => {
    registerMaterials(snapshot.materials.map(m => ({
        ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
    })) as RegisteredMaterial[]);
    const slug = 'octagon-flip-top';
    const { params } = catalogueMeasurement(seeds[slug] as BoxParams, slug)!;
    const store = useEditorStore.getState();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const buttons = (query: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(query));
    const menu = () => buttons('button[aria-haspopup=listbox]')[0];
    const load = (p: BoxParams) => store.loadDesign({ ...store.design, source: { kind: 'parametric', params: p }, material: 'corrugated-e' });
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    try {
        load({ ...params, measuredPaperPreset: undefined });
        act(() => root.render(<Basics />));
        expect(menu()).toBeUndefined();
        expect(host.textContent).toContain('E-flute corrugated board');
        act(() => load(params));
        for (const [stock, row] of Object.entries(profiles)) {
            const { group } = snapshot.materials.find(m => m.slug === stock)!;
            act(() => menu().click());
            act(() => buttons('[aria-label="Material groups"] button').find(b => b.textContent?.trim() === group)!.click());
            act(() => buttons('[role=option]').find(b => b.textContent?.trim() === stock)!.click());
            expect(useEditorStore.getState().design.material).toBe(stock);
            const thickness = host.querySelector<HTMLInputElement>('input[aria-label="Thickness"]')!;
            expect(thickness.disabled).toBe(true);
            expect(+thickness.value).toBe(row.t);
            expect(host.textContent).toContain('Manufacture dimensions');
            expect(host.querySelector('input[type=color]')).toBeNull();
        }
    } finally {
        act(() => root.unmount());
        host.remove();
        store.loadDesign(store.design);
        vi.unstubAllGlobals();
    }
}, 30_000);
