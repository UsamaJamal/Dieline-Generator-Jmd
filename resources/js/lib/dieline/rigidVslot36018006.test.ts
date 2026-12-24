import { readFileSync } from 'node:fs';
import DxfParser from 'dxf-parser';
import { expect, it, vi } from 'vitest';
import type { Panel } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { editorDxf, sampleSvg, type Path } from './editorSvgReference';
import reference from './reference/rigid-vslot-36018006-editor.json';
import { vslotCoverAllowances, vslotCoverParts, vslotPartSheet, type VslotPart } from './styles/rigidVslot36018006';

// Pacdora 36018006, lid and base sheets. Expected geometry is the editor's rendered drawing saved
// per sample and per sheet in the reference JSON (and the team's DXF export for the 1.5 mm default);
// nothing here is taken from the generator's own output.
const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
type Layer = { status: string; referenceToCandidate?: { maxMm: number }; candidateToReference?: { maxMm: number } };
type Sheet = { w: number; h: number; cut: string; scores: number[][]; bleed: string; faceCount: number };
const TOLERANCE = 0.02;
const worst = (layer: Layer) => Math.max(layer.referenceToCandidate?.maxMm ?? Infinity, layer.candidateToReference?.maxMm ?? Infinity);
const report: Record<string, Record<string, number | null>> = {};

function check(part: VslotPart, ref: { text: string; board: boolean }, name: string) {
    const pair = compareDielineDxf(ref.text, dielineToDxf(vslotPartSheet(part)), TOLERANCE);
    const layers = pair.layers as Record<string, Layer>;
    const errors: Record<string, number | null> = {};
    for (const layer of ['cut', 'crease', 'bleed']) {
        const absent = layer === 'bleed' && ref.board;
        expect(layers[layer].status, `${name} ${layer} ${JSON.stringify(layers[layer])}`).toBe(absent ? 'absent in both; not checked' : 'sampled match');
        errors[layer] = absent ? null : Math.ceil(worst(layers[layer]) * 1e4) / 1e4;
    }
    report[name] = errors;
}

for (const sample of reference.samples) {
    const [L, W, H] = sample.input;
    const title = `${L}x${W}x${H} t${sample.t} ${sample.role}`;
    it(`36018006 lid and base match the editor at ${title}`, { timeout: 60_000 }, () => {
        const parts = vslotCoverParts(L, W, H, sample.t);
        expect(parts.map((p) => p.key)).toEqual(['base-board', 'base', 'lid-board', 'lid']);
        expect(sample.lidSameAsBase).toBe(true);
        for (const part of parts) {
            const board = part.key.endsWith('-board');
            const row = (sample.parts as Record<string, Sheet>)[board ? 'base-board' : 'base'];
            expect(part.width).toBeCloseTo(row.w, 2);
            expect(part.height).toBeCloseTo(row.h, 2);
            expect(Math.abs(part.width - row.w)).toBeLessThan(0.01);
            expect(Math.abs(part.height - row.h)).toBeLessThan(0.01);
            expect(part.creasePaths).toHaveLength(row.scores.length);
            expect(part.panels).toHaveLength(row.faceCount);
            expect(part.panels.every((p) => p.part === part.key)).toBe(true);
            expect(!!part.bleedPath).toBe(!board);
            const text = editorDxf(sampleSvg(row.cut), row.scores, row.bleed ? sampleSvg(row.bleed) : [], sample.bleedMm);
            check(part, { text, board }, `${title} ${part.key}`);
        }
    });
}

// The team's DXF export of the untouched default, block by block (DXF y is up).
const fixture = 'resources/js/fixtures/dielines/rigid-vslot-frame-36018006-55x55x27-greyboard-1.5mm-reference.dxf';
const blocks: Record<string, string> = {
    'base-board': 'BoutiqueboxVSlotCoverBottomGreyboard', base: 'BoutiqueboxVSlotCoverBottomFacepaper',
    'lid-board': 'BoutiqueboxVSlotCoverTopGreyboard', lid: 'BoutiqueboxVSlotCoverTopFacepaper',
};
type Entity = { type: string; layer: string; vertices?: { x: number; y: number }[]; center?: { x: number; y: number }; radius?: number; startAngle?: number; endAngle?: number };
it('36018006 lid and base match the exported DXF of the 1.5 mm default, sheet by sheet', () => {
    const dxf = new DxfParser().parseSync(readFileSync(fixture, 'utf8'))!;
    expect(dxf.header.$INSUNITS).toBe(4);
    for (const part of vslotCoverParts(55, 55, 27, 1.5)) {
        const entities = dxf.blocks[blocks[part.key]].entities as Entity[];
        const layer = (name: string): Path[] => entities.filter((e) => e.layer === name).map((e) => {
            if (e.type === 'LINE') return { points: e.vertices!.map((v) => ({ x: v.x, y: -v.y })), closed: false };
            if (e.type !== 'ARC') throw new Error('Unexpected entity ' + e.type);
            let sweep = e.endAngle! - e.startAngle!;
            while (sweep < 0) sweep += 2 * Math.PI;
            const steps = Math.max(8, Math.ceil(sweep * Math.sqrt(e.radius! / (8 * 0.0005))));
            return { points: Array.from({ length: steps + 1 }, (_, i) => {
                const a = e.startAngle! + (sweep * i) / steps;
                return { x: e.center!.x + e.radius! * Math.cos(a), y: -(e.center!.y + e.radius! * Math.sin(a)) };
            }), closed: false };
        });
        const folds = layer('folds').map(({ points: [a, b] }) => [a.x, a.y, b.x, b.y]);
        const board = part.key.endsWith('-board');
        expect(layer('bleeds').length > 0).toBe(!board);
        check(part, { text: editorDxf(layer('cuts'), folds, layer('bleeds'), 0), board }, `DXF default ${part.key}`);
    }
});

