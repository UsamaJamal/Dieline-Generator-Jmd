import type { FlapGroupKey } from '@/lib/dieline';
import type { BoxSide } from '@/store/useEditorStore';
import type { BoxParams, BoxStyle, DielineResult } from '@/types/design';
import { buttonholeMarks } from './buttonholeMeasurements';
import { carryMarks } from './carryMeasurements';
import { displayMarks } from './displayMeasurements';
import { drawerMarks } from './drawerMeasurements';
import type { FlapMark } from './flapAnnotations';
import { flipTopMarks } from './flipTopMeasurements';
import { gableMarks } from './gableMeasurements';
import { pizzaMarks } from './pizzaMeasurements';
import { selfLockMarks } from './trayFlapMeasurements';
import { partyMarks } from './partyMeasurements';
import { arcMarks } from './arcOverlapMeasurements';
import { perfumeLidMarks } from './perfumeLidMeasurements';
import { lockFlipTopMarks } from './lockFlipTopMeasurements';

type Marks = (result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, open: FlapGroupKey[]) => FlapMark[];

/** Boxes whose Flap Details show the sizes of a reference design, which cannot be changed. */
const MARKS: Partial<Record<BoxStyle, Marks>> = {
    gable: gableMarks,
    'carry-handle': carryMarks,
    'flip-top': flipTopMarks,
    display: displayMarks,
    drawer: drawerMarks,
    'self-lock-tray': selfLockMarks,
    'hinged-lid-tray': pizzaMarks,
};

/** A number of locks, which has no unit. */
const COUNTS = ['trayLongLocks', 'trayShortLocks'];

/** What draws those sizes on the dieline; undefined on a box whose flaps can be set (flapMarks). */
export function referenceMarks(params: BoxParams): Marks | undefined {
    // The bakery box is a pizza box with a window, and has flaps of its own.
    const marks = params.options?.lockFlipTop ? lockFlipTopMarks : params.options?.perfumeLid ? perfumeLidMarks : params.options?.arcOverlap ? arcMarks : params.options?.partyFavor ? partyMarks : params.options?.buttonholeFaceCream || params.options?.bodyLotion ? buttonholeMarks : params.style === 'hinged-lid-tray' && params.options?.window ? undefined : MARKS[params.style];
    return (
        marks &&
        ((...args) => marks(...args).map((mark) => (/^-?\d+(\.\d+)?$/.test(mark.text) && !COUNTS.includes(mark.key) ? { ...mark, text: `${mark.text} ${params.unit}` } : mark)))
    );
}
