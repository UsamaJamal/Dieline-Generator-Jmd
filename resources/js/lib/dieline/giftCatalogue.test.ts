import { describe, expect, it } from 'vitest';
import products from '../../fixtures/products.json';
import type { BoxParams } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { generateDieline } from './index';

const slugs = [
    'sweet-box', 'square-cosmetics-jar-box', 'face-cream-open-tuck-end-box',
    'flip-top-magnetic-gift-box', 'drawer-gift-box', 'fefco-0427-roll-end-tray',
    'square-gift-cake-box-with-lid', 'double-snap-lock-auto-bottom-flip-top-box',
];

describe('gift catalogue references', () => {
    it.each(slugs)('%s generates a cut sheet and a folded assembly', (slug) => {
        const product = products.find((item) => item.slug === slug);
        expect(product).toBeDefined();
        const params = product!.params as BoxParams;
        const result = generateDieline(params);
        expect(result.cutPath.length).toBeGreaterThan(0);
        expect(result.creasePaths.length).toBeGreaterThan(0);
        expect(result.panels.length).toBeGreaterThan(0);
        expect(buildAssembly(params.style, result, 1, params.thickness).length).toBeGreaterThan(0);
    });
});
