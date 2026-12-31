import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/fefco-0429-150020-dxf.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type Line, pathLines } from './pacdoraReading';

/** Pacdora 150020 (FEFCO 0429) against its own DXF exports: every line of theirs is on ours, and every one of ours on theirs. */
const STOCK: Record<string, string> = { n: 'corrugated-n', f: 'corrugated-f', e: 'corrugated-e', b: 'corrugated-b', c: 'corrugated-c', a: 'corrugated-a', w: 'white-custom' };
const lines = (rows: number[][]): Line[] => rows.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]);
const rounds = (rows: number[][]): Line[] => rows.flatMap(([r, x, y, from, to]) => {
    const turn = ((to - from) % 360 + 360) % 360, n = 48;
    const at = (i: number) => { const a = ((from + (turn * i) / n) * Math.PI) / 180; return { x: x + r * Math.cos(a), y: y - r * Math.sin(a) }; };
    return Array.from({ length: n }, (_, i): Line => [at(i), at(i + 1)]);
});
/** How far the points along `lines` are from the nearest of `others`, at most. */
function off(from: Line[], others: Line[]) {
    let worst = 0, where = '';
    for (const [a, b] of from) {
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3));
        for (let i = 0; i <= steps; i++) {
            const p = { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps };
            let best = Infinity;
            for (const [c, d] of others) {
                const [ux, uy] = [d.x - c.x, d.y - c.y], n = ux * ux + uy * uy;
                const k = n ? Math.max(0, Math.min(1, ((p.x - c.x) * ux + (p.y - c.y) * uy) / n)) : 0;
                best = Math.min(best, Math.hypot(p.x - c.x - k * ux, p.y - c.y - k * uy));
            }
            if (best > worst) [worst, where] = [best, `${p.x.toFixed(2)},${p.y.toFixed(2)}`];
        }
    }
    return { worst, where };
}

describe('Pacdora 150020 FEFCO 0429 against its DXF exports', () => {
    it.each(reference.rows.map((row) => [`${row.input.join(' x ')} ${row.tag}`, row] as const))('%s', (_name, row) => {
        const [length, width, depth, thickness] = row.input;
        const box = generateDieline({ style: 'fefco-0429', unit: 'mm', construction: 'corrugated', length, width, depth, thickness, measuredEditorStock: STOCK[row.tag] } as BoxParams);
        const [cut, crease, bleed] = [pathLines([box.cutPath]), pathLines(box.creasePaths), pathLines([box.bleedPath ?? ''])];
        const theirs = [...lines(row.cut), ...rounds(row.rounds)];
        const found = { cut: off(theirs, cut), ourCut: off(cut, theirs), crease: off(lines(row.crease), crease), ourCrease: off(crease, lines(row.crease)), bleed: off(lines(row.bleed), bleed) };
        for (const [what, { worst, where }] of Object.entries(found)) expect.soft(worst, `${what} off at ${where}`).toBeLessThan(0.05);
    }, 30_000);
});
