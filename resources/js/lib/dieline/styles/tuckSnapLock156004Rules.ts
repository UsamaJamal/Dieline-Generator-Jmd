import type { BoxParams, FlapSizes } from '../../../types/design';
import { toMm } from '../geometry';
import { clamp, dims } from './parts';

/**
 * Pacdora 156004 "Tuck end box snap lock": what a size and a board make of its drawing.
 *
 * Every rule was fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions) at 129
 * sizes and boards: sweeps of each direction, a board sweep in 0.1 mm steps to 4 mm and random sizes
 * (fixtures/dielines/knife-156004.json). Between two boards of the sweep a step is put half way, unread.
 */
const near = 1e-6;
const whole = (v: number) => Math.floor(v + 0.5 + near);

/** What the board alone adds, mm. */
export function tuckSnapLock156004Board(t: number, asked = t) {
    const stepOf = (board: number) => (board < 1 - near ? Math.floor(board / 0.075 - near) / 20 : Math.floor(board / 0.75 + near) / 2);
    const step = Math.floor(asked / 0.75 + near) / 2;
    // Half of what the dust flap's second crease stands off the first (the same steps as on Pacdora's 150120).
    const c = [[0.3, 0.25], [0.5, 0.5], [0.7, 0.75], [0.9, 1], [1.1, 1.5], [1.3, 1.75], [1.5, 2], [2.1, 2.5], [2.3, 3.25], [2.5, 3.5], [3.1, 4.5], [3.3, 4.75], [3.5, 5], [3.6, 5.25], [3.8, 5.5], [4, 5.75], [4.1, 6], [4.35, 6.25]]
        .find(([below]) => t < below - near)?.[1] ?? 7.5; // 4.2, 4.5 and 5 mm read
    return {
        /** From 0.8 mm the locks are cut as slots and the dust flap has a second crease (0.7 mm: not yet). */
        slots: t > 0.75,
        /** The back wall is this much lower than the box, and the glue panels start this and the board below the base. */
        low: stepOf(asked),
        /** The same of the drawn board: what the wall between the glue panels is wider by. */
        side: stepOf(t),
        off: 2 * c,
        /** The snap flap is narrower than the box by this. */
        narrow: 4 * c + (t >= 2 - near ? step : 0),
        /** Round of the slots' ends, half their width. */
        slot: t < 0.48 ? 0.25 : t < 0.85 ? 0.5 : t < 1.15 ? 0.75 : t < 1.45 ? 1 : t < 3 - near ? whole(t * 4) / 4 : step,
        /** The slots run past the flap they take by this in all. */
        room: t < 3 - near ? 2 : 3,
        /** The lid's edge stands above the tuck crease by this. */
        lid: t < 3 - near ? 1 : 2,
        /** The dust flap's lock: its slanted sides and its height. */
        slant: whole(t * 4) / 4,
        tab: (t < 0.85 ? 1 : 1.5) + whole(t * 2) / 2,
    };
}

export type TuckSnapLock156004Flaps = {
    /** Pacdora's N (= W2) glue panel, SL tuck, L1 snap side flap, F (= F1) snap tongue. */
    glue: number; tuck: number; side: number; tongue: number;
};

export const TUCK_SNAP_LOCK_156004_KEYS = {
    glue: 'snapLockGlue', tuck: 'snapLockTuck', side: 'snapLockSide', tongue: 'snapLockTongue',
} as const satisfies Record<keyof TuckSnapLock156004Flaps, keyof FlapSizes>;

/** Pacdora's Details at a size and board: [value, min, max], mm. */
export function tuckSnapLock156004Specs(L: number, W: number, D: number, t: number): Record<keyof TuckSnapLock156004Flaps, [number, number, number]> {
    const b = tuckSnapLock156004Board(t);
    const N = W - t, tab = whole((L - b.narrow) / 2);
    const tuckMax = whole(Math.min(D / 2, tab));
    const sideMax = Math.min(whole(L / 2), N), tongueMax = whole(D / 2);
    const least = (min: number, max: number) => Math.min(min, max);
    return {
        glue: [N, least(Math.max(1, Math.min(10, whole(W / 10))), N), N],
        tuck: [Math.min(40, tuckMax, Math.max(15, whole(D / 3))), least(15, tuckMax), tuckMax],
        side: [Math.min(whole(L / 3), N), least(Math.min(10, whole(L / 10), 3 * b.off), sideMax), sideMax],
        tongue: [Math.min(tongueMax, D < 50 ? 20 : D < 80 ? 25 : D <= 100 ? 30 : 35), least(Math.max(10, whole(D / 10)), tongueMax), tongueMax],
    };
}

