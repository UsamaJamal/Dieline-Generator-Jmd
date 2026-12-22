import { expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { catalogueMeasurement } from './catalogueMeasurements';

// Fresh installs run MoreBoxStylesSeeder during migrations and ProductSeeder afterwards.
// The original measured catalogue predates the changes to these three factory defaults.
const seeds: [string, BoxParams, Partial<BoxParams>][] = [
    ['party-favor-box', earlier['party-favor-box'] as BoxParams, { thickness: .5 }],
    ['double-door-luxury-box', added['double-door-luxury-box'] as BoxParams, { rigid: undefined }],
    ['magnetic-gift-box', added['magnetic-gift-box'] as BoxParams, { length: 184, width: 104, depth: 42.15 }],
];

it.each(seeds)('opens the verified preset for the current %s seed', (slug, original, changes) => {
    const seeded = { ...original, ...changes };
    const before = structuredClone(seeded);
    const verified = catalogueMeasurement(original, slug);
    expect(verified).toBeDefined();
    expect(catalogueMeasurement(seeded, slug)).toEqual(verified);
    expect(seeded).toEqual(before);
    expect(catalogueMeasurement({ ...seeded, width: seeded.width + 1 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seeded, flapSizes: { bleed: 6 } }, slug)).toBeUndefined();
});

it('leaves an edited magnetic gift seed at its chosen settings', () => {
    const [slug, original, changes] = seeds[2];
    const edited = { ...original, ...changes, rigid: { ...original.rigid!, turnIn: 22 } };
    expect(catalogueMeasurement(edited, slug)).toBeUndefined();
});
