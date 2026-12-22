import { describe, expect, it } from 'vitest';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { bounds, generateDieline, validateParams } from './index';
import { envelopeDetails } from './constructionFlaps';
import { envelopePanels } from './styles/flat';

// Manufacture, 2026-12-21. See docs/pacdora-reverse-engineering/envelope-245031.md.
// Depth is a legacy validator placeholder. Only the face length and width are drawn.
const factory: BoxParams = {
    style: 'envelope', construction: 'folding', unit: 'mm',
    length: 180.2, width: 110.2, depth: 20, thickness: 0.2,
    flapSizes: { standard: true },
};

describe('245031 Envelope', () => {
    it('preserves the measured sheet across three custom calipers and Kraft 190', () => {
        const initial = generateDieline(factory);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: factory }, material: 'art-custom' });
        for (const thickness of [.2, .3, .4, .26]) {
            // The saved notes identify the three custom calipers but omit their paper family.
            // Art custom is the local picker used to exercise those thicknesses.
            const stock = thickness === .26 ? 'kraft-190g' : 'art-custom';
            store.setMaterial(stock, thickness);
            const { source, material } = useEditorStore.getState().design;
            expect(material).toBe(stock);
            if (source.kind !== 'parametric') throw Error('Expected parametric envelope');
            expect(source.params.thickness).toBeCloseTo(thickness, 5);
            expect(validateParams(source.params)).toEqual([]);
            const result = generateDieline(source.params);
            const outline = bounds(result.panels.map(panel => panel.polygon));
            expect(outline.width).toBeCloseTo(220.20, 2);
            expect(outline.height).toBeCloseTo(265.19, 2);
            expect(result.overallSize.width).toBeCloseTo(220.20, 2);
            expect(result.overallSize.height).toBeCloseTo(265.19, 2);
            expect(result.cutPath).toBe(initial.cutPath);
            expect(result.creasePaths).toEqual(initial.creasePaths);
            expect(dielineToDxf(result)).toBe(dielineToDxf(initial));
            const tree = buildFoldTree(result.panels);
            for (const fold of [0, .5, 1]) {
                for (const m of panelMatrices(tree, fold).values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            }
        }
    });

    it('measures the four face scores and the rounded tip from the demo geometry', () => {
        const net = generateDieline(factory);
        // The demo's first face starts at (20,54.780324883577066).
        // Subtract the seal arc minimum of -0.009386880120375 from all y coordinates.
        const raw = bounds(envelopePanels(factory).map(panel => panel.polygon));
        expect(-raw.minY).toBeCloseTo(54.78971176369744, 8);
        expect(raw.height).toBeCloseTo(265.1897117636974, 8);
        // buildDielineResult normalizes every coordinate to 0.001 mm.
        expect(net.overallSize.height).toBeCloseTo(raw.height, 3);
        const lines = net.creasePaths.map(path => path.match(/-?[\d.]+/g)!.map(Number));
        expect(lines).toHaveLength(4);
        const canonical = ([x, y, endX, endY]: number[]) =>
            [Math.min(x, endX), Math.min(y, endY), Math.max(x, endX), Math.max(y, endY)];
        expect(lines.map(canonical)).toEqual(expect.arrayContaining([
            [20, 54.79, 200.2, 54.79],
            [20, 164.99, 200.2, 164.99],
            [20, 54.79, 20, 164.99],
            [200.2, 54.79, 200.2, 164.99],
        ]));
        const bottom = net.panels.find(panel => panel.id === 'bottom')!;
        expect(bounds([bottom.polygon]).height).toBeCloseTo(100.2, 6);
        expect(bottom.polygon[1].x).toBeCloseTo(21, 6);
        expect(bottom.polygon[1].y - bottom.polygon[0].y).toBeCloseTo(5, 6);
    });

    it('keeps the old proportional flaps for saved, resized and windowed designs', () => {
        for (const params of [
            { ...factory, flapSizes: undefined },
            { ...factory, options: { window: true } },
            { ...factory, length: 185 },
            { ...factory, width: 111 },
        ]) {
            expect(envelopeDetails(params).glue.value).toBeCloseTo(params.length * .12);
            expect(envelopeDetails(params).backDepth.value).toBeCloseTo(params.width * .92);
        }
    });

    it('applies edited flap controls and restores the catalogue outline on reset', () => {
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: factory }, material: 'art-200g' });
        const current = () => {
            const { source } = useEditorStore.getState().design;
            if (source.kind !== 'parametric') throw Error('Expected parametric envelope');
            return generateDieline(source.params);
        };
        const initial = current();
        store.setFlapSize('glue', 18);
        store.setFlapSize('backDepth', 97);
        store.setFlapSize('sealDepth', 50);
        const edited = current();
        expect(edited.overallSize.width).toBeCloseTo(216.2, 4);
        expect(edited.overallSize.height).toBeCloseTo(257.2, 4);
        store.resetFlapSizes();
        expect(current()).toEqual(initial);
    });
});
