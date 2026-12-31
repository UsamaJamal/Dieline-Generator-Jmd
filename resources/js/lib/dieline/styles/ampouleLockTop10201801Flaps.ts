import type { BoxParams, FlapKey } from '@/types/design';
import type { FlapField, FlapSpec } from '../flapSpecs';
import { sizeToMm } from '../geometry';
import { ampouleLockTop10201801Details } from './ampouleLockTop10201801Profile';
import { ampouleLockTopNotches, type AmpouleLockTopBoard, type AmpouleLockTopRules } from './ampouleLockTopRules';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';

const size = (code: string, key: FlapKey, label: string): FlapField => ({ key, label, code });
const whole = (v: number) => Math.floor(v + 0.5 + 1e-9);
const floor = (v: number) => Math.floor(v + 1e-9);
const twentieth = (v: number) => Math.round(v * 20) / 20;
const DEG = Math.PI / 180;

/**
 * The most extra locks [S1], by the opening between the front's ears over the lock as it stands: none to 2, one to 3,
 * two to 5, three above that, never more (17 at 300 x 60). Read at 2, 3 and 5 themselves and at 2.045, 3.043 and 5.17.
 */
const mostExtraLocks = (open: number, lock: number) => [2, 3, 5].filter((step) => open > step * lock + 1e-9).length;

/** The bottom's sizes the extra locks go by, each its own or the number `typed`, as far as the box takes it. */
function lockCountOf({ L, W, t, board, rules }: ReturnType<typeof ampouleLockTop10201801Details>, take: (key: FlapKey, own: number, min: number, max: number) => number) {
    const lock = take('notchDepth', rules.lock, whole(W / 5), floor(W / 2 - 1)), relief = take('baseRadius', board.relief.r, 0.5, Math.max(0.5, t));
    const own = rules.notches.length - 1, most = mostExtraLocks(ampouleLockTopNotches(L, W, relief, 1).open, lock);
    return { lock, relief, extra: whole(take('lockCount', own, 0, Math.max(own, most))) };
}

/** The extra locks the box is drawn with, for the panel. */
function extraLocks(params: BoxParams): number {
    return lockCountOf(ampouleLockTop10201801Details(params), (key, own, min, max) => {
        const typed = params.flapSizes?.[key];
        if (typeof typed !== 'number' || !Number.isFinite(typed)) return own;
        return Math.min(max, Math.max(min, key === 'lockCount' ? whole(typed) : sizeToMm(typed, params)));
    }).extra;
}

/**
 * Pacdora 10201801's Details panel: its groups, codes and order, and its own limits. Every limit is a rule in the size, the board
 * and the numbers beside it: 0 and 9999 typed in each field at 50 x 50 x 70 and 300 x 200 x 250 on 350 g white (0.5 mm) and at
 * 300 x 200 x 250 on B-flute (3 mm), many again after a neighbour was typed, values in between, and a walk through 300 x 60 x 101 and
 * 120 to 300 x 100 x 101 (31 December 2026, fixtures/dielines/easy-lock-top-tuck-end-ampoule-box-10201801-details.json).
 *
 * One typed number holds all the others as they are shown from then on (`HOLDS_DETAILS` in the editor's store). A saved design with
 * only some of them has the box's own for the rest, as far as the others leave it room.
 */