/** The drawing's other sizes, which follow the box and the flaps above. */
export function tuckSnapLock156004Shape(L: number, W: number, D: number, t: number, f: TuckSnapLock156004Flaps, asked = t) {
    const b = tuckSnapLock156004Board(t, asked);
    const specs = tuckSnapLock156004Specs(L, W, D, t);
    const tab = whole((L - b.narrow) / 2);
    // Boxes under 40 mm are smaller than any Pacdora draws: its 15 mm floor would pass the tuck there.
    const notch = Math.min(Math.max(15, whole(0.6 * tab)), Math.max(4, tab - 4));
    const tongue = notch - b.room;
    const locks = W <= 150 ? 1 : 2, lock = whole(W / (2 * locks + 1));
    const thumbMax = Math.min(25, Math.floor(Math.min(L, W) / 5 + near));
    return {
        ...b,
        /** SW, SW1: the tuck and the slots that let it in; SW2, SW3: the lid's slot and the tongue that goes in it. */
        tabWidth: tab, tabSlot: tab + b.room, notchWidth: notch, tongueWidth: tongue,
        tabRound: whole(specs.tuck[0] / 3),
        tongueRound: Math.min(Math.floor(Math.min(f.tongue, tongue) / 2), Math.max(5, Math.ceil(tongue / 2 - near) / 2)),
        tongueRelief: Math.min(5, whole(Math.min(f.tongue, tab + b.room - tongue) / 4)),
        lidRound: whole(0.8 * Math.max(0, Math.min((W - D + 3 * t) / 4, (L - tab) / 4))),
        thumb: Math.min(thumbMax, W < 120 ? 18 : W <= 200 ? 20 : 25) / 2,
        finger: Math.min(18, whole(0.7 * notch)) / 2,
        /** S, SWW, SX: the dust flap's locks, their width and pitch. */
        locks, lock, pitch: lock + whole((W - 2 * lock) / 4),
    };
}

/** The four sizes the editor showed for this box before 30 December 2026, by box size: only what a saved size is measured from. */
export function tuckSnapLock156004Defaults(L: number, W: number, D: number, dieCut = false) {
    return {
        tuck: clamp(dieCut && D <= 123 ? Math.min(41, Math.round(Math.min(D, W) * 0.345)) : Math.ceil(D / 3), 10, 45),
        dust: clamp(Math.round((22 * D) / 82), 8, 36),
        lock: clamp(Math.round((15 * L) / 162.5), 8, 20),
        glue: clamp(Math.round((15 * W) / 102), 10, 20),
        tuckRadius: clamp(Math.floor((9 * L) / 162.5), 4, 13),
        lockRadius: clamp(Math.floor((9 * L) / 162.5), 6, 10),
    };
}

/** The box and board Pacdora draws: no higher than it is wide or long. Documents from before that rule keep their height. */
export function tuckSnapLock156004Dims(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    return { L, W, D: params.measuredEditorStock ? Math.min(D, W, L) : D, t: clamp(t, 0.2, 5) };
}

const LEGACY = { glue: 'glue', tuck: 'tuck', side: 'dust', tongue: 'lock' } as const;

/**
 * Details of the box as drawn: [value, min, max]. A design saved before 30 December 2026 can hold the four older
 * sizes (glue 15, tuck 28, dust 22, snap 15 at the default box), which moved a flap by what they differ from their
 * own defaults: they still do.
 */
export function tuckSnapLock156004Details(params: BoxParams): Record<keyof TuckSnapLock156004Flaps, [number, number, number]> {
    const { L, W, D, t } = tuckSnapLock156004Dims(params);
    const specs = tuckSnapLock156004Specs(L, W, D, t);
    const older = tuckSnapLock156004Defaults(L, W, D, !!params.measuredEditorStock);
    const given = (key: keyof NonNullable<BoxParams['flapSizes']>) => {
        const v = params.flapSizes?.[key];
        return typeof v === 'number' && Number.isFinite(v) ? toMm(v, params.unit) : undefined;
    };
    for (const key of Object.keys(specs) as (keyof TuckSnapLock156004Flaps)[]) {
        const [value, min, max] = specs[key];
        const own = given(TUCK_SNAP_LOCK_156004_KEYS[key]);
        if (own !== undefined) { specs[key][0] = clamp(own, min, max); continue; }
        const before = given(LEGACY[key]);
        if (before === undefined) continue;
        const moved = clamp(value + (before - older[LEGACY[key]]) / (key === 'tongue' ? 2 : 1), Math.min(4, min), key === 'glue' ? value : key === 'tuck' ? Math.max(50, max) : max);
        specs[key] = [moved, Math.min(min, moved), Math.max(max, moved)];
    }
    return specs;
}
