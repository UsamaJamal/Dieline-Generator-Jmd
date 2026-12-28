import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { boxMaxThickness, boxStock } from '../three/boxStock';
import { foldShape, foldedBounds } from '../three/foldShape';
import { thicknessRange, withMaterialBoard } from '../three/materials';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, flapFields, generateDieline, newBoxParams, panelLetters, resolveFlaps } from './index';
import { sheetBoxes } from './result';
import { doubleEarsLidBasePanels } from './styles/double-ears-lid-base';
import { svgPathToPolylines } from './svgPath';

// Pacdora 161013 boxes with lid, double ears. Evidence: DXFs downloaded 2026-12-24
// at defaults (202.6 x 201.6 x 40.6 mm Manufacture): 350g white t=0.5, cut bounds
// 841 x 416, bleed 3; at 0.6x (121.56 x 120.96 x 24.36, cut 529 x 260.4) and
// 1.5x (303.9 x 302.4 x 60.9, cut 1206 x 598), same stock; and signed-in
// N-flute, cut bounds 839.8 x 415.4, bleed 5,
// whose returns (D-0.8), ear-hinge insets (0.8/1.6) and slit arcs (r0.8) show the
// board is 0.8 mm - only N + Custom corrugated are enabled live, F/E/B/C/BE/A and
// multiwall greyed, so 0.8 is the box maximum; insets step by t. Checklist
// re-run 2026-12-28 (local, no live Pacdora this round): every category/grade,
// custom min/mid/max, greyed list, DXF cut/crease/bleed edge to edge on all
// four fixtures, two-piece placement/labels/bleed outlines/panel letters,
// L/W/H odd-value sweep, 3D open/mid/close. Still unverified: paper grade
// calipers and enabled state beyond white-350g, custom starts, flap Details
// bounds, inner/outer readouts, sheet-label wording/position on Pacdora,
// non-proportional size and size-by-stock combos (sweep below is local
// consistency, not Pacdora evidence), 3D staging fractions and texture.
const slug = 'boxes-with-lid-double-ears';
const seed: BoxParams = { style: 'double-ears-lid-base', length: 202.6, width: 201.6, depth: 40.6, thickness: 0.5, unit: 'mm', construction: 'folding' };
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const sheet = generateDieline(drawingForMaterial(fresh, 'white-350g'));
const nParams = withMaterialBoard(fresh, 'corrugated-n');
const nSheet = generateDieline(drawingForMaterial(nParams, 'corrugated-n'));

type Pt = { x: number; y: number };
/** DXF sheet -> generator sheet (y up onto y down): paper cut x 30..871, y 63..479. */
const paperMap = (x: number, y: number): Pt => ({ x: x - 30, y: 479 - y });
/** N cut x 30..869.8, y 65..480.4 onto 839.8 x 415.4. */
const nMap = (x: number, y: number): Pt => ({ x: x - 30, y: 480.4 - y });

function dxfEntities(file: string) {
    const text = readFileSync(new URL(`../../fixtures/dielines/${file}`, import.meta.url), 'utf8');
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

/** Sampled points of one DXF entity, in generator coordinates. */
function entPoints(e: ReturnType<typeof dxfEntities>[number], map: (x: number, y: number) => Pt): Pt[] {
    if (e.type === 'LINE') {
        const a = map(e.v['10'][0], e.v['20'][0]);
        const b = map(e.v['11'][0], e.v['21'][0]);
        return [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b];
    }
    if (e.type === 'ARC') {
        const [cx, cy, r] = [e.v['10'][0], e.v['20'][0], e.v['40'][0]];
        let [a0, a1] = [e.v['50'][0], e.v['51'][0]];
        if (a1 < a0) a1 += 360;
        return Array.from({ length: 13 }, (_, i) => {
            const a = ((a0 + ((a1 - a0) * i) / 12) * Math.PI) / 180;
            return map(cx + r * Math.cos(a), cy + r * Math.sin(a));
        });
    }
    if (e.type === 'SPLINE') {
        // Pacdora's bleed curves: degree-2 splines, three control points,
        // knots 0,0,0,1,1,1 - a quadratic Bezier, sampled exactly.
        const p = [0, 1, 2].map((i) => map(e.v['10'][i], e.v['20'][i]));
        return Array.from({ length: 13 }, (_, i) => {
            const t = i / 12;
            return {
                x: (1 - t) ** 2 * p[0].x + 2 * t * (1 - t) * p[1].x + t * t * p[2].x,
                y: (1 - t) ** 2 * p[0].y + 2 * t * (1 - t) * p[1].y + t * t * p[2].y,
            };
        });
    }
    return [];
}

const distToSeg = (p: Pt, a: Pt, b: Pt) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};
type Seg = [Pt, Pt];
const segsOf = (paths: { pts: Pt[]; closed?: boolean }[]): Seg[] =>
    paths.flatMap(({ pts, closed }) => [
        ...pts.slice(1).map((b, i): Seg => [pts[i], b]),
        ...(closed && pts.length > 2 ? [[pts[pts.length - 1], pts[0]] as Seg] : []),
    ]);
const distToSegs = (p: Pt, segs: Seg[]) => Math.min(...segs.map(([a, b]) => distToSeg(p, a, b)));

