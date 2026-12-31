import catalogue from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { registerMaterials, withMaterialBoard, type RegisteredMaterial } from '../three/materials';
import { auditSheet, hasAuditProfile } from './audit25Sheet';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import axes from './reference/audit25Axes.json';
import profiles from './reference/audit25Sections.json';
import reference from './reference/pacdora-custom-25.json';
import { squareLidBoard, squareLidRightDed } from './styles/square-lid-base';

// 2026-12-29, audit-25 base 17be36e. GET https://api.pacdora.com/api/v2/open/v2/die-line/sizes
// sizeType=die-cut, default flaps, +23 mm length only. Rows are local stock,
// applied mm, totalX, totalY. Equal thicknesses can share one API reading.
// Adjusted requests preserve the actual stock caliper in the editor.
// Their expected dimensions refer to the API response, not proof that the
// service supports manufacture at the requested physical thickness.
const adjusted: Record<string, [string, number, number, number][]> = {
    '311030': [['kraft-120g', 0.14, 554.58, 258]],
    '112100': [
        ['corrugated-f', 1.2, 550, 591.5],
        ['corrugated-custom', 1.2, 550, 591.5],
    ],
};
registerMaterials(
    catalogue.materials.map((m) => ({
        ...m,
        label: m.slug,
        outside: '#ffffff',
        inside: '#ffffff',
        roughness: 0.8,
        bumpScale: 0,
    })) as RegisteredMaterial[],
);

// 150120 was read here as sizeType=die-cut, which lays the tray the other way up beside its sleeve (588.2 to 622.5 mm
// high). The product is drawn in Manufacture dimensions: knife-150120.test.ts holds it.
const styles = {
    '156410': 'buckle-lock-mailer',
    '157080': 'flip-top-renovate',
    '156200': 'flip-top-handle',
    '112100': 'barbie-favor-112100',
    '161013': 'double-ears-lid-base',
    '156004': 'tuck-snap-lock',
    '150040': 'fefco-0421',
    '311030': 'divider-folds',
} as const;

describe('Pacdora API custom length sweep', () => {
    for (const id of Object.keys(styles) as (keyof typeof styles)[]) {
        const {
            slug,
            size: [length, width, depth],
            samples,
        } = reference[id];
        it(id, { timeout: 120000 }, () => {
            const flute = ['156410', '156200', '150040'].includes(id);
            const seed: BoxParams = {
                style: styles[id],
                unit: 'mm',
                construction: flute ? 'corrugated' : 'folding',
                length: length - 23,
                width,
                depth,
                thickness: flute ? 1.5 : id === '311030' ? 3 : 0.5,
            };
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            for (const [stock, t, w, h] of [...samples, ...(adjusted[id] ?? [])] as [string, number, number, number][]) {
                const p = drawingForMaterial(withMaterialBoard({ ...fresh, length }, stock), stock);
                expect(p.thickness, stock).toBe(t);
                const sheet = generateDieline(p);
                checkFlat(p, stock, sheet);
                expect(sheet.overallSize.width, stock).toBeCloseTo(w, 3);
                expect(sheet.overallSize.height, stock).toBeCloseTo(h, 3);
                if (id === '311030' && stock === 'kraft-120g') {
                    expect(sheet.creasePaths).toContain('M277.58 52.5 L277.58 205.5');
                    expect(sheet.bleedPath).toContain('L269.5 47.5 L285.08 47.5');
                    expect(sheet.cutPath).toContain('264.5 51.5');
                }
                if (id === '112100' && t === 1.2) {
                    expect(sheet.cutPath).toContain('138.5 569.5');
                    expect(sheet.cutPath).toContain('218.5 569.5');
                }
                expect(sheet.cutPath + sheet.creasePaths.join('') + sheet.bleedPath).not.toMatch(/NaN|Infinity/);
            }
        });
    }
});

function checkFlat(p: BoxParams, stock: string, sheet: ReturnType<typeof generateDieline>) {
    // A box whose generator draws Pacdora's sheet itself shows no saved sheet.
    if (!hasAuditProfile(p.style)) return expect(auditSheet(profiles, p, stock, sheet)).toBeUndefined();
    const flat = auditSheet(profiles, p, stock, sheet);
    expect(flat?.cutPath.length, stock).toBeGreaterThan(0);
    expect(flat?.creasePaths.length, stock).toBeGreaterThan(0);
    expect(flat?.bleedPath.length, stock).toBeGreaterThan(0);
    expect(auditSheet(profiles, { ...p, flapSizes: { bleed: 0 } }, stock, sheet)).toBeUndefined();
    expect(auditSheet(profiles, p, 'unknown-stock', sheet)).toBeUndefined();
}

it('188260 measured custom length for each stock', { timeout: 120000 }, () => {
    const seed: BoxParams = { style: 'square-lid-base', length: 120, width: 120, depth: 161, unit: 'mm', construction: 'folding', thickness: 0.5 };
    const fresh = newBoxParams(catalogueMeasurement(seed, 'square-box-with-lid')!.params);
    for (const { stocks } of Object.values(profiles['188260'].calipers)) {
        for (const stock of stocks) {
            const p = drawingForMaterial(withMaterialBoard({ ...fresh, length: 300 }, stock), stock);
            const sheet = generateDieline(p);
            checkFlat(p, stock, sheet);
            if (stock === 'white-250g') {
                expect(sheet.overallSize.width).toBeCloseTo(753.8, 3);
                expect(sheet.overallSize.height).toBeCloseTo(659.15, 3);
            }
        }
    }
});