export const ampouleLockTopFlaps: FlapSpec = {
    groups: (params) => [
        { key: 'glue', label: 'Glue flap', size: 'glue', more: [size('GT', 'glueAngle', 'End angle')] },
        { key: 'tuck', label: 'Tuck flap and lock', size: 'tuck', more: [
            size('E', 'lock', 'Lock cut length'), size('CR', 'tuckRadius', 'Corner radius'), size('CT', 'tuckAngle', 'Side angle'), size('CX', 'tuckGap', 'Side gap'),
            size('Y1', 'lockOffset', 'Lock cut to crease'), size('Y2', 'lockNotch', 'Notch past crease'), size('CR1', 'lockRadius', 'Lock cut radius'),
        ] },
        { key: 'dust', label: 'Dust flap', size: 'dust', more: [
            size('AR', 'dustRadius', 'Corner radius'), size('ATT', 'dustAngle', 'Side angle'), size('AX1', 'dustGap', 'Side gap'), size('S', 'dustFoot', 'Side foot height'),
            size('NX', 'dustShoulderWidth', 'Shoulder width'), size('NY', 'dustShoulderHeight', 'Shoulder height'), size('AX', 'dustLidGap', 'Lid side gap'),
            size('AXX', 'dustLidTop', 'Lid side gap, top'), size('AS', 'dustLidFoot', 'Lid side foot height'), size('R', 'dustRelief', 'Corner relief radius'), size('OF', 'dustOffset', 'Crease below lid'),
        ] },
        { key: 'snapLock', label: 'Snap-lock bottom', size: 'notchDepth', more: [
            size('S1', 'lockCount', 'Extra locks'), size('K3', 'sideTab', 'Side flap foot'), size('MT', 'autoAngle', 'Side flap angle'), size('MR', 'sideTabRadius', 'Corner radius'),
            // The page has this field only where there is more than one lock.
            ...(extraLocks(params) > 0 ? [size('MR1', 'tongueRadius', 'Inner corner radius')] : []),
            size('BR', 'baseRadius', 'Base corner radius'), size('RY', 'baseRaise', 'Base corner offset'),
        ] },
        { key: 'lockTab', label: 'Locking tabs and slots', size: 'slotDepth', more: [
            size('R2', 'slitRadius', 'Slot end radius'), size('SW1', 'slotWidth', 'Slot width'), size('SR1', 'slotRadius', 'Slot corner radius'), size('Y', 'tabTopRadius', 'Tab height'),
        ] },
        { key: 'bleed', label: 'Bleed', size: 'bleed', more: [] },
    ],
    // What limits another comes first.
    solve(params, take) {
        const details = ampouleLockTop10201801Details(params), { L, W, H, t, board, rules: r } = details;

        // A millimetre narrower than the last wall at most; its ends never meet on a low box.
        const glue = take('glue', r.glue, 5, W - board.last - 1);
        take('glueAngle', Math.atan(r.glueSlope) / DEG, 0, Math.min(45, Math.atan((H / 2 - t) / glue) / DEG));

        // The tongue. A typed lock cut keeps the side gap to half its length, down to the half, and its round to what is left; at 0 the cut is gone.
        // A box both narrow and short takes no longer cut than its own 5 (40.6 x 20.6; 20 held came out 10 at 40.6 x 40.6 and stayed at 2000 x 24, and 50 long takes 12.5).
        const nick = take('lock', r.nick, 0, W < 30 + 1e-9 && L < 44 - 1e-9 ? r.nick : Math.min(20, floor(L) / 4)), cut = nick > 1e-9;
        const inset = take('tuckGap', board.tongueInset, 0, Math.min(t, floor(nick) / 2));
        const rise = take('lockOffset', board.tongueRise, 0, cut ? twentieth(1.5 * t) : 0);
        take('lockNotch', board.nickDrop, 0, cut ? twentieth(1.5 * t) : 0);
        take('lockRadius', board.nickR, 0, Math.min(rise, nick - inset));
        // At least twice as high as the lid's cut edge stands above its crease, and that edge is what its rounds end at.
        const tuck = take('tuck', r.tongue, Math.max(5, 2 * rise), whole(H / 2));
        const round = take('tuckRadius', r.tongueR, 0, floor(Math.min(L / 4, tuck - rise)));
        take('tuckAngle', r.tongueAngle, 0, 30);

        // The slot in the tongue and the back's tab. The tab's height falls below nothing where there is no room, as the page prints it.
        const slot = take('slotDepth', r.slotDepth, 0, Math.max(0.8 * tuck, tuck - 5));
        const end = take('slitRadius', r.tabSlotR, 0, 1.5 * t);
        const wide = take('slotWidth', r.slotWidth, 0, Math.min(3 * tuck, L - 2 * (round + t)));
        // By the slot's end and depth, never by the board: 1 on 0.42 mm where the end is 0.63, 2 on 1 mm where it is 1.5.
        take('slotRadius', r.slotR, 0, wide > 1e-9 ? Math.min(whole(end), whole(slot / 4)) : 0);
        // In the order the box's own height is worked out in (ampouleLockTopRules.ts): 0.725 is printed 0.72, and 12.225 as 12.23.
        const tab = Math.min(wide / 2 - end, tuck - slot + end / 2 - end);
        take('tabTopRadius', r.tabHeight, Math.min(0, tab), tab);

        // The dust flaps on the lid's side, where everything goes by the gap [AX].
        // Under 0.35 mm of board there is no step below the lid's crease and no relief, and none can be typed.
        // It ends at 5 and the board to the nearest half: 5 on 0.2 mm, 5.5 on 0.27, 0.42, 0.5 and 0.55, 6 on 1 and 1.2, 6.5 on 1.5 and 1.7, 7 on 2, 8 on 3, 10 on 5.
        const thin = t < 0.35, gap = take('dustLidGap', r.dustInset, 0, 5 + whole(2 * t) / 2);
        const top = take('dustLidTop', r.dustEnd, gap, gap > 1e-9 ? gap + 2 : 0);
        const drop = take('dustOffset', board.dustDrop, 0, thin ? 0 : Math.min(t, gap / 2));
        take('dustLidFoot', r.dustFoot, drop, gap);
        const least = thin ? 0 : Math.min(board.lidRelief, twentieth(1.2 * t), gap / 2);
        // Its most is its own up to a whole one: 1 on 0.5 and 0.55 mm, 2 on 1, 1.2 and 1.5, 3 on 1.7 and 2, 4 on 3.
        take('dustRelief', Math.min(board.lidRelief, r.dustInset / 2), least, thin ? 0 : Math.min(Math.ceil(Math.max(board.lidRelief, twentieth(1.2 * t)) - 1e-9), gap / 2));

        // On the back's side. A flap too short for its foot, shoulder and round, or for half the tongue, grows to them; it may lie over the other one.
        // Its least goes by the board itself, where a small box is drawn with thinner allowances: 1 on 3 mm at 60 x 60 x 100, 2.5 on 4 mm at 160 x 100 x 120.
        take('dustGap', r.dustGap, Math.min(r.dustGap, lidFit(dims(params).t) / 2), t);
        const foot = take('dustFoot', r.dustStep, r.dustStep, r.dustStep + 1.25);
        const across = take('dustShoulderWidth', r.dustNotchX, 0, W / 5), up = take('dustShoulderHeight', r.dustNotchY, 0, W / 5);
        // To 30 wide the round is the box's own 1 (7 held came out 1 at 2000 x 24 and 40.6 x 20.6).
        const corner = take('dustRadius', r.dustR, 0, W > 30 + 1e-9 ? Math.min(floor((W + tuck) / 4), whole(W / 3)) : r.dustR);
        const high = take('dust', r.dust, Math.max(foot + up + corner, whole(tuck / 2)), L - 1);
        take('dustAngle', r.dustAngle, 0, Math.min(45, (0.75 * Math.atan((W - across - top - corner) / (high - foot - up))) / DEG));

        // The bottom.
        const { lock, relief, extra } = lockCountOf(details, take);
        take('baseRaise', board.relief.raise, 0, relief);
        const { open, notch } = ampouleLockTopNotches(L, W, relief, extra + 1);
        const reach = take('sideTab', r.hook - r.slant, Math.min(whole(open / 6), whole(lock), 10), extra > 0 ? Math.min(notch, floor((open - 1) / 2)) : floor((open - 1) / 2));
        take('autoAngle', r.hookAngle, 0, 20);
        take('sideTabRadius', r.lockR, 0, whole(reach / 2));
        // A quarter of the lock as it stands; between two notches the front's flap has a tongue, and a fifth of it at most.
        const between = extra > 0 ? (open - (extra + 1) * notch) / extra : 0;
        take('tongueRadius', extra > 0 ? Math.min(whole(lock / 4), whole(between / 5)) : r.innerR, 0, extra > 0 ? Math.min(floor((notch - 2 * board.fit) / 2), lock) : r.innerR);

        // 0 and 2 typed drew the stock's own bleed, 9999 drew 10.
        take('bleed', board.bleedMm, board.bleedMm, 10);
    },
};

