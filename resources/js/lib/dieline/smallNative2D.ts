import type { BoxParams, DielineResult } from '../../types/design';
import { generateMeasuredSleeve240012, SLEEVE_240012_WHITE_050 } from './styles/sleeve240012';
import { generateMeasuredFourCorner120100, FOUR_CORNER_120100_E15 } from './styles/fourCorner120100';

export type SmallNativeSelection = Readonly<{
    sourceModel?: string;
    sizeMode?: string;
    material?: string;
    profile?: string;
}>;

/**
 * Exact native 2D verification only. The caller must supply authoritative current
 * Manufacture mode and selected catalogue material; never deduce them from thickness.
 * Undefined means no applicable measured result, not a fallback or a material pass.
 */
export function generateMeasuredSmallNative2D(params: BoxParams, chosen?: SmallNativeSelection): DielineResult | undefined {
    if (chosen?.sizeMode !== 'manufacture') return undefined;
    if (chosen.sourceModel === '240012' && chosen.profile === SLEEVE_240012_WHITE_050 && chosen.material === 'white-350g') {
        return generateMeasuredSleeve240012(params, chosen);
    }
    if (chosen.sourceModel === '120100' && chosen.profile === FOUR_CORNER_120100_E15 && chosen.material === 'corrugated-e') {
        return generateMeasuredFourCorner120100(params, chosen);
    }
    return undefined;
}
