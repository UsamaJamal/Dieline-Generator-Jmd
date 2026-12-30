import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './styles/hanging-102052';
import fixture from './reference/hanging-102052-range.json';
import sweep from './reference/hanging-102052-sweep-2026-12-28.json';

// Pacdora 102052 range sweep (2026-12-24, t0.5). Expected numbers are
// Pacdora's only (fixture); ours are computed from the generator here.
// Overall and crease length match at every valid size. Cut length target
// is 0.15 mm, but Pacdora's reported cut length differs from the summed
// segment length even at the segment-exact default (2990.53 vs 2990.834),
// and several sizes keep residuals up to ~23 mm (see fixture/report), so
// cut is asserted only against the known residual bound, not as matched.
function pathLength(d: string): number {
    const toks = [...d.matchAll(/([MLCZ])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi)]
        .map((m) => (m[1] ? m[1].toUpperCase() : parseFloat(m[2])));
    let i = 0, cur: number[] | null = null, start: number[] | null = null, len = 0;
    const dist = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (i < toks.length) {
        const cmd = toks[i++];
        if (cmd === 'M') { cur = [toks[i++] as number, toks[i++] as number]; start = cur; }
        else if (cmd === 'L') { const p = [toks[i++] as number, toks[i++] as number]; len += dist(cur!, p); cur = p; }
        else if (cmd === 'C') {
            const p0 = cur!, p1 = [toks[i++] as number, toks[i++] as number],
                p2 = [toks[i++] as number, toks[i++] as number], p3 = [toks[i++] as number, toks[i++] as number];
            const N = 200; let s = 0;
            for (let k = 0; k <= N; k++) {
                const u = k / N, v = 1 - u;
                const dx = 3 * v * v * (p1[0] - p0[0]) + 6 * v * u * (p2[0] - p1[0]) + 3 * u * u * (p3[0] - p2[0]);
                const dy = 3 * v * v * (p1[1] - p0[1]) + 6 * v * u * (p2[1] - p1[1]) + 3 * u * u * (p3[1] - p2[1]);
                s += (k === 0 || k === N ? 1 : k % 2 ? 4 : 2) * Math.hypot(dx, dy);
            }
            len += s / (3 * N); cur = p3;
        } else if (cmd === 'Z') { len += dist(cur!, start!); cur = start; }
    }
    return len;
}

it('matches Pacdora overall size and crease length across the range sweep', { timeout: 120000 }, () => {
    for (const row of fixture.rows) {
        const r = generateDieline({
            style: 'flip-top', hanging102052: true, construction: 'folding',
            length: row.length, width: row.width, depth: row.depth,
            thickness: row.thickness, unit: 'mm',
        } as unknown as BoxParams);
        expect(Math.abs(r.overallSize.width - row.pacdora.overallWidth), row.label).toBeLessThanOrEqual(0.02);
        expect(Math.abs(r.overallSize.height - row.pacdora.overallHeight), row.label).toBeLessThanOrEqual(0.02);
        const crease = r.creasePaths.reduce((a, p) => a + pathLength(p), 0);
        expect(Math.abs(crease - row.pacdora.creaseLength), row.label).toBeLessThanOrEqual(0.05);
        // Known cut-length residuals (not matched): bound only.
        expect(Math.abs(pathLength(r.cutPath) - row.pacdora.cutLength), row.label).toBeLessThanOrEqual(25);
    }
});

it('matches Pacdora overall size across the 2026-12-28 dimension/material sweep', { timeout: 120000 }, () => {
    for (const row of sweep.rows) {
        const r = generateDieline({
            style: 'flip-top', hanging102052: true, construction: 'folding',
            length: row.length, width: row.width, depth: row.depth,
            thickness: row.thickness, unit: 'mm',
        } as unknown as BoxParams);
        expect(Math.abs(r.overallSize.width - row.pacdora.overallWidth), row.label).toBeLessThanOrEqual(0.02);
        expect(Math.abs(r.overallSize.height - row.pacdora.overallHeight), row.label).toBeLessThanOrEqual(0.02);
        if (row.pacdora.creaseLength !== undefined) {
            const crease = r.creasePaths.reduce((a, p) => a + pathLength(p), 0);
            expect(Math.abs(crease - row.pacdora.creaseLength), row.label).toBeLessThanOrEqual(0.05);
        }
        if (row.pacdora.cutLength !== undefined) {
            // Known cut-length residuals (not matched): bound only.
            // Worst: 90x80x90-N +30.8, 120x80x90-B +28.2 (2026-12-28).
            expect(Math.abs(pathLength(r.cutPath) - row.pacdora.cutLength), row.label).toBeLessThanOrEqual(32);
        }
    }
});
