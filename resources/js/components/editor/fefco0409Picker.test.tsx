// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import MaterialPicker from './MaterialPicker';
import { useEditorStore } from '@/store/useEditorStore';
import { generateDieline } from '@/lib/dieline';
import { dielineToDxf } from '@/lib/export/dxf';
import type { BoxParams } from '@/types/design';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const p: BoxParams = {style:'fefco-0409',construction:'folding',unit:'mm',length:305,width:202,depth:62,thickness:1.5};
const buttons = (q:string) => Array.from(document.querySelectorAll<HTMLButtonElement>(q));
const option = (name:string) => buttons('[role=option]').find(x=>x.textContent?.trim()===name);
function ConnectedPicker() {
    const source=useEditorStore((state)=>state.design.source);
    return createElement(MaterialPicker,{params:source.kind==='parametric'?source.params:null});
}
function checkPicker(params:BoxParams, material:string, verify:()=>void) {
    const store = useEditorStore.getState();
    store.loadDesign(JSON.parse(JSON.stringify({...store.design,source:{kind:'parametric',params},material})));
    const host=document.createElement('div'); document.body.append(host);
    const root=createRoot(host);
    try {
        act(()=>root.render(createElement(ConnectedPicker)));
        act(()=>buttons('button[aria-haspopup=listbox]')[0].click());
        const tab=buttons('[aria-label="Material groups"] button').find(x=>x.textContent?.trim()==='Corrugated Board');
        act(()=>tab!.click());
        verify();
    } finally {act(()=>root.unmount());host.remove()}
}
it('matches observed AC/AA availability for the measured 0409 tuple only',()=>{
    for (const params of [p,{...p, unit:'in' as const,length:12.0079,width:7.9528,depth:2.4409,thickness:1.5/25.4}]) {
        checkPicker(params,'corrugated-e',()=>{
            for (const n of ['AC','AA']) expect(option(n+'-flute')?.disabled,n).toBe(true);
            for (const n of ['A','BB','BC','AB']) expect(option(n+'-flute')?.disabled,n).toBe(false);
        });
    }
    checkPicker({...p,length:305.01},'corrugated-e',()=>expect(option('AC-flute')).toBeUndefined());
});
it('keeps a saved AC design and actual export unchanged when opening the narrower picker',()=>{
    const saved={...p,thickness:9};
    const original=dielineToDxf(generateDieline(saved));
    checkPicker(saved,'corrugated-ac',()=>{
        expect(option('AC-flute')?.disabled).toBe(true);
        expect(option('AC-flute')?.getAttribute('aria-selected')).toBe('true');
        const design=useEditorStore.getState().design;
        expect(design.material).toBe('corrugated-ac');
        if (design.source.kind !== 'parametric') throw Error('expected parametric design');
        expect(design.source.params).toEqual(saved);
        expect(dielineToDxf(generateDieline(design.source.params))).toBe(original);
    });
});

it('uses verified profiles only on real named stock selection, with one undo step',()=>{
    for (const [label, slug, proof, t, height] of [
        ['A-flute','corrugated-a','151010-a5',5,444],
        ['AB-flute','corrugated-ab','151010-ab7',7,450],
    ] as const) {
        const active = { ...p, construction:'corrugated' as const };
        checkPicker(active,'corrugated-e',()=>{
            const legacy = useEditorStore.getState().design;
            expect(legacy.source.kind).toBe('parametric');
            if (legacy.source.kind !== 'parametric') throw Error('non-parametric baseline');
            expect(legacy.source.params.options?.fefco0409StockProof).toBeUndefined();
            act(()=>option(label)!.click());
            const picked=useEditorStore.getState().design;
            expect(picked.material).toBe(slug);
            if (picked.source.kind !== 'parametric') throw Error('non-parametric selection');
            expect(picked.source.params.thickness).toBe(t);
            expect(picked.source.params.options?.fefco0409StockProof).toBe(proof);
            const input=document.querySelector<HTMLInputElement>('input[aria-label="Thickness"]');
            expect(input?.disabled).toBe(slug==='corrugated-ab');
            if (slug==='corrugated-ab') expect([input?.min,input?.max,input?.value]).toEqual(['7','7','7']);
            const dieline=generateDieline(picked.source.params);
            expect(dieline.overallSize).toEqual({width:592,height});
            expect(dielineToDxf(dieline)).toContain('\n8\nBLEED\n');
            expect(useEditorStore.temporal.getState().pastStates).toHaveLength(1);
            act(()=>useEditorStore.temporal.getState().undo());
            expect(useEditorStore.getState().design).toEqual(legacy);
            act(()=>useEditorStore.temporal.getState().redo());
            expect(useEditorStore.getState().design).toEqual(picked);
            act(()=>useEditorStore.getState().setMaterial('corrugated-custom',t));
            const custom=useEditorStore.getState().design.source;
            if(custom.kind!=='parametric') throw Error('non-parametric custom');
            expect(custom.params.options?.fefco0409StockProof).toBeUndefined();
        });
    }
});

it('does not migrate saved untagged A/AB or tag a different size on selection',()=>{
    for(const [material,t] of [['corrugated-a',5],['corrugated-ab',8]] as const) {
        const original={...p,construction:'corrugated' as const,thickness:t};
        checkPicker(original,material,()=>{
            const preserved=useEditorStore.getState().design.source;
            if(preserved.kind!=='parametric') throw Error('non-parametric saved');
            expect(preserved.params).toEqual(original);
            expect(dielineToDxf(generateDieline(preserved.params))).toBe(dielineToDxf(generateDieline(original)));
        });
    }
    checkPicker({...p,construction:'corrugated',length:306},'corrugated-e',()=>{
        act(()=>option('AB-flute')!.click());
        const outside=useEditorStore.getState().design.source;
        if(outside.kind!=='parametric') throw Error('non-parametric adjacent size');
        // The named AB allowance follows the stock to the adjacent size.
        expect(outside.params.thickness).toBe(7);
        expect(outside.params.options?.fefco0409StockProof).toBe('151010-ab7');
        expect(generateDieline(outside.params).overallSize).toEqual({width:592,height:451});
    });
});
