import type { BoxParams } from '@/types/design';
import grades from '../reference/carry-121082-editor-grades.json';
import row from '../reference/carry-121082-editor.json';
import { measuredHandleSheet } from './measuredHandleSheet';
import { dims } from './parts';

export function carry121082Profile(p: BoxParams) {
    if (p.style !== 'carry-handle' || p.construction !== 'folding' || !p.measuredPaperPreset || !p.flapSizes?.standard
        || !p.carryStock || !Object.hasOwn(profiles, p.carryStock) || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([key, value]) => value !== undefined && !['standard', 'gableBleed'].includes(key))) return;
    const profile = profiles[p.carryStock];
    const { L, W, D, t } = dims(p);
    if ([L, W, D, t].every((value, i) => Math.abs(value - [...row.input, profile.sample.t][i]) < 1e-6)) return profile;
}

const template: Parameters<typeof measuredHandleSheet>[1] = {
    arcSegments: 128,
    layout: {
        base: [0], back: [1, 0], front: [2, 2], 'top-back': [3, 5], 'top-front': [4, 8],
        'handle-back': [5, 10, 11], 'handle-front': [6, 12, 13], left: [7, 3], right: [8, 1],
        'left-flap': [9, 15], 'right-flap': [10, 16],
        'back-ear-left': [11, 4], 'back-ear-right': [12, 6],
        'front-ear-left': [13, 9], 'front-ear-right': [14, 7], 'back-grip-upper': [15, 14],
    },
    openings: { 'left-flap': 3, 'right-flap': 4 },
};

const measuredE = measuredHandleSheet(row, {
    ...template,
    adjust(panel) {
        // The grip's flared ends catch the opposite rounded opening if folded inward.
        panel('back-grip-upper').foldAngle = -90;
        // The ear hinges are already one 1.5 mm board in from each wall.
        // Lift only the front ear so the two overlapping tips sit a board apart.
        panel('back-ear-left').stackLayer = panel('back-ear-right').stackLayer = 0;
        return [];
    },
});

// Each stock has its own slot radii, roof and ear outlines. Keep the
// original E-flute adjustments confined to that measured preset.
const profiles = Object.fromEntries(Object.entries({ ...grades, [row.stock]: row }).map(([stock, sample]) =>
    [stock, { sample, draw: stock === row.stock ? measuredE : measuredHandleSheet(sample, template) }] as const,
));
