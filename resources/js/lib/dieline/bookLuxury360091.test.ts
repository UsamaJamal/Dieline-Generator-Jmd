import { expect, it } from 'vitest';
import fixture from './reference/pacdora-360091-inspection.json';
import { generateBookLuxury360091, type Seg360091 } from './styles/book-luxury-360091';

const row = fixture.rows[0];
const base = { ...row.manufacture, thickness: row.thickness };
const norm = (s: Seg360091) => s.type === 'line'
    ? ['L', s.x1, s.y1, s.x2, s.y2]
    : ['A', s.cx, s.cy, s.r, ((s.start % 360) + 360) % 360, ((s.end % 360) + 360) % 360];
const key = (a: (string | number)[]) => a.map((v) => typeof v === 'number' ? v.toFixed(3) : v).join(',');
const sortedKeys = (segs: Seg360091[]) => segs.map((s) => key(norm(s))).sort();

it('matches inspected Pacdora default inner/manufacture/outer exactly', () => {
    const r = generateBookLuxury360091(base);
    expect(r.sizes.inner).toEqual(row.inner);
    expect(r.sizes.manufacture).toEqual(row.manufacture);
    expect(r.sizes.outer).toEqual(row.outer);
    expect(r.thickness).toBe(2);
});

it('Info inner/outer follow swept formulas at varied L/W/H/t', () => {
    expect(fixture.infoFormulas.inner).toBe('(L-4t-0.6)x(W-4t-0.6)x(2H-2t-0.3)');
    expect(fixture.infoFormulas.outer).toBe('(L+0.3)x(W+0.3)x(2H+0.6)');
    const f = (v: number) => Math.round(v * 1000) / 1000;
    for (const [length, width, depth, requested, thickness = requested] of [
        [208.6, 158.6, 44.3, 2], [300, 200, 60, 0.5], [150, 100, 30, 4, 3],
        [271.4, 183.9, 57.2, 1.7], [120, 90, 25, 3.3, 3],
    ]) {
        const r = generateBookLuxury360091({ length, width, depth, thickness: requested });
        expect(r.thickness).toBe(thickness);
        expect(r.sizes.inner).toEqual({
            length: f(length - 4 * thickness - 0.6),
            width: f(width - 4 * thickness - 0.6),
            depth: f(2 * depth - 2 * thickness - 0.3),
        });
        expect(r.sizes.outer).toEqual({
            length: f(length + 0.3), width: f(width + 0.3), depth: f(2 * depth + 0.6),
        });
        expect(r.sizes.manufacture).toEqual({ length, width, depth });
    }
});

it('matches DXF edge-to-edge: 12 pieces, every cut/crease/bleed segment', () => {
    const r = generateBookLuxury360091(base);
    expect(r.pieces).toHaveLength(12);
    expect(r.groups).toHaveLength(8);
    expect(fixture.dxf.pieces).toBe(12);
    for (const fp of fixture.dxf.pieceData) {
        const p = r.pieces.find((x) => x.id === fp.id)!;
        expect(p, fp.id).toBeTruthy();
        expect([p.width, p.height]).toEqual(fp.cut.extent);
        expect(p.cutLength).toBeCloseTo(fp.cut.length, 2);
        expect(p.creaseLength).toBeCloseTo(fp.crease.length, 2);
        expect(p.bleedLength).toBeCloseTo(fp.bleed.length, 2);
        expect(sortedKeys(p.cutSegments)).toEqual(fp.cutSegments.map(key).sort());
        expect(sortedKeys(p.creaseSegments)).toEqual(fp.creaseSegments.map(key).sort());
        expect(sortedKeys(p.bleedSegments)).toEqual(fp.bleedSegments.map(key).sort());
        // bleed 3mm where DXF has a bleeds layer, none on liner/frame-hard
        expect(p.bleed).toBe(fp.bleed.segments ? 3 : 0);
    }
});

it('is parametric in L/W/H (extents move by the panel formulas)', () => {
    const a = generateBookLuxury360091(base);
    const byId = (r: ReturnType<typeof generateBookLuxury360091>, id: string) =>
        r.pieces.find((p) => p.id === id)!;
    const big = generateBookLuxury360091({ length: 300, width: 200, depth: 60, thickness: 2 });
    // wrap central panel L+0.7 x W+0.7, wall H+0.2: bottom wrap extent
    expect(byId(big, 'bottom-wrap').width).toBeCloseTo(300.7 + 2 * (60.2 + 2.5 + 20), 3);
    expect(byId(big, 'bottom-wrap').height).toBeCloseTo(30 + 200.7 + 60.2 + 22.5, 3);
    expect(byId(big, 'liner-1').width).toBeCloseTo(300 + 120, 3);
    expect(byId(big, 'frame-hard-1').width).toBeCloseTo(300 + 200 - 9.6, 3);
    expect(byId(big, 'outside-connection').height).toBeCloseTo(2 * 59.5, 3);
    for (const change of [{ length: 300 }, { width: 100 }, { depth: 60 }]) {
        const r = generateBookLuxury360091({ ...base, ...change });
        expect(JSON.stringify(r.pieces)).not.toBe(JSON.stringify(a.pieces));
    }
    expect(generateBookLuxury360091({ ...base, thickness: 0.1 }).thickness).toBe(0.5);
    expect(generateBookLuxury360091({ ...base, thickness: 9 }).thickness).toBe(4);
    expect(generateBookLuxury360091({ ...base, depth: 54.3 }).sizes.outer.depth)
        .toBeCloseTo(row.outer.depth + 20, 5);
});
