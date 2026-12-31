import type { BoxParams } from '@/types/design';
import { foldingBoardTop } from './boardRange';
import { withBoard } from './boxKind';
import { fromMm, roundThickness, sizeToMm } from './geometry';
import { rigidTemplateId } from './rigidOuter';

const near = 0.002;

/** Boxes with one thickest board at every size read on 30 December 2026 (`ccalMap` of 49 to 81 sizes each), mm. */
const ONE_TOP: Partial<Record<BoxParams['style'], number>> = {
    'flower-lid-base': 0.5, // 163020
    'double-ears-lid-base': 0.8, // 161013
    'rhombus-lid-base-111100': 1,
    'polygonal-lid-181220': 1,
};

/** Boxes whose thickest board goes by the size, as in boardRange.ts. */
const BY_SIZE: readonly BoxParams['style'][] = ['buckle-lock-mailer', 'tuck-snap-lock', 'christmas-heart-112060', 'tuck-lid-110090', 'tuck-round-lock', 'back-open-auto-lock', 'magnet-flip-top-151040'];

function drawnTop(params: BoxParams): number | null {
    const rigid = rigidTemplateId(params);
    if (rigid === 36601008 || rigid === 36601009) return 4;
    return ONE_TOP[params.style] ?? (BY_SIZE.includes(params.style) ? foldingBoardTop(params) : null);
}

/** The board asked for, mm: the drawn one unless that had to come down. */
export const askedBoard = (params: BoxParams) => sizeToMm(params.askedBoard ?? params.thickness, params);

/**
 * Asked for a thicker board than a box takes, Pacdora leaves the number in its field and draws the box in the thickest
 * one it does take. The small steps by its folds stay those of the board asked for on the boxes that read `askedBoard`. These boxes were read that way (scripts/pacdora-extract/knife-check).
 */
export function asDrawn(params: BoxParams): BoxParams {
    const top = drawnTop(params);
    if (top === null || sizeToMm(params.thickness, params) <= top + near) return params;
    return { ...params, ...withBoard(params, roundThickness(fromMm(top, params.unit), params.unit)), askedBoard: params.thickness };
}
