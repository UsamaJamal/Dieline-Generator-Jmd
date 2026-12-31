import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { catalogueMeasurement } from './catalogueMeasurements';
import { flapFields } from './flaps';
import { bounds } from './geometry';
import { rigidThicknessRange } from './rigidOuter';
import { svgPathToPolylines } from './svgPath';
import { extractPart, generateDieline, newBoxParams } from './index';

const seed: BoxParams = {
    style: 'rigid-half-center-open', length: 130, width: 100, depth: 45, thickness: 2,
    unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15 },
};
const fresh = newBoxParams(catalogueMeasurement(seed, 'luxury-jewelry-gift-box')!.params);
const sheet = generateDieline(fresh);

// The seven DXF sheets, bottom to top, with their cut bounds there.
const SHEETS = [
    { part: 'base', minY: 63, maxY: 289.5, width: 256.5, height: 226.5 },
    { part: 'lid', minY: 379.5, maxY: 617.1, width: 407.1, height: 237.6 },
    // The DXF names no sheet; Pacdora's editor lists the right paper after the left one, the DXF before it.
    { part: 'connect-right', minY: 707.1, maxY: 812.7, width: 33.4, height: 105.6 },
    { part: 'connect-left', minY: 902.7, maxY: 1008.3, width: 33.4, height: 105.6 },
    { part: 'base-board', minY: 1098.3, maxY: 1288.3, width: 220, height: 190 },
    { part: 'lid-board', minY: 1378.3, maxY: 1618.8, width: 232.2, height: 240.5 },
    { part: 'bottom-board', minY: 1708.8, maxY: 1813.9, width: 131.4, height: 105.1 },
] as const;

type Pt = { x: number; y: number };
function dxfEntities() {
    const text = readFileSync(new URL('../../fixtures/dielines/luxury-jewelry-gift-box-36208001-130x100x45-board-2mm-reference.dxf', import.meta.url), 'utf8');
    const lines = text.split(/\r?\n/);
    type Ent = { type: string; layer: string; v: Record<string, number[]> };
    const ents: Ent[] = [];
    let inEntities = false;
    let cur: Ent | null = null;
    for (let i = 0; i + 1 < lines.length; i += 2) {
        const code = lines[i].trim();
        const value = lines[i + 1].trim();
        if (code === '2' && value === 'ENTITIES') inEntities = true;
        if (!inEntities) continue;
        if (code === '0') {
            if (value === 'ENDSEC') break;
            cur = { type: value, layer: '', v: {} };
            ents.push(cur);
            continue;
        }
        if (!cur) continue;
        if (code === '8') cur.layer = value;
        else (cur.v[code] ??= []).push(Number(value));
    }
    return ents;
}

const distToSeg = (p: Pt, a: Pt, b: Pt) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
const distToPaths = (p: Pt, paths: { pts: Pt[]; closed?: boolean }[]) =>
    Math.min(...paths.flatMap(({ pts, closed }) => [...pts.slice(1).map((b, i) => distToSeg(p, pts[i], b)),
        ...(closed && pts.length > 2 ? [distToSeg(p, pts[pts.length - 1], pts[0])] : [])]));

it('36208001 catalogue preset opens at the DXF default on wrap paper, Manufacture sizes exact', () => {
    const measured = catalogueMeasurement(seed, 'luxury-jewelry-gift-box')!;
    expect(measured.material).toBe('wrap-paper');
    expect(measured.params.rigidCoreProfile).toBe(36208001);
    expect(sheet.parts).toEqual(['base', 'lid', 'connect-left', 'connect-right', 'base-board', 'lid-board', 'bottom-board']);
    for (const s of SHEETS) {
        const part = extractPart(sheet, s.part);
        expect(part.overallSize.width, s.part).toBeCloseTo(s.width, 2);
        expect(part.overallSize.height, s.part).toBeCloseTo(s.height, 2);
    }
    // Pacdora info at the default: inner 126 x 96 x 43, Manufacture
    // 130 x 100 x 45, outer 134.3 x 104.3 x 49.3.
    expect(sheet.sizes?.inner).toEqual({ length: 126, width: 96, depth: 43 });
    expect(sheet.sizes?.knife).toEqual({ length: 130, width: 100, depth: 45 });
    expect(sheet.sizes?.outer).toEqual({ length: 134.3, width: 104.3, depth: 49.3 });
    expect(rigidThicknessRange(fresh)).toEqual({ min: 0.5, max: 4 });
    expect(sheet.chipboard?.map((c) => [c.part, c.width, c.height, c.quantity])).toEqual([
        ['base-board', 220, 190, 1],
        ['lid-board', 116.1, 240.5, 2],
        ['bottom-board', 131.4, 105.1, 1],
    ]);
});

