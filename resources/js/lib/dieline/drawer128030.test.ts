import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { drawerDetails, drawerMarks } from '@/components/editor/drawerMeasurements';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { bounds, extractPart, generateDieline } from './index';
import { freshDrawerBoxFactoryParams } from './drawerEditorFactory';
import { drawerSleeveGlue } from './styles/drawer';
import { useEditorStore } from '@/store/useEditorStore';
import { drawingForMaterial } from './catalogueMeasurements';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { boxStock } from '../three/boxStock';
import { svgPathToPolylines } from './svgPath';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';

// Pacdora 128030 Manufacture, 250 gsm kraft. See docs/pacdora-reverse-engineering/two-piece-paperboard.md.
const input: BoxParams = { style: 'drawer', unit: 'mm', length: 150, width: 100, depth: 50, thickness: 0.33, construction: 'folding' };
const drawer = freshDrawerBoxFactoryParams(input, 'drawer-box', 'drawer-box', true)!;
const white350 = { ...drawer, thickness: 0.5 };

// DXF runs upward and includes an export margin. Measure from the bottom cut.
function sleeveFoldsFromBottom(dxf: string) {
    const lines = [...dxf.matchAll(/\n8\n(CUT|FOLD)\n10\n[^\n]+\n20\n([^\n]+)\n30\n0\n11\n[^\n]+\n21\n([^\n]+)/g)];
    const bottom = Math.min(...lines.filter(m => m[1] === 'CUT').flatMap(m => [+m[2], +m[3]]));
    return lines.filter(m => m[1] === 'FOLD').map(m => +m[2] - bottom).sort((a, b) => a - b);
}

describe('Drawer 128030 glue allowance', () => {
    it('draws the measured cut and keeps its hinge and detail arrow in step', () => {
        const net = generateDieline(drawer);
        const sleeve = extractPart(net, 'sleeve');
        const glue = sleeve.panels.find(p => p.id === 'sleeve-glue')!;
        const cut = bounds([glue.polygon]);
        expect(cut.width).toBeCloseTo(203.6, 4);
        expect(cut.height).toBeCloseTo(16, 4);
        expect(glue.hinge!.a.y).toBeCloseTo(cut.minY);
        expect(glue.hinge!.b.y).toBeCloseTo(cut.minY);
        expect(drawerDetails(drawer).find(d => d.key === 'drawerGlue')?.value).toBe(16);
        const [mark] = drawerMarks(net, drawer, 'outside', 'drawerGlue', ['drawerGlue']);
        expect(mark.text).toBe('16');
        expect(mark.line!.b.y - mark.line!.a.y).toBeCloseTo(16, 4);
        expect(dielineToSvg(sleeve)).toContain(sleeve.cutPath);
        const dxf = dielineToDxf(sleeve);
        expect(sleeveFoldsFromBottom(dxf)[0]).toBeCloseTo(16, 4);
    });

    it('keeps the earlier sizes and unmeasured variants separate', () => {
        expect(drawerSleeveGlue(input)).toBe(13);
        expect(drawerSleeveGlue({ ...drawer, options: { window: true } })).toBe(13);
        expect(drawerSleeveGlue({ ...drawer, flapSizes: { glue: 12 } })).toBe(13);
        expect(drawerSleeveGlue({ ...drawer, length: drawer.length + 0.01 })).toBe(13);
        expect(drawerSleeveGlue({ ...drawer, thickness: 0.43 })).toBe(13);
        expect(drawerSleeveGlue({ ...white350, width: 101.61 })).toBe(13);
        expect(drawerSleeveGlue({ ...white350, options: { window: true } })).toBe(13);
        expect(drawerSleeveGlue(drawer)).toBe(16);
    });
});

