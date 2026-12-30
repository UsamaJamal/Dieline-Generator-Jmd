import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { matchProduct } from './products';
import type { ProductItem } from './types';

const product = (slug: string, default_params: BoxParams): ProductItem => ({
    id: slug.length, name: slug, slug, style: default_params.style,
    construction: 'folding', default_params, glb_url: null, thumbnail: null,
});

// Pacdora 128030 generic drawer and 128020 Drawer Gift Box share the drawer
// style and empty options; only the drawer128020 flag tells them apart.
const generic = product('drawer-box', {
    style: 'drawer', length: 201.6, width: 101.6, depth: 50.6, thickness: 0.5, unit: 'mm', construction: 'folding',
});
// Pacdora 128020 default stock is white 210 g (t 0.27, FREE locked,
// live 2026-12-28), Manufacture 341.6 x 241.6 x 61: sleeve
// 342.11 x 639.97, tray 649.06 x 549.06. The generic 128030 drawer
// above keeps its own 0.5 board; only the gift default is 0.27.
const gift = product('drawer-gift-box', {
    style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.27, unit: 'mm', construction: 'folding', drawer128020: true,
});

describe('matchProduct drawer templates', () => {
    it('matches the 128020 white-210g default to the Drawer Gift Box card', () => {
        expect(matchProduct([generic, gift], gift.default_params)?.slug).toBe('drawer-gift-box');
        expect(matchProduct([gift, generic], gift.default_params)?.slug).toBe('drawer-gift-box');
        expect(gift.default_params.thickness).toBe(0.27);
    });
    it('keeps a resized 128020 drawer on the Drawer Gift Box card', () => {
        const params: BoxParams = { ...gift.default_params, length: 300, width: 200, depth: 50 };
        expect(matchProduct([generic, gift], params)?.slug).toBe('drawer-gift-box');
        expect(matchProduct([gift, generic], params)?.slug).toBe('drawer-gift-box');
    });
    it('keeps a resized generic drawer on the generic card', () => {
        const params: BoxParams = { ...generic.default_params, length: 300, width: 200, depth: 50 };
        expect(matchProduct([generic, gift], params)?.slug).toBe('drawer-box');
        expect(matchProduct([gift, generic], params)?.slug).toBe('drawer-box');
    });
});
