import { describe, expect, it } from 'vitest';
import { generateDieline, panelLetters } from './index';
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '@/lib/three/assembly';
import { svgPathToPolylines } from './svgPath';

const params: BoxParams = { style: 'reverse-tuck', length: 160, width: 160, depth: 160, thickness: 0.4, unit: 'mm', construction: 'folding', options: { bottom: 'snap-lock', partyFavor: true }, flapSizes: { glue: 25, bleed: 3 } };

describe('Party Favor Box closure', () => {
    it('includes board faces in all three spaces between the heart flaps', () => {
        const result = generateDieline(params);
        const letters = panelLetters(result.panels);
        for (let i = 0; i < 3; i++) {
            const panel = result.panels.find((p) => p.id === `party-between-${i}`);
            expect(panel?.polygon).toHaveLength(5);
            expect(panel?.creases).toBeUndefined();
            expect(letters.has(`party-between-${i}`)).toBe(false);
        }
    });
    it('omits the top bridge from cuts and excludes the preview faces from 3D', () => {
        const result = generateDieline(params);
        const paths = svgPathToPolylines(result.cutPath);
        for (const panel of result.panels.filter((p) => p.id.startsWith('party-between-'))) {
            const { a, b } = panel.bends![0];
            const matches = (p: {x:number;y:number}, q: {x:number;y:number}) => Math.hypot(p.x - q.x, p.y - q.y) < .02;
            expect(paths.some(({pts}) => pts.some((point, i) => i > 0 && ((matches(pts[i - 1], a) && matches(point, b)) || (matches(pts[i - 1], b) && matches(point, a)))))).toBe(false);
        }
        expect(buildAssembly(params.style, result, 1, params.thickness).flatMap((piece) => piece.result.panels).some((panel) => panel.id.startsWith('party-between-'))).toBe(false);
    });
    it('matches the reference overall dimensions at 160 mm', () => {
        const result = generateDieline(params);
        expect(result.overallSize.width).toBeCloseTo(664.5, 2);
        expect(result.overallSize.height).toBeCloseTo(471.38, 2);
    });
    it('provides a horizontal crease and rounded heart outline on all four flaps', () => {
        const result = generateDieline(params);
        for (let i = 0; i < 4; i++) {
            const flap = result.panels.find((p) => p.id === `party-heart-${i}`)!;
            expect(flap.polygon.length).toBeGreaterThan(65);
            expect(flap.creases).toHaveLength(1);
            expect(flap.creases![0].a.y).toBeCloseTo(flap.creases![0].b.y);
            expect(flap.creases![0].b.x - flap.creases![0].a.x).toBeGreaterThan(75);
        }
    });
    it('keeps the B and D slits shorter than the A and C slits', () => {
        const result = generateDieline(params);
        for (const i of [0, 2]) {
            const opening = result.panels.find((p) => p.id === `party-heart-${i}`)!.holes![0];
            expect(Math.max(...opening.map((p) => p.x)) - Math.min(...opening.map((p) => p.x))).toBeCloseTo(2);
            expect(Math.max(...opening.map((p) => p.y)) - Math.min(...opening.map((p) => p.y))).toBeCloseTo(96);
        }
        for (const i of [1, 3]) {
            const flap = result.panels.find((p) => p.id === `party-heart-${i}`)!;
            const mid = (flap.hinge!.a.x + flap.hinge!.b.x) / 2;
            const tip = flap.polygon.filter((p) => Math.abs(p.x - mid) <= 1.01 && p.y < flap.hinge!.a.y - 90);
            expect(tip.length).toBeGreaterThan(8);
            expect(Math.max(...tip.map((p) => p.x)) - Math.min(...tip.map((p) => p.x))).toBeCloseTo(2);
            for (const x of [mid - 1, mid + 1]) {
                expect(flap.polygon.some((p, index) => {
                    const next = flap.polygon[(index + 1) % flap.polygon.length];
                    return Math.abs(p.x - x) < 0.001 && Math.abs(next.x - x) < 0.001 && Math.abs(p.y - next.y) > 50;
                })).toBe(true);
            }
        }
    });
    it('leaves space between the rounded lobes of neighboring hearts', () => {
        const result = generateDieline(params);
        for (let i = 0; i < 3; i++) {
            const left = result.panels.find((p) => p.id === `party-heart-${i}`)!;
            const right = result.panels.find((p) => p.id === `party-heart-${i + 1}`)!;
            const topY = left.hinge!.a.y - 150;
            const leftEdge = Math.max(...left.polygon.filter((p) => p.y < topY).map((p) => p.x));
            const rightEdge = Math.min(...right.polygon.filter((p) => p.y < topY).map((p) => p.x));
            expect(rightEdge - leftEdge).toBeGreaterThan(2);
        }
    });
});
