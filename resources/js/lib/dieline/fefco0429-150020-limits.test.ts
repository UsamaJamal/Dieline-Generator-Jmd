import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/fefco-0429-150020-limits.json';
import type { BoxParams, FlapKey } from '@/types/design';
import { fefco0429Limit } from './fefco0429Board';
import { flapFields } from './flaps';
import { generateDieline } from './index';
import { pacdoraFormSize } from './size';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { boxStock } from '../three/boxStock';

/** Pacdora 150020 against its own project/knife answers: the board limit, every Details field and the three sizes. */
const FIELDS: Record<string, FlapKey> = {
    N: 'mailerCorner', NX: 'mailerCornerSetback', R: 'mailerCornerRadius', K: 'mailerLockCount', SW: 'mailerSlotLength', SP: 'mailerSlotPitch',
    SW1: 'tab', CR: 'mailerSlotWidth', DC: 'mailerInner', D2: 'mailerInnerBody', SX: 'mailerInnerSetback', M: 'mailerLidSide', MT: 'mailerLidAngle',
    MR: 'mailerLidRadius', MOF: 'mailerLidRelief', R1: 'relief', R2: 'innerRelief', M1: 'mailerFront', MR1: 'mailerFrontRadius', MT1: 'tuckAngle',
};

describe('Pacdora 150020 FEFCO 0429 against its project/knife answers', () => {
    it('lowers a height over the length to the length, as Pacdora does', () => {
        // Read 2026-12-30: 30 x 45 x 35 becomes 30 high, 20 x 20 x 60 becomes 20, 200 x 100 x 300 becomes 200.
        const size = (length: number, width: number, depth: number) => pacdoraFormSize({ style: 'fefco-0429', length, width, depth });
        expect([size(30, 45, 35), size(20, 20, 60), size(200, 100, 300), size(60, 40, 60)]).toEqual([{ depth: 30 }, { depth: 20 }, { depth: 200 }, {}]);
    });

    it('draws at most the board Pacdora draws at each size', () => {
        const read = [...reference.limits, ...reference.rows.map((r) => [...r.input.slice(0, 3), r.limit])];
        expect(read.filter(([L, W, D, limit]) => fefco0429Limit(L, W, D) !== limit)).toEqual([]);
    });

    it('greys the flutes that are too thick for the size', () => {
        const on = (length: number, width: number, depth: number) => ['n', 'f', 'e', 'custom', 'b', 'c', 'be', 'a']
            .filter((f) => boxStock({ style: 'fefco-0429', unit: 'mm', length, width, depth } as BoxParams, `corrugated-${f}`) === 'on').join(' ');
        // Read in Pacdora's own list on 30 December 2026: 600 x 202 x 62, 600 x 202 x 22 and the default size.
        expect(on(600, 202, 62)).toBe('n f e custom b c be');
        expect(on(600, 202, 22)).toBe('n f e custom');
        expect(on(313, 202, 62)).toBe('n f e custom b c be a');
        // 20 x 20 x 20: every flute and the custom board, on the user's screenshot of Pacdora of the same day.
        expect(on(20, 20, 20)).toBe('');
    });

    it.each([0.6, 1.5, 3, 5])('folds at %s mm with no panel through another', (thickness) => {
        const box = generateDieline({ style: 'fefco-0429', unit: 'mm', construction: 'corrugated', length: 313, width: 202, depth: 62, thickness } as BoxParams);
        // Paperboard has no rim: the inner wall lies right on the corner flaps, whose crease is 1 mm inside the end wall's.
        expect(summariseClashes(foldClashes(box.panels, 0.01, thickness < 0.85 ? { planeTol: 1.1 } : {}))).toEqual([]);
    });

    // This app takes no size under 20 mm; Pacdora does. Where the limit is 0.5 mm Pacdora greys every flute, and what it
    // still draws for one left over from a larger box is not followed.
    const reachable = reference.rows.filter((r) => Math.min(...r.input.slice(0, 3)) >= 20 && (r.limit > 0.5 || r.input[3] <= 0.5));
    it.each(reachable.map((r) => [r.input.join(' x '), r] as const))('%s', (_name, row) => {
        const [length, width, depth, thickness] = row.input;
        const params = { style: 'fefco-0429', unit: 'mm', construction: 'corrugated', length, width, depth, thickness } as BoxParams;
        const ours = flapFields(params), off: string[] = [];
        for (const [code, theirs] of Object.entries(row.fields as Record<string, number[]>)) {
            const f = ours[FIELDS[code]];
            if (!f) continue;
            // Pacdora gives a value outside its own range where a flap is under its least size; ours widens the range.
            const [value, min, max] = theirs, range = [value, Math.min(min, value), Math.max(max, value)];
            // The editor rounds an angle to 0.1 degrees.
            const mine = [f.value, f.min, f.max];
            // How Pacdora rounds the greatest slot spacing is not settled: ours is within 1 mm.
            const near = (i: number) => (code.startsWith('MT') ? 0.11 : code === 'SP' && i === 2 ? 1.01 : 0.0101);
            if (mine.some((v, i) => Math.abs(v - range[i]) > near(i))) off.push(`${code} ${mine.map((v) => +v.toFixed(3))} not ${range}`);
        }
        const { inner, outer } = generateDieline(params).sizes!;
        for (const [name, size, want] of [['inside', inner, row.inside], ['outside', outer, row.outside]] as const) {
            const mine = [size.length, size.width, size.depth];
            if (mine.some((v, i) => Math.abs(v - want[i]) > 0.0101)) off.push(`${name} ${mine.map((v) => +v.toFixed(3))} not ${want}`);
        }
        expect(off).toEqual([]);
    });
});
