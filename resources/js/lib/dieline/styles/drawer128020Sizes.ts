import type { BoxParams } from '../../../types/design';

export type DrawerGift128020SizeMode = 'manufacture' | 'inside' | 'outer';

// Change one Manufacture field at a time. Bounds at other cross-sections
// and on other stocks have not been measured.
export function drawer128020Limits(params: BoxParams, material = params.measuredEditorStock) {
    if (!params.drawer128020 || params.style !== 'drawer' || material !== 'white-210g'
        || params.unit !== 'mm' || params.thickness !== 0.27
        || (params.drawer128020SizeMode ?? 'manufacture') !== 'manufacture') return undefined;
    const { length, width, depth } = params;
    return {
        length: width === 241.6 && depth === 61 ? { min: 48.8, max: 2000 } : undefined,
        width: length === 341.6 && depth === 61 ? { min: 48.8, max: 2000 } : undefined,
        depth: length === 341.6 && width === 241.6 ? { min: 10.5, max: 241.6 } : undefined,
    };
}

// Pacdora 128020 Info, Manufacture 341.6 × 241.6 × 61 mm.
// [thickness, Inner minus Manufacture, Outer minus Manufacture].
// Preserve changes of slope and sudden drops at 1.5, 2.3 and 3 mm.
// Collinear 0.1 mm readings are covered by the full step test.
// For unmeasured intermediate calipers keep the previous linear fallback.
const SIZE_OFFSET_ANCHORS: [number, [number, number, number], [number, number, number]][] = [
    [0.2, [-40.6, -40.6, -0.4], [0.4, 1, 0.6]],
    [0.26, [-40.82, -40.82, -0.52], [0.48, 1.26, 0.74]],
    [0.27, [-40.84, -40.84, -0.54], [0.51, 1.32, 0.78]],
    [0.3, [-40.9, -40.9, -0.6], [0.6, 1.5, 0.9]],
    [0.32, [-41.04, -41.04, -0.64], [0.56, 1.52, 0.88]],
    [0.33, [-41.06, -41.06, -0.66], [0.59, 1.58, 0.92]],
    [0.35, [-41.1, -41.1, -0.7], [0.65, 1.7, 1]],
    [0.4, [-41.3, -41.3, -0.8], [0.7, 1.9, 1.1]],
    [0.42, [-41.34, -41.34, -0.84], [0.76, 2.02, 1.18]],
    [0.46, [-41.52, -41.52, -0.92], [0.78, 2.16, 1.24]],
    [0.5, [-41.6, -41.6, -1], [0.9, 2.4, 1.4]],
    [0.55, [-41.8, -41.8, -1.1], [0.95, 2.6, 1.5]],
    [0.6, [-41.9, -41.9, -1.2], [1.1, 2.9, 1.7]],
    [0.7, [-42.3, -42.3, -1.4], [1.2, 3.3, 1.9]],
    [0.8, [-42.6, -42.6, -1.6], [1.4, 3.8, 2.2]],
    [0.9, [-42.9, -42.9, -1.8], [1.6, 4.3, 2.5]],
    [1, [-43, -43, -2], [2, 5, 3]],
    [1.2, [-43.4, -43.4, -2.4], [2.6, 6.2, 3.8]],
    [1.4, [-43.8, -43.8, -2.8], [3.2, 7.4, 4.6]],
    [1.5, [-45, -45, -3], [2.5, 7, 4]],
    [1.8, [-45.6, -45.6, -3.6], [3.4, 8.8, 5.2]],
    [2, [-46, -46, -4], [4, 10, 6]],
    [2.2, [-46.4, -46.4, -4.4], [4.6, 11.2, 6.8]],
    [2.3, [-47.6, -47.6, -4.6], [3.9, 10.8, 6.2]],
    [2.5, [-48, -48, -5], [4.5, 12, 7]],
    [2.9, [-48.8, -48.8, -5.8], [5.7, 14.4, 8.6]],
    [3, [-50, -50, -6], [5, 14, 8]],
];

export function drawerGift128020SizeOffset(
    thicknessMm: number,
    mode: DrawerGift128020SizeMode,
): [number, number, number] {
    if (mode === 'manufacture') return [0, 0, 0];
    const idx = mode === 'inside' ? 1 : 2;
    const anchors = SIZE_OFFSET_ANCHORS;
    if (thicknessMm <= anchors[0][0]) return [...anchors[0][idx]] as [number, number, number];
    for (let i = 1; i < anchors.length; i++) {
        if (thicknessMm <= anchors[i][0]) {
            const [t0, t1] = [anchors[i - 1][0], anchors[i][0]];
            const f = (thicknessMm - t0) / (t1 - t0);
            return anchors[i - 1][idx].map((v, j) => v + (anchors[i][idx][j] - v) * f) as [number, number, number];
        }
    }
    return [...anchors[anchors.length - 1][idx]] as [number, number, number];
}