// Pacdora /api/v2/open/v2/die-line/svgs on 2026-12-29, base 17be36e.
// Each source is the request ID. Values are outer cut bounds in mm,
// not the bleed envelope. Compare generated panels without auditSheet.
// Blank editor paths contain straight segments, including flattened arcs.
function lengthMm(path: string) {
    const tokens = path.match(/[MLZ]|-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? [];
    let x = 0,
        y = 0,
        firstX = 0,
        firstY = 0,
        length = 0;
    for (let i = 0; i < tokens.length; ) {
        const op = tokens[i++];
        const u = op === 'Z' ? firstX : Number(tokens[i++]);
        const v = op === 'Z' ? firstY : Number(tokens[i++]);
        if (op === 'M') {
            firstX = u;
            firstY = v;
        } else length += Math.hypot(u - x, v - y);
        x = u;
        y = v;
    }
    return length;
}

describe('Independent axis and mixed-size API bounds', () => {
    const allStyles = { ...styles, '188260': 'square-lid-base' } as const;
    for (const id of Object.keys(allStyles) as (keyof typeof allStyles)[]) {
        it(id, { timeout: 120000 }, () => {
            const [length, width, depth] = profiles[id].size;
            const flute = ['156410', '156200', '150040'].includes(id);
            const seed: BoxParams = {
                style: allStyles[id],
                unit: 'mm',
                construction: flute ? 'corrugated' : 'folding',
                length: id === '188260' ? 120 : length - 23,
                width,
                depth,
                thickness: flute ? 1.5 : id === '311030' ? 3 : 0.5,
            };
            const slug = id === '188260' ? 'square-box-with-lid' : reference[id].slug;
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            // Local-only stock sweep. Check the generator responds to a
            // second non-proportional size without consulting auditSheet.
            for (const [caliper, { stocks }] of Object.entries(profiles[id].calipers)) {
                for (const stock of stocks) {
                    const p = drawingForMaterial(
                        withMaterialBoard({ ...fresh, length: length + 12, width: width + 8, depth: depth - 3 }, stock),
                        stock,
                    );
                    expect(p.thickness, stock).toBeCloseTo(Number(caliper), 5);
                    const sheet = generateDieline(p);
                    // Exercise the same blank-editor projection on each
                    // stock, independently of the reference-size fixtures.
                    const preview = auditSheet(profiles, p, stock, sheet) ?? sheet;
                    for (const path of [preview.cutPath, preview.bleedPath, ...preview.creasePaths]) {
                        expect(path, stock).not.toMatch(/NaN|Infinity|undefined/);
                    }
                    expect(sheet.overallSize.width, stock).toBeGreaterThan(0);
                    expect(sheet.overallSize.height, stock).toBeGreaterThan(0);
                    expect(sheet.creasePaths.length, stock).toBeGreaterThan(0);
                    expect(sheet.bleedPath.length, stock).toBeGreaterThan(0);
                    expect(sheet.cutPath, stock).toMatch(/^M/);
                    expect([sheet.cutPath, ...sheet.creasePaths, sheet.bleedPath].join(' '), stock).not.toMatch(/NaN|Infinity/);
                }
            }
            for (const q of axes.filter((a) => a.modelId === id)) {
                const p = drawingForMaterial(withMaterialBoard({ ...fresh, length: q.length, width: q.width, depth: q.height }, q.stock), q.stock);
                expect(p.thickness, q.source).toBeCloseTo(q.thickness, 5);
                const sheet = generateDieline(p);
                const flat = auditSheet(profiles, p, q.stock, sheet);
                if (id !== '311030' && hasAuditProfile(p.style)) expect(flat?.calibratedSize, q.source).toBe(false);
                const drawing = flat ?? sheet;
                expect(drawing.creasePaths.length, q.source).toBeGreaterThan(0);
                expect(drawing.cutPath + drawing.bleedPath, q.source).not.toMatch(/NaN|Infinity/);
                const paths = [drawing.cutPath, drawing.creasePaths.join(' '), drawing.bleedPath];
                // The generator draws a round as short straight pieces, a little shorter than the round itself.
                const slack = hasAuditProfile(p.style) ? 0.02 : 0.3;
                // 156004's bleed is our own offset of the cut: up to 0.25 mm off Pacdora's rounds, most at the thumb notch. 157080's
                // is too, at the lid flaps' tabs.
                // Pacdora lays some of 188260's lines down twice (the lock slits; the base's front crease, a side crease and
                // both front dust creases up to their gaps: seen in its die-line/knife answers). Ours are drawn once.
                const { a, offset, slit, gap } = squareLidBoard(q.thickness);
                const twice = id === '188260' ? [2 * slit, q.length + q.width - a - squareLidRightDed(q.thickness) - 2 * gap + q.height - offset, 0] : [0, 0, 0];
                paths.forEach((path, i) => {
                    expect(Math.abs(lengthMm(path) + twice[i] - q.pathLengths[i]), q.svgSource + ' layer ' + i).toBeLessThan(i === 2 && ['112100', '156004', '156410', '157080'].includes(id) ? 1.1 : slack);
                });
                expect(sheet.overallSize.width, q.source).toBeCloseTo(q.sheet[0], 2);
                expect(sheet.overallSize.height, q.source).toBeCloseTo(q.sheet[1], 2);
            }
        });
    }
});
