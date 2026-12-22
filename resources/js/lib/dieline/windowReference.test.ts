import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds, signedArea } from './geometry';
import { generateDieline } from './index';
import { windowReferencePanels } from './styles/windowReference';

const tray: BoxParams = {
    style: 'reverse-tuck', construction: 'folding', unit: 'mm', thickness: .5,
    length: 120.6, width: 120.6, depth: 301.1, options: { window: true, doubleTray: true },
};
const hang: BoxParams = { ...tray, width: 60.6, depth: 161.1, options: { window: true, hangTab: true } };
const current: BoxParams = { ...hang, length: 80, width: 70, depth: 110 };

describe('Pacdora 100242 and 100025 reference drawings at 0.50 mm', () => {
    it('cuts a wraparound opening with two front rails and interrupts the lip fold at the slot', () => {
        const d = generateDieline({ ...tray, flapSizes: { standard: true } });
        expect(d.overallSize).toEqual({ width: 497.9, height: 537.5 });
        const panel = (id: string) => d.panels.find(p => p.id === id)!;
        expect(d.panels).toHaveLength(19);
        expect(bounds([panel('front').polygon]).maxY).toBe(190.15);
        expect(bounds([panel('front-bottom').polygon]).minY).toBe(391.15);
        expect(panel('side-1').polygon).toContainEqual({ x: 196.9, y: 202.15 });
        expect(panel('side-2').polygon).toContainEqual({ x: 438.1, y: 379.15 });
        expect(d.creasePaths).toEqual(expect.arrayContaining([
            'M137.665 140.6 L277.95 140.6', 'M357.05 140.6 L497.9 140.6',
            'M377.8 391.15 L377.8 441', 'M35.5 20 L117.1 20',
        ]));
        expect(bounds([panel('bottom-front').polygon]).height).toBeCloseTo(96.3, 5);
        expect(bounds([panel('glue').polygon]).width).toBe(16);
    });

    it('cuts the display hole and mirrored hanger holes in the older hanging demo', () => {
        const d = generateDieline(hang);
        expect(d.overallSize).toEqual({ width: 377.9, height: 324.95 });
        expect(d.panels).toHaveLength(16);
        const hole = (id: string) => bounds(d.panels.find(p => p.id === id)!.holes!);
        expect(hole('front')).toMatchObject({ minX: 46.15, maxX: 106.45, minY: 130.275, maxY: 210.825 });
        expect(hole('hang-tab').maxY + hole('hang-face').minY).toBeCloseTo(100, 5);
        expect(hole('hang-tab').minY + hole('hang-face').maxY).toBeCloseTo(100, 5);
        expect(d.creasePaths).toContain('M207.2 50 L307.8 50');
    });

    it.each([tray, hang, current])('keeps the panel tree connected and alternate calipers and custom flaps outside the fixture', p => {
        const d = generateDieline(p);
        expect(d.panels.filter(f => !f.parentId)).toHaveLength(1);
        for (const f of d.panels) {
            expect(signedArea(f.polygon)).toBeGreaterThan(0);
            if (f.parentId) expect(d.panels.some(parent => parent.id === f.parentId)).toBe(true);
        }
        expect(d.cutPath + d.bleedPath + d.safePath).not.toMatch(/NaN|Infinity/);
        expect(windowReferencePanels({ ...p, thickness: .42 })).toBeUndefined();
        expect(windowReferencePanels({ ...p, flapSizes: { standard: true, glue: 14 } })).toBeUndefined();
    });

    it('uses the live 100025 White 350 Manufacture drawing at 80 × 70 × 110', () => {
        const d = generateDieline(current);
        expect(d.overallSize).toEqual({ width: 315.5, height: 281.25 });
        expect(d.panels).toHaveLength(16);
        const panel = (id: string) => d.panels.find(f => f.id === id)!;
        expect(bounds(panel('front').holes!)).toMatchObject({ minX: 36, maxX: 76, minY: 117.5, maxY: 172.5 });
        expect(bounds(panel('hang-face').holes!)).toMatchObject({ minX: 191, maxX: 221, minY: 60, maxY: 69 });
        expect(bounds(panel('hang-tab').holes!)).toMatchObject({ minX: 191, maxX: 221, minY: 31, maxY: 40 });
        expect(bounds([panel('glue').polygon]).width).toBe(16);
        expect(d.creasePaths).toHaveLength(15);
        expect(d.cutPath).toMatch(/(?:165 90 L166 90|166 90 L165 90)/);
        expect(d.cutPath).toMatch(/(?:246 90 L247 90|247 90 L246 90)/);
        expect(d.creasePaths).toEqual(expect.arrayContaining([
            'M16 90 L16 199.5', 'M246.25 199.5 L315.5 199.5', 'M174 268.25 L238 268.25',
            'M96.25 90 L165.5 90', 'M246.5 90 L315.5 90', 'M24 21.25 L88 21.25',
            'M16 89.5 L96 89.5', 'M166 90 L246 90', 'M168 10 L244 10', 'M176 50 L236 50',
            'M96 89.75 L96 199.5', 'M166 90 L166 199.75', 'M246 90 L246 199.75',
            'M96.5 199.5 L165.75 199.5', 'M166 200 L246 200',
        ]));
        expect(generateDieline({ ...current, flapSizes: { standard: true } }).cutPath).toBe(d.cutPath);
        expect(windowReferencePanels({ ...current, depth: 111 })).toBeUndefined();
    });

    it('keeps the double-tray closure when the stock changes on a fresh catalogue box', () => {
        const p = { ...tray, thickness: 1.5 };
        const d = generateDieline({ ...p, flapSizes: { standard: true } });
        expect(d.cutPath).toEqual(generateDieline(p).cutPath);
        expect(d.panels.some(f => f.id === 'bottom-back-hook')).toBe(true);
    });
});