// Pacdora rendered sheet, Manufacture 201.6 × 101.6 × 50.6, White 350 gsm, 2026-12-21.
describe('Drawer 128030 White 350', () => {
    const net = generateDieline(white350);
    const panel = (id: string) => net.panels.find(p => p.id === id)!;
    const piece = (part: string) => bounds(net.panels.filter(p => p.part === part).map(p => p.polygon));

    it('places the tray and its folds on the left, with the sleeve 20 mm away', () => {
        expect(net.overallSize).toEqual({ width: 656.6, height: 426.6 });
        expect(piece('drawer')).toMatchObject({ minX: 0, maxX: 433, minY: 93.6, maxY: 426.6 });
        expect(piece('sleeve')).toMatchObject({ minX: 453, maxX: 656.6, minY: 0, maxY: 327.9 });
        expect(bounds([panel('drawer-base').polygon])).toMatchObject({ minX: 115.7, maxX: 317.3, minY: 209.3, maxY: 310.9 });
        for (const [suffix, y, x] of [['inner', 158.7, 65.1], ['lock', 108.6, 15]] as const) {
            const back = panel('drawer-back-' + suffix).hinge!;
            const left = panel('drawer-left-' + suffix).hinge!;
            expect([back.a.y, back.b.y, left.a.x, left.b.x]).toEqual([y, y, x, x]);
        }
        for (const side of ['outside', 'inside'] as const) {
            const [gap] = drawerMarks(net, white350, side, 'drawerGap', []);
            expect(gap.line!.b.x - gap.line!.a.x).toBeCloseTo(20, 4);
        }
    });

    it('retains the measured sleeve scores and the tapered 16 mm glue tab in the sheet and export', () => {
        const folds = net.panels.filter(p => p.part === 'sleeve' && p.hinge).map(p => p.hinge!);
        expect(folds.map(s => s.a.y).sort((a, b) => a - b)).toEqual([52.1, 155.7, 208.3, 311.9]);
        for (const { a, b } of folds) {
            expect([Math.min(a.x, b.x), Math.max(a.x, b.x), b.y]).toEqual([453, 656.6, a.y]);
        }
        const edge = panel('sleeve-glue').polygon.filter(p => p.y === 327.9).map(p => p.x).sort((a, b) => a - b);
        // 16 × tan(15°), rounded to the local geometry's 0.001 mm precision.
        expect(edge).toEqual([457.287, 652.313]);
        expect(drawerSleeveGlue(white350)).toBe(16);
        expect(dielineToSvg(net)).toContain(net.cutPath);
        const dxf = dielineToDxf(extractPart(net, 'sleeve'));
        expect(sleeveFoldsFromBottom(dxf)).toEqual([16, 119.6, 172.2, 275.8]);
    });
});

// Signed-in 128030 editor, 2026-12-21. The four hinge columns are H2, L2, L1 and H1.
const grades = [
    // stock, caliper, sheet W/H, sleeve H, floor X/Y, long lock X, short lock Y, short inner Y, long inner X
    ['kraft-250g', .33, 656.94, 426.345, 327.39, 115.87, 208.875, 116.93, 309.085, 309.615, 116.07],
    ['kraft-190g', .26, 657.08, 426.24, 327.18, 115.94, 208.70, 116.76, 309.22, 309.63, 116.09],
    ['kraft-350g', .46, 656.68, 426.54, 327.78, 115.74, 209.20, 117.26, 308.82, 309.58, 116.04],
    ['art-200g', .20, 657.2, 426.15, 327, 116, 208.55, 116.6, 309.35, 309.65, 116.1],
    ['art-350g', .32, 656.96, 426.33, 327.36, 115.88, 208.85, 116.92, 309.09, 309.61, 116.08],
    ['white-210g', .27, 657.06, 426.255, 327.21, 115.93, 208.725, 116.77, 309.215, 309.635, 116.08],
    ['white-250g', .35, 656.9, 426.375, 327.45, 115.85, 208.925, 116.95, 309.075, 309.625, 116.05],
    ['white-300g', .42, 656.76, 426.48, 327.66, 115.78, 209.1, 117.12, 308.94, 309.61, 116.03],
    ['white-350g', .50, 656.6, 426.6, 327.9, 115.7, 209.3, 117.3, 308.8, 309.6, 116],
] as const;

