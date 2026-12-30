import { describe, expect, it } from 'vitest';
import { bounds, generateDieline } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { drawerDetails, drawerMarks } from './drawerMeasurements';
import { pickBasicDimensions } from './dielineAnnotations';
const params: BoxParams = { style: 'drawer', length: 250, width: 179, depth: 44, thickness: 0.5, unit: 'mm', construction: 'folding' };
describe('drawer measurements', () => {
    it('reports the current geometry and does not invent unavailable reference features', () => {
        const details = drawerDetails(params);
        // Corner 52 is the gusset diagonal actually drawn: 0.85 x 43.5 x sqrt(2).
        expect(details.map((d) => d.value)).toEqual([15, 52, 252, 13, 0.5, 20, 5]);
        expect(details[2].children?.map((d) => d.value)).toEqual([181, 46]);
        expect(details[0].children?.map((d) => d.value)).toEqual([20, 0.3, 0.3]);
        expect(details[1].children?.map((d) => d.value)).toEqual([1, 10, 1.3, 11, 0.5, 9, 5, 2.5, 10]);
        expect(details[1].children?.every((d) => d.reference)).toBe(true);
        expect(details[3].children?.[0].value).toBe(15);
        expect(details[4].reference).toBe(true);
    });
    it('128020 Flap Details mirror Pacdora Details groups, values from geometry', () => {
        const details = drawerDetails({ style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true });
        // Pacdora Details (live Chrome 2026-12-25) has exactly five
        // groups: G 12, GG 25, L5 121, cushion 20, spacing 10; then
        // sleeve 342.5 and bleed 3. No GR/NX/GGT/T1 group exists there.
        expect(details.map((d) => d.label)).toEqual([
            'Side panel glue flaps (G)', 'Sleeve glue flap (GG)',
            'Cushioning wall end flaps (L5)', 'Cushioning side wall width',
            'Tray-to-sleeve spacing', 'Sleeve', 'Bleed',
        ]);
        expect(details.map((d) => d.value)).toEqual([12, 25, 121, 20, 10, 342.5, 3]);
        expect(details[5].children?.map((d) => d.value)).toEqual([244.6, 63]);
        // Only the 15 degree sleeve-glue taper is a reference child;
        // its Pacdora group label (GGT?) is not proven.
        expect(details[1].children).toEqual([
            { key: 'drawerGT', label: 'Sleeve glue angle', value: 15, unit: '°', reference: true },
        ]);
        expect(details.every((d) => !d.reference)).toBe(true);
    });
    it('128020 default white 210 g and B-flute keep flap-basic values, sleeve/bleed per stock', () => {
        // Default stock (Pacdora screenshot 2026-12-28): white 210 g
        // t0.27, sleeve 342.11 (341.6 + 0.51 outer offset), paper
        // bleed 3; flap-basic G/GG/L5/cushion/spacing unchanged.
        const white210 = drawerDetails({ style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.27, unit: 'mm', construction: 'folding', drawer128020: true });
        expect(white210.map((d) => d.value)).toEqual([12, 25, 121, 20, 10, 342.11, 3]);
        // B-flute t3: sleeve 346.6, corrugated bleed 5, same flaps.
        const bFlute = drawerDetails({ style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 3, unit: 'mm', construction: 'folding', drawer128020: true });
        expect(bFlute.map((d) => d.value)).toEqual([12, 25, 121, 20, 10, 346.6, 5]);
    });
    it('128020 mode display reads allowances at the effective size (large anchor G15/GG35)', () => {
        const base: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true };
        // Outer reinterpret is exact vs Pacdora: L5 120, sleeve 341.6.
        const outer = drawerDetails({ ...base, drawer128020SizeMode: 'outer' });
        expect(outer.map((d) => d.value)).toEqual([12, 25, 120, 20, 10, 341.6, 3]);
        // Inner effective 383.2x283.2x62: Pacdora G15/GG35/L5 142,
        // sleeve 384.1 -- Manufacture entered at that size reads the
        // same G/GG (live 2026-12-28), so display follows the exact-
        // state geometry anchor. Cushion 20 / spacing 10 at this
        // large state are local model values, not yet Pacdora-read.
        const inner = drawerDetails({ ...base, drawer128020SizeMode: 'inside' });
        expect(inner.map((d) => d.value)).toEqual([15, 35, 142, 20, 10, 384.1, 3]);
        const large = drawerDetails({ ...base, length: 383.2, width: 283.2, depth: 62 });
        expect(large.map((d) => d.value)).toEqual([15, 35, 142, 20, 10, 384.1, 3]);
    });
    it('matches the 9 mm body flap at the requested reference dimensions', () => {
        const reference = { ...params, length: 85, width: 40.6, depth: 20.6 };
        const result = generateDieline(reference);
        const details = drawerDetails(reference);
        expect(details.map((d) => d.value)).toEqual([9, 19, 87, 13, 0.5, 20, 5]);
        expect(details[2].children?.map((d) => d.value)).toEqual([42.6, 22.6]);
        const corner = drawerMarks(result, reference, 'outside', 'drawerCorner', ['drawerCorner'])[0];
        expect(Math.hypot(corner.line!.b.x - corner.line!.a.x, corner.line!.b.y - corner.line!.a.y)).toBeCloseTo(19, 0);
        const mark = drawerMarks(result, reference, 'outside', 'drawerBody', ['drawerBody'])[0];
        expect(mark.text).toBe('9');
        expect(mark.line!.b.x - mark.line!.a.x).toBeCloseTo(9);
    });
    it('draws the sleeve and gap measurements on the combined sheet', () => {
        const result = generateDieline(params);
        const body = drawerMarks(result, params, 'outside', 'drawerBody', ['drawerBody']);
        expect(body.map((m) => m.text)).toEqual(['15', '20', '0.3', '0.3']);
        expect(body.slice(1).every((m) => m.to)).toBe(true);
        const corners = drawerMarks(result, params, 'outside', 'drawerCorner', ['drawerCorner']);
        expect(corners.map((m) => m.key)).toEqual(['drawerCorner', 'drawerXR', 'drawerX2', 'drawerOF1', 'drawerD2', 'drawerR', 'drawerL1', 'drawerW1', 'drawerS', 'drawerT']);
        expect(corners.slice(1).every((m) => m.to)).toBe(true);
        const mirrored = drawerMarks(result, params, 'inside', 'drawerCorner', ['drawerCorner']);
        expect(mirrored[1].to!.x).toBeCloseTo(result.overallSize.width - corners[1].to!.x);
        const sleeve = drawerMarks(result, params, 'outside', 'drawerSleeve', ['drawerSleeve']);
        expect(sleeve.map((m) => m.text)).toEqual(['252', '181', '46']);
        const glue = drawerMarks(result, params, 'outside', 'drawerGlue', ['drawerGlue']);
        expect(glue.map((mark) => mark.text)).toEqual(['13', '15']);
        expect(glue[1].to).toBeDefined();
        const fold = drawerMarks(result, params, 'outside', 'drawerFold', [])[0];
        const wall = result.panels.find((panel) => panel.id === 'drawer-right')!;
        expect(fold.text).toBe('0.5');
        expect(fold.to!.x).toBeCloseTo(Math.max(...wall.polygon.map((point) => point.x)));
        expect(fold.to!.y).toBeCloseTo(result.panels.find((panel) => panel.id === 'drawer-base')!.polygon[0].y);
        const gap = drawerMarks(result, params, 'outside', 'drawerGap', [])[0];
        expect(gap.line!.b.x - gap.line!.a.x).toBeCloseTo(20);
    });
    it('128020 bleed arrow sits outside the cut edge, gap arrow between pieces', () => {
        const p128020: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true };
        const result = generateDieline(p128020);
        const bleed = drawerMarks(result, p128020, 'outside', 'drawerBleed', [])[0];
        expect(bleed.text).toBe('3');
        expect(bleed.line!.b.x - bleed.line!.a.x).toBeCloseTo(3);
        // Ends at the leftmost cut edge (sleeve), starts in the bleed area.
        const cutMinX = Math.min(...result.panels.flatMap((panel) => panel.polygon.map((point) => point.x)));
        expect(bleed.line!.b.x).toBeCloseTo(cutMinX);
        expect(bleed.line!.a.x).toBeCloseTo(cutMinX - 3);
        const gap = drawerMarks(result, p128020, 'outside', 'drawerGap', [])[0];
        expect(gap.text).toBe('10');
        expect(gap.line!.b.x - gap.line!.a.x).toBeCloseTo(10);
    });
    it('128020 inside view mirrors every flap arrow to the other side, same lengths', () => {
        const p128020: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true };
        const result = generateDieline(p128020);
        const W = result.overallSize.width;
        // Bleed arrow moves to outside the right cut edge on the inside view.
        const bleed = drawerMarks(result, p128020, 'inside', 'drawerBleed', [])[0];
        expect(bleed.text).toBe('3');
        expect(bleed.line!.a.x).toBeCloseTo(W);
        expect(bleed.line!.b.x).toBeCloseTo(W + 3);
        const gap = drawerMarks(result, p128020, 'inside', 'drawerGap', [])[0];
        expect(gap.line!.b.x - gap.line!.a.x).toBeCloseTo(10);
        // G / L5 / cushion arrows span their panels at the labelled
        // lengths on both sides (mirrored, same lengths).
        for (const side of ['outside', 'inside'] as const) {
            const glue = drawerMarks(result, p128020, side, 'drawerCorner', [])[0];
            expect(glue.text).toBe('12');
            expect(Math.abs(glue.line!.b.y - glue.line!.a.y)).toBeCloseTo(12);
            const ear = drawerMarks(result, p128020, side, 'drawerBody', [])[0];
            expect(ear.text).toBe('121');
            expect(ear.line!.b.x - ear.line!.a.x).toBeCloseTo(121);
            const cushion = drawerMarks(result, p128020, side, 'drawerFold', [])[0];
            expect(cushion.text).toBe('20');
            expect(Math.abs(cushion.line!.b.y - cushion.line!.a.y)).toBeCloseTo(20);
        }
    });
    it('128020 every flap arrow label equals its drawn span, baseline and Inner anchor', () => {
        // Label-vs-span lock for all seven marks (GG and sleeve spans
        // were not asserted before), both views, at the baseline
        // G12/GG25 state and the Inner G15/GG35 anchor state. This
        // locks local arrow consistency only; Pacdora arrow
        // placement/label-vs-span on its canvas is not checked.
        const base: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true };
        const states = [
            [base, ['12', '25', '121', '20', '10', '342.5', '3']],
            [{ ...base, drawer128020SizeMode: 'inside' as const }, ['15', '35', '142', '20', '10', '384.1', '3']],
            [{ ...base, drawer128020SizeMode: 'outer' as const }, ['12', '25', '120', '20', '10', '341.6', '3']],
        ] as const;
        for (const [params, texts] of states) {
            const result = generateDieline(params);
            for (const side of ['outside', 'inside'] as const) {
                const marks = drawerMarks(result, params, side, null, []);
                expect(marks.map((m) => m.text), side).toEqual(texts);
                for (const mark of marks)
                    expect(Math.hypot(mark.line!.b.x - mark.line!.a.x, mark.line!.b.y - mark.line!.a.y), `${side} ${mark.key}`)
                        .toBeCloseTo(Number(mark.text), 6);
            }
        }
    });
    it('128020 basic arrows label the entered size in every mode; Manufacture length span stays on the floor creases', () => {
        // Pacdora labels the tray floor 341.6 (the entered Manufacture
        // length) although the floor panel is 340.6 wide (L - 1); the
        // geometry must not be widened to match the label. Inner/Outer
        // reinterpret the entered size, so their labels also read the
        // entered 341.6 x 241.6 x 61 and label = drawn span there.
        const base: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true };
        for (const mode of ['manufacture', 'inside', 'outer'] as const) {
            const params = { ...base, drawer128020SizeMode: mode };
            const specs = pickBasicDimensions(generateDieline(params), 'outside', params);
            expect(specs.map((s) => s.labelMm ?? s.valueMm), mode).toEqual([341.6, 241.6, 61]);
            const spans = specs.map((s) => s.orientation === 'horizontal' ? Math.abs(s.x2 - s.x1) : Math.abs(s.y2 - s.y1));
            (mode === 'manufacture' ? [340.6, 241.6, 61] : [341.6, 241.6, 61]).forEach((want, i) => expect(spans[i], `${mode} ${i}`).toBeCloseTo(want, 6));
        }
    });
    it('128020 Manufacture basic arrow tips sit on the floor/wall creases, both views, white 210/350', () => {
        // Thickness change moves sleeve/tray sizes, not the Manufacture
        // floor: 340.6 x 241.6 with a 61 wall at both proven paper
        // stocks, and all three basic arrows tip exactly on those
        // creases (length label 341.6 over a 340.6 span). Inside view
        // mirrors x only. Inner/Outer tip placement is Pacdora
        // capture-gated and deliberately not locked here.
        for (const thickness of [0.27, 0.5]) {
            const params: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness, unit: 'mm', construction: 'folding', drawer128020: true };
            const result = generateDieline(params);
            const floor = bounds([result.panels.find((p) => p.id === 'drawer-base')!.polygon]);
            const wall = bounds([result.panels.find((p) => p.id === 'drawer-back')!.polygon]);
            expect([floor.width, floor.height, wall.height]).toEqual([340.6, 241.6, 61]);
            for (const side of ['outside', 'inside'] as const) {
                const [length, width, depth] = pickBasicDimensions(result, side, params);
                const unmirror = (x: number) => side === 'inside' ? result.overallSize.width - x : x;
                const lx = [unmirror(length.x1), unmirror(length.x2)].sort((a, b) => a - b);
                expect(lx[0], `${thickness} ${side} length left tip`).toBeCloseTo(floor.minX, 6);
                expect(lx[1], `${thickness} ${side} length right tip`).toBeCloseTo(floor.maxX, 6);
                expect(Math.min(width.y1, width.y2), `${thickness} ${side} width top tip`).toBeCloseTo(floor.minY, 6);
                expect(Math.max(width.y1, width.y2), `${thickness} ${side} width bottom tip`).toBeCloseTo(floor.maxY, 6);
                expect(Math.min(depth.y1, depth.y2), `${thickness} ${side} depth top tip`).toBeCloseTo(wall.minY, 6);
                expect(Math.max(depth.y1, depth.y2), `${thickness} ${side} depth bottom tip`).toBeCloseTo(wall.maxY, 6);
            }
        }
    });
    it('sliding surprise 12802001 flap details: G12 GG16 L5=83 cushion20 spacing10 bleed5', () => {
        const sliding: BoxParams = { style: 'drawer', length: 240, width: 166, depth: 30, thickness: 0.5, unit: 'mm', construction: 'folding', options: { slidingSurprise: true } };
        const details = drawerDetails(sliding);
        const flat = details.flatMap((d) => [d, ...(d.children ?? [])]);
        const byLabel = Object.fromEntries(flat.map((d) => [d.label, d.value]));
        expect(byLabel).toMatchObject({ G: 12, GG: 16, L5: 83, Cushion: 20, 'Tray-to-sleeve spacing': 10, Bleed: 5 });
        // Details bleed reads 5, geometry bleed stays the DXF's 3.
        expect(generateDieline(sliding).bleed).toBe(3);
        const marks = drawerMarks(generateDieline(sliding), sliding, 'outside', 'drawerBody', ['drawerBody']);
        expect(marks.map((m) => m.text)).toEqual(['12', '12', '20', '83']);
        const gap = drawerMarks(generateDieline(sliding), sliding, 'outside', 'drawerGap', [])[0];
        expect(gap.line!.b.x - gap.line!.a.x).toBeCloseTo(10);
    });
});
