import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { flapFields, generateDieline } from '../dieline';
import { clashesAt, summariseClashes } from './foldCollisions';

/** The shut carton must have no flap through another, whatever sizes are set. */
describe('flap sizes shut without clashes', () => {
    const base: BoxParams = { style: 'reverse-tuck', length: 100, width: 60, depth: 140, thickness: 0.4, unit: 'mm', construction: 'folding', flapSizes: { standard: true } };
    const at = (end: 'min' | 'max', p: BoxParams): BoxParams => {
        const out = { ...p };
        for (const key of ['glue', 'glueAngle', 'tuck', 'lock', 'lockOffset', 'lockNotch', 'tuckGap', 'lockRadius', 'tuckAngle', 'tuckRadius', 'dust', 'dustGap', 'dustFoot', 'dustShoulderWidth', 'dustShoulderHeight', 'dustLidGap', 'dustLidTop', 'dustLidFoot', 'dustRelief', 'dustOffset', 'dustAngle', 'dustRadius'] as const) {
            out.flapSizes = { ...out.flapSizes, [key]: flapFields(out)[key][end] };
        }
        return out;
    };
    const boxes: [string, Partial<BoxParams>][] = [
        ['tuck', {}],
        ['Pacdora size', { length: 120, depth: 160 }],
        ['flat', { length: 200, width: 120, depth: 40 }],
        ['window', { options: { window: true } }],
        ['snap lock', { options: { bottom: 'snap-lock' } }],
        ['auto lock', { options: { bottom: 'auto-lock' } }],
        ['hang tab', { options: { hangTab: true } }],
    ];
    for (const style of ['reverse-tuck', 'straight-tuck'] as const) {
        for (const [name, extra] of boxes) {
            for (const end of ['default', 'min', 'max'] as const) {
                it(`${style}: ${name}, ${end}`, () => {
                    const p = { ...base, style, ...extra };
                    expect(summariseClashes(clashesAt(generateDieline(end === 'default' ? p : at(end, p)).panels, 1))).toEqual([]);
                });
            }
        }
    }
});
