import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '../../types/design';
import materials from './reference/buckle-156410-materials.json';
import { catalogueCaliper, drawingForMaterial } from './catalogueMeasurements';
import { dielineToDxf } from '../export/dxf';
import { flapGroups } from './flaps';
import { generateDieline } from './index';
import { BUCKLE_STOCKS, buckleCaptureSheet } from './styles/buckle156410';
import { BUCKLE_TREE } from './styles/buckle156410Faces';

// Pacdora 156410 at its Manufacture default 150 × 132 × 82 mm. Every material option of the
// editor's picker was selected on 23 December 2026 and its drawing captured
// (reference/pacdora-captures/156410-mat-*.json → reference/buckle-156410-materials.json).
registerMaterials(snapshot.materials.map((m) => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

const base: BoxParams = { style: 'buckle-lock-mailer', length: 150, width: 132, depth: 82, thickness: 1.5, unit: 'mm', construction: 'corrugated' };
const sheetFor = (stock: string) => generateDieline(drawingForMaterial({ ...base, thickness: materials[stock as keyof typeof materials].t }, stock));

it('captured E-flute drawing overlays the downloaded DXF export', { timeout: 60000 }, () => {
    const sheet = buckleCaptureSheet('corrugated-e')!;
    const source = readFileSync('resources/js/fixtures/dielines/pacdora-156410/manufacture-150x132x82-e-flute-1.5mm.dxf', 'utf8');
    expect(compareDielineDxf(source, dielineToDxf(sheet), .02).layers).toMatchObject({
        cut: { status: 'sampled match' }, crease: { status: 'sampled match' }, bleed: { status: 'sampled match' },
    });
});

it('captured 350g white drawing overlays the downloaded DXF export', { timeout: 60000 }, () => {
    const sheet = buckleCaptureSheet('white-350g')!;
    const source = readFileSync('resources/js/fixtures/dielines/pacdora-156410/white-350g.dxf', 'utf8');
    expect(compareDielineDxf(source, dielineToDxf(sheet), .02).layers).toMatchObject({
        cut: { status: 'sampled match' }, crease: { status: 'sampled match' }, bleed: { status: 'sampled match' },
    });
});

describe.each(BUCKLE_STOCKS)('%s', (stock) => {
    const row = materials[stock];
    it('draws the captured sheet at its recorded caliper', () => {
        expect(catalogueCaliper(base, stock)).toBe(row.t);
        const sheet = sheetFor(stock);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 2);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 2);
        expect(sheet.creasePaths).toHaveLength(19);
        expect(sheet.bleedPath.length).toBeGreaterThan(10);
        expect(sheet.flatPanels).toHaveLength(19);
    });
    it('folds like the Pacdora knife tree', () => {
        const sheet = sheetFor(stock);
        const ids = sheet.panels.map((p) => p.id).sort();
        expect(ids).toEqual(Object.values(BUCKLE_TREE).map((s) => 'lock-flip-' + s.id).sort());
        for (const panel of sheet.panels) {
            const knife = Object.entries(BUCKLE_TREE).find(([, s]) => 'lock-flip-' + s.id === panel.id)![1];
            expect(panel.polygon.length).toBeGreaterThanOrEqual(4);
            if (!knife.parent) { expect(panel.parentId).toBeUndefined(); continue; }
            expect(panel.parentId).toBe('lock-flip-' + BUCKLE_TREE[knife.parent].id);
            expect(panel.foldAngle).toBe(knife.angle);
            const h = panel.hinge!;
            expect(Math.hypot(h.b.x - h.a.x, h.b.y - h.a.y)).toBeGreaterThan(20);
            // The hinge lies on a recorded crease.
            expect(sheet.creasePaths.some((d) => {
                const [x1, y1, x2, y2] = d.replace(/[ML]/g, '').trim().split(/\s+/).map(Number);
                const on = (p: { x: number; y: number }) => Math.abs((x2 - x1) * (p.y - y1) - (y2 - y1) * (p.x - x1)) / Math.hypot(x2 - x1, y2 - y1) < .05;
                return on(h.a) && on(h.b);
            }), panel.id).toBe(true);
        }
    });
});

it('every stock has its own tooling', { timeout: 60000 }, () => {
    const cuts = BUCKLE_STOCKS.map((stock) => sheetFor(stock).cutPath);
    expect(new Set(cuts).size).toBe(BUCKLE_STOCKS.length);
});

it('offers the Pacdora picker: 120g kraft greyed, paperboard calipers fixed, flutes adjustable', () => {
    const items = pickerMaterialGroups(base).flatMap((g) => g.items);
    expect(items.find((i) => i.value === 'kraft-120g')?.disabled).toBe(true);
    expect(items.filter((i) => !i.disabled).map((i) => i.value).sort()).toEqual([
        'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
        'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
        'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom',
    ].sort());
    expect(thicknessRange(base, 'white-210g')).toEqual({ min: .27, max: .27, fixed: true });
    expect(thicknessRange(base, 'art-350g')).toEqual({ min: .32, max: .32, fixed: true });
    expect(thicknessRange(base, 'corrugated-b')?.fixed).toBe(false);
    expect(flapGroups(base).map((g) => g.key)).toEqual(['bleed']);
});
