import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { boxStock, paperRange } from '../three/boxStock';
import { catalogueMeasurement } from './catalogueMeasurements';
import { generateDieline } from './index';
import { MAGNET_151040_REFERENCE } from './styles/magnet-flip-top-151040';
import { RHOMBUS_111100_REFERENCE } from './styles/rhombus-lid-base-111100';

/**
 * New10 Group C (2026-12-29): 111100 rhombus lid & base and 151040 magnet
 * flip top, built from the Pacdora DXFs downloaded signed-in on 2026-12-28
 * (sess-4090179603; fixtures below). Each DXF holds the blank twice offset
 * (30,60); the single blank is the design area. Expected numbers are the
 * DXF readings, never local output. Live material list, intermediate
 * thickness steps, other sizes and 3D were NOT read on Pacdora: those
 * checks below are local-only (formula/sweep), named as such in
 * docs/pacdora-new10-c-111100-151040.md.
 */

const rhombus = (thickness: number, length = 80, depth = 60): BoxParams => ({
    style: 'rhombus-lid-base-111100', length, width: length, depth, thickness,
    unit: 'mm', construction: 'folding', flapSizes: { standard: true },
});
const magnet = (thickness: number, length = 200.6, width = 100.9, depth = 50.45): BoxParams => ({
    style: 'magnet-flip-top-151040', length, width, depth, thickness,
    unit: 'mm', construction: 'folding', flapSizes: { standard: true },
});

/** Single-blank cut bounds + cut/crease lengths from a fixture DXF. */
function dxf(file: string, maxX: number, maxY: number): { width: number; height: number; cuts: number; folds: number } {
    const lines = readFileSync(`tests/fixtures/${file}`, 'utf8').split(/\r?\n/);
    type Ent = { type: string; codes: Record<string, string[]> };
    const ents: Ent[] = [];
    let cur: Ent | null = null;
    for (let i = 0; i + 1 < lines.length; i += 2) {
        const code = lines[i].trim();
        const value = lines[i + 1].trim();
        if (code === '0') {
            if (cur) ents.push(cur);
            cur = { type: value, codes: {} };
        } else if (cur) (cur.codes[code] ??= []).push(value);
    }
    if (cur) ents.push(cur);
    let minX = Infinity, minY = Infinity, hiX = -Infinity, hiY = -Infinity;
    const lengths: Record<string, number> = { cuts: 0, folds: 0 };
    const seen = new Set<string>();
    for (const e of ents) {
        const layer = e.codes['8']?.[0];
        if (layer !== 'cuts' && layer !== 'folds') continue;
        const x1 = Number(e.codes['10']?.[0]), y1 = Number(e.codes['20']?.[0]);
        if (x1 > maxX || y1 > maxY) continue;
        // Drop the duplicate blank offset by (30,60): its entities repeat
        // the first blank's, shifted.
        const num = (v: string | number | undefined) => v === undefined ? '' : Number(v).toFixed(3);
        const key = [layer, e.type, num(x1), num(y1), num(e.codes['11']?.[0]), num(e.codes['21']?.[0]),
            num(e.codes['40']?.[0])].join('|');
        const shifted = [layer, e.type, num(x1 - 30), num(y1 - 60),
            num(e.codes['11'] ? Number(e.codes['11'][0]) - 30 : undefined),
            num(e.codes['21'] ? Number(e.codes['21'][0]) - 60 : undefined),
            num(e.codes['40']?.[0])].join('|');
        if (seen.has(shifted)) continue;
        seen.add(key);
        if (e.type === 'LINE') {
            const x2 = Number(e.codes['11'][0]), y2 = Number(e.codes['21'][0]);
            lengths[layer] += Math.hypot(x2 - x1, y2 - y1);
            if (layer === 'cuts') {
                minX = Math.min(minX, x1, x2); hiX = Math.max(hiX, x1, x2);
                minY = Math.min(minY, y1, y2); hiY = Math.max(hiY, y1, y2);
            }
        } else if (e.type === 'ARC') {
            const r = Number(e.codes['40'][0]);
            let sweep = (Number(e.codes['51'][0]) - Number(e.codes['50'][0])) % 360;
            if (sweep < 0) sweep += 360;
            lengths[layer] += r * sweep * Math.PI / 180;
        }
    }
    return { width: hiX - minX, height: hiY - minY, cuts: lengths.cuts, folds: lengths.folds };
}

