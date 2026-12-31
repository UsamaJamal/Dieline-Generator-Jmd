import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { flapMarks } from '@/components/editor/flapAnnotations';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
registerMaterials(snapshot.materials.map((m) => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { resolveFlaps } from './flaps';
import { generateDieline, newBoxParams } from './index';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 188260 square box with lid, 120 x 120 x 161 mm, from Pacdora DXFs
 * downloaded 2026-12-24 (sess-1385303146): white-350g t=0.5 cut 374.5 x 635.75
 * bleed 3; corrugated downloads -43/-46 (identical geometry) and -48 all cut
 * 373 x 635 bleed 5, so none is the paper default. -43 is taken as N-flute
 * t=1, -48 (only divider/lining/gusset relief detail differs) as F-flute
 * t=1.2: the main allowance caps at 1 mm. Flap min/max, inner/outer mode
 * switching, custom-size exactness and thickness between measured points
 * remain unverified.
 */
const slug = 'square-box-with-lid';
const seed: BoxParams = { style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness: 0.5, unit: 'mm', construction: 'folding' };
const initial = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(initial.params);
const sheet = generateDieline(fresh);

describe('188260 square box with lid (DXF fixture)', () => {
    it('fresh preset is 120x120x161 white-350g on one sheet at DXF overall size', { timeout: 120_000 }, () => {
        expect(initial.material).toBe('white-350g');
        expect(fresh).toMatchObject({ style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness: 0.5 });
        expect(isManufactureTemplate(fresh, 'white-350g')).toBe(true);
        expect(sheet.parts).toBeUndefined();
        expect(sheet.overallSize.width).toBeCloseTo(374.5, 3);
        expect(sheet.overallSize.height).toBeCloseTo(635.75, 3);
        expect(sheet.sizes?.knife).toEqual({ length: 120, width: 120, depth: 161 });
        expect(sheet.bleed).toBe(3);
        expect(sheet.dxfBleed).toBe(true);
        expect(sheet.bleedPath.length).toBeGreaterThan(0);
        expect(sheet.safePath.length).toBeGreaterThan(0);
        const ids = sheet.panels.map((p) => p.id);
        expect(ids).toHaveLength(25);
        for (const id of ['base', 'back', 'front', 'lid', 'tuck',
            'side-back-left', 'side-front-left', 'side-back-right', 'side-front-right',
            'dust-back-left', 'dust-back-right', 'dust-front-left', 'dust-front-right',
            'divider-back', 'divider-front', 'divider-back-glue', 'divider-front-glue',
            'lining-back', 'lining-front',
            'gusset-left', 'gusset-left-back', 'gusset-left-front',
            'gusset-right', 'gusset-right-back', 'gusset-right-front']) {
            expect(ids, id).toContain(id);
        }
        // Every panel but the base hangs on a crease hinge.
        expect(sheet.panels.filter((p) => p.hinge)).toHaveLength(24);
    });

    it('generator matches the DXF fixture point by point (cut, arc and fold)', { timeout: 120_000 }, () => {
        // DXF sheet -> generator sheet: x - 30, 698.75 - y (cut bounds 374.5 x 635.75).
        const text = readFileSync(new URL('../../fixtures/dielines/square-lid-188260-120x120x161-white-350g-0.5mm-reference.dxf', import.meta.url), 'utf8');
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
        const map = (x: number, y: number) => ({ x: x - 30, y: 698.75 - y });
        const distToSeg = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
        };
        const distToPaths = (p: { x: number; y: number }, paths: { pts: { x: number; y: number }[]; closed?: boolean }[]) =>
            Math.min(...paths.flatMap(({ pts, closed }) => [...pts.slice(1).map((b, i) => distToSeg(p, pts[i], b)),
                ...(closed && pts.length > 2 ? [distToSeg(p, pts[pts.length - 1], pts[0])] : [])]));
        const cutPaths = svgPathToPolylines(sheet.cutPath, { precise: true });
        const creasePaths = sheet.creasePaths.flatMap((d) => svgPathToPolylines(d, { precise: true }));
        let checked = 0;
        for (const e of ents) {
            if (e.layer === 'cuts' && e.type === 'LINE') {
                const a = map(e.v['10'][0], e.v['20'][0]);
                const b = map(e.v['11'][0], e.v['21'][0]);
                for (const p of [a, b, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }]) {
                    expect(distToPaths(p, cutPaths), `cut ${JSON.stringify(p)}`).toBeLessThan(0.06);
                    checked++;
                }
            } else if (e.layer === 'cuts' && e.type === 'ARC') {
                const [cx, cy, r] = [e.v['10'][0], e.v['20'][0], e.v['40'][0]];
                const a0 = e.v['50'][0];
                let a1 = e.v['51'][0];
                if (a1 < a0) a1 += 360;
                for (let i = 0; i <= 4; i++) {
                    const rad = ((a0 + (a1 - a0) * i / 4) * Math.PI) / 180;
                    const p = map(cx + r * Math.cos(rad), cy + r * Math.sin(rad));
                    expect(distToPaths(p, cutPaths), `arc ${JSON.stringify(p)}`).toBeLessThan(0.12);
                    checked++;
                }
            } else if (e.layer === 'folds' && e.type === 'LINE') {
                const a = map(e.v['10'][0], e.v['20'][0]);
                const b = map(e.v['11'][0], e.v['21'][0]);
                if (Math.hypot(a.x - b.x, a.y - b.y) < 0.01) continue;
                for (const p of [a, b, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }]) {
                    expect(distToPaths(p, creasePaths), `fold ${JSON.stringify(p)}`).toBeLessThan(0.06);
                    checked++;
                }
            }
        }
        expect(checked).toBeGreaterThan(300);
        // Reverse: no spurious cut/crease of ours away from the DXF lines.
        const dxfSegs = (layer: string) => ents.filter((e) => e.layer === layer).flatMap((e) => {
            if (e.type === 'LINE') return [[map(e.v['10'][0], e.v['20'][0]), map(e.v['11'][0], e.v['21'][0])]];
            if (e.type !== 'ARC') return [];
            const [cx, cy, r] = [e.v['10'][0], e.v['20'][0], e.v['40'][0]];
            const a0 = e.v['50'][0];
                let a1 = e.v['51'][0];
            if (a1 < a0) a1 += 360;
            const pts = Array.from({ length: 17 }, (_, i) => {
                const rad = ((a0 + (a1 - a0) * i / 16) * Math.PI) / 180;
                return map(cx + r * Math.cos(rad), cy + r * Math.sin(rad));
            });
            return pts.slice(1).map((b, i) => [pts[i], b]);
        });
        const sample = (paths: { pts: { x: number; y: number }[]; closed?: boolean }[]) => paths.flatMap(({ pts, closed }) => {
            const ring = closed && pts.length > 2 ? [...pts, pts[0]] : pts;
            return ring.slice(1).flatMap((b, i) => {
                const a = ring[i];
                const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5));
                return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }));
            });
        });
        for (const [paths, layer] of [[cutPaths, 'cuts'], [creasePaths, 'folds']] as const) {
            const segs = dxfSegs(layer);
            for (const p of sample(paths)) {
                const d = Math.min(...segs.map(([a, b]) => distToSeg(p, a, b)));
                expect(d, `${layer} reverse ${JSON.stringify(p)}`).toBeLessThan(0.12);
            }
        }
    });

    it('materials: N/F/Custom corrugated enabled, E and thicker greyed', { timeout: 120_000 }, () => {
        const items = pickerMaterialGroups(fresh).flatMap((g) => g.items);
        const disabled = items.filter((i) => i.disabled).map((i) => i.value);
        expect(disabled).not.toContain('white-400g'); // live 2026-12-28: white 210-400 all enabled
        expect(disabled).toContain('kraft-120g');
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-custom']) {
            expect(boxStock(fresh, slug), slug).toBe('on');
            expect(items.find((i) => i.value === slug)?.disabled, slug).toBe(false);
        }
        for (const slug of ['corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a',
            'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-aaa']) {
            expect(boxStock(fresh, slug), slug).toBe('greyed');
            const item = items.find((i) => i.value === slug);
            if (item) expect(item.disabled, slug).toBe(true);
        }
        const enabled = items.filter((i) => !i.disabled).map((i) => i.value).sort();
        expect(enabled).toEqual([
            'art-200g', 'art-350g', 'art-custom', 'corrugated-custom', 'corrugated-f', 'corrugated-n',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
            'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
        ].sort());
        // Every material thickness as Pacdora live 2026-12-28.
        for (const [slug, t] of [['white-210g', .27], ['white-250g', .35], ['white-300g', .42], ['white-350g', .5], ['white-400g', .55],
            ['kraft-190g', .26], ['kraft-250g', .33], ['kraft-350g', .46], ['art-200g', .2], ['art-350g', .32]] as const) {
            expect(items.find((i) => i.value === slug)?.thicknessMm, slug).toBe(t);
            expect(boxStock(fresh, slug), slug).toBe('on');
        }
        expect(boxStock(fresh, 'kraft-120g')).toBe('greyed');
        expect(catalogueCaliper(fresh, 'corrugated-n')).toBe(1);
        expect(catalogueCaliper(fresh, 'corrugated-f')).toBe(1);
        expect(drawingForMaterial(fresh, 'corrugated-f').measuredEditorStock).toBe('corrugated-f');
    });

    it('thickness ranges live 2026-12-28 (custom white/kraft 0.2-0.8, art 0.2-0.5); every grade regenerates', { timeout: 120_000 }, () => {
        for (const material of ['white-custom', 'kraft-custom']) {
            expect(thicknessRange(fresh, material), material).toEqual({ min: 0.2, max: 0.8, fixed: false });
        }
        expect(thicknessRange(fresh, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
        const seen = new Set<string>();
        for (const t of [0.27, 0.35, 0.42, 0.5, 0.26, 0.33, 0.46, 0.2, 0.32, 0.1, 0.3]) {
            const result = generateDieline({ ...fresh, thickness: t });
            expect(seen.has(result.cutPath), `t=${t}`).toBe(false);
            seen.add(result.cutPath);
            expect(result.creasePaths.length).toBeGreaterThanOrEqual(19); // collinear creases merge (19 on thin paper)
            expect(result.bleedPath.length).toBeGreaterThan(0);
            // Thinner board: wider half sides, taller front wall, so the sheet grows.
            if (t < 0.5) {
                expect(result.overallSize.width, `t=${t}`).toBeGreaterThan(sheet.overallSize.width);
                expect(result.overallSize.height, `t=${t}`).toBeGreaterThan(sheet.overallSize.height);
            }
        }
    });

    it('flap defaults from the DXF; every Details field changes the dieline, with blue labels', { timeout: 120_000 }, () => {
        expect(resolveFlaps(fresh)).toMatchObject({ glue: 16, tuck: 14.25, dust: 60, bleed: 3 });
        for (const flapSizes of [{ glue: 24 }, { tuck: 22 }, { dust: 45 }]) {
            const changed = generateDieline({ ...fresh, flapSizes: { ...fresh.flapSizes, ...flapSizes } });
            expect(changed.cutPath, JSON.stringify(flapSizes)).not.toBe(sheet.cutPath);
        }
        const bled = generateDieline({ ...fresh, flapSizes: { ...fresh.flapSizes, bleed: 5 } });
        expect(bled.bleedPath).not.toBe(sheet.bleedPath);
        expect(bled.cutPath).toBe(sheet.cutPath);

        const marks = flapMarks(sheet, fresh, 'outside', null);
        expect(marks.map((m) => [m.key, m.text])).toEqual([
            ['glue', '16 mm'], ['tuck', '14.3 mm'], ['dust', '60 mm'], ['bleed', '3 mm'], // labels round to 0.1 mm
        ]);
        for (const m of marks) {
            expect(m.line, m.key).toBeTruthy();
            const span = Math.hypot(m.line!.b.x - m.line!.a.x, m.line!.b.y - m.line!.a.y);
            expect(span, m.key).toBeCloseTo(resolveFlaps(fresh)[m.key as 'glue' | 'tuck' | 'dust' | 'bleed'], 4);
        }
    });

    it('dimension arrows inside the panels: 120 / 120 / 161 and the lid', { timeout: 120_000 }, () => {
        for (const side of ['outside', 'inside'] as const) {
            const specs = pickBasicDimensions(sheet, side, fresh);
            expect(specs.map((s) => [s.orientation, s.valueMm, s.color, s.placement])).toEqual([
                ['horizontal', 120, '#008cff', 'inside'],
                ['vertical', 120, '#008cff', 'inside'],
                ['vertical', 161, '#008cff', 'inside'],
                ['horizontal', 120, '#008cff', 'inside'],
            ]);
        }
    });

    it('parametric custom size and inches keep generating the sheet', { timeout: 120_000 }, () => {
        const custom = generateDieline({ ...fresh, length: 160, width: 100, depth: 200 });
        expect(custom.cutPath).not.toBe(sheet.cutPath);
        expect(custom.panels).toHaveLength(25);
        const inch: BoxParams = { ...fresh, unit: 'in', length: 120 / 25.4, width: 120 / 25.4, depth: 161 / 25.4, thickness: 0.5 / 25.4 };
        expect(generateDieline(inch).overallSize.width).toBeCloseTo(sheet.overallSize.width, 0);
        expect(generateDieline(inch).overallSize.height).toBeCloseTo(sheet.overallSize.height, 0);
    });

    it('exports SVG, DXF and PDF with cut/crease/bleed at sheet size', { timeout: 120_000 }, async () => {
        const svg = dielineToSvg(sheet, { params: fresh });
        expect(svg).toContain(sheet.cutPath);
        const dxf = dielineToDxf(sheet);
        expect(dxf).toContain('CUT');
        expect(dxf).toContain('FOLD');
        expect(dxf).toContain('BLEED');
        const bytes = await buildPrintPdf([{ name: 'Outside', result: sheet, artwork: null }], { title: 'Square box with lid', params: fresh });
        expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
    });

    it('3D: flat sheet folds to the closed 120x120x161 box, lid shut on top', { timeout: 120_000 }, () => {
        const at = (p: number) => buildAssembly('square-lid-base', sheet, p, 0.5);
        expect(at(0).map((p) => p.key)).toEqual(['main']);
        const closed = pieceWorldBounds(at(1)[0]);
        // Closed footprint is the square, height the 161 wall (plus board/lid).
        expect(closed.max.x - closed.min.x).toBeCloseTo(120, 1);
        expect(closed.max.z - closed.min.z).toBeCloseTo(120.5, 1);
        expect(closed.min.y).toBeCloseTo(0.5, 1);
        expect(closed.max.y).toBeCloseTo(161.5, 1);
        for (let i = 0; i <= 20; i++) {
            expect(pieceWorldBounds(at(i / 20)[0]).min.y, `at ${i / 20}`).toBeGreaterThan(-1);
        }
    });

    // Corrugated sheets: DXF sheet -> generator sheet is x - 30, 700 - y
    // (cut bounds 373 x 635, bleed bounds 383 x 645 at 5 mm).
    const corrugated = (stock: string, t: number) =>
        generateDieline({ ...fresh, thickness: t, measuredEditorStock: stock });
    const dxfWorst = (result: ReturnType<typeof generateDieline>, fixture: string, top = 700) => {
        const lines = readFileSync(new URL(`../../fixtures/dielines/${fixture}`, import.meta.url), 'utf8').split(/\r?\n/);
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
        const map = (x: number, y: number) => ({ x: x - 30, y: top - y });
        const distToSeg = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
        };
        const distToPaths = (p: { x: number; y: number }, paths: { pts: { x: number; y: number }[]; closed?: boolean }[]) =>
            Math.min(...paths.flatMap(({ pts, closed }) => [...pts.slice(1).map((b, i) => distToSeg(p, pts[i], b)),
                ...(closed && pts.length > 2 ? [distToSeg(p, pts[pts.length - 1], pts[0])] : [])]));
        const cutPaths = svgPathToPolylines(result.cutPath, { precise: true });
        const creasePaths = result.creasePaths.flatMap((d) => svgPathToPolylines(d, { precise: true }));
        let worst = 0;
        let checked = 0;
        for (const e of ents) {
            const paths = e.layer === 'cuts' ? cutPaths : e.layer === 'folds' ? creasePaths : null;
            if (!paths) continue;
            const pts: { x: number; y: number }[] = [];
            if (e.type === 'LINE') {
                const a = map(e.v['10'][0], e.v['20'][0]);
                const b = map(e.v['11'][0], e.v['21'][0]);
                pts.push(a, b, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
            } else if (e.type === 'ARC') {
                const [cx, cy, r] = [e.v['10'][0] - 30, top - e.v['20'][0], e.v['40'][0]];
                let a0 = -e.v['50'][0] * Math.PI / 180;
                let delta = -e.v['51'][0] * Math.PI / 180 - a0;
                while (delta > Math.PI) delta -= 2 * Math.PI;
                while (delta < -Math.PI) delta += 2 * Math.PI;
                for (let i = 0; i <= 8; i++) {
                    const rad = a0 + delta * i / 8;
                    pts.push({ x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) });
                }
            }
            for (const pt of pts) {
                worst = Math.max(worst, distToPaths(pt, paths));
                checked++;
            }
        }
        return { worst, checked };
    };

    it('corrugated N t=1 and F t=1.2 match their DXFs edge to edge at 373x635, bleed 5', { timeout: 120_000 }, () => {
        for (const [stock, t, fixture] of [
            ['corrugated-n', 1, 'square-lid-188260-120x120x161-corrugated-n-1mm-reference.dxf'],
            ['corrugated-f', 1.2, 'square-lid-188260-120x120x161-corrugated-f-1.2mm-reference.dxf'],
        ] as const) {
            const result = corrugated(stock, t);
            expect(result.overallSize, stock).toEqual({ width: 373, height: 635 });
            expect(result.bleed, stock).toBe(5);
            expect(result.dxfBleed, stock).toBe(true);
            const bleedPts = svgPathToPolylines(result.bleedPath, { precise: true }).flatMap((p) => p.pts);
            expect(Math.max(...bleedPts.map((p) => p.x)) - Math.min(...bleedPts.map((p) => p.x)), stock).toBeCloseTo(383, 0);
            expect(Math.max(...bleedPts.map((p) => p.y)) - Math.min(...bleedPts.map((p) => p.y)), stock).toBeCloseTo(645, 0);
            const { worst, checked } = dxfWorst(result, fixture);
            expect(checked, stock).toBeGreaterThan(300);
            expect(worst, stock).toBeLessThan(0.06);
            // Inside dimension arrows and the large overall lines follow the flute sheet.
            const params = { ...fresh, thickness: t, measuredEditorStock: stock };
            expect(pickBasicDimensions(result, 'outside', params).map((d) => d.valueMm)).toEqual([120, 120, 161, 120]);
            expect(buildOverallDimensionSpecs(result).map((d) => d.valueMm)).toEqual([373, 635]);
            // Flap Details defaults + blue labels on corrugated: tuck 14, bleed 5.
            expect(resolveFlaps(params)).toMatchObject({ glue: 16, tuck: 14, dust: 60, bleed: 5 });
            expect(flapMarks(result, params, 'outside', null).map((m) => [m.key, m.text])).toEqual([
                ['glue', '16 mm'], ['tuck', '14 mm'], ['dust', '60 mm'], ['bleed', '5 mm'],
            ]);
        }
        // N and F share the capped main sheet; only relief detail differs.
        expect(corrugated('corrugated-n', 1).cutPath).not.toBe(corrugated('corrugated-f', 1.2).cutPath);
    });

    it('custom art t=0.2/0.3 match their DXFs edge to edge; overall exact at every paper grade', { timeout: 120_000 }, () => {
        // Pacdora DXFs 2026-12-26 (sess-2573724784): t=0.2 cut 375.1 x 636.7,
        // t=0.3 cut 374.9 x 636.55, t=0.5 identical to the white-350g fixture.
        for (const [t, fixture, top, w, h] of [
            [0.2, 'square-lid-188260-120x120x161-art-custom-0.2mm-reference.dxf', 699.7, 375.1, 636.7],
            [0.3, 'square-lid-188260-120x120x161-art-custom-0.3mm-reference.dxf', 699.55, 374.9, 636.55],
        ] as const) {
            const result = generateDieline({ ...fresh, thickness: t });
            expect(result.overallSize.width, `t=${t}`).toBeCloseTo(w, 3);
            expect(result.overallSize.height, `t=${t}`).toBeCloseTo(h, 3);
            expect(result.bleed, `t=${t}`).toBe(3);
            const { worst, checked } = dxfWorst(result, fixture, top);
            expect(checked, `t=${t}`).toBeGreaterThan(300);
            expect(worst, `t=${t}`).toBeLessThan(0.06);
            expect(buildOverallDimensionSpecs(result).map((d) => d.valueMm), `t=${t}`).toEqual([w, h]);
        }
        // Live Pacdora design areas at 120 x 120 x 161 (2026-12-26 sweep):
        // width 375.5 - 2t at every paper grade; heights as measured.
        for (const [t, w, h] of [
            [0.35, 374.8, 636.15], [0.42, 374.66, 635.93], [0.5, 374.5, 635.75], // white 250/300/350
            [0.26, 374.98, 636.6], [0.33, 374.84, 636.5], [0.46, 374.58, 635.84], // kraft 190/250/350
            [0.2, 375.1, 636.7], [0.32, 374.86, 636.5], // art 200/350
            [0.55, 374.4, 635.9], // white-400g (enabled, live 2026-12-28)
        ] as const) {
            const result = generateDieline({ ...fresh, thickness: t });
            expect(result.overallSize.width, `t=${t}`).toBeCloseTo(w, 2);
            expect(result.overallSize.height, `t=${t}`).toBeCloseTo(h, 2);
        }
        expect(generateDieline({ ...fresh, thickness: 1, measuredEditorStock: 'corrugated-n' }).overallSize)
            .toEqual({ width: 373, height: 635 });
    });

    it('corrugated thickness editable down and up, geometry regenerates', { timeout: 120_000 }, () => {
        expect(thicknessRange(fresh, 'corrugated-n')).toEqual({ min: 0.8, max: 1, fixed: false });
        expect(thicknessRange(fresh, 'corrugated-f')).toEqual({ min: 1, max: 1, fixed: true });
        expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: 0.8, max: 1, fixed: false });
        const seen = new Set<string>();
        // 1.1 cuts the same sheet as 1 on Pacdora (knife reading 2026-12-30): only the reliefs change, from 1.2 up.
        for (const t of [0.8, 0.9, 1, 1.2]) {
            const result = corrugated(t <= 1 ? 'corrugated-n' : 'corrugated-f', t);
            expect(seen.has(result.cutPath), `t=${t}`).toBe(false);
            seen.add(result.cutPath);
            expect(result.bleed, `t=${t}`).toBe(5);
            expect(result.cutPath, `t=${t}`).not.toMatch(/NaN|Infinity/);
        }
        // Below the 1 mm cap the sheet grows as the board thins; at/above it the
        // overall stays 373 x 635 (DXF-measured at t=1 and t=1.2).
        expect(corrugated('corrugated-n', 0.8).overallSize.width).toBeGreaterThan(373);
        expect(corrugated('corrugated-f', 1.1).overallSize).toEqual({ width: 373, height: 635 });
    });

    it('corrugated exports and 3D open/close at F t=1.2, no clip below the table', { timeout: 120_000 }, async () => {
        const params = { ...fresh, thickness: 1.2, measuredEditorStock: 'corrugated-f' };
        const result = generateDieline(params);
        expect(dielineToSvg(result, { params })).toContain(result.cutPath);
        const dxf = dielineToDxf(result);
        for (const layer of ['CUT', 'FOLD', 'BLEED']) expect(dxf).toContain(layer);
        const bytes = await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Square box with lid', params });
        expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
        const at = (p: number) => buildAssembly('square-lid-base', result, p, 1.2);
        expect(at(0).map((p) => p.key)).toEqual(['main']);
        const closed = pieceWorldBounds(at(1)[0]);
        expect(closed.max.x - closed.min.x).toBeCloseTo(120, 1);
        expect(closed.max.z - closed.min.z).toBeCloseTo(121, 1);
        expect(closed.max.y).toBeCloseTo(162.2, 0);
        for (let i = 0; i <= 20; i++) {
            const bounds = pieceWorldBounds(at(i / 20)[0]);
            expect(bounds.min.y, `at ${i / 20}`).toBeGreaterThan(-1);
            expect([bounds.min.x, bounds.max.x, bounds.min.y, bounds.max.y, bounds.min.z, bounds.max.z].every(Number.isFinite)).toBe(true);
        }
    });
});

