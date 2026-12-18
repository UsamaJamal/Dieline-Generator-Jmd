import type { BoxParams, DielineResult, FlapKey, Panel } from '../../../types/design';
import { pt, rect, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';

/** Dimensions from the 300 × 200 × 60 mm reference; derived values adapt to board thickness. */
export function fefco0331Values(params: BoxParams) {
    const { D, t } = dims(params);
    const read = (key: FlapKey, fallback: number, max: number) => {
        const value = params.flapSizes?.[key];
        return clamp(typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : fallback, 0, max);
    };
    return {
        telescopeTrayCorner: read('telescopeTrayCorner', 2 * D + 3 * t, D * 4),
        telescopeLidCorner: read('telescopeLidCorner', 2 * D + 5 * t, D * 4),
        telescopeShared: read('telescopeShared', 2 * t, 20),
        telescopeLidHeight: read('telescopeLidHeight', D + t, D * 2),
        // Pacdora's 1.5 mm clearance keeps the corner slit off the side-wall edge.
        telescopeFoldOffset: read('telescopeFoldOffset', 1.5, 10),
        telescopeSpacing: read('telescopeSpacing', 30, 100),
        bleed: read('bleed', 5, 20),
    };
}

/** Two trays with rolled walls on opposite axes, matching the reference's two separate sheets. */
export function generateFefco0331(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params), v = fefco0331Values(params);
    const baseH = D + t, roll = Math.max(0.1, v.telescopeShared), offset = Math.min(v.telescopeFoldOffset, baseH / 4);
    const baseExt = Math.max(baseH + roll + 0.1, v.telescopeTrayCorner);
    const lidH = Math.max(0.1, v.telescopeLidHeight), lidExt = Math.max(lidH + roll + 0.1, v.telescopeLidCorner);
    const lidL = L + 4 * t, lidW = W + 4 * t;
    const baseX = baseH, baseY = baseExt;
    const lidX = L + 2 * baseH + v.telescopeSpacing + lidExt;
    const lidY = lidH + (W + 2 * baseExt - lidW - 2 * lidH) / 2;
    const panels: Panel[] = [];
    const add = (part: 'base' | 'lid', id: string, polygon: Panel['polygon'], parentId?: string, a?: ReturnType<typeof pt>, b?: ReturnType<typeof pt>, angle = 90, stage: [number, number] = [0, 0.65]) => {
        panels.push({ id: `${part}-${id}`, name: `${part} ${id}`, part, polygon, side: 'outside', foldAngle: parentId ? angle : 0, ...(parentId && a && b ? { parentId: `${part}-${parentId}`, hinge: hinge(a, b), foldStage: stage } : {}) });
    };
    add('base', 'base', rect(baseX, baseY, L, W));
    for (const [name, s] of [['back', -1], ['front', 1]] as const) {
        const y = s < 0 ? baseY : baseY + W, outer = y + s * baseH, shoulder = outer + s * roll, end = y + s * baseExt;
        const strip = (a: number, b: number) => rect(baseX, Math.min(a, b), L, Math.abs(b - a));
        add('base', name, strip(y, outer), 'base', pt(baseX, y), pt(baseX + L, y), 90, [0.3, 0.6]);
        add('base', `${name}-shoulder`, strip(outer, shoulder), name, pt(baseX, outer), pt(baseX + L, outer), 90, [0.65, 1]);
        add('base', `${name}-inner`, strip(shoulder, end), `${name}-shoulder`, pt(baseX, shoulder), pt(baseX + L, shoulder), 90, [0.65, 1]);
    }
    for (const [side, s] of [['left', -1], ['right', 1]] as const) {
        const x = s < 0 ? baseX : baseX + L;
        add('base', side, rect(s < 0 ? x - baseH : x, baseY, baseH, W), 'base', pt(x, baseY), pt(x, baseY + W), 90, [0, 0.3]);
        for (const [end, y] of [['back', baseY], ['front', baseY + W]] as const) {
            const top = end === 'back' ? y - baseExt : y;
            const width = Math.max(0.1, baseH - offset);
            const xx = s < 0 ? x - baseH : x + offset;
            add('base', `corner-${end}-${side}`, rect(xx, top, width, baseExt), side, pt(xx, y), pt(xx + width, y), 90, [0.12, 0.3]);
        }
    }
    add('lid', 'base', rect(lidX, lidY, lidL, lidW));
    for (const [side, s] of [['left', -1], ['right', 1]] as const) {
        const x = s < 0 ? lidX : lidX + lidL, outer = x + s * lidH, shoulder = outer + s * roll, end = x + s * lidExt;
        const strip = (a: number, b: number) => rect(Math.min(a, b), lidY, Math.abs(b - a), lidW);
        add('lid', side, strip(x, outer), 'base', pt(x, lidY), pt(x, lidY + lidW), 90, [0.3, 0.6]);
        add('lid', `${side}-shoulder`, strip(outer, shoulder), side, pt(outer, lidY), pt(outer, lidY + lidW), 90, [0.65, 1]);
        add('lid', `${side}-inner`, strip(shoulder, end), `${side}-shoulder`, pt(shoulder, lidY), pt(shoulder, lidY + lidW), 90, [0.65, 1]);
    }
    for (const [end, s] of [['back', -1], ['front', 1]] as const) {
        const y = s < 0 ? lidY : lidY + lidW;
        add('lid', end, rect(lidX, s < 0 ? y - lidH : y, lidL, lidH), 'base', pt(lidX, y), pt(lidX + lidL, y), 90, [0, 0.3]);
        for (const [side, x] of [['left', lidX], ['right', lidX + lidL]] as const) {
            const xx = side === 'left' ? x - lidExt : x, span = lidExt;
            const yy = s < 0 ? y - lidH : y + offset;
            const height = Math.max(0.1, lidH - offset);
            add('lid', `corner-${end}-${side}`, rect(xx, yy, span, height), end, pt(x, yy), pt(x, yy + height), 90, [0.12, 0.3]);
        }
    }
    return buildDielineResult(panels, { parts: ['base', 'lid'], combinedSheet: true, bleed: v.bleed });
}
