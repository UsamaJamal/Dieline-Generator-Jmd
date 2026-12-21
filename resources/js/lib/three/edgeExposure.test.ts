import { ExtrudeGeometry, Quaternion, Shape } from 'three';
import { describe, expect, it } from 'vitest';
import type { Panel, Pt } from '../../types/design';
import { generateDieline } from '../dieline';
import { rect, signedArea } from '../dieline/geometry';
import { assemblyEdgeCoverage, classifyExtrudedEdgeGroups, closedEdgeCoverage, isPanelJoin, panelEdgeJoins } from './edgeExposure';
import { buildAssembly } from './assembly';
import { corrugatedEdgeWavePitch } from './bumpMaps';
import { buildFoldTree, type FoldNode } from './foldTree';
import { panelLayers } from './layers';

const panel = (id: string, polygon: Pt[], extra: Partial<Panel> = {}): Panel => ({ id, name: id, polygon, foldAngle: 0, side: 'outside', ...extra });

describe('corrugated preview edges', () => {
    it.each(['reverse-tuck', 'mailer', 'self-lock-tray'] as const)('keeps finished joins and exposed E-flute cuts separate on %s', (style) => {
        const t = 1.5;
        const result = generateDieline({ style, length: 160, width: 110, depth: 55, thickness: t, unit: 'mm', construction: style === 'reverse-tuck' ? 'folding' : 'corrugated' });
        const pieces = buildAssembly(style, result, 1, t);
        const coverage = assemblyEdgeCoverage(pieces, t);
        let exposed = 0, finished = 0;
        const walk = (node: FoldNode, key: string) => {
            const s = new Shape();
            node.panel.polygon.forEach(({x,y},i) => (i ? s.lineTo(-(x-node.origin.x), y-node.origin.y) : s.moveTo(-(x-node.origin.x), y-node.origin.y)));
            s.closePath();
            const g = new ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
            classifyExtrudedEdgeGroups(g, node, undefined, coverage.get(key));
            for (const {materialIndex,count} of g.groups) {
                if (materialIndex === 1) exposed += count;
                if (materialIndex === 3) finished += count;
            }
            g.dispose();
            node.children.forEach((child) => walk(child, key));
        };
        pieces.forEach((piece) => buildFoldTree(piece.result.panels).forEach((node) => walk(node, piece.key)));
        expect(exposed).toBeGreaterThan(0);
        expect(finished).toBeGreaterThan(0);
        expect(corrugatedEdgeWavePitch(t)).toBeCloseTo(3.3);
        expect(corrugatedEdgeWavePitch(3)).toBeCloseTo(6.6);
    });

    it('recognises the same crease on both panels but not a cut extension or parallel cut', () => {
        const hinge = { a: { x: 10, y: 1 }, b: { x: 10, y: 9 } };
        const [root] = buildFoldTree([
            panel('wall', rect(0, 0, 10, 10)),
            panel('lid', rect(10, 1, 10, 8), { hinge, parentId: 'wall', foldAngle: 90 }),
        ]);
        for (const node of [root, root.children[0]]) {
            const joins = panelEdgeJoins(node);
            expect(isPanelJoin(hinge.b, hinge.a, joins)).toBe(true);
            expect(isPanelJoin({ x: 10, y: 0 }, { x: 10, y: 10 }, joins)).toBe(false);
            expect(isPanelJoin({ x: 11, y: 1 }, { x: 11, y: 9 }, joins)).toBe(false);
        }
    });

    it('caps a backed cut wall but not an open rim or a cut with a distant panel', () => {
        const source = panel('source', rect(0, 0, 20, 20));
        const near = panel('near', rect(20.4, 0, 15, 20));
        const far = panel('far', rect(40, 0, 15, 20));
        const edge = [
            { x: 20, y: 0 },
            { x: 20, y: 20 },
        ] as const;
        for (const thickness of [1.5, 3]) {
            const coverage = (other: Panel) => closedEdgeCoverage(buildFoldTree([source, other]), thickness, 'inside', new Map(), 1);
            expect(coverage(near)('source', ...edge, -1, 0)).toBe(true);
            expect(coverage(far)('source', ...edge, -1, 0)).toBe(false);
            expect(coverage(near)('source', { x: 0, y: 0 }, { x: 20, y: 0 }, 0, -1)).toBe(false);
            const cutout = panel('near', rect(19, -5, 18, 30), { holes: [rect(19.5, 0.1, 12, 19.8)] });
            expect(coverage(cutout)('source', ...edge, -1, 0)).toBe(false);
        }
    });

    it('writes the plain material only to the folded seam quads in the actual extrusion', () => {
        const poly = rect(0, 0, 20, 20);
        const [node] = buildFoldTree([
            panel('body', poly),
            panel('lid', rect(20, 0, 20, 20), {
                hinge: { a: { x: 20, y: 0 }, b: { x: 20, y: 20 } },
                parentId: 'body',
                foldAngle: 90,
            }),
        ]);
        const shape = new Shape();
        poly.forEach(({ x, y }, i) => (i ? shape.lineTo(-x, y) : shape.moveTo(-x, y)));
        shape.closePath();
        const geom = new ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: false });
        classifyExtrudedEdgeGroups(geom, node);
        const total = (material: number) => geom.groups.filter((g) => g.materialIndex === material).reduce((n, g) => n + g.count, 0);
        expect(total(3)).toBe(6);
        expect(total(1)).toBe(18);
        expect(total(0)).toBe(12);
        geom.dispose();
    });

    it('checks covers in the assembled scene, including pieces with the same panel id', () => {
        const result = generateDieline({ style: 'rsc', length: 60, width: 40, depth: 30, thickness: 1.5, unit: 'mm', construction: 'corrugated' });
        const piece = (key: string, offsetX: number) => ({
            key,
            orientation: new Quaternion(),
            position: [offsetX, 0, 0] as [number, number, number],
            fold: 1,
            result: { ...result, panels: [panel('wall', rect(0, 0, 20, 20))] },
        });
        const edge = [
            { x: 20, y: 0 },
            { x: 20, y: 20 },
        ] as const;
        expect(assemblyEdgeCoverage([piece('base', 0), piece('lid', -20.4)], 1.5).get('base')!('wall', ...edge, -1, 0)).toBe(true);
        expect(assemblyEdgeCoverage([piece('base', 0), piece('lid', -60)], 1.5).get('base')!('wall', ...edge, -1, 0)).toBe(false);
    });

    const slotted = (style: 'rsc' | 'half-slotted', thickness: number, progress: number) => {
        const result = generateDieline({ style, length: 434, width: 214, depth: 180, thickness, unit: 'mm', construction: 'corrugated' });
        const roots = buildFoldTree(result.panels);
        const covered = closedEdgeCoverage(roots, thickness, result.foldPlane ?? 'inside', panelLayers(result.panels), progress);
        const edges: { id: string; length: number; plain: boolean; joined: boolean; covered: boolean }[] = [];
        const visit = (n: FoldNode) => {
            const ring = n.panel.polygon;
            const orient = Math.sign(signedArea(ring));
            const joins = panelEdgeJoins(n);
            ring.forEach((a, i) => {
                const b = ring[(i + 1) % ring.length];
                const length = Math.hypot(b.x - a.x, b.y - a.y);
                if (length < 0.05) return;
                const joined = isPanelJoin(a, b, joins);
                const backing = covered(n.panel.id, a, b, ((a.y - b.y) * orient) / length, ((a.x - b.x) * orient) / length);
                edges.push({ id: n.panel.id, length, plain: joined || backing, joined, covered: backing });
            });
            n.children.forEach(visit);
        };
        roots.forEach(visit);
        return edges;
    };

    it.each([1.5, 3])('caps the closed RSC flap seam in %s mm stock while the open top remains exposed', (t) => {
        const tip = (style: 'rsc' | 'half-slotted', id: string, progress: number) =>
            slotted(style, t, progress)
                // Rounded RSC slots can make the joined hinge longer than the flap's free cut tip.
                .filter((edge) => edge.id === id && !edge.joined)
                .sort((a, b) => b.length - a.length)[0];
        expect(tip('rsc', 'top-front', 1)).toMatchObject({ joined: false, covered: true });
        expect(tip('rsc', 'top-back', 1)).toMatchObject({ joined: false, covered: true });
        expect(tip('rsc', 'top-front', 0)).toMatchObject({ joined: false, covered: false });
        expect(slotted('half-slotted', t, 1).some((edge) => edge.id === 'front' && edge.length > 400 && !edge.plain)).toBe(true);
    });
});
