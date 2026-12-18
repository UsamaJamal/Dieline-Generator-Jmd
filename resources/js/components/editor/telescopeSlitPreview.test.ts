import { Path } from 'fabric';
import { describe, expect, it } from 'vitest';
import { generateDieline, mirrorPathX } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { telescopeSlits, visibleTelescopeSlits } from './telescopeSlitPreview';

const box: BoxParams = { style: 'fefco-0300', length: 300, width: 200, depth: 60, thickness: 1, unit: 'mm', construction: 'folding' };

describe('telescope slit screen preview', () => {
    it.each([false, true])('shows distinct slit edges without changing cut geometry (inside: %s)', (inside) => {
        const result = generateDieline(box);
        const width = result.overallSize.width;
        const slits = telescopeSlits(result.panels, width, inside);
        expect(slits).toHaveLength(8);
        const commands = new Path(inside ? mirrorPathX(result.cutPath, width) : result.cutPath).path;
        const original = JSON.stringify(commands);
        const preview = visibleTelescopeSlits(commands, slits, 0.5);
        for (const slit of slits) {
            const expectedEdge = slit.wall + Math.sign(slit.edge - slit.wall) * 3;
            expect(preview.some((command) => (command[0] === 'M' || command[0] === 'L') && Math.abs(command[1] - expectedEdge) < 0.0001 && command[2] >= slit.top && command[2] <= slit.bottom)).toBe(true);
            const curve = preview.find((command) => command[0] === 'C' && Math.abs((command[1] + command[5]) / 2 - slit.wall) < 0.0001 && Math.abs(command[2] - slit.closedY) < 4);
            expect(curve).toBeDefined();
        }
        expect(JSON.stringify(commands)).toBe(original);
        expect(preview.filter((command) => command[0] === 'C')).toHaveLength(8);
        expect(visibleTelescopeSlits(commands, slits, 4).filter((command) => command[0] === 'C')).toHaveLength(8);
    });
});
