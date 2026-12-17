import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds } from './geometry';
import { generateFlipCover } from './styles/flip-cover';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { centroid } from './geometry';
import { flapFields, flapGroups } from './flaps';
import { boxFlapPlaces } from '../../components/editor/boxFlapPlaces';

const params: BoxParams = { style: 'flip-cover-151070', construction: 'folding', length: 302, width: 205.5, depth: 52, thickness: 1.5, unit: 'mm' };

describe('flip cover DXF geometry', () => {
    it('keeps the side and front corner flaps within the wall height while folding', () => {
        const result = generateFlipCover(params), tree = buildFoldTree(result.panels);
        for (let step = 0; step <= 20; step++) {
            const progress = step / 20, matrices = panelMatrices(tree, progress);
            for (const id of ['left-dust', 'right-dust', 'front-left', 'front-right', 'front-tuck', 'front-inner']) {
                const panel = result.panels.find((p) => p.id === id)!;
                for (const vertex of panel.polygon) {
                    const folded = toWorld(vertex).applyMatrix4(matrices.get(id)!);
                    expect(folded.y, `${id} at ${progress}`).toBeLessThanOrEqual(params.depth + 1);
                    expect(folded.y, `${id} at ${progress}`).toBeGreaterThanOrEqual(-0.1);
                }
            }
        }
    });
    it('folds the front and side fold-ins down inside the closed walls', () => {
        const result = generateFlipCover(params);
        const matrices = panelMatrices(buildFoldTree(result.panels), 1);
        for (const id of ['front-inner', 'left-dust', 'right-dust']) {
            const panel = result.panels.find((p) => p.id === id)!;
            const position = toWorld(centroid(panel.polygon)).applyMatrix4(matrices.get(id)!);
            expect(position.y).toBeGreaterThan(0);
            expect(position.y).toBeLessThan(params.depth);
            for (const vertex of panel.polygon) {
                const folded = toWorld(vertex).applyMatrix4(matrices.get(id)!);
                expect(folded.y).toBeGreaterThanOrEqual(-0.01);
                expect(folded.y).toBeLessThanOrEqual(params.depth + 0.01);
            }
        }
    });

    it('opens flat, assembles the tray, then closes the lid', () => {
        const result = generateFlipCover(params);
        const tree = buildFoldTree(result.panels);
        const open = buildAssembly(params.style, result, 0, params.thickness)[0];
        const tray = buildAssembly(params.style, result, 0.55, params.thickness)[0];
        const closed = buildAssembly(params.style, result, 1, params.thickness)[0];
        const openMatrices = panelMatrices(tree, open.fold), trayMatrices = panelMatrices(tree, tray.fold), closedMatrices = panelMatrices(tree, closed.fold);
        const at = (id: string, matrices: typeof openMatrices) => {
            const panel = result.panels.find((p) => p.id === id)!;
            return toWorld(centroid(panel.polygon)).applyMatrix4(matrices.get(id)!);
        };
        for (const id of ['base', 'back', 'front', 'left', 'right', 'left-dust', 'right-dust', 'front-tuck', 'front-inner']) {
            expect(at(id, openMatrices).y).toBeCloseTo(0);
            expect(at(id, trayMatrices).distanceTo(at(id, closedMatrices))).toBeLessThan(0.001);
        }
        expect(at('lid', trayMatrices).y).toBeGreaterThan(at('lid', closedMatrices).y + params.width * 0.3);
    });

    it('measures the fold offset at the lid hinge without changing the side wall width', () => {
        const initial = generateFlipCover(params);
        const changedParams = { ...params, flapSizes: { foldOffset: 3 } };
        const changed = generateFlipCover(changedParams);
        const arrow = boxFlapPlaces(changed, changedParams, 4, () => 2).foldOffset!()!.line!;
        expect(Math.abs(arrow.b.x - arrow.a.x)).toBeCloseTo(3);
        const sideWidth = (result: typeof initial) => bounds([result.panels.find((p) => p.id === 'left')!.polygon]).width;
        expect(sideWidth(changed)).toBeCloseTo(sideWidth(initial));
    });

    it('uses descriptive flap names and a unitless lock count', () => {
        const labels = flapGroups(params).flatMap((group) => [group.label, ...group.more.map((field) => field.label)]);
        expect(labels.some((label) => /\b(?:NI|NX|NY|CR1|SD|SW|CR|SP|SX)\b/.test(label))).toBe(false);
        expect(flapFields({ ...params, unit: 'in' }).mailerLockCount.unit).toBe('');
    });

    it('places linear flap arrows across the corresponding reference features', () => {
        const result = generateFlipCover(params);
        const places = boxFlapPlaces(result, params, 4, () => 2);
        const fields = flapFields(params);
        const keys = ['cornerFlap', 'innerWall', 'dustGap', 'tuckGap', 'tuck', 'mailerSlotWidth', 'slot', 'lockSpacing', 'mailerInnerSetback', 'dust', 'foldOffset', 'bleed'] as const;
        for (const key of keys) {
            const line = places[key]!()!.line!;
            expect(Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y), key).toBeCloseTo(fields[key].value, 1);
        }
    });
    it('places the reference base and DXF crease lines at the supplied dimensions', () => {
        const result = generateFlipCover(params);
        const base = bounds([result.panels.find((p) => p.id === 'base')!.polygon]);
        expect(base.width).toBeCloseTo(302);
        expect(base.height).toBeCloseTo(205.5);
        expect(result.overallSize.width).toBeCloseTo(443);
        expect(result.overallSize.height).toBeCloseTo(593);
        expect(result.creasePaths).toHaveLength(16);
    });

    it('changes the box base dimensions when the parameters change', () => {
        const result = generateFlipCover({ ...params, length: 280, width: 190, depth: 45 });
        const base = bounds([result.panels.find((p) => p.id === 'base')!.polygon]);
        expect(base.width).toBeCloseTo(280);
        expect(base.height).toBeCloseTo(190);
    });

    it('builds a finite closed assembly', () => {
        const [piece] = buildAssembly(params.style, generateFlipCover(params), 1, params.thickness);
        const box = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
        expect([box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z].every(Number.isFinite)).toBe(true);
        expect(box.max.y - box.min.y).toBeLessThan(100);
    });

    it('updates the cut when the lock width and corner flap length change', () => {
        const initial = generateFlipCover(params);
        const changed = generateFlipCover({ ...params, flapSizes: { slot: 50, cornerFlap: 105 } });
        expect(changed.cutPath).not.toBe(initial.cutPath);
        expect(changed.overallSize.height).not.toBe(initial.overallSize.height);
    });

    it.each([
        ['cornerFlap', 105], ['innerWall', 48], ['dustGap', 4], ['dustRadius', 2], ['tuckGap', 4],
        ['tuck', 22], ['tuckRadius', 8], ['mailerSlotWidth', 4], ['slot', 50], ['wingRadius', 8],
        ['lockSpacing', 110], ['mailerInnerSetback', 1], ['dust', 18], ['foldOffset', 2], ['dustAngle', 40],
    ] as const)('updates the cut when %s changes', (key, value) => {
        const initial = generateFlipCover(params);
        const changed = generateFlipCover({ ...params, flapSizes: { [key]: value } });
        expect(changed.cutPath).not.toBe(initial.cutPath);
    });

    it('updates the bleed when the bleed value changes', () => {
        expect(generateFlipCover({ ...params, flapSizes: { bleed: 4 } }).bleedPath).not.toBe(generateFlipCover(params).bleedPath);
    });
});
