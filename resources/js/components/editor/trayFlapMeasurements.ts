import { selfLock120036Grade } from '@/lib/dieline/styles/selfLock120036Profile';
import { bounds, fromMm, round, toMm, type FlapGroupKey } from '@/lib/dieline';
import { LOCK_SLOT_WIDTH } from '@/lib/dieline/styles/self-lock-tray';
import type { BoxSide } from '@/store/useEditorStore';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import type { FlapMark } from './flapAnnotations';

type TrayKey = Exclude<Extract<FlapKey, `tray${string}`>, 'trayRim' | 'trayInnerInset' | 'trayFoldOffset'>;
export type TrayDetail = { key: TrayKey; label: string; value: number; unit: string };

/** Values describe the existing tray geometry; counts are not lengths. */
export function selfLockDetails(params: BoxParams): TrayDetail[] {
    const D = toMm(params.depth, params.unit), W = toMm(params.width, params.unit), t = toMm(params.thickness, params.unit);
    const grade = selfLock120036Grade(params);
    const fluted = grade?.doubleScore ?? (t >= 0.7);
    const inset = grade?.inset ?? (fluted ? 1.5 : 0.5);
    const over = grade?.over ?? (fluted ? 1 : 0.5);
    const rim = grade?.rim ?? (fluted ? 5 : 1);
    const inner = grade?.inner ?? (fluted ? 2.75 : -0.75);
    const side = grade?.side ?? D - Math.min(t, 1);
    const wing = Math.min(side + (grade?.wingOver ?? (fluted ? 3.5 : 0)), W / 2 - inset - 1) + inset;
    const length = (key: TrayKey, label: string, mm: number): TrayDetail => ({ key, label, value: round(fromMm(mm, params.unit), params.unit === 'in' ? 4 : 2), unit: params.unit });
    return [
        { key: 'trayLongLocks', label: 'Long-side locks', value: grade ? 2 : 3, unit: '' },
        { key: 'trayShortLocks', label: 'Short-side locks', value: 2, unit: '' },
        length('trayInner', 'Inner side length', D + inner - rim),
        length('traySide', 'Side panel', side),
        length('trayFold', 'Fold-line offset', inset),
        length('traySecond', 'Second layer offset', over),
        length('trayFlap', 'Tray flap length', D + inset - (grade?.flapShort ?? 0)),
        length('trayClosure', 'Inner closure', wing),
        length('trayBleed', 'Bleed', 5),
    ];
}

/** Sub-properties of the first three rows, from the tray's slot and tab construction. */
export function selfLockSubdetails(params: BoxParams): Partial<Record<TrayKey, TrayDetail[]>> {
    const L = toMm(params.length, params.unit), W = toMm(params.width, params.unit);
    const D = toMm(params.depth, params.unit), t = toMm(params.thickness, params.unit);
    const grade = selfLock120036Grade(params);
    const fluted = grade?.doubleScore ?? (t >= 0.7);
    const longPitch = Math.round(L / (grade ? 5 : 7)), shortPitch = Math.round(W / 5);
    const slotDepth = grade?.slotDepth ?? LOCK_SLOT_WIDTH;
    const radius = grade?.slot === 'slit' ? 0 : slotDepth / 2;
    const length = (key: TrayKey, label: string, mm: number): TrayDetail => ({ key, label, value: round(fromMm(mm, params.unit), params.unit === 'in' ? 4 : 2), unit: params.unit });
    return {
        trayLongLocks: [length('traySD1', 'SD1', slotDepth), length('traySW1', 'SW1', longPitch - 1), length('traySP', 'SP', 2 * longPitch), length('trayCR', 'CR', radius)],
        trayShortLocks: [length('traySWW', 'SWW', shortPitch), length('traySWW1', 'SWW1', shortPitch - 2), length('traySP1', 'SP1', 2 * shortPitch), length('trayCR1', 'CR1', radius)],
        trayInner: [length('trayDC', 'DC', D + (grade ? grade.inner + grade.tab - grade.rim : fluted ? 2.75 + 3.75 - 5 : -0.75 + 2.25 - 1))],
    };
}

