import type { BoxParams } from '../../../types/design';
import { BLEED_MM } from '../result';

/** Export the existing printable bleed only on newly selected local rigid presets. */
export function localRigidDxf(params: BoxParams) {
    return params.rigidLocalPreview && !params.options && !params.flapSizes
        ? { dxfBleed: true as const, bleed: BLEED_MM }
        : {};
}
