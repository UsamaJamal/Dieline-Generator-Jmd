import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { BoxParams, DielineResult } from '../../types/design';
import { generateDieline } from '../dieline';
import { dielineToAi } from './ai';

const PT_PER_MM = 72 / 25.4;

/** The whole file as text, content streams inflated, so labels and operators can be checked. */
function readable(bytes: Uint8Array): string {
    const raw = Buffer.from(bytes).toString('latin1');
    const streams: string[] = [];
    for (const match of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
        try {
            streams.push(inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1'));
        } catch {
            streams.push(match[1]);
        }
    }
    const content = streams.join('\n');
    // pdf-lib writes label text as hex strings; decode them for assertions.
    const decoded = content.replace(/<([0-9A-Fa-f]+)> Tj/g, (_, hex: string) => Buffer.from(hex, 'hex').toString('latin1'));
    return `${raw}\n${content}\n${decoded}`;
}

function box(raw: string, name: string): number[] {
    const match = new RegExp(`/${name} \\[\\s*([\\d. ]+)\\]`).exec(raw);
    if (!match) throw new Error(`no /${name} in the .ai file`);
    return match[1].trim().split(/\s+/).map(Number);
}

const mailer: BoxParams = { style: 'mailer', length: 220, width: 160, depth: 70, thickness: 1.5, unit: 'mm', construction: 'corrugated' };

describe('dieline AI export', () => {
    it('is a PDF-compatible file at true size with Cut/Crease/Bleed/Safe layers', async () => {
        const result = generateDieline(mailer);
        const bytes = await dielineToAi(result, { params: mailer });
        const raw = Buffer.from(bytes).toString('latin1');
        expect(raw.startsWith('%PDF-')).toBe(true);
        const { width: W, height: H } = result.overallSize;
        // Page is the sheet plus the 18 mm dimension margin each side,
        // the TrimBox is the sheet itself: 1:1 in Illustrator.
        const media = box(raw, 'MediaBox');
        expect(media[2] - media[0]).toBeCloseTo((W + 36) * PT_PER_MM, 1);
        expect(media[3] - media[1]).toBeCloseTo((H + 36) * PT_PER_MM, 1);
        const trim = box(raw, 'TrimBox');
        expect(trim[2] - trim[0]).toBeCloseTo(W * PT_PER_MM, 1);
        expect(trim[3] - trim[1]).toBeCloseTo(H * PT_PER_MM, 1);
        // Optional-content groups Illustrator shows as layers, cut on top.
        const names = [...raw.matchAll(/\/Type \/OCG\s*\/Name \(([^)]+)\)/g)].map((m) => m[1]);
        expect(names).toEqual(['Bleed', 'Safe', 'Crease', 'Cut', 'Dimensions']);
        const text = readable(bytes);
        for (const layer of names) expect(text).toContain(`/OC /${layer} BDC`);
        // Spot colours for the knife and fold lines.
        expect(raw).toContain('/Separation /Cut /DeviceCMYK');
        expect(raw).toContain('/Separation /Crease /DeviceCMYK');
        // Overall size and box size labels, worded as the SVG export.
        expect(text).toContain('Inside L 220');
        expect(text).toContain('W 160');
    });

    it('exports FEFCO 0300 at E-flute on the combined Pacdora sheet', async () => {
        const preset: BoxParams = {
            style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5,
            unit: 'mm', construction: 'corrugated', measuredPaperPreset: true,
            measuredEditorStock: 'corrugated-e',
        };
        const result = generateDieline(preset);
        expect(result.overallSize.width).toBeCloseTo(872, 6);
        expect(result.overallSize.height).toBeCloseTo(336.5, 6);
        const bytes = await dielineToAi(result, { params: preset });
        const raw = Buffer.from(bytes).toString('latin1');
        // One combined sheet: design 872 x 336.5 plus 200 x 271.375 mm,
        // Media/Trim/Bleed box all the sheet, as in the Pacdora AI/PDF.
        const media = box(raw, 'MediaBox');
        expect(media[2] - media[0]).toBeCloseTo(1072 * PT_PER_MM, 1);
        expect(media[3] - media[1]).toBeCloseTo(607.875 * PT_PER_MM, 1);
        const trim = box(raw, 'TrimBox');
        expect(trim).toEqual(media);
        const bleed = box(raw, 'BleedBox');
        expect(bleed).toEqual(media);
        const names = [...raw.matchAll(/\/Type \/OCG\s*\/Name \(([^)]+)\)/g)].map((m) => m[1]);
        expect(names).toEqual(['info', 'Dimensions', 'Dieline', 'Bleed', 'Crease', 'Cut']);
        expect(raw).toContain('/Separation /Bleed /DeviceCMYK');
        expect(raw).toContain('/Separation /Creasing /DeviceCMYK');
        expect(raw).toContain('/Separation /Cutting /DeviceCMYK');
        const text = readable(bytes);
        // Per-piece overall arrows and the info block.
        for (const label of ['424 mm', '326 mm', '433 mm', '336.5 mm', '61 mm', '204 mm', '302 mm']) {
            expect(text).toContain(label);
        }
        expect(text).toContain('Dieline information');
        expect(text).toContain('E-flute');
        expect(text).toContain('160010');
        expect(text).not.toContain('Inside L 302');
    });

    it('labels Flip Top Magnetic pieces and Manufacture size without overall arrows', async () => {
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        const result: DielineResult = generateDieline(flip);
        const text = readable(await dielineToAi(result, { params: flip, overallDimensions: false }));
        expect(text).toContain('Manufacture L 184');
        expect(text).toContain('42.15');
        expect(text).not.toContain('Inside L 180');
        for (const name of ['Interior', 'Cover', 'Hard board', 'Outside wrapping', 'Inside wrapping'])
            expect(text).toContain(name);
    });

    it('labels Drawer 128020 pieces at the Pacdora default white 210 g, and per entered mode', async () => {
        // Pacdora 128020 default stock is white 210 g (t 0.27, FREE locked),
        // Manufacture 341.6 x 241.6 x 61: sleeve 342.11 x 639.97, tray
        // 649.06 x 549.06, design 1001.17 x 767.2 (live 2026-12-28). The
        // generic AI page is design + 2 x 18 margin = 1037.17 x 803.2;
        // Pacdora's own AI sheet at white 210 g is still unmeasured, so
        // this asserts only the local generic page, as the SVG test does.
        const drawer210: BoxParams = {
            style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.27,
            unit: 'mm', construction: 'folding', drawer128020: true, measuredEditorStock: 'white-210g',
        };
        const bytes = await dielineToAi(generateDieline(drawer210), { params: drawer210 });
        const raw = Buffer.from(bytes).toString('latin1');
        const media = box(raw, 'MediaBox');
        expect(media[2] - media[0]).toBeCloseTo(1037.17 * PT_PER_MM, 1);
        expect(media[3] - media[1]).toBeCloseTo(803.2 * PT_PER_MM, 1);
        const trim = box(raw, 'TrimBox');
        expect(trim[2] - trim[0]).toBeCloseTo(1001.17 * PT_PER_MM, 1);
        expect(trim[3] - trim[1]).toBeCloseTo(767.2 * PT_PER_MM, 1);
        const text = readable(bytes);
        for (const label of ['Sleeve', '342.11', '639.97 mm', 'Drawer tray', '649.06', '549.06 mm'])
            expect(text).toContain(label);
        expect(text).toContain('Manufacture L 341.6');
        expect(text).toContain('T 0.27 mm');
        expect(text).not.toContain('343.6');
        expect(text).not.toContain('641.5');
        // Reinterpret modes: the entered size is the Inner/Outer size, so
        // the label must say so, not Manufacture (Pacdora proven live).
        const inner: BoxParams = { ...drawer210, drawer128020SizeMode: 'inside' };
        const innerText = readable(await dielineToAi(generateDieline(inner), { params: inner }));
        expect(innerText).toContain('Inside L 341.6');
        expect(innerText).not.toContain('Manufacture L 341.6');
        const outer: BoxParams = { ...drawer210, drawer128020SizeMode: 'outer' };
        const outerText = readable(await dielineToAi(generateDieline(outer), { params: outer }));
        expect(outerText).toContain('Outer L 341.6');
        expect(outerText).not.toContain('Manufacture L 341.6');
    });
});
