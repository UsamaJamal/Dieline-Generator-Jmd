import { beforeAll, describe, expect, it } from 'vitest';
import products from '../../fixtures/products.json';
import type { BoxParams } from '../../types/design';
import { boxKind, generateDieline, newBoxParams } from '../dieline';
import { boxStock } from './boxStock';
import { materialFor, materialGroupsFor, registerMaterials, thicknessRange, withMaterialBoard, type RegisteredMaterial } from './materials';

/** The admin library as LibrarySeeder fills it: slug => [group, thickness, kinds]. */
const P = ['folding', 'tray'] as const;
const LIBRARY: [string, string, number | null, string[]][] = [
    ['white-210g', 'White Paperboard', 0.27, [...P]],
    ['white-250g', 'White Paperboard', 0.35, [...P]],
    ['white-300g', 'White Paperboard', 0.42, [...P]],
    ['white-350g', 'White Paperboard', 0.5, [...P]],
    ['white-400g', 'White Paperboard', 0.55, [...P]],
    ['white-custom', 'White Paperboard', null, [...P, 'paper']],
    ['kraft-120g', 'Kraft Paperboard', 0.14, ['paper', 'rigid']],
    ['kraft-190g', 'Kraft Paperboard', 0.26, [...P]],
    ['kraft-250g', 'Kraft Paperboard', 0.33, [...P]],
    ['kraft-350g', 'Kraft Paperboard', 0.46, [...P]],
    ['kraft-custom', 'Kraft Paperboard', null, [...P, 'paper', 'rigid']],
    ['art-157g', 'Art Paper', 0.15, ['paper', 'rigid']],
    ['art-200g', 'Art Paper', 0.2, ['folding', 'paper', 'rigid']],
    ['art-350g', 'Art Paper', 0.32, [...P]],
    ['art-custom', 'Art Paper', null, [...P, 'paper', 'rigid']],
    ['corrugated-n', 'Corrugated Board', 0.8, ['tray', 'mailer']],
    ['corrugated-f', 'Corrugated Board', 0.9, ['tray', 'mailer']],
    ['corrugated-e', 'Corrugated Board', 1.5, ['tray', 'mailer', 'corrugated']],
    ['corrugated-b', 'Corrugated Board', 3, ['mailer', 'corrugated']],
    ['corrugated-c', 'Corrugated Board', 4, ['tray']],
    ['corrugated-be', 'Corrugated Board', 4.5, ['tray']],
    ['corrugated-a', 'Corrugated Board', 5, ['tray']],
    ['corrugated-custom', 'Corrugated Board', null, ['tray', 'mailer', 'corrugated']],
    ['transparent', 'Specialty', null, ['folding']],
    ['wrap-paper', 'Rigid & Wrap', null, ['rigid']],
    ['holographic', 'Specialty', 0.4, ['folding']], // an admin's own
];

const seeded = products as unknown as { slug: string; params: BoxParams }[];
/** The size Pacdora's list was read at, where the flutes follow the size and the product's own size gives another list. */
const READ_AT: Record<string, Partial<BoxParams>> = {
    'octagon-box': { length: 120.6, width: 120.6, depth: 161.6 },
    'bakery-window-box': { length: 200, width: 150, depth: 51 },
};
const box = (slug: string): BoxParams => ({ ...seeded.find((p) => p.slug === slug)!.params, ...READ_AT[slug] });
/** A group of the list, shortened: "-x" is greyed out. */
const list = (slug: string, group: string) =>
    (materialGroupsFor(box(slug)).find((g) => g.group.startsWith(group))?.items ?? [])
        .map((i) => (i.disabled ? '-' : '') + i.value.replace(/^\w+-/, ''))
        .join(' ');

const WHITE = {
    400: '210g 250g 300g 350g 400g custom',
    350: '210g 250g 300g 350g custom -400g',
    250: '210g 250g custom -300g -350g -400g',
};
const KRAFT = { board: '-120g 190g 250g 350g custom', light: '120g 190g 250g custom -350g', all: '120g 190g 250g 350g custom' };
const FLUTES = {
    none: '-n -f -e -b -c -be -a -custom',
    N: 'n custom -f -e -b -c -be -a',
    F: 'n f custom -e -b -c -be -a',
    E: 'n f e custom -b -c -be -a',
    B: 'n f e b custom -c -be -a',
    BE: 'n f e b c be custom -a',
    A: 'n f e b c be a custom',
};