// Pacdora 100242, live Manufacture drawing, 2026-12-21. Caliper, height,
// left lid Y, side score Y, left dust X, upper window Y.
it.each([
    [.20, 537.8, 140.4, 140.4, 136.6, 190.45],
    [.26, 537.74, 140.34, 140.34, 136.6, 190.39],
    [.27, 537.73, 140.33, 140.33, 136.6, 190.38],
    [.32, 537.68, 140.28, 140.28, 136.6, 190.33],
    [.33, 537.67, 140.27, 140.27, 136.6, 190.32],
    [.35, 537.65, 140.25, 140.6, 137.332843, 190.3],
    [.42, 537.58, 140.18, 140.6, 137.505106, 190.23],
    [.46, 537.54, 140.14, 140.6, 137.585227, 190.19],
    [.50, 537.5, 140.1, 140.6, 137.665331, 190.15],
    [.55, 537.45, 140.05, 140.6, 137.59641, 190.1],
])('100242 standard window drawing on %s mm', (thickness, height, lid, side, dust, top) => {
    const d = generateDieline({ ...tray, thickness, flapSizes: { standard: true } });
    expect(d.overallSize).toEqual({ width: 497.9, height });
    expect(d.panels).toHaveLength(19);
    const face = (id: string) => d.panels.find(p => p.id === id)!;
    expect(face('top-lid').hinge!.a.y).toBeCloseTo(lid, 5);
    expect(face('top-dust-1').hinge!.a.x).toBeCloseTo(dust, 3);
    expect(face('top-dust-1').hinge!.a.y).toBeCloseTo(side, 5);
    expect(bounds([face('front').polygon]).maxY).toBeCloseTo(top, 5);
    expect(bounds([face('front-bottom').polygon]).minY).toBeCloseTo(top + 201, 5);
    const seam = face('glue').polygon.filter(p => p.x === 0);
    expect(Math.max(...seam.map(p => p.y))).toBeCloseTo(420.715558 + height - 537.5, 3);
    expect(d.bleedPath).toContain('L500.9 ');
    expect(d.bleedPath).toContain('L370.8 ' + Number((height + 3).toFixed(3)));
    expect(d.cutPath + d.bleedPath).not.toMatch(/NaN|Infinity/);
});

