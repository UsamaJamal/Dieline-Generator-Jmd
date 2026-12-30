import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { BoxParams, Pt } from '../../types/design';
import { arcPoints, pt } from './geometry';
import { generateDieline } from './index';

// CHEAP, BROAD overall-size regression for 310330. Where the full-geometry comparator
// (dividerMonolithicDxf.test.ts) checks a few sizes point-by-point, this one checks ONLY the
// overall W x H - read straight from each DXF's cut bbox - over every captured size, so it can
// sweep the whole input space (corners, shallow/deep, narrow/wide, thin/thick) without the ~3 min
// cost. It is what catches a mis-extrapolated size rule (tabWidth, ledge cap) the moment a size
// outside the catalogue band is exported. No DXF in the dirs -> skipped.
//
// The DXF cut layer carries the outline TWICE, offset by a constant (+30 x, +60 y) crop frame,
// so the cut bbox = true overall + (30, 60). True overall = bbox - (30, 60).
const OFFSET = pt(30, 60);
const DIRS = [
    path.resolve(__dirname, '../../../../pacdora-dxf-out/310330'),
    path.resolve(__dirname, '../../../../pacdora-dxf-out/310330-custom'),
    path.resolve(__dirname, '../../../../pacdora-dxf-out/310330-grid'),
];

function cutPoints(text: string): Pt[] {
    const L = text.split(/\r?\n/);
    const out: Pt[] = [];
    let type: string | null = null, layer: string | null = null;
    const f: Record<string, number> = {};
    const flush = () => {
        if (layer !== 'cuts') return;
        if (type === 'LINE') { out.push(pt(f['10'], f['20']), pt(f['11'], f['21'])); }
        if (type === 'ARC') {
            let [a0, a1] = [(f['50'] * Math.PI) / 180, (f['51'] * Math.PI) / 180];
            if (a1 <= a0) a1 += 2 * Math.PI;
            for (const p of arcPoints(pt(f['10'], f['20']), f['40'], a0, a1, Math.max(6, Math.ceil(((a1 - a0) * f['40']) / 1)))) out.push(p);
        }
    };
    for (let i = 0; i + 1 < L.length; i += 2) {
        const code = L[i].trim(), val = L[i + 1];
        if (code === '0') { flush(); type = val.trim(); layer = null; for (const k in f) delete f[k]; continue; }
        if (code === '8') { layer = val.trim(); continue; }
        if (['10', '20', '11', '21', '40', '50', '51'].includes(code)) f[code] = parseFloat(val);
    }
    flush();
    return out;
}

const matDims = (file: string) => {
    const m = file.match(/-(\d[\d.]*)x(\d[\d.]*)x(\d[\d.]*)_(.+)\.dxf$/);
    if (!m) return null;
    const label = m[4];
    const material = label.startsWith('white') ? label.replace(/-[\d.]+$/, '') : label.startsWith('e-') ? 'corrugated-e' : label;
    return { length: +m[1], width: +m[2], depth: +m[3], material, thickness: Number(label.match(/[\d.]+$/)![0]) };
};

const files = DIRS.flatMap((dir) =>
    fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.dxf')).map((file) => ({ dir, file })) : [],
);

// KNOWN divergence (see docs + dividerMonolithicDxf.test.ts), NOT a match: the lock-tab tip on a
// narrow box at the maximum caliper over-extends ~2 mm, which also widens the overall.
const KNOWN: Record<string, number> = {
    'divider-monolithic-310330-250x100x60_e-3.0.dxf': 2.1,
};

describe.skipIf(!files.length)('310330 overall size vs Pacdora DXF bbox', () => {
    it.each(files)('overall W x H matches Pacdora: $file', ({ dir, file }) => {
        const p = matDims(file)!;
        expect(p, file).not.toBeNull();
        const pts = cutPoints(fs.readFileSync(path.join(dir, file), 'utf8'));
        expect(pts.length, `${file}: no cut geometry`).toBeGreaterThan(0);
        const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
        const theirs = { width: Math.max(...xs) - Math.min(...xs) - OFFSET.x, height: Math.max(...ys) - Math.min(...ys) - OFFSET.y };
        const ours = generateDieline({ style: 'divider-monolithic', unit: 'mm', construction: 'folding', length: p.length, width: p.width, depth: p.depth, thickness: p.thickness, measuredEditorStock: p.material } as BoxParams).overallSize;
        // Pacdora rounds overall to 0.5 mm; allow a hair more for the duplicate-frame constant.
        const tol = KNOWN[file] ?? 0.6;
        expect(Math.abs(ours.width - theirs.width), `${file} width: ours ${ours.width} vs Pacdora ${theirs.width.toFixed(2)}`).toBeLessThan(tol);
        expect(Math.abs(ours.height - theirs.height), `${file} height: ours ${ours.height} vs Pacdora ${theirs.height.toFixed(2)}`).toBeLessThan(tol);
    });
});
