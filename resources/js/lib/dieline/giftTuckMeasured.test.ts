import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { BoxParams } from '@/types/design';
import normals from '@/fixtures/dielines/gift-tuck-normals-20261221.json';
import { generateDieline } from './index';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { svgPathToPolylines } from './svgPath';
import { bounds } from './geometry';
import tongue from './reference/tuck-tongue-inserts.json';
import roof from './reference/tuck-roof-type.json';
import lid from './reference/tuck-lid.json';
import buckles from './reference/tuck-bottom-buckles.json';
import automatic from './reference/tuck-auto-lock-bottom.json';

const refs = { 'tuck-tongue-inserts': tongue, 'tuck-roof-type': roof, 'tuck-lid': lid,
    'tuck-bottom-buckles': buckles, 'tuck-auto-lock-bottom': automatic };
function fresh(style: keyof typeof refs, thickness: number): BoxParams {
    const { length, width, height } = refs[style];
    return { style, length, width, depth: height, thickness, unit: 'mm', flapSizes: { standard: true },
        construction: style === 'tuck-tongue-inserts' ? 'corrugated' : 'folding' };
}
for (const style of Object.keys(refs) as (keyof typeof refs)[]) {
    const raw = refs[style];
    const sheet = generateDieline(fresh(style, raw === tongue ? 1.5 : .5));
    it(style + ' reproduces the archived cut, crease and bleed vertices', () => {
        for (const [path, runs] of [[sheet.cutPath, raw.cuts], [sheet.creasePaths.join(' '), raw.folds],
            [sheet.bleedPath, raw.bleeds]] as const) {
            const lines = svgPathToPolylines(path);
            expect(lines.length).toBe(runs.length);
            let error = 0;
            runs.forEach((ids, i) => {
                expect(lines[i].pts).toHaveLength(ids.length);
                ids.forEach((id, j) => {
                    const pt = lines[i].pts[j], [x, y] = raw.points[id];
                    error = Math.max(error, Math.hypot(pt.x - (x - 30), pt.y - (raw.top - y)));
                });
            });
            expect(error).toBeLessThan(.000001);
        }
    });
    it(style + ' follows a connected hinge tree and checks paired closed normals where available', () => {
        const roots = buildFoldTree(sheet.panels);
        expect(roots).toHaveLength(1);
        for (const progress of [0, .5, 1]) {
            const matrices = panelMatrices(roots, progress);
            expect(matrices.size).toBe(raw.panels.length);
            for (const [name, matrix] of matrices) {
                expect(matrix.elements.every(Number.isFinite)).toBe(true);
                const normal = new Vector3(0, 1, 0).transformDirection(matrix);
                if (progress === 0) expect(normal.y).toBeCloseTo(1, 6);
                if (progress === 1 && style in normals) {
                    const expected = normals[style as keyof typeof normals] as Record<string, number[]>;
                    expect(normal.distanceTo(new Vector3(...expected[name])), name).toBeLessThan(.00001);
                }
            }
        }
    });
}

const observations = [
    ['tuck-lid', .8, 417.4, 316.2], ['tuck-lid', 1, 417.4, 316], ['tuck-lid', 1.5, 417.4, 315.5], ['tuck-lid', 3, 417.4, 314],
    ['tuck-roof-type', .8, 377.4, 297.26], ['tuck-roof-type', 1.2, 377.4, 298.06], ['tuck-roof-type', 1.5, 377.4, 298.66],
    ['tuck-roof-type', 2, 377.4, 299.66], ['tuck-roof-type', 2.5, 377.4, 300.66], ['tuck-roof-type', 3, 377.4, 301.66],
    ['tuck-bottom-buckles', .8, 666.4, 434.6], ['tuck-bottom-buckles', 1, 666.4, 434.6],
    ['tuck-bottom-buckles', 2, 666.4, 434.6], ['tuck-bottom-buckles', 3, 666.4, 434.6],
    ['tuck-tongue-inserts', 1.1, 878.7, 290.5], ['tuck-tongue-inserts', 2, 880.5, 291],
] as const;
it.for(observations)('%s %s mm matches measured sheet bounds and fixed creases', ([style, t, w, h]) => {
    const sheet = generateDieline(fresh(style, t));
    const cut = bounds(svgPathToPolylines(sheet.cutPath).map(line => line.pts));
    for (const size of [sheet.overallSize, cut]) {
        expect(size.width).toBeCloseTo(w, 2);
        expect(size.height).toBeCloseTo(h, 2);
    }
    const folds = svgPathToPolylines(sheet.creasePaths.join(' ')).map(line => line.pts);
    const levels = (axis: 'x' | 'y') => folds.filter(([a,b]) => a[axis] === b[axis]).map(([a]) => a[axis]);
    if (style === 'tuck-lid') expect(levels('x')).toEqual([16,136.6,217.2,337.8]);
    if (style === 'tuck-roof-type') {
        for (const y of [30.3, h - 206.9, h - 46.3]) expect(levels('y').some(q => Math.abs(q-y) < .005)).toBe(true);
    }
    if (style === 'tuck-tongue-inserts') expect(levels('y')).toEqual(expect.arrayContaining([50,51,203.5]));
});

