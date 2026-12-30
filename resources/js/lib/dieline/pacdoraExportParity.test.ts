import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { generateDieline } from './index';

const references: { name: string; file: string; sheet: [number, number]; params: BoxParams }[] = [
    { name: 'Sweet Box', file: 'sweet-15001002-315x202x80-e-1.5mm-reference.dxf', sheet: [648, 644], params: {
        style: 'mailer', length: 315, width: 202, depth: 80, thickness: 1.5, unit: 'mm',
        construction: 'corrugated', options: { sweetBox: true },
    } },
    { name: 'FEFCO 0427', file: 'fefco-0427-315x202x62-e-1.5mm-reference.dxf', sheet: [590, 576], params: {
        style: 'mailer', length: 315, width: 202, depth: 62, thickness: 1.5, unit: 'mm',
        construction: 'corrugated', options: { fefco0427: true },
    } },
    { name: 'Square Cosmetics Jar', file: 'square-jar-10001038-50x50x45-white350-reference.dxf', sheet: [212.5, 166], params: {
        style: 'reverse-tuck', length: 50, width: 50, depth: 45, thickness: 0.5, unit: 'mm',
        construction: 'folding', options: { cosmeticsJar: true },
    } },
];

describe('downloaded Pacdora DXF coordinates', () => {
    for (const row of references) {
        it(`${row.name} matches the measured sheet and sampled CUT/FOLD coordinates`, { timeout: 60000 }, () => {
            const reference = readFileSync(`resources/js/fixtures/dielines/${row.file}`, 'utf8');
            const local = dielineToDxf(generateDieline(row.params));
            const comparison = compareDielineDxf(reference, local, 0.02);
            const layers = comparison.layers as Record<string, { status: string }>;
            if (process.env.PACDORA_AUDIT) {
                writeFileSync(`tmp/${row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-local.dxf`, local);
                console.info(row.name, Object.fromEntries(Object.entries(comparison.layers).map(([layer, result]) =>
                    [layer, { status: result.status, referenceToCandidate: result.referenceToCandidate,
                        candidateToReference: result.candidateToReference }])));
            }
            expect(comparison.referenceOverallMm.width).toBeCloseTo(row.sheet[0], 4);
            expect(comparison.referenceOverallMm.height).toBeCloseTo(row.sheet[1], 4);
            expect(comparison.candidateOverallMm.width).toBeCloseTo(row.sheet[0], 4);
            expect(comparison.candidateOverallMm.height).toBeCloseTo(row.sheet[1], 4);
            expect(layers.cut.status).toBe('sampled match');
            expect(layers.crease.status).toBe('sampled match');
        });
    }
});
