import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { generateDieline } from './index';
import { catalogueMeasurement } from './catalogueMeasurements';

const params = products.find(p => p.slug === 'sliding-surprise-gift-box')!.params as BoxParams;

function pieceSize(thickness: number, part: string) {
    const panels = generateDieline({ ...params, thickness }).panels.filter(p => p.part === part);
    const xs = panels.flatMap(p => p.polygon.map(q => q.x));
    const ys = panels.flatMap(p => p.polygon.map(q => q.y));
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

describe('Sliding surprise gift box (12802001)', () => {
    // Editor/DB params carry only the variant flag; without it the generic
    // drawer net (242 x 412.5 sleeve, 387 x 313 tray) was shown instead.
    it('editor flag-only params give Pacdora default pieces', () => {
        const editor: BoxParams = {
            style: 'drawer', length: 240, width: 166, depth: 30, thickness: 0.5,
            unit: 'mm', construction: 'folding', options: { slidingSurprise: true },
        };
        const size = (part: string) => {
            const panels = generateDieline(editor).panels.filter(p => p.part === part);
            const xs = panels.flatMap(p => p.polygon.map(q => q.x));
            const ys = panels.flatMap(p => p.polygon.map(q => q.y));
            return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
        };
        expect(size('sleeve')[0]).toBeCloseTo(240.9, 2);
        expect(size('sleeve')[1]).toBeCloseTo(418, 2);
        expect(size('drawer')[0]).toBeCloseTo(423, 2);
        expect(size('drawer')[1]).toBeCloseTo(349, 2);
    });

    // Tray shape from the supplied DXF: ears, gussets, inset strip/tip, radii.
    it('tray has DXF ears, gussets and inset bands', () => {
        const panels = generateDieline({ ...params, thickness: 0.5 }).panels;
        const size = (id: string) => {
            const p = panels.find(q => q.id === id)!;
            const xs = p.polygon.map(q => q.x), ys = p.polygon.map(q => q.y);
            return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
        };
        expect(size('drawer-back-ear-left')[0]).toBeCloseTo(83, 2);
        // Ear bounds run to the strip/tip fold: hinge 27.5 mm (DXF), not 25.5.
        expect(size('drawer-back-ear-left')[1]).toBeCloseTo(27.5, 2);
        expect(size('drawer-front-ear-right')[0]).toBeCloseTo(83, 2);
        expect(panels.filter(p => p.id.startsWith('drawer-corner-'))).toHaveLength(8);
        expect(size('drawer-back-strip')[0]).toBeCloseTo(200.6, 2);
        expect(size('drawer-back-tip')[1]).toBeCloseTo(12, 2);
        expect(size('drawer-left-strip')[1]).toBeCloseTo(126, 2);
        expect(size('drawer-left-tip')[0]).toBeCloseTo(12, 2);
        expect(size('drawer-base')[0]).toBeCloseTo(239, 2);
        expect(size('drawer-base')[1]).toBeCloseTo(166, 2);
    });

    // DXF sheet layout and line totals at the default size: 10 mm spacing,
    // tray centred 34.5 mm against the sleeve, crease 4373.84, cut ~3517.6
    // (DXF arcs sampled as chords). The floor's short edges are bends, so no
    // extra 2 x 166 mm of cut. Geometry bleed stays the DXF's 3 mm.
    it('sheet layout, ear slot and cut/crease totals match the DXF', () => {
        const result = generateDieline({ ...params, thickness: 0.5 });
        expect(result.overallSize.width).toBeCloseTo(673.9, 2);
        expect(result.overallSize.height).toBeCloseTo(418, 2);
        expect(result.bleed).toBe(3);
        const partBox = (part: string) => {
            const pts = result.panels.filter(p => p.part === part).flatMap(p => p.polygon);
            return { minX: Math.min(...pts.map(q => q.x)), maxX: Math.max(...pts.map(q => q.x)), minY: Math.min(...pts.map(q => q.y)) };
        };
        expect(partBox('drawer').minX - partBox('sleeve').maxX).toBeCloseTo(10, 2);
        expect(partBox('drawer').minY).toBeCloseTo(34.5, 2);
        const pathLength = (path: string) => {
            const nums = path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
            let total = 0;
            for (let i = 2; i + 1 < nums.length; i += 2) {
                // M starts a new subpath; its point follows the previous pair.
                total += Math.hypot(nums[i] - nums[i - 2], nums[i + 1] - nums[i - 1]);
            }
            return total;
        };
        const crease = result.creasePaths.reduce((sum, path) => sum + pathLength(path), 0);
        expect(crease).toBeCloseTo(4373.84, 1);
        const cutLength = result.cutPath.split('M').filter(Boolean).reduce((sum, sub) => {
            const nums = sub.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
            const closing = sub.includes('Z') ? Math.hypot(nums[0] - nums[nums.length - 2], nums[1] - nums[nums.length - 1]) : 0;
            return sum + pathLength(sub) + closing;
        }, 0);
        expect(cutLength).toBeCloseTo(3517.6, 0);
        const ear = result.panels.find(p => p.id === 'drawer-front-ear-left')!;
        expect(Math.hypot(ear.hinge!.b.x - ear.hinge!.a.x, ear.hinge!.b.y - ear.hinge!.a.y)).toBeCloseTo(27.5, 2);
        expect(ear.slits).toHaveLength(1);
        expect(Math.hypot(ear.slits![0].b.x - ear.slits![0].a.x, ear.slits![0].b.y - ear.slits![0].a.y)).toBeCloseTo(3, 2);
        // Front ear slot mouth is on the tip-side front edge, 15.5 mm deep:
        // the deepest slot point sits 15.5 mm inside the front edge.
        const ys = ear.polygon.map(q => q.y);
        const slotDepth = Math.max(...ys) - Math.min(...ear.polygon.filter(q => q.x > Math.min(...ear.polygon.map(r => r.x)) + 16 && q.x < Math.min(...ear.polygon.map(r => r.x)) + 22).map(q => q.y));
        expect(slotDepth).toBeCloseTo(15.5, 1);
        const base = result.panels.find(p => p.id === 'drawer-base')!;
        expect(base.bends).toHaveLength(2);
    });

    it('catalogue preset opens on white 350g at 240 x 166 x 30', () => {
        const preset = catalogueMeasurement(params, 'sliding-surprise-gift-box');
        expect(preset?.material).toBe('white-350g');
        expect(preset?.params).toMatchObject({ length: 240, width: 166, depth: 30, thickness: 0.5 });
    });

    // Pacdora material sweep, 2026-12-24, 240 x 166 x 30 mm manufacture dimensions.
    // [thickness, sleeve W, sleeve H, tray W, tray H]
    it.each([
        [0.2, 240.4, 417.7, 423.6, 349.6],
        [0.26, 240.48, 417.76, 423.48, 349.48],
        [0.27, 240.51, 417.77, 423.46, 349.46],
        [0.32, 240.56, 417.82, 423.36, 349.36],
        [0.33, 240.59, 417.83, 423.34, 349.34],
        [0.35, 240.65, 417.85, 423.3, 349.3],
        [0.42, 240.76, 417.92, 423.16, 349.16],
        [0.46, 240.78, 417.96, 423.08, 349.08],
        [0.5, 240.9, 418, 423, 349],
        [0.55, 240.95, 418.05, 422.9, 348.9],
        [1, 242, 418, 422, 348],
        [1.2, 242.6, 420.2, 421.6, 347.6],
        [1.5, 242.5, 423.5, 421, 347],
    ])('matches Pacdora piece sizes at %s mm board', (t, sw, sh, tw, th) => {
        const [sleeveW, sleeveH] = pieceSize(t, 'sleeve');
        const [trayW, trayH] = pieceSize(t, 'drawer');
        expect(sleeveW).toBeCloseTo(sw, 2);
        expect(sleeveH).toBeCloseTo(sh, 2);
        expect(trayW).toBeCloseTo(tw, 2);
        expect(trayH).toBeCloseTo(th, 2);
    });
});
