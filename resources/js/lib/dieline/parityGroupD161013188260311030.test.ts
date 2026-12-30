import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs } from '@/components/editor/dielineAnnotations';
import { flapMarks } from '@/components/editor/flapAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { registerMaterials, thicknessRange, withMaterialBoard, type RegisteredMaterial } from '../three/materials';
// Deployed library calipers (N0.8 F0.9 BE4.5, customs without a caliper):
// stock-switch starts must still land on the Pacdora values below.
registerMaterials(snapshot.materials.map((m) => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams, panelLetters } from './index';
import { svgPathToPolylines } from './svgPath';

/**
 * Group D parity 2026-12-28: 161013 double-ears lid, 188260 square lid,
 * 311030 inserts/dividers. No live Pacdora this round: only the Pacdora
 * evidence already in the repo is pinned as same-or-not —
 *  - 161013 DXFs white-350g t0.5 (841x416, bleed 3) and N t0.8
 *    (839.8x415.4, bleed 5), corrugated greyed sweep 2026-12-24
 *    (N + Custom only); paper grade enabled state/caliper beyond
 *    white-350g and custom starts are NOT Pacdora-checked.
 *  - 188260 DXFs white-350g t0.5, art-custom t0.2/0.3, N t1 / F t1.2
 *    (373x635, bleed 5), live grade overall + ranges 2026-12-28
 *    (white 210-400 on, kraft-120g greyed, E+ greyed, F only t1).
 *  - 311030 per-flute DXFs 2026-12-24 (fixtures added this round,
 *    sess-1385303146 downloads -49..-55), B edited t2.5/3 live and
 *    t2.9 screenshot (516.6x258), white/kraft custom t0.8 sheet 516.
 * Every enabled stock is swept every 0.1 mm inside its range; values
 * between measured points follow each generator's stepped/piecewise
 * formula and are local-only, never claimed Pacdora-same. The sweep
 * asserts finite geometry, stock bleed (paper 3 / corrugated 5),
 * stable panels, bleed bounds and overall dimension specs.
 * Found this round: 311030 stock switch used the deployed library
 * calipers N0.8/F0.9/BE4.5 (overall 510.2/510.6/520.5, F below its
 * range) and custom stocks clamped from the B board; and the thick-
 * flute tab arcs applied the offset centre on all four corners while
 * the DXFs offset only the left-front/right-back diagonal (cut up to
 * 0.09 mm off, exact-arc slit missing). Both fixed; DXF cut/crease/
 * bleed now match both ways under 0.01 mm on every flute.
 */
const MULTI = ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac',
    'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa',
    'corrugated-aca', 'corrugated-aaa'];
