import { describe, expect, it } from 'vitest';
import products from '../../fixtures/products.json';
import type { BoxParams } from '../../types/design';
import type { BoxKind } from '../dieline/boxKind';
import foldMappingSource from './foldMapping.ts?raw';
import {
    greyboards,
    hasCorrugatedCore,
    MATERIAL_OPTIONS,
    materialColor,
    materialFor,
    materialGroups,
    materialGroupsFor,
    registerMaterials,
    resolveFinishProps,
    thicknessRange,
    withMaterialBoard,
} from './materials';
import materialsSource from './materials.ts?raw';

/** The slugs the picker lists for a kind of box. */
const slugs = (kind?: BoxKind) => materialGroups(kind).flatMap((g) => g.items.map((i) => i.value));

describe('3D materials and finishes', () => {
    it('uses the selected stock, not the structural family, for flute rendering', () => {
        expect(hasCorrugatedCore('corrugated-b', 'folding')).toBe(true);
        expect(hasCorrugatedCore('corrugated-c', 'corrugated')).toBe(true);
        expect(hasCorrugatedCore('white-350g', 'corrugated')).toBe(false);
        expect(hasCorrugatedCore('kraft-350g', 'corrugated')).toBe(false);
        expect(hasCorrugatedCore('corrugated-b', 'rigid')).toBe(false);
        expect(hasCorrugatedCore('#192837', 'corrugated')).toBe(true);
    });

    it('keeps Three.js out of the lib/three files the 2D editor imports eagerly', () => {
        // Otherwise the production build drops pages/editor.tsx from the Vite manifest (500 on /editor).
        expect(materialsSource).not.toMatch(/from ['"]three['"]/);
        expect(foldMappingSource).not.toMatch(/from ['"]three['"]/);
    });

    it('exposes folding and rigid wrap-paper material options', () => {
        const values = MATERIAL_OPTIONS.map((o) => o.value);
        expect(values).toEqual(expect.arrayContaining(['white', 'kraft', 'transparent', 'wrap-paper', 'linen', 'leatherette']));
        expect(materialColor('linen', 'outside')).toMatch(/^#/);
        expect(materialColor('leatherette', 'inside')).toMatch(/^#/);
        expect(materialColor('#ff8800', 'outside')).toBe('#ff8800');
    });

    it('resolves lamination, foil, and spot UV surface properties', () => {
        const soft = resolveFinishProps('wrap-paper', { lamination: 'soft-touch', foil: 'none', spotUv: false });
        expect(soft.roughness).toBeGreaterThan(0.9);
        expect(soft.metalness).toBe(0);

        const goldSpot = resolveFinishProps('white', { lamination: 'matte', foil: 'gold', spotUv: true });
        expect(goldSpot.metalness).toBeGreaterThan(0.8);
        expect(goldSpot.foilTint).toBe('#d4af37');
        expect(goldSpot.clearcoat).toBeGreaterThan(0.8);

        const linen = resolveFinishProps('linen');
        expect(linen.bumpScale).toBeGreaterThan(0.2);
    });
});

describe('material registry (admin library)', () => {
    it('offers each kind of box only what it can be made of', () => {
        expect(slugs('rigid')).toEqual(expect.arrayContaining(['art-157g', 'kraft', 'wrap-paper', 'linen', 'leatherette']));
        expect(slugs('rigid')).not.toContain('transparent');
        expect(slugs('corrugated')).toEqual(['corrugated-e', 'corrugated-b']);
        expect(slugs('folding')).not.toContain('corrugated-e');
        // Greyboard is the board inside a rigid box: never in the list of what a box shows.
        expect(slugs().filter((s) => s.startsWith('greyboard'))).toEqual([]);
        expect(greyboards().map((g) => g.thicknessMm)).toEqual([1.5, 2, 2.5, 3]);
    });

    it('moves a box to a material it can be made of', () => {
        const box = (style: BoxParams['style'], construction: BoxParams['construction'], thickness: number): BoxParams => ({
            style,
            construction,
            thickness,
            length: 100,
            width: 100,
            depth: 50,
            unit: 'mm',
        });
        const magnetic = box('rigid-magnetic', 'rigid', 2);
        expect(materialFor(magnetic, 'white')).toBe('wrap-paper');
        expect(materialFor(magnetic, 'linen')).toBe('linen');
        expect(materialFor(box('mailer', 'corrugated', 1.5), 'kraft')).toBe('corrugated-e');
        expect(materialFor(box('rsc', 'corrugated', 3), 'corrugated-e')).toBe('corrugated-b');
        expect(materialFor(box('rsc', 'corrugated', 3), '#ff8800')).toBe('#ff8800');
        expect(materialFor(box('reverse-tuck', 'folding', 0.5), 'linen')).toBe('white');
        expect(materialFor(box('reverse-tuck', 'folding', 0.5), 'kraft')).toBe('kraft');
        expect(materialFor(box('envelope', 'folding', 0.15), 'corrugated-b')).toBe('art-157g');
        // A tray may be fluted, but one drawn in 0.5 mm board starts in paperboard.
        expect(materialFor(box('tray', 'folding', 0.5), 'corrugated-e')).toBe('white');
        expect(materialFor(box('tray', 'folding', 1.5), 'corrugated-b')).toBe('corrugated-e');
        // One drawn in flute (the counter display, as on Pacdora) starts in flute after any paperboard.
        const display = box('display', 'folding', 1.5);
        for (const before of ['white', 'kraft', 'white-350g', 'linen']) expect(materialFor(display, before)).toBe('corrugated-e');
        // Pacdora 128020 opens in 210 g white, whatever the last box was in.
        const drawer128020: BoxParams = { style: 'drawer', construction: 'folding', thickness: 0.5, length: 341.6, width: 241.6, depth: 61, unit: 'mm', drawer128020: true };
        for (const before of ['white', 'white-350g', 'corrugated-e']) expect(materialFor(drawer128020, before)).toBe('white-210g');
        expect(withMaterialBoard(drawer128020, 'white-210g').thickness).toBe(0.27);
        // The 210 g default is 128020-only: the generic drawer and the
        // Square Cosmetics Jar keep their 350 g white start.
        expect(materialFor({ ...drawer128020, drawer128020: false }, 'white-350g')).toBe('white-350g');
        const squareJar: BoxParams = { style: 'reverse-tuck', construction: 'folding', thickness: 0.5, length: 50, width: 50, depth: 45, unit: 'mm', options: { cosmeticsJar: true } };
        for (const before of ['white-210g', 'white-350g', 'kraft-350g', 'art-350g', 'corrugated-e', 'corrugated-n', 'white', '#ff8800']) {
            expect(materialFor(squareJar, before)).toBe('white-350g');
        }
        expect(withMaterialBoard(squareJar, 'white-350g').thickness).toBe(0.5);
        expect(materialFor(display, '#ff8800')).toBe('#ff8800');
        // And so does every product whose dieline is drawn for flute; the paperboard ones stay in paperboard.
        const flute = (products as unknown as { slug: string; params: BoxParams }[])
            .filter((p) => p.params.construction !== 'rigid' && materialFor(p.params, 'white').startsWith('corrugated'))
            .map((p) => p.slug);
        expect(flute.sort()).toEqual([
            'board-game-box-with-lid', 'box-insert', 'box-with-lid', 'carry-handle-box', 'custom-dimensions-flip-top-boxes-rectangular-inserts', 'custom-dimensions-inserts-dividers-310370', 'display-box', 'double-snap-lock-auto-bottom-flip-top-box', 'fefco-0427-roll-end-tray', 'five-panel-folder', 'flip-top-gift-box', 'four-corner-tray', 'full-overlap',
            'half-slotted', 'inserts-dividers', 'mailer-box', 'open-square-mailer-box', 'shipping-box', 'sweet-box', 'tuck-top-tray',
        ]);
        // The board follows the stock on show; a wrap leaves the greyboard alone.
        expect(withMaterialBoard(box('reverse-tuck', 'folding', 0.5), 'art-200g').thickness).toBe(0.2);
        expect(withMaterialBoard(box('reverse-tuck', 'folding', 0.5), 'white').thickness).toBe(0.5);
        expect(withMaterialBoard(magnetic, 'art-200g')).toBe(magnetic);
    });

    it('switches to the admin list once it is registered, keeping built-in colours known', () => {
        registerMaterials([
            { slug: 'velvet', label: 'Velvet', outside: '#111111', inside: '#222222', roughness: 0.9, bumpScale: 0.3, constructions: ['rigid'] },
            { slug: 'white', label: 'Bright White', outside: '#ffffff', inside: '#fafafa', roughness: 0.7, bumpScale: 0 },
        ]);
        expect(slugs('rigid').sort()).toEqual(['velvet', 'white']);
        expect(slugs('folding')).toEqual(['white']);
        expect(materialColor('velvet', 'inside')).toBe('#222222');
        expect(materialColor('white', 'outside')).toBe('#ffffff');
        // Not offered any more, but an older design using it still gets its colour.
        expect(materialColor('linen', 'outside')).toBe('#ede7dc');
        expect(resolveFinishProps('velvet').bumpScale).toBeCloseTo(0.3);
    });

    it('groups materials in category order and sorts variants by sortOrder', () => {
        registerMaterials([
            {
                slug: 'corrugated-e',
                label: 'E-flute',
                group: 'Corrugated Board',
                thicknessMm: 1.5,
                sortOrder: 20,
                outside: '#c8a27a',
                inside: '#b98f63',
                roughness: 0.9,
                bumpScale: 0.18,
                constructions: ['corrugated'],
            },
            {
                slug: 'white-400g',
                label: '400g white paperboard(0.55mm)',
                group: 'White Paperboard',
                thicknessMm: 0.55,
                sortOrder: 10,
                outside: '#f8fafc',
                inside: '#eef1f4',
                roughness: 0.8,
                bumpScale: 0,
                constructions: ['folding', 'corrugated'],
            },
            {
                slug: 'corrugated-n',
                label: 'N-flute',
                group: 'Corrugated Board',
                thicknessMm: 0.8,
                sortOrder: 10,
                outside: '#c8a27a',
                inside: '#b98f63',
                roughness: 0.88,
                bumpScale: 0.16,
                constructions: ['corrugated'],
            },
        ]);

        const groups = materialGroups('corrugated');
        expect(groups.map((g) => g.group)).toEqual(['White Paperboard', 'Corrugated Board']);
        expect(groups[1].items.map((i) => i.value)).toEqual(['corrugated-n', 'corrugated-e']);
    });

    it('offers tray handle stock options requested for that dieline', () => {
        const spec = { outside: '#c8a27a', inside: '#b98f63', roughness: 0.9, bumpScale: 0.18 };
        registerMaterials([
            ...['120g', '190g', '250g', '350g', 'custom'].map((weight, index) => ({
                ...spec, slug: `kraft-${weight}`, label: `Kraft ${weight}`, group: 'Kraft Paperboard',
                sortOrder: index, customizable: weight === 'custom',
            })),
            ...['n', 'f', 'e', 'custom'].map((flute, index) => ({
                ...spec, slug: `corrugated-${flute}`, label: `${flute} flute`, group: 'Corrugated Board',
                sortOrder: index, customizable: flute === 'custom',
            })),
        ]);
        const params: BoxParams = { style: 'tray-handles', length: 91, width: 61, depth: 41, thickness: .5, construction: 'folding', unit: 'mm' };
        const groups = materialGroupsFor(params);
        const kraft = groups.find(group => group.group === 'Kraft Paperboard')?.items;
        expect(kraft?.filter(item => !item.disabled).map(item => item.value)).toEqual(['kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom']);
        expect(groups.find(group => group.group === 'Corrugated Board')?.items.filter(item => !item.disabled).map(item => item.value))
            .toEqual(['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom']);
    });

    it('keeps Kraft and Art in the picker when the admin library lacks them (FEFCO 0217)', () => {
        // The live library once served only white + corrugated rows, and the
        // picker showed just those two groups. Pacdora 112310 offers all four.
        const spec = { outside: '#c8a27a', inside: '#b98f63', roughness: 0.9, bumpScale: 0.18 };
        registerMaterials([
            { ...spec, slug: 'white-350g', label: '350g white paperboard(0.5mm)', group: 'White Paperboard', thicknessMm: 0.5, sortOrder: 40 },
            { ...spec, slug: 'corrugated-e', label: 'E-flute', group: 'Corrugated Board', thicknessMm: 1.5, sortOrder: 160 },
        ]);
        const params: BoxParams = { style: 'fefco-0217', length: 302, width: 152, depth: 182, thickness: 1.5, construction: 'corrugated', unit: 'mm' };
        const groups = materialGroupsFor(params);
        expect(groups.map((g) => g.group)).toEqual(['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']);
        const byValue = new Map(groups.flatMap((g) => g.items.map((i) => [i.value, i])));
        expect(byValue.get('kraft-120g')?.disabled).toBe(true);
        expect(byValue.get('kraft-350g')).toMatchObject({ thicknessMm: 0.46, disabled: false });
        expect(byValue.get('art-200g')).toMatchObject({ thicknessMm: 0.2, disabled: false });
        expect(byValue.get('art-350g')).toMatchObject({ thicknessMm: 0.32, disabled: false });
        expect(byValue.get('white-210g')).toMatchObject({ thicknessMm: 0.27, disabled: false });
        expect(byValue.get('corrugated-b')?.disabled).toBe(true);
    });

    it('lets a named flute change thickness inside its Pacdora range on the 10 boxes', () => {
        const base: BoxParams = { style: 'flip-top-gift', length: 304, width: 304, depth: 101, thickness: 1.5, construction: 'corrugated', unit: 'mm' };
        expect(thicknessRange(base, 'corrugated-n')).toEqual({ min: 0.8, max: 1, fixed: false });
        expect(thicknessRange(base, 'corrugated-f')).toEqual({ min: 1, max: 1.2, fixed: false });
        expect(thicknessRange(base, 'corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
        expect(thicknessRange(base, 'corrugated-b')).toEqual({ min: 2.5, max: 3, fixed: false });
        expect(thicknessRange(base, 'corrugated-c')).toEqual({ min: 3.5, max: 4, fixed: false });
        expect(thicknessRange(base, 'corrugated-be')).toEqual({ min: 4, max: 5, fixed: false });
        expect(thicknessRange(base, 'corrugated-a')).toEqual({ min: 4.5, max: 5, fixed: false });
        expect(thicknessRange(base, 'corrugated-ab')).toEqual({ min: 7, max: 8, fixed: false });
        const buttonhole: BoxParams = { ...base, style: 'reverse-tuck', options: { buttonholeFaceCream: true } };
        expect(thicknessRange(buttonhole, 'corrugated-b')).toEqual({ min: 2.5, max: 3, fixed: false });
    });
});
