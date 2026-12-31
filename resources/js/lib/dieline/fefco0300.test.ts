import { readFileSync } from 'node:fs';
import { svgPathToPolylines } from './svgPath';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { buildAssembly } from '../three/assembly';
import { buildFoldTree, panelFoldProgress, type FoldNode } from '../three/foldTree';
import { bounds, extractPart, flapFields, generateDieline, sheetBoxes } from './index';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { fefco0300BbOuterDisplaySize, fefco0300SizeModes, fefco0300Values, withoutStaleFefco0300Flaps } from './styles/fefco0300';
import { buildPrintPdf } from '../export/pdf';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { thicknessRange } from '../three/materials';
import { dielineToSvg } from '../export/svg';
import { dielineToDxf } from '../export/dxf';

const box: BoxParams = { style: 'fefco-0300', length: 300, width: 200, depth: 60, thickness: 1.5, unit: 'mm', construction: 'folding' };
const pathPolygons = (path: string) => path.split('Z').filter((piece) => piece.includes('M')).map((piece) =>
    [...piece.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((match) => ({ x: Number(match[1]), y: Number(match[2]) })));
const axisAligned = (points: { x: number; y: number }[]) => points.every((p, i) => {
    const q = points[(i + 1) % points.length];
    return p.x === q.x || p.y === q.y;
});

describe('FEFCO 0300', () => {
    it('fully folds all corner flaps before either tray wall starts', () => {
        const result = generateDieline(box);
        for (const piece of buildAssembly(box.style, result, 0.15, box.thickness)) {
            const flatten = (nodes: FoldNode[]): FoldNode[] => nodes.flatMap((node) => [node, ...flatten(node.children)]);
            const nodes = flatten(buildFoldTree(piece.result.panels));
            const corners = nodes.filter((node) => node.panel.id.includes('-corner-'));
            const walls = nodes.filter((node) => /-(back|front|left|right)$/.test(node.panel.id) && !node.panel.id.includes('-corner-'));
            expect(corners).toHaveLength(4);
            expect(walls).toHaveLength(4);
            const sideWalls = walls.filter((node) => /-(left|right)$/.test(node.panel.id));
            const endWalls = walls.filter((node) => /-(back|front)$/.test(node.panel.id));
            expect(walls.every((node) => panelFoldProgress(node, piece.fold) === 0)).toBe(true);
            expect(corners.every((node) => panelFoldProgress(node, 0.3) === 1)).toBe(true);
            expect(walls.every((node) => panelFoldProgress(node, 0.3) === 0)).toBe(true);
            expect(sideWalls.every((node) => panelFoldProgress(node, 0.72) === 1)).toBe(true);
            expect(endWalls.every((node) => panelFoldProgress(node, 0.72) === 0)).toBe(true);
            expect(walls.every((node) => panelFoldProgress(node, 1) === 1)).toBe(true);
        }
    });
    it('creates both reference sized pieces and their flap labels', () => {
        const result = generateDieline(box);
        const size = (part: string) => bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
        expect(size('base').width).toBeCloseTo(424, 1);
        expect(size('base').height).toBeCloseTo(326, 1);
        expect(size('lid').width).toBeCloseTo(433, 1);
        expect(size('lid').height).toBeCloseTo(336.5, 1);
        // Pacdora arrows each piece on its own (base 424 x 326, lid
        // 433 x 336.5), not one combined arrow; the combined design
        // size 872 x 336.5 (pieces + 15 mm spacing) stays overallSize.
        const boxes = sheetBoxes(result);
        expect(boxes.map((b) => b.part)).toEqual(['base', 'lid']);
        expect(boxes[0].width).toBeCloseTo(424, 6);
        expect(boxes[0].height).toBeCloseTo(326, 6);
        expect(boxes[1].width).toBeCloseTo(433, 6);
        expect(boxes[1].height).toBeCloseTo(336.5, 6);
        expect(result.overallSize.width).toBeCloseTo(872, 6);
        expect(result.overallSize.height).toBeCloseTo(336.5, 6);
        expect(flapFields(box).telescopeLidHeight.value).toBe(62.5);
        expect(flapMarks(result, box, 'outside', null)).toHaveLength(9);
        const outside = flapMarks(result, box, 'outside', null);
        const inside = flapMarks(result, box, 'inside', null);
        expect(inside).toHaveLength(9);
        for (const mark of inside) {
            const twin = outside.find((m) => m.key === mark.key);
            expect(twin).toBeDefined();
            expect(mark.at.x).toBeCloseTo(result.overallSize.width - twin!.at.x, 6);
            expect(mark.at.y).toBeCloseTo(twin!.at.y, 6);
            expect(mark.text).toBe(twin!.text);
        }
        expect(buildAssembly(box.style, result, 1, box.thickness)).toHaveLength(2);
    });
    it('keeps Pacdora fold-line offset 1mm at 1.5mm board and draws rectangular slots with square corner-flap free corners', () => {
        const result = generateDieline(box);
        const wall = bounds([result.panels.find((p) => p.id === 'base-back')!.polygon]);
        const cornerPanel = result.panels.find((p) => p.id === 'base-corner-back-left')!;
        const corner = bounds([cornerPanel.polygon]);
        expect(flapFields(box).telescopeFoldOffset.value).toBe(1);
        expect(flapFields(box).telescopeCornerRadius.value).toBe(1.5);
        // 160010 DXF at E: the 1 mm offset is along Y. The two cut
        // walls lie 1.5 mm either side of the vertical fold.
        expect(wall.minX - corner.maxX).toBeCloseTo(3, 3);
        const sideWall = result.panels.find((p) => p.id === 'base-left')!;
        expect(sideWall.polygon).toHaveLength(4);
        // Square free corners: a plain rectangle, both free corners present,
        // no rounded notch stepping down from the sheet edge.
        expect(cornerPanel.polygon).toHaveLength(4);
        expect(cornerPanel.polygon.some((p) => p.x === corner.minX && p.y === corner.minY)).toBe(true);
        expect(cornerPanel.polygon.some((p) => p.x === corner.maxX && p.y === corner.minY)).toBe(true);
        // Every corner flap on both pieces keeps the same slot width.
        for (const part of ['base', 'lid']) {
            const partWall = bounds([result.panels.find((p) => p.id === `${part}-back`)!.polygon]);
            const left = bounds([result.panels.find((p) => p.id === `${part}-corner-back-left`)!.polygon]);
            const right = bounds([result.panels.find((p) => p.id === `${part}-corner-back-right`)!.polygon]);
            expect(partWall.minX - left.maxX, part).toBeCloseTo(3, 3);
            expect(right.minX - partWall.maxX, part).toBeCloseTo(3, 3);
        }
        // Fold offset clamps to the caliper (1.5 at E) and drives the
        // slot inset, not the mouth: width stays 2 x radius 1.5.
        const adjusted = generateDieline({ ...box, flapSizes: { telescopeFoldOffset: 4 } });
        const adjustedWall = bounds([adjusted.panels.find((p) => p.id === 'base-back')!.polygon]);
        const adjustedCorner = bounds([adjusted.panels.find((p) => p.id === 'base-corner-back-left')!.polygon]);
        expect(adjustedWall.minX - adjustedCorner.maxX).toBeCloseTo(3, 3);
    });
    it('matches Pacdora 160010 manufacture size, overall size and size modes at E-flute', () => {
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated' };
        const selected = catalogueMeasurement(preset, 'fefco-0300-full-telescope');
        expect(selected?.material).toBe('corrugated-e');
        expect(selected?.params.measuredPaperPreset).toBe(true);
        expect(isManufactureTemplate(selected!.params)).toBe(true);
        expect(drawingForMaterial(selected!.params, 'corrugated-b').measuredEditorStock).toBe('corrugated-b');
        const overall = bounds(generateDieline(selected!.params).panels.map((p) => p.polygon));
        expect(overall.width).toBeCloseTo(872, 1);
        expect(overall.height).toBeCloseTo(336.5, 1);
        expect(fefco0300SizeModes(selected!.params)).toEqual({
            manufacture: { length: 302, width: 204, depth: 61 },
            inner: { length: 300, width: 200, depth: 60 },
            outer: { length: 309, width: 213.5, depth: 63 },
        });
        // Exports carry the 872 × 336.5 design size; entered 302 × 204 × 61 is
        // Manufacture (inner 300 × 200 × 60), never labelled Inside.
        const svg = dielineToSvg(generateDieline(selected!.params), { params: selected!.params });
        expect(svg).toContain('>Manufacture dimensions</text>');
        expect(svg).toContain('>302(L) × 204(W) × 61(H) mm</text>');
        expect(svg).not.toContain('Inside L 302');
        expect(svg).toContain('>872 × 336.5 mm</text>');
        const exported = generateDieline(selected!.params);
        const dxf = dielineToDxf(exported);
        expect(dxf).toContain('\n8\ncuts\n');
        expect(dxf).toContain('\n8\nfolds\n');
        // The presentation DXF carries tool geometry on named layers.
        // Its dimensioned sheet is provided by SVG/PDF/AI.
        expect(exported.bleed).toBe(5);
        expect(exported.dxfBleed).toBe(true);
        expect(exported.bleedPath).toContain('Z');
        expect(dxf).toContain('\n8\nbleeds\n');
        const thicker = bounds(generateDieline({ ...selected!.params, thickness: 3 }).panels.map((p) => p.polygon));
        expect(thicker.width).toBeGreaterThan(overall.width);
        expect(thicker.height).toBeGreaterThan(overall.height);
    });
    it('cuts just one U at each corner, with no straight cut across the end or panel', () => {
        // Slot radius/inset = panel corner radius/fold offset, proven
        // on the Pacdora white 210g (1/0.5), E (1.5/1) and BB (6/4)
        // SVG downloads 2026-12-27; BC/AB/AA follow the panel table.
        for (const [thickness, radius, inset] of [[0.27, 1, 0.5], [1.5, 1.5, 1], [6, 6, 4], [7, 7, 5], [8, 8, 5], [9, 9, 6]] as const) {
            const sheet = generateDieline({ ...box, thickness });
            const cuts = svgPathToPolylines(sheet.cutPath);
            expect(cuts).toHaveLength(2);
            for (const [index, part] of ['base', 'lid'].entries()) {
                const { pts, closed } = cuts[index];
                expect(closed).toBe(true);
                const floor = bounds([sheet.panels.find(p => p.id === part + '-base')!.polygon]);
                const piece = bounds([pts]);
                for (const x of [floor.minX, floor.maxX]) {
                    for (const back of [true, false]) {
                        const crease = back ? floor.minY : floor.maxY;
                        const mouth = back ? piece.minY : piece.maxY;
                        const tip = crease + (back ? inset : -inset);
                        const end = pts.filter(p => Math.abs(p.x - x) <= radius + 0.001
                            && (back ? p.y <= tip + 0.001 : p.y >= tip - 0.001));
                        const mouthX = end.filter(p => p.y === mouth).map(p => p.x).sort((a, b) => a - b);
                        expect(mouthX).toHaveLength(2);
                        expect(mouthX[0]).toBeCloseTo(x - radius, 3);
                        expect(mouthX[1]).toBeCloseTo(x + radius, 3);
                        const tipPoints = end.filter(p => Math.abs(p.y - tip) < 0.001);
                        expect(tipPoints).toHaveLength(1);
                        expect(tipPoints[0].x).toBeCloseTo(x, 3);
                        // Join where the end crease meets the slot curve:
                        // sqrt(inset x (2 radius - inset)) from centreline,
                        // level with the floor crease (Pacdora SVG join).
                        const join = Math.sqrt(inset * (2 * radius - inset));
                        expect(end.some(p => Math.abs(Math.abs(p.x - x) - join) < 0.002
                            && Math.abs(p.y - crease) < 0.002), `${thickness} ${part} join`).toBe(true);
                        // A second square notch or a cut across the slot would
                        // reverse the direction along this monotone curve.
                        const sign = back ? 1 : -1;
                        for (let i = 1; i < end.length; i++)
                            expect(sign * (end[i].x - end[i - 1].x)).toBeGreaterThanOrEqual(0);
                    }
                }
                pts.forEach((a, i) => {
                    const b = pts[(i + 1) % pts.length];
                    if (a.x === b.x || a.y === b.y) return;
                    // Only short chords within a slot's curved cap may slope
                    // (16 chords per quad: longest about 0.121 x radius).
                    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.13 * radius + 0.01);
                    expect(Math.min(Math.abs(a.x - floor.minX), Math.abs(a.x - floor.maxX))).toBeLessThanOrEqual(radius + 0.001);
                    expect(Math.min(Math.abs(a.y - floor.minY), Math.abs(a.y - floor.maxY))).toBeLessThanOrEqual(inset + 0.001);
                });
            }
        }
    });
    it('tongues the bleed wherever slot radius exceeds bleed, plain otherwise', () => {
        // Pacdora SVG downloads 2026-12-27, bleed 5: white 210g radius
        // 1 and E radius 1.5 keep plain rectangular bleed; BB radius 6
        // tongues with walls centre +/-1 and tip 5 short of the cut
        // tip. A radius 5 = bleed stays plain; BC/AB/AC/AA follow the
        // same offset rule (half = radius - bleed).
        for (const [grade, thickness] of [['e', 1.5], ['c', 4], ['a', 5]] as const) {
            const plain = generateDieline({ ...box, length: 302, width: 204, depth: 61, thickness,
                construction: 'corrugated', measuredPaperPreset: true, measuredEditorStock: 'corrugated-' + grade });
            expect(pathPolygons(plain.bleedPath).map(p => p.length), grade).toEqual([4, 4]);
            for (const part of ['base', 'lid'])
                expect(pathPolygons(extractPart(plain, part).bleedPath).map(p => p.length), grade + ' ' + part).toEqual([4]);
        }
        for (const [grade, thickness, inset] of [['bb', 6, 4], ['bc', 7, 5], ['ab', 8, 5], ['ac', 9, 6], ['aa', 9, 6]] as const) {
            const radius = thickness, half = radius - 5;
            const result = generateDieline({ ...box, length: 302, width: 204, depth: 61, thickness,
                construction: 'corrugated', measuredPaperPreset: true, measuredEditorStock: 'corrugated-' + grade });
            const outlines = pathPolygons(result.bleedPath);
            // Combined and per-part (Base/Lid view) bleeds carry the same tongue.
            expect(outlines.map(p => p.length), grade).toEqual([208, 208]);
            for (const part of ['base', 'lid'])
                expect(pathPolygons(extractPart(result, part).bleedPath).map(p => p.length), grade + ' ' + part).toEqual([208]);
            for (const [index, part] of ['base', 'lid'].entries()) {
                const bleed = outlines[index];
                const floor = bounds([result.panels.find(p => p.id === part + '-base')!.polygon]);
                for (const back of [true, false]) {
                    const crease = back ? floor.minY : floor.maxY;
                    for (const x of [floor.minX, floor.maxX]) {
                        // Tongue = slot offset by bleed 5: walls x +/-
                        // half, deepest tip inset-5 from the floor crease
                        // (BB: 1 before it), wall ends level with the cut
                        // wall ends (inset-radius from the crease), join
                        // scaled by half/radius (BB join +0.9428, 0.6667
                        // before the tongue tip, as in the Pacdora SVG).
                        const sign = back ? 1 : -1;
                        const deepestY = crease + sign * (inset - 5);
                        const wallY = crease + sign * (inset - radius);
                        const end = bleed.filter(p => Math.abs(p.x - x) <= half + 0.001
                            && (back ? p.y >= wallY - 0.001 && p.y <= deepestY + 0.001
                                : p.y <= wallY + 0.001 && p.y >= deepestY - 0.001));
                        expect(end.length, grade + ' ' + part).toBeGreaterThan(24);
                        const minX = Math.min(...end.map(p => p.x));
                        const maxX = Math.max(...end.map(p => p.x));
                        expect(minX).toBeCloseTo(x - half, 3);
                        expect(maxX).toBeCloseTo(x + half, 3);
                        const deepest = back ? Math.max(...end.map(p => p.y)) : Math.min(...end.map(p => p.y));
                        expect(deepest).toBeCloseTo(deepestY, 3);
                        const deepestPoints = end.filter(p => Math.abs(p.y - deepest) < 0.001);
                        expect(deepestPoints.length, grade + ' ' + part).toBeGreaterThanOrEqual(1);
                        expect(deepestPoints.some(p => Math.abs(p.x - x) < 0.001), grade + ' ' + part + ' tip centre').toBe(true);
                        // Wall ends level with the cut wall ends; the
                        // Pacdora wall-side curve (split quad) then
                        // leaves the wall gradually, so sampled points
                        // still at the wall x sit between wall and tip.
                        const sidePoints = end.filter(p => Math.abs(Math.abs(p.x - x) - half) < 0.001);
                        expect(sidePoints.some(p => Math.abs(p.y - wallY) < 0.001), grade + ' ' + part + ' wall end').toBe(true);
                        for (const side of sidePoints)
                            expect(Math.abs(side.y - wallY)).toBeLessThanOrEqual(Math.abs(deepestY - wallY) + 0.001);
                        const tongueInset = inset * half / radius;
                        const tongueJoin = Math.sqrt(tongueInset * (2 * half - tongueInset));
                        expect(end.some(p => Math.abs(Math.abs(p.x - x) - tongueJoin) < 0.002
                            && Math.abs(p.y - (deepestY - sign * tongueInset)) < 0.002), grade + ' ' + part + ' tongue join').toBe(true);
                    }
                }
            }
        }
    });
    it('keeps the combined bleed identical in Base and Lid views', () => {
        for (const thickness of [0.5, 1.5, 5, 5.5, 5.99, 6, 7, 8, 9]) {
            const result = generateDieline({ ...box, thickness });
            const combined = pathPolygons(result.bleedPath);
            expect(combined).toHaveLength(2);
            for (const [index, part] of ['base', 'lid'].entries()) {
                const single = extractPart(result, part);
                const local = pathPolygons(single.bleedPath);
                expect(local, `${thickness} ${part}`).toHaveLength(1);
                // Tongue wherever radius exceeds bleed 5 (thickness
                // over 5 here, radius = caliper), plain rectangle else.
                expect(local[0], `${thickness} ${part}`).toHaveLength(thickness > 5 ? 208 : 4);
                if (thickness <= 5)
                    expect(axisAligned(local[0]), `${thickness} ${part} diagonal bleed`).toBe(true);
                local[0].forEach((a, i) => {
                    const b = local[0][(i + 1) % local[0].length];
                    if (a.x !== b.x && a.y !== b.y)
                        expect(Math.hypot(a.x - b.x, a.y - b.y), `${thickness} ${part} long diagonal`).toBeLessThan(0.13 * Math.max(0, thickness - 5) + 0.01);
                });
                const offset = sheetBoxes(result)[index];
                expect(combined[index], `${thickness} ${part}`).toHaveLength(local[0].length);
                local[0].forEach((point, pointIndex) => {
                    // SVG paths round each coordinate to 0.001 mm before
                    // translation, so allow at most two rounding units.
                    expect(Math.abs(combined[index][pointIndex].x - offset.x - point.x), `${thickness} ${part} x`).toBeLessThan(0.002);
                    expect(Math.abs(combined[index][pointIndex].y - offset.y - point.y), `${thickness} ${part} y`).toBeLessThan(0.002);
                });
            }
        }
    });
    it('changes flap values and design size with thickness, manufacture size fixed', () => {
        const preset = (thickness: number): BoxParams => ({ style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true });
        // Pacdora 160010 defaults at E-flute 1.5mm; spacing and bleed stay fixed.
        expect(fefco0300Values(preset(1.5))).toEqual({
            telescopeFit: 6, telescopeTrayCorner: 62, telescopeLidCorner: 63.5, telescopeShared: 1.5,
            telescopeLidHeight: 62.5, telescopeFoldOffset: 1, telescopeCornerRadius: 1.5, telescopeSpacing: 15, bleed: 5,
        });
        const bFlute = fefco0300Values(preset(3));
        expect(bFlute.telescopeFit).toBe(12);
        expect(bFlute.telescopeTrayCorner).toBe(63);
        expect(bFlute.telescopeLidCorner).toBe(66);
        expect(bFlute.telescopeLidHeight).toBe(64);
        expect(bFlute.telescopeFoldOffset).toBe(2);
        expect(bFlute.telescopeCornerRadius).toBe(3);
        expect(bFlute.telescopeSpacing).toBe(15);
        expect(bFlute.bleed).toBe(5);
        for (const t of [0.2, 0.42, 0.5, 1, 1.5, 3, 7]) {
            const modes = fefco0300SizeModes(preset(t));
            expect(modes.manufacture).toEqual({ length: 302, width: 204, depth: 61 });
            expect(modes.inner.length).toBeLessThan(302);
            expect(modes.outer.length).toBeGreaterThan(302);
        }
        // Design (overall) size at each recorded Pacdora material default
        // must match exactly, not within a tolerance.
        const design: [number, number, number][] = [
            [0.2, 864.1, 327.3], // art custom
            [0.26, 864.49, 328.23], // kraft 190g
            [0.27, 864.53, 328.26], // white 210g
            [0.32, 864.88, 328.56], // art 350g
            [0.33, 864.92, 328.59], // kraft 250g
            [0.35, 865, 328.65], // white 250g
            [0.42, 865.43, 329.01], // white 300g
            [0.46, 865.74, 329.28], // kraft 350g
            [0.5, 865.9, 329.4], // white custom
            [0.55, 866.25, 329.8], // white 400g
            [1, 868.5, 332.5], // N-flute
            [1.2, 869.3, 333.5], // F-flute (lid 430.3 x 333.5, base 424 x 326)
            [1.5, 872, 336.5], // E-flute
            [3, 881, 347], // B-flute
            [4, 886.5, 353.5], // C/BE-flute (lid 447.5 x 353.5, base 424 x 326)
            [5, 892, 360], // A-flute (lid 453 x 360, base 424 x 326)
            [6, 899, 368], // BB-flute
            [7, 904.5, 374.5], // BC-flute
            [8, 910, 381], // AB-flute (lid 471 x 381, base 424 x 326)
            [9, 917, 389], // AC-flute
        ];
        for (const [t, width, height] of design) {
            const overall = generateDieline(preset(t)).overallSize;
            expect(overall.width).toBeCloseTo(width, 6);
            expect(overall.height).toBeCloseTo(height, 6);
        }
        expect(fefco0300Values(preset(0.42)).telescopeFit).toBe(1.59);
        expect(fefco0300Values(preset(1)).telescopeFit).toBe(3.5);
        expect(fefco0300Values(preset(1.2)).telescopeFit).toBe(3.9); // F-flute lid 430.3 x 333.5
        expect(fefco0300Values(preset(4)).telescopeFit).toBe(15.5); // C-flute lid 447.5 x 353.5
        expect(fefco0300Values(preset(5)).telescopeFit).toBe(19); // A-flute lid 453 x 360
        expect(fefco0300Values(preset(7)).telescopeFit).toBe(27.5);
        expect(fefco0300Values(preset(8)).telescopeFit).toBe(31); // AB-flute lid 471 x 381
        expect(fefco0300Values(preset(0.27)).telescopeFit).toBe(0.99); // white 210g 864.53 x 328.26
        expect(fefco0300Values(preset(0.35)).telescopeFit).toBe(1.3); // white 250g 865 x 328.65
        expect(fefco0300Values(preset(0.55)).telescopeFit).toBe(2.15); // white 400g 866.25 x 329.8
        expect(fefco0300Values(preset(0.26)).telescopeFit).toBe(0.97); // kraft 190g 864.49 x 328.23
        expect(fefco0300Values(preset(0.33)).telescopeFit).toBe(1.26); // kraft 250g 864.92 x 328.59
        expect(fefco0300Values(preset(6)).telescopeFit).toBe(24); // BB-flute 899 x 368
        expect(fefco0300Values(preset(9)).telescopeFit).toBe(36); // AC-flute 917 x 389
        // AA-flute is also 9mm but Pacdora reads 918.5 x 390.5, so it is
        // keyed by stock identity, not thickness alone.
        const aa = generateDieline({ ...preset(9), measuredEditorStock: 'corrugated-aa' }).overallSize;
        expect(aa.width).toBeCloseTo(918.5, 6);
        expect(aa.height).toBeCloseTo(390.5, 6);
        expect(fefco0300Values({ ...preset(9), measuredEditorStock: 'corrugated-aa' }).telescopeFit).toBe(37.5);
        // Pacdora Details panel live-read 2026-12-27 (paid login): the
        // panel values are quantised (BB offset 4, radius 6, corners
        // 65/71; BC 5/7/66/73; AA 6/9/67/76) and radius/offset drive
        // the drawn slot (SVG downloads, asserted above).
        // Thin board quantises too: art 200g 0/1/61/61, white 210g
        // 0.5/1/61.5/62, white 400g 0.5/1.5/61.5/62, N/F 1/1.5/62/63.
        expect(fefco0300Values(preset(6))).toMatchObject({
            telescopeTrayCorner: 65, telescopeLidCorner: 71,
            telescopeFoldOffset: 4, telescopeCornerRadius: 6,
        });
        expect(fefco0300Values(preset(7))).toMatchObject({
            telescopeTrayCorner: 66, telescopeLidCorner: 73,
            telescopeFoldOffset: 5, telescopeCornerRadius: 7,
        });
        expect(fefco0300Values({ ...preset(9), measuredEditorStock: 'corrugated-aa' })).toMatchObject({
            telescopeTrayCorner: 67, telescopeLidCorner: 76,
            telescopeFoldOffset: 6, telescopeCornerRadius: 9,
        });
        expect(fefco0300Values(preset(0.2))).toMatchObject({
            telescopeTrayCorner: 61, telescopeLidCorner: 61,
            telescopeFoldOffset: 0, telescopeCornerRadius: 1,
        });
        expect(fefco0300Values(preset(0.27))).toMatchObject({
            telescopeTrayCorner: 61.5, telescopeLidCorner: 62,
            telescopeFoldOffset: 0.5, telescopeCornerRadius: 1,
        });
        expect(fefco0300Values(preset(0.55))).toMatchObject({
            telescopeTrayCorner: 61.5, telescopeLidCorner: 62,
            telescopeFoldOffset: 0.5, telescopeCornerRadius: 1.5,
        });
        expect(fefco0300Values(preset(1))).toMatchObject({
            telescopeTrayCorner: 62, telescopeLidCorner: 63,
            telescopeFoldOffset: 1, telescopeCornerRadius: 1.5,
        });
        expect(fefco0300Values(preset(1.2))).toMatchObject({
            telescopeTrayCorner: 62, telescopeLidCorner: 63,
            telescopeFoldOffset: 1, telescopeCornerRadius: 1.5,
        });
        // SD clamps to default + t (live-read limits below): at t=1 the
        // recorded default is 3.5, so an entered 6 stops at 4.5.
        expect(fefco0300Values({ ...preset(1), flapSizes: { telescopeFit: 6 } }).telescopeFit).toBe(4.5);
    });
    it('matches Pacdora SD/shared and lid size at non-default thicknesses', () => {
        const preset = (thickness: number, stock: string): BoxParams => ({
            style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness,
            unit: 'mm', construction: 'corrugated', measuredPaperPreset: true, measuredEditorStock: stock,
        });
        // Live-read 2026-12-27 at manufacture 302 x 204 x 61, base always
        // 424 x 326; shared derived from the lid arrow (lid height - 326 -
        // 2t - SD). Equal thickness matched across grades (AA excepted),
        // so the pairs are keyed by thickness, not stock.
        const cases: [string, number, number, number, number, number][] = [
            // stock, t, SD, shared, lid width, lid height
            ['corrugated-e', 1.1, 3.7, 1.1, 429.9, 333],
            ['corrugated-e', 2, 7, 2, 435, 339],
            ['corrugated-n', 0.8, 3.1, 1.2, 428.7, 331.9],
            ['white-custom', 0.8, 3.1, 1.2, 428.7, 331.9],
            ['corrugated-custom', 0.8, 3.1, 1.2, 428.7, 331.9],
            ['corrugated-b', 2.5, 9.5, 2.5, 438.5, 343],
            ['corrugated-bb', 5.5, 21.5, 5.5, 456.5, 364],
            ['corrugated-e', 1.25, 4, 1.75, 430.5, 334.25],
            ['corrugated-e', 1.75, 6.5, 2.25, 434, 338.25],
            ['corrugated-c', 3.5, 13, 3.5, 444, 349.5],
            ['corrugated-a', 4.5, 18, 4.5, 451, 357.5],
        ];
        for (const [stock, t, sd, shared, lidWidth, lidHeight] of cases) {
            const params = preset(t, stock);
            const values = fefco0300Values(params);
            expect(values.telescopeFit, `${stock} ${t} SD`).toBe(sd);
            expect(values.telescopeShared, `${stock} ${t} shared`).toBe(shared);
            const pieces = sheetBoxes(generateDieline(params));
            expect(pieces.map((p) => p.part), `${stock} ${t}`).toEqual(['base', 'lid']);
            expect(pieces[0].width, `${stock} ${t} base`).toBeCloseTo(424, 6);
            expect(pieces[0].height, `${stock} ${t} base`).toBeCloseTo(326, 6);
            expect(pieces[1].width, `${stock} ${t} lid`).toBeCloseTo(lidWidth, 6);
            expect(pieces[1].height, `${stock} ${t} lid`).toBeCloseTo(lidHeight, 6);
            expect(fefco0300SizeModes(params).manufacture, `${stock} ${t}`)
                .toEqual({ length: 302, width: 204, depth: 61 });
        }
        // A stale draft carrying the old generic fit/shared (4t / t) at
        // these calipers must not mask the recorded pair.
        const staleE2 = { ...preset(2, 'corrugated-e'), flapSizes: { telescopeFit: 8, telescopeShared: 2 } };
        const cleanedE2 = withoutStaleFefco0300Flaps(staleE2, 'corrugated-e');
        expect(cleanedE2.flapSizes?.telescopeFit).toBeUndefined();
        expect(fefco0300Values(cleanedE2).telescopeFit).toBe(7);
        const staleN = { ...preset(0.8, 'corrugated-n'), flapSizes: { telescopeFit: 3.2, telescopeShared: 0.8 } };
        const cleanedN = withoutStaleFefco0300Flaps(staleN, 'corrugated-n');
        expect(cleanedN.flapSizes?.telescopeFit).toBeUndefined();
        expect(cleanedN.flapSizes?.telescopeShared).toBeUndefined();
        expect(fefco0300Values(cleanedN)).toMatchObject({ telescopeFit: 3.1, telescopeShared: 1.2 });
        // A deliberate non-generic SD at these calipers stays a customer choice.
        const chosen = { ...preset(2, 'corrugated-e'), flapSizes: { telescopeFit: 6 } };
        expect(withoutStaleFefco0300Flaps(chosen, 'corrugated-e')).toBe(chosen);
    });
    it('compares the E-flute tool paths with the 160010 manufacture DXF, including closing edges', async () => {
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        const result = generateDieline(preset);
        const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
        const { compareDielineDxf } = await import(comparator);
        const reference = readFileSync('resources/js/fixtures/dielines/fefco-160010-302x204x61-reference.dxf', 'utf8');
        // 16 chords/quadrant + 0.001 mm coordinate rounding, compared to
        // the sampled native splines. The reference also has a 0.001 mm stub.
        const { layers } = compareDielineDxf(reference, dielineToDxf(result), 0.004);
        for (const layer of ['cut', 'crease', 'bleed'])
            expect(layers[layer].status, JSON.stringify(layers[layer])).toBe('sampled match');

        // Path length including the Z closing segment: a closed subpath
        // has pts.length segments, the last wrapping back to pts[0];
        // omitting it under-measures every closed outline.
        const pathLength = (d: string) => svgPathToPolylines(d).reduce((sum, { pts, closed }) => {
            const segments = closed ? pts.length : pts.length - 1;
            for (let i = 0; i < segments; i++) {
                const a = pts[i], b = pts[(i + 1) % pts.length];
                sum += Math.hypot(b.x - a.x, b.y - a.y);
            }
            return sum;
        }, 0);
        // The native DXF integrates to 4033.494 mm, slightly longer than
        // Pacdora Info's 4033.44 mm. Keep both reference readings explicit.
        const cut = pathLength(result.cutPath);
        const crease = result.creasePaths.reduce((sum, d) => sum + pathLength(d), 0);
        expect(Math.abs(cut - 4033.494)).toBeLessThan(0.05);
        expect(Math.abs(cut - 4033.44)).toBeLessThan(0.06);
        expect(Math.abs(crease - 2525.69)).toBeLessThan(0.01);
        console.info('FEFCO 0300 E-flute (mm)', { cut, crease });
    });
    it('lists triple-wall grades greyed, starts custom white at 0.5 and mirrors flap clamps', () => {
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        // Pacdora 160010 lists these grades; enablement was not verified, so greyed.
        for (const grade of ['bcb', 'bac', 'baa', 'aca', 'aaa'])
            expect(boxStock(preset, `corrugated-${grade}`), grade).toBe('greyed');
        expect(catalogueCaliper(preset, 'white-custom')).toBe(.5);
        // Recorded custom kraft starts like custom white: 0.5 mm, 865.9 x 329.4.
        expect(catalogueCaliper(preset, 'kraft-custom')).toBe(.5);
        expect(catalogueCaliper(preset, 'art-custom')).toBe(.2);
        const fields = flapFields(preset);
        // Pacdora 160010 Details limits live-read 2026-12-27 at E-flute
        // 1.5, Manufacture 302 x 204 x 61 (extreme entries clamp).
        expect([fields.telescopeFit.min, fields.telescopeFit.max]).toEqual([3, 7.5]);
        expect([fields.telescopeTrayCorner.min, fields.telescopeTrayCorner.max]).toEqual([8, 151]);
        expect([fields.telescopeLidCorner.min, fields.telescopeLidCorner.max]).toEqual([8, 154]);
        expect([fields.telescopeCornerRadius.min, fields.telescopeCornerRadius.max]).toEqual([1.5, 3]);
        expect([fields.telescopeLidHeight.min, fields.telescopeLidHeight.max]).toEqual([10, 62.5]);
        expect([fields.telescopeFoldOffset.min, fields.telescopeFoldOffset.max]).toEqual([0, 1.5]);
        expect([fields.telescopeSpacing.min, fields.telescopeSpacing.max]).toEqual([10, 20]);
        expect([fields.bleed.min, fields.bleed.max]).toEqual([2, 10]);
        expect(fields.telescopeShared.max).toBe(15);
        // The generator clamps the same way.
        const extreme = fefco0300Values({ ...preset, flapSizes: { telescopeFit: 999, telescopeTrayCorner: 999, telescopeLidCorner: 0, telescopeCornerRadius: 999, telescopeLidHeight: 999, telescopeFoldOffset: 999, telescopeSpacing: 999, bleed: 999 } });
        expect(extreme).toMatchObject({ telescopeFit: 7.5, telescopeTrayCorner: 151, telescopeLidCorner: 8, telescopeCornerRadius: 3, telescopeLidHeight: 62.5, telescopeFoldOffset: 1.5, telescopeSpacing: 20, bleed: 10 });
    });
    it('offers BC-flute in the picker, greys triple-wall there and keeps recorded thickness limits', () => {
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        const options = pickerMaterialGroups(preset).flatMap(group => group.items);
        const option = (value: string) => options.find(item => item.value === value);
        expect(option('corrugated-bc')?.disabled).toBe(false);
        expect(option('corrugated-bb')?.disabled).toBe(false);
        for (const grade of ['bcb', 'bac', 'baa', 'aca', 'aaa'])
            expect(option(`corrugated-${grade}`)?.disabled, grade).toBe(true);
        expect(option('kraft-120g')?.disabled).toBe(true);
        // Thickness ranges recorded on Pacdora 160010.
        const ranges: [string, number, number][] = [
            ['white-custom', .2, .8], ['kraft-custom', .2, .8], ['art-custom', .2, .5],
            ['corrugated-n', .8, 1], ['corrugated-e', 1.1, 2], ['corrugated-b', 2.5, 3],
            ['corrugated-bc', 6, 7],
        ];
        for (const [stock, min, max] of ranges)
            expect(thicknessRange(preset, stock), stock).toEqual({ min, max, fixed: false });
        // Thicker board: Manufacture fixed, inner shrinks, outer grows (local formula).
        expect(fefco0300SizeModes({ ...preset, thickness: 3 })).toEqual({
            manufacture: { length: 302, width: 204, depth: 61 },
            inner: { length: 298, width: 196, depth: 59 },
            outer: { length: 316, width: 223, depth: 65 },
        });
    });
    it('audits every picker material: enabled list, thickness limits and default overall size', () => {
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        const options = pickerMaterialGroups(preset).flatMap(group => group.items);
        const option = (value: string) => options.find(item => item.value === value);
        // Every stock Pacdora 160010 lets this box use, at its default caliper.
        // All overall sizes below are live-read Pacdora design areas
        // (2026-12-24, every selectable material), asserted exact here so a
        // material change cannot silently move the sheet.
        const enabled: [string, number, number, number][] = [
            ['white-210g', .27, 864.53, 328.26], ['white-250g', .35, 865, 328.65],
            ['white-300g', .42, 865.43, 329.01], ['white-350g', .5, 865.9, 329.4],
            ['white-400g', .55, 866.25, 329.8], ['white-custom', .5, 865.9, 329.4],
            ['kraft-190g', .26, 864.49, 328.23], ['kraft-250g', .33, 864.92, 328.59],
            ['kraft-350g', .46, 865.74, 329.28], ['kraft-custom', .5, 865.9, 329.4],
            ['art-200g', .2, 864.1, 327.3], ['art-350g', .32, 864.88, 328.56],
            ['art-custom', .2, 864.1, 327.3],
            ['corrugated-n', 1, 868.5, 332.5], ['corrugated-f', 1.2, 869.3, 333.5],
            ['corrugated-e', 1.5, 872, 336.5], ['corrugated-b', 3, 881, 347],
            ['corrugated-c', 4, 886.5, 353.5], ['corrugated-be', 4, 886.5, 353.5], // BE live-read same as C
            ['corrugated-a', 5, 892, 360], ['corrugated-bb', 6, 899, 368],
            ['corrugated-bc', 7, 904.5, 374.5], ['corrugated-ab', 8, 910, 381], // AB lid 471 x 381
            ['corrugated-ac', 9, 917, 389], ['corrugated-aa', 9, 918.5, 390.5], // AA stock-keyed, not t=9 generic
            ['corrugated-custom', 1.5, 872, 336.5],
        ];
        for (const [stock, t, width, height] of enabled) {
            expect(option(stock)?.disabled, stock).toBe(false);
            const result = generateDieline({ ...preset, thickness: t, measuredEditorStock: stock });
            const overall = result.overallSize;
            expect(overall.width, stock).toBeCloseTo(width, 2);
            expect(overall.height, stock).toBeCloseTo(height, 2);
            // Per-piece arrows on every material: base never moves
            // (424 x 326); lid is overall minus base + 15mm spacing wide
            // and the full overall height (F-flute: 430.3 x 333.5).
            const pieces = sheetBoxes(result);
            expect(pieces.map((p) => p.part), stock).toEqual(['base', 'lid']);
            expect(pieces[0].width, stock).toBeCloseTo(424, 6);
            expect(pieces[0].height, stock).toBeCloseTo(326, 6);
            expect(pieces[1].width, stock).toBeCloseTo(width - 439, 2);
            expect(pieces[1].height, stock).toBeCloseTo(height, 2);
            // Manufacture never moves with the board.
            expect(fefco0300SizeModes({ ...preset, thickness: t }).manufacture, stock)
                .toEqual({ length: 302, width: 204, depth: 61 });
        }
        // Adjustable ranges for every flute and custom stock (Pacdora rules,
        // docs/pacdora-thickness-limits.md); fixed weights lock to one caliper.
        const ranges: [string, number, number][] = [
            ['corrugated-f', 1, 1.2], ['corrugated-c', 3.5, 4], ['corrugated-be', 4, 5],
            ['corrugated-a', 4.5, 5], ['corrugated-bb', 5.5, 6], ['corrugated-ab', 7, 8],
            ['corrugated-ac', 8, 9], ['corrugated-aa', 9, 9], ['corrugated-custom', .8, 9],
        ];
        for (const [stock, min, max] of ranges)
            expect(thicknessRange(preset, stock), stock).toEqual({ min, max, fixed: false });
        for (const [stock, t] of enabled.filter(([stock]) => /^(white|kraft|art)-\d+g$/.test(stock)))
            expect(thicknessRange(preset, stock), stock).toEqual({ min: t, max: t, fixed: true });
        // Picker shape: White/Kraft/Art/Corrugated groups, 26 selectable
        // stocks and exactly 6 greyed (kraft 120g + triple-wall grades).
        const groups = pickerMaterialGroups(preset);
        expect(groups.map((g) => g.group)).toEqual(['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']);
        expect(options.filter((o) => !o.disabled)).toHaveLength(26);
        expect(options.filter((o) => o.disabled).map((o) => o.value).sort()).toEqual(
            ['corrugated-aaa', 'corrugated-aca', 'corrugated-baa', 'corrugated-bac', 'corrugated-bcb', 'kraft-120g']);
    });
    it('keeps die geometry clean and rectangular at every selectable thickness', () => {
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        for (const t of [0.2, 0.27, 0.5, 1, 1.2, 1.5, 3, 4, 5, 6, 7, 8, 9]) {
            const result = generateDieline({ ...preset, thickness: t });
            // Plain rectangles only: 4 corners, every edge axis-aligned,
            // so no diagonal cut lines at any thickness (arc-notch slot
            // experiment reverted 2026-12-24; do not reintroduce it).
            for (const panel of result.panels) {
                expect(panel.polygon, `${t} ${panel.id}`).toHaveLength(4);
                panel.polygon.forEach((p, i) => {
                    const q = panel.polygon[(i + 1) % 4];
                    expect(p.x === q.x || p.y === q.y, `${t} ${panel.id}`).toBe(true);
                });
            }
            for (const part of ['base', 'lid']) {
                const wall = bounds([result.panels.find((p) => p.id === `${part}-back`)!.polygon]);
                const left = bounds([result.panels.find((p) => p.id === `${part}-corner-back-left`)!.polygon]);
                const right = bounds([result.panels.find((p) => p.id === `${part}-corner-back-right`)!.polygon]);
                const slotWidth = 2 * (t <= 0.5 ? 1 : t < 2 ? 1.5 : t); // panel corner radius x2
                expect(wall.minX - left.maxX, `${t} ${part}`).toBeCloseTo(slotWidth, 2);
                expect(right.minX - wall.maxX, `${t} ${part}`).toBeCloseTo(slotWidth, 2);
            }
            // Bleed bbox grows by 10 mm; the outline tongues inside each
            // slot wherever radius exceeds bleed 5 (asserted above).
            const bleedPts = [...result.bleedPath.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
            const bleedBox = bounds([bleedPts]);
            expect(bleedBox.minX, `${t}`).toBeCloseTo(-5, 6);
            expect(bleedBox.minY, `${t}`).toBeCloseTo(-5, 6);
            expect(bleedBox.width, `${t}`).toBeCloseTo(result.overallSize.width + 10, 6);
            expect(bleedBox.height, `${t}`).toBeCloseTo(result.overallSize.height + 10, 6);
            expect(result.bleedPath.match(/Z/g), `${t}`).toHaveLength(2);
        }
    });
    it('drops only stale generic fit/shared overrides from a saved draft', () => {
        const bc: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 7, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true, fefco0300SizeMode: 'manufacture' };
        // BC draft with the old generic fit 28 (= 4t) materialised:
        // it would draw 905 mm wide, masking Pacdora's 904.5 mm.
        const stale = { ...bc, flapSizes: { telescopeFit: 28, telescopeShared: 7 } };
        expect(generateDieline(stale).overallSize.width).toBeCloseTo(905, 6);
        const cleaned = withoutStaleFefco0300Flaps(stale, 'corrugated-bc');
        expect(cleaned.flapSizes?.telescopeFit).toBeUndefined();
        expect(cleaned.fefco0300SizeMode).toBe('manufacture'); // mode choice kept
        expect(generateDieline(cleaned).overallSize.width).toBeCloseTo(904.5, 6);
        expect(generateDieline(cleaned).overallSize.height).toBeCloseTo(374.5, 6);
        // A deliberate non-generic value is a customer choice and stays.
        const chosen = { ...bc, flapSizes: { telescopeFit: 20 } };
        expect(withoutStaleFefco0300Flaps(chosen, 'corrugated-bc')).toBe(chosen);
        // AA at 9 mm: generic fit 36 would draw AC's 917 mm, not AA's 918.5.
        const aa = { ...bc, thickness: 9, flapSizes: { telescopeFit: 36 } };
        const aaCleaned = withoutStaleFefco0300Flaps(aa, 'corrugated-aa');
        expect(generateDieline({ ...aaCleaned, measuredEditorStock: 'corrugated-aa' }).overallSize.width).toBeCloseTo(918.5, 6);
        // AC at 9 mm: generic fit 36 is the recorded pair, so it stays.
        expect(withoutStaleFefco0300Flaps(aa, 'corrugated-ac')).toBe(aa);
        // Stock identity passed as generateDieline's material argument must
        // reach the generator (editor AA showed SD 36 / 917 when it did not).
        expect(generateDieline(aaCleaned, 'corrugated-aa').overallSize.width).toBeCloseTo(918.5, 6);
        expect(generateDieline(aaCleaned, 'corrugated-ac').overallSize.width).toBeCloseTo(917, 6);
    });
    it('reinterprets the same entered size per size mode, as Pacdora does', () => {
        // Live-read 2026-12-27 (paid Pacdora, Abdullah Engineer Chrome):
        // entered 302 x 204 x 61 stays entered in every mode; E-flute
        // base/lid arrows Manufacture 424 x 326 / 433 x 336.5, Inner
        // 428 x 332 / 437 x 342.5, Outer 413 x 312.5 / 422 x 323;
        // BB-flute Inner 440 x 350 / 476 x 392. Combined sheet is
        // base width + 15 spacing + lid width, height the taller part.
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        const overall = (p: BoxParams) => generateDieline(p).overallSize;
        expect(overall({ ...preset, fefco0300SizeMode: 'manufacture' })).toEqual({ width: 872, height: 336.5 });
        expect(overall({ ...preset, fefco0300SizeMode: 'inside' })).toEqual({ width: 880, height: 342.5 });
        expect(overall({ ...preset, fefco0300SizeMode: 'outer' })).toEqual({ width: 850, height: 323 });
        expect(fefco0300Values({ ...preset, fefco0300SizeMode: 'inside' })).toMatchObject({ telescopeFit: 6, telescopeTrayCorner: 63, telescopeLidCorner: 64.5, telescopeCornerRadius: 1.5, telescopeLidHeight: 63.5, telescopeFoldOffset: 1 });
        expect(fefco0300Values({ ...preset, fefco0300SizeMode: 'outer' })).toMatchObject({ telescopeFit: 6, telescopeTrayCorner: 60, telescopeLidCorner: 61.5, telescopeCornerRadius: 1.5, telescopeLidHeight: 60.5, telescopeFoldOffset: 1 });
        const bb = { ...preset, thickness: 6, measuredEditorStock: 'corrugated-bb' };
        expect(overall({ ...bb, fefco0300SizeMode: 'inside' })).toEqual({ width: 931, height: 392 });
        expect(fefco0300Values({ ...bb, fefco0300SizeMode: 'inside' })).toMatchObject({ telescopeFit: 24, telescopeTrayCorner: 69, telescopeLidCorner: 75, telescopeCornerRadius: 6, telescopeLidHeight: 71, telescopeFoldOffset: 4 });
        // BB Outer is the narrow exception (live-read 2026-12-27): the
        // entered size shows rewritten as 296 x 193 x 58 (display only,
        // stored size untouched) and the flap defaults reset to the
        // 3 mm / 51 mm reference SD 18 / tray 55 / lid 58 / radius 3 /
        // lid height 56 / fold 2, shared 3, drawing base 380 x 272 and
        // lid 404 x 299. It must not generalise: BB Outer at another
        // entered size and BB Manufacture/Inner keep the plain formula.
        const bbOuter = { ...bb, fefco0300SizeMode: 'outer' as const };
        expect(fefco0300BbOuterDisplaySize(bbOuter)).toEqual({ length: 296, width: 193, depth: 58 });
        expect(fefco0300BbOuterDisplaySize(bb)).toBeUndefined();
        expect(fefco0300BbOuterDisplaySize({ ...bbOuter, length: 300 })).toBeUndefined();
        expect(fefco0300Values(bbOuter)).toMatchObject({ telescopeFit: 18, telescopeTrayCorner: 55, telescopeLidCorner: 58, telescopeShared: 3, telescopeCornerRadius: 3, telescopeLidHeight: 56, telescopeFoldOffset: 2 });
        const bbOuterPieces = sheetBoxes(generateDieline(bbOuter));
        expect([bbOuterPieces[0].width, bbOuterPieces[0].height]).toEqual([380, 272]);
        expect([bbOuterPieces[1].width, bbOuterPieces[1].height]).toEqual([404, 299]);
        expect(overall(bbOuter)).toEqual({ width: 799, height: 299 });
        expect(fefco0300Values({ ...bbOuter, length: 300 }).telescopeFit).toBe(24);
    });
    it('clamps flap limits as Pacdora does at BB, white 210g, art 200g and E-flute', () => {
        // Extreme-entry clamps live-read 2026-12-27, Manufacture
        // 302 x 204 x 61. One formula set fits all four: SD 2t to
        // default + t, tray 8 to entered length / 2 (151), lid corner
        // 8 to round((302 + SD current) / 2), lid height 10 to its
        // default, spacing 10-20; radius/fold/bleed split paper
        // (radius default-1.5 / 0 to fold default / 3-10) vs corrugated (1.5 to
        // twice radius default / 0 to caliper / 2-10).
        const at = (thickness: number, stock: string): BoxParams => ({ style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true, measuredEditorStock: stock });
        const range = (params: BoxParams, key: keyof ReturnType<typeof flapFields>) => [flapFields(params)[key].min, flapFields(params)[key].max];
        const bb = at(6, 'corrugated-bb'), white = at(0.27, 'white-210g'), art = at(0.2, 'art-200g'), e = at(1.5, 'corrugated-e');
        expect(range(bb, 'telescopeFit')).toEqual([12, 30]);
        expect(range(bb, 'telescopeTrayCorner')).toEqual([8, 151]);
        expect(range(bb, 'telescopeLidCorner')).toEqual([8, 163]);
        expect(range(bb, 'telescopeCornerRadius')).toEqual([1.5, 12]);
        expect(range(bb, 'telescopeLidHeight')).toEqual([10, 67]);
        expect(range(bb, 'telescopeFoldOffset')).toEqual([0, 6]);
        expect(range(bb, 'telescopeSpacing')).toEqual([10, 20]);
        expect(range(bb, 'bleed')).toEqual([2, 10]);
        expect(range(white, 'telescopeFit')).toEqual([0.54, 1.26]);
        expect(range(white, 'telescopeTrayCorner')).toEqual([8, 151]);
        expect(range(white, 'telescopeLidCorner')).toEqual([8, 151]);
        expect(range(white, 'telescopeCornerRadius')).toEqual([1, 1.5]);
        expect(range(white, 'telescopeLidHeight')).toEqual([10, 61.27]);
        expect(range(white, 'telescopeFoldOffset')).toEqual([0, 0.5]);
        expect(range(white, 'bleed')).toEqual([3, 10]);
        expect(range(art, 'telescopeFit')).toEqual([0.4, 0.9]);
        expect(range(art, 'telescopeCornerRadius')).toEqual([1, 1.5]);
        expect(range(art, 'telescopeLidHeight')).toEqual([10, 61.2]);
        expect(range(art, 'telescopeFoldOffset')).toEqual([0, 0]);
        expect(range(art, 'bleed')).toEqual([3, 10]);
        expect(range(e, 'telescopeFit')).toEqual([3, 7.5]);
        expect(range(e, 'telescopeLidCorner')).toEqual([8, 154]);
        expect(range(e, 'telescopeCornerRadius')).toEqual([1.5, 3]);
        expect(range(e, 'telescopeFoldOffset')).toEqual([0, 1.5]);
        expect(range(e, 'bleed')).toEqual([2, 10]);
        // The generator clamps extreme entries to the same limits.
        const extreme = (params: BoxParams) => fefco0300Values({ ...params, flapSizes: { telescopeFit: 999, telescopeTrayCorner: 999, telescopeLidCorner: 999, telescopeCornerRadius: 999, telescopeLidHeight: 999, telescopeFoldOffset: 999, telescopeSpacing: 999, bleed: 0 } });
        expect(extreme(bb)).toMatchObject({ telescopeFit: 30, telescopeTrayCorner: 151, telescopeLidCorner: 166, telescopeCornerRadius: 12, telescopeLidHeight: 67, telescopeFoldOffset: 6, telescopeSpacing: 20, bleed: 2 });
        expect(extreme(art)).toMatchObject({ telescopeTrayCorner: 151, telescopeCornerRadius: 1.5, telescopeLidHeight: 61.2, telescopeFoldOffset: 0, bleed: 3 });
        expect(extreme(art).telescopeFit).toBeCloseTo(0.9, 10);
        expect(extreme(white).telescopeFit).toBeCloseTo(1.26, 10);
        expect(fefco0300Values({ ...white, flapSizes: { telescopeFit: 0, telescopeCornerRadius: 0 } })).toMatchObject({ telescopeCornerRadius: 1 });
        expect(fefco0300Values({ ...white, flapSizes: { telescopeFit: 0 } }).telescopeFit).toBeCloseTo(0.54, 10);
        // Live 2026-12-28: white 400g radius is locked at its 1.5
        // default (999 and 0 both clamp to 1.5); AA SD 18-46.5,
        // tray max 151, radius max 18, lid height max 70, fold max 9,
        // and lid corner clamped 160 while SD sat at its 18 minimum;
        // E at 400 mm long with SD 7.5 clamped tray 200 / lid 204.
        const white400 = at(0.55, 'white-400g'), aa = at(9, 'corrugated-aa');
        expect(range(white400, 'telescopeCornerRadius')).toEqual([1.5, 1.5]);
        expect(fefco0300Values({ ...white400, flapSizes: { telescopeCornerRadius: 999 } }).telescopeCornerRadius).toBe(1.5);
        expect(fefco0300Values({ ...white400, flapSizes: { telescopeCornerRadius: 0 } }).telescopeCornerRadius).toBe(1.5);
        expect(range(aa, 'telescopeFit')).toEqual([18, 46.5]);
        expect(range(aa, 'telescopeTrayCorner')).toEqual([8, 151]);
        expect(range(aa, 'telescopeCornerRadius')).toEqual([1.5, 18]);
        expect(range(aa, 'telescopeLidHeight')).toEqual([10, 70]);
        expect(range(aa, 'telescopeFoldOffset')).toEqual([0, 9]);
        expect(fefco0300Values({ ...aa, flapSizes: { telescopeFit: 18, telescopeLidCorner: 999 } }).telescopeLidCorner).toBe(160);
        const e400 = { ...e, length: 400, width: 300, depth: 100 };
        expect(fefco0300Values({ ...e400, flapSizes: { telescopeFit: 7.5, telescopeTrayCorner: 999, telescopeLidCorner: 999 } })).toMatchObject({ telescopeTrayCorner: 200, telescopeLidCorner: 204 });
    });
    it('characterises paper size modes; the Pacdora paper sweep does not fit one formula yet', () => {
        // Paper mode sweep live-read 2026-12-27 (entered 302 x 204 x
        // 61): art 200g Inner base 424.4 x 326.4 / lid 425.3 x 327.5
        // with flap defaults unchanged, Outer 422.5 x 324.5 /
        // 423.6 x 325.4, lid height 60.9; white 350g Manufacture lid
        // 426.9 x 328, Inner 425.2 x 328.2 / 427.5 x 329.6, Outer
        // 420.3 x 324.6 / 423.2 x 326.6, lid height 60.8. The current
        // corrugated-proven formula matches the paper sheet widths to
        // ~0.1 mm but not the heights (white 350g Outer base height
        // 324.6 vs formula 321.5; its Manufacture lid height 328 vs
        // the recorded-pair 329.4, a difference of exactly
        // 2 x (61.5 - 60.8), the Outer lid height), and the residuals
        // are not monotonic in caliper, so no paper formula is proven
        // and none is implemented. These expectations pin current
        // behaviour only; they are not Pacdora matches.
        const at = (thickness: number, stock: string, mode: 'manufacture' | 'inside' | 'outer'): BoxParams => ({ style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true, measuredEditorStock: stock, fefco0300SizeMode: mode });
        const pieces = (params: BoxParams) => sheetBoxes(generateDieline(params)).map((b) => [Math.round(b.width * 100) / 100, Math.round(b.height * 100) / 100]);
        expect(pieces(at(0.2, 'art-200g', 'inside'))).toEqual([[424.53, 326.8], [425.63, 328.1]]);
        expect(pieces(at(0.2, 'art-200g', 'outer'))).toEqual([[422.53, 324.2], [423.63, 325.5]]);
        expect(pieces(at(0.5, 'white-350g', 'manufacture'))).toEqual([[424, 326], [426.9, 329.4]]);
        expect(pieces(at(0.5, 'white-350g', 'inside'))).toEqual([[425.33, 328], [428.23, 331.4]]);
        expect(pieces(at(0.5, 'white-350g', 'outer'))).toEqual([[420.33, 321.5], [423.23, 324.9]]);
        expect(fefco0300Values(at(0.2, 'art-200g', 'outer')).telescopeLidHeight).toBeCloseTo(60.93, 2);
        expect(fefco0300Values(at(0.5, 'white-350g', 'outer')).telescopeLidHeight).toBeCloseTo(60.83, 2);
    });
    // TODO(0300 paper modes): re-read art 200g / white 210g / white
    // 350g Inner and Outer in fresh Pacdora projects (one material
    // per project, flap panel + both arrows each mode) to separate a
    // real paper formula from mode-switch state carry-over, then
    // replace the characterisation above with exact expectations.
    it.todo('matches Pacdora paper size-mode arrows and flap defaults exactly');
    it('labels the presentation PDF size as Manufacture', async () => {
        const preset: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        const result = generateDieline(preset);
        // Content streams are compressed; inflate them to read the text.
        const { inflateSync } = await import('node:zlib');
        const pdfText = (bytes: Uint8Array) => {
            const raw = Buffer.from(bytes).toString('latin1');
            const streams: string[] = [];
            for (const match of raw.matchAll(/\/Length\s+(\d+)\s*>>\s*stream\r?\n/g)) {
                const start = match.index! + match[0].length;
                const data = raw.slice(start, start + Number(match[1]));
                try { streams.push(inflateSync(Buffer.from(data, 'latin1')).toString('latin1')); }
                catch { streams.push(data); }
            }
            // pdf-lib writes text as hex strings: <4D616E...> Tj.
            return (raw + streams.join('\n')).replace(/<([0-9A-Fa-f]+)> Tj/g,
                (_m, hex: string) => Buffer.from(hex, 'hex').toString('latin1'));
        };
        const raw = pdfText(await buildPrintPdf(
            [{ name: 'Outside', result, artwork: null }], { title: 'FEFCO 0300', params: preset }));
        expect(raw).toContain('Manufacture dimensions');
        expect(raw).toContain('302(L) × 204(W) × 61(H) mm');
        expect(raw).not.toContain('Inside box size');
        // A4 card carries the same label and per-piece dimension lines.
        const a4 = pdfText(await buildPrintPdf(
            [{ name: 'Outside', result, artwork: null }], { title: 'FEFCO 0300', params: preset, scale: 'a4' }));
        expect(a4).toContain('Manufacture dimensions');
        expect(a4).toContain('424 mm');
        expect(a4).toContain('433 mm');
    });
});
