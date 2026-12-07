import type { BoxOptions, BoxParams, BoxStyle, DielineResult } from '../../types/design';
import {
    generateDieline as generateDielineBase,
    InvalidParamsError,
    STYLE_OPTIONS as baseStyleOptions,
    styleOptions as baseStyleOptionsFor,
    validateParams,
} from './index';
import { generateCarryHandle } from './styles/handle?carry-handle-v3';

export * from './index';

export const STYLE_OPTIONS: Partial<Record<BoxStyle, (keyof BoxOptions)[]>> = {
    ...baseStyleOptions,
    'carry-handle': ['window'],
};

export function styleOptions(style: BoxStyle): (keyof BoxOptions)[] {
    return style === 'carry-handle' ? ['window'] : baseStyleOptionsFor(style);
}

export function generateDieline(params: BoxParams): DielineResult {
    if (params.style !== 'carry-handle') return generateDielineBase(params);
    const errors = validateParams(params);
    if (errors.length) throw new InvalidParamsError(errors);
    return generateCarryHandle(params);
}
