import type { BoxParams } from '../../types/design';

/** Pacdora size modes for the Skincare box with lid (36601001) only. */
export type Skincare36601001SizeMode = 'manufacture' | 'inner' | 'outer';
export type Skincare36601001DimKey = 'length' | 'width' | 'depth';

/** Custom board thickness Pacdora offers for 36601001, in millimetres. */
export const SKINCARE_36601001_THICKNESS_RANGE_MM = { min: 0.5, max: 4 } as const;

const DIM_KEYS: Skincare36601001DimKey[] = ['length', 'width', 'depth'];

type SkincareParams = Pick<BoxParams, 'length' | 'width' | 'depth' | 'thickness' | 'unit' | 'rigid' | 'options' | 'skincareSizeMode'>;

const round8 = (value: number) => Number(value.toFixed(8));

/** The one gate for every 36601001-only editor change. */
export function isSkincare36601001(params: Pick<BoxParams, 'options'> | null | undefined): boolean {
    return !!params?.options?.skincareLid;
}

/** The persisted size mode; manufacture when none was saved yet. */
export function skincareSizeMode(params: Pick<BoxParams, 'skincareSizeMode'> | null | undefined): Skincare36601001SizeMode {
    const mode = params?.skincareSizeMode;
    return mode === 'inner' || mode === 'outer' ? mode : 'manufacture';
}

const boardThicknessMm = (params: SkincareParams) =>
    (params.rigid?.boardThickness ?? params.thickness) * (params.unit === 'in' ? 25.4 : 1);

/**
 * How far the size shown in `mode` sits from the stored manufacture size,
 * in the box's unit. Stored length/width/depth always stay manufacture;
 * only the display and the committed value are converted.
 *
 * The manufacture size is the hard-board bottom's inside size, so Inner
 * shows the same numbers. Outer adds the lid over the base: length and
 * width grow by 4t + 1.95 mm, depth by 2t + 0.45 mm (t = board thickness).
 */
export function skincareOffset(
    params: SkincareParams,
    mode: Skincare36601001SizeMode,
    key: Skincare36601001DimKey,
    thicknessMm: number = boardThicknessMm(params),
): number {
    const offsetMm = mode !== 'outer' ? 0 : key === 'depth' ? 2 * thicknessMm + 0.45 : 4 * thicknessMm + 1.95;
    return round8(params.unit === 'in' ? offsetMm / 25.4 : offsetMm);
}

/** The size to show for one dimension in the current mode. */
export function skincareDisplayValue(params: SkincareParams, key: Skincare36601001DimKey): number {
    return round8(params[key] + skincareOffset(params, skincareSizeMode(params), key));
}

/** The manufacture size to store for a value entered in `mode`. */
export function skincareManufactureValue(
    params: SkincareParams,
    key: Skincare36601001DimKey,
    entered: number,
    mode: Skincare36601001SizeMode = skincareSizeMode(params),
    thicknessMm: number = boardThicknessMm(params),
): number {
    return round8(entered - skincareOffset(params, mode, key, thicknessMm));
}

/**
 * Switching mode as Pacdora does: the entered numbers stay the same and the
 * stored manufacture size changes to match them in the new mode.
 */
export function skincareSizeModePatch(params: SkincareParams, nextMode: Skincare36601001SizeMode): Partial<BoxParams> {
    const patch: Partial<BoxParams> = { skincareSizeMode: nextMode };
    for (const key of DIM_KEYS) {
        patch[key] = skincareManufactureValue(params, key, skincareDisplayValue(params, key), nextMode);
    }
    return patch;
}

/**
 * A new board thickness (in the box's unit) that keeps the size shown in the
 * current mode the same, so only the stored manufacture size moves.
 */
export function skincareBoardPatch(params: SkincareParams, thickness: number): Partial<BoxParams> {
    const thicknessMm = thickness * (params.unit === 'in' ? 25.4 : 1);
    const patch: Partial<BoxParams> = {
        thickness,
        ...(params.rigid ? { rigid: { ...params.rigid, boardThickness: thickness } } : {}),
    };
    for (const key of DIM_KEYS) {
        patch[key] = skincareManufactureValue(params, key, skincareDisplayValue(params, key), skincareSizeMode(params), thicknessMm);
    }
    return patch;
}
