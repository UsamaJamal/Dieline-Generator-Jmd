import { expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { svgPathToPolylines } from './svgPath';
import profiles from './reference/display-15130001-editor.json';

const slug = 'tuck-top-display-box';
const fresh = newBoxParams(catalogueMeasurement(added[slug] as BoxParams, slug)!.params);
const stock = 'corrugated-n';
const row = profiles[stock];
const make = (bleed: number) => generateDieline(drawingForMaterial({
    ...fresh, thickness: row.t, flapSizes: { ...fresh.flapSizes, bleed },
}, stock));

it('15130001 N retains the full thumb cut and a 3 mm safe inset at the crown', () => {
    const sheet = make(row.bleedMm);
    const notch = svgPathToPolylines(row.cut)[0].pts.filter(p =>
        p.x > row.scores[12][0] && p.x < row.scores[17][0] && p.y > row.scores[12][1]);
    const lid = sheet.panels.find(p => p.id === 'lid-front')!;
    expect(lid.polygon).toHaveLength(notch.length + 4);
    const centre = row.w / 2;
    const crown = Math.min(...notch.map(p => p.y));
    expect(crown).toBeCloseTo(row.h - 7.5, 3);
    const inset = svgPathToPolylines(sheet.safePath).flatMap(p => p.pts)
        .filter(p => Math.abs(p.x - centre) < 0.1 && p.y > row.scores[12][1]);
    expect(Math.max(...inset.map(p => p.y))).toBeCloseTo(crown - 3, 2);
});

it('15130001 N keeps cut, score, panel and safe geometry when print bleed changes', () => {
    const measured = make(5);
    for (const bleed of [0, 3]) {
        const changed = make(bleed);
        expect(changed.bleed).toBe(bleed);
        expect(changed.dxfBleed).toBe(bleed > 0);
        expect(Boolean(changed.bleedPath)).toBe(bleed > 0);
        expect(changed.bleedPath).not.toBe(measured.bleedPath);
        expect(changed.cutPath).toBe(measured.cutPath);
        expect(changed.creasePaths).toEqual(measured.creasePaths);
        expect(changed.panels).toEqual(measured.panels);
        expect(changed.safePath).toBe(measured.safePath);
    }
});
