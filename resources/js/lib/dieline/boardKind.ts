import type { BoxParams } from '../../types/design';

/**
 * Paper or corrugated board, as Pacdora draws them (read 2026-12-29 at 0.5 to 1 mm on 14 boxes, see "Custom thickness"
 * in docs/pacdora-reverse-engineering/range-check.md). Custom paper goes up to 0.8 mm, where custom corrugated starts:
 * the cut and the creases are the same in both there, only the bleed is not.
 */
const EDGE = 0.8;

/** Whether the board folds as corrugated: anything thicker than the thickest paper. */
export const foldsAsFlute = (t: number) => t > EDGE + 0.005;

/** 3 mm round a paper sheet, 5 mm round a corrugated one. A 0.8 mm board is corrugated unless the design's stock says paper. */
export const bleedFor = (params: Pick<BoxParams, 'paperBoard' | 'measuredEditorStock'>, t: number) => {
    const paper = params.paperBoard || (!!params.measuredEditorStock && !params.measuredEditorStock.startsWith('corrugated-'));
    return foldsAsFlute(t) || (t > EDGE - 0.005 && !paper) ? 5 : 3;
};

/** What the last wall is narrower by, at the glue joint: a whole millimetre from just over 0.55 mm (400 g white) on. */
export const jointTrim = (t: number) => (t > 0.555 ? 1 : 0.5);