/** Show one measured feature at a time to keep a dense tray readable. */
export function selfLockMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, openGroups: FlapGroupKey[] = []): FlapMark[] {
    const grade = selfLock120036Grade(params);
    const detail = [...selfLockDetails(params), ...Object.values(selfLockSubdetails(params)).flat()].find((d) => d.key === focus) ?? selfLockDetails(params)[2];
    const get = (id: string) => result.panels.find((p) => p.id === id);
    const base = get('base'), back = get('back'), inner = get('inner-back'), left = get('left'), wing = get('inner-back-left'), innerRight = get('inner-right');
    if (!base || !back || !inner || !left || !wing) return [];
    const b = bounds([base.polygon]), bb = bounds([back.polygon]), ib = bounds([inner.polygon]), lb = bounds([left.polygon]), wb = bounds([wing.polygon]);
    const mirror = (p: Pt): Pt => ({ x: side === 'inside' ? result.overallSize.width - p.x : p.x, y: p.y });
    const font = Math.max(4, Math.max(result.overallSize.width, result.overallSize.height) * 0.026);
    const slot = grade?.slotDepth ?? LOCK_SLOT_WIDTH;
    const locations: Record<TrayKey, Pt> = {
        traySD1: { x: b.minX + b.width / 2, y: b.minY + slot / 2 },
        traySW1: { x: ib.minX + ib.width * 0.22, y: ib.minY },
        traySP: { x: b.minX + b.width / 2, y: b.minY },
        trayCR: { x: b.minX + b.width * 0.21, y: b.minY },
        traySWW: { x: b.maxX, y: b.minY + b.height * 0.3 },
        traySWW1: { x: lb.minX, y: b.minY + b.height * 0.3 },
        traySP1: { x: b.maxX, y: b.minY + b.height / 2 },
        trayCR1: { x: b.maxX, y: b.minY + b.height * 0.3 },
        trayDC: { x: ib.minX + ib.width / 2, y: ib.minY },
        trayLongLocks: { x: b.minX + b.width / 2, y: b.minY },
        trayShortLocks: { x: b.maxX, y: b.minY + b.height / 2 },
        trayInner: { x: ib.minX + ib.width / 2, y: (ib.minY + ib.maxY) / 2 },
        traySide: { x: lb.minX + lb.width / 2, y: lb.minY + lb.height / 2 },
        trayFold: { x: b.minX, y: b.minY + 1.5 },
        traySecond: { x: b.minX, y: b.minY },
        trayFlap: { x: bb.minX + bb.width / 2, y: bb.minY + bb.height / 2 },
        trayClosure: { x: wb.minX + wb.width / 2, y: wb.minY + wb.height / 2 },
        trayBleed: { x: b.maxX, y: b.maxY },
    };
    const groups = selfLockSubdetails(params);
    const open = openGroups.filter((key): key is TrayKey => key.startsWith('tray') && !!groups[key as TrayKey]?.length);
    if (open.length) {
        // Geometry uses millimetres regardless of display unit. Hinge positions put the
        // measurements on the actual cut features, even when the sheet is mirrored.
        const L = toMm(params.length, params.unit), W = toMm(params.width, params.unit);
        const longPitch = Math.round(L / (grade ? 5 : 7)), shortPitch = Math.round(W / 5);
        const x0 = left.hinge?.a.x ?? b.minX, y0 = back.hinge?.a.y ?? b.minY;
        const firstLong = x0 + L / 2 - (grade ? 1 : 2) * longPitch;
        const secondLong = firstLong + 2 * longPitch;
        const lastLong = grade ? secondLong : firstLong + 4 * longPitch;
        const firstShort = y0 + W / 2 - shortPitch;
        const secondShort = firstShort + 2 * shortPitch;
        const tabDepth = grade?.tab ?? (toMm(params.thickness, params.unit) >= 0.7 ? 3.75 : 2.25);
        const tabY = ib.minY + tabDepth;
        const rightTabX = innerRight ? bounds([innerRight.polygon]).maxX - tabDepth : b.maxX;
        const segment = (a: Pt, z: Pt) => {
            const aa = mirror(a), zz = mirror(z);
            return aa.x > zz.x ? { a: zz, b: aa } : aa.y > zz.y && aa.x === zz.x ? { a: zz, b: aa } : { a: aa, b: zz };
        };
        const entries: Partial<Record<TrayKey, { at: Pt; line?: { a: Pt; b: Pt }; to?: Pt }>> = {
            traySD1: { at: { x: lastLong + longPitch / 2 + font * 0.8, y: y0 + slot / 2 }, line: segment({ x: lastLong, y: y0 }, { x: lastLong, y: y0 + slot }) },
            traySW1: { at: { x: firstLong, y: tabY + font }, line: segment({ x: firstLong - (longPitch - 1) / 2, y: tabY }, { x: firstLong + (longPitch - 1) / 2, y: tabY }) },
            traySP: { at: { x: (firstLong + secondLong) / 2, y: y0 + slot + font * 1.8 }, line: segment({ x: firstLong, y: y0 + slot + font * 0.6 }, { x: secondLong, y: y0 + slot + font * 0.6 }) },
            trayCR: { at: { x: firstLong - longPitch / 2 - font * 1.5, y: y0 + slot + font * 0.8 }, to: mirror({ x: firstLong - longPitch / 2, y: y0 + slot / 2 }) },
            traySWW: { at: { x: x0 + L + font * 1.4, y: firstShort }, line: segment({ x: x0 + L - slot / 2, y: firstShort - shortPitch / 2 }, { x: x0 + L - slot / 2, y: firstShort + shortPitch / 2 }) },
            traySWW1: { at: { x: rightTabX + font * 1.4, y: firstShort }, line: segment({ x: rightTabX, y: firstShort - (shortPitch - 2) / 2 }, { x: rightTabX, y: firstShort + (shortPitch - 2) / 2 }) },
            traySP1: { at: { x: x0 + L + font * 1.9, y: (firstShort + secondShort) / 2 + font * 0.3 }, line: segment({ x: x0 + L + font * 0.8, y: firstShort }, { x: x0 + L + font * 0.8, y: secondShort }) },
            trayCR1: { at: { x: x0 + font * 1.9, y: firstShort - shortPitch / 2 - font * 1.4 }, to: mirror({ x: x0 + slot / 2, y: firstShort - shortPitch / 2 }) },
            trayInner: { at: { x: ib.maxX - font * 1.1, y: (ib.minY + (inner.hinge?.a.y ?? ib.maxY)) / 2 }, line: segment({ x: ib.maxX - font * 2, y: ib.minY + tabDepth }, { x: ib.maxX - font * 2, y: inner.hinge?.a.y ?? ib.maxY }) },
            trayDC: { at: { x: firstLong + font, y: (ib.minY + (inner.hinge?.a.y ?? ib.maxY)) / 2 }, line: segment({ x: firstLong, y: ib.minY }, { x: firstLong, y: inner.hinge?.a.y ?? ib.maxY }) },
        };
        return open.flatMap((group) => [...(group === 'trayInner' ? [selfLockDetails(params)[2]] : []), ...(groups[group] ?? [])].flatMap((d) => {
            const entry = entries[d.key];
            if (!entry) return [];
            return [{ key: d.key, text: `${d.value}`, ...entry, at: mirror(entry.at) }];
        }));
    }
    const measure = (a: Pt, z: Pt, label: Pt): FlapMark[] => {
        const first = mirror(a), last = mirror(z);
        const swap = first.x > last.x || (first.x === last.x && first.y > last.y);
        return [{ key: detail.key, text: `${detail.value}`, at: mirror(label), line: { a: swap ? last : first, b: swap ? first : last } }];
    };
    const x0 = left.hinge?.a.x ?? lb.maxX;
    const y0 = back.hinge?.a.y ?? bb.maxY;
    const inset = Math.abs((left.hinge?.a.y ?? y0) - y0);
    if (detail.key === 'trayFold') {
        const x = x0 + font * 1.3;
        return measure({ x, y: y0 }, { x, y: y0 + inset }, { x: x + font, y: y0 + inset / 2 - font * 0.55 });
    }
    if (detail.key === 'traySecond') {
        const x = bb.minX;
        const y = y0 + font * 0.8;
        return measure({ x, y }, { x: x0, y }, { x: (x + x0) / 2 + font, y: y + font * 0.8 });
    }
    if (detail.key === 'trayFlap') {
        const corner = get('corner-back-left');
        if (!corner) return [];
        const cb = bounds([corner.polygon]);
        const x = (cb.minX + cb.maxX) / 2;
        return measure({ x, y: cb.minY }, { x, y: cb.maxY }, { x: x + font, y: (cb.minY + cb.maxY) / 2 });
    }
    if (detail.key === 'trayClosure') {
        const y = (wb.minY + wb.maxY) / 2;
        return measure({ x: wb.minX, y }, { x: wb.maxX, y }, { x: (wb.minX + wb.maxX) / 2, y: y + font });
    }
    if (detail.key === 'traySide') {
        // Measure the side wall between its outside fold and the base hinge.
        const y = (lb.minY + lb.maxY) / 2;
        const a = mirror({ x: lb.minX, y });
        const z = mirror({ x: lb.maxX, y });
        return [{ key: detail.key, text: `${detail.value}`, at: mirror({ x: (lb.minX + lb.maxX) / 2, y: y + font * 1.4 }), line: { a: a.x < z.x ? a : z, b: a.x < z.x ? z : a } }];
    }
    const to = mirror(locations[detail.key]);
    return [{ key: detail.key, text: `${detail.value}`, at: { x: to.x + font * 2.8, y: to.y - font * 1.8 }, to }];
}
