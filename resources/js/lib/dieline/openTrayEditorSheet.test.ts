import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';
import { withFreshManufactureProduct } from './measuredManufactureCases';
import { openTrayManufactureProof } from './measuredOpenTrayCase';
import { freshOpenTrayFactoryParams, measuredOpenTrayEditorSheet } from './openTrayEditorSheet';
import { svgPathToPolylines } from './svgPath';

const input: BoxParams = { style:'tray',construction:'folding',unit:'mm',length:306,width:201,depth:51.5,thickness:5 };
const fresh = (params: BoxParams) => withFreshManufactureProduct({kind:'parametric',params},'tray',{id:1,slug:'tray'},true);

describe('Open Tray 120090 live editor references', () => {
    it.each([['corrugated-e',1.5,814,'M148 251 L148 53'],['corrugated-b',3,810,'M144 249.5 L144 54.5']] as const)('verifies the captured %s cut extents and creases', (material, thickness, width, fold) => {
        const p = {...input,thickness};
        const sheet = measuredOpenTrayEditorSheet(fresh(p),material,generateDieline(p),'tray',false)!;
        expect(sheet.overallSize).toEqual({width,height:304});
        expect(sheet.creasePaths).toHaveLength(14);
        expect(sheet.creasePaths).toContain(fold);
        expect(Math.max(...svgPathToPolylines(sheet.cutPath).flatMap(poly=>poly.pts.map(p=>p.x)))).toBe(width);
    });

    it('only chooses the fresh catalogue factory preset on the identified tray route', () => {
        const old = {...input,length:180,width:120,depth:45,thickness:.5};
        expect(freshOpenTrayFactoryParams(old,'tray','tray',true)).toEqual({...input,thickness:1,measuredPaperPreset:true});
        expect(freshOpenTrayFactoryParams(old,'tray','tray',false)).toBeUndefined();
        expect(freshOpenTrayFactoryParams(old,null,'tray',true)).toBeUndefined();
    });

    it('selects the exact A cut and crease geometry without borrowing N bleed or mutating 3D panels', () => {
        const ordinary = generateDieline(input);
        const a = measuredOpenTrayEditorSheet(fresh(input),'corrugated-a',ordinary,'tray',false)!;
        expect(a.overallSize).toEqual({width:804,height:304});
        expect(a.panels).toBe(ordinary.panels);
        expect(a.creasePaths).toHaveLength(14);
        expect(a.creasePaths).toContain('M249 51.5 L555 51.5');
        expect(a.creasePaths).toContain('M138 247.5 L138 56.5');
        const points = svgPathToPolylines(a.cutPath).flatMap(({pts})=>pts);
        expect([Math.min(...points.map(p=>p.x)),Math.max(...points.map(p=>p.x)),Math.min(...points.map(p=>p.y)),Math.max(...points.map(p=>p.y))]).toEqual([0,804,0,304]);
        expect(a.bleedPath).toBe('');
    });

    it('retains the independent N reference and never rewrites saved or unverified sheets', () => {
        const n = {...input,thickness:1};
        const evidence = openTrayManufactureProof.getEvidence();
        const live = measuredOpenTrayEditorSheet(fresh(n),'corrugated-n',generateDieline(n),'tray',false)!;
        expect(live.cutPath).toBe(evidence.cutPath);
        expect(live.creasePaths).toEqual(evidence.creasePaths);
        const ordinary = generateDieline(input);
        expect(measuredOpenTrayEditorSheet(fresh(input),'corrugated-a',ordinary,'tray',true)).toBeUndefined();
        expect(measuredOpenTrayEditorSheet(fresh(input),'corrugated-custom',ordinary,'tray',false)).toBeUndefined();
        expect(measuredOpenTrayEditorSheet(fresh({...input,width:201.1}),'corrugated-a',ordinary,'tray',false)).toBeUndefined();
        expect(measuredOpenTrayEditorSheet(fresh({...input,flapSizes:{trayRim:3}}),'corrugated-a',ordinary,'tray',false)).toBeUndefined();
    });
});
