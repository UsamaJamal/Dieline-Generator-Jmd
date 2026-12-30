import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline as generate } from './styles/hanging-102052';

function generateDieline(input: BoxParams) {
    const result = generate(input);
    if (result.bleed === undefined) throw new Error('Missing 102052 bleed allowance');
    return { ...result, bleed: result.bleed };
}

// Pacdora 102052 Hanging flip-top window box, measured defaults
// L180 x W50 x H120 mm, t = 0.5 mm. No Details/Flap Details tab.
const params = {
    style: 'flip-top', hanging102052: true, construction: 'folding', length: 180, width: 50, depth: 120,
    thickness: 0.5, unit: 'mm',
} as unknown as BoxParams;

const extents = (path: string) => {
    const nums = [...path.matchAll(/-?\d+\.?\d*/g)].map((m) => Number(m[0]));
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    return {
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
    };
};

it('builds the default piece at exact Pacdora cut and bleed size', () => {
    const result = generateDieline(params);
    expect(result.overallSize.width).toBeCloseTo(676.5, 2);
    expect(result.overallSize.height).toBeCloseTo(220.5, 2);
    const bleed = extents(result.bleedPath);
    expect(bleed.width).toBeCloseTo(682.5, 2);
    expect(bleed.height).toBeCloseTo(226.5, 2);
    expect(result.sizes?.inner).toEqual({ length: 179.4, width: 49.4, depth: 118.4 });
    expect(result.sizes?.outer).toEqual({ length: 180.4, width: 51.4, depth: 120.9 });
    // Window + hanging slot + euro slot + thumb notch hole subpaths.
    expect(result.cutPath.match(/Z/g)?.length).toBeGreaterThanOrEqual(5);
    expect(result.panels.find((p) => p.id === 'lid-front')?.parentId).toBe('side2');
    expect(result.panels.find((p) => p.id === 'tongue')?.parentId).toBe('lid-front');
});

it('matches Pacdora design area for every material thickness', () => {
    // t: [design width, design height] read on Pacdora per material.
    const materials: [number, number, number][] = [
        [0.27, 676.27, 220.73], [0.35, 676.35, 220.65], [0.42, 676.42, 220.58],
        [0.5, 676.5, 220.5], [0.55, 676.55, 220.45],
        [1, 677, 220], [1.2, 677.2, 219.8], [1.5, 677.5, 219.5],
        [3, 679, 218], [4, 686, 217],
    ];
    for (const [t, width, height] of materials) {
        const result = generateDieline({ ...params, thickness: t });
        expect(result.overallSize.width, `t=${t}`).toBeCloseTo(width, 2);
        expect(result.overallSize.height, `t=${t}`).toBeCloseTo(height, 2);
    }
});

it('matches Pacdora design area on L/W/H swings', { timeout: 90000 }, () => {
    const swings: [Partial<BoxParams>, number, number][] = [
        [{ length: 120 }, 496.5, 220.5],
        [{ length: 260 }, 925.5, 220.5],
        [{ width: 100 }, 779.5, 303.5],
        [{ depth: 80 }, 674.5, 178.5],
        [{ depth: 180 }, 676.5, 286.5],
        [{ length: 260, thickness: 4 }, 935, 217],
        [{ depth: 180, thickness: 4 }, 686, 283],
        // Material x dimension: large L + large W glue tier (280x150),
        // while 180x150 and 260x100 keep their sweep overall widths.
        [{ width: 150 }, 885.5, 386.5],
        [{ length: 260, width: 100, depth: 180 }, 1035.5, 369.5],
        [{ length: 280, width: 150 }, 1205.5, 386.5],
        [{ length: 280, width: 150, thickness: 1 }, 1206, 386],
        [{ length: 280, width: 150, thickness: 1.2 }, 1206.2, 385.8],
        [{ length: 280, width: 150, thickness: 1.5 }, 1206.5, 385.5],
        [{ length: 280, width: 150, thickness: 3 }, 1208, 384],
        [{ length: 280, width: 150, thickness: 4 }, 1215, 383],
        // Pacdora screenshot 280x120x200 350g: 1145.5x423.5 (glue tier
        // starts at W120; bottom depth capped at 0.7W=84). Material
        // rows use the verified thickness deltas from 280x150 above.
        [{ length: 280, width: 120, depth: 200 }, 1145.5, 423.5],
        [{ length: 280, width: 120, depth: 200, thickness: 1 }, 1146, 423],
        [{ length: 280, width: 120, depth: 200, thickness: 1.2 }, 1146.2, 422.8],
        [{ length: 280, width: 120, depth: 200, thickness: 1.5 }, 1146.5, 422.5],
        [{ length: 280, width: 120, depth: 200, thickness: 3 }, 1148, 421],
        [{ length: 280, width: 120, depth: 200, thickness: 4 }, 1155, 420],
        // 2026-12-28 sweep: glue tiers by L+W, bottom leg tiers by W.
        [{ length: 239, width: 120, depth: 200 }, 1012.5, 423.5],
        [{ length: 240, width: 120, depth: 200 }, 1015.5, 423.5],
        [{ length: 280, width: 119, depth: 200 }, 1133.5, 422],
        [{ length: 280, width: 121, depth: 200 }, 1147.5, 425],
        [{ length: 360 }, 1245.5, 228.5],
        [{ width: 65 }, 706.5, 246],
        [{ width: 120 }, 825.5, 335.5],
        [{ length: 200, width: 100, depth: 150 }, 845.5, 336.5],
        [{ length: 69.5, depth: 83 }, 341, 181.5],
    ];
    for (const [change, width, height] of swings) {
        const result = generateDieline({ ...params, ...change });
        expect(result.overallSize.width).toBeCloseTo(width, 2);
        expect(result.overallSize.height).toBeCloseTo(height, 2);
    }
});

