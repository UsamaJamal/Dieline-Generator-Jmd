// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { BoxBasics } from './BoxSettings';

const frontTab: BoxParams = {
    style: 'flip-top', construction: 'folding', unit: 'mm',
    length: 750, width: 100, depth: 25, thickness: 0.5,
};

it('hides the two extra sections on the Front Tab Lock box, including older designs', () => {
    for (const params of [frontTab, { ...frontTab, frontTab151120: true as const }]) {
        const html = renderToStaticMarkup(<BoxBasics params={params} errors={[]} />);
        expect(html).not.toContain('Style options');
        expect(html).not.toContain('Lamination');
        expect(html).toContain('Choose material');
        expect(html).toContain('Thickness');
    }
});

it('keeps the sections available to other boxes using the flip-top style', () => {
    const variants: Partial<BoxParams>[] = [
        { options: { lockFlipTop: true } },
        { hanging102052: true },
        { flipTop158230: true },
    ];
    for (const variant of variants) {
        const html = renderToStaticMarkup(<BoxBasics params={{ ...frontTab, ...variant }} errors={[]} />);
        expect(html).toContain('Style options');
        expect(html).toContain('Lamination');
    }
});