describe('188260 parametric sizes (Pacdora DXFs sess-1338815756)', () => {
    it.each([[72,72,97,227.5,385.75],[120,120,161,374.5,635.75],[180,180,242,557.5,957.75]])('%sx%sx%s overall %sx%s', (l,w,d,ow,oh) => {
        const r = generateDieline({ ...fresh, length:l, width:w, depth:d });
        expect(r.overallSize.width).toBeCloseTo(ow,3);
        expect(r.overallSize.height).toBeCloseTo(oh,3);
    }, 60_000);

    // Non-proportional reading (user screenshot 2026-12-29): length alone
    // 120 -> 300 at the same W=120, D=161, 250g white t=0.35. Pacdora
    // overall 753.8 x 659.15; the proportional-fitted flap drivers gave
    // 734.8 x 636.15. The +19/+23 is glue 16 -> 35, tuck tip 15 -> 25,
    // dust 60 -> 73 (see flapSpecs squareLidBase). Tier edges, the tuck
    // shape between L120-L180 and the dust slope/cap are UNVERIFIED —
    // probes needed at 180x120, 240x120, 120x240, 300x200 on Pacdora.
    it('length-only change matches Pacdora overall (300x120x161 t=0.35)', () => {
        const params = { ...fresh, length: 300, width: 120, depth: 161, thickness: 0.35, measuredEditorStock: 'white-250g' };
        const r = generateDieline(params);
        expect(r.overallSize.width).toBeCloseTo(753.8, 3);
        expect(r.overallSize.height).toBeCloseTo(659.15, 3);
        const f = resolveFlaps(params);
        expect(f.glue).toBe(35);
        expect(f.dust).toBeCloseTo(73, 6);
        // Default size at the same stock stays Pacdora's 374.8 x 636.15.
        const d = generateDieline({ ...params, length: 120 });
        expect(d.overallSize.width).toBeCloseTo(374.8, 3);
        expect(d.overallSize.height).toBeCloseTo(636.15, 3);
    }, 60_000);

    // Second non-proportional reading (user screenshot 2026-12-29):
    // 400x120x200, 250g white t=0.35. Pacdora overall 963.8 x 737.15;
    // ours was 953.8 x 744.37. Width gives glue 45 (next perimeter
    // tier), height gives dust still 73 (the L-excess growth caps at
    // +13). Tier edge between perimeter 840 and 1040 and the dust
    // slope below excess 180 are UNVERIFIED — probes needed at
    // 350x120, 180x120, 240x120, 120x240 on Pacdora.
    it('mixed change matches Pacdora overall (400x120x200 t=0.35)', () => {
        const params = { ...fresh, length: 400, width: 120, depth: 200, thickness: 0.35, measuredEditorStock: 'white-250g' };
        const r = generateDieline(params);
        expect(r.overallSize.width).toBeCloseTo(963.8, 3);
        expect(r.overallSize.height).toBeCloseTo(737.15, 3);
        const f = resolveFlaps(params);
        expect(f.glue).toBe(45);
        expect(f.dust).toBeCloseTo(73, 6);
    }, 60_000);

    // Third non-proportional reading (user screenshot 2026-12-29):
    // 200x120x342, t=0.35. Pacdora overall 537.8 x 1021.15; ours was
    // 537.8 x 1013.93. Width already matched (glue 19 at perimeter
    // 640); height = tuckTip + 2W + 2D - 0.85 + dust gives dust 73,
    // so the +13 dust cap is already reached at L-W excess 80, not
    // 180 as the first reading alone suggested. The dust slope/step
    // between excess 0 and 80 is UNVERIFIED — probes needed at
    // 140x120, 160x120, 180x120, 120x240 on Pacdora.
    it('deep mixed change matches Pacdora overall (200x120x342 t=0.35)', () => {
        const params = { ...fresh, length: 200, width: 120, depth: 342, thickness: 0.35, measuredEditorStock: 'white-250g' };
        const r = generateDieline(params);
        expect(r.overallSize.width).toBeCloseTo(537.8, 3);
        expect(r.overallSize.height).toBeCloseTo(1021.15, 3);
        const f = resolveFlaps(params);
        expect(f.glue).toBe(19);
        expect(f.dust).toBeCloseTo(73, 6);
    }, 60_000);

    // Pacdora DXF probes 2026-12-29 (sess-713782424, white-350g
    // t=0.5; each DXF holds the sheet twice offset +30/+60, cut
    // bounds of one copy below). These pin the flap drivers:
    // glue follows L + W/2 (120x240 glue 16, not perimeter's 19)
    // and dust = min(L/2, W/2 + 13) (120x240 dust 60, 180x120
    // dust 73). Tier edges / between-points shape UNVERIFIED.
    it.each([
        [180, 120, 161, 494.5, 658.75, 16, 73],
        [240, 120, 161, 617.5, 658.75, 19, 73],
        [120, 240, 161, 494.5, 875.75, 16, 60],
        [350, 120, 161, 863.5, 658.75, 45, 73],
    ])('DXF probe %sx%sx%s overall %sx%s glue %s dust %s', (length, width, depth, ow, oh, glue, dust) => {
        const params = { ...fresh, length, width, depth, thickness: 0.5 };
        const r = generateDieline(params);
        expect(r.overallSize.width).toBeCloseTo(ow, 3);
        expect(r.overallSize.height).toBeCloseTo(oh, 3);
        const f = resolveFlaps(params);
        expect(f.glue).toBe(glue);
        expect(f.dust).toBeCloseTo(dust, 6);
    }, 60_000);

    // User screenshot 2026-12-29: 300x120x242 overall already exact
    // (753.8 x 821.15 both sides) but the dieline differed - the lining
    // V-notch/diamond depth and tuck corner detail were fixed at the
    // default's 12 / r 8. DXF probes (sess-713782424) give notch depth
    // L/10 (18/24/12/35 at L 180/240/120/350) and, at tuck tip 25,
    // r 13 with crease inset 11. Pin both at this scenario; the dust
    // flap arc radius at F 73 (DXF r 18 vs our r 16) is still
    // UNVERIFIED - no formula fits every measured radius yet.
    it('300x120x242 dieline detail: lining notch L/10, tuck r13 inset 11', () => {
        const params = { ...fresh, length: 300, width: 120, depth: 242, thickness: 0.35, measuredEditorStock: 'white-250g' };
        const r = generateDieline(params);
        expect(r.overallSize.width).toBeCloseTo(753.8, 3);
        expect(r.overallSize.height).toBeCloseTo(821.15, 3);
        const panel = (id: string) => r.panels.find((p) => p.id === id)!;
        // Glue 35, so x1 = 35, x2 = 335: notch apex 35 + 30, diamond tip 335 - 30.
        expect(panel('lining-back').polygon.some((p) => Math.abs(p.x - 65) < 1e-9)).toBe(true);
        expect(panel('lining-back').polygon.some((p) => Math.abs(p.x - 305) < 1e-9)).toBe(true);
        // x3 = 35 + 300 + 59.65 = 394.65: lid crease inset point at 394.65 + 11.
        expect(panel('lid').polygon.some((p) => Math.abs(p.x - 405.65) < 1e-9)).toBe(true);
        // Tuck arc r 13, centre 13.5 from the wall edge: tip edge starts
        // at x3 + 13.35 = 408 at t=0.35 (default r 8 would start near 403).
        expect(panel('tuck').polygon.some((p) => Math.abs(p.x - 408) < 0.01 && Math.abs(p.y) < 0.01)).toBe(true);
    }, 60_000);

    // Local size sweep (not Pacdora readings): every dimension varied
    // alone and mixed, the flap formula must stay finite, glue must
    // stay on its measured tiers, dust must stay under its cap
    // and the overall must keep the sheet decomposition
    // width = glue + 2L + W - 1.2, height = tuckTip + 2W + 2D - 0.85
    // + dust at t=0.35.
    it('random-size sweep keeps the flap formula finite and capped', () => {
        const sizes: [number, number, number][] = [
            [31, 120, 161], [47, 69.5, 80], [72, 72, 97], [120, 120, 161],
            [180, 120, 161], [240, 120, 161], [300, 120, 161], [350, 120, 161],
            [400, 120, 200], [500, 120, 161], [120, 240, 161], [120, 60, 300],
            [200, 120, 342],
            [211, 97, 63], [165, 102, 83.5], [180, 180, 242], [360, 360, 483],
        ];
        for (const [length, width, depth] of sizes) {
            const params = { ...fresh, length, width, depth, thickness: 0.35, measuredEditorStock: 'white-250g' };
            const f = resolveFlaps(params);
            expect([13, 16, 19, 25, 35, 45], `${length}x${width}x${depth} glue`).toContain(f.glue);
            // The old min(L / 2, W / 2 + 13) was fitted on five exports; Pacdora's drawings of 2026-12-30 have whole
            // millimetres, half of the width and the tuck tip together at most (knife-188260.test.ts holds them).
            expect(Number.isInteger(f.dust), `${length}x${width}x${depth} dust`).toBe(true);
            expect(f.dust).toBeLessThanOrEqual(Math.ceil((width + f.tuck + 1) / 2));
            const r = generateDieline(params);
            expect(Number.isFinite(r.overallSize.width)).toBe(true);
            expect(Number.isFinite(r.overallSize.height)).toBe(true);
            expect(r.overallSize.width).toBeCloseTo(f.glue + 2 * length + width - 1.2, 3);
            const tuckTip = f.tuck + 0.5; // Pacdora's step at 0.35 mm (1.5 t would be 0.525)
            expect(r.overallSize.height).toBeCloseTo(tuckTip + 2 * width + 2 * depth - 0.85 + f.dust, 3);
        }
    }, 120_000);
});
