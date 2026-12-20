import type { BoxParams, DielineResult } from '../../../types/design';
import { buildDielineResult } from '../result';
import { tuckEndPanels } from './tuck';

export const REVERSE_TUCK_WHITE_050_PROFILE = '100010-white-paperboard-050-manufacture-v1';

const MATERIAL = 'white-paperboard';
const THICKNESS = 0.5;
const BLEED = 3;
const DUST_ANGLE = 13;
const DUST_GAP = 0.3;
const SHOULDER = 3;
const INSET = 0.5;
const LOCK_DROP = 0.75;

type MeasuredShape = {
    glue: number;
    tuck: number;
    lock: number;
    tuckRadius: number;
    dust: number;
    dustFoot: number;
    dustRadius: number;
};

const row = (glue: number, tuck: number, lock: number, tuckRadius: number, dust: number, dustFoot: number, dustRadius: number): MeasuredShape => ({
    glue,
    tuck,
    lock,
    tuckRadius,
    dust,
    dustFoot,
    dustRadius,
});

// Printed manufacture L × W × H, millimetres. Do not generalize from these vendor proofs.
const shapes: Readonly<Record<string, MeasuredShape>> = {
    '40.6,40.6,81.1': row(13, 11, 6, 6, 20, 4, 6),
    '60.6,60.6,101.1': row(13, 13, 6, 7, 30, 4, 9),
    '80.6,80.6,121.1': row(16, 13, 8, 7, 40, 6, 11),
    '50.6,50.6,51.1': row(13, 11, 6, 6, 25, 4, 7),
    '70.6,70.6,71.1': row(16, 13, 8, 7, 35, 6, 10),
    '90.6,90.6,91.1': row(16, 13, 8, 7, 45, 6, 12),
    '350,103,125': row(45, 25, 11, 13, 64, 9, 16),
};

type Corner = readonly [x: number, y: number, signX: number, signY: number, radius: number, sweep: number];

/**
 * The measured bleed cap is formed by two equal-angle cubic spans. Solve for
 * the first span's radial intersection and mirror it for the second.
 */
function bleedScale(theta: number, sweep: number): number {
    const a = sweep / 2;
    const q = Math.cos(a),
        s = Math.sin(a);
    const handle = (2 / 3) * Math.tan(sweep / 4);
    const xy = (t: number) => {
        const u = 1 - t;
        return [
            u ** 3 + 3 * t * u ** 2 + 3 * t ** 2 * u * (q + handle * s) + t ** 3 * q,
            3 * t * u ** 2 * handle + 3 * t ** 2 * u * (s - handle * q) + t ** 3 * s,
        ] as const;
    };
    const target = Math.min(theta, sweep - theta);
    let low = 0;
    let high = 1;
    for (let i = 0; i < 32; i++) {
        const t = (low + high) / 2;
        const [x, y] = xy(t);
        if (Math.atan2(y, x) < target) low = t;
        else high = t;
    }
    return Math.hypot(...xy((low + high) / 2));
}

function measuredBleed(result: DielineResult, { length: L, width: W, depth: H }: BoxParams, f: MeasuredShape): string {
    const R = f.tuckRadius,
        U = f.dustRadius,
        angle = (DUST_ANGLE * Math.PI) / 180,
        turn = Math.PI / 2 - angle;
    const near = W + f.tuck + THICKNESS - LOCK_DROP,
        far = near + H - THICKNESS;
    const sheet = result.overallSize.height;
    const x1 = f.glue + L,
        x2 = x1 + L + W,
        w2 = W - THICKNESS;
    const corner = (w: number, gap: number) => w - gap - SHOULDER - (f.dust - f.dustFoot - SHOULDER) * Math.tan(angle) - U * Math.tan(turn / 2);
    const quad = Math.PI / 2;
    const corners: readonly Corner[] = [
        [f.glue + INSET + R, R, -1, -1, R, quad],
        [x1 - INSET - R, R, 1, -1, R, quad],
        [x1 + W + INSET + R, sheet - R, -1, 1, R, quad],
        [x2 - INSET - R, sheet - R, 1, 1, R, quad],
        [x1 + corner(W, DUST_GAP), near - f.dust + U, 1, -1, U, turn],
        [x2 + w2 - corner(w2, DUST_GAP), near - f.dust + U, -1, -1, U, turn],
        [x1 + W - corner(W, DUST_GAP), far + f.dust - U, -1, 1, U, turn],
        [x2 + corner(w2, 0), far + f.dust - U, 1, 1, U, turn],
    ];

    // Only adjust offset-polyline vertices belonging to these eight corners;
    // straight edges and the glue seam offset stay as built by the shared engine.
    return result.bleedPath.replace(/([ML])(-?[0-9.]+) (-?[0-9.]+)/g, (point, cmd: string, px: string, py: string) => {
        const x = Number(px),
            y = Number(py);
        for (const [cx, cy, sx, sy, edgeRadius, sweep] of corners) {
            const r = edgeRadius + BLEED;
            const dx = sx * (x - cx),
                dy = sy * (y - cy),
                distance = Math.hypot(dx, dy);
            if (dx < 0 || dy < 0 || Math.abs(distance - r) > 0.03) continue;
            const theta = Math.atan2(dx, dy);
            if (theta > sweep) continue;
            const scale = (r * bleedScale(theta, sweep)) / distance;
            return `${cmd}${(cx + sx * dx * scale).toFixed(4)} ${(cy + sy * dy * scale).toFixed(4)}`;
        }
        return point;
    });
}

type ProfileSelection = { profile?: string; material?: string; sizeMode?: string };

/**
 * Explicit 2D route only. Return undefined for unsupported stock, dimensions,
 * or overrides so the caller may preserve its legacy behavior. Never opt in
 * just because dimensions match, and do not use this result for 3D.
 */
export function generateMeasuredReverseTuck2D(params: BoxParams, selection: ProfileSelection): DielineResult | undefined {
    if (
        selection.profile !== REVERSE_TUCK_WHITE_050_PROFILE ||
        selection.material !== MATERIAL ||
        selection.sizeMode !== 'manufacture' ||
        params.style !== 'reverse-tuck' ||
        params.unit !== 'mm' ||
        params.construction !== 'folding' ||
        params.thickness !== THICKNESS ||
        Object.keys(params.options ?? {}).length ||
        Object.keys(params.flapSizes ?? {}).some((key) => key !== 'standard') ||
        params.flapSizes?.standard === false
    )
        return undefined;

    const f = shapes[[params.length, params.width, params.depth].join(',')];
    if (!f) return undefined;

    const panels = tuckEndPanels(params, 'reverse', {
        ...f,
        glueAngle: 15,
        dustAngle: DUST_ANGLE,
        dustGap: DUST_GAP,
        dustShoulderWidth: SHOULDER,
        dustShoulderHeight: SHOULDER,
        dustLidGap: 3.5,
        dustLidTop: 4.5,
        dustLidFoot: 3.5,
        dustRelief: 0.65,
        dustOffset: THICKNESS,
        tuckGap: INSET,
        lockOffset: LOCK_DROP,
        lockNotch: 0.5,
        lockRadius: 0.5,
        bleed: BLEED,
    });
    const result = buildDielineResult(panels, { bleed: BLEED, tidyBleed: true });
    return { ...result, bleedPath: measuredBleed(result, params, f), dxfBleed: true };
}