it('36208001 generator matches the DXF cut, crease and bleed point by point per sheet', { timeout: 120_000 }, () => {
    const ents = dxfEntities();
    expect(ents).toHaveLength(408); // 376 LINE + 32 ARC
    let checked = 0;
    for (const s of SHEETS) {
        const part = extractPart(sheet, s.part);
        const paths = {
            cuts: svgPathToPolylines(part.cutPath, { precise: true }),
            folds: part.creasePaths.flatMap((d) => svgPathToPolylines(d, { precise: true })),
            bleeds: part.bleedPath ? svgPathToPolylines(part.bleedPath, { precise: true }) : [],
        };
        const map = (x: number, y: number): Pt => ({ x: x - 30, y: s.maxY - y });
        const mine: Record<string, Pt[]> = { cuts: [], folds: [], bleeds: [] };
        for (const e of ents) {
            const ys = e.v['20'] ?? [];
            if (!ys.length) continue;
            const midY = ys.reduce((a, b) => a + b, 0) / ys.length;
            if (midY < s.minY - 10 || midY > s.maxY + 10) continue;
            const target = paths[e.layer as keyof typeof paths];
            if (!target?.length) throw new Error(`${s.part} has no ${e.layer} path for a DXF entity`);
            const samples: Pt[] = [];
            if (e.type === 'LINE') {
                const a = map(e.v['10'][0], e.v['20'][0]);
                const b = map(e.v['11'][0], e.v['21'][0]);
                // The DXF carries one zero-length fold entity on the lid board.
                if (Math.hypot(a.x - b.x, a.y - b.y) < 0.01) continue;
                samples.push(a, b, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
            } else if (e.type === 'ARC') {
                const [cx, cy, r] = [e.v['10'][0], e.v['20'][0], e.v['40'][0]];
                let [a0, a1] = [e.v['50'][0], e.v['51'][0]];
                if (a1 < a0) a1 += 360;
                for (let i = 0; i <= 8; i++) {
                    const rad = ((a0 + (a1 - a0) * i / 8) * Math.PI) / 180;
                    samples.push(map(cx + r * Math.cos(rad), cy + r * Math.sin(rad)));
                }
            }
            for (const p of samples) {
                expect(distToPaths(p, target), `${s.part} ${e.layer} ${JSON.stringify(p)}`).toBeLessThan(0.06);
                checked++;
            }
            mine[e.layer].push(...samples);
        }
        for (const layer of ['cuts', 'folds', 'bleeds'] as const) {
            if (!mine[layer].length) continue;
            for (const path of paths[layer]) {
                for (const p of path.pts) {
                    const near = Math.min(...mine[layer].map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
                    expect(near, `${s.part} ${layer} extra vertex ${JSON.stringify(p)}`).toBeLessThan(2.5);
                }
            }
        }
        if (s.part.endsWith('-board')) expect(part.bleedPath).toBe('');
        else {
            const bleed = bounds(svgPathToPolylines(part.bleedPath, { precise: true }).map((p) => p.pts));
            expect(bleed.minX, s.part).toBeCloseTo(-3, 2);
            expect(bleed.width, s.part).toBeCloseTo(s.width + 6, 2);
        }
    }
    expect(checked).toBeGreaterThan(1200);
});

it('36208001 placement, labels and combined green bleed: one DXF outline per wrap sheet, none round boards', () => {
    const at = (part: string) => bounds(sheet.panels.filter((p) => p.part === part).map((p) => p.polygon));
    expect(at('base-board').minX).toBeLessThan(at('base').minX);
    expect(at('base').maxY).toBeLessThan(at('lid-board').minY);
    expect(at('lid-board').minX).toBeLessThan(at('lid').minX);
    expect(at('lid').maxY).toBeLessThan(at('bottom-board').minY);
    expect(at('bottom-board').minX).toBeLessThan(at('connect-left').minX);
    expect(at('connect-left').minX).toBeLessThan(at('connect-right').minX);
    expect(sheet.sheetLabels?.map((l) => l.text)).toEqual([
        'Hard board paper of interior box', 'Wrapping paper of interior box',
        'Hard board paper of exterior box', 'Outside - Wrapping paper of exterior box',
        'Bottom hard board of exterior box', 'Left - Connection paper', 'Right - Connection paper',
    ]);
    const bleeds = svgPathToPolylines(sheet.bleedPath, { precise: true });
    expect(bleeds).toHaveLength(4);
    const lidBleed = bleeds.map((p) => bounds([p.pts])).find((b) => Math.abs(b.width - (407.1 + 6)) < 0.01)!;
    expect(lidBleed.height).toBeCloseTo(237.6 + 6, 2);
});

it('36208001 thickness editable har value geometry badalti hai; sizes finite small/large/odd', { timeout: 120_000 }, () => {
    const widths = new Set<number>();
    for (const t of [0.5, 1, 1.5, 2, 2.5, 3, 4]) {
        const result = generateDieline({ ...fresh, thickness: t, rigid: { boardThickness: t, turnIn: 15 } });
        const lid = extractPart(result, 'lid');
        widths.add(Math.round(lid.overallSize.width * 100));
        expect(result.sizes?.inner).toEqual({ length: 130 - 2 * t, width: 100 - 2 * t, depth: 45 - t });
        expect(result.sizes?.outer?.length).toBeCloseTo(130.3 + 2 * t, 2);
        for (const p of result.panels) for (const q of p.polygon) {
            expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
        }
    }
    expect(widths.size).toBe(7);
    for (const [length, width, depth] of [[60, 50, 25], [260, 200, 90], [131, 97, 43.5], [80, 140, 30]] as const) {
        const result = generateDieline({ ...fresh, length, width, depth });
        expect(result.panels.length).toBe(sheet.panels.length);
        for (const p of result.panels) for (const q of p.polygon) {
            expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
        }
        expect(extractPart(result, 'base-board').overallSize.width).toBeCloseTo(length + 2 * depth, 2);
    }
    // Flap Details fields exist and change the geometry.
    const fields = flapFields(fresh);
    expect(fields.giftTurnIn.value).toBe(15);
    expect(fields.giftEar.value).toBe(15);
    expect(fields.glue.value).toBe(15);
    expect(fields.bleed.value).toBe(3);
    const flapped = generateDieline({ ...fresh, flapSizes: { standard: true, giftTurnIn: 20 } });
    expect(extractPart(flapped, 'base').overallSize.height).toBeCloseTo(226.5 + 10, 2);
    expect(flapMarks(sheet, fresh, 'outside', null).length).toBeGreaterThan(0);
    expect(pickBasicDimensions(sheet, 'outside', fresh).length).toBeGreaterThan(0);
});

it('36208001 3D open/mid/close grounded, closed doors meet at centre', { timeout: 120_000 }, () => {
    for (const p of [0, 0.5, 1]) {
        const pieces = buildAssembly('rigid-half-center-open', sheet, p, 2);
        expect(pieces.map((piece) => piece.key)).toEqual(expect.arrayContaining(['base', 'lid', 'connect-left', 'connect-right']));
        for (const piece of pieces) {
            const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
            expect(Number.isFinite(b.min.y + piece.position[1])).toBe(true);
            expect(b.min.y + piece.position[1], `${piece.key} p=${p}`).toBeGreaterThan(-2.5);
        }
    }
    const closed = buildAssembly('rigid-half-center-open', sheet, 1, 2);
    const lid = closed.find((piece) => piece.key === 'lid')!;
    const b = foldedBounds(lid.result.panels, lid.fold, lid.orientation);
    // Closed cover footprint/height near Pacdora outer 134.3 x 104.3 x 49.3
    // (wrap panels only, so a board or so inside the outer reading).
    expect(b.max.x - b.min.x).toBeGreaterThan(130);
    expect(b.max.x - b.min.x).toBeLessThan(140);
    expect(b.max.z - b.min.z).toBeGreaterThan(100);
    expect(b.max.z - b.min.z).toBeLessThan(110);
    expect(b.max.y + lid.position[1]).toBeGreaterThan(45);
    expect(b.max.y + lid.position[1]).toBeLessThan(53);
    expect(lid.seam).toBeDefined();
});

it('36208001 exports SVG, DXF and PDF per part and combined', { timeout: 120_000 }, async () => {
    const svg = dielineToSvg(sheet, { params: fresh });
    expect(svg).toContain('Crease');
    const dxf = dielineToDxf(sheet);
    expect(dxf).toContain('CUT');
    expect(dxf).toContain('FOLD');
    expect(dxf).toContain('BLEED');
    for (const s of SHEETS) {
        const partDxf = dielineToDxf(extractPart(sheet, s.part));
        expect(partDxf, s.part).toContain('CUT');
        if (!s.part.endsWith('-board')) expect(partDxf, s.part).toContain('BLEED');
    }
    const bytes = await buildPrintPdf([{ name: 'Outside', result: sheet, artwork: null }], { title: 'Luxury jewelry gift box', params: fresh });
    expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
});
