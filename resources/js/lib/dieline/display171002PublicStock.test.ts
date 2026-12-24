import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDisplay } from './styles/trays-extra';
import { drawingForMaterial } from './catalogueMeasurements';
import stocks from './reference/display-171002-stock.json';

it.each(Object.entries(stocks))('uses the selected stock for the 312 mm display tray: %s', (stock, grade) => {
    const p: BoxParams = { style: 'display', construction: 'folding', unit: 'mm', length: 312, width: 202, depth: 101,
        measuredPaperPreset: true, thickness: grade.t };
    const sheet = generateDisplay(drawingForMaterial(p, stock));
    expect(sheet.overallSize.width).toBe(404);
    expect(sheet.panels.some(panel => panel.id === 'front-band')).toBe(!grade.openLocks);
    if (stock === 'white-210g') expect(sheet.overallSize.height).toBe(620);
});
