import type { BoxParams } from '../../../types/design';
import { dims } from './parts';

/**
 * Pacdora 112046 (180 × 100 × 210 mm): what its Details change with the board. `delta` is K3 less K1, then MT
 * (degrees), BR and RY, read on 350 g white and N, F, E, B, C and BE flute on 2026-12-23. `wide`: the hooks'
 * points stand BR past the middle of the side wall, and Pacdora then lists M2 and K2 as well.
 */
export type GiftWindowProfile = { delta: number; mt: number; br: number; ry: number; wide: boolean };
const light: GiftWindowProfile = { delta: 0.5, mt: 15, br: 0.5, ry: 0.3, wide: false };
const eFlute: GiftWindowProfile = { delta: 0, mt: 15, br: 1, ry: 0.7, wide: true };
const bFlute: GiftWindowProfile = { delta: -0.5, mt: 0, br: 2, ry: 1.3, wide: true };
const heavy: GiftWindowProfile = { delta: -1, mt: 0, br: 2.5, ry: 1.7, wide: true };
const profiles: Record<string, GiftWindowProfile> = {
    'corrugated-n': light, 'corrugated-f': light, 'corrugated-e': eFlute,
    'corrugated-b': bFlute, 'corrugated-c': heavy, 'corrugated-be': heavy,
};

export const giftWindowFlute = (params: BoxParams) =>
    params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : params.construction === 'corrugated';

/** Custom corrugated stock has no reading of its own: it takes the profile of the flute nearest its thickness. */
export function giftWindowProfile(params: BoxParams): GiftWindowProfile {
    if (!giftWindowFlute(params)) return light;
    const { t } = dims(params);
    return profiles[params.measuredEditorStock ?? ''] ?? (t <= 1.2 ? light : t <= 2 ? eFlute : t <= 3 ? bFlute : heavy);
}
