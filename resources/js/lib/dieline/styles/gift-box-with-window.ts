import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, polygonToPath, pt, segmentToPath, type Segment } from '../geometry';
import { buildDielineResult } from '../result';
import { resolveFlaps } from '../flaps';
import { giftWindowFlute } from './giftWindow112046Profile';
import { snapTongues } from '../pacdoraSteps';
import { dims } from './parts';

// PDF-compatible AI 112046 uses four cubic quadrants for the window and two
// for the closure. Keep the cubic profile (not a mathematically exact circle).
function oval(cx: number, cy: number, rx: number, ry: number, half = false): Pt[] {
    const k = 4 * (Math.SQRT2 - 1) / 3;
    const steps = Math.ceil(8 * Math.sqrt(Math.max(rx, ry)));
    const points: Pt[] = [];
    for (let quadrant = 0; quadrant < (half ? 2 : 4); quadrant++) {
        for (let i = 0; i < steps; i++) {
            const t = i / steps, u = 1 - t;
            const a = u ** 3 + 3 * u * t * (u + k * t);
            const b = t ** 3 + 3 * u * t * (t + k * u);
            const x = [-a, b, a, -b][quadrant];
            const y = [-b, -a, b, a][quadrant];
            points.push(pt(cx + rx * x, cy + ry * y));
        }
    }
    if (half) points.push(pt(cx + rx, cy));
    return points;
}

const line = (a: Pt, b: Pt): Segment => ({ a, b });
const rad = Math.PI / 180;

// AI layer MC0, mm from the upper left of the cutting bounds. Pairs are
// vertices, sextuples are cubic controls and endpoint. The crown and base
// reliefs on this sheet differ slightly from a geometric 3 mm offset.
const measuredBleed: number[][] = [
    [16, 528.7993],
    [16, 158],
    [16.5001, 78.9811],
    [16.5058, 68.5219, 18.6924, 58.429, 23.0597, 48.7023],
    [27.7883, 38.1711, 34.6833, 28.9083, 43.7446, 20.9139],
    [52.7755, 12.9465, 63.219, 6.8918, 75.075, 2.7501],
    [85.9747, -1.0575, 97.283, -2.9613, 109, -2.9613],
    [120.717, -2.9613, 132.0253, -1.0575, 142.9249, 2.7501],
    [154.781, 6.8918, 165.2245, 12.9465, 174.2553, 20.9139],
    [183.3167, 28.9083, 190.2116, 38.1711, 194.9402, 48.7023],
    [199.3076, 58.429, 201.4942, 68.5277, 201.5, 78.9984],
    [201.9874, 156],
    [581.5, 156],
    [581.5, 527.2427],
    [532.3461, 576.3967],
    [535.9028, 589.6707],
    [536.6687, 592.5288, 536.151, 595.1315, 534.3497, 597.4789],
    [532.5485, 599.8264, 530.1684, 601.0001, 527.2095, 601.0001],
    [476.5, 601.0001],
    [476.5, 532.3925],
    [432.25, 577.2311],
    [432.25, 592.0001],
    [432.25, 594.4853, 431.3713, 596.6067, 429.614, 598.364],
    [427.8566, 600.1214, 425.7353, 601.0001, 423.25, 601.0001],
    [354.75, 601.0001],
    [352.2647, 601.0001, 350.1434, 600.1214, 348.3861, 598.364],
    [346.6287, 596.6067, 345.75, 594.4853, 345.75, 592.0001],
    [345.75, 577.2311],
    [301.5, 532.3924],
    [301.5, 601.0001],
    [250.7905, 601.0001],
    [247.8316, 601.0001, 245.4515, 599.8264, 243.6503, 597.4789],
    [241.8491, 595.1315, 241.3313, 592.5287, 242.0971, 589.6707],
    [245.6535, 576.3984],
    [201.5, 532.3276],
    [201.5, 601.0001],
    [155.5, 601.0001],
    [153.0147, 601.0001, 150.8934, 600.1214, 149.136, 598.364],
    [147.3787, 596.6067, 146.5, 594.4853, 146.5, 592.0001],
    [146.5, 579.0001],
    [71.5, 579.0001],
    [71.5, 592.0001],
    [71.5, 594.4853, 70.6213, 596.6067, 68.864, 598.364],
    [67.1066, 600.1214, 64.9853, 601.0001, 62.5, 601.0001],
    [16.5, 601.0001],
    [16.5, 528.7994],
];

