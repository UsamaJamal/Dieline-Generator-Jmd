import { describe, expect, it } from 'vitest';
import native from '@/fixtures/dielines/telescopic-161015-white-350g.json';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { catalogueMeasurement } from './catalogueMeasurements';
import { bounds, mergeSegments, polygonEdges, pt, type Segment } from './geometry';
import { extractPart, generateDieline } from './index';
import { isTelescopic161015 } from './styles/telescopic161015';
import { lidBasePanels } from './styles/two-piece';
import { svgPathToPolylines } from './svgPath';

const box: BoxParams = {
    style: 'lid-base', construction: 'folding', unit: 'mm', length: 100, width: 100, depth: 30,
    thickness: 0.5, flapSizes: { standard: true }, telescopicWhite350Profile: true,
};
const sheet = generateDieline(box);
const scores = native.scores.map(([x, y, u, v]) => ({ a: pt(x, y), b: pt(u, v) }));
const segments = (path: string) => svgPathToPolylines(path).flatMap(({ pts, closed }) =>
    closed ? polygonEdges(pts) : pts.slice(1).map((b, i) => ({ a: pts[i], b })));
const line = ({ a, b }: Segment) => [a.x + ',' + a.y, b.x + ',' + b.y].sort().join(' ');

// The live capture contains one of each distinct face. Reflect it about each tray centre.
function referencePanels() {
    const faces = new Map<string, Pt[]>();
    for (const [name, path] of Object.entries(native.paths)) {
        const lid = name.startsWith('F');
        const root = lid ? 'lid-' : '';
        const [shape] = svgPathToPolylines(path);
        const add = (key: string, right = false, front = false) =>
            faces.set(root + key, shape.pts.map(({ x, y }) => pt(right ? (lid ? 674 : 219) - x : x, front ? 219 - y : y)));
        const suffix = name.slice(1);
        if (!suffix) add('base');
        if (suffix === 'T' || suffix === 'T1') {
            const prefix = suffix === 'T' ? '' : 'inner-';
            add(prefix + 'back');
            add(prefix + 'front', false, true);
        }
        if (suffix === 'R' || suffix === 'R1') {
            const prefix = suffix === 'R' ? '' : 'inner-';
            add(prefix + 'left');
            add(prefix + 'right', true);
        }
        if (suffix === 'TR') {
            add('ear-back-left');
            add('ear-back-right', true);
            add('ear-front-left', false, true);
            add('ear-front-right', true, true);
        }
    }
    return faces;
}

function maxDistance(from: Segment[], to: Segment[]) {
    let worst = 0;
    for (const { a, b } of from) {
        for (const p of [a, b, pt((a.x + b.x) / 2, (a.y + b.y) / 2)]) {
            const nearest = Math.min(...to.map(({ a, b }) => {
                const dx = b.x - a.x, dy = b.y - a.y;
                const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
                return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
            }));
            worst = Math.max(worst, nearest);
        }
    }
    return worst;
}

describe('Pacdora 161015, White 350 gsm, 0.50 mm, Manufacture', () => {
    it('centres the short lid beside the deeper base and reproduces the 24 scores', () => {
        expect(sheet.overallSize).toEqual({ width: 435, height: 219 });
        expect(extractPart(sheet, 'base').overallSize).toEqual({ width: 219, height: 219 });
        expect(extractPart(sheet, 'lid').overallSize).toEqual({ width: 196, height: 196 });
        expect(sheet.creasePaths.flatMap(segments).map(line).sort()).toEqual(scores.map(line).sort());
    });

    it('follows all 26 face outlines and the shared cuts in both directions', () => {
        const faces = referencePanels();
        expect(sheet.panels).toHaveLength(26);
        const check = (a: Segment[], b: Segment[], id: string) => {
            // SVG flattening uses eight chords per quarter circle. The largest radius is 4 mm.
            expect(Math.max(maxDistance(a, b), maxDistance(b, a)), id).toBeLessThan(0.02);
        };
        for (const p of sheet.panels) check(polygonEdges(p.polygon), polygonEdges(faces.get(p.id)!), p.id);
        check(segments(sheet.cutPath), mergeSegments([...faces.values()].flatMap(polygonEdges), scores), 'cut');
    });

    it('selects the measured sheet only for the fresh white catalogue choice', () => {
        const product = { ...box, length: 200, width: 150, depth: 80, flapSizes: undefined, telescopicWhite350Profile: undefined };
        const fresh = catalogueMeasurement(product, 'lid-base-box')!;
        expect(fresh.material).toBe('white-350g');
        expect(fresh.params.flapSizes).toEqual({ standard: true });
        expect(isTelescopic161015(fresh.params, fresh.material)).toBe(true);
        expect(isTelescopic161015(fresh.params, 'kraft-250g')).toBe(false);
        expect(generateDieline({ ...fresh.params, telescopicWhite350Profile: true }).cutPath).toBe(sheet.cutPath);
    });

    it('locally closes with the shallower lid about 7 mm above the foot of the base', () => {
        const closed = buildAssembly('lid-base', sheet, 1, 0.5);
        const span = (part: string) => {
            const piece = closed.find(p => p.key === part)!;
            const bounds = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
            return [bounds.min.y + piece.position[1], bounds.max.y + piece.position[1]];
        };
        const [baseFoot, rim] = span('base');
        const [lidFoot, lidTop] = span('lid');
        expect(lidTop).toBeGreaterThanOrEqual(rim);
        expect(lidFoot - baseFoot).toBeCloseTo(7, 0);
    });

    it('keeps saved, custom, window and perfume designs on their existing paths', () => {
        const cases: Partial<BoxParams>[] = [
            { flapSizes: undefined }, { flapSizes: { standard: true, bleed: 4 } },
            { telescopicWhite350Profile: undefined }, { thickness: 0.33 }, { length: 101 },
            { width: 99 }, { depth: 31 }, { options: { window: true } }, { options: { perfumeLid: true } },
        ];
        for (const patch of cases) {
            const p = { ...box, ...patch };
            expect(lidBasePanels(p)).toEqual(lidBasePanels({ ...p, flapSizes: undefined, telescopicWhite350Profile: undefined }));
        }
        expect(generateDieline({ ...box, telescopicWhite350Profile: undefined }).cutPath).not.toBe(sheet.cutPath);
    });
});