it('is a real generator: L, W, H and thickness all change the drawing', () => {
    const result = generateDieline(params);
    for (const change of [{ length: 190 }, { width: 60 }, { depth: 130 }, { thickness: 1.5 }]) {
        expect(generateDieline({ ...params, ...change }).cutPath).not.toBe(result.cutPath);
    }
    expect(result.panels.every((panel) =>
        panel.polygon.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))).toBe(true);
});

it('matches the .ai point-for-point at default (segment counts + key points)', () => {
    const r = generateDieline(params);
    const count = (p: string, c: string) => p.match(new RegExp(c, 'g'))?.length ?? 0;
    // .ai: cut 83 L + 47 C in 12 subpaths; bleed 46 L + 14 C; 18 creases.
    expect(count(r.cutPath, 'L')).toBe(83);
    expect(count(r.cutPath, 'C')).toBe(47);
    expect(count(r.cutPath, 'M')).toBe(12);
    expect(count(r.cutPath, 'Z')).toBe(5);
    expect(count(r.bleedPath, 'L')).toBe(46);
    expect(count(r.bleedPath, 'C')).toBe(14);
    expect(r.creasePaths).toHaveLength(18);
    // Exact .ai landmarks: tab tip, dust notch, euro bump, tongue, glue.
    for (const s of [
        'M16 61.5L16 12L86 12', '91.187 0L120.813 0', 'L197.407 62L199.5 58.5L200.5 12L241.5 12',
        'L302.25 16', '303.25 13 305.25 13', 'L656.5 106.75L657.5 105.25L674.812 107.983',
        'L451 206.5', 'L41 206.5', 'L0 177.013L0 66.287L16 62',
        'M46 85.5', 'L166 157.5', '313.5 25', '333.856 19 336 19', 'M331 61.5',
        'M196.5 137.25L195.5 136.25L195.5 107.25L196.5 106.25',
    ]) expect(r.cutPath).toContain(s);
    for (const s of ['M126 12L86 12', 'M369.75 37L302.25 37', 'M16 61.5L196 61.5',
        'M656.5 136.75L656.5 106.75', 'M477 181.5L426.4 181.5'])
        expect(r.creasePaths).toContain(s);
    for (const s of ['M44 216.5L44 209.5L168 209.5', '679.5 133.541', 'L91.187 -3', 'L-3 63.985'])
        expect(r.bleedPath).toContain(s);
});

