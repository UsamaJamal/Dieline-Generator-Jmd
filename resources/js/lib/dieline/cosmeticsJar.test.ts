import { expect, it } from 'vitest';
import { flapFields, generateDieline } from './index';
import type { BoxParams, FlapKey } from '../../types/design';

it('applies the Square Cosmetics Jar reference flap dimensions to the generated carton', () => {
    const params: BoxParams = { style: 'reverse-tuck', length: 50, width: 50, depth: 45, thickness: 0.5, construction: 'folding', unit: 'mm', options: { cosmeticsJar: true } };
    const fields = flapFields(params);
    const reference = { glue: 13, glueAngle: 15, tuck: 11, lock: 6, tuckRadius: 6, tuckAngle: 0, tuckGap: 0.5, lockOffset: 0.75, lockNotch: 0.5, lockRadius: 0.5, dust: 25, dustRadius: 7, dustAngle: 13, dustGap: 0.3, dustFoot: 4, dustShoulderWidth: 3, dustShoulderHeight: 3, dustLidGap: 3.5, dustLidTop: 4.5, dustLidFoot: 3.5, dustRelief: 0.65, dustOffset: 0.5, bleed: 3 };
    for (const [key, value] of Object.entries(reference)) expect(fields[key as FlapKey].value, key).toBe(value);
    const result = generateDieline(params);
    expect(result.panels.find((panel) => panel.id === 'top-lid')?.parentId).toBe('back');
    expect(result.cutPath.length).toBeGreaterThan(0);
});