/** The box's own rules and board with the Details panel's numbers in their place. */
export function ampouleLockTopWith(L: number, W: number, board: AmpouleLockTopBoard, rules: AmpouleLockTopRules, v: Record<FlapKey, number>) {
    const { ear, notches } = ampouleLockTopNotches(L, W, v.baseRadius, whole(v.lockCount) + 1);
    const stock: AmpouleLockTopBoard = {
        ...board, tongueInset: v.tuckGap, tongueRise: v.lockOffset, nickDrop: v.lockNotch, nickR: v.lockRadius, dustDrop: v.dustOffset,
        relief: { r: v.baseRadius, raise: v.baseRaise }, tabLift: v.slitRadius / 2,
    };
    const mine: AmpouleLockTopRules = {
        ...rules,
        glue: v.glue, glueSlope: Math.tan(v.glueAngle * DEG),
        tongue: v.tuck, tongueR: v.tuckRadius, tongueAngle: v.tuckAngle, nick: v.lock,
        slotDepth: v.slotDepth, tabDepth: v.tuck - v.slotDepth, slotWidth: v.slotWidth, slotR: v.slotRadius, tabHeight: v.tabTopRadius, tabSlotR: v.slitRadius,
        dust: v.dust, dustR: v.dustRadius, dustAngle: v.dustAngle, dustGap: v.dustGap, dustStep: v.dustFoot, dustNotchX: v.dustShoulderWidth, dustNotchY: v.dustShoulderHeight,
        lidRelief: v.dustRelief, dustInset: v.dustLidGap, dustEnd: v.dustLidTop, dustFoot: v.dustLidFoot,
        // A side flap's foot [K3] starts where the ears end.
        lock: v.notchDepth, lockR: v.sideTabRadius, innerR: v.tongueRadius, slant: ear, hook: ear + v.sideTab, hookAngle: v.autoAngle, notches,
    };
    return { stock, mine };
}
