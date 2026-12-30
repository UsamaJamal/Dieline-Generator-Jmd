import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import {
    clampFlipTop158230Dims, flipTop158230FlapDefaults, generateFlipTop158230,
    FLIP_TOP_158230_FLAP_GROUPS,
} from './styles/flip-top-158230';

// Pacdora 158230 (reference/158230-pacdora.json): default
// 50.6 x 11.1 x 91.6, 350g t0.5, overall 173 x 174.6195, bleed 3,
// DXF cut 877.97 (inspected editor 877.66), crease 622.88.
// Materials/custom-thickness/additional-size rows are absent from the
// inspection: not checked, no invented rows are asserted here.
const params = {
    style: 'flip-top-lock', flipTop158230: true, construction: 'folding',
    length: 50.6, width: 11.1, depth: 91.6, thickness: 0.5, unit: 'mm',
} as unknown as BoxParams;

function pathLength(d: string): number {
    const toks = [...d.matchAll(/([MLCZA])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi)]
        .map((m) => m[1] ? m[1].toUpperCase() : parseFloat(m[2]));
    let i = 0, cur: number[] | null = null, start: number[] | null = null, len = 0;
    const numberToken = () => {
        const value = toks[i++];
        if (typeof value !== 'number') throw new Error('Expected numeric SVG argument');
        return value;
    };
    const dist = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (i < toks.length) {
        const cmd = toks[i++] as string;
        if (cmd === 'M') { cur = [numberToken(), numberToken()]; start = cur; }
        else if (cmd === 'L') { const p = [numberToken(), numberToken()]; len += dist(cur!, p); cur = p; }
        else if (cmd === 'C') {
            const p0 = cur!, p1 = [numberToken(), numberToken()],
                p2 = [numberToken(), numberToken()],
                p3 = [numberToken(), numberToken()];
            const N = 100; let s = 0;
            for (let k = 0; k <= N; k++) {
                const u = k / N, v = 1 - u;
                const dx = 3 * v * v * (p1[0] - p0[0]) + 6 * v * u * (p2[0] - p1[0]) + 3 * u * u * (p3[0] - p2[0]);
                const dy = 3 * v * v * (p1[1] - p0[1]) + 6 * v * u * (p2[1] - p1[1]) + 3 * u * u * (p3[1] - p2[1]);
                s += (k === 0 || k === N ? 1 : k % 2 ? 4 : 2) * Math.hypot(dx, dy);
            }
            len += s / (3 * N); cur = p3;
        } else if (cmd === 'A') {
            if (!cur) throw new Error('Missing arc start');
            const rx = numberToken();
            i += 2; // radius Y and rotation
            const large = numberToken();
            i++; // sweep flag
            const p = [numberToken(), numberToken()];
            const chord = dist(cur, p);
            let ang = 2 * Math.asin(Math.min(1, chord / (2 * rx)));
            if (large) ang = 2 * Math.PI - ang;
            len += rx * ang; cur = p;
        } else if (cmd === 'Z') { len += dist(cur!, start!); cur = start; }
    }
    return len;
}

it('matches inspected overall, bleed and inner/outer at default', () => {
    const r = generateFlipTop158230(params);
    expect(r.overallSize.width).toBeCloseTo(173, 2);
    expect(r.overallSize.height).toBeCloseTo(174.62, 2);
    expect(r.bleed).toBe(3);
    expect(r.sizes?.inner).toEqual({ length: 50, width: 10, depth: 90 });
    expect(r.sizes?.outer).toEqual({ length: 51, width: 11.5, depth: 92 });
    expect(r.panels.map((p) => p.id)).toContain('lid-front');
    expect(r.panels.map((p) => p.id)).toContain('front');
    expect(r.panels.map((p) => p.id)).toContain('liner');
});

it('cut/crease lengths match the DXF entity sums', () => {
    const r = generateFlipTop158230(params);
    const cut = pathLength(r.cutPath);
    const crease = r.creasePaths.reduce((s, p) => s + pathLength(p), 0);
    expect(Math.abs(cut - 877.97)).toBeLessThan(0.02);
    expect(Math.abs(crease - 622.88)).toBeLessThan(0.02);
    expect(r.creasePaths).toHaveLength(11); // DXF fold lines
});

