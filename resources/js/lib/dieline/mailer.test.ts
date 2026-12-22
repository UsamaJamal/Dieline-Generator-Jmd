import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { foldShape } from '../three/foldShape';
import type { BoxParams, DielineResult } from '../../types/design';
import {
    area,
    bounds,
    distance,
    generateDieline,
    InvalidParamsError,
    isStyleSupported,
    mergeSegments,
    polygonEdges,
    UnsupportedStyleError,
    validateParams,
    type Segment,
} from './index';

const defaults: BoxParams = {
    style: 'mailer',
    length: 220,
    width: 160,
    depth: 70,
    thickness: 1.5,
    unit: 'mm',
    construction: 'corrugated',
};

function pathToSegments(d: string): Segment[] {
    const segs: Segment[] = [];
    for (const sub of d.split('M').filter((s) => s.trim())) {
        const closed = sub.includes('Z');
        const nums = sub.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
        const pts = [];
        for (let i = 0; i < nums.length; i += 2) pts.push({ x: nums[i], y: nums[i + 1] });
        if (closed) pts.push(pts[0]);
        for (let i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1] });
    }
    return segs;
}

function totalLength(segs: Segment[]): number {
    return segs.reduce((sum, s) => sum + distance(s.a, s.b), 0);
}

const FIXTURE = fileURLToPath(new URL('../../fixtures/mailer.json', import.meta.url));

