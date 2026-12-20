import { expect, it } from 'vitest';
import { dielineToDxf } from '../export/dxf';
import { generateDieline } from './index';
import { measuredFivePanelManufactureCases, measuredRscManufactureCases } from './measuredFivePanelAndRsc';

const all = [...measuredFivePanelManufactureCases, ...measuredRscManufactureCases];

it('lists just six distinguishable, named Pacdora Manufacture captures', () => {
    expect(all.map(c => [c.slug, c.templateId, c.dimensionsMm, c.thicknessMm])).toEqual([
        ['five-panel-folder','151011',[300,200,50],1.5],
        ['five-panel-folder','151011',[300,200,50],3],
        ['five-panel-folder','151011',[300,200,50],0.5],
        ['five-panel-folder','151011',[300,200,50],0.46],
        ['shipping-box','200010',[300,200,150],1.5],
        ['shipping-box','200010',[434,214,278],3],
    ]);
    expect(new Set(all.map(c => [c.templateId,c.dimensionsMm.join('x'),c.materialLabel,c.thicknessMm].join(':'))).size).toBe(6);
});

it('returns detached cut, crease and bleed exports for the six exact flat sizes', () => {
    const flat = [[400,527.25],[400,529.5],[400,525.75],[400,525.69],[1044,351],[1340,494]];
    for (const [i, c] of all.entries()) {
        const reference = c.getEvidence();
        expect(reference).toBeDefined();
        if (!reference) throw new Error('missing measured capture');
        expect(reference.overallSize).toEqual({ width: flat[i][0], height: flat[i][1] });
        expect(reference.panels).toEqual([]);
        expect(reference.safePath).toBe('');
        const dxf = dielineToDxf(reference);
        for (const layer of ['CUT','FOLD','BLEED']) expect(dxf).toContain('\n8\n'+layer+'\n');
    }
});

it('does not change the ordinary editor export or expose a 3D panel net', () => {
    const base = { style: 'rsc' as const, construction: 'corrugated' as const, unit: 'mm' as const, length: 434, width: 214, depth: 278, thickness: 3 };
    const ordinary = dielineToDxf(generateDieline(base));
    const ref = measuredRscManufactureCases[1].getEvidence()!;
    expect(dielineToDxf(ref)).not.toBe(ordinary);
    expect(dielineToDxf(generateDieline(base))).toBe(ordinary);
    ref.overallSize.width = 0;
    expect(measuredRscManufactureCases[1].getEvidence()?.overallSize.width).toBe(1340);
});
