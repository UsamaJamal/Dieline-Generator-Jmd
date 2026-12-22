import { expect, it } from 'vitest';
import archive from '@/fixtures/dielines/mailer-150010-folds.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { freshEditorProductSource, measuredMailerEditorInputs, measuredMailerEditorSheet } from './mailer150010Proof';
import { svgPathToPolylines } from './svgPath';

// Independent native DXF measurements, mm from top left. See mailer-150010-archive.md.
const reference: BoxParams = { style: 'mailer', construction: 'corrugated', unit: 'mm', length: 315, width: 202, depth: 62, thickness: 1.5 };
const fresh = (params: BoxParams) => freshEditorProductSource(params, 'mailer-box', 'mailer-box');
function normalized([x, y, x2, y2]: number[]) {
    const ordered = x < x2 || (x === x2 && y < y2) ? [x, y, x2, y2] : [x2, y2, x, y];
    return ordered.map(v => v.toFixed(4)).join(',');
}

it.each(archive)('150010 $material $mode has the archived sheet size and every native crease', ({ material, thickness, mode, sheet, folds }) => {
    const params = { ...reference, thickness };
    const inputs = measuredMailerEditorInputs(fresh(params), material, mode === 'inside' ? 'inside' : 'manufacture');
    const selected = { ...params, ...inputs };
    const actual = measuredMailerEditorSheet(fresh(selected), material, generateDieline(selected))!;
    expect(actual.mode).toBe(mode);
    expect([actual.sheet.overallSize.width, actual.sheet.overallSize.height]).toEqual(sheet);
    const paths = actual.sheet.creasePaths.flatMap(path => svgPathToPolylines(path));
    const lines = paths.flatMap(({ pts }) => pts.slice(1).map((q, i) => [pts[i].x, pts[i].y, q.x, q.y]));
    expect(lines.map(normalized).sort()).toEqual(folds.map(normalized).sort());
});

it('keeps E Inside separate from the E Manufacture and B Inside reference vectors', () => {
    const ordinary = generateDieline(reference);
    expect(measuredMailerEditorSheet(fresh(reference), 'corrugated-e', ordinary)).toBeUndefined();
    expect(ordinary.sizes?.inner).toEqual({ length: 315, width: 202, depth: 62 });
});
