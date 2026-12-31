import type { BoxParams, FlapKey } from '@/types/design';
import type { FlapField, FlapSpec } from '../flapSpecs';
import { earGap } from './giftSleeve128024Drawing';
import { giftSleeve128024Details } from './giftSleeve128024Profile';

const size = (code: string, key: FlapKey, label: string): FlapField => ({ key, label, code });
const only = (key: FlapKey, label: string) => ({ key, label, size: key, more: [] });
const whole = (v: number) => Math.floor(v + 0.5 + 1e-9);

/**
 * Pacdora 128024's Details panel: its groups, their order and its codes. Every value is the drawing's own rule
 * (giftSleeve128024Details), equal to the panel on every row read.
 *
 * The limits are Pacdora's: 0.1 and 9999 typed in each field, and what the drawing then printed, at 200.6 x 110.6 x 50.6,
 * 60.6 x 40.6 x 20.6 and 600 x 400 x 200 on 350 g white and at 200.6 x 110.6 x 50.6, 62 x 42 x 22 and 600 x 400 x 200 on
 * E-flute (30 December 2026); 0 in the radii, GT and the fold offset, and GT on boxes about as high as long, the day after. The sleeve's three sizes take nothing typed there: they follow SD1.
 *
 * Pacdora keeps what a change pushed down (the ear after a wider rim, a radius after a narrower hook) when the change is
 * taken back, and once one of them is typed it keeps all the others over a new size or board too. The editor's store does
 * both (`HOLDS_AS_SHOWN` there). Here a size that was not typed is the box's own as far as the others leave it room, which is
 * what a design saved with only some of them has.
 */
export const giftSleeve128024Flaps: FlapSpec = {
    groups: (params: BoxParams) => [
        ...(giftSleeve128024Details(params).board.thick ? [{ key: 'dust', label: 'Tray flaps', size: 'dust' as FlapKey, more: [size('NX', 'dustNX', 'Gap to the short wall'), size('R', 'dustR', 'Root radius')] }] : []),
        {
            key: 'wing', label: 'Interlocking flaps', size: 'wing',
            more: [
                size('BR3', 'hookRadius', 'Slot end radius'), size('B3', 'hookHeight', 'Hook width'), size('BR', 'hookTopRadius', 'Outer corner radius'),
                size('BW', 'hookLength', 'Slot depth'), size('BR2', 'slotRadius', 'Hook corner radius'),
            ],
        },
        {
            key: 'outerLength', label: 'Sleeve', size: 'outerLength',
            more: [{ ...size('TW', 'outerWidth', 'Width'), readOnly: true }, { ...size('TD', 'outerHeight', 'Height'), readOnly: true }, size('SD1', 'tabStep', 'Room round the tray')],
        },
        { key: 'glue', label: 'Sleeve glue flap', size: 'glue', more: [size('GT', 'glueAngle', 'End angle')] },
        { key: 'lock', label: 'Locking tabs and slots', size: 'lock', more: [size('SL', 'lockNotch', 'Tab depth'), size('SR', 'lockRadius', 'Tab corner radius'), size('SL1', 'slotDepth', 'Slot depth')] },
        only('tab', 'Body folded flap length'),
        only('shoulder', 'Inner side panel width'),
        only('foldOffset', 'Fold offset'),
        only('bleed', 'Bleed'),
    ],
    solve(params, take) {
        const { W, H, board, rules: r, values: v } = giftSleeve128024Details(params), { t, fit } = board;
        // The box's own size is always inside its limits.
        const within = (key: FlapKey, own: number, min: number, max: number) => take(key, own, Math.min(min, own), Math.max(max, own));
        // A size that must leave room for one typed before it: the box's own where that still fits.
        const fitted = (key: FlapKey, own: number, min: number, max: number) => take(key, Math.max(Math.min(min, max), Math.min(own, max)), Math.min(min, max), max);

        const rim = within('shoulder', v.shoulder, 8, Math.min(20, W / 4));
        const fold = within('foldOffset', v.foldOffset, 0, t);
        // The ears lie in the short walls' hollow and hook into each other at the middle of the width: a wider rim leaves them less.
        const reach = W / 2 - rim + fit / 2;
        // The slot beside it keeps 3 mm, and room for its round: two boards on 2 mm (read on 0.2, 0.5, 0.8, 1.5 and 2 mm board, 31 December 2026).
        const narrow = earGap(t);
        const arm = fitted('wing', r.arm, whole(reach / 4), reach - narrow);
        // There the slot's whole end is one round, whatever was typed before; the page keeps that number when the ear is shortened again.
        if (reach - arm < narrow + 1e-6) take('hookRadius', narrow / 2, narrow / 2, narrow / 2);
        else within('hookRadius', t, t, 2);
        const hook = fitted('hookHeight', r.hook, 8, reach - t);
        const slot = within('hookLength', r.slot, Math.max(5, (H / 2 - t) / 2), H / 2 - t);
        fitted('hookTopRadius', r.footRadius, 0, Math.max(2, Math.min(whole(hook / 4), whole((H + 2 * t) / 4))));
        fitted('slotRadius', r.hookRadius, 0, Math.min(hook / 2, slot));

        const play = within('tabStep', v.tabStep, 1, 2.5), more = play - v.tabStep;
        const follows = (key: 'outerLength' | 'outerWidth' | 'outerHeight') => take(key, v[key] + more, v[key] + more, v[key] + more);
        const length = follows('outerLength'), height = follows('outerHeight');
        follows('outerWidth');
        const glue = fitted('glue', r.glue, 5, height - t - 1);
        // 45 degrees at most, and the flap's two ends stop a board before they meet: 27.02 on a sleeve of 103.5 and a flap of 100.5 in 0.5 mm.
        fitted('glueAngle', v.glueAngle, 0, Math.min(45, (Math.atan((length / 2 - t) / glue) * 180) / Math.PI));

        const lock = within('lock', r.lock, 5, whole(H / 2)), deep = within('lockNotch', v.lockNotch, 2, 4);
        fitted('lockRadius', v.lockRadius, 0, Math.min(3, deep, lock / 2));
        within('slotDepth', v.slotDepth, 1.5, 3);
        within('tab', v.tab, 10, 20);
        if (board.thick) {
            within('dust', r.dust, 15, W / 2);
            const gap = within('dustNX', board.cornerGap, 2, 3);
            fitted('dustR', board.cornerRadius, 0, Math.min(t, gap / 2, fold));
        }
        // Its field takes less, the drawing does not go under 3 on paper and 5 on corrugated board.
        within('bleed', v.bleed, v.bleed, 10);
    },
};
