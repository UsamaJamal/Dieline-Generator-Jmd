import type { BoxStyle, DielineResult } from '../../types/design';

/** One independently checked native file case, not a new editor size mode or a mutable preset. */
export type MeasuredManufactureCase = Readonly<{
    slug: string;
    style: BoxStyle;
    templateId: string;
    name: string;
    dimensionsMm: readonly [length: number, width: number, depth: number];
    materialLabel: string;
    thicknessMm: number;
    getEvidence: () => DielineResult | undefined;
}>;