describe('Drawer 128030 stock changes at Manufacture dimensions', () => {
    it.for(grades)('%s sheet, sleeve, tray and fold transforms', ([stock, t, width, height, sleeveHeight, x, y, h2, l2, l1, h1]) => {
        const store = useEditorStore.getState();
        const caliper = snapshot.materials.find(m => m.slug === stock)?.thicknessMm;
        expect(boxStock(drawer, stock)).toBe('on');
        expect(caliper).toBe(t);
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: drawer } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawer');
        const params = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(params).toMatchObject({ ...drawer, thickness: t });
        const net = generateDieline(params);
        const panel = (id: string) => net.panels.find(p => p.id === id)!;
        const sleeve = net.panels.filter(p => p.part === 'sleeve');
        const area = bounds(sleeve.map(p => p.polygon));
        expect(net.overallSize).toEqual({ width, height });
        expect(area.width).toBeCloseTo(203.6, 5);
        expect(area.minY).toBe(0);
        expect(area.height).toBe(sleeveHeight);
        const tray = bounds(net.panels.filter(p => p.part === 'drawer').map(p => p.polygon));
        expect(tray.minX).toBe(0);
        expect(area.minX - tray.maxX).toBeCloseTo(20, 5);
        const scores = sleeve.flatMap(p => p.hinge ? [p.hinge.a.y] : []).sort((a, b) => a - b);
        const expected = [52.1, 155.2 + t, 207.3 + 2 * t, 310.4 + 3 * t];
        expect(scores).toHaveLength(4);
        scores.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 5));
        expect(sleeveHeight - scores[3]).toBeCloseTo(16, 5);
        const details = drawerDetails(params).find(d => d.key === 'drawerSleeve')!;
        expect(details.value).toBe(203.6);
        expect(details.children![0].value).toBeCloseTo(103.1 + t, 5);
        expect(details.children![1].value).toBeCloseTo(52.1 + t, 5);
        expect(bounds([panel('drawer-base').polygon])).toMatchObject({ minX: x, minY: y });
        expect(panel('drawer-back-lock').hinge!.a.x).toBe(h2);
        expect(panel('drawer-left-lock').hinge!.a.y).toBe(l2);
        expect(panel('drawer-left-inner').hinge!.a.y).toBe(l1);
        expect(panel('drawer-back-inner').hinge!.a.x).toBe(h1);
        const { b } = panel('drawer-corner-back-left').creases![0];
        expect(Math.hypot(x - b.x, y - b.y)).toBeCloseTo(t === .20 ? 48 : 47, 2);
        const tree = buildFoldTree(net.panels);
        for (const fold of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fold);
            expect([...matrices.values()].every(m => m.elements.every(Number.isFinite))).toBe(true);
        }
    });

    it.each([
        [.33, 108.005, 137.92, 220.925],
        [.42, 108.32, 137.83, 221.15],
    ])('draws the 24 mm corner cut and centred lock perforations at %s mm', (thickness, y, firstX, firstY) => {
        const net = generateDieline({ ...drawer, thickness });
        const floor = bounds([net.panels.find(p => p.id === 'drawer-base')!.polygon]);
        const paths = svgPathToPolylines(net.cutPath);
        const segments = paths.flatMap(({ pts }) => pts.slice(1).map((b, i) => [pts[i], b]));
        expect(segments.some(([a, b]) => [a,b].some(p => p.x === floor.minX && p.y === floor.minY)
            && Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 24) < .001)).toBe(true);
        const scores = net.creasePaths.flatMap(path => svgPathToPolylines(path).map(p => p.pts));
        const longEnds = scores.filter(([a,b]) => a.y === y && b.y === y);
        const shortEnds = scores.filter(([a,b]) => a.x === 15 && b.x === 15);
        expect(longEnds).toHaveLength(2);
        expect(shortEnds).toHaveLength(2);
        for (const [a,b] of longEnds) expect(Math.abs(a.x - b.x)).toBeCloseTo(20, 5);
        for (const [a,b] of shortEnds) expect(Math.abs(a.y - b.y)).toBeCloseTo(10, 5);
        const long = segments.filter(([a,b]) => a.y === y && b.y === y && Math.abs(a.x - b.x) === 2.5);
        const short = segments.filter(([a,b]) => a.x === 15 && b.x === 15 && Math.abs(a.y - b.y) === 2.5);
        expect(long).toHaveLength(32);
        expect(short).toHaveLength(16);
        for (const [lines, axis, first] of [[long, 'x', firstX], [short, 'y', firstY]] as const) {
            const starts = lines.map(([a,b]) => Math.min(a[axis], b[axis])).sort((a,b) => a-b);
            starts.forEach((start, i) => expect(start).toBeCloseTo(first + i * 5, 4));
        }
    });
});