// 100025 live SVG, 2026-12-21. Thickness, cut width/height, top and bottom
// tuck scores, start of the dust score and hanger clearance cut.
it.each([
    [.2, 315.5, 282.3, 20.5, 269.3, 96.1, 165.6],
    [.26, 315.5, 282.09, 20.65, 269.09, 96.13, 165.48],
    [.27, 315.5, 282.055, 20.675, 269.055, 96.135, 165.46],
    [.32, 315.5, 281.88, 20.8, 268.88, 96.16, 165.36],
    [.33, 315.5, 281.845, 20.825, 268.845, 96.165, 165.34],
    [.35, 315.5, 281.775, 20.875, 268.775, 96.175, 165.3],
    [.42, 315.5, 281.53, 21.05, 268.53, 96.21, 165.16],
    [.46, 315.5, 281.39, 21.15, 268.39, 96.23, 165.08],
    [.5, 315.5, 281.25, 21.25, 268.25, 96.25, 165],
    [.55, 315.5, 281.075, 21.375, 268.075, 96.275, 164.9],
    [1, 315, 279.5, 22.5, 266.5, 96.5, 164],
    [1.2, 315, 278.8, 23, 265.8, 96.6, 163.6],
    [1.5, 315, 277.75, 23.75, 264.75, 96.75, 163],
])('100025 hanger on %s mm', (thickness, width, height, top, bottom, dustX, cutX) => {
    const d = generateDieline({ ...current, thickness, flapSizes: { standard: true } });
    const face = (id: string) => d.panels.find(p => p.id === id)!;
    expect(d.overallSize).toEqual({ width, height });
    expect(d.panels).toHaveLength(16);
    expect(d.creasePaths).toHaveLength(15);
    expect(d.creasePaths).toContain('M24 ' + top + ' L88 ' + top);
    expect(d.creasePaths).toContain('M174 ' + bottom + ' L238 ' + bottom);
    expect(d.creasePaths).toContain('M' + dustX + ' 90 L' + (166 - thickness) + ' 90');
    expect(d.cutPath.includes(cutX + ' 90 L166 90') || d.cutPath.includes('166 90 L' + cutX + ' 90')).toBe(true);
    expect(bounds(face('front').holes!)).toMatchObject({ minX: 36, minY: 117.5, width: 40, height: 55 });
    expect(bounds(face('hang-face').holes!)).toMatchObject({ width: 30, height: 9 });
    expect(d.bleedPath).not.toMatch(/NaN|Infinity/);
    if (thickness >= 1) {
        expect(d.bleed).toBe(5);
        expect(d.bleedPath).toContain('L320 ');
        expect(d.bleedPath).toContain(' -5 ');
    }
});

// The N-flute measurements are from the signed-in editor for 100242,
// 2026-12-21, Manufacture, same dimensions/stock-change flow as above.
it('keeps the double tray, shortened outer wall and independent slot on N-flute', () => {
    const d = generateDieline({ ...tray, thickness: 1, flapSizes: { standard: true } });
    expect(d.overallSize).toEqual({ width: 497.4, height: 537 });
    expect(d.panels).toHaveLength(19);
    const panel = (id: string) => d.panels.find(p => p.id === id)!;
    expect(d.creasePaths).toEqual(expect.arrayContaining([
        'M16 139.6 L136.6 139.6', 'M35 20 L117.6 20',
        'M138.463 140.6 L277.7 140.6', 'M357.3 140.6 L497.4 140.6',
        'M377.8 390.65 L377.8 440.5', 'M378.2 440.7 L497.4 440.7',
    ]));
    expect(panel('top-dust-1').polygon).toContainEqual({ x: 138.866, y: 140.151 });
    expect(panel('top-dust-2').polygon).toContainEqual({ x: 492.4, y: 104.6 });
    expect(panel('top-pin-left').polygon).toContainEqual({ x: 35.026, y: 18 });
    expect(panel('bottom-front').polygon).toContainEqual({ x: 370.375, y: 447.418 });
    expect(panel('side-1').polygon).toContainEqual({ x: 196.9, y: 201.65 });
    expect(panel('side-2').polygon).toContainEqual({ x: 438.1, y: 378.65 });
    expect(panel('glue').polygon).toContainEqual({ x: 0, y: 420.216 });
    expect(d.bleed).toBe(5);
    expect(d.bleedPath).toContain('L502.4 442.747');
    expect(d.bleedPath).toContain('L351.429 542');
    expect(d.bleedPath).toContain('L78.363 510.134');
});
