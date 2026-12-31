import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import readings from './reference/custom-size.json';
import { svgPathToPolylines } from './svgPath';

/**
 * The same length, width and height give the same sheet as Pacdora's: the overall and the bleed size it shows, read
 * on 2026-12-29 and 30 at other sizes than the catalogue's own (`sizes`), in custom boards (`boards`) and with both changed (`both`). Only those
 * totals were read, so the lines inside a sheet of another size are not compared here.
 *
 * The custom boards of 10201104 were read at 45 × 45 mm, its size on Pacdora (`boardSize`).
 *
 * Left out: 160024 at 302 × 302 × 60, 600 × 500 × 60, 600 × 302 × 60 and 600 × 302 × 40. On a box that low Pacdora's
 * sheet is as wide as if the base's end flaps ran into the lid beside it; ours keeps the two apart.
 */
type Reading = { cut: number[]; bleed: number[]; stock?: string; size?: (number | null)[]; t?: number };
type Template = { slug: string; design: object; boardSize?: Partial<BoxParams>; sizes: Reading[]; both?: Reading[]; boards: Reading[] };

const extent = (d: string) => {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const line of svgPathToPolylines(d, { precise: true, arcSegments: 64 })) {
        for (const q of line.pts) [x0, y0, x1, y1] = [Math.min(x0, q.x), Math.min(y0, q.y), Math.max(x1, q.x), Math.max(y1, q.y)];
    }
    return [x1 - x0, y1 - y0];
};

describe('sheets in another size or board are as large as Pacdora\'s', { timeout: 60000 }, () => {
    for (const [id, { slug, design, boardSize, sizes, both, boards }] of Object.entries(readings as unknown as Record<string, Template>)) {
        const fresh = () => newBoxParams(catalogueMeasurement(design as BoxParams, slug)?.params ?? (design as BoxParams));
        const compare = (params: BoxParams, stock: string, reading: Reading) => {
            const sheet = generateDieline(drawingForMaterial(params, stock));
            const [cut, bleed] = [extent(sheet.cutPath), extent(sheet.bleedPath)];
            // The page gives sizes to 0.1 mm; the bleed goes round curves drawn in short straight lines.
            [0, 1].forEach((i) => {
                expect(Math.abs(cut[i] - reading.cut[i]), `overall ${i ? 'height' : 'width'} ${cut[i]}, Pacdora ${reading.cut[i]}`).toBeLessThan(0.05);
                expect(Math.abs(bleed[i] - reading.bleed[i]), `bleed ${i ? 'height' : 'width'} ${bleed[i]}, Pacdora ${reading.bleed[i]}`).toBeLessThan(0.07);
            });
        };
        for (const reading of sizes) {
            const [length, width, depth] = reading.size!;
            it(`${id} ${reading.size!.filter(Boolean).join(' × ')}`, () => {
                const own = fresh();
                compare({ ...own, length: length!, width: width!, depth: depth ?? own.depth }, reading.stock ?? 'white-350g', reading);
            });
        }
        for (const { size, ...reading } of both ?? []) {
            const [length, width, depth] = size!;
            it(`${id} ${size!.filter(Boolean).join(' × ')} in ${reading.stock} ${reading.t} mm`, () => {
                const own = fresh();
                compare({ ...own, length: length!, width: width!, depth: depth ?? own.depth, thickness: reading.t! }, reading.stock!, reading);
            });
        }
        for (const reading of boards) {
            it(`${id} ${reading.stock} ${reading.t} mm`, () => compare({ ...fresh(), ...boardSize, thickness: reading.t! }, reading.stock!, reading));
        }
    }
});