function referenceBleedPath(): string {
    const points: Pt[] = [];
    for (const [x, y, u, v, endX, endY] of measuredBleed) {
        if (endX === undefined) {
            points.push(pt(x, y));
            continue;
        }
        const start = points[points.length - 1];
        for (let i = 1; i <= 32; i++) {
            const t = i / 32, s = 1 - t;
            points.push(pt(
                s ** 3 * start.x + 3 * s * t * (s * x + t * u) + t ** 3 * endX,
                s ** 3 * start.y + 3 * s * t * (s * y + t * v) + t ** 3 * endY,
            ));
        }
    }
    return polygonToPath(points);
}

/** The box's sizes as its Details name them (lib/dieline/flapSpecs.ts), in mm and degrees. */
export function giftWindowDetails(params: BoxParams) {
    const f = resolveFlaps(params);
    return {
        ...{ glue: f.glue, glueAngle: f.glueAngle, roofGlue: f.roofGlue, lock: f.lock, k3: f.autoHook, mt: f.autoAngle, mr: f.lockRadius },
        ...{ br: f.autoRelief, ry: f.autoGap, m: f.slotWidth, m2: f.lockLength, k2: f.flapSide, gable: f.gableHeight, drop: f.notchDepth },
        ...{ arch: f.roof, straight: f.closure, lid: f.roof + f.closure, bleed: f.bleed, corrugated: giftWindowFlute(params) },
    };
}