/** Worst cut/crease/bleed distances (mm) between a generated sheet and a DXF fixture, both ways. */
function dxfDiffs(result: typeof sheet, file: string, map: (x: number, y: number) => Pt) {
    const ents = dxfEntities(file);
    const cutPaths = svgPathToPolylines(result.cutPath, { precise: true });
    const creasePaths = result.creasePaths.flatMap((d) => svgPathToPolylines(d, { precise: true }));
    const bleedPaths = svgPathToPolylines(result.bleedPath, { precise: true });
    const [cutSegs, creaseSegs, bleedSegs] = [cutPaths, creasePaths, bleedPaths].map(segsOf);
    let worstCut = 0;
    let worstCrease = 0;
    let worstBleed = 0;
    for (const e of ents) {
        if (e.layer === 'cuts') for (const p of entPoints(e, map)) worstCut = Math.max(worstCut, distToSegs(p, cutSegs));
        // The DXF also carries a zero-length marker fold in the gap between the pieces.
        if (e.layer === 'folds' && e.type === 'LINE' && Math.hypot(e.v['11'][0] - e.v['10'][0], e.v['21'][0] - e.v['20'][0]) > 0.01)
            for (const p of entPoints(e, map)) worstCrease = Math.max(worstCrease, distToSegs(p, creaseSegs));
        if (e.layer === 'bleeds') for (const p of entPoints(e, map)) worstBleed = Math.max(worstBleed, distToSegs(p, bleedSegs));
    }
    const dxfSegs = (layer: string) => segsOf(ents.filter((e) => e.layer === layer).map((e) => ({ pts: entPoints(e, map) })));
    const [dxfCut, dxfFold, dxfBleed] = [dxfSegs('cuts'), dxfSegs('folds'), dxfSegs('bleeds')];
    let worstBack = 0;
    for (const path of cutPaths) for (const p of path.pts) worstBack = Math.max(worstBack, distToSegs(p, dxfCut));
    let worstFoldBack = 0;
    for (const path of creasePaths) for (const p of path.pts) worstFoldBack = Math.max(worstFoldBack, distToSegs(p, dxfFold));
    let worstBleedBack = 0;
    for (const path of bleedPaths) for (const p of path.pts) worstBleedBack = Math.max(worstBleedBack, distToSegs(p, dxfBleed));
    const bleed = bleedPaths.flatMap((p) => p.pts);
    return {
        worstCut, worstCrease, worstBack, worstFoldBack, worstBleed, worstBleedBack,
        bleedPathCount: bleedPaths.length,
        bleedWidth: Math.max(...bleed.map((p) => p.x)) - Math.min(...bleed.map((p) => p.x)),
        bleedHeight: Math.max(...bleed.map((p) => p.y)) - Math.min(...bleed.map((p) => p.y)),
    };
}

