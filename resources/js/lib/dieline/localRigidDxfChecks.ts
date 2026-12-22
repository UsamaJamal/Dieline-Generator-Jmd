import DxfParser, { type ILineEntity } from 'dxf-parser';
import { expect } from 'vitest';
import type { DielineResult } from '@/types/design';
import { dielineToDxf } from '../export/dxf';

// Validate the actual exported entities, not just the editor's visible bleed path.
export function inspect(sheet: DielineResult, part: string, unprintedBottomMm = 0) {
    const parsed = new DxfParser().parseSync(dielineToDxf(sheet))!;
    expect(parsed.header.$INSUNITS).toBe(4);
    const layer = (name: string) => parsed.entities.filter((line): line is ILineEntity => line.type === 'LINE' && line.layer === name);
    const cut = layer('CUT'), crease = layer('FOLD'), bleed = layer('BLEED');
    expect(cut.length, part).toBeGreaterThan(0);
    expect(crease.length > 0, part).toBe(part !== 'liner');
    expect(bleed.length > 0, part).toBe(!part.endsWith('-board'));
    for (const lines of [cut, crease, bleed]) {
        expect(lines.every(line => line.vertices.every(v => Number.isFinite(v.x) && Number.isFinite(v.y)))).toBe(true);
    }
    const width = sheet.overallSize.width, height = sheet.overallSize.height;
    for (const axis of ['x', 'y'] as const) {
        const values = cut.flatMap(l => l.vertices.map(v => v[axis]));
        const lo = Math.min(...values), hi = Math.max(...values);
        expect(hi - lo, part + ' ' + axis).toBeCloseTo(axis === 'x' ? width : height, 2);
        if (part !== 'combined' && bleed.length) {
            const boundary = bleed.flatMap(l => l.vertices.map(v => v[axis]));
            const margin = lo - Math.min(...boundary);
            if (axis === 'y' && unprintedBottomMm) expect(margin, part + ' lower print edge').toBeCloseTo(3 - unprintedBottomMm, 3);
            else expect(margin, part + ' ' + axis).toBeGreaterThan(2.99);
            expect(Math.max(...boundary) - hi, part + ' ' + axis).toBeGreaterThan(2.99);
        }
    }
    const total = (lines: ILineEntity[]) => lines.reduce((sum, { vertices: [a, b] }) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
    return {
        width, height, cut: cut.length, crease: crease.length, bleed: bleed.length,
        cutLength: total(cut), creaseLength: total(crease), bleedLength: total(bleed),
    };
}
