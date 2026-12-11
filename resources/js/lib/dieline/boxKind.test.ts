import { describe, expect, it } from 'vitest';
import products from '../../fixtures/products.json';
import type { BoxParams } from '../../types/design';
import { boardThickness, boxKind, withBoard } from './boxKind';

const box = (patch: Partial<BoxParams>): BoxParams => ({
    style: 'reverse-tuck',
    length: 100,
    width: 60,
    depth: 120,
    thickness: 0.5,
    unit: 'mm',
    construction: 'folding',
    ...patch,
});

describe('boxKind', () => {
    it('sorts boxes by what they are made of', () => {
        expect(boxKind(box({}))).toBe('folding');
        expect(boxKind(box({ style: 'hinged-lid-tray' }))).toBe('tray');
        expect(boxKind(box({ style: 'envelope' }))).toBe('paper');
        expect(boxKind(box({ style: 'mailer', construction: 'corrugated' }))).toBe('mailer');
        expect(boxKind(box({ style: 'mailer' }))).toBe('tray');
        expect(boxKind(box({ style: 'rsc', construction: 'corrugated' }))).toBe('corrugated');
        expect(boxKind(box({ style: 'rigid-magnetic', construction: 'rigid' }))).toBe('rigid');
    });

    it('gives every product a kind that agrees with its construction', () => {
        for (const p of products as unknown as { slug: string; params: BoxParams }[]) {
            const kind = boxKind(p.params);
            expect([p.slug, kind === 'rigid']).toEqual([p.slug, p.params.construction === 'rigid']);
            expect([p.slug, kind === 'mailer' || kind === 'corrugated']).toEqual([p.slug, p.params.construction === 'corrugated']);
        }
    });
});

describe('the board of a rigid box', () => {
    const rigid = box({ style: 'rigid-lid-base', construction: 'rigid', thickness: 0.33, rigid: { boardThickness: 2, turnIn: 18 } });

    it('is its greyboard, not the thickness left by an older design', () => {
        expect(boardThickness(rigid)).toBe(2);
        expect(boardThickness(box({}))).toBe(0.5);
    });

    it('changes both thicknesses together and keeps the other rigid sizes', () => {
        expect(withBoard(rigid, 3)).toEqual({ thickness: 3, rigid: { boardThickness: 3, turnIn: 18 } });
        expect(withBoard(box({}), 1.5)).toEqual({ thickness: 1.5 });
    });
});