describe('161013 double ears lid', () => {
    it('preset is Manufacture 202.6 x 201.6 x 40.6 on white-350g', () => {
        expect(fresh).toMatchObject({ length: 202.6, width: 201.6, depth: 40.6, thickness: 0.5, measuredPaperPreset: true });
        expect(isManufactureTemplate(fresh, 'white-350g')).toBe(true);
        expect(sheet.overallSize.width).toBeCloseTo(841, 2);
        expect(sheet.overallSize.height).toBeCloseTo(416, 2);
        expect(sheet.bleed).toBe(3);
        expect(sheet.parts).toEqual(['base', 'lid']);
        expect(sheet.panels).toHaveLength(42);
    });

    it('generator matches the paper DXF fixture point by point, cut, crease and bleed, both ways', { timeout: 120_000 }, () => {
        const d = dxfDiffs(sheet, 'double-ears-161013-202.6x201.6x40.6-white-350g-0.5mm-reference.dxf', paperMap);
        expect(d.worstCut).toBeLessThan(0.05);
        expect(d.worstCrease).toBeLessThan(0.05);
        expect(d.worstBack).toBeLessThan(0.05);
        expect(d.worstFoldBack).toBeLessThan(0.05);
        // Bleed edge to edge too (LINE + quadratic SPLINE entities): one green
        // outline per piece, 3 mm round the cut. Pacdora's spline is itself an
        // approximation of the offset arc, so bleed tolerance is 0.07, not 0.05
        // (measured 0.04 DXF->ours, 0.06 ours->DXF at the ear corners).
        expect(d.bleedPathCount).toBe(2);
        expect(d.worstBleed).toBeLessThan(0.07);
        expect(d.worstBleedBack).toBeLessThan(0.07);
        // Bleed bounds: DXF bleeds span 847 x 422, 3 mm round the cut.
        expect(d.bleedWidth).toBeCloseTo(847, 0);
        expect(d.bleedHeight).toBeCloseTo(422, 0);
    });

    it('parametric at 0.6x and 1.5x: ears, lid, fold-in, spacing, crease and bleed match the DXFs', { timeout: 300_000 }, () => {
        // size, cut bounds, base/lid ears, fold-in tip, lid depth, fixture, DXF y-flip top
        const cases = [
            { size: [121.56, 120.96, 24.36], cut: [529, 260.4], ears: [40, 42], tip: 15, lidDepth: 26.36, bleed: [535, 266.4],
              file: 'double-ears-161013-121.56x120.96x24.36-white-350g-0.5mm-reference.dxf', top: 323.4, bleedTol: 0.04 },
            { size: [202.6, 201.6, 40.6], cut: [841, 416], ears: [67, 69], tip: 20, lidDepth: 42.6, bleed: [847, 422],
              file: 'double-ears-161013-202.6x201.6x40.6-white-350g-0.5mm-reference.dxf', top: 479, bleedTol: 0.07 },
            { size: [303.9, 302.4, 60.9], cut: [1206, 598], ears: [101, 102], tip: 20, lidDepth: 62.9, bleed: [1212, 604],
              file: 'double-ears-161013-303.9x302.4x60.9-white-350g-0.5mm-reference.dxf', top: 661, bleedTol: 0.13 },
        ] as const;
        for (const c of cases) {
            const params = { ...fresh, length: c.size[0], width: c.size[1], depth: c.size[2] };
            const result = generateDieline(params);
            const f = resolveFlaps(params);
            // Formulas: ear round(W/3), lid ear round((W+5)/3), lid depth D+2, returns one
            // board short, fold-in min(20, round(min(L,W)/8)), spacing 20, bleed 3.
            expect(f.cornerFlap, `${c.size}`).toBe(c.ears[0]);
            expect(f.lidCornerFlap).toBe(c.ears[1]);
            expect(f.tab).toBe(c.tip);
            expect(f.lidTab).toBe(c.tip);
            expect(f.lidDepth).toBeCloseTo(c.lidDepth, 2);
            expect(f.innerWall).toBeCloseTo(c.size[2] - 0.5, 2);
            expect(f.lidInnerWall).toBeCloseTo(c.lidDepth - 0.5, 2);
            expect(f.partGap).toBe(20);
            expect(f.bleed).toBe(3);
            expect(result.overallSize.width).toBeCloseTo(c.cut[0], 2);
            expect(result.overallSize.height).toBeCloseTo(c.cut[1], 2);
            expect(result.bleed).toBe(3);
            // Editor min/max contain every default at every measured size.
            const fields = flapFields(params);
            for (const key of ['cornerFlap', 'lidCornerFlap', 'innerWall', 'lidDepth', 'lidInnerWall', 'tab', 'lidTab', 'partGap', 'bleed'] as const) {
                expect(fields[key].min, `${c.size} ${key} min`).toBeLessThanOrEqual(fields[key].value);
                expect(fields[key].max, `${c.size} ${key} max`).toBeGreaterThanOrEqual(fields[key].value);
            }
            // Cut and crease point by point, both ways (covers ear radius
            // r3/r4, r6, r9, the fixed 3 mm ear offset and every fold line).
            const d = dxfDiffs(result, c.file, (x, y) => ({ x: x - 30, y: c.top - y }));
            expect(d.worstCut, `${c.size} cut`).toBeLessThan(0.05);
            expect(d.worstCrease, `${c.size} crease`).toBeLessThan(0.05);
            expect(d.worstBack, `${c.size} cut back`).toBeLessThan(0.05);
            expect(d.worstFoldBack, `${c.size} crease back`).toBeLessThan(0.05);
            // Bleed spline approximation grows with the ear radius (0.03 at
            // 0.6x, 0.06/0.12 at 1.5x); two outlines, one per piece.
            expect(d.bleedPathCount, `${c.size} bleed outlines`).toBe(2);
            expect(d.worstBleed, `${c.size} bleed`).toBeLessThan(c.bleedTol);
            expect(d.worstBleedBack, `${c.size} bleed back`).toBeLessThan(c.bleedTol);
            expect(d.bleedWidth).toBeCloseTo(c.bleed[0], 0);
            expect(d.bleedHeight).toBeCloseTo(c.bleed[1], 0);
        }
    });

    it('N-flute is 0.8 mm board: overall 839.8 x 415.4, bleed 5, matches the signed-in DXF', { timeout: 120_000 }, () => {
        // Selecting N sets 0.8 mm (the DXF insets), not the generic 1 mm caliper.
        expect(catalogueCaliper(fresh, 'corrugated-n', 1)).toBe(0.8);
        expect(catalogueCaliper(fresh, 'corrugated-custom', null)).toBe(0.8);
        expect(nParams.thickness).toBe(0.8);
        expect(boxMaxThickness(fresh)).toBe(0.8);
        expect(thicknessRange(fresh, 'corrugated-n')).toEqual({ min: 0.8, max: 0.8, fixed: false });
        expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: 0.8, max: 0.8, fixed: false });
        expect(nSheet.overallSize.width).toBeCloseTo(839.8, 2);
        expect(nSheet.overallSize.height).toBeCloseTo(415.4, 2);
        expect(nSheet.bleed).toBe(5);
        const d = dxfDiffs(nSheet, 'double-ears-161013-202.6x201.6x40.6-corrugated-n-0.8mm-reference.dxf', nMap);
        expect(d.worstCut).toBeLessThan(0.05);
        expect(d.worstCrease).toBeLessThan(0.05);
        expect(d.worstBack).toBeLessThan(0.05);
        expect(d.worstFoldBack).toBeLessThan(0.05);
        // Bleed edge to edge at N too: two outlines, 5 mm round the cut
        // (measured 0.05 DXF->ours, 0.04 ours->DXF, spline approximation).
        expect(d.bleedPathCount).toBe(2);
        expect(d.worstBleed).toBeLessThan(0.06);
        expect(d.worstBleedBack).toBeLessThan(0.06);
        // Bleed bounds: DXF bleeds span 849.8 x 425.4, 5 mm round the cut.
        expect(d.bleedWidth).toBeCloseTo(849.8, 0);
        expect(d.bleedHeight).toBeCloseTo(425.4, 0);
        // Edge to edge at N: ears 67/69, lid height 42.6, returns D-0.8 / 42.6-0.8,
        // tips 20, base-to-lid spacing 20 (all read off the DXF folds above).
        const span = (id: string, axis: 'x' | 'y') => {
            const pts = nSheet.panels.find((q) => q.id === id)!.polygon.map((q) => q[axis]);
            return Math.max(...pts) - Math.min(...pts);
        };
        expect(span('base-ear-back-left', 'x')).toBeCloseTo(67, 2);
        expect(span('lid-ear-back-left', 'x')).toBeCloseTo(69, 2);
        expect(span('lid-wall-back', 'y')).toBeCloseTo(42.6, 2);
        expect(span('base-return-back', 'y')).toBeCloseTo(39.8, 2);
        expect(span('lid-return-back', 'y')).toBeCloseTo(41.8, 2);
        expect(span('base-tip-back', 'y')).toBeCloseTo(20, 2);
        expect(span('lid-tip-back', 'y')).toBeCloseTo(20, 2);
        const baseMaxX = Math.max(...nSheet.panels.filter((q) => q.part === 'base').flatMap((q) => q.polygon.map((r) => r.x)));
        const lidMinX = Math.min(...nSheet.panels.filter((q) => q.part === 'lid').flatMap((q) => q.polygon.map((r) => r.x)));
        expect(lidMinX - baseMaxX).toBeCloseTo(20, 2);
    });

    it('every grade and edited thickness regenerates; only N + Custom corrugated enabled', { timeout: 300_000 }, () => {
        // Sheet = 843-4t wide, 417-2t tall under the t-stepped inset model
        // (measured at t=0.5 paper and t=0.8 N; 0.8 is the thickest board).
        for (const t of [0.14, 0.2, 0.26, 0.27, 0.32, 0.33, 0.35, 0.42, 0.46, 0.5, 0.55, 0.8]) {
            const result = generateDieline({ ...fresh, thickness: t });
            expect(result.overallSize.width, `t=${t}`).toBeCloseTo(843 - 4 * t, 1);
            expect(result.overallSize.height, `t=${t}`).toBeCloseTo(417 - 2 * t, 1);
        }
        // Bleed keys off the stock: paper stays 3 even at 0.8 mm custom.
        const paper = generateDieline(drawingForMaterial({ ...fresh, thickness: 0.8 }, 'white-custom'));
        expect(paper.bleed).toBe(3);
        expect(paper.overallSize.width).toBeCloseTo(839.8, 2);
        // Custom paper thickness stays editable inside its range.
        expect(thicknessRange(fresh, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        // Live greyed sweep 2026-12-24: corrugated N + Custom on, every other
        // flute and multiwall grade shown greyed, none selectable.
        expect(boxStock(fresh, 'corrugated-n')).toBe('on');
        expect(boxStock(fresh, 'corrugated-custom')).toBe('on');
        for (const f of ['f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'])
            expect(boxStock(fresh, `corrugated-${f}`), f).toBe('greyed');
        const groups = pickerMaterialGroups(fresh);
        const corrugated = groups.find((g) => g.group === 'Corrugated Board')!;
        expect(corrugated.items.filter((i) => !i.disabled).map((i) => i.value).sort())
            .toEqual(['corrugated-custom', 'corrugated-n']);
        for (const f of ['f', 'e', 'b', 'c', 'be', 'a'])
            expect(corrugated.items.find((i) => i.value === `corrugated-${f}`)?.disabled, f).toBe(true);
        expect(corrugated.items.some((i) => i.disabled && /^corrugated-(bb|bc|ab)$/.test(i.value))).toBe(true);
    });

    it('exports SVG, DXF and PDF with cut/crease/bleed layers, per part too', { timeout: 120_000 }, async () => {
        const svg = dielineToSvg(sheet, { params: fresh });
        expect(svg).toContain(sheet.cutPath);
        expect(svg).toContain('Crease');
        expect(sheet.creasePaths.length).toBeGreaterThan(30);
        const dxf = dielineToDxf(sheet);
        expect(dxf).toContain('CUT');
        expect(dxf).toContain('FOLD');
        expect(dxf).toContain('BLEED');
        for (const part of ['base', 'lid']) {
            expect(dielineToDxf(extractPart(sheet, part))).toContain('CUT');
        }
        const bytes = await buildPrintPdf([{ name: 'Outside', result: sheet, artwork: null }], { title: 'Double ears lid', params: fresh });
        expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
        expect(new TextDecoder('latin1').decode(bytes)).toContain('/Separation /Crease');
    });

    it('3D folds open to closed: ears wrap the side walls, lid wraps the base', { timeout: 120_000 }, () => {
        for (const p of [0, 0.5, 1]) {
            const pieces = buildAssembly('double-ears-lid-base', sheet, p, 0.5);
            expect(pieces.map((q) => q.key)).toEqual(['base', 'lid']);
            for (const piece of pieces) {
                const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                expect(Number.isFinite(b.min.x + b.max.y + b.min.z)).toBe(true);
            }
        }
        // Folded base alone: walls up to D, ears lying along the side wall planes.
        const base = extractPart(sheet, 'base');
        const shape = foldShape(base.panels, 1);
        const wallEar = base.panels.find((q) => q.id === 'base-ear-back-left')!;
        const earPts = wallEar.polygon.map((q) => shape.place(wallEar.id, q).point);
        const xs = earPts.map((v) => v.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(2); // one vertical plane
        expect(Math.abs(xs[0])).toBeGreaterThan(202.6 / 2 - 2);
        expect(Math.abs(xs[0])).toBeLessThan(202.6 / 2 + 2);
        const bounds3d = foldedBounds(base.panels, 1);
        expect(bounds3d.max.y - bounds3d.min.y).toBeCloseTo(40.6, 0);
        // Closed assembly: lid top over the base rim, lid rim down at the table.
        const pieces = buildAssembly('double-ears-lid-base', sheet, 1, 0.5);
        const lid = pieces.find((q) => q.key === 'lid')!;
        const lidBounds = foldedBounds(lid.result.panels, lid.fold, lid.orientation);
        expect(lid.position[1] + lidBounds.max.y).toBeGreaterThan(40.6);
        expect(lid.position[1] + lidBounds.min.y).toBeLessThan(3);
        // Same assembly on N board (0.8 mm): open, half and closed all finite,
        // base walls still D tall, closed lid wraps it with rim at the table.
        for (const p of [0, 0.5, 1]) {
            const nPieces = buildAssembly('double-ears-lid-base', nSheet, p, 0.8);
            expect(nPieces.map((q) => q.key)).toEqual(['base', 'lid']);
            for (const piece of nPieces) {
                const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                expect(Number.isFinite(b.min.x + b.max.y + b.min.z)).toBe(true);
            }
        }
        const nBase = foldedBounds(extractPart(nSheet, 'base').panels, 1);
        // Folded bounds include the board: wall depth D plus one thickness.
        expect(nBase.max.y - nBase.min.y).toBeCloseTo(40.6 + 0.8, 1);
        const nLid = buildAssembly('double-ears-lid-base', nSheet, 1, 0.8).find((q) => q.key === 'lid')!;
        const nLidBounds = foldedBounds(nLid.result.panels, nLid.fold, nLid.orientation);
        expect(nLid.position[1] + nLidBounds.max.y).toBeGreaterThan(40.6);
        expect(nLid.position[1] + nLidBounds.min.y).toBeLessThan(3);
        // Lid footprint clears the base footprint on both axes when closed.
        expect(nLidBounds.max.x - nLidBounds.min.x).toBeGreaterThan(nBase.max.x - nBase.min.x);
        expect(nLidBounds.max.z - nLidBounds.min.z).toBeGreaterThan(nBase.max.z - nBase.min.z);
    });

    it('custom size and flap edits regenerate', { timeout: 300_000 }, () => {
        const bigger = generateDieline({ ...fresh, length: 300, width: 200, depth: 60 });
        expect(bigger.overallSize.width).toBeGreaterThan(sheet.overallSize.width);
        const ears = generateDieline({ ...fresh, flapSizes: { standard: true, cornerFlap: 40, lidCornerFlap: 42 } });
        const ear = ears.panels.find((q) => q.id === 'base-ear-back-left')!;
        const xs = ear.polygon.map((q) => q.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(40, 0);
    });

    it('every category and grade: picker state, caliper, overall and bleed regenerate', () => {
        // Picker exactly as Pacdora shows it (corrugated sweep verified live
        // 2026-12-24; paper categories on, calipers library-generic and
        // unverified for this template beyond white-350g t0.5 / N t0.8).
        const groups = pickerMaterialGroups(fresh);
        const byGroup = Object.fromEntries(groups.map((g) => [g.group, g.items]));
        expect(byGroup['White Paperboard'].map((i) => [i.value, i.disabled])).toEqual([
            ['white-210g', false], ['white-250g', false], ['white-300g', false],
            ['white-350g', false], ['white-400g', false], ['white-custom', false],
        ]);
        expect(byGroup['Kraft Paperboard'].map((i) => [i.value, i.disabled])).toEqual([
            ['kraft-120g', false], ['kraft-190g', false], ['kraft-250g', false],
            ['kraft-350g', false], ['kraft-custom', false],
        ]);
        expect(byGroup['Art Paper'].map((i) => [i.value, i.disabled])).toEqual([
            ['art-200g', false], ['art-350g', false], ['art-custom', false],
        ]);
        // Corrugated: N + Custom on, every other flute and multiwall grade
        // shown greyed, none selectable, none hidden.
        expect(byGroup['Corrugated Board'].filter((i) => !i.disabled).map((i) => i.value))
            .toEqual(['corrugated-n', 'corrugated-custom']);
        expect(byGroup['Corrugated Board'].filter((i) => i.disabled).map((i) => i.value)).toEqual([
            'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be',
            'corrugated-a', 'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac',
            'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa',
            'corrugated-aca', 'corrugated-aaa',
        ]);
        // Every enabled grade: selecting it sets its caliper and the sheet
        // regenerates to 843-4t x 417-2t (the t-stepped inset model measured
        // at t0.5 paper / t0.8 N), bleed 3 paper. Panel bounds are the
        // overall size (tied to generateDieline at defaults and N above).
        const panelBounds = (params: BoxParams) => {
            const panels = doubleEarsLidBasePanels(params);
            const xs = panels.flatMap((q) => q.polygon.map((z) => z.x));
            const ys = panels.flatMap((q) => q.polygon.map((z) => z.y));
            return { panels, width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
        };
        const grades: [string, number][] = [
            ['white-210g', 0.27], ['white-250g', 0.35], ['white-300g', 0.42],
            ['white-350g', 0.5], ['white-400g', 0.55],
            ['kraft-120g', 0.14], ['kraft-190g', 0.26], ['kraft-250g', 0.33], ['kraft-350g', 0.46],
            ['art-200g', 0.2], ['art-350g', 0.32],
        ];
        for (const [stock, t] of grades) {
            expect(boxStock(fresh, stock), stock).toBe('on');
            const params = withMaterialBoard(fresh, stock);
            expect(params.thickness, stock).toBeCloseTo(t, 2);
            const drawing = drawingForMaterial(params, stock);
            const b = panelBounds(drawing);
            expect(b.panels, stock).toHaveLength(42);
            expect(b.width, stock).toBeCloseTo(843 - 4 * t, 2);
            expect(b.height, stock).toBeCloseTo(417 - 2 * t, 2);
            expect(resolveFlaps(drawing).bleed, stock).toBe(3);
            expect(resolveFlaps(drawing).innerWall, stock).toBeCloseTo(40.6 - t, 2);
            expect(resolveFlaps(drawing).lidInnerWall, stock).toBeCloseTo(42.6 - t, 2);
        }
        // Custom thickness min/mid/max in every category, with its start
        // caliper and range; corrugated is the single 0.8 board (min=mid=max).
        const customs: [string, number, [number, number], [number, number, number][], number][] = [
            ['white-custom', 0.5, [0.2, 0.8], [[0.2, 842.2, 416.6], [0.5, 841, 416], [0.8, 839.8, 415.4]], 3],
            ['kraft-custom', 0.5, [0.2, 0.8], [[0.2, 842.2, 416.6], [0.5, 841, 416], [0.8, 839.8, 415.4]], 3],
            ['art-custom', 0.2, [0.2, 0.5], [[0.2, 842.2, 416.6], [0.35, 841.6, 416.3], [0.5, 841, 416]], 3],
            ['corrugated-custom', 0.8, [0.8, 0.8], [[0.8, 839.8, 415.4]], 5],
            ['corrugated-n', 0.8, [0.8, 0.8], [[0.8, 839.8, 415.4]], 5],
        ];
        for (const [stock, start, [min, max], points, bleed] of customs) {
            expect(thicknessRange(fresh, stock), stock).toEqual({ min, max, fixed: false });
            expect(catalogueCaliper(fresh, stock, undefined), `${stock} start`).toBe(start);
            expect(withMaterialBoard(fresh, stock).thickness, `${stock} start applied`).toBeCloseTo(start, 2);
            for (const [t, w, h] of points) {
                const drawing = { ...drawingForMaterial(fresh, stock), thickness: t };
                const b = panelBounds(drawing);
                expect(b.width, `${stock} t${t}`).toBeCloseTo(w, 2);
                expect(b.height, `${stock} t${t}`).toBeCloseTo(h, 2);
                expect(resolveFlaps(drawing).bleed, `${stock} t${t} bleed`).toBe(bleed);
            }
        }
        // Switching category never carries an out-of-range thickness: from
        // N t0.8 into art-custom starts at 0.2, into white-custom at 0.5.
        expect(withMaterialBoard(nParams, 'art-custom').thickness).toBeCloseTo(0.2, 2);
        expect(withMaterialBoard(nParams, 'white-custom').thickness).toBeCloseTo(0.5, 2);
        expect(withMaterialBoard(nParams, 'kraft-custom').thickness).toBeCloseTo(0.5, 2);
    });

    it('placement: base left, lid right, labels, green bleed outlines, no orange, panel letters', () => {
        // Two pieces side by side, 20 mm apart, centres aligned (DXF layout).
        expect(sheetBoxes(sheet)).toEqual([
            { part: 'base', x: 0, y: 6.5, width: 404, height: 403 },
            { part: 'lid', x: 424, y: 0, width: 417, height: 416 },
        ]);
        expect(sheet.combinedSheet).toBe(true);
        // Sheet names 8 mm above each piece's own top edge at its left edge;
        // the lid is 13 mm taller, so its baseline sits 6.5 mm higher.
        expect(sheet.sheetLabels).toEqual([
            { text: 'Base', x: 0, y: -1.5, width: 404 },
            { text: 'Lid', x: 424, y: -8, width: 417 },
        ]);
        expect(nSheet.sheetLabels).toEqual([
            { text: 'Base', x: 0, y: -1.5, width: 403.4 },
            { text: 'Lid', x: 423.4, y: -8, width: 416.4 },
        ]);
        // Green bleed (canvas COLORS.bleed): one closed outline per piece,
        // 3 mm round each cut box, the 20 mm gap keeps them separate.
        const bleeds = svgPathToPolylines(sheet.bleedPath, { precise: true })
            .map((p) => {
                const xs = p.pts.map((q) => q.x);
                const ys = p.pts.map((q) => q.y);
                return { closed: p.closed, minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
            })
            .sort((a, b) => a.minX - b.minX);
        expect(bleeds).toHaveLength(2);
        expect(bleeds[0]).toMatchObject({ closed: true, minX: -3, minY: 3.5, maxX: 407, maxY: 412.5 });
        expect(bleeds[1]).toMatchObject({ closed: true, minX: 421, minY: -3, maxX: 844, maxY: 419 });
        // No turn-in panels, so the editor's orange turn-in shading never
        // appears on this template.
        expect(sheet.panels.filter((p) => p.id.includes('turnin-'))).toHaveLength(0);
        // Panel letters: every one of the 42 panels lettered, all unique
        // (a..z then a1..p1 in reading order).
        const letters = panelLetters(sheet.panels);
        expect(letters.size).toBe(42);
        expect(new Set(letters.values()).size).toBe(42);
        expect([...letters.keys()].sort()).toEqual(sheet.panels.map((p) => p.id).sort());
        // Blue flap numbers sit on their own panels; the gap number sits in
        // the 20 mm gap, the bleed number right of the lid.
        const marks = flapMarks(sheet, fresh, 'outside', null);
        expect(marks.map((m) => m.key)).toEqual([
            'cornerFlap', 'lidCornerFlap', 'innerWall', 'lidDepth',
            'lidInnerWall', 'tab', 'lidTab', 'partGap', 'bleed',
        ]);
        const at = (key: string) => marks.find((m) => m.key === key)!;
        expect(at('partGap').at.x).toBeCloseTo(414, 1);
        expect(at('bleed').at.x).toBeGreaterThan(841);
        const panelBox = (id: string) => {
            const pts = sheet.panels.find((q) => q.id === id)!.polygon;
            return {
                minX: Math.min(...pts.map((q) => q.x)), maxX: Math.max(...pts.map((q) => q.x)),
                minY: Math.min(...pts.map((q) => q.y)), maxY: Math.max(...pts.map((q) => q.y)),
            };
        };
        for (const [key, id] of [['cornerFlap', 'base-ear-back-left'], ['lidCornerFlap', 'lid-ear-back-left'],
            ['innerWall', 'base-return-back'], ['lidDepth', 'lid-wall-back'],
            ['lidInnerWall', 'lid-return-back']] as const) {
            const b = panelBox(id);
            expect(at(key).at.x, `${key} x`).toBeGreaterThanOrEqual(b.minX);
            expect(at(key).at.x, `${key} x`).toBeLessThanOrEqual(b.maxX);
            expect(at(key).at.y, `${key} y`).toBeGreaterThanOrEqual(b.minY);
            expect(at(key).at.y, `${key} y`).toBeLessThanOrEqual(b.maxY);
        }
        // Fold-in tip numbers sit beside their back tip strips (the strips
        // are 20 mm tall, the label chip taller), at the strips' height.
        for (const [key, id] of [['tab', 'base-tip-back'], ['lidTab', 'lid-tip-back']] as const) {
            const b = panelBox(id);
            expect(at(key).at.x, `${key} beside tip`).toBeGreaterThan(b.maxX);
            expect(at(key).at.y, `${key} y`).toBeGreaterThanOrEqual(b.minY);
            expect(at(key).at.y, `${key} y`).toBeLessThanOrEqual(b.maxY);
        }
        // Per-part extraction keeps one bleed outline and drops the labels.
        for (const [part, w, h] of [['base', 404, 403], ['lid', 417, 416]] as const) {
            const ex = extractPart(sheet, part);
            expect(ex.panels).toHaveLength(21);
            expect(ex.overallSize.width).toBeCloseTo(w, 2);
            expect(ex.overallSize.height).toBeCloseTo(h, 2);
            expect(ex.sheetLabels).toBeUndefined();
            expect(svgPathToPolylines(ex.bleedPath, { precise: true })).toHaveLength(1);
        }
    });

    it('range sweep L/W/H odd values: counts, caps and formulas hold (local consistency)', () => {
        // Local sweep only - Pacdora evidence is the three uniformly scaled
        // DXFs above; non-proportional sizes are unverified against Pacdora.
        // Caps: fold-in tip min(20, round(min(L,W)/8)); ears round(W/3) and
        // round((W+5)/3) uncapped; lid depth D+2, returns D-t / D+2-t.
        const check = (params: BoxParams) => {
            const panels = doubleEarsLidBasePanels(params);
            const base = panels.filter((q) => q.part === 'base');
            const lid = panels.filter((q) => q.part === 'lid');
            expect(panels).toHaveLength(42);
            expect(base).toHaveLength(21);
            expect(lid).toHaveLength(21);
            expect(panels.every((q) => q.polygon.every((z) => Number.isFinite(z.x + z.y)))).toBe(true);
            const box = (ps: typeof panels) => {
                const xs = ps.flatMap((q) => q.polygon.map((z) => z.x));
                const ys = ps.flatMap((q) => q.polygon.map((z) => z.y));
                return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
            };
            const [bb, lb] = [box(base), box(lid)];
            expect(lb.minX - bb.maxX).toBeCloseTo(20, 2); // part gap
            expect((bb.minY + bb.maxY) / 2).toBeCloseTo((lb.minY + lb.maxY) / 2, 2); // centres aligned
            expect(lb.maxY - lb.minY - (bb.maxY - bb.minY)).toBeCloseTo(13, 2); // lid always 13 taller
            const fields = flapFields(params);
            for (const [key, f] of Object.entries(fields)) {
                expect(f.value, `${key} in bounds`).toBeGreaterThanOrEqual(f.min - 1e-9);
                expect(f.value, `${key} in bounds`).toBeLessThanOrEqual(f.max + 1e-9);
            }
            return { width: lb.maxX - bb.minX, height: lb.maxY - lb.minY, flaps: resolveFlaps(params) };
        };
        // Length sweep (W/D at defaults): tip grows 7/12/16 then caps at 20.
        for (const [l, w, h, tip] of [[53, 489.8, 390, 7], [97.3, 598.4, 400, 12], [131, 681.8, 408, 16],
            [202.6, 841, 416, 20], [257.7, 951.2, 416, 20], [311, 1057.8, 416, 20], [401.9, 1239.6, 416, 20]] as const) {
            const s = check({ ...fresh, length: l });
            expect(s.width, `L${l}`).toBeCloseTo(w, 1);
            expect(s.height, `L${l}`).toBeCloseTo(h, 1);
            expect(s.flaps.tab, `L${l} tip`).toBe(tip);
            expect(s.flaps.cornerFlap).toBe(67);
            expect(s.flaps.lidCornerFlap).toBe(69);
        }
        // Width sweep: ears grow uncapped; past W~317 the ears, not the side
        // stacks, set each piece's width.
        for (const [wd, w, h, ear, lidEar, tip] of [[47, 785, 233.4, 16, 17, 6], [89.1, 805, 285.5, 30, 31, 11],
            [143.7, 833, 354.1, 48, 50, 18], [201.6, 841, 416, 67, 69, 20], [263, 841, 477.4, 88, 89, 20],
            [317.3, 854.2, 531.7, 106, 107, 20], [389, 950.2, 603.4, 130, 131, 20]] as const) {
            const s = check({ ...fresh, width: wd });
            expect(s.width, `W${wd}`).toBeCloseTo(w, 1);
            expect(s.height, `W${wd}`).toBeCloseTo(h, 1);
            expect(s.flaps.cornerFlap, `W${wd} ear`).toBe(ear);
            expect(s.flaps.lidCornerFlap, `W${wd} lid ear`).toBe(lidEar);
            expect(s.flaps.tab, `W${wd} tip`).toBe(tip);
        }
        // Depth sweep (editor dimension range is 20-1200 mm): shallow
        // depths are ear-width-driven (width flat at 700.2 until the side
        // stacks pass the ears), returns/lid track D.
        for (const [d, w, h] of [[21, 700.2, 337.6], [27.3, 734.6, 362.8], [33, 780.2, 385.6],
            [40.6, 841, 416], [57.9, 979.4, 485.2], [83, 1180.2, 585.6], [121.7, 1489.8, 740.4]] as const) {
            const s = check({ ...fresh, depth: d });
            expect(s.width, `D${d}`).toBeCloseTo(w, 1);
            expect(s.height, `D${d}`).toBeCloseTo(h, 1);
            expect(s.flaps.innerWall, `D${d} return`).toBeCloseTo(d - 0.5, 2);
            expect(s.flaps.lidDepth, `D${d} lid depth`).toBeCloseTo(d + 2, 2);
            expect(s.flaps.lidInnerWall, `D${d} lid return`).toBeCloseTo(d + 1.5, 2);
            expect(s.flaps.tab, `D${d} tip cap`).toBe(20);
        }
        // Extreme aspect combos stay finite with the same panel counts.
        for (const [l, wd, d] of [[53, 389, 21], [401.9, 47, 121.7], [97.3, 317.3, 23],
            [311, 89.1, 83], [60, 60, 25], [40, 40, 20]] as const) {
            check({ ...fresh, length: l, width: wd, depth: d });
        }
    });

    it('3D open/mid/close exact staging bounds, and an odd size wraps too', { timeout: 300_000 }, () => {
        const world = (prog: number, result = sheet, board = 0.5) =>
            buildAssembly('double-ears-lid-base', result, prog, board).map((q) => {
                const b = foldedBounds(q.result.panels, q.fold, q.orientation);
                return {
                    key: q.key, fold: q.fold,
                    minX: q.position[0] + b.min.x, maxX: q.position[0] + b.max.x,
                    minY: q.position[1] + b.min.y, maxY: q.position[1] + b.max.y,
                    minZ: q.position[2] + b.min.z, maxZ: q.position[2] + b.max.z,
                };
            });
        // Open: two flat nets side by side, base left, 20 mm gap, on the table.
        const open = world(0);
        expect(open.map((q) => q.key)).toEqual(['base', 'lid']);
        expect(open[0].fold).toBe(0);
        expect(open[0].minX).toBeCloseTo(-202, 1);
        expect(open[0].maxX).toBeCloseTo(202, 1);
        expect(open[1].minX - open[0].maxX).toBeCloseTo(20, 1);
        expect(open[1].maxX - open[1].minX).toBeCloseTo(417, 1);
        expect(open[0].maxY - open[0].minY).toBeLessThan(1);
        // Mid: both trays forming (fold 0.66 of the [0,0.76] fold step),
        // still apart, walls part-raised. Staging fractions are inferred,
        // not measured on Pacdora's slider - unverified.
        const mid = world(0.5);
        expect(mid[0].fold).toBeCloseTo(0.66, 2);
        expect(mid[1].fold).toBeCloseTo(0.66, 2);
        expect(mid[1].minX).toBeGreaterThan(mid[0].maxX);
        expect(mid[0].maxY).toBeGreaterThan(40.6);
        expect(mid[0].maxY).toBeLessThan(202.6);
        // Folded apart at 0.76, lid flipping over at 0.85, closed at 1:
        // lid footprint 207.6 x 206.6 centred on the base, rim at the table,
        // top 43.55 (base rim 41.6, lid 2 deeper less board).
        const apart = world(0.76);
        expect(apart.every((q) => q.fold === 1)).toBe(true);
        expect(apart[1].minX).toBeGreaterThan(apart[0].maxX);
        const closed = world(1);
        expect(closed[1].maxX - closed[1].minX).toBeCloseTo(207.6, 1);
        expect(closed[1].maxZ - closed[1].minZ).toBeCloseTo(206.6, 1);
        expect(closed[1].minX).toBeCloseTo(-103.8, 1);
        expect(closed[1].minZ).toBeCloseTo(-103.3, 1);
        expect(closed[1].minY).toBeLessThan(1);
        expect(closed[1].maxY).toBeCloseTo(43.55, 1);
        expect(closed[0].maxY).toBeCloseTo(41.6, 1);
        // Odd non-proportional size: open/mid/close finite, lid still wraps.
        const oddParams = { ...fresh, length: 97.3, width: 317.3, depth: 23 };
        const odd = generateDieline(oddParams);
        for (const prog of [0, 0.5, 1]) {
            const pieces = world(prog, odd);
            expect(pieces.map((q) => q.key)).toEqual(['base', 'lid']);
            expect(pieces.every((q) => Number.isFinite(q.minX + q.maxY + q.minZ))).toBe(true);
        }
        const oddClosed = world(1, odd);
        expect(oddClosed[1].maxX - oddClosed[1].minX).toBeCloseTo(102.3, 1);
        expect(oddClosed[1].maxZ - oddClosed[1].minZ).toBeCloseTo(322.3, 1);
        expect(oddClosed[1].minY).toBeLessThan(3);
        expect(oddClosed[1].maxY).toBeGreaterThan(23);
    });

});
