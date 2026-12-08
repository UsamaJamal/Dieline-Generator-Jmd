import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Bakery box with window against Pacdora's bakery_box 200 × 150 × 51 mm (7.874 × 5.9055 × 2.0079 in). */
const PARAMS: BoxParams = {
    style: 'hinged-lid-tray',
    length: 200,
    width: 150,
    depth: 51,
    thickness: 0.5,
    unit: 'mm',
    construction: 'folding',
    options: { window: true },
};
const result = generateDieline(PARAMS);

/** Pacdora's lines from the .ai, in mm from the sheet's top left (y down). */
const PACDORA_CREASES = [
    '104.8,349 304.8,349',
    '304.8,349 304.8,499',
    '304.8,499 104.8,499',
    '104.8,499 104.8,349',
    '105.3,348.5 105.3,298.5',
    '105.3,298 304.3,298',
    '304.3,298.5 304.3,348.5',
    '304.3,148.5 229.8,148.5',
    '179.8,148.5 105.3,148.5',
    '179.8,148.5 229.8,148.5',
    '304.3,499.5 304.3,549.2',
    '304.3,549.2 231.8,549.2',
    '177.8,549.2 105.3,549.2',
    '105.3,549.2 105.3,499.5',
    '303.5,575.2 106.1,575.2',
    '303.5,575.7 303.5,724.4',
    '303.5,724.4 106.1,724.4',
    '106.1,724.4 106.1,575.7',
    '54.6,499 54.6,349',
    '355,349 355,499',
];
const PACDORA_CUTS = [
    '105.3,298 105.3,148.5 105.8,145.5 105.8,0 303.8,0 303.8,145.5 304.3,148.5 304.3,298.5 307.8,299.3 360.3,299.3 378.73,324.44 379.6,324.1 379.6,314.3 379.67,312.82 379.89,311.36 380.25,309.94 380.74,308.56 381.37,307.24 382.12,305.98 383,304.79 383.99,303.69 385.09,302.7 386.28,301.82 387.54,301.07 388.86,300.44 390.24,299.95 391.66,299.59 393.12,299.37 394.6,299.3 396.08,299.37 397.54,299.59 398.96,299.95 400.34,300.44 401.66,301.07 402.92,301.82 404.11,302.7 405.21,303.69 406.2,304.79 407.08,305.98 407.83,307.24 408.46,308.56 408.95,309.94 409.31,311.36 409.53,312.82 409.6,314.3 409.6,338 409.56,338.79 409.44,339.57 409.25,340.33 408.99,341.06 408.66,341.77 408.26,342.44 407.79,343.07 407.26,343.66 406.67,344.19 406.04,344.66 405.37,345.06 404.66,345.39 403.93,345.65 403.17,345.84 402.39,345.96 401.6,346 307.8,346 304.43,348.16 304.8,349 355,349 357.5,349.5 404.7,349.5 404.7,498.5 357.5,498.5 355,499 304.75,499 304.43,499.84 304.53,499.92 307.8,502 360.3,502 378.72,524.12 379.6,523.8 379.6,517 379.67,515.52 379.89,514.06 380.25,512.64 380.74,511.26 381.37,509.94 382.12,508.68 383,507.49 383.99,506.39 385.09,505.4 386.28,504.52 387.54,503.77 388.86,503.14 390.24,502.65 391.66,502.29 393.12,502.07 394.6,502 396.08,502.07 397.54,502.29 398.96,502.65 400.34,503.14 401.66,503.77 402.92,504.52 404.11,505.4 405.21,506.39 406.2,507.49 407.08,508.68 407.83,509.94 408.46,511.26 408.95,512.64 409.31,514.06 409.53,515.52 409.6,517 409.6,540.7 409.56,541.49 409.44,542.27 409.25,543.03 408.99,543.76 408.66,544.47 408.26,545.14 407.79,545.77 407.26,546.36 406.67,546.89 406.04,547.36 405.37,547.76 404.66,548.09 403.93,548.35 403.17,548.54 402.39,548.66 401.6,548.7 307.8,548.7 304.3,549.2 303.5,549.7 303.5,575.7 327.2,582.05 327.2,718.05 303.5,724.4 297.15,748.1 112.45,748.1 106.1,724.4 82.4,718.05 82.4,582.05 106.1,575.7 106.1,549.7 105.3,549.2 101.8,548.7 8,548.7 7.21,548.66 6.43,548.54 5.67,548.35 4.94,548.09 4.23,547.76 3.56,547.36 2.93,546.89 2.34,546.36 1.81,545.77 1.34,545.14 0.94,544.47 0.61,543.76 0.35,543.03 0.16,542.27 0.04,541.49 0,540.7 0,517 0.07,515.52 0.29,514.06 0.65,512.64 1.14,511.26 1.77,509.94 2.52,508.68 3.4,507.49 4.39,506.39 5.49,505.4 6.68,504.52 7.94,503.77 9.26,503.14 10.64,502.65 12.06,502.29 13.52,502.07 15,502 16.48,502.07 17.94,502.29 19.36,502.65 20.74,503.14 22.06,503.77 23.32,504.52 24.51,505.4 25.61,506.39 26.6,507.49 27.48,508.68 28.23,509.94 28.86,511.26 29.35,512.64 29.71,514.06 29.93,515.52 30,517 30,523.85 30.88,524.12 49.3,502 101.8,502 105.17,499.84 104.8,499 54.6,499 52.1,498.5 4.9,498.5 4.9,349.5 52.1,349.5 54.6,349 104.85,349 105.17,348.16 105.07,348.08 101.8,346 8,346 7.21,345.96 6.43,345.84 5.67,345.65 4.94,345.39 4.23,345.06 3.56,344.66 2.93,344.19 2.34,343.66 1.81,343.07 1.34,342.44 0.94,341.77 0.61,341.06 0.35,340.33 0.16,339.57 0.04,338.79 0,338 0,314.3 0.07,312.82 0.29,311.36 0.65,309.94 1.14,308.56 1.77,307.24 2.52,305.98 3.4,304.79 4.39,303.69 5.49,302.7 6.68,301.82 7.94,301.07 9.26,300.44 10.64,299.95 12.06,299.59 13.52,299.37 15,299.3 16.48,299.37 17.94,299.59 19.36,299.95 20.74,300.44 22.06,301.07 23.32,301.82 24.51,302.7 25.61,303.69 26.6,304.79 27.48,305.98 28.23,307.24 28.86,308.56 29.35,309.94 29.71,311.36 29.93,312.82 30,314.3 30,324.15 30.9,324.4 49.3,299.3 101.8,299.3 105.3,298.5 105.3,298',
    '229.8,148.5 231.8,147 228.54,130 228.17,128.66 227.57,127.42 226.77,126.31 225.78,125.33 224.64,124.55 223.4,123.97 222.07,123.62 220.69,123.5 188.91,123.5 187.53,123.62 186.2,123.97 184.96,124.55 183.82,125.33 182.83,126.31 182.03,127.42 181.43,128.66 181.06,130 177.8,147 179.8,148.5',
    '225.68,125.25 272.8,125.25 272.8,22.25 136.8,22.25 136.8,125.25 183.92,125.25',
    '231.8,549.2 231.27,550.08 230.8,550.2 178.7,550.2 177.84,549.49 178.09,548.49 178.8,548.2 230.9,548.2 231.76,548.91 231.8,549.2',
    '138.3,186.25 138.3,260.25 138.36,261.53 138.55,262.8 138.86,264.03 139.29,265.22 139.83,266.37 140.48,267.46 141.24,268.49 142.11,269.44 143.06,270.31 144.09,271.07 145.18,271.72 146.33,272.26 147.52,272.69 148.75,273 150.02,273.19 151.3,273.25 258.3,273.25 259.58,273.19 260.85,273 262.08,272.69 263.27,272.26 264.42,271.72 265.51,271.07 266.54,270.31 267.49,269.44 268.36,268.49 269.12,267.46 269.77,266.37 270.31,265.22 270.74,264.03 271.05,262.8 271.24,261.53 271.3,260.25 271.3,186.25 271.24,184.97 271.05,183.7 270.74,182.47 270.31,181.28 269.77,180.13 269.12,179.04 268.36,178.01 267.49,177.06 266.54,176.19 265.51,175.43 264.42,174.78 263.27,174.24 262.08,173.81 260.85,173.5 259.58,173.31 258.3,173.25 151.3,173.25 150.02,173.31 148.75,173.5 147.52,173.81 146.33,174.24 145.18,174.78 144.09,175.43 143.06,176.19 142.11,177.06 141.24,178.01 140.48,179.04 139.83,180.13 139.29,181.28 138.86,182.47 138.55,183.7 138.36,184.97 138.3,186.25',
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

describe('bakery box with window: dieline like Pacdora', () => {
    it('is 409.6 × 748.1 like the reference', () => {
        expect(result.overallSize.width).toBeCloseTo(409.6, 1);
        expect(result.overallSize.height).toBeCloseTo(748.1, 1);
    });

    it('has every crease Pacdora has, and no others', () => {
        both(result.creasePaths.flatMap(fromPath), PACDORA_CREASES.flatMap(polyline), 0.06);
    });

    it('cuts the same outline, windows, lid tab and front slot', () => {
        // Rounds are drawn with a few more or fewer points: allow a little off a chord.
        both(fromPath(result.cutPath), PACDORA_CUTS.flatMap(polyline), 0.15);
    });
});

describe('bakery box with window: folded', () => {
    const tree = buildFoldTree(result.panels);
    const m = panelMatrices(tree, 1);
    const at = (id: string, q: Pt) => toWorld(q).applyMatrix4(m.get(id)!);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const span = (id: string, k: 'x' | 'y' | 'z') => {
        const v = panel(id).polygon.map((q) => at(id, q)[k]);
        return [Math.min(...v), Math.max(...v)];
    };

    it('stands the back wall 51 mm, the front and sides 0.8 mm lower', () => {
        expect(span('back', 'y')[1]).toBeCloseTo(51, 1);
        for (const id of ['front', 'left', 'right']) expect(span(id, 'y')[1], id).toBeCloseTo(50.2, 1);
    });

    it('closes the lid flat on the back wall, its liner under it and its tab down inside the front wall', () => {
        expect(span('lid', 'y')).toEqual([expect.closeTo(51, 1), expect.closeTo(51, 1)]);
        expect(span('lid-inner', 'y')).toEqual([expect.closeTo(51, 1), expect.closeTo(51, 1)]);
        const front = span('front', 'z')[0];
        const tab = span('lid-tab', 'z');
        // The tab hangs 25 mm down, half a millimetre inside the front wall: through the slot.
        expect(tab[0]).toBeCloseTo(front - 0.5, 1);
        expect(span('lid-tab', 'y')[0]).toBeCloseTo(26, 1);
    });

    it('sets the platform level halfway up, standing on its three legs', () => {
        expect(span('front-platform', 'y')).toEqual([expect.closeTo(24.2, 1), expect.closeTo(24.2, 1)]);
        for (const id of ['front-platform-left', 'front-platform-right', 'front-platform-back']) {
            expect(span(id, 'y')[0], id).toBeCloseTo(0.5, 1);
        }
        // From the band inside the front wall to 0.8 mm short of the back wall.
        const z = span('front-platform', 'z');
        expect(z[1] - z[0]).toBeCloseTo(149.2, 1);
        expect(z[0] - span('back', 'z')[0]).toBeCloseTo(0.8, 1);
    });

    it('lays each side’s two wings along it, overlapping where they hook', () => {
        for (const [wingBack, wingFront, wall] of [
            ['back-wing-left', 'front-wing-left', 'left'],
            ['back-wing-right', 'front-wing-right', 'right'],
        ]) {
            const x = span(wall, 'x')[0];
            for (const id of [wingBack, wingFront]) expect(Math.abs(span(id, 'x')[0] - x), id).toBeCloseTo(0.5, 1);
            const [b, f] = [span(wingBack, 'z'), span(wingFront, 'z')];
            expect(b[1] - f[0], wall).toBeCloseTo(105.3 * 2 - 150, 1);
        }
    });
});