it('36018006 steps the paper allowance with the greyboard as the editor does', () => {
    // 55 × 55 × 27: wrap sheet width − 141.3 = 2 × (edge strip − 0.5), read for 19 typed calipers.
    const probe = reference.meta.thicknessProbe as Record<string, number | string>;
    let rows = 0;
    for (const [typed, twice] of Object.entries(probe)) {
        const t = parseFloat(typed);
        if (!Number.isFinite(t)) continue;
        rows++;
        expect(2 * (vslotCoverAllowances(t).edge - 0.5), typed).toBeCloseTo(twice as number, 6);
        expect(vslotCoverParts(55, 55, 27, t)[1].width, typed).toBeCloseTo(141.3 + (twice as number), 6);
    }
    expect(rows).toBe(19);
});

it('36018006 lid and base change with each dimension and return after a board change', () => {
    const draw = (L: number, W: number, H: number, t: number) => vslotCoverParts(L, W, H, t).map((p) => p.cutPath + p.creasePaths.join() + p.bleedPath).join('|');
    const first = draw(55, 55, 27, 1);
    expect(draw(60, 55, 27, 1)).not.toBe(first);
    expect(draw(55, 60, 27, 1)).not.toBe(first);
    expect(draw(55, 55, 30, 1)).not.toBe(first);
    expect(draw(55, 55, 27, 0.6)).not.toBe(first);
    expect(draw(55, 55, 27, 1)).toBe(first);
    const [board, wrap, lidBoard, lid] = vslotCoverParts(88.5, 61, 33, 0.7);
    expect(lidBoard.cutPath).toBe(board.cutPath);
    expect(lid.cutPath).toBe(wrap.cutPath);
    expect(lid.bleedPath).toBe(wrap.bleedPath);
});

function foldedSize(panels: Panel[], ids?: (id: string) => boolean) {
    const roots = buildFoldTree(panels);
    expect(roots).toHaveLength(1);
    for (const progress of [0, 0.5, 1]) {
        const matrices = panelMatrices(roots, progress);
        expect(matrices.size).toBe(panels.length);
        for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
    }
    const closed = panelMatrices(roots, 1);
    const points = panels.filter((p) => !ids || ids(p.id)).flatMap((p) => p.polygon.map((q) => toWorld(q).applyMatrix4(closed.get(p.id)!)));
    const span = (axis: 'x' | 'y' | 'z') => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
    return [span('x'), span('y'), span('z')].sort((a, b) => a - b);
}

it('36018006 lid and base fold into closed trays of the entered size', () => {
    for (const [L, W, H, t] of [[55, 55, 27, 1.5], [88.5, 61, 33, 0.7], [150, 64, 21, 1]]) {
        const [board, wrap, lidBoard, lid] = vslotCoverParts(L, W, H, t);
        const expected = [L, W, H].sort((a, b) => a - b);
        for (const part of [board, lidBoard]) {
            const size = foldedSize(part.panels);
            size.forEach((v, i) => expect(Math.abs(v - expected[i]), `${part.key} ${size}`).toBeLessThan(0.5));
        }
        // The paper goes round the outside of the board: 0.7 mm longer and wider, 0.3 mm higher.
        const paper = [L + 0.7, W + 0.7, H + 0.3].sort((a, b) => a - b);
        for (const part of [wrap, lid]) {
            const outside = foldedSize(part.panels, (id) => /-(floor|left|right|back|front)$/.test(id));
            outside.forEach((v, i) => expect(Math.abs(v - paper[i]), `${part.key} ${outside}`).toBeLessThan(0.5));
            const all = foldedSize(part.panels);
            all.forEach((v, i) => expect(v, `${part.key} ${all}`).toBeLessThan(paper[i] + 2 * (t + 1.5)));
        }
    }
});

it('36018006 writes the measured deviations for the report', () => {
    const rows = Object.entries(report);
    expect(rows.length).toBe(reference.samples.length * 4 + 4);
    const max = (layer: string) => Math.max(...rows.map(([, e]) => e[layer] ?? 0));
    console.log('36018006 cover max mm', JSON.stringify({ cut: max('cut'), crease: max('crease'), bleed: max('bleed') }));
    if (process.env.VSLOT_REPORT) console.log(JSON.stringify(report));
});