describe('materials per box, as on Pacdora', () => {
    beforeAll(() => {
        registerMaterials(
            LIBRARY.map(([slug, group, thicknessMm, constructions], sortOrder) => ({
                slug,
                label: slug,
                group,
                thicknessMm,
                sortOrder,
                customizable: slug.endsWith('-custom'),
                constructions: constructions as RegisteredMaterial['constructions'],
                outside: '#ffffff',
                inside: '#ffffff',
                roughness: 0.8,
                bumpScale: 0,
            })),
        );
    });

    it.each<[keyof typeof FLUTES, string[]]>([
        ['N', ['burger-box', 'tuck-top-display-box']],
        ['F', ['seal-end', 'presentation-folder', 'macaron-box', 'cake-paper-bag']],
        ['E', ['hanging-window-box']],
        ['B', [
            'reverse-tuck', 'straight-tuck', 'auto-lock-bottom-box', 'snap-lock-bottom-box', 'window-box', 'auto-bottom', 'octagon-box',
            'popcorn-box', 'cube-folding-box', 'open-square-mailer-box', 'easy-flip-top-box', 'roofing-cord-buckle-bottom-box',
        ]],
        ['BE', ['carry-handle-box', 'bakery-window-box', 'gift-sleeve-box']],
        ['A', [
            'mailer-box', 'shipping-box', 'full-overlap', 'half-slotted', 'five-panel-folder', 'tray', 'self-lock-tray', 'four-corner-tray', 'tuck-top-tray',
            'gable-box', 'display-box', 'box-insert', 'board-game-box-with-lid', 'box-with-lid', 'flip-top-gift-box', 'cake-box-with-window',
            'custom-dimensions-flip-top-boxes-rectangular-inserts',
        ]],
    ])('paperboard, and flutes up to %s', (flute, slugs) => {
        for (const slug of slugs) {
            expect([slug, list(slug, 'White'), list(slug, 'Kraft'), list(slug, 'Art'), list(slug, 'Corrugated')]).toEqual([
                slug, WHITE[400], KRAFT.board, '200g 350g custom', FLUTES[flute],
            ]);
        }
    });

    it('hexagon-box 112700: custom white greyed, extra flutes greyed listed (Pacdora 2026-12-30)', () => {
        expect(['White', 'Kraft', 'Art', 'Corrugated'].map((group) => list('hexagon-box', group))).toEqual([
            '210g 250g 300g 350g 400g -custom', KRAFT.board, '200g 350g custom',
            'n f e b custom -c -be -a -bb -bc -ab -ac -aa -bcb -bac -baa -aca -aaa',
        ]);
    });

    it('lighter board and no flute for sleeves, drawers, lids, pillows, bags and envelopes', () => {
        for (const slug of ['sleeve', 'drawer-box', 'lid-base-box', 'pillow-box']) {
            expect([slug, list(slug, 'White'), list(slug, 'Kraft'), list(slug, 'Corrugated')]).toEqual([slug, WHITE[350], KRAFT.board, FLUTES.none]);
        }
        // The editor measurements for tote 220012 include both 350g grades.
        expect(['White', 'Kraft', 'Corrugated'].map((group) => list('shopping-bag', group))).toEqual([WHITE[350], KRAFT.all, FLUTES.none]);
        expect(['White', 'Kraft', 'Corrugated'].map((group) => list('envelope', group))).toEqual([WHITE[250], KRAFT.light, FLUTES.none]);
        // Arc holes paper bag 220041, read on Pacdora in sequence (2026-12-24): white to 250g,
        // kraft 120/190/250g, art 200g and 350g (350g re-verified selectable 2026-12-26,
        // overall 619.68), no flute; the rest greyed, custom boards on.
        expect(['White', 'Kraft', 'Art', 'Corrugated'].map((group) => list('arc-holes-paper-bag', group)))
            .toEqual([WHITE[250], KRAFT.light, '200g 350g custom', '-n -f -e -b -c -be -a -custom -bb -bc -ab']);
        expect(thicknessRange(box('arc-holes-paper-bag'), 'white-custom')).toEqual({ min: .1, max: .4, fixed: false });
        expect(list('custom-dimensions-boxes-with-lid', 'Kraft')).toBe(KRAFT.all);
    });

    it('drawer gift 128020: 18 enabled stocks including custom white, kraft-120/C/BE/A greyed', () => {
        // Default stock is White 210 g (t0.27, locked); the fixture row
        // carries no drawer128020 flag, so set it as the editor preset does.
        // Generic drawer-box 128030 above stays paper-only, white up to 350 g.
        const drawer = { ...box('drawer-gift-box'), drawer128020: true };
        const groups = materialGroupsFor(drawer);
        const listFor = (group: string) =>
            (groups.find((g) => g.group.startsWith(group))?.items ?? [])
                .map((i) => (i.disabled ? '-' : '') + i.value.replace(/^\w+-/, ''))
                .join(' ');
        expect([listFor('White'), listFor('Kraft'), listFor('Art'), listFor('Corrugated')]).toEqual([
            WHITE[400], KRAFT.board, '200g 350g custom',
            FLUTES.B + ' -bb -bc -ab -ac -aa -bcb -bac -baa -aca -aaa',
        ]);
        // Closed list: an admin's own folding material does not leak in.
        expect(groups.flatMap((g) => g.items.map((i) => i.value))).not.toContain('holographic');
    });

    it("leaves out what Pacdora has not, but keeps an admin's own material by its kind", () => {
        const all = (slug: string) => materialGroupsFor(box(slug)).flatMap((g) => g.items.map((i) => i.value));
        expect(all('reverse-tuck')).not.toContain('transparent');
        expect(all('reverse-tuck')).toContain('holographic');
        expect(all('mailer-box')).not.toContain('holographic');
        // A rigid box keeps its wraps.
        expect(all('rigid-lid-base')).toEqual(['kraft-120g', 'kraft-custom', 'art-157g', 'art-200g', 'art-custom', 'wrap-paper']);
    });

    it('gives the box the board of any stock on its list, and starts it in the stock it did before', () => {
        expect(withMaterialBoard(box('mailer-box'), 'white-350g').thickness).toBe(0.5);
        expect(withMaterialBoard(box('reverse-tuck'), 'corrugated-e').thickness).toBe(1.5);
        expect(withMaterialBoard(box('hanging-window-box'), 'corrugated-b').thickness).toBe(0.4);
        expect(materialFor(box('mailer-box'), 'white-350g')).toBe('corrugated-e');
        expect(materialFor(box('shipping-box'), 'white')).toBe('corrugated-b');
        expect(materialFor(box('reverse-tuck'), 'corrugated-e')).toBe('white');
        // The heaviest white is too thick for a sleeve.
        expect(materialFor({ ...box('sleeve'), thickness: 0.55 }, 'white-400g')).toBe('white-350g');
    });

    it('sliding surprise 12802001: custom white and BB/BC/AB greyed but visible, custom defaults', () => {
        const sliding = box('sliding-surprise-gift-box');
        expect(boxStock(sliding, 'white-custom')).toBe('greyed');
        for (const flute of ['bb', 'bc', 'ab']) expect(boxStock(sliding, `corrugated-${flute}`)).toBe('greyed');
        // Scoped to sliding only: a plain drawer keeps them hidden.
        expect(boxStock(box('drawer-box'), 'corrugated-bb')).toBe('none');
        expect(list('sliding-surprise-gift-box', 'White')).toBe('210g 250g 300g 350g 400g -custom');
        const corrugated = list('sliding-surprise-gift-box', 'Corrugated');
        for (const flute of ['-bb', '-bc', '-ab']) expect(corrugated.split(' ')).toContain(flute);
        const thick = { ...sliding, thickness: 1.2 };
        expect(withMaterialBoard(thick, 'kraft-custom').thickness).toBe(0.5);
        expect(withMaterialBoard(thick, 'art-custom').thickness).toBe(0.2);
        expect(withMaterialBoard(thick, 'corrugated-custom').thickness).toBe(1.5);
    });

    it('draws each box in the thickest stock it may be made of', () => {
        for (const { slug, params } of seeded) {
            const on = LIBRARY.filter(([material, , mm]) => mm && boxStock(params, material) === 'on');
            if (boxKind(params) === 'rigid' || !on.length) continue;
            const [material] = on.reduce((a, b) => (b[2]! > a[2]! ? b : a));
            const { panels } = generateDieline(newBoxParams(withMaterialBoard(params, material)));
            const broken = panels.filter((p) => p.polygon.length < 3 || p.polygon.some((v) => !Number.isFinite(v.x + v.y)));
            expect([slug, material, broken.map((p) => p.id)]).toEqual([slug, material, []]);
        }
    }, 180000);
});