// 110900 named grades, signed-in editor. The body and lid scores move separately.
// t, sheet height, back hinge, front hinge, dust start, dust y, dust end, tuck x.
it.each([
    [.2,316.7,95.3,95.3,136.6,95.3,217.1,217.2],
    [.26,316.6,95.2,95.2,136.6,95.2,217.05,217.2],
    [.27,316.6,95.2,95.2,136.6,95.2,217.05,217.2],
    [.32,316.5,95.1,95.1,136.6,95.1,217,217.2],
    [.33,316.5,95.1,95.1,136.6,95.1,217,217.2],
    [.35,316.5,95.1,95.45,137.33284,95.8,217,217.9],
    [.42,316.35,94.95,95.37,137.50511,95.79,216.95,218.04],
    [.46,316.3,94.9,95.36,137.58523,95.82,216.9,218.12],
    [.5,316.25,94.85,95.35,137.66533,95.85,216.9,218.2],
    [.55,316.45,95.05,95.6,137.59641,96.15,216.65,218.3],
    [1,316,94.6,95.6,138.46332,96.6,216.2,219.2],
    [1.2,315.8,94.4,95.6,138.86394,96.8,216,219.6],
    [1.5,315.5,94.1,95.6,139.39499,97.1,215.7,220.2],
    [3,314,92.6,94.6,141.83607,96.6,214.2,221.2],
])('110900 lid and dust scores for %s mm', (t,h,back,front,x,y,end,tuck)=>{
    const sheet=generateDieline(fresh('tuck-lid',t));
    const cut = bounds(svgPathToPolylines(sheet.cutPath).map(line => line.pts));
    expect(cut.width).toBeCloseTo(t>=1 ? 417.4 : 417.9);
    expect(cut.height).toBeCloseTo(h);
    expect(sheet.overallSize.height).toBeCloseTo(h);
    const fold=(id:string)=>sheet.panels.find(p=>p.id===id)!.hinge!;
    expect(fold('Back lid').a.y).toBeCloseTo(back);
    expect(fold('Front lid').a.y).toBeCloseTo(front);
    expect(fold('Left dust').a.x).toBeCloseTo(x);
    expect(fold('Left dust').a.y).toBeCloseTo(y);
    expect(fold('Left dust').b.x).toBeCloseTo(end);
    expect(fold('Tuck').a.x).toBeCloseTo(tuck);
    expect(sheet.bleed).toBe(t>=1?5:3);
    expect(sheet.bleedPath).not.toMatch(/NaN|Infinity/);
    const tree=buildFoldTree(sheet.panels);
    for(const p of [0,.5,1]) expect(panelMatrices(tree,p).size).toBe(16);
});