/** Total length of an SVG path made of M/L segments (our cut/crease paths). */
function pathLength(path: string): number {
    const tokens = path.match(/[MLZ]|-?\d+\.?\d*/g) ?? [];
    let total = 0;
    let prev: [number, number] | null = null;
    let start: [number, number] | null = null;
    for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] === 'Z') {
            if (prev && start) total += Math.hypot(start[0] - prev[0], start[1] - prev[1]);
            prev = start;
        } else if (tokens[i] === 'M' || tokens[i] === 'L') {
            const point: [number, number] = [Number(tokens[i + 1]), Number(tokens[i + 2])];
            if (tokens[i] === 'L' && prev) total += Math.hypot(point[0] - prev[0], point[1] - prev[1]);
            if (tokens[i] === 'M') start = point;
            prev = point;
            i += 2;
        }
    }
    return total;
}

const GRADES: [string, number][] = [
    ['white-210g', 0.27], ['white-250g', 0.35], ['white-300g', 0.42],
    ['white-350g', 0.5], ['white-400g', 0.55],
    ['kraft-120g', 0.14], ['kraft-190g', 0.26], ['kraft-250g', 0.33], ['kraft-350g', 0.46],
    ['art-200g', 0.2], ['art-350g', 0.32],
];
const FLUTES = ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
    'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
    'corrugated-bb', 'corrugated-bc', 'corrugated-ab'];