it('matches Pacdora flute geometry landmarks (E and C/BE)', () => {
    const e = generateDieline({ ...params, thickness: 1.5 });
    // E: front slot 75 x 7.5, tongue 20 x 30, bleed 5, euro slot unchanged.
    expect(e.bleed).toBe(5);
    expect(e.cutPath).toContain('M72.25 40');
    expect(e.cutPath).toContain('L657.5 106.25');
    expect(e.sizes?.inner).toEqual({ length: 178, width: 48, depth: 115 });
    expect(e.sizes?.outer).toEqual({ length: 181, width: 54, depth: 122.5 });
    const c = generateDieline({ ...params, thickness: 4 });
    // C/BE: front handle slot 87.5 x 20, tongue 26 wide, bleed 5.
    expect(c.bleed).toBe(5);
    expect(c.cutPath).toContain('M72.25 45');
    expect(c.cutPath).toContain('L660 105');
    expect(c.cutPath).toContain('313.5 25'); // euro slot unchanged, no back handle
    expect(c.sizes?.inner).toEqual({ length: 175, width: 45, depth: 107 });
    expect(c.sizes?.outer).toEqual({ length: 183, width: 61, depth: 127 });
    // Tabs are separate upright 3D panels.
    expect(c.panels.find((p) => p.id === 'front-tab')?.parentId).toBe('front-top');
    expect(c.panels.find((p) => p.id === 'back-tab')?.parentId).toBe('back-top');
    expect(c.panels.find((p) => p.id === 'back-tab')?.holes?.length).toBe(1);
});

it('matches Pacdora flute bleed landmarks (B and C/BE, 5mm offset)', () => {
    const b = generateDieline({ ...params, thickness: 3 });
    // B .ai bleed: 46 L + 22 C (split bottom/euro arcs), bounds 689 x 228.
    expect(b.bleedPath.match(/L/g)).toHaveLength(46);
    expect(b.bleedPath.match(/C/g)).toHaveLength(22);
    for (const s of [
        'M47.5 214L47.5 209L164.5 209L164.5 214',
        'C164.5 216.714 165.321 218.893 166.964 220.536',
        'L199 188.21L216 207.396', 'L474.862 52.841L472.778 7',
        'L678.373 139.224', 'L90.828 -5', 'L-5 177.85',
    ]) expect(b.bleedPath).toContain(s);
    const c = generateDieline({ ...params, thickness: 4 });
    // C/BE .ai bleed: 50 L + 22 C, bounds 696 x 227.
    expect(c.bleedPath.match(/L/g)).toHaveLength(50);
    expect(c.bleedPath.match(/C/g)).toHaveLength(22);
    for (const s of [
        'M48 213L48 208L164 208L164 213', 'L198.5 186.456L216 206.851',
        'L685.183 138.713', 'L132.404 7', 'L90.606 -5', 'L485.109 57',
    ]) expect(c.bleedPath).toContain(s);
    for (const t of [1, 1.2, 1.5]) {
        const r = generateDieline({ ...params, thickness: t });
        expect(r.bleedPath.match(/C/g), `t=${t}`).toHaveLength(22);
    }
});

it('matches Pacdora B/C cut and crease landmarks exactly', () => {
    const b = generateDieline({ ...params, thickness: 3 });
    for (const s of [
        'L84.195 6.586', 'C84.065 6.195 84.146 5.854 84.437 5.563', '90.828 0L121.172 0',
        'C196 63.657 197.343 65 199 65', 'L202 56L204 12L238 12L240 56',
        'L659 105.5L664 104L677.392 106.678', 'L451 205.5', 'L399 204', 'L169.5 204L42.5 204',
        'L0 174.013',
    ]) expect(b.cutPath).toContain(s);
    expect(b.creasePaths).toContain('M16 62L16 178.3');
    const c = generateDieline({ ...params, thickness: 4 });
    for (const s of [
        'L84.171 4.684', '90.606 0L121.394 0',
        'C196 63.933 197.567 65.5 199.5 65.5', 'L203 55L205 12L237 12L239 55',
        'L660 105L668.5 103.5L684.338 106.215', 'L451 205', 'L398.5 203', 'L169 203L43 203',
        'L0 172.913',
    ]) expect(c.cutPath).toContain(s);
});

