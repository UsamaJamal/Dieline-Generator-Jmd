import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { catalogueMeasurement } from './catalogueMeasurements';
import { extractPart, generateDieline, withBoard } from './index';
import { bounds } from './geometry';
import { svgPathToPolylines } from './svgPath';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { dielineToDxf } from '../export/dxf';

const slug = 'square-drawer-gift-box';
const original = added[slug] as BoxParams;
const measured = catalogueMeasurement(original, slug)!.params;
const parts = ['drawer-board', 'drawer', 'liner', 'sleeve-board', 'sleeve'];

// Values measured directly on the visible SVGs in 36201101. Ordered sums
// detect changed point order, radii and endpoint transcription mistakes.
const readings = [
    { t: 1.5, liner: 206, board: [297.5,560], wrap: [299.4,581.8],
        cut: [685728,2987627.45,4532,1576295.5,1584523.32352], fold: [24960,2000606,0,20437.5,539724.4],
        bleed: [0,561064.56893,2968,0,143877.8082], points: [0,38,4,0,20] },
    { t: 2, liner: 205, board: [299,564], wrap: [301.4,585.8],
        cut: [685624,2988469.45,4510,1587602,1596211.32352], fold: [24960,2000646,0,20559,543176.4],
        bleed: [0,507761.31719,2954,0,144878.56745], points: [0,36,4,0,20] },
    { t: 2.5, liner: 204, board: [300.5,568], wrap: [303.4,589.8],
        cut: [685624,2989311.45,4488,1598908.5,1607899.32352], fold: [24960,2000686,0,20680.5,546628.4],
        bleed: [0,1072038.12747,2940,0,145897.12843], points: [0,52,4,0,20] },
    { t: 3, liner: 203, board: [302,572], wrap: [305.4,593.8],
        cut: [685624,2990362.45,4466,1610215,1619441.82352], fold: [24960,2000742,0,20802,550080.4],
        bleed: [0,1421306.2032,2926,0,180030.96812], points: [0,60,4,0,22] },
];

function compare(path: string, count: number, checksum: number, shift = 0) {
    const values = path.match(/-?[\d.]+/g)?.map(Number) ?? [];
    expect(values).toHaveLength(count);
    expect(values.reduce((sum, x, i) => sum + (x + shift) * (i + 1), 0)).toBeCloseTo(checksum, 4);
}

for (const row of readings) {
    it('36201101 at ' + row.t + ' mm restores five pieces and the printable bleed', () => {
        const p = { ...measured, ...withBoard(measured, row.t) };
        const result = generateDieline(p);
        expect(result.creasePaths).toHaveLength(55);
        const commands = (path: string) => path.match(/[MLAZ][^MLAZ]*/g)?.map(s => s.trim()) ?? [];
        const combined = commands(result.cutPath);
        const print = commands(result.bleedPath);
        let cutIndex = 0, printIndex = 0;
        const sizes = [[330,330], [462.3,462.3], [row.liner,row.liner], row.board, row.wrap];
        parts.forEach((part, i) => {
            const sheet = extractPart(result, part);
            const cuts = svgPathToPolylines(sheet.cutPath);
            const box = bounds(cuts.map(poly => poly.pts));
            const origin = bounds(result.panels.filter(p => p.part === part).map(p => p.polygon));
            // Check that the sheet layout translates every point including
            // curved reliefs, keeping the 3 mm bleed registered to the cut.
            // Compare the commands before the renderer selects a chord
            // count for each arc. The latter can vary by one after translation.
            for (const [paths, layout] of [[commands(sheet.cutPath), combined], [commands(sheet.bleedPath), print]]) {
                for (const command of paths) {
                    const translated = layout[layout === combined ? cutIndex++ : printIndex++];
                    if (command === 'Z') {
                        expect(translated).toBe(command);
                        continue;
                    }
                    const endpoints = /([\d.-]+),([\d.-]+)$/;
                    expect(translated.replace(endpoints, '')).toBe(command.replace(endpoints, ''));
                    const [,x,y] = command.match(endpoints)!;
                    const [,u,v] = translated.match(endpoints)!;
                    expect(Number(u) - origin.minX).toBeCloseTo(Number(x), 6);
                    expect(Number(v) - origin.minY).toBeCloseTo(Number(y), 6);
                }
            }
            const [w,h] = sizes[i];
            expect(sheet.overallSize).toEqual({ width: w, height: h });
            expect(box.width).toBeCloseTo(w, 5);
            expect(box.height).toBeCloseTo(h, 5);
            compare(sheet.cutPath, [88,180,10,118,148][i], row.cut[i]);
            compare(sheet.creasePaths.join(' '), 4 * [4,32,0,3,16][i], row.fold[i]);
            compare(sheet.bleedPath, row.points[i] * 2, row.bleed[i], 3);
            expect(dielineToDxf(sheet).includes('BLEED')).toBe(!!row.points[i]);
        });
        expect(combined).toHaveLength(cutIndex);
        expect(print).toHaveLength(printIndex);
        for (const f of [0, 0.5, 1]) {
            const pieces = buildAssembly(p.style, result, f, row.t);
            expect(pieces.map(piece => piece.key)).toEqual(['sleeve', 'drawer', 'liner']);
            for (const piece of pieces) {
                const box = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                expect([...box.min.toArray(), ...box.max.toArray(), ...piece.position].every(Number.isFinite)).toBe(true);
            }
        }
    });
}

it('retains unmarked, customized, resized and unsupported drawer designs', () => {
    for (const params of [original, { ...measured, depth: 61 }, { ...measured, ...withBoard(measured, 2.1) },
        { ...measured, rigid: { ...measured.rigid!, turnIn: 17 } }]) {
        expect(generateDieline(params).partPaths).toBeUndefined();
    }
});
