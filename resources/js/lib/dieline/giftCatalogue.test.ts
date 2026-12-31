import { drawingForMaterial } from './catalogueMeasurements';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';
import { flapFields, flapGroups, resetFlaps } from './flaps';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { buildPrintPdf } from '../export/pdf';

const presets: BoxParams[] = [
    ['buckle-lock-mailer',150,132,82,1.5,'corrugated'],
    ['sleeve-mailer',300,200,60,.5,'folding'],
    ['rigid-half-center-open',130,100,45,2,'rigid'],
    ['tree-holiday',180,200,60,.5,'folding'],
    ['tuck-round-lock',230,10,310,.5,'folding'],
    ['flip-top-renovate',150,60,60,.5,'folding'],
    ['tuck-lid-110090',164,164,270,.5,'folding'],
    ['flower-lid-base',100.6,100.6,100.6,.5,'folding'],
].map(([style,length,width,depth,thickness,construction]) => ({
    style,length,width,depth,thickness,construction,unit:'mm',
    ...(construction==='rigid' ? { rigid:{boardThickness:2,turnIn:15} } : {}),
} as BoxParams));

it('156410 manufacture E-flute overlays the original Pacdora export', {timeout:60000}, () => {
    const sheet = generateDieline(presets[0]);
    expect(sheet.overallSize).toEqual({width:495,height:539});
    expect(sheet.creasePaths).toHaveLength(19);
    const source = readFileSync('resources/js/fixtures/dielines/pacdora-156410/manufacture-150x132x82-e-flute-1.5mm.dxf','utf8');
    const dxf = dielineToDxf(sheet);
    expect(compareDielineDxf(source,dxf,.02).layers).toMatchObject({ cut: { status: 'sampled match' }, crease: { status: 'sampled match' } });
    // The bleed is our own offset of the cut at every size, a little off Pacdora's at the rounds.
    expect(compareDielineDxf(source,dxf,.1).layers).toMatchObject({ bleed: { status: 'sampled match' } });
});

for (const p of presets) it(p.style+' retains settings and produces finite print files', {timeout:60000}, async () => {
    const before = JSON.stringify(p);
    const sheet = generateDieline(p);
    const fields = flapFields(p);
    console.log(p.style, sheet.overallSize,flapGroups(p).map(g=>g.size));
    for (const group of flapGroups(p)) {
        for(const key of [group.size,...group.more.map(m=>m.key)]) {
            if (!key) continue;
            const f=fields[key];
            expect(f,key).toBeDefined();
            expect(f.value,key).toBeGreaterThanOrEqual(f.min);
            expect(f.value,key).toBeLessThanOrEqual(f.max);
        }
    }
    for(const scale of [1,1.125,1.25]) {
        const result=generateDieline({...p,length:p.length*scale,width:p.width*scale,depth:p.depth*scale});
        expect(result.cutPath.length).toBeGreaterThan(10);
        expect(dielineToSvg(result)).not.toMatch(/NaN|Infinity/);
        expect(dielineToDxf(result)).not.toMatch(/NaN|Infinity/);
    }
    const pdf=await buildPrintPdf([{name:p.style,result:sheet,artwork:null}],{title:p.style,params:p});
    expect(String.fromCharCode(...pdf.slice(0,4))).toBe('%PDF');
    expect(JSON.stringify(p)).toBe(before);
});

it('156410 keeps the bleed choice, removes the bleed at 0 and resets to the catalogue tooling',{timeout:30000},()=>{
    const p={...presets[0], flapSizes:{bleed:0}};
    const sheet=generateDieline(p);
    expect(sheet.overallSize).toEqual({width:495,height:539});
    expect(sheet.bleedPath).toBe('');
    expect(flapGroups(p).map(g=>g.key)).toEqual(['bleed']);
    expect(generateDieline({...p,flapSizes:resetFlaps(p)}).cutPath).toEqual(generateDieline(presets[0]).cutPath);
});

it('156410 changes tooling with grade and thickness, and restores E-flute', {timeout:60000}, () => {
    const base = presets[0];
    const e = generateDieline(drawingForMaterial(base,'corrugated-e'));
    for (const [stock, thickness, file, width, height] of [
        ['white-350g',.5,'white-350g',487,538],
        ['corrugated-e',2,'e-2mm',494,537],
    ] as const) {
        const sheet = generateDieline(drawingForMaterial({...base,thickness},stock));
        expect(sheet.overallSize).toEqual({width,height});
        expect(sheet.creasePaths).not.toEqual(e.creasePaths);
        const source = readFileSync('resources/js/fixtures/dielines/pacdora-156410/'+file+'.dxf','utf8');
        expect(compareDielineDxf(source,dielineToDxf(sheet),.02).layers).toMatchObject({
            cut:{status:'sampled match'}, crease:{status:'sampled match'}, bleed:{status:'sampled match'},
        });
    }
    expect(generateDieline(drawingForMaterial(base,'corrugated-e')).cutPath).toEqual(e.cutPath);
    expect(generateDieline(drawingForMaterial({...base,thickness:.5},'kraft-350g')).cutPath)
        .not.toEqual(generateDieline(drawingForMaterial({...base,thickness:.5},'white-350g')).cutPath);
});