it('flap defaults match every inspected group/code at default', () => {
    expect(flipTop158230FlapDefaults(50.6, 11.1, 91.6, 0.5)).toMatchObject({
        lidW2: 11.1, lidD1: 22, lidL2: 10, lidD6: 9,
        windowX: 35, windowY: 27, windowT: 5, windowR: 4,
        tabD2: 7, tabD3: 5, tabD4: 2.5,
        tuckC: 11, tuckE: 6, tuckCX: 0.5, tuckY1: 0.75, tuckY2: 0.5,
        tuckCR1: 0.5, tuckCR: 6, tuckCT: 0,
        dustA: 12, dustAX: 2.5, dustAS: 2.5, dustS: 4, dustNX: 2, dustNY: 2,
        dustAR: 1, dustAX1: 0.3, dustATT: 0, dustR: 0.65,
        easyX1: 6, easyX2: 6, easyOffset: 0.5, bleed: 3,
    });
    expect(FLIP_TOP_158230_FLAP_GROUPS.map((g) => g.group))
        .toEqual(['Lid', 'Window', 'Tabs', 'Tuck', 'Dust', 'Easy open']);
});

it('editing flap values changes the drawing', () => {
    const base = generateFlipTop158230(params);
    for (const flapSizes of [
        { lidD1: 28 }, { lidD6: 12 }, { windowX: 25 }, { windowT: 10 },
        { tabD2: 10 }, { tuckC: 16 }, { tuckCT: 2 }, { dustA: 16 },
        { dustATT: 1 }, { easyX1: 12 }, { easyOffset: 2 }, { bleed: 5 },
    ]) {
        const r = generateFlipTop158230({ ...params, flapSizes } as BoxParams);
        expect(r.cutPath + r.creasePaths.join('') + r.bleedPath)
            .not.toBe(base.cutPath + base.creasePaths.join('') + base.bleedPath);
    }
});

it('enforces Pacdora limits L>=20, W>=10.6, W<=L, H>=1.2L', () => {
    expect(clampFlipTop158230Dims(10, 5, 10)).toEqual({ L: 20, W: 10.6, H: 24 });
    expect(clampFlipTop158230Dims(50, 80, 40)).toEqual({ L: 50, W: 50, H: 60 });
    expect(clampFlipTop158230Dims(50.6, 11.1, 91.6))
        .toEqual({ L: 50.6, W: 11.1, H: 91.6 });
    // Generator clamps too: out-of-range input draws the clamped size.
    const clamped = generateFlipTop158230(
        { ...params, length: 50, width: 80, depth: 40 } as BoxParams);
    const direct = generateFlipTop158230(
        { ...params, length: 50, width: 50, depth: 60 } as BoxParams);
    expect(clamped.overallSize).toEqual(direct.overallSize);
});

it('is parametric in L/W/H/t with sane overall growth', () => {
    const base = generateFlipTop158230(params);
    const biggerL = generateFlipTop158230({ ...params, length: 80, depth: 120 } as BoxParams);
    const biggerW = generateFlipTop158230({ ...params, width: 30 } as BoxParams);
    const biggerH = generateFlipTop158230({ ...params, depth: 150 } as BoxParams);
    const thicker = generateFlipTop158230({ ...params, thickness: 1 } as BoxParams);
    for (const r of [biggerL, biggerW, biggerH, thicker]) {
        expect(r.cutPath).not.toBe(base.cutPath);
        expect(Number.isFinite(r.overallSize.width)).toBe(true);
        expect(Number.isFinite(r.overallSize.height)).toBe(true);
    }
    expect(biggerL.overallSize.width).toBeGreaterThan(base.overallSize.width);
    expect(biggerW.overallSize.width).toBeGreaterThan(base.overallSize.width);
    expect(biggerH.overallSize.height).toBeGreaterThan(base.overallSize.height);
    // Width formula 3L+2W-2t: thicker stock narrows side-2/liner panels.
    expect(thicker.overallSize.width).toBeCloseTo(base.overallSize.width - 1, 2);
});
