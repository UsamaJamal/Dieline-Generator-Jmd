import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { generateDieline, hasWidth, sizeText } from './index';

/** Octagon box against Pacdora's tuck end box variations, regular octagon: 120.6 mm sides, 161.6 mm tall (4.748 × 6.3622 in). */
const SIDE = 120.6;
const PARAMS: BoxParams = {
    style: 'polygon',
    // Sized like Pacdora: the side and the height. The width is ignored, so any value draws the same box.
    length: SIDE,
    width: 50,
    depth: 161.6,
    thickness: 0.5,
    unit: 'mm',
    construction: 'folding',
    options: { sides: 8 },
};
const result = generateDieline(PARAMS);

/** Pacdora's lines from the .ai, in mm from the sheet's top left (y down). */
const PACDORA_CREASES = [
    '16,306.4 16,466',
    '136.6,306.15 136.6,466.25',
    '257.2,306.15 257.2,466.25',
    '377.8,305.9 377.8,466.5',
    '498.4,466.5 498.4,306.15',
    '619,466.25 619,306.15',
    '739.6,466.25 739.6,306.15',
    '860.2,466.25 860.2,306.15',
    '498.4,305.4 377.8,305.4',
    '293.27,212.13 293.27,107.53',
    '385.8,15 490.4,15',
    '582.93,107.53 582.93,212.13',
    '377.8,467 498.4,467',
    '582.93,560.28 582.93,664.88',
    '293.27,664.88 293.27,560.28',
    '490.4,757.41 385.8,757.41',
    '136.35,305.9 16,305.9',
    '377.3,305.9 257.45,305.9',
    '618.75,305.9 498.9,305.9',
    '859.95,305.9 739.85,305.9',
    '16,466.5 136.35,466.5',
    '257.45,466.5 377.3,466.5',
    '498.9,466.5 618.75,466.5',
    '739.85,466.5 859.95,466.5',
];
const PACDORA_CUTS = [
    '16,306.4 16,305.9 76.18,245.73 136.35,305.9 256.95,305.9 257.45,305.9 317.88,245.48 292.52,220.13 292.52,219.63 286.27,219.63 285.48,219.59 284.7,219.47 283.95,219.28 283.21,219.02 281.83,218.28 281.2,217.82 280.08,216.7 279.62,216.07 278.88,214.69 278.62,213.95 278.43,213.2 278.31,212.42 278.27,211.63 278.27,108.03 278.31,107.24 278.43,106.46 278.62,105.7 278.88,104.97 279.22,104.26 279.62,103.59 280.08,102.96 280.62,102.37 281.2,101.84 281.83,101.37 282.51,100.97 283.21,100.64 283.95,100.37 284.7,100.18 285.48,100.07 286.27,100.03 292.52,100.03 292.52,99.53 377.8,14.25 378.3,14.25 378.3,8 378.34,7.21 378.46,6.43 378.65,5.67 378.91,4.94 379.24,4.23 379.64,3.56 380.11,2.93 380.64,2.34 381.23,1.81 381.86,1.34 382.53,0.94 383.24,0.61 383.97,0.35 384.73,0.16 385.51,0.04 386.3,0 489.9,0 490.69,0.04 491.47,0.16 492.23,0.35 492.96,0.61 493.67,0.94 494.34,1.34 494.97,1.81 495.56,2.34 496.09,2.93 496.56,3.56 496.96,4.23 497.29,4.94 497.55,5.67 497.74,6.43 497.86,7.21 497.9,8 497.9,14.25 498.4,14.25 583.68,99.53 583.68,100.03 589.93,100.03 590.72,100.07 591.5,100.18 592.25,100.37 592.99,100.64 593.69,100.97 594.37,101.37 595,101.84 595.58,102.37 596.12,102.96 596.58,103.59 596.98,104.26 597.32,104.97 597.58,105.7 597.77,106.46 597.89,107.24 597.93,108.03 597.93,211.63 597.89,212.42 597.77,213.2 597.58,213.95 597.32,214.69 596.58,216.07 596.12,216.7 595,217.82 594.37,218.28 592.99,219.02 592.25,219.28 591.5,219.47 590.72,219.59 589.93,219.63 583.68,219.63 583.68,220.13 558.33,245.48 618.75,305.9 739.35,305.9 739.85,305.9 799.9,245.85 859.95,305.9 980.3,305.9 980.3,466.5 860.45,466.5 859.95,466.5 799.9,526.55 739.85,466.5 619.25,466.5 618.75,466.5 558.33,526.93 583.68,552.28 583.68,552.78 589.93,552.78 590.72,552.82 591.5,552.94 592.25,553.13 592.99,553.39 593.69,553.72 594.37,554.13 595,554.59 595.58,555.12 596.12,555.71 596.58,556.34 596.98,557.01 597.32,557.72 597.58,558.45 597.77,559.21 597.89,559.99 597.93,560.78 597.93,664.38 597.89,665.17 597.77,665.95 597.58,666.71 597.32,667.44 596.98,668.15 596.58,668.82 596.12,669.45 595.58,670.04 595,670.57 594.37,671.04 593.69,671.44 592.99,671.77 592.25,672.04 591.5,672.23 590.72,672.34 589.93,672.38 583.68,672.38 583.68,672.88 498.4,758.16 497.9,758.16 497.9,764.41 497.86,765.2 497.74,765.98 497.55,766.74 497.29,767.47 496.96,768.18 496.56,768.85 496.09,769.48 495.56,770.07 494.97,770.6 493.67,771.47 492.96,771.8 492.23,772.06 491.47,772.25 490.69,772.37 489.9,772.41 386.3,772.41 385.51,772.37 384.73,772.25 383.97,772.06 383.24,771.8 382.53,771.47 381.23,770.6 380.64,770.07 380.11,769.48 379.64,768.85 379.24,768.18 378.91,767.47 378.65,766.74 378.46,765.98 378.34,765.2 378.3,764.41 378.3,758.16 377.8,758.16 292.52,672.88 292.52,672.38 286.27,672.38 285.48,672.34 284.7,672.23 283.95,672.04 283.21,671.77 282.51,671.44 281.83,671.04 281.2,670.57 280.62,670.04 280.08,669.45 279.62,668.82 279.22,668.15 278.88,667.44 278.62,666.71 278.43,665.95 278.31,665.17 278.27,664.38 278.27,560.78 278.31,559.99 278.43,559.21 278.62,558.45 278.88,557.72 279.22,557.01 279.62,556.34 280.08,555.71 280.62,555.12 281.2,554.59 281.83,554.13 282.51,553.72 283.21,553.39 283.95,553.13 284.7,552.94 285.48,552.82 286.27,552.78 292.52,552.78 292.52,552.28 317.88,526.93 257.45,466.5 136.85,466.5 136.35,466.5 76.18,526.68 16,466.5 16,466 0,461.72 0,310.69 16,306.4',
    '317.88,245.48 377.8,305.4 377.3,305.9',
    '498.9,305.9 498.4,305.9 498.4,305.4 558.33,245.48',
    '377.3,466.5 377.8,466.5 377.8,467 317.88,526.93',
    '558.33,526.93 498.4,467 498.9,466.5',
    '292.52,219.63 292.52,212.63 293.02,212.13 293.77,212.13',
    '293.77,107.53 292.56,107.22 292.52,107.03 292.52,100.03',
    '378.3,14.25 385.35,14.25 385.8,14.75 385.8,15.5',
    '490.4,15.5 490.66,14.31 490.9,14.25 497.9,14.25',
    '583.68,100.03 583.68,107.03 583.18,107.53 582.43,107.53',
    '582.43,212.13 583.62,212.39 583.68,212.63 583.68,219.63',
    '583.68,552.78 583.68,559.78 583.18,560.28 582.43,560.28',
    '582.43,664.88 583.59,665.1 583.68,665.38 583.68,672.38',
    '497.9,758.16 490.85,758.16 490.4,757.66 490.4,756.91',
    '385.8,756.91 385.54,758.1 385.3,758.16 378.3,758.16',
    '292.52,672.38 292.52,665.38 293.02,664.88 293.77,664.88',
    '293.77,560.28 292.58,560.02 292.52,559.78 292.52,552.78',
];
type Seg = [Pt, Pt];
const polyline = (s: string): Seg[] => {
    const p = s.split(' ').map((q) => {
        const [x, y] = q.split(',').map(Number);
        return { x, y };
    });
    return p.slice(1).map((b, i) => [p[i], b] as Seg);
};
const fromPath = (d: string): Seg[] =>
    d
        .split('M')
        .filter((s) => s.trim())
        .flatMap((sub) => {
            const n = sub.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
            const p: Pt[] = [];
            for (let i = 0; i < n.length; i += 2) p.push({ x: n[i], y: n[i + 1] });
            if (sub.includes('Z')) p.push(p[0]);
            return p.slice(1).map((b, i) => [p[i], b] as Seg);
        });