const PAPER: [string, number][] = [
    ['white-210g', .27], ['white-250g', .35], ['white-300g', .42],
    ['white-350g', .5], ['white-400g', .55], ['white-custom', .5],
    ['kraft-190g', .26], ['kraft-250g', .33], ['kraft-350g', .46], ['kraft-custom', .5],
    ['art-200g', .2], ['art-350g', .32], ['art-custom', .2],
];
type Box = {
    id: string; slug: string; seed: BoxParams; panels: number;
    enabled: [string, number][]; greyed: string[];
    ranges: Record<string, [number, number]>;
    evidence: [string, number, number, number, number][];
};
const BOXES: Box[] = [
    {
        id: '161013', slug: 'boxes-with-lid-double-ears', panels: 42,
        seed: { style: 'double-ears-lid-base', length: 202.6, width: 201.6, depth: 40.6, thickness: .5, unit: 'mm', construction: 'folding' },
        enabled: [...PAPER.slice(0, 6), ['kraft-120g', .14], ...PAPER.slice(6),
            ['corrugated-n', .8], ['corrugated-custom', .8]],
        greyed: ['corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c',
            'corrugated-be', 'corrugated-a', ...MULTI],
        ranges: {
            'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5],
            'corrugated-n': [.8, .8], 'corrugated-custom': [.8, .8],
        },
        evidence: [
            ['white-350g', .5, 841, 416, 3],
            ['corrugated-n', .8, 839.8, 415.4, 5], ['corrugated-custom', .8, 839.8, 415.4, 5],
        ],
    },
    {
        id: '188260', slug: 'square-box-with-lid', panels: 25,
        seed: { style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness: .5, unit: 'mm', construction: 'folding' },
        enabled: [...PAPER, ['corrugated-n', 1], ['corrugated-f', 1], ['corrugated-custom', 1]],
        greyed: ['kraft-120g', 'corrugated-e', 'corrugated-b', 'corrugated-c',
            'corrugated-be', 'corrugated-a', ...MULTI],
        ranges: {
            'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5],
            'corrugated-n': [.8, 1], 'corrugated-f': [1, 1], 'corrugated-custom': [.8, 1],
        },
        evidence: [
            ['white-250g', .35, 374.8, 636.15, 3], ['white-300g', .42, 374.66, 635.93, 3],
            ['white-350g', .5, 374.5, 635.75, 3], ['white-400g', .55, 374.4, 635.9, 3],
            ['kraft-190g', .26, 374.98, 636.6, 3], ['kraft-250g', .33, 374.84, 636.5, 3],
            ['kraft-350g', .46, 374.58, 635.84, 3],
            ['art-200g', .2, 375.1, 636.7, 3], ['art-350g', .32, 374.86, 636.5, 3],
            ['art-custom', .2, 375.1, 636.7, 3], ['art-custom', .3, 374.9, 636.55, 3],
            ['white-custom', .6, 373.8, 635.8, 3],
            ['corrugated-custom', .8, 373.4, 635.4, 5],
            ['corrugated-n', 1, 373, 635, 5], ['corrugated-f', 1, 373, 635, 5],
        ],
    },
    {
        id: '311030', slug: 'custom-dimensions-inserts-dividers-folds', panels: 19,
        seed: { style: 'divider-folds', length: 202, width: 154, depth: 52, thickness: 3, unit: 'mm', construction: 'folding' },
        enabled: [...PAPER.slice(0, 6), ['kraft-120g', .14], ...PAPER.slice(6),
            ['corrugated-n', 1], ['corrugated-f', 1.2], ['corrugated-e', 1.5],
            ['corrugated-b', 3], ['corrugated-c', 4], ['corrugated-be', 4],
            ['corrugated-a', 5], ['corrugated-custom', 1.5]],
        greyed: MULTI,
        ranges: {
            'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5],
            'corrugated-n': [.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2],
            'corrugated-b': [2.5, 3], 'corrugated-c': [3.5, 4], 'corrugated-be': [4, 5],
            'corrugated-a': [4.5, 5], 'corrugated-custom': [.8, 5],
        },
        evidence: [
            ['corrugated-n', 1, 511, 258, 5], ['corrugated-f', 1.2, 511.8, 258, 5],
            ['corrugated-e', 1.5, 512, 258, 5], ['corrugated-b', 3, 516, 258, 5],
            ['corrugated-c', 4, 519, 258, 5], ['corrugated-be', 4, 519, 258, 5],
            ['corrugated-a', 5, 522, 258, 5],
            // Pacdora's drawings of 2026-12-30: 515 at 2.5, 510.2 at 0.8, bleed 5 on paper too.
            ['corrugated-b', 2.5, 515, 258, 5], ['corrugated-b', 2.9, 516.6, 258, 5],
            ['white-custom', .8, 510.2, 258, 5], ['kraft-custom', .8, 510.2, 258, 5],
        ],
    },
];
const freshOf = (box: Box) => newBoxParams(catalogueMeasurement(box.seed, box.slug)!.params);
const bleedBounds = (path: string) => {
    const pts = svgPathToPolylines(path, { precise: true }).flatMap((p) => p.pts);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

describe('group D parity 161013/188260/311030 (2026-12-28)', () => {
    for (const box of BOXES) {
        it(`${box.id}: material list exact, greyed visible, starts and ranges`, { timeout: 300_000 }, () => {
            const fresh = freshOf(box);
            const groups = pickerMaterialGroups(fresh);
            expect(groups.map((g) => g.group), box.id)
                .toEqual(['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']);
            const items = groups.flatMap((g) => g.items);
            // Exact list: no extra admin grades, greyed stay visible disabled.
            expect(items.filter((i) => !i.disabled).map((i) => i.value).sort(), box.id)
                .toEqual(box.enabled.map(([s]) => s).sort());
            expect(items.filter((i) => i.disabled).map((i) => i.value).sort(), box.id)
                .toEqual([...box.greyed].sort());
            for (const [stock, start] of box.enabled) {
                const library = items.find((i) => i.value === stock)?.thicknessMm;
                expect(catalogueCaliper(fresh, stock, library), `${box.id} ${stock} start`).toBe(start);
                expect(withMaterialBoard(drawingForMaterial(fresh, stock), stock).thickness,
                    `${box.id} ${stock} board`).toBe(start);
            }
            for (const [stock, [min, max]] of Object.entries(box.ranges)) {
                const range = thicknessRange(fresh, stock)!;
                expect([range.min, range.max], `${box.id} ${stock} range`).toEqual([min, max]);
            }
        });

        it(`${box.id}: Pacdora evidence overall same, bleed and overall dims follow`, { timeout: 300_000 }, () => {
            const fresh = freshOf(box);
            for (const [stock, t, w, h, bleed] of box.evidence) {
                const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                const label = `${box.id} ${stock}@${t}`;
                expect(sheet.overallSize.width, label).toBeCloseTo(w, 6);
                expect(sheet.overallSize.height, label).toBeCloseTo(h, 6);
                expect(sheet.bleed, label).toBe(bleed);
                expect(sheet.panels, label).toHaveLength(box.panels);
                // Two-piece sheet (161013) dimensions each piece; one
                // sheet dimensions the whole overall.
                const dims = buildOverallDimensionSpecs(sheet).map((d) => d.valueMm);
                if (sheet.parts) {
                    expect(dims, label).toHaveLength(4);
                    expect(dims[3], label).toBeCloseTo(h, 6);
                    expect(dims[0] + dims[2] + 20, label).toBeCloseTo(w, 6);
                } else expect(dims, label).toEqual([w, h]);
                const bb = bleedBounds(sheet.bleedPath);
                expect(bb[0], label).toBeCloseTo(-bleed, 1);
                expect(bb[1], label).toBeCloseTo(-bleed, 1);
                expect(bb[2], label).toBeCloseTo(w + bleed, 1);
                expect(bb[3], label).toBeCloseTo(h + bleed, 1);
            }
        });

        it(`${box.id}: corrugated first, then paper — every stock every 0.1 regenerates`, { timeout: 300_000 }, () => {
            const fresh = freshOf(box);
            const ordered = [...box.enabled].sort(([a], [b]) =>
                Number(b.startsWith('corrugated-')) - Number(a.startsWith('corrugated-')));
            for (const [stock, start] of ordered) {
                const range = thicknessRange(fresh, stock)!;
                const bleed = stock.startsWith('corrugated-') || String(box.id) === '311030' ? 5 : 3;
                const thicknesses = range.max <= range.min
                    ? [start]
                    : Array.from({ length: Math.round((range.max - range.min) * 10) + 1 },
                        (_, i) => Math.round((range.min + i / 10) * 10) / 10);
                for (const t of thicknesses) {
                    const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                    const label = `${box.id} ${stock}@${t}`;
                    expect(sheet.cutPath + sheet.creasePaths.join(' ') + sheet.bleedPath, label)
                        .not.toMatch(/NaN|Infinity/);
                    expect(sheet.bleed, label).toBe(bleed);
                    expect(sheet.panels, label).toHaveLength(box.panels);
                    expect(sheet.overallSize.width, label).toBeGreaterThan(0);
                    expect(sheet.overallSize.height, label).toBeGreaterThan(0);
                    const dims = buildOverallDimensionSpecs(sheet).map((d) => d.valueMm);
                    if (sheet.parts) expect(dims[3], label)
                        .toBeCloseTo(sheet.overallSize.height, 6);
                    else expect(dims, label)
                        .toEqual([sheet.overallSize.width, sheet.overallSize.height]);
                }
            }
        });

        it(`${box.id}: local render — letters, blue flap labels, 3D open/mid/close`, { timeout: 300_000 }, () => {
            const fresh = freshOf(box);
            const sheet = generateDieline(fresh);
            const letters = panelLetters(sheet.panels);
            expect(letters.size, box.id).toBe(box.panels);
            expect(new Set(letters.values()).size, box.id).toBe(box.panels);
            expect(flapMarks(sheet, fresh, 'outside', null).length, box.id).toBeGreaterThanOrEqual(2);
            for (const p of [0, .5, 1]) {
                for (const piece of buildAssembly(fresh.style, sheet, p, fresh.thickness)) {
                    const b = pieceWorldBounds(piece);
                    const vals = [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z];
                    expect(vals.every(Number.isFinite), `${box.id} fold ${p}`).toBe(true);
                    expect(b.min.y, `${box.id} fold ${p} below table`).toBeGreaterThan(-1);
                }
            }
        });
    }

    it('311030: every flute DXF coordinates match cut, crease and bleed both ways', { timeout: 300_000 }, () => {
        const box = BOXES[2];
        const fresh = freshOf(box);
        type Pt = { x: number; y: number };
        const distSeg = (p: Pt, a: Pt, b: Pt) => {
            const dx = b.x - a.x, dy = b.y - a.y;
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
        };
        for (const [stock, t, file] of [
            ['corrugated-n', 1, 'n-1mm'], ['corrugated-f', 1.2, 'f-1.2mm'],
            ['corrugated-e', 1.5, 'e-1.5mm'], ['corrugated-b', 3, 'b-3mm'],
            ['corrugated-c', 4, 'c-4mm'], ['corrugated-be', 4, 'be-4mm'],
            ['corrugated-a', 5, 'a-5mm'],
        ] as const) {
            const result = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
            const lines = readFileSync(new URL(
                `../../fixtures/dielines/inserts-dividers-311030-202x154x52-corrugated-${file}-reference.dxf`,
                import.meta.url), 'utf8').split(/\r?\n/);
            type Ent = { type: string; layer: string; v: Record<string, number[]> };
            const ents: Ent[] = [];
            let inEntities = false;
            let cur: Ent | null = null;
            for (let i = 0; i + 1 < lines.length; i += 2) {
                const code = lines[i].trim(), value = lines[i + 1].trim();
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
            // DXF sheet -> generator sheet: cut x 30.., y 65..323 (258 tall).
            const map = (x: number, y: number): Pt => ({ x: x - 30, y: 323 - y });
            const entPts = (e: Ent): Pt[] => {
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
                return [];
            };
            const segsOf = (paths: { pts: Pt[]; closed?: boolean }[]) => paths.flatMap(({ pts, closed }) => [
                ...pts.slice(1).map((b, i): [Pt, Pt] => [pts[i], b]),
                ...(closed && pts.length > 2 ? [[pts[pts.length - 1], pts[0]] as [Pt, Pt]] : []),
            ]);
            const layers: Record<string, { pts: Pt[]; closed?: boolean }[]> = {
                cuts: svgPathToPolylines(result.cutPath, { precise: true }),
                folds: result.creasePaths.flatMap((d) => svgPathToPolylines(d, { precise: true })),
                bleeds: svgPathToPolylines(result.bleedPath, { precise: true }),
            };
            for (const layer of ['cuts', 'folds', 'bleeds']) {
                const segs = segsOf(layers[layer]);
                let worst = 0;
                for (const e of ents.filter((e) => e.layer === layer))
                    for (const p of entPts(e))
                        worst = Math.max(worst, Math.min(...segs.map(([a, b]) => distSeg(p, a, b))));
                const dxfSegs = segsOf(ents.filter((e) => e.layer === layer).map((e) => ({ pts: entPts(e) })));
                let back = 0;
                for (const path of layers[layer])
                    for (const p of path.pts)
                        back = Math.max(back, Math.min(...dxfSegs.map(([a, b]) => distSeg(p, a, b))));
                expect(worst, `${stock} ${layer} DXF->ours`).toBeLessThan(0.01);
                expect(back, `${stock} ${layer} ours->DXF`).toBeLessThan(0.01);
            }
        }
    });
});