it('keeps bleed a valid closed outline when length changes', { timeout: 300000 }, () => {
    // Sample cubics; no self-intersection, bounds = overall + bleed each side.
    const sample = (path: string): [number, number][] => {
        const toks = path.match(/[MLCZ]|-?\d+\.?\d*/g) ?? [];
        const out: [number, number][] = [];
        let i = 0, cur: [number, number] = [0, 0];
        while (i < toks.length) {
            const c = toks[i++];
            if (c === 'Z') { out.push(out[0]); continue; }
            const n = c === 'C' ? 6 : 2;
            const v = toks.slice(i, i + n).map(Number); i += n;
            if (c === 'M' || c === 'L') { cur = [v[0], v[1]]; out.push(cur); }
            else {
                const [x0, y0] = cur;
                for (let j = 1; j <= 16; j++) {
                    const u = j / 16, w = 1 - u;
                    out.push([
                        w ** 3 * x0 + 3 * w * w * u * v[0] + 3 * w * u * u * v[2] + u ** 3 * v[4],
                        w ** 3 * y0 + 3 * w * w * u * v[1] + 3 * w * u * u * v[3] + u ** 3 * v[5],
                    ]);
                }
                cur = [v[4], v[5]];
            }
        }
        return out;
    };
    const crosses = (a: number[], b: number[], c: number[], d: number[]) => {
        const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
        const den = r[0] * s[1] - r[1] * s[0];
        if (!den) return false;
        const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
        const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
        return t > 0.001 && t < 0.999 && u > 0.001 && u < 0.999;
    };
    for (const t of [0.5, 1, 3, 4]) {
        for (const length of [60, 120, 180, 280, 360, 540]) {
            for (const width of [50, 80, 150]) {
            for (const depth of [40, 120, 360]) {
            const r = generateDieline({ ...params, length, width, depth, thickness: t });
            const p = sample(r.bleedPath);
            let hits = 0;
            for (let i = 0; i < p.length - 1; i++)
                for (let j = i + 2; j < p.length - 1; j++) {
                    if (i === 0 && j === p.length - 2) continue;
                    if (crosses(p[i], p[i + 1], p[j], p[j + 1])) hits++;
                }
            expect(hits, `L=${length} t=${t}`).toBe(0);
            const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
            // True offset: bounds are cut bounds +/- bleed, inside the
            // sheet bounds +/- bleed (cut top sits below y=0 at large L).
            expect(Math.min(...xs)).toBeGreaterThanOrEqual(-r.bleed - 0.05);
            expect(Math.max(...xs)).toBeLessThanOrEqual(r.overallSize.width + r.bleed + 0.05);
            expect(Math.min(...ys)).toBeGreaterThanOrEqual(-r.bleed - 0.05);
            expect(Math.max(...ys)).toBeLessThanOrEqual(r.overallSize.height + r.bleed + 0.05);
            expect(Math.min(...xs)).toBeCloseTo(-r.bleed, 1);
            expect(Math.max(...ys)).toBeCloseTo(r.overallSize.height + r.bleed, 1);
            }
            }
        }
    }
    // Screenshot regression L280 W50 H120 (overall 985.5 x 220.5):
    // bleed diagonals at glue/top tab/bottom steps; bounds exact.
    for (const t of [0.5, 1, 3, 4]) {
        const r = generateDieline({ ...params, length: 280, width: 50, depth: 120, thickness: t });
        const p = sample(r.bleedPath);
        let hits = 0;
        for (let i = 0; i < p.length - 1; i++)
            for (let j = i + 2; j < p.length - 1; j++) {
                if (i === 0 && j === p.length - 2) continue;
                if (crosses(p[i], p[i + 1], p[j], p[j + 1])) hits++;
            }
        expect(hits, `280x50 t=${t}`).toBe(0);
        expect(Math.min(...p.map((q) => q[0]))).toBeCloseTo(-r.bleed, 1);
        expect(Math.min(...p.map((q) => q[1]))).toBeCloseTo(-r.bleed, 1);
        expect(Math.max(...p.map((q) => q[0]))).toBeCloseTo(r.overallSize.width + r.bleed, 1);
        expect(Math.max(...p.map((q) => q[1]))).toBeCloseTo(r.overallSize.height + r.bleed, 1);
    }
    expect(generateDieline({ ...params, length: 280, width: 50, depth: 120 })
        .overallSize.width).toBeCloseTo(985.5, 2);
    // Straightness (Pacdora visual: straight cut -> straight parallel
    // bleed, incl. slanted/diagonal edges; convex joins arc-like,
    // concave joins sharp). Every bleed vertex governed by a straight
    // cut edge must lie on that edge's exact offset line.
    const straightDev = (length: number, width: number, depth: number, thickness: number) => {
        const r = generateDieline({ ...params, length, width, depth, thickness });
        const contour = r.cutPath.slice(0, r.cutPath.indexOf('Z') + 1);
        const cutPts = sample(contour);
        // sample() flattens cubics; mark sampled points that came from a
        // curve by re-parsing: a cut edge is straight only between two
        // consecutive L/M vertices of the original contour.
        const toks = contour.match(/[MLCZ]|-?\d+\.?\d*/g) ?? [];
        const verts: { p: [number, number]; curve: boolean }[] = [];
        let i = 0, cur: [number, number] = [0, 0];
        while (i < toks.length) {
            const c = toks[i++];
            if (c === 'Z') break;
            const n = c === 'C' ? 6 : 2;
            const v = toks.slice(i, i + n).map(Number); i += n;
            if (c === 'M' || c === 'L') { cur = [v[0], v[1]]; verts.push({ p: cur, curve: false }); }
            else { cur = [v[4], v[5]]; verts.push({ p: cur, curve: true }); }
        }
        let dev = 0, governed = 0;
        for (const p of sample(r.bleedPath)) {
            let bd = Infinity, be = -1, bt = 0;
            for (let e = 0; e < verts.length; e++) {
                const a = verts[e].p, c = verts[(e + 1) % verts.length].p;
                const dx = c[0] - a[0], dy = c[1] - a[1], l2 = dx * dx + dy * dy;
                let tt = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
                tt = Math.max(0, Math.min(1, tt));
                const d = Math.hypot(p[0] - a[0] - tt * dx, p[1] - a[1] - tt * dy);
                if (d < bd) { bd = d; be = e; bt = tt; }
            }
            const a = verts[be].p, c = verts[(be + 1) % verts.length].p;
            const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
            if (!verts[(be + 1) % verts.length].curve && len >= 3
                && bt * len >= 0.2 && (1 - bt) * len >= 0.2
                && Math.abs(bd - r.bleed) <= 0.4) {
                governed++;
                dev = Math.max(dev, Math.abs(bd - r.bleed));
            }
        }
        expect(cutPts.length).toBeGreaterThan(0);
        return { dev, governed };
    };
    for (const [l, w, h, t] of [[280, 50, 120, 0.5], [280, 50, 120, 4], [280, 120, 200, 0.5]] as const) {
        const { dev, governed } = straightDev(l, w, h, t);
        expect(governed, `${l}x${w}x${h} t=${t}`).toBeGreaterThan(20);
        expect(dev, `${l}x${w}x${h} t=${t}`).toBeLessThanOrEqual(0.01);
    }
    // Narrow-mouth bridging: front top edge and dust-flap top edge are
    // collinear with a 4.5mm slit between them at W50; the distance
    // field offset V-dips into the slit (visible bleed break), while
    // Pacdora bridges it with one straight segment. No bleed vertex
    // may dip below the straight top bleed line across the mouth
    // (x 295-320 at L280; top bleed y=9 paper, y=7 flute).
    for (const t of [0.5, 1, 3, 4]) {
        const r = generateDieline({ ...params, length: 280, width: 50, depth: 120, thickness: t });
        const topBleedY = 12 - r.bleed;
        const dip = sample(r.bleedPath)
            .filter((p) => p[0] > 295 && p[0] < 320 && p[1] < 20 && p[1] > topBleedY + 0.01);
        expect(dip, `mouth dip t=${t}`).toEqual([]);
    }
    // Screenshot regression L280 W150 H180 (overall 1206 at N-flute t1):
    // bleed is a true offset of the cut, bounds overall +/- bleed.
    const shot = generateDieline({ ...params, length: 280, width: 150, depth: 180, thickness: 1 });
    expect(shot.overallSize.width).toBeCloseTo(1206, 2);
    expect(shot.overallSize.height).toBeCloseTo(452, 2);
    const sp = sample(shot.bleedPath);
    expect(Math.min(...sp.map((q) => q[0]))).toBeCloseTo(-5, 1);
    expect(Math.max(...sp.map((q) => q[0]))).toBeCloseTo(1211, 1);
    expect(Math.min(...sp.map((q) => q[1]))).toBeCloseTo(-5, 1);
    expect(Math.max(...sp.map((q) => q[1]))).toBeCloseTo(457, 1);
    // Screenshot regression L180 W150 H120 (overall 885.5 x 386.5):
    // bleed at the glue left edge must follow the glue slant, then run
    // straight down x=22.5 beside the bottom flap -- not diagonal from
    // the glue slant to the bottom flap corner. Generic form: no long
    // bleed segment may stray >1.45x bleed from the cut (shortcut
    // diagonal), at any size/material.
    const glue = generateDieline({ ...params, length: 180, width: 150, depth: 120 });
    expect(glue.overallSize.width).toBeCloseTo(885.5, 2);
    expect(glue.overallSize.height).toBeCloseTo(386.5, 2);
    const gp = sample(glue.bleedPath);
    const vertical = gp.some((p, i) => {
        const q = gp[(i + 1) % gp.length];
        return Math.abs(p[0] - 22.5) < 0.01 && Math.abs(q[0] - 22.5) < 0.01
            && Math.min(p[1], q[1]) < 290 && Math.max(p[1], q[1]) > 380;
    });
    expect(vertical, 'glue/bottom-flap bleed vertical x=22.5').toBe(true);
    for (const [l, w, h, t] of [[180, 150, 120, 0.5], [180, 150, 120, 4],
        [280, 150, 120, 0.5], [60, 150, 40, 0.5], [540, 150, 360, 4]] as const) {
        const r = generateDieline({ ...params, length: l, width: w, depth: h, thickness: t });
        const contour = r.cutPath.slice(0, r.cutPath.indexOf('Z') + 1);
        const cutPts = sample(contour);
        const bp = sample(r.bleedPath);
        let worst = 0;
        for (let i = 0; i < bp.length; i++) {
            const a = bp[i], c = bp[(i + 1) % bp.length];
            if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 15) continue;
            for (let k = 1; k < 8; k++) {
                const p = [a[0] + (c[0] - a[0]) * k / 8, a[1] + (c[1] - a[1]) * k / 8];
                let bd = Infinity;
                for (let e = 0; e < cutPts.length; e++) {
                    const u = cutPts[e], v = cutPts[(e + 1) % cutPts.length];
                    const dx = v[0] - u[0], dy = v[1] - u[1], l2 = dx * dx + dy * dy;
                    let tt = l2 ? ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / l2 : 0;
                    tt = Math.max(0, Math.min(1, tt));
                    bd = Math.min(bd, Math.hypot(p[0] - u[0] - tt * dx, p[1] - u[1] - tt * dy));
                }
                worst = Math.max(worst, bd);
            }
        }
        expect(worst, `shortcut diagonal ${l}x${w}x${h} t=${t}`)
            .toBeLessThanOrEqual(1.45 * r.bleed);
    }
});

