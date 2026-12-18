import type { BoxParams, DielineResult, FlapKey, Panel } from '../../../types/design';
import { pt, rect, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';

/** Reference dimensions in mm. The screenshots show the 300 × 200 × 60 mm net at 1 mm board. */
export function fefco0300Values(params: BoxParams): Record<'telescopeFit' | 'telescopeTrayCorner' | 'telescopeLidCorner' | 'telescopeShared' | 'telescopeLidHeight' | 'telescopeFoldOffset' | 'telescopeSpacing' | 'bleed', number> {
    const { D, t } = dims(params);
    const take = (key: FlapKey, initial: number, min: number, max: number) => {
        const value = params.flapSizes?.[key];
        return clamp(typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : initial, min, max);
    };
    return { telescopeFit: take('telescopeFit', 6 * t, 0, 25), telescopeTrayCorner: take('telescopeTrayCorner', D + 2 * t, 3, D * 2), telescopeLidCorner: take('telescopeLidCorner', D + 3.5 * t, 3, D * 2), telescopeShared: take('telescopeShared', 1.5 * t, 0, 10), telescopeLidHeight: take('telescopeLidHeight', D + 2.5 * t, 3, D * 2), telescopeFoldOffset: take('telescopeFoldOffset', t, 0, 10), telescopeSpacing: take('telescopeSpacing', 15, 0, 100), bleed: take('bleed', 5, 0, 20) };
}

function tray(part: 'base' | 'lid', x: number, length: number, width: number, height: number, corner: number, offset: number): Panel[] {
    const floor = `${part}-base`, y = height;
    const wall = (name: string, polygon: Panel['polygon'], a: ReturnType<typeof pt>, b: ReturnType<typeof pt>): Panel => ({ id: `${part}-${name}`, name: `${part} ${name}`, polygon, hinge: hinge(a, b), parentId: floor, foldAngle: 90, side: 'outside', part, foldStage: name === 'left' || name === 'right' ? [0.3, 0.62] : [0.72, 1] });
    const panels: Panel[] = [
        { id: floor, name: `${part} panel`, polygon: rect(x, y, length, width), foldAngle: 0, side: 'outside', part },
        wall('back', rect(x, 0, length, height), pt(x, y), pt(x + length, y)),
        wall('front', rect(x, y + width, length, height), pt(x, y + width), pt(x + length, y + width)),
        wall('left', rect(x - height, y, height, width), pt(x, y), pt(x, y + width)),
        wall('right', rect(x + length, y, height, width), pt(x + length, y), pt(x + length, y + width)),
    ];
    // The four corners extend from the side walls. Their free edges create the
    // vertical slots beside the long walls, as in the reference sheet.
    const slit = Math.min(offset, height / 4);
    const flapWidth = clamp(2 * height - corner, 1, height - slit);
    for (const [name, side, xx, yy, creaseY] of [
        ['back-left', 'left', x - height, 0, y], ['back-right', 'right', x + length + height - flapWidth, 0, y],
        ['front-left', 'left', x - height, y + width, y + width], ['front-right', 'right', x + length + height - flapWidth, y + width, y + width],
    ] as const) {
        panels.push({ id: `${part}-corner-${name}`, name: `${part} corner ${name}`, polygon: rect(xx, yy, flapWidth, height), hinge: hinge(pt(xx, creaseY), pt(xx + flapWidth, creaseY)), parentId: `${part}-${side}`, foldAngle: 90, side: 'inside', part, foldStage: [0, 0.25] });
    }
    return panels;
}

export function generateFefco0300(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params), v = fefco0300Values(params);
    const baseL = L + 2 * t, baseW = W + 4 * t, baseH = D + t;
    const lidL = baseL + v.telescopeFit, lidW = baseW + v.telescopeFit + v.telescopeShared, lidH = v.telescopeLidHeight;
    const baseX = baseH, lidX = baseL + 2 * baseH + v.telescopeSpacing + lidH;
    return buildDielineResult([...tray('base', baseX, baseL, baseW, baseH, v.telescopeTrayCorner, v.telescopeFoldOffset), ...tray('lid', lidX, lidL, lidW, lidH, v.telescopeLidCorner, v.telescopeFoldOffset)], { parts: ['base', 'lid'], combinedSheet: true, bleed: v.bleed });
}
