import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { boxStock, isFlipTopMagnetic361011, isUnavailableStock } from '@/lib/three/boxStock';
import { registerMaterials, thicknessRange } from '@/lib/three/materials';
import { pickerMaterialGroups } from './pickerMaterialGroups';

// Material-scope guards: white 120/190/230 g are not on the live
// 128020 Drawer Gift / 10001038 Square Cosmetics Jar lists (census
// 2026-12-28 supersedes the 2026-12-24 read: white starts at 210 g,
// enabled 17 on both) and their calipers are not recorded anywhere
// in docs/reference, so no built-in or seeder row invents one. If an
// admin-library row for one of those grades exists, it must stay
// scoped: hidden on 128020/10001038, greyed on 150011 FEFCO 0427
// (its white list starts at 210 g), and hidden on 112310 FEFCO 0217
// / 15001002 Sweet Box, whose recorded white lists start at 210 g.
// An admin row Pacdora does not list for those closed-list templates
// must not leak into their picker or the store either.
// Pacdora 361011 Flip Top Magnetic is chipboard with no material
// menu, including a saved draft that lost rigidCoreProfile.

const drawer: BoxParams = {
    style: 'drawer', unit: 'mm', length: 341.6, width: 241.6, depth: 61,
    thickness: 0.5, construction: 'folding', drawer128020: true,
};
const fefco0217: BoxParams = {
    style: 'fefco-0217', unit: 'mm', length: 300, width: 150, depth: 180,
    thickness: 1.5, construction: 'folding', options: { bottom: 'snap-lock' },
};
const sweet: BoxParams = {
    style: 'mailer', unit: 'mm', length: 315, width: 202, depth: 80,
    thickness: 1.5, construction: 'corrugated', options: { sweetBox: true },
};
const square: BoxParams = {
    style: 'reverse-tuck', unit: 'mm', length: 50, width: 50, depth: 45,
    thickness: 0.5, construction: 'folding', options: { cosmeticsJar: true },
};
const fefco0427: BoxParams = {
    style: 'mailer', unit: 'mm', length: 315, width: 202, depth: 62,
    thickness: 1.5, construction: 'corrugated', options: { fefco0427: true },
};
const flipDraft: BoxParams = {
    style: 'rigid-magnetic', unit: 'mm', length: 180, width: 100, depth: 40.15,
    thickness: 2, construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 30, magnet: true },
    // No rigidCoreProfile: the saved-draft shape that used to show the
    // generic rigid wrap-paper picker.
};

const LIGHT_WHITE = ['white-120g', 'white-190g', 'white-230g'];
const allConstructions = ['folding', 'tray', 'mailer', 'corrugated', 'rigid'] as const;

// Admin-library rows only (no recorded caliper is asserted here: the
// rows carry none, exactly the unrecorded state the docs describe),
// plus an admin material Pacdora lists for none of these templates.
registerMaterials([
    ...LIGHT_WHITE.map((slug, i) => ({
        slug,
        label: `${slug.slice(6)} white paperboard (admin row)`,
        group: 'White Paperboard',
        thicknessMm: null,
        sortOrder: 5 + i,
        outside: '#f8fafc',
        inside: '#eef1f4',
        roughness: 0.72,
        bumpScale: 0,
        constructions: [...allConstructions],
    })),
    {
        slug: 'admin-velvet-board',
        label: 'Admin velvet board',
        group: 'White Paperboard',
        thicknessMm: null,
        sortOrder: 1,
        outside: '#111111',
        inside: '#222222',
        roughness: 0.9,
        bumpScale: 0.3,
        constructions: [...allConstructions],
    },
]);

const pickerState = (params: BoxParams, slug: string) => {
    const item = pickerMaterialGroups(params).flatMap((g) => g.items).find((i) => i.value === slug);
    return item ? (item.disabled ? 'greyed' : 'on') : 'none';
};