// Rendered editor measurements, 21 December 2026. See telescopic-161015.md.
const fresh: BoxParams = { ...box, telescopicWhite350Profile: undefined };
const kraft: BoxParams = { ...fresh, telescopicStock: 'kraft-250g', thickness: 0.33 };
describe('161015 live stock switches at 100 × 100 × 30 mm', () => {
    it.each([
        ['white-210g', 0.27, 219.46, 196.46, 0.12],
        ['white-250g', 0.35, 219.30, 196.30, 0.15],
        ['white-300g', 0.42, 219.16, 196.16, 0.17],
        ['white-350g', 0.50, 219.00, 196.00, 0.20],
        ['kraft-190g', 0.26, 219.48, 196.48, 0.11],
        ['kraft-250g', 0.33, 219.34, 196.34, 0.13],
        ['kraft-350g', 0.46, 219.08, 196.08, 0.16],
        ['art-200g', 0.20, 219.60, 196.60, 0.10],
        ['art-350g', 0.32, 219.36, 196.36, 0.12],
    ] as [string, number, number, number, number][])('reproduces %s Manufacture tray sizes and relief', (stock, thickness, base, lid, relief) => {
        const p = { ...fresh, thickness, telescopicStock: stock };
        expect(isTelescopic161015(p)).toBe(true);
        const result = generateDieline(p);
        expect(extractPart(result, 'base').overallSize).toEqual({ width: base, height: base });
        expect(extractPart(result, 'lid').overallSize).toEqual({ width: lid, height: lid });
        const cover = bounds(result.panels.filter(p => p.part === 'lid').map(p => p.polygon));
        expect(cover.minX - base).toBeCloseTo(20, 6);
        expect(cover.minY).toBe(11.5);
        for (const [prefix, floor, wall] of [['', 100, 30], ['lid-', 105, 23]] as const) {
            const size = (id: string) => bounds([result.panels.find(p => p.id === prefix + id)!.polygon]);
            expect(size('base').width).toBeCloseTo(floor, 6);
            expect(size('base').height).toBeCloseTo(floor + 2 * relief, 6);
            expect(size('back').height).toBeCloseTo(wall, 6);
            expect(size('inner-back').height).toBeCloseTo(wall - thickness, 6);
        }
        const corner = result.panels.find(p => p.id === 'lid-ear-back-left')!.polygon[3];
        expect(corner.x).toBeCloseTo(base + 33, 6);
        expect(corner.y).toBeCloseTo(52.5 - relief, 6);
    });

    it('matches the Kraft 250 sampled paper edges and folds in Manufacture mode', () => {
        const result = generateDieline(kraft);
        const captured = {
            base: 'M59.67,59.54 L60,59.67 L159.34,59.67 L159.67,59.54 L159.67,159.8 L159.34,159.67 L60,159.67 L59.67,159.8 Z',
            back: 'M60,59.67 L60,30 A0.33,0.33 0 0,0 60.33,29.67 L159.01,29.67 A0.33,0.33 0 0,0 159.34,30 L159.34,59.67 Z',
            'inner-back': 'M60.33,29.67 L60.33,0 L159.01,0 L159.01,29.67 Z',
            'inner-left': 'M0,59.67 L29.34,59.67 L29.67,59.54 L29.67,159.8 L29.34,159.67 L0,159.67 Z',
            'ear-back-left': 'M60,59.67 L59.67,59.54 L31,59.54 A4,4 0 0,1 27,55.54 L27,34 A4,4 0 0,1 31,30 L60,30 Z',
            'lid-ear-back-left': 'M285.34,57.17 L285.01,57.04 L262.01,57.04 L252.34,52.37 L252.34,37.5 A3,3 0 0,1 255.34,34.5 L285.34,34.5 Z',
            'lid-inner-back': 'M285.67,34.17 L285.67,11.5 L389.35,11.5 L389.35,34.17 Z',
        };
        for (const [id, path] of Object.entries(captured)) {
            const actual = polygonEdges(result.panels.find(p => p.id === id)!.polygon);
            const reference = segments(path);
            expect(Math.max(maxDistance(actual, reference), maxDistance(reference, actual)), id).toBeLessThan(0.02);
        }
        const folds = result.creasePaths.flatMap(segments).map(line);
        const measured = [
            [60, 59.67, 159.34, 59.67], [59.67, 159.8, 59.67, 59.54], [60, 59.67, 60, 30],
            [60.33, 29.67, 159.01, 29.67], [29.67, 159.8, 29.67, 59.54],
            [285.34, 57.17, 389.68, 57.17], [285.01, 57.04, 285.01, 162.3], [285.34, 57.17, 285.34, 34.5],
            [285.67, 34.17, 389.35, 34.17], [262.01, 162.3, 262.01, 57.04],
        ];
        expect(folds).toHaveLength(24);
        for (const [x, y, u, v] of measured) expect(folds).toContain(line({ a: pt(x, y), b: pt(u, v) }));
    });

    it.each([
        { mode: 'inside', base: [222.66, 222], lid: [198.06, 197.4], origin: [242.66, 12.3],
            floor: [60.47, 162.19, 60.47, 161.53], cover: [288.33, 395.05, 57.97, 164.03], walls: [30.4, 23], ear: [26.8, 254.66, 53.17] },
        { mode: 'outer', base: [212.24, 217.24], lid: [187.08, 192.08], origin: [232.24, 12.58],
            floor: [58.75, 153.49, 58.75, 158.49], cover: [275.91, 375.65, 56.25, 160.99], walls: [29.54, 22], ear: [26.08, 243.24, 51.45] },
    ] as const)('preserves both Kraft 250 $mode dimensions independently', ({ mode, base, lid, origin, floor, cover, walls, ear }) => {
        const result = generateDieline({ ...kraft, telescopicSizeMode: mode });
        expect(extractPart(result, 'base').overallSize).toEqual({ width: base[0], height: base[1] });
        expect(extractPart(result, 'lid').overallSize).toEqual({ width: lid[0], height: lid[1] });
        const lidBounds = bounds(result.panels.filter(p => p.part === 'lid').map(p => p.polygon));
        expect([lidBounds.minX, lidBounds.minY]).toEqual(origin);
        const panel = (id: string) => result.panels.find(p => p.id === id)!;
        for (const [i, prefix] of ['', 'lid-'].entries()) {
            const { minX, maxX } = bounds([panel(prefix + 'base').polygon]);
            const [minY, maxY] = ['back', 'front'].map(id => panel(prefix + id).hinge!.a.y);
            expect([minX, maxX, minY, maxY]).toEqual(i ? cover : floor);
            expect(bounds([panel(prefix + 'left').polygon]).width).toBeCloseTo(walls[i], 6);
            expect(bounds([panel(prefix + 'inner-left').polygon]).width).toBeCloseTo(walls[i] - 0.33, 6);
        }
        expect(bounds([panel('ear-back-left').polygon]).minX).toBe(ear[0]);
        expect(panel('lid-ear-back-left').polygon[3]).toEqual(pt(ear[1], ear[2]));
    });

    it('rejects unsupported stock, caliper and size mode combinations outside measured calipers', () => {
        expect(isTelescopic161015(box, 'white-custom')).toBe(true);
        expect(isTelescopic161015({ ...box, thickness: .45 }, 'white-custom')).toBe(false);
        expect(isTelescopic161015(fresh, 'kraft-250g')).toBe(false);
        expect(isTelescopic161015(box, 'white-350g', 'inside')).toBe(false);
        expect(isTelescopic161015({ ...kraft, flapSizes: undefined })).toBe(false);
        expect(isTelescopic161015({ ...kraft, options: { perfumeLid: true } })).toBe(false);
        expect(isTelescopic161015(kraft, 'kraft-250g', 'outer')).toBe(true);
    });
});
