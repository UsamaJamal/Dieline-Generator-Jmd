import type { BoxParams } from '../../types/design';

/** Pacdora size modes for the Square drawer gift box (36201103) only. */
export type SquareDrawer36201103SizeMode = 'manufacture' | 'inner' | 'outer';
export type SquareDrawer36201103DimKey = 'length' | 'width' | 'depth';

/** Custom board thickness Pacdora offers for 36201103, in millimetres. */
export const SQUARE_DRAWER_36201103_THICKNESS_RANGE_MM = { min: 0.5, max: 4 } as const;

/**
 * Hidden rigid preset for 36201103: Pacdora shows no Turn-in/Clearance field,
 * so the measured DXF pieces use clearance 1.5 mm and turn-in 16 mm. The
 * generator forces these too; the picker patches below restore them in the
 * stored params so a saved draft cannot carry other hidden values forward.
 */
export const SQUARE_DRAWER_36201103_PRESET_MM = { clearance: 1.5, turnIn: 16 } as const;

const DIM_KEYS: SquareDrawer36201103DimKey[] = ['length', 'width', 'depth'];

/**
 * Pacdora readings at a 2 mm board, entered 210 x 210 x 60 mm:
 * Manufacture info Inner 205.7 x 205.7 x 57.85, Outer 213.3 x 210.8 x 60.8.
 * The offsets from the manufacture size are affine in board thickness t (mm),
 * not scaled by t / 2: inner L/W -0.3 - 2t, inner H -0.15 - t,
 * outer L +1.3 + t, outer W/H a constant +0.8.
 */
const offsetMm = (mode: SquareDrawer36201103SizeMode, key: SquareDrawer36201103DimKey, t: number): number => {
    if (mode === 'inner') return key === 'depth' ? -0.15 - t : -0.3 - 2 * t;
    if (mode === 'outer') return key === 'length' ? 1.3 + t : 0.8;
    return 0;
};

type SquareDrawerParams = Pick<BoxParams, 'length' | 'width' | 'depth' | 'thickness' | 'unit' | 'rigid' | 'options' | 'squareDrawerSizeMode'>;

const round8 = (value: number) => Number(value.toFixed(8));

/** The one gate for every 36201103-only editor change. */
export function isSquareDrawer36201103(params: Pick<BoxParams, 'options'> | null | undefined): boolean {
    return !!params?.options?.squareDrawer36201103;
}

/** The persisted size mode; manufacture when none was saved yet. */
export function squareDrawerSizeMode(params: Pick<BoxParams, 'squareDrawerSizeMode'> | null | undefined): SquareDrawer36201103SizeMode {
    const mode = params?.squareDrawerSizeMode;
    return mode === 'inner' || mode === 'outer' ? mode : 'manufacture';
}

const boardThicknessMm = (params: SquareDrawerParams) =>
    (params.rigid?.boardThickness ?? params.thickness) * (params.unit === 'in' ? 25.4 : 1);

/**
 * How far the size shown in `mode` sits from the stored manufacture size,
 * in the box's unit. Stored length/width/depth always stay manufacture;
 * only the display and the committed value are converted.
 */
export function squareDrawerOffset(
    params: SquareDrawerParams,
    mode: SquareDrawer36201103SizeMode,
    key: SquareDrawer36201103DimKey,
    thicknessMm: number = boardThicknessMm(params),
): number {
    const offset = offsetMm(mode, key, thicknessMm);
    return round8(params.unit === 'in' ? offset / 25.4 : offset);
}

/** The size to show for one dimension in the current mode. */
export function squareDrawerDisplayValue(params: SquareDrawerParams, key: SquareDrawer36201103DimKey): number {
    return round8(params[key] + squareDrawerOffset(params, squareDrawerSizeMode(params), key));
}

/** The manufacture size to store for a value entered in `mode`. */
export function squareDrawerManufactureValue(
    params: SquareDrawerParams,
    key: SquareDrawer36201103DimKey,
    entered: number,
    mode: SquareDrawer36201103SizeMode = squareDrawerSizeMode(params),
    thicknessMm: number = boardThicknessMm(params),
): number {
    return round8(entered - squareDrawerOffset(params, mode, key, thicknessMm));
}

const presetRigid = (params: SquareDrawerParams, boardThickness: number) => ({
    ...params.rigid,
    boardThickness,
    turnIn: round8(params.unit === 'in' ? SQUARE_DRAWER_36201103_PRESET_MM.turnIn / 25.4 : SQUARE_DRAWER_36201103_PRESET_MM.turnIn),
    lidClearance: round8(params.unit === 'in' ? SQUARE_DRAWER_36201103_PRESET_MM.clearance / 25.4 : SQUARE_DRAWER_36201103_PRESET_MM.clearance),
});

/**
 * Switching mode as Pacdora does: the entered numbers stay the same and the
 * stored manufacture size changes to match them in the new mode.
 */
export function squareDrawerSizeModePatch(params: SquareDrawerParams, nextMode: SquareDrawer36201103SizeMode): Partial<BoxParams> {
    const patch: Partial<BoxParams> = {
        squareDrawerSizeMode: nextMode,
        rigid: presetRigid(params, params.rigid?.boardThickness ?? params.thickness),
    };
    for (const key of DIM_KEYS) {
        patch[key] = squareDrawerManufactureValue(params, key, squareDrawerDisplayValue(params, key), nextMode);
    }
    return patch;
}

/**
 * A new board thickness (in the box's unit) that keeps the size shown in the
 * current mode the same, so only the stored manufacture size moves.
 */
export function squareDrawerBoardPatch(params: SquareDrawerParams, thickness: number): Partial<BoxParams> {
    const thicknessMm = thickness * (params.unit === 'in' ? 25.4 : 1);
    const patch: Partial<BoxParams> = {
        thickness,
        rigid: presetRigid(params, thickness),
    };
    for (const key of DIM_KEYS) {
        patch[key] = squareDrawerManufactureValue(params, key, squareDrawerDisplayValue(params, key), squareDrawerSizeMode(params), thicknessMm);
    }
    return patch;
}