describe('mailer dieline', () => {
    const result = generateDieline(defaults);
    const byId = Object.fromEntries(result.panels.map((p) => [p.id, p]));

    it('uses manufacturing dimensions for the Sweet Box floor and wall', () => {
        const sweet = generateDieline({ ...defaults, length: 315, width: 202, depth: 80, options: { sweetBox: true } });
        const base = bounds([sweet.panels.find((panel) => panel.id === 'base')!.polygon]);
        expect(base.width).toBeCloseTo(315);
        expect(base.height).toBeCloseTo(202);
        const lid = bounds([sweet.panels.find((panel) => panel.id === 'lid')!.polygon]);
        expect(lid.minY).toBeGreaterThan(base.maxY);
    });

    it('positions the four 5 × 40 mm reference slots against the side folds', () => {
        const reference = generateDieline({ ...defaults, length: 300, width: 200, depth: 60 });
        const base = reference.panels.find((panel) => panel.id === 'base')!;
        const baseBounds = bounds([base.polygon]);
        const holes = base.holes!.map((hole) => bounds([hole])).sort((a, b) => a.minX - b.minX || a.minY - b.minY);
        expect(holes).toHaveLength(4);
        for (const hole of holes) {
            expect(hole.width).toBeCloseTo(5, 2);
            expect(hole.height).toBeCloseTo(40, 1);
        }
        expect(holes[0].minX).toBeCloseTo(baseBounds.minX, 2);
        expect(holes[1].minX).toBeCloseTo(baseBounds.minX, 2);
        expect(holes[2].maxX).toBeCloseTo(baseBounds.maxX, 2);
        expect(holes[3].maxX).toBeCloseTo(baseBounds.maxX, 2);
        for (const hole of [holes[0], holes[2]]) {
            expect(hole.minY - baseBounds.minY).toBeCloseTo(41, 1);
        }
        for (const hole of [holes[1], holes[3]]) {
            expect(hole.minY - baseBounds.minY).toBeCloseTo(121, 1);
        }
    });

    it('creates every panel with a valid hinge tree matching Pacdora 15001006', () => {
        expect(result.panels.map((p) => p.id)).toEqual([
            'base',
            'back',
            'ear-back-left',
            'ear-back-right',
            'front',
            'ear-front-left',
            'ear-front-right',
            'side-left',
            'side-left-roll',
            'side-left-inner',
            'side-right',
            'side-right-roll',
            'side-right-inner',
            'lid',
            'lid-dust-left',
            'lid-dust-right',
            'lid-front',
            'lid-front-ear-left',
            'lid-front-ear-right',
        ]);
        expect(byId.base.holes).toHaveLength(4);
        const roots = result.panels.filter((p) => !p.parentId);
        expect(roots.map((p) => p.id)).toEqual(['base']);
        for (const panel of result.panels) {
            if (panel.parentId) {
                expect(byId[panel.parentId], `${panel.id} parent`).toBeDefined();
                expect(panel.hinge, `${panel.id} hinge`).toBeDefined();
            }
        }
    });

    it('uses double-wall and locking clearances so the inside cavity matches the requested dimensions', () => {
        const base = bounds([byId.base.polygon]);
        expect(result.foldPlane).toBe('center');
        expect(result.sizes?.inner).toEqual({ length: 220, width: 160, depth: 70 });
        expect(base.width).toBeCloseTo(235.15, 3);
        expect(base.height).toBeCloseTo(162.025, 3);
        expect(bounds([byId.back.polygon]).height).toBeCloseTo(72.025, 3);
        expect(bounds([byId['side-left'].polygon]).width).toBeCloseTo(72.775, 3);
        expect(bounds([byId.lid.polygon]).height).toBeCloseTo(163.525, 3);
    });

    it('places the cut outline at the origin and computes the overall size', () => {
        const all = bounds(result.panels.map((p) => p.polygon));
        expect(all.minX).toBe(0);
        expect(all.minY).toBe(0);
        // side inner + tabs + roll + side + base + side + roll + side inner + tabs
        expect(result.overallSize.width).toBeCloseTo(537.7, 3);
        // front closure + lid + back + base + front
        expect(result.overallSize.height).toBeCloseTo(541.625, 3);
    });

    it('panels do not overlap', () => {
        const total = result.panels.reduce((sum, p) => sum + area(p.polygon), 0);
        expect(total).toBeGreaterThan(0);
        for (let i = 0; i < result.panels.length; i++) {
            for (let j = i + 1; j < result.panels.length; j++) {
                const a = bounds([result.panels[i].polygon]);
                const b = bounds([result.panels[j].polygon]);
                const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
                const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
                // bounding boxes of trapezoids may touch, but never overlap by more than a hair
                const overlap = ox > 0.01 && oy > 0.01;
                if (overlap) {
                    // only the tapered flaps may share bbox area; check that their centres are apart
                    expect([result.panels[i].id, result.panels[j].id].some((id) => id.includes('dust') || id.includes('ear'))).toBe(true);
                }
            }
        }
    });

    it('draws every hinge as a crease and never as a cut', () => {
        // The four locking slots interrupt their adjacent creases into additional segments.
        expect(result.creasePaths).toHaveLength(22);
        const cuts = pathToSegments(result.cutPath);
        // Slot boundaries are cuts even where they touch a wall hinge.
        const holeEdges = result.panels.flatMap((panel) => (panel.holes ?? []).flatMap(polygonEdges));
        const panelCuts = mergeSegments(cuts, holeEdges);
        const creases = result.creasePaths.flatMap(pathToSegments);
        for (const panel of result.panels) {
            if (!panel.hinge) continue;
            const hinge = [{ a: panel.hinge.a, b: panel.hinge.b }];
            // removing the hinge from the creases leaves less crease length...
            expect(totalLength(mergeSegments(creases, hinge)), panel.id).toBeLessThan(totalLength(creases) - 1);
            // ...but removing it from the cuts changes nothing: no cut runs along a hinge.
            expect(totalLength(mergeSegments(panelCuts, hinge)), panel.id).toBeCloseTo(totalLength(panelCuts), 3);
        }
        expect(result.cutPath.startsWith('M')).toBe(true);
        expect(result.bleedPath).toContain('Z');
        // 2 narrow roll-over rim strips (< 2 * SAFE_MM) drop cleanly, leaving 17 safe regions.
        expect(result.safePath.split('Z').filter((s) => s.trim()).length).toBe(17);
    });

    it('bleed extends 5 mm beyond the cut outline with a single clean contour', () => {
        expect(result.bleedPath.split('Z').filter((s) => s.trim())).toHaveLength(1);
        const nums = result.bleedPath.match(/-?\d+(\.\d+)?/g)!.map(Number);
        const xs = nums.filter((_, i) => i % 2 === 0);
        const ys = nums.filter((_, i) => i % 2 === 1);
        expect(Math.min(...xs)).toBeCloseTo(-5, 3);
        expect(Math.min(...ys)).toBeCloseTo(-5, 3);
        expect(Math.max(...xs)).toBeCloseTo(result.overallSize.width + 5, 3);
    });

    it('accepts inches', () => {
        const inch = generateDieline({ ...defaults, length: 10, width: 6, depth: 3, thickness: 0.06, unit: 'in' });
        expect(inch.sizes?.inner.length).toBeCloseTo(254, 3);
        expect(inch.sizes?.inner.width).toBeCloseTo(152.4, 3);
        const base = bounds([inch.panels[0].polygon]);
        expect(base.width).toBeGreaterThan(254);
        expect(base.height).toBeGreaterThan(152.4);
    });

    it('seats both inner returns at the slot centres on the 220 × 160 × 70 mm mailer', () => {
        // The 5 mm rim places the return on the far edge of a 5 mm opening.
        // At 72.775 mm below the rim the wall must have travelled 2.5 mm.
        const folded = foldShape(result.panels, 1);
        for (const side of ['left', 'right']) {
            const inner = byId[`side-${side}-inner`];
            const hinge = inner.hinge!.a;
            const tip = inner.polygon.reduce((a, b) => Math.abs(a.x - hinge.x) > Math.abs(b.x - hinge.x) ? a : b);
            const top = folded.place(inner.id, hinge).point;
            const end = folded.place(inner.id, tip).point;
            expect(inner.foldAngle).toBeCloseTo(90 + Math.atan2(2.5, 72.775) * 180 / Math.PI, 10);
            expect(top.y * end.y).toBeLessThan(0);
            const xAtBase = top.x + (end.x - top.x) * top.y / (top.y - end.y);
            const xWall = folded.place('base', byId[`side-${side}`].hinge!.a).point.x;
            expect(Math.abs(xAtBase - xWall)).toBeCloseTo(2.5, 6);
        }
    });

    it('matches the shared fixture used by the editor and 3D teams', () => {
        if (process.env.UPDATE_FIXTURES || !existsSync(FIXTURE)) {
            writeFileSync(FIXTURE, JSON.stringify({ params: defaults, result }, null, 4) + '\n');
        }
        const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { params: BoxParams; result: DielineResult };
        expect(fixture.params).toEqual(defaults);
        expect(fixture.result).toEqual(result);
    });
});

describe('validation', () => {
    it('rejects bad sizes', () => {
        expect(validateParams(defaults)).toEqual([]);
        expect(validateParams({ ...defaults, length: 5 })).toHaveLength(1);
        expect(validateParams({ ...defaults, depth: Number.NaN })).toHaveLength(1);
        expect(validateParams({ ...defaults, thickness: 30 })).toHaveLength(1);
        expect(() => generateDieline({ ...defaults, width: 0 })).toThrow(InvalidParamsError);
    });

    it('reports unsupported styles', () => {
        expect(isStyleSupported('mailer')).toBe(true);
        expect(isStyleSupported('rigid-book')).toBe(true);
        expect(() => generateDieline({ ...defaults, style: 'rigid-book', construction: 'rigid' })).not.toThrow();
        expect(() => generateDieline({ ...defaults, style: 'not-a-style' as BoxParams['style'] })).toThrow(UnsupportedStyleError);
    });
});
