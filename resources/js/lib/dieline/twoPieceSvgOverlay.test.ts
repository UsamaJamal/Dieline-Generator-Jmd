import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams, Pt } from '@/types/design';
import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { bounds } from './geometry';
import { extractPart, generateDieline, newBoxParams } from './index';
import drawers from './reference/two-piece-128030-editor.json';
import telescope from './reference/two-piece-161015-editor.json';

const proof: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

// Compare the folded model's actual input polygons against the editor faces,
// independently of the manufacturing path override.
function distance(from: Pt[], to: Pt[]) {
    let max = 0;
    for (const p of from) {
        let min = Infinity;
        for (let i = 0; i < to.length; i++) {
            const a = to[i],
                b = to[(i + 1) % to.length],
                dx = b.x - a.x,
                dy = b.y - a.y;
            const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            min = Math.min(min, Math.hypot(p.x - a.x - f * dx, p.y - a.y - f * dy));
        }
        max = Math.max(max, min);
    }
    return max;
}
const trayFaces: Record<string, string> = {
    '': 'base',
    T: 'back',
    B: 'front',
    T1: 'inner-back',
    B1: 'inner-front',
    R: 'left',
    L: 'right',
    R1: 'inner-left',
    L1: 'inner-right',
    TR: 'ear-back-left',
    TL: 'ear-back-right',
    BR: 'ear-front-left',
    BL: 'ear-front-right',
};

for (const [id, slug, grades, left, right] of [
    [161015, 'lid-base-box', telescope, 'base', 'lid'],
    [128030, 'drawer-box', drawers, 'drawer', 'sleeve'],
] as const) {
    const fresh = newBoxParams(catalogueMeasurement(snapshot.products[slug] as BoxParams, slug)!.params);
    const captures = { ...grades, 'white-custom': grades['white-350g'], 'kraft-custom': grades['white-350g'], 'art-custom': grades['white-350g'] };
    for (const [stock, row] of Object.entries(captures)) {
        it(id + ' ' + stock + ' matches the two editor pieces and their combined sheet', { timeout: 60000 }, () => {
            const params = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
            expect(isManufactureTemplate(params, stock)).toBe(true);
            const sheet = generateDieline(params);
            const cut = sampleSvg(row.cut),
                bleed = sampleSvg(row.bleed);
            expect(sheet.bleed).toBe(row.bleedMm);
            if (left === 'base') {
                expect(cut.filter((p) => !p.closed)).toHaveLength(8);
                expect(row.scores).toHaveLength(25);
                expect(sheet.creasePaths).toHaveLength(24);
                for (const [key, path] of Object.entries(row.faces)) {
                    const id = (key.startsWith('F') ? 'lid-' : '') + trayFaces[key.slice(1)];
                    const face = sheet.panels.find((p) => p.id === id)!.polygon;
                    const ref = sampleSvg(path)[0].points;
                    expect(Math.max(distance(face, ref), distance(ref, face)), key).toBeLessThan(0.02);
                }
            } else {
                expect(row.scores).toHaveLength(33);
                expect(sheet.creasePaths).toHaveLength(32);
                expect(cut.filter((p) => !p.closed)).toHaveLength(row.t === 0.5 ? 98 : 100);
                expect(sheet.panels).toHaveLength(26);
                const remaining = new Set(sheet.panels);
                for (const [key, path] of Object.entries(row.faces)) {
                    const ref = sampleSvg(path)[0].points;
                    const match = [...remaining].find(({ polygon }) => distance(polygon, ref) < 0.02 && distance(ref, polygon) < 0.02);
                    expect(match, key).toBeDefined();
                    remaining.delete(match!);
                }
            }
            const maxErrorMm: Record<string, number> = { cut: 0, crease: 0, bleed: 0 };
            const split = (bounds([cut[0].points]).maxX + bounds([cut[1].points]).minX) / 2;
            for (const part of [null, left, right]) {
                const matches = (x: number) => !part || (part === left ? x < split : x > split);
                const reference = editorDxf(
                    cut.filter((p) => matches(p.points[0].x)),
                    row.scores.filter(([x]) => matches(x)),
                    bleed.filter((p) => matches(p.points[0].x - row.bleedMm)),
                    row.bleedMm,
                );
                const piece = extractPart(sheet, part);
                const result = compareDielineDxf(reference, dielineToDxf(piece), 0.02);
                for (const axis of ['width', 'height'] as const) {
                    expect(piece.overallSize[axis]).toBeCloseTo(result.referenceOverallMm[axis], 3);
                    expect(result.candidateOverallMm[axis]).toBeCloseTo(result.referenceOverallMm[axis], 3);
                }
                for (const [key, layer] of Object.entries(result.layers as Record<string, Layer>)) {
                    expect(layer.status, part + ' ' + key + ' ' + JSON.stringify(layer)).toBe('sampled match');
                    maxErrorMm[key] = Math.max(
                        maxErrorMm[key],
                        Math.ceil(1e6 * Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm)) / 1e6,
                    );
                }
            }
            for (const fold of [0, 0.5, 1]) {
                const pieces = buildAssembly(params.style, sheet, fold, row.t);
                expect(pieces.map((p) => p.key)).toEqual(expect.arrayContaining([left, right]));
                for (const p of pieces) {
                    const b = foldedBounds(p.result.panels, p.fold, p.orientation);
                    expect([...b.min.toArray(), ...b.max.toArray(), ...p.position].every(Number.isFinite)).toBe(true);
                }
            }
            proof[id + '/' + slug + '/' + stock] = {
                input: [params.length, params.width, params.depth, row.t],
                mode: 'Manufacture',
                bleed: row.bleedMm,
                source: 'editor-svg',
                test: 'twoPieceSvgOverlay.test.ts',
                maxErrorMm,
            };
        });
    }
}
afterAll(() => {
    if (process.env.TWO_PIECE_PROOF) writeFileSync(process.env.TWO_PIECE_PROOF, JSON.stringify(proof, null, 2) + '\n');
});
