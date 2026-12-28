import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from '../dieline';
import { dielineFileName, dielineToSvg, formatLength } from './svg';

const params: BoxParams = { style: 'mailer', length: 220, width: 160, depth: 70, thickness: 1.5, unit: 'mm', construction: 'corrugated' };
const result = generateDieline(params);

describe('dieline SVG export', () => {
    const svg = dielineToSvg(result, { params });

    it('is a true-size SVG in millimetres', () => {
        const w = result.overallSize.width + 36;
        const h = result.overallSize.height + 36;
        expect(svg.startsWith('<?xml')).toBe(true);
        expect(svg).toContain(`width="${w}mm"`);
        expect(svg).toContain(`height="${h}mm"`);
        expect(svg).toContain(`viewBox="-18 -18 ${w} ${h}"`);
    });

    it('puts each line type on its own named layer, cut line on top', () => {
        const order = ['Bleed', 'Safe', 'Crease', 'CutContour', 'Dimensions'].map((id) => svg.indexOf(`<g id="${id}" inkscape:groupmode="layer"`));
        order.forEach((i) => expect(i).toBeGreaterThan(0));
        expect([...order].sort((a, b) => a - b)).toEqual(order);
        expect(svg).toContain(`d="${result.cutPath}"`);
        expect((svg.match(/stroke="#00a0e9"/g) ?? []).length).toBe(result.creasePaths.length);
    });

    it('labels the sheet and the box size', () => {
        expect(svg).toContain(`>${formatLength(result.overallSize.width, 'mm')}<`);
        expect(svg).toContain('Inside L 220 × W 160 × H 70 mm · T 1.5 mm');
    });

    it('labels Flip Top Magnetic 361011 by its Manufacture size, not the stored inside size', () => {
        // Stored inside 180 x 100 x 40.15 at 2 mm board; Pacdora Manufacture
        // is 184 x 104 x 42.15 (inner depth 40, stored depth is inner + 0.15).
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        const flipSvg = dielineToSvg(generateDieline(flip), { params: flip });
        expect(flipSvg).toContain('Manufacture L 184 × W 104 × H 42.15 mm');
        expect(flipSvg).not.toContain('Inside L 180');
    });

    it('keeps the box size label and piece names when only the overall arrows are hidden', () => {
        // ExportMenu downloads loose-piece boxes (hasOverallSize false, e.g.
        // Flip Top Magnetic) with overallDimensions: false. That must not take
        // the Manufacture label or the six piece names with it.
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        const flipResult = generateDieline(flip);
        const flipSvg = dielineToSvg(flipResult, { params: flip, overallDimensions: false });
        expect(flipSvg).toContain('id="Dimensions"');
        expect(flipSvg).toContain('Manufacture L 184 × W 104 × H 42.15 mm');
        for (const name of [
            'Hard board paper of interior box', 'Outside - Wrapping paper of interior box', 'Inside - Wrapping paper of interior box',
            'Hard board paper of cover box', 'Outside - Wrapping paper of cover box', 'Inside - Wrapping paper of cover box',
        ]) expect(flipSvg).toContain(`>${name} · `);
        expect(flipSvg).not.toContain(`>${formatLength(flipResult.overallSize.width, 'mm')}<`);
        expect(flipSvg).not.toContain(`>${formatLength(flipResult.overallSize.height, 'mm')}<`);
        // Hiding the whole dimensions layer still hides label and names too.
        const hidden = dielineToSvg(flipResult, { params: flip, layers: { dimensions: false } });
        expect(hidden).not.toContain('Manufacture L 184');
        expect(hidden).not.toContain('Hard board paper of interior box');
        // A normal box keeps its Inside label without the overall arrows.
        const mailerSvg = dielineToSvg(result, { params, overallDimensions: false });
        expect(mailerSvg).toContain('Inside L 220 × W 160 × H 70 mm · T 1.5 mm');
        expect(mailerSvg).not.toContain(`>${formatLength(result.overallSize.width, 'mm')}<`);
    });

    it('arrows each 0300 piece on the combined sheet, and names Drawer pieces', () => {
        const preset0300: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        const svg0300 = dielineToSvg(generateDieline(preset0300), { params: preset0300 });
        // Pacdora 160010 presentation: per-piece overall arrows plus
        // H/W/L, design area in the info block, no piece name labels.
        for (const label of ['424 mm', '326 mm', '433 mm', '336.5 mm', '61 mm', '204 mm', '302 mm']) {
            expect(svg0300).toContain(`>${label}</text>`);
        }
        expect(svg0300).toContain('>872 × 336.5 mm</text>');
        expect(svg0300).not.toContain('Base ·');

        // Drawer 128020 white 350 g (t 0.5), Manufacture 341.6 x 241.6 x 61:
        // piece labels are the Pacdora piece arrows (sleeve 342.5 x 640.2,
        // tray 648.6 x 548.6, crease 6708.15 exact live 2026-12-28), not
        // the pre-calibration 343.6 x 637.7 / 641.5 x 541.5 sizes.
        const drawer: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true };
        const drawerSvg = dielineToSvg(generateDieline(drawer), { params: drawer });
        expect(drawerSvg).toContain('>Sleeve · 342.5 × 640.2 mm</text>');
        expect(drawerSvg).toContain('>Drawer tray · 648.6 × 548.6 mm</text>');
        expect(drawerSvg).toContain('Manufacture L 341.6 × W 241.6 × H 61 mm · T 0.5 mm');
        // Pacdora default stock is white 210 g (t 0.27): sleeve
        // 342.11 x 639.97, tray 649.06 x 549.06, design 1001.17 x 767.2,
        // so the generic sheet (design + 2 x 18 margin) is
        // 1037.17 x 803.2. Pacdora's own export sheet at white 210 g is
        // still unmeasured; this asserts only the local generic sheet.
        const drawer210: BoxParams = { ...drawer, thickness: 0.27, measuredEditorStock: 'white-210g' };
        const drawer210Svg = dielineToSvg(generateDieline(drawer210), { params: drawer210 });
        expect(drawer210Svg).toContain('>Sleeve · 342.11 × 639.97 mm</text>');
        expect(drawer210Svg).toContain('>Drawer tray · 649.06 × 549.06 mm</text>');
        expect(drawer210Svg).toContain('width="1037.17mm"');
        expect(drawer210Svg).toContain('height="803.2mm"');
        expect(drawer210Svg).toContain('Manufacture L 341.6 × W 241.6 × H 61 mm · T 0.27 mm');
        expect(drawer210Svg).not.toContain('343.6');
        expect(drawer210Svg).not.toContain('641.5');
        // Reinterpret modes: the entered size is the Inner/Outer size, so
        // the slug must say so, not Manufacture (Pacdora proven live).
        const drawerInner: BoxParams = { ...drawer, drawer128020SizeMode: 'inside' };
        const innerSvg = dielineToSvg(generateDieline(drawerInner), { params: drawerInner });
        expect(innerSvg).toContain('Inside L 341.6 × W 241.6 × H 61 mm · T 0.5 mm');
        expect(innerSvg).not.toContain('Manufacture L 341.6');
        const drawerOuter: BoxParams = { ...drawer, drawer128020SizeMode: 'outer' };
        const outerSvg = dielineToSvg(generateDieline(drawerOuter), { params: drawerOuter });
        expect(outerSvg).toContain('Outer L 341.6 × W 241.6 × H 61 mm · T 0.5 mm');
        expect(outerSvg).not.toContain('Manufacture L 341.6');
        // Export filename is the entered size in every mode (reinterpret:
        // fields keep 341.6 x 241.6 x 61, geometry moves), as downloaded
        // locally 2026-12-28 (drawer-341_6x241_6x61mm.svg). Pacdora's own
        // FREE filename is still unmeasured; this locks only the local name.
        for (const p of [drawer210, drawerInner, drawerOuter]) {
            expect(dielineFileName(p)).toBe('drawer-341_6x241_6x61mm.svg');
            expect(dielineFileName(p, 'dxf')).toBe('drawer-341_6x241_6x61mm.dxf');
            expect(dielineFileName(p, 'ai')).toBe('drawer-341_6x241_6x61mm.ai');
        }
    });

    it('can label in inches and hide layers', () => {
        const inch = dielineToSvg(result, { params, unit: 'in', layers: { safe: false, dimensions: false } });
        expect(inch).not.toContain('id="Safe"');
        expect(inch).not.toContain('id="Dimensions"');
        expect(inch).toContain('id="CutContour"');
        expect(formatLength(254, 'in')).toBe('10 in');
        expect(formatLength(5.56, 'mm')).toBe('5.56 mm');
        expect(dielineToSvg(result, { params, unit: 'in' })).toContain(`>${formatLength(result.overallSize.width, 'in')}<`);
    });

    it('escapes text and keeps tags balanced', () => {
        const titled = dielineToSvg(result, { title: 'A & B <test>' });
        expect(titled).toContain('<title>A &amp; B &lt;test&gt;</title>');
        expect((titled.match(/<g[ >]/g) ?? []).length).toBe((titled.match(/<\/g>/g) ?? []).length);
    });

    it('names the file after the box', () => {
        expect(dielineFileName(params)).toBe('mailer-220x160x70mm.svg');
        expect(dielineFileName({ ...params, length: 8.5, unit: 'in' })).toBe('mailer-8_5x160x70in.svg');
        expect(dielineFileName(null)).toBe('dieline.svg');
        // 361011 stored 180x100x40.15 matches no displayed size; the file
        // is named after Manufacture 184x104x42.15.
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        expect(dielineFileName(flip)).toBe('rigid-magnetic-184x104x42_15mm.svg');
        expect(dielineFileName(flip, 'dxf')).toBe('rigid-magnetic-184x104x42_15mm.dxf');
    });
});
