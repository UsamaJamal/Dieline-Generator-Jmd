import { Vector3 } from 'three';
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

/**
 * Pacdora 151070 at each board thickness (302 × 205.5 × 52 mm, Manufacture dimensions, "Custom corrugated board"
 * 0.8–5 mm; E-flute is the 1.5 mm row), read from its sheet on 2026-12-20: sheet size, then the x of its upright
 * creases and the y of its level ones, from the sheet's top left corner.
 */
const PACDORA_BOARDS: { t: number; size: [number, number]; V: number[]; H: number[] }[] = [
    { t: 0.8, size: [444.4, 593.7], V: [20, 71.2, 72, 372.4, 373.2, 424.4], H: [26, 228.7, 280.7, 485.4, 486.2, 538.2, 540.2] },
    { t: 1, size: [444, 593.5], V: [20, 71, 72, 372, 373, 424], H: [26, 227.5, 279.5, 484, 485, 537, 540] },
    { t: 1.2, size: [443.6, 593.3], V: [20, 70.8, 72, 371.6, 372.8, 423.6], H: [26, 226.8, 278.8, 483.1, 484.3, 536.3, 539.8] },
    { t: 1.4, size: [443.2, 593.1], V: [20, 70.6, 72, 371.2, 372.6, 423.2], H: [26, 226.1, 278.1, 482.2, 483.6, 535.6, 539.6] },
    { t: 1.5, size: [443, 593], V: [20, 70.5, 72, 371, 372.5, 423], H: [26, 225, 277, 481, 482.5, 534.5, 539.5] },
    { t: 1.8, size: [442.4, 593.2], V: [20, 70.2, 72, 370.4, 372.2, 422.4], H: [26, 224.7, 276.7, 480.4, 482.2, 534.2, 539.2] },
    { t: 2, size: [442, 593], V: [20, 70, 72, 370, 372, 422], H: [26, 224.5, 276.5, 480, 482, 534, 539] },
    { t: 2.2, size: [441.6, 592.8], V: [20, 69.8, 72, 369.6, 371.8, 421.6], H: [26, 222.8, 274.8, 478.1, 480.3, 532.3, 538.8] },
    { t: 2.5, size: [441, 592.5], V: [20, 69.5, 72, 369, 371.5, 421], H: [26, 220, 272, 475, 477.5, 529.5, 538.5] },
    { t: 3, size: [440, 592], V: [20, 69, 72, 368, 371, 420], H: [26, 219.5, 271.5, 474, 477, 529, 538] },
    { t: 4, size: [438, 591], V: [20, 68, 72, 366, 370, 418], H: [26, 215.5, 267.5, 469, 473, 525, 537] },
    { t: 5, size: [436, 590], V: [20, 67, 72, 364, 369, 416], H: [26, 211.5, 263.5, 464, 469, 521, 536] },
];

describe('flip cover follows the board thickness as Pacdora 151070 does', () => {
    const made = (t: number) => generateFlipCover({ style: 'flip-cover-151070', length: 302, width: 205.5, depth: 52, thickness: t, unit: 'mm', construction: 'folding' } as never);
    const creaseLevels = (paths: string[]) => {
        const round = (v: number) => Math.round(v * 100) / 100;
        const [V, H] = [new Set<number>(), new Set<number>()];
        for (const d of paths) {
            const n = d.match(/-?[\d.]+/g)!.map(Number);
            for (let i = 0; i + 3 < n.length; i += 2) {
                if (Math.abs(n[i] - n[i + 2]) < 1e-6) V.add(round(n[i]));
                if (Math.abs(n[i + 1] - n[i + 3]) < 1e-6) H.add(round(n[i + 1]));
            }
        }
        return { V: [...V].sort((a, b) => a - b), H: [...H].sort((a, b) => a - b) };
    };

    it.each(PACDORA_BOARDS)('has Pacdora’s sheet size and crease positions in $t mm board', ({ t, size, V, H }) => {
        const result = made(t);
        expect(result.overallSize.width).toBeCloseTo(size[0], 1);
        expect(result.overallSize.height).toBeCloseTo(size[1], 1);
        const levels = creaseLevels(result.creasePaths);
        expect(levels.V).toHaveLength(V.length);
        expect(levels.H).toHaveLength(H.length);
        levels.V.forEach((x, i) => expect(x, `upright crease ${i}`).toBeCloseTo(V[i], 1));
        levels.H.forEach((y, i) => expect(y, `level crease ${i}`).toBeCloseTo(H[i], 1));
    });

    it('cuts the lock slots as deep as the front rim', () => {
        // Pacdora: 132.2,484.2 → 192.2,486.2 in 0.8 mm board; 130,468 → 190,477 in 3 mm board.
        for (const [t, x1, y1, x2, y2] of [[0.8, 132.2, 484.2, 192.2, 486.2], [3, 130, 468, 190, 477]]) {
            const slot = made(t).panels.find((p) => p.id === 'base')!.holes![0];
            const [xs, ys] = [slot.map((q) => q.x), slot.map((q) => q.y)];
            expect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => Math.round(v * 10) / 10)).toEqual([x1, y1, x2, y2]);
        }
    });

    it('redraws the cut for each board', () => {
        expect(new Set(PACDORA_BOARDS.map(({ t }) => made(t).cutPath)).size).toBe(PACDORA_BOARDS.length);
    });
});

