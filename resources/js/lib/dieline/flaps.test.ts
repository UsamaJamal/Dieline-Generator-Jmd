import { describe, expect, it } from 'vitest';
import type { BoxParams, FlapSizes } from '../../types/design';
import { bounds } from './geometry';
import { convertFlaps, flapFields, flapGroups, generateDieline, newBoxParams, resetFlaps, resolveFlaps } from './index';

const box = (flapSizes?: FlapSizes, extra: Partial<BoxParams> = {}): BoxParams => ({
    style: 'reverse-tuck', length: 120, width: 60, depth: 160, thickness: 0.5, unit: 'mm', construction: 'folding', ...extra, ...(flapSizes ? { flapSizes } : {}),
});
const size = (p: BoxParams, id: string) => bounds([generateDieline(p).panels.find((x) => x.id === id)!.polygon]);
/** How far a flap reaches past its crease. */
const reach = (p: BoxParams, id: string) => {
    const panel = generateDieline(p).panels.find((x) => x.id === id)!;
    const y = panel.hinge!.a.y;
    const b = bounds([panel.polygon]);
    return Math.max(y - b.minY, b.maxY - y);
};

describe('flap sizes of the tuck end boxes', () => {
    it("gives new boxes Pacdora 100010's flaps", () => {
        const p = newBoxParams(box());
        expect(p.flapSizes).toEqual({ standard: true });
        expect(size(p, 'glue').width).toBeCloseTo(16, 2);
        for (const id of ['top-tuck', 'bottom-tuck']) expect(reach(p, id)).toBeCloseTo(15, 2);
        for (const id of ['top-dust-1', 'top-dust-2', 'bottom-dust-1', 'bottom-dust-2']) expect(reach(p, id)).toBeCloseTo(38, 2);
    });

    it('leaves a saved design without flap sizes as it was', () => {
        expect(size(box(), 'glue').width).toBeCloseTo(14, 2);
        expect(reach(box(), 'top-dust-1')).toBeCloseTo(45.9, 2);
        const f = flapFields(box());
        expect([f.glue.value, f.tuck.value, f.dust.value]).toEqual([14, 21.5, 45.9]);
    });

    it('draws each size that is set, top and bottom alike', () => {
        const p = box({ standard: true, glue: 20, tuck: 25, dust: 30 });
        expect(size(p, 'glue').width).toBeCloseTo(20, 2);
        expect(reach(p, 'top-tuck')).toBeCloseTo(25, 2);
        expect(reach(p, 'bottom-tuck')).toBeCloseTo(25, 2);
        expect(reach(p, 'top-dust-2')).toBeCloseTo(30, 2);
        expect(reach(p, 'bottom-dust-1')).toBeCloseTo(30, 2);
    });

    it("draws the tuck and its lock cut as Pacdora's export does", () => {
        // auto_lock_bottom_box 120.6 x 60.6 x 161.6: tuck side 0.5 in, cut 0.75 above the crease, 8 long
        // with an r 0.5 corner, ending 0.5 past the crease.
        const f = flapFields(box({ standard: true }));
        expect([f.tuck, f.lock, f.tuckRadius, f.tuckAngle, f.tuckGap, f.lockOffset, f.lockNotch, f.lockRadius].map((v) => v.value)).toEqual([15, 8, 8, 0, 0.5, 0.75, 0.5, 0.5]);
        const { panels } = generateDieline(box({ standard: true }));
        const lid = panels.find((x) => x.id === 'top-lid')!;
        const tuck = panels.find((x) => x.id === 'top-tuck')!;
        const edge = bounds([lid.polygon]);
        expect(bounds([tuck.polygon]).minX - edge.minX).toBeCloseTo(0.5, 2);
        expect(tuck.hinge!.a.x - edge.minX).toBeCloseTo(8, 2);
        expect(tuck.hinge!.a.y - edge.minY).toBeCloseTo(0.75, 2);
        expect(Math.max(lid.slits![0].a.y, lid.slits![0].b.y) - tuck.hinge!.a.y).toBeCloseTo(0.5, 2);
    });

    it('draws each size of the tuck and its lock cut that is set, top and bottom alike', () => {
        const p = box({ standard: true, tuck: 20, tuckAngle: 20, tuckRadius: 3, tuckGap: 2, lock: 12, lockOffset: 2, lockNotch: 3, lockRadius: 1.5 });
        const { panels } = generateDieline(p);
        for (const end of ['top', 'bottom']) {
            const lid = panels.find((x) => x.id === `${end}-lid`)!;
            const tuck = panels.find((x) => x.id === `${end}-tuck`)!;
            const [l, k] = [bounds([lid.polygon]), bounds([tuck.polygon])];
            const crease = tuck.hinge!.a.y;
            const cut = end === 'top' ? l.minY : l.maxY;
            const free = end === 'top' ? k.minY : k.maxY;
            expect(k.minX - l.minX).toBeCloseTo(2, 2);
            expect(Math.abs(crease - cut)).toBeCloseTo(2, 2);
            expect(Math.abs(free - crease)).toBeCloseTo(20, 2);
            expect(tuck.hinge!.a.x - l.minX).toBeCloseTo(12, 2);
            const ys = lid.slits!.flatMap((s) => [s.a.y, s.b.y]);
            expect(Math.max(...ys.map((y) => Math.abs(y - cut)))).toBeCloseTo(5, 2);
            // The sides lean in by the angle over their height, then the corner's rounding.
            const flat = tuck.polygon.filter((q) => Math.abs(q.y - free) < 0.01).map((q) => q.x);
            expect(Math.min(...flat) - k.minX).toBeCloseTo(18 * Math.tan(Math.PI / 9) + 3 * Math.tan(Math.PI / 4 - Math.PI / 18), 1);
        }
        // Each size still works at its limits.
        for (const key of ['tuckAngle', 'tuckRadius', 'tuckGap', 'lock', 'lockOffset', 'lockNotch', 'lockRadius'] as const) {
            for (const v of [0, 999]) {
                const r = generateDieline(box({ standard: true, [key]: v }));
                for (const panel of r.panels) for (const q of panel.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
                expect(r.panels).toHaveLength(13);
            }
        }
    });

    it("draws the dust flap as Pacdora's export does", () => {
        // auto_lock_bottom_box 120.6 x 60.6 x 161.6, side 1: from its crease's start by the back wall.
        const p = box({ standard: true, dust: 38 }, { width: 60.6, length: 120.6 });
        const f = flapFields(p);
        const keys = ['dustRadius', 'dustAngle', 'dustGap', 'dustFoot', 'dustShoulderWidth', 'dustShoulderHeight', 'dustLidGap', 'dustLidTop', 'dustLidFoot', 'dustRelief', 'dustOffset'] as const;
        expect(keys.map((k) => f[k].value)).toEqual([9, 13, 0.3, 6, 3, 3, 3.5, 4.5, 3.5, 0.65, 0.5]);
        const { panels } = generateDieline(p);
        const at = (id: string) => panels.find((x) => x.id === id)!;
        const wall = bounds([at('side-1').polygon]);
        const flap = at('top-dust-1').polygon.map((q) => [q.x - wall.minX, wall.minY - q.y]);
        for (const [x, y] of [[1.065, 0], [3.5, 3.5], [4.5, 38], [57.3, 9], [60.3, 6], [60.3, 0]]) {
            expect(Math.min(...flap.map((q) => Math.hypot(q[0] - x, q[1] - y)))).toBeLessThan(0.02);
        }
        expect(wall.minY - at('top-lid').hinge!.a.y).toBeCloseTo(0.5, 2);
        expect(at('bottom-lid').hinge!.a.y - wall.maxY).toBeCloseTo(0.5, 2);
    });

    it('draws each size of the dust flap that is set, top and bottom alike', () => {
        const set = { dustGap: 2, dustFoot: 8, dustShoulderWidth: 5, dustShoulderHeight: 4, dustLidGap: 7, dustLidTop: 10, dustLidFoot: 6, dustRelief: 3, dustOffset: 1 };
        const { panels } = generateDieline(box({ standard: true, ...set }));
        const at = (id: string) => panels.find((x) => x.id === id)!;
        for (const [id, wallId, flip] of [['top-dust-1', 'side-1', false], ['bottom-dust-1', 'side-1', true], ['bottom-dust-2', 'side-2', false]] as const) {
            const wall = bounds([at(wallId).polygon]);
            const top = id.startsWith('top');
            const flap = at(id).polygon.map((q) => [flip ? wall.maxX - q.x : q.x - wall.minX, top ? wall.minY - q.y : q.y - wall.maxY]);
            const w = wall.width;
            for (const [x, y] of [[3 + Math.sqrt(8), 0], [7, 6], [10, 38], [w - 7, 12], [w - 2, 8], [w - 2, 0]]) {
                expect(Math.min(...flap.map((q) => Math.hypot(q[0] - x, q[1] - y)))).toBeLessThan(0.02);
            }
            // The round relief bites into the wall, a radius from the lid's crease.
            const bite = at(wallId).polygon.filter((q) => (top ? q.y > wall.minY + 0.5 && q.y < wall.minY + 10 : q.y < wall.maxY - 0.5 && q.y > wall.maxY - 10));
            const deepest = Math.max(...bite.map((q) => (top ? q.y - wall.minY : wall.maxY - q.y)));
            expect(deepest).toBeCloseTo(2, 1);
        }
        for (const key of Object.keys(set)) {
            for (const v of [0, 999]) {
                const r = generateDieline(box({ standard: true, [key]: v }));
                for (const panel of r.panels) for (const q of panel.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
            }
        }
    });

    it('gives a straight tuck box the same flaps, both lids on the front', () => {
        const straight = (flapSizes?: FlapSizes) => box(flapSizes, { style: 'straight-tuck' });
        expect(newBoxParams(straight()).flapSizes).toEqual({ standard: true });
        // A saved design without flap sizes keeps its older flaps.
        expect(size(straight(), 'glue').width).toBeCloseTo(14, 2);
        expect(reach(straight(), 'top-dust-1')).toBeCloseTo(45.9, 2);

        const set = { glue: 20, tuck: 25, dust: 30, tuckGap: 2, lock: 12, dustGap: 2, dustLidGap: 7, dustLidFoot: 6, dustRelief: 3, dustOffset: 1, bleed: 5 };
        for (const p of [straight({ standard: true }), straight({ standard: true, ...set })]) {
            const f = resolveFlaps(p);
            const result = generateDieline(p);
            const at = (id: string) => result.panels.find((x) => x.id === id)!;
            const front = bounds([at('front').polygon]);
            const wall = bounds([at('side-1').polygon]);
            expect(size(p, 'glue').width).toBeCloseTo(f.glue, 2);
            for (const end of ['top', 'bottom']) {
                expect(reach(p, `${end}-tuck`)).toBeCloseTo(f.tuck, 2);
                expect(bounds([at(`${end}-lid`).polygon]).minX).toBeCloseTo(front.minX, 2);
                for (const n of ['1', '2']) expect(reach(p, `${end}-dust-${n}`)).toBeCloseTo(f.dust, 2);
                // The front wall reaches both lids' creases, `dustOffset` past the side walls' ends.
                const y = at(`${end}-lid`).hinge!.a.y;
                expect(end === 'top' ? front.minY : front.maxY).toBeCloseTo(y, 2);
                expect(end === 'top' ? wall.minY - y : y - wall.maxY).toBeCloseTo(f.dustOffset, 2);
                // The dust flap's lid end is the one by the front wall, top and bottom.
                const xs = [at(`${end}-dust-1`).hinge!.a.x, at(`${end}-dust-1`).hinge!.b.x].sort((a, b) => a - b);
                expect(xs[0] - wall.minX).toBeCloseTo(f.dustGap, 2);
                expect(wall.maxX - xs[1]).toBeGreaterThan(f.dustRelief);
            }
        }
        expect(generateDieline(straight({ standard: true, bleed: 5 })).bleed).toBe(5);
    });

    it('keeps sizes within what the box can take', () => {
        const p = box({ standard: true, glue: 500, tuck: 500, dust: 500, dustAngle: 89, dustRadius: 500, tuckRadius: 500, lock: 500, glueAngle: 89, bleed: 50 });
        const f = resolveFlaps(p);
        expect(f.glue).toBeLessThanOrEqual(40);
        expect(f.dust).toBeLessThan(60);
        expect(f.bleed).toBe(10);
        for (const panel of generateDieline(p).panels) for (const q of panel.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
        expect(resolveFlaps(box({ standard: true, glue: Number.NaN })).glue).toBeCloseTo(16, 2);
    });

    it('works in inches and converts between units', () => {
        const inches = convertFlaps({ standard: true, glue: 20, dustAngle: 10 }, 'mm', 'in');
        expect(inches).toEqual({ standard: true, glue: 0.7874, dustAngle: 10 });
        const p = box(inches, { unit: 'in', length: 4.7244, width: 2.3622, depth: 6.2992, thickness: 0.0197 });
        expect(size(p, 'glue').width).toBeCloseTo(20, 1);
        expect(flapFields(box({ standard: true }, { unit: 'in', length: 4.7244, width: 2.3622, depth: 6.2992, thickness: 0.0197 })).tuck.value).toBeCloseTo(0.5906, 3);
    });

    it.each([3, 5, 8, 10])('draws a bleed of %s mm without spurs', (bleed) => {
        for (const dust of [20, 30, 38]) {
            const d = generateDieline(box({ standard: true, dust, bleed }, { length: 100, depth: 140 })).bleedPath;
            for (const outline of d.split('Z').filter((v) => v.trim())) {
                const n = outline.match(/-?\d+(\.\d+)?/g)!.map(Number);
                const points = Array.from({ length: n.length / 2 }, (_, k) => [n[k * 2], n[k * 2 + 1]]);
                // A spur goes out and comes back to the same point.
                points.forEach((a, k) => points.slice(k + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.01)));
            }
        }
    });

    it('sets the bleed, also to none', () => {
        expect(generateDieline(box({ bleed: 5 })).bleed).toBe(5);
        expect(generateDieline(box({ bleed: 0 })).bleedPath).not.toBe('');
        expect(generateDieline(box({ standard: true })).bleed).toBeUndefined();
    });

    it('offers the matching flap groups and resets to what the box had', () => {
        expect(flapGroups(box(undefined, { style: 'straight-tuck' })).map((g) => g.key)).toEqual(['glue', 'tuck', 'dust', 'bleed']);
        expect(flapGroups(box()).map((g) => g.key)).toEqual(['glue', 'tuck', 'dust', 'bleed']);
        expect(flapGroups(box(undefined, { style: 'mailer' })).map((g) => g.key)).toEqual(['mailerCorner', 'mailerLockCount', 'mailerInner', 'mailerLidSide', 'mailerFront', 'bleed']);
        expect(resetFlaps(box({ standard: true, glue: 20 }))).toEqual({ standard: true });
        expect(resetFlaps(box({ glue: 20 }))).toBeUndefined();
        expect(newBoxParams(box(undefined, { options: { bottom: 'snap-lock' } })).flapSizes).toBeUndefined();
    });

    it.each([
        ['small', 30, 20, 40],
        ['flat', 300, 200, 30],
        ['tall', 60, 60, 400],
        ['large', 600, 400, 500],
    ])('every limit of a %s box gives a sound sheet', (_, length, width, depth) => {
        for (const options of [undefined, { bottom: 'snap-lock' }, { bottom: 'auto-lock' }, { hangTab: true }] as BoxParams['options'][]) {
            for (const end of ['min', 'max'] as const) {
                const p = box({ standard: true }, { length, width, depth, options });
                for (const key of ['glue', 'glueAngle', 'tuck', 'tuckRadius', 'lock', 'dust', 'dustAngle', 'dustRadius'] as const) {
                    p.flapSizes = { ...p.flapSizes, [key]: flapFields(p)[key][end] };
                }
                const f = flapFields(p);
                for (const key of ['glue', 'tuck', 'dust'] as const) expect(f[key].value).toBe(p.flapSizes![key]);
                expect(reach(p, 'top-dust-1')).toBeLessThan(length / 2);
                expect(size(p, 'top-dust-1').width).toBeLessThanOrEqual(width + 0.01);
            }
        }
    });
});
