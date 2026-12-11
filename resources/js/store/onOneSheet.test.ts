import { makeText, sheetFrame } from '@/components/editor/objects';
import { generateDieline } from '@/lib/dieline';
import { bounds } from '@/lib/dieline/geometry';
import { buildAssembly } from '@/lib/three/assembly';
import type { BoxParams, CanvasObject, Design } from '@/types/design';
import { describe, expect, it } from 'vitest';
import products from '../fixtures/products.json';
import { onOneSheet } from './useEditorStore';

const all = products as unknown as { slug: string; params: BoxParams }[];
const object = (id: string, side: 'outside' | 'inside') => ({ id, type: 'text', side, props: { left: 10, top: 20 } }) as unknown as CanvasObject;

describe('boxes of several parts on one sheet', () => {
    // The rigid drawer is shown whole too, but its 3D pieces still ask for a sheet each (lib/three/assembly.ts).
    it.each(all.filter((p) => p.slug !== 'rigid-drawer' && generateDieline(p.params).parts?.length).map((p) => [p.slug, p.params] as const))(
        '%s is designed whole, and the 3D box is painted from that sheet',
        (_slug, params) => {
            const result = generateDieline(params);
            expect(result.combinedSheet).toBe(true);
            for (const piece of buildAssembly(params.style, result, 1, params.thickness)) expect([piece.key, piece.surface]).toEqual([piece.key, 'main']);
        },
    );

    it.each(['lid-base-box', 'rigid-lid-base', 'drawer-box'])('puts new artwork of %s on a panel, not in the gap between the parts', (slug) => {
        const result = generateDieline(all.find((p) => p.slug === slug)!.params);
        const boxes = result.panels.map((p) => bounds([p.polygon]));
        for (const side of ['outside', 'inside'] as const) {
            const { left, top } = makeText('heading', side, sheetFrame(result, side)).props as { left: number; top: number };
            const x = side === 'inside' ? result.overallSize.width - left : left;
            expect(boxes.some((b) => x > b.minX + 20 && x < b.maxX - 20 && top > b.minY + 20 && top < b.maxY - 20)).toBe(true);
        }
    });

    it.each(['lid-base-box', 'rigid-lid-base'])('moves artwork saved on the separate lid and base of %s to its place', (slug) => {
        const { params } = all.find((p) => p.slug === slug)!;
        const design = {
            source: { kind: 'parametric', params },
            outside: [object('main', 'outside')],
            inside: [],
            parts: { lid: { outside: [object('on-lid', 'outside')], inside: [] }, base: { outside: [object('on-base', 'outside')], inside: [object('in-base', 'inside')] } },
            faceColors: {},
            material: 'white',
        } as Design;
        const next = onOneSheet(design);
        const at = (part: string) => bounds(generateDieline(params).panels.filter((p) => p.part === part).map((p) => p.polygon));
        expect(next.outside.map((o) => [o.id, o.props.left, o.props.top])).toEqual([
            ['main', 10, 20],
            ['on-lid', at('lid').minX + 10, at('lid').minY + 20],
            ['on-base', at('base').minX + 10, at('base').minY + 20],
        ]);
        expect(next.inside.map((o) => o.id)).toEqual(['in-base']);
        // Once moved it stays put.
        expect(onOneSheet(next)).toBe(next);
        expect(design.outside).toHaveLength(1);
    });
});