// Named-stock rim depths measured in the 151070 Manufacture editor on
// 2026-12-21. Folding checks exercise the local zero-thickness panel model.
const namedStocks = [
    ['white-custom', .8, 2], ['kraft-custom', .8, 2], ['art-custom', .5, 1.5], ['corrugated-custom', 1.5, 5],
    ['art-200g', .20, .5], ['art-350g', .32, 1],
    ['kraft-190g', .26, .5], ['kraft-250g', .33, 1], ['kraft-350g', .46, 1],
    ['white-210g', .27, .5], ['white-250g', .35, 1], ['white-300g', .42, 1],
    ['white-350g', .50, 1.5], ['white-400g', .55, 1.5],
    ['corrugated-n', 1, 3], ['corrugated-f', 1.2, 3.5], ['corrugated-e', 1.5, 5],
    ['corrugated-b', 3, 9], ['corrugated-c', 4, 12], ['corrugated-be', 4, 12], ['corrugated-a', 5, 15],
] as const;

it.for(namedStocks)('151070 %s keeps both slots aligned with the folded front wall', ([stock, thickness, rim]) => {
    const config = { ...params, construction: 'corrugated' as const, thickness, measuredEditorStock: stock, flapSizes: { standard: true } };
    const sheet = generateFlipCover(config);
    expect(flapFields(config).mailerSlotWidth.value).toBeCloseTo(rim, 5);
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    const base = panel('base');
    const floor = bounds([base.polygon]);
    expect(base.holes).toHaveLength(2);
    const slots = base.holes!.map(hole => bounds([hole]));
    for (const slot of slots) {
        expect(slot.width).toBeCloseTo(60, 5);
        expect(slot.height).toBeCloseTo(rim, 5);
        expect(slot.maxY).toBeCloseTo(floor.maxY, 5);
    }
    expect(slots[1].minX - slots[0].maxX).toBeCloseTo(60, 5);
    const tree = buildFoldTree(sheet.panels);
    for (const fold of [0, .5, 1]) {
        const matrices = panelMatrices(tree, fold);
        expect(matrices.size).toBe(sheet.panels.length);
        for (const matrix of matrices.values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
        for (const id of ['front-inner', 'left-dust', 'right-dust', 'front-left', 'front-right']) {
            const vertices = panel(id).polygon.map(pt => toWorld(pt).applyMatrix4(matrices.get(id)!));
            const heights = vertices.map(v => v.y);
            expect(Math.min(...heights), stock + ' ' + id + ' ' + fold).toBeGreaterThanOrEqual(-.001);
            expect(Math.max(...heights), stock + ' ' + id + ' ' + fold).toBeLessThanOrEqual(fold === 0 ? .001 : params.depth + .001);
            if (fold === 1) {
                const center = toWorld(centroid(panel(id).polygon)).applyMatrix4(matrices.get(id)!);
                expect(center.y).toBeGreaterThan(0);
                expect(center.y).toBeLessThan(params.depth);
                if (id === 'front-inner') expect(center.z).toBeCloseTo(slots[0].minY, 5);
                else {
                    for (const v of vertices) {
                        expect(-v.x).toBeGreaterThanOrEqual(floor.minX - .001);
                        expect(-v.x).toBeLessThanOrEqual(floor.maxX + .001);
                        if (id.endsWith('-dust')) {
                            expect(v.y).toBeCloseTo(params.depth - thickness, 5);
                        } else {
                            expect(v.z).toBeCloseTo(panel(id).hinge!.a.y, 5);
                            expect(v.z).toBeGreaterThan(slots[0].minY);
                            expect(v.z).toBeLessThan(floor.maxY);
                        }
                    }
                }
            }
        }
    }
});

// 151070, Manufacture E 1.5. Matched to the visible slider on 21 Dec 2026.
// Test actual panel orientations relative to their parent instead of just
// comparing stage metadata. The moving panels change size with each grade.
it.for(namedStocks)('151070 %s nests the returns before the walls and shuts the lid last', ([stock, thickness]) => {
    const sheet = generateFlipCover({ ...params, thickness, measuredEditorStock: stock,
        flipCoverSequence151070: true, flapSizes: { standard: true } });
    const tree = buildFoldTree(sheet.panels);
    const check = (progress: number, up: string[], flat: string[]) => {
        const matrices = panelMatrices(tree, progress);
        for (const id of [...up, ...flat]) {
            const face = sheet.panels.find(p => p.id === id)!;
            const a = new Vector3(0, 1, 0).transformDirection(matrices.get(id)!);
            const b = new Vector3(0, 1, 0).transformDirection(matrices.get(face.parentId!)!);
            expect(a.dot(b), id + ' at ' + progress).toBeCloseTo(up.includes(id) ? 0 : 1, 5);
        }
    };
    check(.15, ['front-left','front-right','back-left','back-right'], ['front','back']);
    check(.30, ['left','right'], ['front-inner','front-tuck']);
    check(.50, ['front','back','front-tuck'], ['front-inner','left-dust','right-dust','lid','tuck']);
    check(.58, ['front-inner'], ['lid','tuck']);
    check(.75, ['left-dust','right-dust'], ['lid']);
    check(1, ['lid','tuck'], []);
});
