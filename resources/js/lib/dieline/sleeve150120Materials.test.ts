import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import boardBySize from '@/fixtures/dielines/sleeve-150120-board-by-size.json';
import { fitStockToSize, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '../../types/design';
import materials from './reference/sleeve-150120-materials.json';
import { foldingBoardTop } from './boardRange';
import { catalogueCaliper, drawingForMaterial } from './catalogueMeasurements';
import { flapGroups, flapFields } from './flaps';
import { generateDieline } from './index';
import { SLEEVE_STOCKS } from './styles/sleeveTuck150120';
import { SLEEVE_TREE, SLEEVE_TREE_SIZE } from './styles/sleeve150120Faces';

// Pacdora 150120 "Sleeve Box with Tuck Front" at its Manufacture default 300 × 200 × 60 mm. Every
// material option of the editor's picker was selected on 23 December 2026 and its drawing captured
// (reference/pacdora-captures/150120-mat-*.json → reference/sleeve-150120-materials.json).
registerMaterials(snapshot.materials.map((m) => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

const base: BoxParams = { style: 'sleeve-mailer', length: 300, width: 200, depth: 60, thickness: .5, unit: 'mm', construction: 'folding' };
const sheetFor = (stock: string) => generateDieline(drawingForMaterial({ ...base, thickness: materials[stock as keyof typeof materials].t }, stock));

describe.each(SLEEVE_STOCKS)('%s', (stock) => {
    const row = materials[stock];
    const paperboard = !stock.startsWith('corrugated-');
    it('draws the captured sheet at its recorded caliper', () => {
        expect(catalogueCaliper(base, stock)).toBe(row.t);
        const sheet = sheetFor(stock);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 2);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 2);
        expect(sheet.creasePaths).toHaveLength(paperboard ? 24 : 26);
        expect(sheet.bleedPath.length).toBeGreaterThan(10);
        expect(sheet.cutPath.length).toBeGreaterThan(100);
    });
});

it('folds 350g white like the Pacdora knife tree (all 22 faces)', () => {
    const sheet = sheetFor('white-350g');
    const ids = sheet.panels.map((p) => p.id).sort();
    expect(ids).toEqual(Object.values(SLEEVE_TREE).map((s) => s.id).sort());
    expect(sheet.panels).toHaveLength(SLEEVE_TREE_SIZE);
    for (const panel of sheet.panels) {
        const knife = Object.entries(SLEEVE_TREE).find(([, s]) => s.id === panel.id)![1];
        expect(panel.polygon.length).toBeGreaterThanOrEqual(4);
        if (!knife.parent) { expect(panel.parentId).toBeUndefined(); continue; }
        expect(panel.parentId).toBe(SLEEVE_TREE[knife.parent].id);
        expect(panel.foldAngle).toBe(knife.angle);
        expect(panel.hinge).toBeDefined();
        const h = panel.hinge!;
        expect(Math.hypot(h.b.x - h.a.x, h.b.y - h.a.y)).toBeGreaterThan(10);
    }
});

it('every stock has its own tooling (C and BE share 4 mm Pacdora tooling)', { timeout: 60000 }, () => {
    const cuts = SLEEVE_STOCKS.map((stock) => sheetFor(stock).cutPath);
    // Pacdora renders C-flute and BE-flute identically at 4 mm, so one pair is shared.
    expect(new Set(cuts).size).toBe(SLEEVE_STOCKS.length - 1);
});

it('a thicker flute scales the sheet up', () => {
    expect(sheetFor('corrugated-a').overallSize.width).toBeGreaterThan(sheetFor('corrugated-n').overallSize.width);
    expect(sheetFor('corrugated-b').overallSize.width).toBeGreaterThan(sheetFor('white-350g').overallSize.width);
});

it('offers the Pacdora picker: 120g kraft greyed, paperboard calipers fixed, flutes adjustable', () => {
    const items = pickerMaterialGroups(base).flatMap((g) => g.items);
    expect(items.find((i) => i.value === 'kraft-120g')?.disabled).toBe(true);
    const enabled = items.filter((i) => !i.disabled).map((i) => i.value).sort();
    expect(enabled).toEqual([
        'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
        'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
        'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
    ].sort());
    expect(thicknessRange(base, 'white-210g')).toEqual({ min: .27, max: .27, fixed: true });
    expect(thicknessRange(base, 'art-350g')).toEqual({ min: .32, max: .32, fixed: true });
    expect(thicknessRange(base, 'corrugated-b')?.fixed).toBe(false);
});

describe.each(['sleeve-mailer', 'sleeve-tuck-front'] as const)('%s greys what is too thick for its size', (style) => {
    const at = (length: number, width: number, depth: number, thickness = .5) => ({ ...base, style, length, width, depth, thickness }) as BoxParams;
    const greyed = (params: BoxParams) => pickerMaterialGroups(params).flatMap((g) => g.items).filter((i) => i.disabled && i.value !== 'kraft-120g').map((i) => i.value).sort();

    it.each(boardBySize.rows)('takes up to the board Pacdora takes at %s x %s x %s: %s mm', (length, width, depth, top) => {
        expect(foldingBoardTop(at(length, width, depth))).toBe(top);
    });

    it('greys the flutes past it, and 400 g white where no flute goes', () => {
        expect(greyed(at(300, 200, 60))).toEqual([]);
        expect(greyed(at(300, 20, 60))).toEqual(['corrugated-a', 'corrugated-be', 'corrugated-c']);
        expect(greyed(at(300, 200, 29))).toEqual(['corrugated-a', 'corrugated-b', 'corrugated-be', 'corrugated-c']);
        expect(greyed(at(20, 20, 20))).toEqual(['corrugated-a', 'corrugated-b', 'corrugated-be', 'corrugated-c', 'corrugated-custom', 'corrugated-e', 'corrugated-f', 'corrugated-n', 'white-400g']);
        expect(thicknessRange(at(300, 20, 60), 'corrugated-b')).toMatchObject({ min: 2.5, max: 3 });
        expect(thicknessRange(at(300, 200, 29), 'corrugated-e')).toMatchObject({ max: 1.5 });
        expect(thicknessRange(at(300, 200, 60), 'white-custom')).toMatchObject({ min: .2, max: .8 });
    });

    it('goes on in a flute the new size takes', () => {
        const next = fitStockToSize(at(300, 20, 60, 4), 'corrugated-be');
        expect([next.material, next.params.thickness]).toEqual(['corrugated-b', 3]);
        expect(fitStockToSize(at(20, 20, 20, 4), 'corrugated-be').material).toBe('white-350g');
    });
});

it('shows the Pacdora Details panel: nine flap sizes, eight locked', () => {
    expect(flapGroups(base).map((g) => g.label)).toEqual([
        'Corner flap', 'Locking tabs and slots', 'Inner side', 'Lid side flap', 'Front flap',
        'Sleeve', 'Sleeve glue', 'Tray-to-sleeve', 'Bleed',
    ]);
    const fields = flapFields(base);
    for (const [key, mm] of [['sleeveCorner', 80], ['sleeveLock', 2], ['sleeveInner', 61.5], ['sleeveLidSide', 59.5], ['sleeveFront', 52], ['sleeveLength', 200], ['sleeveGlue', 19], ['sleeveTray', 20]] as const) {
        expect(fields[key].value).toBe(mm);
        expect(fields[key].min).toBe(mm);
        expect(fields[key].max).toBe(mm);
    }
    // Bleed stays editable (3 mm on paperboard, 5 mm on flutes).
    expect(fields.bleed.min).toBe(0);
    expect(fields.bleed.max).toBe(10);
});
