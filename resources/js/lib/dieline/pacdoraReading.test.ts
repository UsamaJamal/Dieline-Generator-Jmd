import { describe, expect, it } from 'vitest';
import { furthestFrom, pacdoraReading, pathLines, readingGaps, roundBetween } from './pacdoraReading';
import type { Line } from './pacdoraReading';

const r4 = (v: number) => Math.round(v * 10000) / 10000;

describe('a Pacdora reading written down from the page', () => {
    it('reads the lists, empty ones too, and moves them to the cut\'s own corner', () => {
        const reading = pacdoraReading('size 30 20 V 5:5-25 35:5-25 H 5:5-35 25:5-35 S A C 5,15-35,15 5,10-5.0001,10');
        expect(reading.size).toEqual([30, 20]);
        expect(reading.straight).toHaveLength(4);
        expect(reading.rounds).toEqual([]);
        expect(reading.cut.flat().map((p) => [p.x, p.y])).toContainEqual([0, 0]);
        expect(Math.max(...reading.cut.flat().map((p) => p.x))).toBe(30);
        expect(reading.crease[0]).toEqual([{ x: 0, y: 10 }, { x: 30, y: 10 }]);
        expect(reading.unread).toEqual([]);
    });

    it('draws a round from its radius, flags and ends: a half circle bulges to the side its sweep says', () => {
        // From (0,0) to (10,0) with radius 5: sweep 1 goes over the top (y below 0 on screen), sweep 0 under.
        const over = roundBetween(5, false, true, { x: 0, y: 0 }, { x: 10, y: 0 });
        const under = roundBetween(5, false, false, { x: 0, y: 0 }, { x: 10, y: 0 });
        expect(r4(Math.min(...over.flat().map((p) => p.y)))).toBe(-5);
        expect(r4(Math.max(...under.flat().map((p) => p.y)))).toBe(5);
        for (const line of [...over, ...under]) for (const p of line) expect(r4(Math.hypot(p.x - 5, p.y))).toBe(5);
        // The same as the path reader's own arc.
        const ours = pathLines(['M 0 0 A 5 5 0 0 1 10 0']);
        expect(furthestFrom(over, ours).gap).toBeLessThan(0.002);
        expect(furthestFrom(ours, over).gap).toBeLessThan(0.002);
        // A quarter round with the large flag takes the long way.
        const quarter = roundBetween(5, false, true, { x: 0, y: 5 }, { x: 5, y: 0 });
        const long = roundBetween(5, true, true, { x: 0, y: 5 }, { x: 5, y: 0 });
        expect(long.length).toBeGreaterThan(quarter.length * 2.9);
    });

    it('takes the page\'s margin off a sheet whose leftmost cut is a round', () => {
        const reading = pacdoraReading('V 30:10-20 H 10:20-30 20:20-30 S A 5 01 20,20-20,10 C 20,10-20,20 X cmd Q 4');
        expect(reading.cut.flat().every((p) => p.x >= -1e-9 && p.y >= -1e-9)).toBe(true);
        expect(r4(Math.max(...reading.cut.flat().map((p) => p.x)))).toBe(15);
        expect(reading.rounds).toEqual([{ radius: 5, from: { x: 5, y: 10 }, to: { x: 5, y: 0 } }]);
        expect(reading.unread).toEqual(['cmd', 'Q', '4']);
    });

    it('measures a reading against a piece both ways, and says where they part', () => {
        const square = (w: number, h: number): Line[] => pathLines([`M 0 0 H ${w} V ${h} H 0 Z`]);
        const theirs = pacdoraReading('V 0:0-20 30:0-20 H 0:0-30 20:0-30 S A C 0,10-30,10');
        const same = readingGaps(theirs, { cut: square(30, 20), crease: pathLines(['M 0 10 H 30']), size: [30, 20] });
        expect(same).toMatchObject({ theirCutOnOurs: 0, ourCutOnTheirs: 0, theirCreaseOnOurs: 0, ourCreaseOnTheirs: 0, size: [0, 0], where: '' });

        // Ours a millimetre longer: each way shows it. A crease of ours that Pacdora has not: one way only.
        const longer = readingGaps(theirs, { cut: square(31, 20), crease: pathLines(['M 0 10 H 30', 'M 15 0 V 20']), size: [31, 20] });
        expect(longer.theirCutOnOurs).toBe(1);
        expect(longer.ourCutOnTheirs).toBe(1);
        expect(longer.size).toEqual([1, 0]);
        expect(longer.theirCreaseOnOurs).toBe(0);
        expect(longer.ourCreaseOnTheirs).toBe(10);
        expect(longer.where).toContain('ourCreaseOnTheirs 10 at 15,');

        // A piece with a line Pacdora has, and none of ours near it at all.
        expect(readingGaps(theirs, { cut: square(30, 20), crease: [], size: [30, 20] }).theirCreaseOnOurs).toBe(Infinity);
        expect(furthestFrom(square(300, 200), square(30, 20)).gap).toBeGreaterThan(250);
    });

    it('refuses a reading it cannot follow', () => {
        expect(() => pacdoraReading('0:0-20 V 0:0-20')).toThrow(/before any list/);
        expect(() => pacdoraReading('V 0:0-20 H 0:0-30 S A 5 01 C')).toThrow(/a round needs/);
        expect(() => pacdoraReading('V 0:0-x H 0:0-30')).toThrow(/not a number/);
    });
});