const onAny = (p: Pt, segs: Seg[], tol: number) =>
    segs.some(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1e-9;
        const cross = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len;
        const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len;
        return cross < tol && along > -tol && along < len + tol;
    });
const samples = ([a, b]: Seg) => [0.02, 0.25, 0.5, 0.75, 0.98].map((k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }));
const both = (mine: Seg[], theirs: Seg[], tol: number) => {
    for (const s of theirs) for (const p of samples(s)) expect(onAny(p, mine, tol), `Pacdora ${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
    for (const s of mine) for (const p of samples(s)) expect(onAny(p, theirs, tol), `ours ${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
};

describe('octagon box: dieline like Pacdora', () => {
    it('is 980.3 × 772.4 like the reference', () => {
        expect(result.overallSize.width).toBeCloseTo(980.3, 1);
        expect(result.overallSize.height).toBeCloseTo(772.4, 1);
    });

    it('has every crease Pacdora has, and no others', () => {
        both(result.creasePaths.flatMap(fromPath), PACDORA_CREASES.flatMap(polyline), 0.06);
    });

    it('cuts the same outline, dust flaps, tuck flaps and their slits', () => {
        both(fromPath(result.cutPath), PACDORA_CUTS.flatMap(polyline), 0.15);
    });

    it('is sized by its side and height alone, with no width', () => {
        expect(generateDieline({ ...PARAMS, width: 300 }).cutPath).toBe(result.cutPath);
        expect(hasWidth(PARAMS)).toBe(false);
        expect(sizeText(PARAMS)).toBe('120.6 × 161.6 mm');
        expect(hasWidth({ style: 'reverse-tuck' })).toBe(true);
    });
});

describe('octagon box: folded', () => {
    const tree = buildFoldTree(result.panels);
    const m = panelMatrices(tree, 1);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const at = (id: string, q: Pt) => toWorld(q).applyMatrix4(m.get(id)!);
    const D = PARAMS.depth;
    const inradius = (SIDE * (1 + Math.SQRT2)) / 2;
    // Heights along the box from the back wall's top edge (the sheet is moved to start at 0).
    const top = Math.min(...panel('wall-0').polygon.map((q) => at('wall-0', q).z));
    const zs = (id: string) => panel(id).polygon.map((q) => at(id, q).z - top);
    // A wall's middle: halfway across it, halfway up.
    const middle = (id: string) => {
        const xs = panel(id).polygon.map((q) => q.x);
        const ys = panel(id).polygon.map((q) => q.y);
        return at(id, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 });
    };
    const axis = middle('wall-0').add(middle('wall-4')).multiplyScalar(0.5);
    // How far out from the axis a panel's corners are, towards the wall it lies against.
    const normals = Array.from({ length: 8 }, (_, i) => {
        const mid = middle(`wall-${i}`);
        const n = { x: mid.x - axis.x, y: mid.y - axis.y };
        const len = Math.hypot(n.x, n.y);
        return { x: n.x / len, y: n.y / len };
    });
    const outward = (id: string) => {
        const pts = panel(id).polygon.map((q) => at(id, q));
        const along = (n: { x: number; y: number }) => pts.map((p) => (p.x - axis.x) * n.x + (p.y - axis.y) * n.y);
        const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
        return normals.map(along).reduce((best, v) => (mean(v) > mean(best) ? v : best));
    };

    it('closes the ring of eight walls into a regular octagon, the front over the glue flap', () => {
        for (let i = 0; i < 8; i++) {
            const mid = middle(`wall-${i}`);
            expect(Math.hypot(mid.x - axis.x, mid.y - axis.y), `wall-${i}`).toBeCloseTo(inradius, 0);
        }
        // The front's free edge comes round to the first wall's crease, 0.5 mm short.
        const front = Math.max(...panel('wall-4').polygon.map((q) => q.x));
        const crease = panel('glue').hinge!.a.x;
        expect(at('wall-4', { x: front, y: D / 2 }).distanceTo(at('wall-5', { x: crease, y: D / 2 }))).toBeCloseTo(0.5, 1);
    });

    it('shuts both lids flat across the ends, the dust flaps half a millimetre under them', () => {
        for (const z of zs('top-lid')) expect(z).toBeCloseTo(0, 1);
        for (const z of zs('bottom-lid')) expect(z).toBeCloseTo(D, 1);
        for (const i of [1, 3, 5, 7]) {
            for (const z of zs(`top-dust-${i}`)) expect(z, `top-dust-${i}`).toBeCloseTo(0.5, 1);
            for (const z of zs(`bottom-dust-${i}`)) expect(z, `bottom-dust-${i}`).toBeCloseTo(D - 0.5, 1);
        }
    });

    it('tucks each lid’s three flaps 15 mm down inside the walls', () => {
        for (const end of ['top', 'bottom'] as const) {
            for (const id of [`${end}-tuck`, `${end}-tuck-left`, `${end}-tuck-right`]) {
                const z = zs(id);
                const depth = end === 'top' ? Math.max(...z) : D - Math.min(...z);
                expect(depth, id).toBeCloseTo(15, 1);
                // 0.75 mm inside its wall along its whole length (the axis, found from the back and the 0.5 mm short front, is an eighth of a millimetre off).
                for (const r of outward(id)) expect(r, id).toBeLessThanOrEqual(inradius - 0.6);
                expect(Math.max(...outward(id)), id).toBeGreaterThan(inradius - 1);
            }
        }
    });
});