describe('material picker scope', () => {
    it('white 120/190/230 g library rows are hidden on Drawer 128020 and Square 10001038', () => {
        for (const slug of LIGHT_WHITE) {
            expect(boxStock(drawer, slug), slug).toBe('none');
            expect(pickerState(drawer, slug), slug).toBe('none');
            expect(boxStock(square, slug), slug).toBe('none');
            expect(pickerState(square, slug), slug).toBe('none');
            // Recorded white lists start at 210 g: no enabled leak.
            expect(boxStock(fefco0217, slug), slug).toBe('none');
            expect(pickerState(fefco0217, slug), slug).toBe('none');
            expect(boxStock(sweet, slug), slug).toBe('none');
            expect(pickerState(sweet, slug), slug).toBe('none');
            // 0427's white list starts at 210 g; lighter grades absent.
            expect(boxStock(fefco0427, slug), slug).toBe('none');
            expect(pickerState(fefco0427, slug), slug).toBe('none');
        }
    });

    it('admin rows Pacdora does not list stay out of closed-list pickers', () => {
        for (const params of [drawer, square, fefco0217, sweet, fefco0427]) {
            expect(boxStock(params, 'admin-velvet-board')).toBe('none');
            expect(pickerState(params, 'admin-velvet-board')).toBe('none');
        }
        // The store guard matches the picker/PHP closed list on
        // 10001038/150011/128020: an unlisted stock cannot be
        // selected, but a colour still can.
        for (const params of [drawer, square, fefco0427]) {
            for (const slug of ['admin-velvet-board', 'greyboard-2', 'white-120g', 'leatherette'])
                expect(isUnavailableStock(params, slug), slug).toBe(true);
            for (const slug of ['white', 'kraft', '#ff8800'])
                expect(isUnavailableStock(params, slug), slug).toBe(false);
        }
        expect(isUnavailableStock(drawer, 'white-210g')).toBe(false);
        expect(isUnavailableStock(square, 'corrugated-e')).toBe(false);
        expect(isUnavailableStock(square, 'corrugated-b')).toBe(true);
        expect(isUnavailableStock(fefco0427, 'kraft-120g')).toBe(true);
        // The recorded grades still reach those pickers.
        expect(pickerState(drawer, 'white-400g')).toBe('on');
        expect(pickerState(fefco0217, 'white-210g')).toBe('on');
        expect(pickerState(sweet, 'white-210g')).toBe('on');
        // 150011 paperboard selects at locked calipers (2026-12-28 census).
        expect(pickerState(fefco0427, 'white-210g')).toBe('on');
        expect(pickerState(fefco0427, 'kraft-120g')).toBe('greyed');
        expect(pickerState(fefco0427, 'kraft-custom')).toBe('on');
        expect(pickerState(fefco0427, 'art-custom')).toBe('on');
        expect(pickerState(fefco0427, 'corrugated-bb')).toBe('greyed');
        expect(pickerState(fefco0427, 'corrugated-bc')).toBe('greyed');
        expect(pickerState(fefco0427, 'corrugated-e')).toBe('on');
    });

    it('Drawer colour/hex keeps the measured stock thickness range, not the envelope', () => {
        // Custom colour picked from a custom stock: the slug stays in
        // measuredEditorStock (bleed key + validate/PHP range check),
        // so the stepper must not offer the 0.2-3 mm colour envelope
        // (art-custom typed to 3 mm drew paper bleed 3 at B-flute
        // caliper and then failed validation).
        const behind = (slug: string) => ({ ...drawer, measuredEditorStock: slug });
        expect(thicknessRange(behind('art-custom'), '#ff8800')).toEqual({ min: 0.2, max: 0.5, fixed: false });
        expect(thicknessRange(behind('kraft-custom'), '#ff8800')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(behind('corrugated-custom'), '#ff8800')).toEqual({ min: 0.8, max: 3, fixed: false });
        expect(thicknessRange(behind('corrugated-e'), '#ff8800')).toEqual({ min: 1.1, max: 2, fixed: false });
        // A fixed grade behind a colour stays locked at its caliper.
        expect(thicknessRange(behind('white-250g'), 'white')).toEqual({ min: 0.35, max: 0.35, fixed: true });
        expect(thicknessRange(behind('white-300g'), '#ff8800')).toEqual({ min: 0.42, max: 0.42, fixed: true });
        // No measured slug: the closed-list envelope still bounds it.
        expect(thicknessRange(drawer, '#ff8800')).toEqual({ min: 0.2, max: 3, fixed: false });
    });

    it('Flip Top Magnetic 361011 is chipboard only, with or without the profile flag', () => {
        for (const params of [flipDraft, { ...flipDraft, rigidCoreProfile: 361011 as const }]) {
            expect(isFlipTopMagnetic361011(params)).toBe(true);
            const groups = pickerMaterialGroups(params);
            expect(groups.map((g) => g.group)).toEqual(['Greyboard']);
            const slugs = groups.flatMap((g) => g.items.map((i) => i.value));
            expect(slugs.length).toBeGreaterThan(0);
            expect(slugs.every((slug) => slug.startsWith('greyboard-'))).toBe(true);
            for (const slug of [...LIGHT_WHITE, 'white-350g', 'wrap-paper', 'admin-velvet-board'])
                expect(boxStock(params, slug), slug).toBe('none');
            expect(boxStock(params, 'greyboard-2')).toBe('on');
        }
        // The magnetic gift box (36101102) is a different template and
        // keeps its generic rigid picker.
        expect(isFlipTopMagnetic361011({ ...flipDraft, style: 'rigid-magnetic-gift', rigidCoreProfile: 36101102 })).toBe(false);
    });
});
