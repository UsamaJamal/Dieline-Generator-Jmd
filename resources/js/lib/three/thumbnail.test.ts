import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from '../dieline';
import { isoDrawing } from './thumbnail';

const tuck = (options?: BoxParams['options']): BoxParams => ({
    style: 'reverse-tuck',
    length: 100,
    width: 60,
    depth: 140,
    thickness: 0.4,
    unit: 'mm',
    construction: 'folding',
    options,
});

describe('style picker thumbnails', () => {
    it('draws every panel of the folded box, back to front, inside its view box', () => {
        const result = generateDieline(tuck());
        const drawing = isoDrawing('reverse-tuck', result, 0.4);
        expect(drawing.faces).toHaveLength(result.panels.length);
        const [, , w, h] = drawing.viewBox.split(' ').map(Number);
        // An upright carton: taller than wide on screen.
        expect(h).toBeGreaterThan(w);
        for (const face of drawing.faces) expect(face.d).toMatch(/^M[-\d.]+ [-\d.]+(L[-\d.]+ [-\d.]+)+Z/);
    });

    it('keeps a window open', () => {
        const drawing = isoDrawing('reverse-tuck', generateDieline(tuck({ window: true })), 0.4);
        expect(drawing.faces.some((f) => f.d.split('M').length > 2)).toBe(true);
    });

    it('draws two-part and rigid boxes from their assembled parts', () => {
        const params: BoxParams = { style: 'lid-base', length: 200, width: 150, depth: 80, thickness: 0.5, unit: 'mm', construction: 'folding' };
        expect(isoDrawing('lid-base', generateDieline(params), 0.5).faces.length).toBeGreaterThan(0);
    });
});
