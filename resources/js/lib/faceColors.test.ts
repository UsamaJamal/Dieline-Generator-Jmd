import { describe, expect, it } from 'vitest';
import { faceColorFor, faceColorKey } from './faceColors';

describe('faceColors', () => {
    it('keys colours by side and panel', () => {
        expect(faceColorKey('outside', 'lid')).toBe('outside:lid');
        expect(faceColorKey('inside', 'lid')).toBe('inside:lid');
    });

    it('keeps the two sides of a panel independent', () => {
        const colors = { 'outside:lid': '#ff0000', 'inside:lid': '#00ff00' };
        expect(faceColorFor(colors, 'outside', 'lid')).toBe('#ff0000');
        expect(faceColorFor(colors, 'inside', 'lid')).toBe('#00ff00');
    });

    it('returns undefined when a side has no colour', () => {
        const colors = { 'outside:lid': '#ff0000' };
        expect(faceColorFor(colors, 'inside', 'lid')).toBeUndefined();
        expect(faceColorFor(colors, 'outside', 'base')).toBeUndefined();
    });

    it('reads a legacy bare key as the outside colour only', () => {
        const colors = { lid: '#0000ff' };
        expect(faceColorFor(colors, 'outside', 'lid')).toBe('#0000ff');
        expect(faceColorFor(colors, 'inside', 'lid')).toBeUndefined();
    });

    it('lets a per-side key override a legacy bare key', () => {
        const colors = { lid: '#0000ff', 'outside:lid': '#ff0000' };
        expect(faceColorFor(colors, 'outside', 'lid')).toBe('#ff0000');
    });
});