describe('111100 rhombus lid and base (DXF-measured)', () => {
    it.each(RHOMBUS_111100_REFERENCE.points.map((p) => [...p]))(
        'overall exact at t=%s', (t, w, h) => {
            const r = generateDieline(rhombus(t));
            expect(r.overallSize.width).toBeCloseTo(w, 2);
            expect(r.overallSize.height).toBeCloseTo(h, 2);
        });

    it.each([0.2, 0.5, 0.8])('cut/crease lengths match the t=%s DXF blank', (t) => {
        const ref = dxf(`pacdora-111100-80x60-white-${t}mm.dxf`, 360, 280);
        const r = generateDieline(rhombus(t));
        expect(r.overallSize.width).toBeCloseTo(ref.width, 2);
        expect(r.overallSize.height).toBeCloseTo(ref.height, 2);
        expect(Math.abs(pathLength(r.cutPath) - ref.cuts)).toBeLessThan(0.5);
        const creases = r.creasePaths.reduce((s, p) => s + pathLength(p), 0);
        expect(Math.abs(creases - ref.folds)).toBeLessThan(0.5);
        expect(r.bleed).toBe(3);
        expect(r.bleedPath).not.toBe('');
    });

    it('lid and base pieces, panels and labels', () => {
        const r = generateDieline(rhombus(0.5));
        expect(r.parts).toEqual(['lid', 'base']);
        expect(r.panels).toHaveLength(18);
        expect(r.panels.map((p) => p.name)).toContain('Lid Top');
        expect(r.panels.map((p) => p.name)).toContain('Base Bottom');
        // Lid side 83.5, base side 80 at t=0.5 (DXF wall creases).
        const lidWall = r.panels.find((p) => p.id === 'lid-wall-2')!;
        const xs = lidWall.polygon.map((p) => p.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(83.5, 3);
    });

    it('live material list: art + kraft-120 greyed, corrugated N/F on, E+ greyed', () => {
        // Pacdora live list read 2026-12-29 (coordinator): greyed = art
        // paper options, kraft-120g, corrugated E/B and thicker.
        for (const [slug] of GRADES) {
            const greyed = slug.startsWith('art-') || slug === 'kraft-120g';
            expect(boxStock(rhombus(0.5), slug)).toBe(greyed ? 'greyed' : 'on');
        }
        expect(boxStock(rhombus(0.5), 'white-custom')).toBe('on');
        expect(boxStock(rhombus(0.5), 'kraft-custom')).toBe('on');
        expect(boxStock(rhombus(0.5), 'art-custom')).toBe('greyed');
        for (const slug of FLUTES) {
            const on = ['corrugated-n', 'corrugated-f', 'corrugated-custom'].includes(slug);
            expect(boxStock(rhombus(0.5), slug)).toBe(on ? 'on' : 'greyed');
        }
        // Grades Pacdora does not list must not show at all.
        expect(boxStock(rhombus(0.5), 'kraft-200g')).toBe('none');
        expect(paperRange(rhombus(0.5), 'white-custom')).toEqual([0.2, 0.8]);
        expect(paperRange(rhombus(0.5), 'kraft-custom')).toEqual([0.2, 0.8]);
    });

    it('custom kraft t=0.5 DXF is the white t=0.5 blank (same geometry)', () => {
        const ref = dxf('pacdora-111100-80x60-kraft-custom-0.5mm.dxf', 360, 280);
        const r = generateDieline(rhombus(0.5));
        expect(r.overallSize.width).toBeCloseTo(ref.width, 2);
        expect(r.overallSize.height).toBeCloseTo(ref.height, 2);
        expect(Math.abs(pathLength(r.cutPath) - ref.cuts)).toBeLessThan(0.5);
        expect(r.bleed).toBe(3);
    });

    it('corrugated stock takes bleed 5, paper bleed 3 (corrugated unverified)', () => {
        const corr = generateDieline({ ...rhombus(1), construction: 'corrugated', measuredEditorStock: 'corrugated-n' });
        expect(corr.bleed).toBe(5);
        expect(Number.isFinite(corr.overallSize.width + corr.overallSize.height)).toBe(true);
    });

    it('every grade caliper and custom 0.1 steps generate finite, growing sheets (local formula)', () => {
        let prev = -Infinity;
        for (const [, t] of [...GRADES].sort((a, b) => a[1] - b[1])) {
            const r = generateDieline(rhombus(t));
            expect(Number.isFinite(r.overallSize.width + r.overallSize.height)).toBe(true);
            expect(r.overallSize.width).toBeGreaterThan(prev);
            prev = r.overallSize.width;
        }
        prev = -Infinity;
        for (let t = 0.2; t <= 0.801; t += 0.1) {
            const r = generateDieline(rhombus(Number(t.toFixed(2))));
            expect(r.overallSize.height).toBeGreaterThan(prev);
            prev = r.overallSize.height;
        }
    });

    it('size sweep stays finite and monotone (local only, not Pacdora-read)', () => {
        for (const L of [31, 47, 69.5, 80, 120, 160, 240]) {
            const r = generateDieline(rhombus(0.5, L, 60));
            expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
            expect(r.overallSize.width).toBeGreaterThan(4 * L);
        }
        for (const D of [20, 47, 60, 90, 180]) {
            const r = generateDieline(rhombus(0.5, 80, D));
            expect(Number.isFinite(r.overallSize.height)).toBe(true);
        }
    });

    it('catalogue preset opens at the DXF defaults', () => {
        const fresh = catalogueMeasurement(
            { ...rhombus(0.5), flapSizes: undefined }, 'rhombus-lid-and-base-box-111100');
        expect(fresh?.material).toBe('white-350g');
        expect(fresh?.params.length).toBe(80);
        expect(fresh?.params.depth).toBe(60);
    });
});

describe('151040 magnet flip top (DXF-measured)', () => {
    it.each(MAGNET_151040_REFERENCE.points.map((p) => [...p]))(
        'overall exact at t=%s', (t, w, h) => {
            const r = generateDieline(magnet(t));
            expect(r.overallSize.width).toBeCloseTo(w, 2);
            expect(r.overallSize.height).toBeCloseTo(h, 2);
            // Pacdora's overall label adds the rows up (flap D+t-1):
            // 351.55 / 352.15 / 352.75 at t=0.2/0.5/0.8, 0.157 over the
            // DXF cut bounds (live read 2026-12-29).
            expect(r.editorHeight?.labelMm).toBeCloseTo(h + 0.157, 2);
        });

    it.each([0.2, 0.5, 0.8])('cut/crease lengths match the t=%s DXF blank', (t) => {
        const ref = dxf(`pacdora-151040-200.6x100.9x50.45-white-${t}mm.dxf`, 302, 356);
        const r = generateDieline(magnet(t));
        expect(r.overallSize.width).toBeCloseTo(ref.width, 2);
        expect(r.overallSize.height).toBeCloseTo(ref.height, 2);
        // Arcs are sampled as polylines locally; allow the sampling loss.
        expect(Math.abs(pathLength(r.cutPath) - ref.cuts)).toBeLessThan(2);
        const creases = r.creasePaths.reduce((s, p) => s + pathLength(p), 0);
        expect(Math.abs(creases - ref.folds)).toBeLessThan(1);
        expect(r.bleed).toBe(3);
    });

    it('panels: lid with notch, ears, gusset wings, front face, magnet flap', () => {
        const r = generateDieline(magnet(0.5));
        expect(r.panels.map((p) => p.id)).toEqual(expect.arrayContaining([
            'base', 'lid', 'lid-ear-left', 'lid-ear-right', 'front-wall',
            'front-ear-left', 'front-ear-right', 'front-face', 'magnet-flap',
            'wing-left', 'wing-right',
        ]));
        const wing = r.panels.find((p) => p.id === 'wing-left')!;
        expect(wing.creases).toHaveLength(2);
        // DXF wing: hinge corners (1-t) inside the base corners, outer
        // corners a further 1.321 in.
        const ys = wing.polygon.map((p) => p.y);
        expect(Math.min(...ys)).toBeCloseTo(50.45 + 0.5, 3);
        expect(wing.polygon[1].y).toBeCloseTo(50.45 + 0.5 + 1.321, 3);
    });

    it('every paper grade selectable, every flute greyed, custom 0.2-0.8', () => {
        for (const [slug] of GRADES) expect(boxStock(magnet(0.5), slug)).toBe('on');
        for (const slug of FLUTES) expect(boxStock(magnet(0.5), slug)).toBe('greyed');
        expect(paperRange(magnet(0.5), 'white-custom')).toEqual([0.2, 0.8]);
    });

    it('every grade caliper and custom 0.1 steps: width constant, height +2t (local formula)', () => {
        for (const [, t] of GRADES) {
            const r = generateDieline(magnet(t));
            expect(r.overallSize.width).toBeCloseTo(301.5, 2);
            expect(r.overallSize.height).toBeCloseTo(350.993 + 2 * t, 2);
        }
        for (let t = 0.2; t <= 0.801; t += 0.1) {
            const tt = Number(t.toFixed(2));
            const r = generateDieline(magnet(tt));
            expect(r.overallSize.height).toBeCloseTo(350.993 + 2 * tt, 2);
        }
    });

    it('size sweep stays finite (local only, not Pacdora-read)', () => {
        const sizes: [number, number, number][] = [
            [69.5, 47, 31], [120, 80, 40], [200.6, 100.9, 50.45],
            [300, 150, 80], [47, 31, 20], [400, 200, 100],
        ];
        for (const [L, W, D] of sizes) {
            const r = generateDieline(magnet(0.5, L, W, D));
            expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
            expect(r.overallSize.width).toBeCloseTo(L + 2 * D, 1);
        }
    });

    it('catalogue preset opens at the DXF defaults', () => {
        const fresh = catalogueMeasurement(
            { ...magnet(0.5), flapSizes: undefined }, 'magnet-flip-top-box-151040');
        expect(fresh?.material).toBe('white-350g');
        expect(fresh?.params.length).toBe(200.6);
    });
    it('SVG/DXF exports carry the sheet size, no NaN', () => {
        for (const [params, w] of [[rhombus(0.5), '349.5'], [magnet(0.5), '301.5']] as const) {
            const sheet = generateDieline(params);
            const svg = dielineToSvg(sheet);
            expect(svg).toContain(w);
            expect(svg).not.toMatch(/NaN|Infinity/);
            const dxf = dielineToDxf(sheet);
            expect(dxf).toContain('SECTION');
            expect(dxf).not.toMatch(/NaN|Infinity/);
        }
    });
});