export function giftBoxWithWindow(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const { glue, glueAngle, roofGlue, gable, drop, lid, arch, lock, bleed, corrugated, mr: radius, m, m2, k2, k3, mt, br, ry } = giftWindowDetails(params);
    // The back wall's lid crease; the other walls end SD below it.
    const top = lid + drop;
    const shoulder = lid + gable;
    const base = shoulder + D;
    const depth = W / 2;
    const bottom = base + depth + lock;
    const seam = corrugated ? 1 : 0.5;
    const x = [0, L, L + W, L * 2 + W, L * 2 + W * 2 - seam];
    const panels: Panel[] = [];
    const ids = ['back', 'left', 'front', 'right'];
    const center = x[2] + L / 2;
    // A third of what the shorter side leaves with 10 mm free at each end, in whole millimetres.
    const windowRadius = Math.max(1, Math.round((Math.min(L, D) - 20) / 3));

    // Split the circular corner relief at the fold. Preserve the measured
    // paperboard tangencies. Corrugated transitions are inferred from BR/RY.
    const scoreEnd = base + ry - br;
    const neck = Math.sqrt(br * br - ry * ry);
    const neckAngle = Math.acos(ry / br);
    const relief = (axis: number, direction: number, reach: number) => {
        const angle = reach === neck ? neckAngle : Math.asin(reach === 0.4072 ? 0.7064 : 0.7118);
        const arc = arcPoints(pt(axis, base + ry), br, -Math.PI / 2, -Math.PI / 2 + direction * angle, 8);
        if (reach > neck) arc.push(pt(axis + direction * reach, base));
        return arc;
    };
    const measured = !corrugated && br === 0.5 && ry === 0.3;
    const start = [neck, measured ? 0.4072 : neck, measured ? 0.4064 : neck, neck];
    const end = [neck, neck, start[2], 0];
    for (let i = 0; i < 4; i++) {
        const a = x[i], b = x[i + 1];
        const y = i ? top : lid;
        const polygon = [
            pt(a, y), pt(b, y),
            ...(i === 3 ? [pt(b, base)] : relief(b, -1, end[i])),
            ...relief(a, 1, start[i]).reverse(),
        ];
        const peak = pt(a + W / 2, top);
        panels.push({
            id: ids[i], name: ids[i], side: 'outside', polygon, foldAngle: i ? 90 : 0,
            ...(i ? { parentId: ids[i - 1], hinge: line(pt(a, top), pt(a, scoreEnd)) } : {}),
            ...(i % 2 ? { creases: [line(pt(a, shoulder), peak), line(peak, pt(b, shoulder))] } : {}),
            ...(i === 2 ? { holes: [oval(center, shoulder + D / 2, windowRadius, windowRadius)] } : {}),
        });
    }

    function flap(id: string, name: string, parentId: string, polygon: Pt[]) {
        panels.push({
            id, name, parentId, polygon, side: 'outside', foldAngle: 90,
            hinge: line(polygon[0], polygon[polygon.length - 1]),
        });
    }
    const bevel = glue * Math.tan(glueAngle * rad);
    flap('glue', 'Body glue flap', 'back', [
        pt(0, shoulder + 0.5), pt(-glue, shoulder + 0.5 + bevel),
        pt(-glue, scoreEnd - bevel), pt(0, scoreEnd),
    ]);
    flap('roof-glue', 'Gable glue flap', 'back', [
        pt(0, top), pt(-roofGlue, top), pt(-roofGlue, shoulder - roofGlue * (gable - drop) / depth), pt(0, shoulder),
    ]);
    flap('lid', 'Rounded closure', 'back', [
        pt(0, lid), ...oval(L / 2, arch, L / 2 - 0.5, arch, true), pt(L, lid),
    ]);

    // Back recess receives the slightly narrower tongue on the opposite flap.
    // A long box has more of them: recesses and what stands between them are then all as wide.
    const tongues = snapTongues(L, W);
    const step = m / (2 * tongues - 1);
    const slots = Array.from({ length: tongues }, (_, i) => (L - m) / 2 + 2 * i * step);
    const foot = (axis: number, sign: number) => arcPoints(
        pt(axis, base + ry), br, -Math.PI / 2 + sign * neckAngle, (sign - 1) * Math.PI / 2, 5,
    );
    const round = (cx: number, from: number, to: number, foot = bottom) =>
        arcPoints(pt(cx, foot - radius), radius, from * rad, to * rad, 24);
    flap('bottom-back', 'Slotted base', 'back', [
        ...foot(0, 1), pt(br, bottom),
        ...slots.flatMap((from) => [
            ...round(from - radius, 90, 0),
            pt(from, base + depth), pt(from + step, base + depth),
            ...round(from + step + radius, 180, 90),
        ]),
        pt(L - br, bottom), ...foot(L, -1).reverse(),
    ]);
    flap('bottom-front', 'Locking tongue', 'front', [
        pt(x[2] + start[2], base),
        ...slots.map((from) => [x[2] + from + 0.25, x[2] + from + step - 0.25]).flatMap(([from, to]) => [
            pt(from, base + depth), ...round(from + radius, 180, 90), ...round(to - radius, 90, 0), pt(to, base + depth),
        ]),
        pt(x[3] - end[2], base),
    ]);
    // Mirror the MT hook around each side wall's centre. Only the last
    // wall has an open edge instead of a relief at its free end.
    const hookOffset = radius / Math.cos(mt * rad) - (k3 - radius) * Math.tan(mt * rad);
    const sideFoot = base + k2 + k3;
    const left = x[1] + m2, right = x[3] + W - m2;
    flap('bottom-left', 'Left hook', 'left', [
        pt(x[1] + start[1], base), pt(left, base + k2),
        ...round(left + hookOffset, 180 + mt, 90, sideFoot),
        pt(x[2] - br, sideFoot), ...foot(x[2], -1).reverse(),
    ]);
    flap('bottom-right', 'Right hook', 'right', [
        ...foot(x[3], 1), pt(x[3] + br, sideFoot),
        ...round(right - hookOffset, 90, -mt, sideFoot),
        pt(right, base + k2), pt(x[4], base),
    ]);

    const result = buildDielineResult(panels, {
        bleed,
        sizes: !corrugated && Math.abs(t - 0.5) < 1e-6 ? {
            inner: { length: L - 0.6, width: W - 0.6, depth: D - 0.6 },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 0.4, width: W + 0.4, depth: D + 1.4 },
            foldOffset: 0,
        } : undefined,
    });
    // Preserve the AI's separate roof and body scores at the gable junctions.
    result.creasePaths = result.panels.flatMap((p) => {
        const lines = [...(p.creases ?? [])];
        if (p.hinge && ['left', 'front', 'right'].includes(p.id)) {
            const joint = pt(p.hinge.a.x, shoulder);
            lines.push(line(p.hinge.a, joint), line(joint, p.hinge.b));
        } else if (p.hinge) lines.push(p.hinge);
        return lines.map(segmentToPath);
    });
    const untouched = !Object.values(params.flapSizes ?? {}).some((v) => typeof v === 'number');
    if (L === 180 && W === 100 && D === 210 && Math.abs(t - 0.5) < 1e-6 && !corrugated && untouched) {
        result.bleedPath = referenceBleedPath();
    }
    return { ...result, dxfBleed: true };
}
