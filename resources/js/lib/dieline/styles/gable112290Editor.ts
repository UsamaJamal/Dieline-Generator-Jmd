import type { BoxParams } from '@/types/design';
import { gable112290Samples, isGable112290 } from './gable112290Profile';
import { measuredHandleSheet } from './measuredHandleSheet';
import { hinge } from './parts';

const template: Parameters<typeof measuredHandleSheet>[1] = {
    arcSegments: 192,
    layout: {
        glue: [0, 3], back: [1], 'side-1': [2, 1], front: [3, 5], 'side-2': [4, 8],
        'top-back': [5, 0], 'handle-back': [6, 12, 13], 'top-front': [7, 7], 'handle-front': [8, 14, 15],
        'top-gable-1': [9, 4], 'top-gable-2': [10, 10],
        'bottom-side-1': [11, 6], 'bottom-side-2': [12, 11], 'bottom-back': [13, 2], 'bottom-front': [14, 9],
    },
    openings: { 'top-gable-1': 3, 'top-gable-2': 4, front: 5 },
    adjust(panel) {
        // Only the preview separates the tongue for layer placement. Its
        // shoulders meet at a continuous uncut, unscored edge on the sheet.
        const front = panel('bottom-front'), tab = panel('bottom-front-tab');
        const points = front.polygon;
        front.polygon = [points[0], points[1], points.at(-2)!, points.at(-1)!];
        tab.polygon = points.slice(1, -1);
        tab.hinge = hinge(tab.polygon.at(-1)!, tab.polygon[0]);
        return [tab.hinge];
    },
};

const sheets = Object.fromEntries(Object.entries(gable112290Samples).map(([stock, row]) =>
    [stock, measuredHandleSheet(row, template)] as const,
));

export function measuredGable112290(p: BoxParams) {
    if (p.measuredEditorStock && isGable112290(p)) return sheets[p.measuredEditorStock];
}