// Named stock reference measurements from the Manufacture editor 21 December.
it.each([
    [.20,296.06,125.37344,70.28718,878.33,291.37,347.33993],
    [.26,296.18,125.40035,70.31086,878.43,291.33,347.37854],
    [.27,296.20,125.40035,70.33086,878.45,291.32,347.38419],
    [.32,296.30,125.40035,70.43086,878.53,291.29,347.40966],
    [.33,296.32,125.40035,70.45086,878.55,291.28,347.41425],
    [.35,296.36,125.40035,70.49086,878.58,291.27,347.42295],
    [.42,296.50,125.42725,70.53455,878.20,291.22,347.69397],
    [.46,296.58,125.42725,70.61455,878.27,291.19,347.72062],
    [.50,296.66,125.42725,70.69455,878.33,291.17,347.74536],
    [.55,296.76,125.45416,70.69824,878.42,291.13,347.77388],
    [1,297.66,125.03487,71.3093,878.5,290.5,348.41421],
    [1.2,298.06,125.06178,71.61299,878.9,290.5,348.41421],
    [1.5,298.66,125.11559,72.02036,879.5,291,348.41421],
    [3,301.66,125.38464,74.05724,882,291,348.5],
])('Roof and tongue measurements at %s mm', (t,roofHeight,tipX,tipY,w,h,shoulder)=>{
    const a=generateDieline(fresh('tuck-roof-type',t));
    const b=generateDieline(fresh('tuck-tongue-inserts',t));
    for(const [sheet,width,height] of [[a,t>=1?377.4:377.9,roofHeight],[b,w,h]] as const){
        const cut=bounds(svgPathToPolylines(sheet.cutPath).map(l=>l.pts));
        for(const size of [sheet.overallSize,cut]) {
            expect(size.width).toBeCloseTo(width,2);
            expect(size.height).toBeCloseTo(height,2);
        }
        expect(sheet.bleedPath).not.toMatch(/NaN|Infinity/);
        const tree=buildFoldTree(sheet.panels);
        for(const p of [0,.5,1]) expect(panelMatrices(tree,p).size).toBe(sheet.panels.length);
    }
    const tip=svgPathToPolylines(a.creasePaths[10])[0].pts[1];
    expect(tip.x).toBeCloseTo(tipX,4);
    expect(tip.y).toBeCloseTo(tipY,4);
    expect(a.bleed).toBe(t>=1?5:3);
    expect(b.bleed).toBe(5);
    expect(svgPathToPolylines(b.creasePaths[9])[0].pts[0].x).toBeCloseTo(shoulder,4);
});
it('C and BE at 4 mm use the 110810 wide tongue and shorter gusset',()=>{
    const sheet=generateDieline(fresh('tuck-tongue-inserts',4));
    expect(sheet.overallSize.width).toBeCloseTo(883);
    expect(sheet.overallSize.height).toBeCloseTo(290.5);
    expect(svgPathToPolylines(sheet.creasePaths[18])[0].pts).toEqual([{x:753,y:48},{x:861,y:48}]);
});

it.each([
    [.2,486.2,444.158579],[.26,486.17,444.116152],[.27,486.165,444.109081],
    [.32,486.14,444.073726],[.33,486.135,444.066655],[.35,486.125,444.052513],
    [.42,486.09,444.003015],[.46,486.07,443.974731],[.5,486.05,443.946447],
    [.55,486.025,0],[1,485.8,0],[1.2,485.8,0],[1.5,485.3,0],[3,484.3,0],
])('111070 buckle and supported 111080 lock endpoints for %s mm',(t,tip,height)=>{
    const d=generateDieline(fresh('tuck-bottom-buckles',t));
    expect(d.overallSize.width).toBeCloseTo(t>=1?666.4:666.9);
    expect(d.overallSize.height).toBeCloseTo(434.6);
    expect(svgPathToPolylines(d.cutPath).flatMap(l=>l.pts)).toContainEqual({x:tip,y:410.6});
    expect(d.bleed).toBe(t>=1?5:3);
    if(height){
        const a=generateDieline(fresh('tuck-auto-lock-bottom',t));
        expect(a.overallSize.height).toBeCloseTo(height,3); // Panel bounds are on the 0.001 mm grid.
        expect(bounds(svgPathToPolylines(a.cutPath).map(l=>l.pts)).height).toBeCloseTo(height,4);
        expect(svgPathToPolylines(a.creasePaths[8])[0].pts[1].x).toBeCloseTo(609.2-height,4);
        expect(a.bleed).toBe(3);
    }
});
