import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { generateDieline, hasWidth, sizeText } from './index';

/** Hexagon box against Pacdora's tuck end box variations, hexagon: 120.6 mm sides, 161.6 mm tall (4.748 × 6.3622 in). */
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
    options: { sides: 6 },
};
const result = generateDieline(PARAMS);

/** Pacdora's lines from the .ai, in mm from the sheet's top left (y down). */
const PACDORA_CREASES = [
    '16,224.14 16,383.74',
    '136.6,223.64 136.6,384.24',
    '256.7,223.89 256.7,383.99',
    '376.8,223.64 376.8,384.24',
    '497.4,384.24 497.4,223.64',
    '617.5,383.99 617.5,223.89',
    '256.45,223.64 137.1,223.64',
    '376.3,223.64 256.95,223.64',
    '617.25,223.64 497.9,223.64',
    '737.6,223.64 617.75,223.64',
    '137.1,384.24 256.45,384.24',
    '256.95,384.24 376.3,384.24',
    '497.9,384.24 617.25,384.24',
    '617.75,384.24 737.6,384.24',
    '497.4,223.14 376.8,223.14',
    '489.4,15 384.8,15',
    '376.8,384.74 497.4,384.74',
    '384.8,592.87 489.4,592.87',
];
const PACDORA_CUTS = [
    '16,223.64 137.1,223.64 171.74,163.64 221.81,163.64 256.45,223.64 256.95,223.64 291.59,163.64 341.66,163.64 376.3,223.64 376.8,223.64 376.8,223.14 316.5,118.69 376.8,14.25 377.3,14.25 377.3,8 377.34,7.21 377.46,6.43 377.65,5.67 377.91,4.94 378.24,4.23 378.64,3.56 379.11,2.93 379.64,2.34 380.23,1.81 380.86,1.34 381.53,0.94 382.24,0.61 382.97,0.35 383.73,0.16 384.51,0.04 385.3,0 488.9,0 489.69,0.04 490.47,0.16 491.23,0.35 491.96,0.61 492.67,0.94 493.34,1.34 493.97,1.81 494.56,2.34 495.09,2.93 495.56,3.56 495.96,4.23 496.29,4.94 496.55,5.67 496.74,6.43 496.86,7.21 496.9,8 496.9,14.25 497.4,14.25 557.7,118.69 497.4,223.14 497.9,223.64 532.54,163.64 582.61,163.64 617.25,223.64 617.75,223.64 652.39,163.64 702.96,163.64 737.6,223.64 737.6,384.24 702.96,444.24 652.39,444.24 617.75,384.24 617.25,384.24 582.61,444.24 532.54,444.24 497.9,384.24 497.4,384.24 497.4,384.74 557.7,489.18 497.4,593.62 496.9,593.62 496.9,599.87 496.86,600.66 496.74,601.44 496.55,602.2 496.29,602.93 495.96,603.64 495.56,604.31 495.09,604.94 494.56,605.53 493.97,606.06 493.34,606.53 492.67,606.93 491.96,607.26 491.23,607.52 490.47,607.72 489.69,607.83 488.9,607.87 385.3,607.87 384.51,607.83 383.73,607.72 382.97,607.52 382.24,607.26 381.53,606.93 380.86,606.53 380.23,606.06 379.64,605.53 379.11,604.94 378.64,604.31 378.24,603.64 377.91,602.93 377.65,602.2 377.46,601.44 377.34,600.66 377.3,599.87 377.3,593.62 376.8,593.62 316.5,489.18 376.8,384.74 376.3,384.24 341.66,444.24 291.59,444.24 256.95,384.24 256.45,384.24 221.81,444.24 171.74,444.24 137.1,384.24 16,384.24 16,383.74 0,379.45 0,228.42 16,224.14 16,223.64',
    '377.3,14.25 384.35,14.25 384.8,14.75 384.8,15.5',
    '496.9,14.25 489.85,14.25 489.4,14.75 489.4,15.5',
    '377.3,593.62 384.35,593.62 384.8,593.12 384.8,592.37',
    '496.9,593.62 489.85,593.62 489.4,593.12 489.4,592.37',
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

describe('hexagon box: dieline like Pacdora', () => {
    it('is 737.6 × 607.87 like the reference', () => {
        expect(result.overallSize.width).toBeCloseTo(737.6, 1);
        expect(result.overallSize.height).toBeCloseTo(607.87, 1);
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
    });
});

describe('hexagon box: folded', () => {
    const tree = buildFoldTree(result.panels);
    const m = panelMatrices(tree, 1);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const at = (id: string, q: Pt) => toWorld(q).applyMatrix4(m.get(id)!);
    const D = PARAMS.depth;
    const inradius = (SIDE * Math.sqrt(3)) / 2;
    // Heights along the box from the back wall's top edge (the sheet is moved to start at 0).
    const top = Math.min(...panel('wall-0').polygon.map((q) => at('wall-0', q).z));
    const zs = (id: string) => panel(id).polygon.map((q) => at(id, q).z - top);
    const middle = (id: string) => {
        const xs = panel(id).polygon.map((q) => q.x);
        const ys = panel(id).polygon.map((q) => q.y);
        return at(id, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 });
    };
    // The axis: halfway between the back and the front, the two full-width walls.
    const axis = middle('wall-0').add(middle('wall-3')).multiplyScalar(0.5);
    const front = middle('wall-3').sub(axis).setZ(0).normalize();

    it('closes the ring of six walls into a regular hexagon, the last wall over the glue flap', () => {
        for (let i = 0; i < 6; i++) {
            const mid = middle(`wall-${i}`);
            expect(Math.hypot(mid.x - axis.x, mid.y - axis.y), `wall-${i}`).toBeCloseTo(inradius, 0);
        }
        const free = Math.max(...panel('wall-2').polygon.map((q) => q.x));
        const crease = panel('glue').hinge!.a.x;
        expect(at('wall-2', { x: free, y: D / 2 }).distanceTo(at('wall-3', { x: crease, y: D / 2 }))).toBeLessThan(1.5);
    });

    it('shuts both lids flat across the ends, the dust flaps half a millimetre under them', () => {
        for (const z of zs('top-lid')) expect(z).toBeCloseTo(0, 1);
        for (const z of zs('bottom-lid')) expect(z).toBeCloseTo(D, 1);
        for (const i of [1, 2, 4, 5]) {
            for (const z of zs(`top-dust-${i}`)) expect(z, `top-dust-${i}`).toBeCloseTo(0.5, 1);
            for (const z of zs(`bottom-dust-${i}`)) expect(z, `bottom-dust-${i}`).toBeCloseTo(D - 0.5, 1);
        }
    });

    it('tucks each lid’s flap 15 mm down inside the front wall', () => {
        // How far the front wall stands out from the axis, along its own normal.
        const wall = middle('wall-3').sub(axis).dot(front);
        for (const end of ['top', 'bottom'] as const) {
            const id = `${end}-tuck`;
            const z = zs(id);
            expect(end === 'top' ? Math.max(...z) : D - Math.min(...z), id).toBeCloseTo(15, 1);
            for (const q of panel(id).polygon) {
                const p = at(id, q);
                const r = (p.x - axis.x) * front.x + (p.y - axis.y) * front.y;
                // Against the front wall along its whole length. Pacdora's lid is about 0.9 mm wider
                // than the ring across the flats (the four 0.5 mm narrower walls), and the tuck's 0.75 mm
                // inset takes up most of it: the tuck lies within the board's thickness of the wall.
                expect(r, id).toBeLessThan(wall + 0.25);
                expect(r, id).toBeGreaterThan(wall - 1);
            }
        }
    });
});
