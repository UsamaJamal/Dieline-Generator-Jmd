import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline, validateParams } from './index';

// The six Pacdora boxes with a material menu. validateParams used to
// check only the global 0.1-10 mm thickness range for them, so a board
// no enabled stock allows (Drawer C-flute, Sweet BB-flute, 0427
// kraft 120 g, a custom paperboard at flute thickness) validated and
// drew. The seventh box, Flip Top Magnetic 361011, is rigid chipboard
// 0.5-4 mm and is covered at the end.
const boxes: Record<string, BoxParams> = {
    'fefco-0217': { style: 'fefco-0217', length: 302, width: 152, depth: 182, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true, options: { bottom: 'snap-lock' } },
    'fefco-0300': { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true },
    sweet: { style: 'mailer', length: 315, width: 202, depth: 80, thickness: 1.5, unit: 'mm', construction: 'corrugated', options: { sweetBox: true } },
    cosmetics: { style: 'reverse-tuck', length: 50, width: 50, depth: 45, thickness: 0.5, unit: 'mm', construction: 'folding', options: { cosmeticsJar: true } },
    // 128020's Pacdora default is white 210 g at its fixed 0.27 mm
    // caliper (live 2026-12-28); white 350 g / 0.5 mm is a selection.
    drawer: { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.27, unit: 'mm', construction: 'folding', drawer128020: true },
    'fefco-0427': { style: 'mailer', length: 315, width: 202, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated', options: { fefco0427: true } },
};

describe('material box validation', () => {
    it('accepts each box at its Pacdora default board', () => {
        for (const [name, params] of Object.entries(boxes))
            expect(validateParams(params), name).toEqual([]);
    });

    it('rejects a thickness outside the enabled-stock envelope', () => {
        // Thickest enabled board per box: 0217 custom 5, 0300 AA 9,
        // Sweet A 5, Cosmetics E/custom 1.5, Drawer B 3, 0427 A 5.
        const tooThick: Record<string, number> = {
            'fefco-0217': 6, 'fefco-0300': 10, sweet: 6, cosmetics: 3, drawer: 4, 'fefco-0427': 6,
        };
        for (const [name, params] of Object.entries(boxes)) {
            const errors = validateParams({ ...params, thickness: tooThick[name] });
            expect(errors, name).toHaveLength(1);
            expect(errors[0], name).toMatch(/for this box/);
        }
        // 0427 paperboard selects at locked calipers (2026-12-28 census:
        // white 350 g at 0.5 mm), so its floor is art 200 g / custom
        // white at 0.2 mm; kraft 120 g at 0.14 mm is below it.
        expect(validateParams({ ...boxes['fefco-0427'], thickness: 0.5 })).toEqual([]);
        expect(validateParams({ ...boxes['fefco-0427'], thickness: 0.2 })).toEqual([]);
        expect(validateParams({ ...boxes['fefco-0427'], thickness: 0.14 })).toHaveLength(1);
        // Below the thinnest grade any of them takes.
        expect(validateParams({ ...boxes.drawer, thickness: 0.1 })).toHaveLength(1);
    });

    it('enforces the selected stock range when the stock is carried in the params', () => {
        // Custom paperboard is 0.2-0.8 mm, art custom 0.2-0.5 mm,
        // custom corrugated starts at 0.8 mm, a fixed grade only at
        // its caliper, E-flute on the Cosmetics Jar tops out at 1.5.
        expect(validateParams({ ...boxes.sweet, thickness: 1.5, measuredEditorStock: 'white-custom' }))
            .toEqual(['Thickness must be between 0.2 and 0.8 mm for this material.']);
        expect(validateParams({ ...boxes.drawer, thickness: 0.8, measuredEditorStock: 'art-custom' }))
            .toEqual(['Thickness must be between 0.2 and 0.5 mm for this material.']);
        expect(validateParams({ ...boxes.drawer, thickness: 0.5, measuredEditorStock: 'corrugated-custom' }))
            .toEqual(['Thickness must be between 0.8 and 3 mm for this material.']);
        expect(validateParams({ ...boxes.cosmetics, thickness: 0.42, measuredEditorStock: 'white-350g' }))
            .toEqual(['Thickness must be 0.5 mm for this material.']);
        expect(validateParams({ ...boxes.cosmetics, thickness: 2, measuredEditorStock: 'corrugated-e' }))
            .toEqual(['Thickness must be between 1.1 and 1.5 mm for this material.']);
        // In-range selections pass. 128020's paper grades are fixed at
        // their calipers (live 2026-12-28, thickness locked): white
        // 350 g only at 0.5 mm, the white 210 g default only at 0.27.
        expect(validateParams({ ...boxes.drawer, thickness: 0.45, measuredEditorStock: 'white-350g' }))
            .toEqual(['Thickness must be 0.5 mm for this material.']);
        expect(validateParams({ ...boxes.drawer, thickness: 0.5, measuredEditorStock: 'white-350g' })).toEqual([]);
        expect(validateParams({ ...boxes.drawer, thickness: 0.35, measuredEditorStock: 'white-250g' })).toEqual([]);
        expect(validateParams({ ...boxes.drawer, thickness: 0.42, measuredEditorStock: 'white-300g' })).toEqual([]);
        expect(validateParams({ ...boxes['fefco-0300'], thickness: 7, measuredEditorStock: 'corrugated-bc' })).toEqual([]);
        expect(validateParams({ ...boxes.sweet, thickness: 5, measuredEditorStock: 'corrugated-a' })).toEqual([]);
    });

    it('rejects a greyed or unlisted stock when the caller names the material', () => {
        const greyed: [string, string, number][] = [
            ['fefco-0217', 'kraft-120g', 0.14],
            ['fefco-0300', 'corrugated-bcb', 10],
            ['sweet', 'corrugated-bb', 6],
            ['cosmetics', 'corrugated-b', 3],
            ['drawer', 'corrugated-c', 4],
            ['fefco-0427', 'kraft-120g', 0.14],
            ['fefco-0427', 'corrugated-bb', 6],
            ['fefco-0427', 'corrugated-bc', 7],
            // 128020 greyed/absent rows (live census 2026-12-28):
            // kraft 120 g is greyed, white
            // 120 g is not listed at all. White 210 g is the enabled
            // default and must pass (asserted below).
            ['drawer', 'kraft-120g', 0.14],
            ['drawer', 'corrugated-be', 5],
            ['drawer', 'white-120g', 0.27],
        ];
        for (const [name, slug, thickness] of greyed)
            expect(validateParams({ ...boxes[name], thickness }, slug), `${name} ${slug}`)
                .toEqual(['This material is not available for this box.']);
        // An enabled stock at an in-range thickness passes; a colour
        // slug is not a stock and is not rejected.
        expect(validateParams({ ...boxes.drawer, thickness: 3 }, 'corrugated-b')).toEqual([]);
        expect(validateParams({ ...boxes['fefco-0217'], thickness: 3 }, 'corrugated-b')).toEqual([]);
        expect(validateParams(boxes.drawer, 'white-210g')).toEqual([]);
        // 128020's envelope floor is 0.2 mm (thinnest enabled stock;
        // kraft 120 g at 0.14 mm is greyed), top is B-flute 3 mm.
        expect(validateParams({ ...boxes.drawer, thickness: 0.14 })).toHaveLength(1);
        expect(validateParams({ ...boxes.drawer, thickness: 0.19 })).toHaveLength(1);
        expect(validateParams({ ...boxes.drawer, thickness: 0.2 })).toEqual([]);
        expect(validateParams({ ...boxes['fefco-0427'], thickness: 0.5 }, 'white-350g')).toEqual([]);
        expect(validateParams({ ...boxes['fefco-0427'], thickness: 0.8 }, 'white-custom')).toEqual([]);
        expect(validateParams(boxes.cosmetics, 'white')).toEqual([]);
        // generateDieline enforces it too, cache or no cache.
        expect(() => generateDieline({ ...boxes.drawer, thickness: 4 })).toThrow(/for this box/);
        generateDieline({ ...boxes.drawer, thickness: 3 });
        expect(() => generateDieline({ ...boxes.drawer, thickness: 3 }, 'corrugated-c')).toThrow(/not available/);
    });

    it('rejects a greyed or unlisted stock smuggled behind a colour on closed-list boxes', () => {
        // 150011 and 128020 have closed lists like 10001038 (census
        // 2026-12-28): measuredEditorStock is state-checked even when
        // the caller names only a colour, and a board slug outside
        // the stock pattern (greyboard-2) does not leak either.
        const smuggled: [string, string, number][] = [
            ['drawer', 'kraft-120g', 0.5], ['drawer', 'corrugated-be', 0.5],
            ['drawer', 'corrugated-c', 0.5], ['drawer', 'greyboard-2', 2],
            ['fefco-0427', 'kraft-120g', 0.5], ['fefco-0427', 'greyboard-2', 2],
        ];
        for (const [name, slug, thickness] of smuggled)
            expect(validateParams({ ...boxes[name], thickness, measuredEditorStock: slug }, 'white'), `${name} ${slug}`)
                .toEqual(['This material is not available for this box.']);
        for (const slug of ['kraft-custom', 'art-custom'])
            expect(validateParams({ ...boxes['fefco-0427'], thickness: 0.5, measuredEditorStock: slug }, 'white'), slug)
                .toEqual([]);
        for (const name of ['drawer', 'fefco-0427']) {
            expect(validateParams({ ...boxes[name], thickness: 2 }, 'greyboard-2'), name)
                .toEqual(['This material is not available for this box.']);
            // An enabled measured stock at its caliper still passes
            // behind a colour; at the wrong caliper it does not.
            expect(validateParams({ ...boxes[name], thickness: 0.5, measuredEditorStock: 'white-350g' }, 'white'), name)
                .toEqual([]);
            expect(validateParams({ ...boxes[name], thickness: 0.27, measuredEditorStock: 'white-350g' }, 'white'), name)
                .toEqual(['Thickness must be 0.5 mm for this material.']);
        }
    });

    it('rejects a measured stock that disagrees with the Drawer material', () => {
        // 128020 bleed keys off measuredEditorStock (paper 3 mm,
        // corrugated 5 mm), so an enabled-but-different measured
        // stock behind an enabled material drew the wrong design
        // area while validation passed: white-210g at its 0.27 mm
        // caliper carrying corrugated-b, and the 0.8 mm overlap
        // where kraft-custom and corrugated-custom ranges both fit.
        expect(validateParams({ ...boxes.drawer, measuredEditorStock: 'corrugated-b' }, 'white-210g'))
            .toEqual(['This material is not available for this box.']);
        expect(validateParams({ ...boxes.drawer, thickness: 0.8, measuredEditorStock: 'corrugated-custom' }, 'kraft-custom'))
            .toEqual(['This material is not available for this box.']);
        expect(validateParams({ ...boxes.drawer, thickness: 3, measuredEditorStock: 'white-210g' }, 'corrugated-b'))
            .toEqual(['This material is not available for this box.']);
        expect(validateParams({ ...boxes.drawer, measuredEditorStock: '' }, 'white-210g'))
            .toEqual(['This material is not available for this box.']);
        // A colour measured slug behind a stock material disagrees
        // too: corrugated-custom at 0.8 mm carrying 'white' drew
        // the 3 mm paper bleed instead of the 5 mm corrugated one.
        expect(validateParams({ ...boxes.drawer, thickness: 0.8, measuredEditorStock: 'white' }, 'corrugated-custom'))
            .toEqual(['This material is not available for this box.']);
        expect(validateParams({ ...boxes.drawer, thickness: 0.8, measuredEditorStock: '#aabbcc' }, 'corrugated-custom'))
            .toEqual(['This material is not available for this box.']);
        expect(validateParams({ ...boxes.drawer, thickness: 0.8, measuredEditorStock: 'corrugated-custom' }, 'corrugated-custom'))
            .toEqual([]);
        // The agreeing pair and the colour-behind-measured path pass.
        expect(validateParams({ ...boxes.drawer, measuredEditorStock: 'white-210g' }, 'white-210g')).toEqual([]);
        expect(validateParams({ ...boxes.drawer, measuredEditorStock: 'white-210g' }, 'white')).toEqual([]);
    });

    it('keeps saved designs at recorded calipers valid', () => {
        // 112310 B/C/BE/A are greyed in the picker now, but their
        // recorded geometry is kept for saved designs: at their
        // calipers, with the stock carried in the params, they still
        // validate and draw (custom corrugated reaches 5 mm there).
        for (const [slug, thickness] of [['corrugated-b', 3], ['corrugated-c', 4], ['corrugated-a', 5]] as const) {
            const params = { ...boxes['fefco-0217'], thickness, measuredEditorStock: slug };
            expect(validateParams(params), slug).toEqual([]);
            if (slug === 'corrugated-b')
                expect(generateDieline(params).overallSize.width).toBeGreaterThan(0);
        }
    });

    it('leaves the Flip Top Magnetic chipboard range at 0.5-4 mm', () => {
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        expect(validateParams(flip)).toEqual([]);
        for (const board of [0.5, 4])
            expect(validateParams({ ...flip, thickness: board, rigid: { ...flip.rigid!, boardThickness: board } })).toEqual([]);
        expect(validateParams({ ...flip, thickness: 4.5, rigid: { ...flip.rigid!, boardThickness: 4.5 } }))
            .toContain('Chipboard must be between 0.5 and 4 mm for this box.');
    });
});
