import { describe, expect, it } from 'vitest';
import fixture from '../../fixtures/mailer.json';
import type { DielineResult, Panel } from '../../types/design';
import { generateDieline } from '../dieline';
import { bounds, pt, rect } from '../dieline/geometry';
import { autoBuildFoldTreeFromBase, findBasePanel, updatePanelFoldAngle } from './foldMapping';
import { buildFoldTree, nodeFoldAngleDeg, panelFoldProgress, panelMatrices, styleOrientation, toWorld, type FoldNode } from './foldTree';

const result = fixture.result as DielineResult;
const L = 220;
const W = 160;
const D = 70;
const T = 1.5;

function foldedPoints(id: string, progress: number) {
    const panel = result.panels.find((p) => p.id === id)!;
    const m = panelMatrices(buildFoldTree(result.panels), progress).get(id)!;
    return panel.polygon.map((p) => toWorld(p).applyMatrix4(m));
}

describe('fold tree', () => {
    const base = bounds([result.panels.find((p) => p.id === 'base')!.polygon]);

    it('builds one root (the base) with every panel reachable', () => {
        const roots = buildFoldTree(result.panels);
        expect(roots.map((r) => r.panel.id)).toEqual(['base']);
        const count = (n: (typeof roots)[number]): number => 1 + n.children.reduce((s, c) => s + count(c), 0);
        expect(count(roots[0])).toBe(result.panels.length);
    });

    it('keeps everything flat at progress 0', () => {
        for (const panel of result.panels) {
            for (const p of foldedPoints(panel.id, 0)) {
                expect(Math.abs(p.y)).toBeLessThan(1e-6);
            }
        }
    });

    it('stands the walls up and keeps the inside cavity exact at progress 1', () => {
        const backPts = foldedPoints('back', 1);
        const frontPts = foldedPoints('front', 1);
        const sideLeftPts = foldedPoints('side-left', 1);
        const sideRightPts = foldedPoints('side-right', 1);
        const dustLeftPts = foldedPoints('lid-dust-left', 1);
        const dustRightPts = foldedPoints('lid-dust-right', 1);
        const lidPts = foldedPoints('lid', 1);

        const Dk = 72.025;
        for (const p of backPts) {
            expect(p.z).toBeCloseTo(base.minY, 3);
            expect(p.y).toBeGreaterThanOrEqual(-1e-6);
            expect(p.y).toBeLessThanOrEqual(Dk + 1e-6);
        }
        for (const p of frontPts) expect(p.z).toBeCloseTo(base.maxY, 3);
        for (const p of sideLeftPts) expect(p.x).toBeCloseTo(-base.minX, 3);
        for (const p of sideRightPts) expect(p.x).toBeCloseTo(-base.maxX, 3);

        // Inside cavity between lid dust flaps (L), front/back walls (W), and base/lid (D) fits >= L × W × D.
        const innerL = dustLeftPts[0].x - dustRightPts[0].x - T;
        const innerW = frontPts[0].z - backPts[0].z - T;
        const innerD = lidPts[0].y - T;
        expect(innerL).toBeGreaterThanOrEqual(L - 0.01);
        expect(innerW).toBeGreaterThanOrEqual(W - 0.01);
        expect(innerD).toBeGreaterThanOrEqual(D - 0.01);
    });

    it('closes lid outside front wall, tucks closure ears, and locks corner flaps in side pockets', () => {
        const Dk = 72.025;
        for (const p of foldedPoints('lid', 1)) {
            expect(p.y).toBeCloseTo(Dk, 3);
            expect(-p.x).toBeGreaterThanOrEqual(base.minX - 1e-6);
            expect(-p.x).toBeLessThanOrEqual(base.maxX + 1e-6);
        }
        // Front closure flap wraps OUTSIDE the front tray wall.
        const frontZ = foldedPoints('front', 1)[0].z;
        const lidFrontZ = foldedPoints('lid-front', 1)[0].z;
        expect(lidFrontZ).toBeGreaterThan(frontZ);

        // Front closure ear tucks inward between outer side wall and front corner flap.
        const sideX = foldedPoints('side-left', 1)[0].x;
        const frontEarX = foldedPoints('ear-front-left', 1)[0].x;
        const backEarX = foldedPoints('ear-back-left', 1)[0].x;
        const innerX = foldedPoints('side-left-inner', 1)[0].x;
        const closureEarX = foldedPoints('lid-front-ear-left', 1)[0].x;
        expect(closureEarX).toBeLessThan(sideX);
        expect(closureEarX).toBeGreaterThan(frontEarX);
        expect(frontEarX).toBeGreaterThan(innerX);
        expect(backEarX).toBeLessThan(sideX);
        expect(backEarX).toBeGreaterThan(innerX);
    });

    it('folds walls and corner ears, then rolls the sides in, then dust flaps, lid, closure ears and closure flap', () => {
        const byId = new Map<string, FoldNode>();
        const walk = (n: FoldNode) => {
            byId.set(n.panel.id, n);
            n.children.forEach(walk);
        };
        buildFoldTree(result.panels).forEach(walk);

        for (const node of byId.values()) {
            expect(panelFoldProgress(node, 0)).toBe(0);
            expect(panelFoldProgress(node, 1)).toBe(1);
        }

        expect(panelFoldProgress(byId.get('back')!, 0.35)).toBe(1);
        expect(panelFoldProgress(byId.get('ear-front-left')!, 0.35)).toBe(1);
        expect(panelFoldProgress(byId.get('side-left-inner')!, 0.37)).toBeGreaterThan(0);
        expect(panelFoldProgress(byId.get('side-left-inner')!, 0.37)).toBeLessThan(1);
        // One side rolls in after the other, so the two inner walls never meet mid-box.
        expect(panelFoldProgress(byId.get('side-right-inner')!, 0.37)).toBe(0);
        expect(panelFoldProgress(byId.get('lid')!, 0.56)).toBe(0);
        expect(panelFoldProgress(byId.get('lid-dust-left')!, 0.64)).toBe(1);
        expect(panelFoldProgress(byId.get('lid-front-ear-left')!, 0.79)).toBe(0);
        // The closure ears are in before the closure flap swings down.
        expect(panelFoldProgress(byId.get('lid-front-ear-left')!, 0.88)).toBe(1);
        expect(panelFoldProgress(byId.get('lid-front')!, 0.88)).toBe(0);
    });

    it('folds RSC in Pacdora factory order with OF height separation between inner and outer flaps', () => {
        const rsc = generateDieline({ style: 'rsc', length: 300, width: 200, depth: 150, thickness: 3, unit: 'mm', construction: 'corrugated' });
        const byId = new Map<string, FoldNode>();
        const walk = (n: FoldNode) => {
            byId.set(n.panel.id, n);
            n.children.forEach(walk);
        };
        buildFoldTree(rsc.panels).forEach(walk);

        expect(panelFoldProgress(byId.get('side-2')!, 0.4)).toBe(1);
        expect(panelFoldProgress(byId.get('bottom-side-1')!, 0.45)).toBeGreaterThan(0);
        expect(panelFoldProgress(byId.get('bottom-back')!, 0.45)).toBe(0);
        expect(panelFoldProgress(byId.get('top-side-1')!, 0.72)).toBeGreaterThan(0);
        expect(panelFoldProgress(byId.get('top-back')!, 0.72)).toBe(0);

        const matrices = panelMatrices(buildFoldTree(rsc.panels), 1);
        const ori = styleOrientation('rsc');
        const yOf = (id: string) => {
            const p = rsc.panels.find((q) => q.id === id)!;
            return toWorld(p.polygon[0]).applyMatrix4(matrices.get(id)!).applyQuaternion(ori).y;
        };
        // Outer top flap sits 1 board thickness (OF = 3 mm) above the inner top dust flap.
        expect(yOf('top-back') - yOf('top-side-1')).toBeCloseTo(3, 2);
    });

    it('curls tuck flaps past 90° during insertion before settling inside the wall', () => {
        // With a hang tab the top tuck follows its lid (styles/tuck.ts), sliding down the back wall.
        const tuck = generateDieline({
            style: 'reverse-tuck',
            length: 100,
            width: 60,
            depth: 140,
            thickness: 0.4,
            unit: 'mm',
            construction: 'folding',
            options: { hangTab: true },
        });
        const byId = new Map<string, FoldNode>();
        const walk = (n: FoldNode) => {
            byId.set(n.panel.id, n);
            n.children.forEach(walk);
        };
        buildFoldTree(tuck.panels).forEach(walk);
        const topTuck = byId.get('top-tuck')!;
        const lid = byId.get('top-lid')!;
        // The flap follows its lid: still flat while the lid is barely lifted, curled past 90° while it
        // slides down the inside of the back wall, at its closed angle once the lid is shut.
        expect(topTuck.parent).toBe(lid);
        expect(nodeFoldAngleDeg(topTuck, lid.stage[0])).toBeCloseTo(0, 3);
        const during = [0.93, 0.95, 0.97, 0.99].map((p) => nodeFoldAngleDeg(topTuck, p));
        expect(Math.max(...during)).toBeGreaterThan(95);
        expect(nodeFoldAngleDeg(topTuck, 1)).toBeCloseTo(90.45, 2);
    });

    it('auto-builds a fold tree from a chosen base panel for uploaded dielines', () => {
        const flatPanels: Panel[] = [
            { id: 'p-base', name: 'Base', polygon: rect(0, 0, 100, 80), foldAngle: 0, side: 'outside' },
            { id: 'p-top', name: 'Top Flap', polygon: rect(0, -40, 100, 40), foldAngle: 0, side: 'outside' },
            { id: 'p-lid', name: 'Lid', polygon: [pt(0, -120), pt(100, -120), pt(100, -40), pt(0, -40)], foldAngle: 0, side: 'outside' },
        ];

        const mapped = autoBuildFoldTreeFromBase(flatPanels, 'p-base', 90);
        expect(mapped.find((p) => p.id === 'p-base')?.parentId).toBeUndefined();
        expect(mapped.find((p) => p.id === 'p-top')?.parentId).toBe('p-base');
        expect(mapped.find((p) => p.id === 'p-lid')?.parentId).toBe('p-top');
        expect(mapped.find((p) => p.id === 'p-lid')?.foldAngle).toBe(90);

        const adjusted = updatePanelFoldAngle(mapped, 'p-lid', 135);
        expect(adjusted.find((p) => p.id === 'p-lid')?.foldAngle).toBe(135);
    });
});

describe('fold mapping base panel', () => {
    const panels: Panel[] = [
        { id: 'loose', name: 'Loose label', polygon: rect(300, 300, 20, 20), foldAngle: 0, side: 'outside' },
        { id: 'side', name: 'Side', polygon: rect(0, -40, 100, 40), foldAngle: 0, side: 'outside' },
        { id: 'floor', name: 'Floor', polygon: rect(0, 0, 100, 80), foldAngle: 0, side: 'outside' },
    ];

    it('is null before anything is mapped', () => {
        expect(findBasePanel(panels)).toBeNull();
    });

    it('is the chosen floor, not an unlinked panel that comes first', () => {
        const mapped = autoBuildFoldTreeFromBase(panels, 'floor');
        expect(mapped.find((p) => p.id === 'loose')?.parentId).toBeUndefined();
        expect(findBasePanel(mapped)?.id).toBe('floor');
    });
});