it('dust top V-notch only in thin stock / larger dust flaps (Pacdora 180x100 C)', () => {
    // Check each cut edge directly, independently of other closure segments.
    for (const [length, width, depth] of [[180, 100, 120], [120, 80, 90], [180, 80, 90]]) {
        for (const thickness of [0.5, 4]) {
            const r = generateDieline({ ...params, length, width, depth, thickness });
            for (const id of ['dust-top', 'dust-top2']) {
                const [left, right] = r.panels.find(panel => panel.id === id)!.polygon;
                const start = 'L' + left.x + ' ' + left.y;
                const end = 'L' + right.x + ' ' + right.y;
                const from = r.cutPath.indexOf(start);
                const to = r.cutPath.indexOf(end, from + start.length);
                expect(from).toBeGreaterThanOrEqual(0);
                expect(to).toBeGreaterThan(from);
                const edge = r.cutPath.slice(from + start.length, to);
                if (length === 120 || thickness === 4) {
                    expect(edge).toBe('');
                    continue;
                }
                // 6 mm opening and depth on both large paper dust flaps.
                const mid = (left.x + right.x) / 2;
                const y = left.y;
                expect(edge).toContain('L' + (mid - 3) + ' ' + y + 'L' + (mid - 3) + ' ' + (y + 3));
                expect(edge).toContain(' ' + mid + ' ' + (y + 6) + 'C');
                expect(edge.endsWith(' ' + (mid + 3) + ' ' + (y + 3) + 'L' + (mid + 3) + ' ' + y)).toBe(true);
            }
        }
    }
    const c = generateDieline({ ...params, width: 100, thickness: 4 });
    expect(c.overallSize.width).toBeCloseTo(789, 2);
    expect(c.overallSize.height).toBeCloseTo(300, 2);
});
