import { bounds } from '@/lib/dieline';
import type { Panel } from '@/types/design';
import type { Path } from 'fabric';

type Slot = { edge: number; wall: number; x: number; minX: number; maxX: number; maxGap: number };
export type CreasePair = { axis: 'x' | 'y'; first: number; second: number };
export type CreaseCutGap = { x: number; y: number; width: number; maxWidth: number; minVisiblePx: number };
const COORD_EPSILON = 0.02; // Paths are rounded to hundredths when the dieline is built.

/** The doubled roll folds on the base and lid, in the same order they appear on the sheet. */
export function fefco0331CreasePairs(panels: Panel[], sheetWidth: number, inside: boolean): CreasePair[] {
    const pairs: CreasePair[] = [];
    const add = (aId: string, bId: string, axis: 'x' | 'y') => {
        const a = panels.find((p) => p.id === aId)?.hinge;
        const b = panels.find((p) => p.id === bId)?.hinge;
        if (!a || !b) return;
        const av = axis === 'x' ? a.a.x : a.a.y;
        const bv = axis === 'x' ? b.a.x : b.a.y;
        pairs.push({ axis, first: axis === 'x' && inside ? sheetWidth - av : av, second: axis === 'x' && inside ? sheetWidth - bv : bv });
    };
    for (const end of ['back', 'front']) add(`base-${end}-shoulder`, `base-${end}-inner`, 'y');
    for (const side of ['left', 'right']) add(`lid-${side}-shoulder`, `lid-${side}-inner`, 'x');
    return pairs;
}

/** Keep the paired roll creases visually distinct at fit-to-sheet zoom; exports keep exact geometry. */
export function visibleFefco0331Crease(commands: Path['path'], pairs: CreasePair[], zoom: number, cutGaps: CreaseCutGap[] = []): Path['path'] {
    const adjusted = commands.map((command) => {
        if (command[0] !== 'M' && command[0] !== 'L') return [...command];
        const [kind, x, y] = command;
        const result: (string | number)[] = [kind, x, y];
        for (const pair of pairs) {
            const value = pair.axis === 'x' ? x : y;
            const delta = pair.second - pair.first;
            if (Math.abs(delta) < 0.0001 || Math.abs(value - pair.first) > COORD_EPSILON && Math.abs(value - pair.second) > COORD_EPSILON) continue;
            const screenGap = Math.max(Math.abs(delta), Math.min(6, 3 / Math.max(zoom, 0.001)));
            const midpoint = (pair.first + pair.second) / 2;
            const moved = midpoint + Math.sign(value - midpoint) * screenGap / 2;
            if (pair.axis === 'x') result[1] = moved;
            else result[2] = moved;
        }
        return result;
    }) as Path['path'];
    // Split crease segments around every slot crossing, including a slot in the middle of a crease.
    const clipped: Path['path'] = [];
    let previous: { x: number; y: number } | null = null;
    const near = (a: number, b: number) => Math.abs(a - b) <= COORD_EPSILON;
    for (const command of adjusted) {
        if (command[0] === 'M') {
            clipped.push([...command] as (typeof clipped)[number]);
            previous = { x: Number(command[1]), y: Number(command[2]) };
            continue;
        }
        if (command[0] !== 'L' || !previous) {
            clipped.push([...command] as (typeof clipped)[number]);
            previous = null;
            continue;
        }
        const end = { x: Number(command[1]), y: Number(command[2]) };
        const horizontal = near(previous.y, end.y), vertical = near(previous.x, end.x);
        if (!horizontal && !vertical) {
            clipped.push([...command] as (typeof clipped)[number]);
            previous = end;
            continue;
        }
        const axis = horizontal ? 'x' : 'y';
        const fixed = horizontal ? previous.y : previous.x;
        const startValue = horizontal ? previous.x : previous.y;
        const endValue = horizontal ? end.x : end.y;
        const low = Math.min(startValue, endValue), high = Math.max(startValue, endValue);
        const cuts = cutGaps.flatMap((gap) => {
            const along = axis === 'x' ? gap.x : gap.y;
            const across = axis === 'x' ? gap.y : gap.x;
            if (!near(across, fixed) || along < low - COORD_EPSILON || along > high + COORD_EPSILON) return [];
            const width = Math.min(gap.maxWidth, Math.max(gap.width, gap.minVisiblePx / Math.max(zoom, 0.001)));
            return [{ from: Math.max(low, along - width / 2), to: Math.min(high, along + width / 2) }];
        }).sort((a, b) => a.from - b.from);
        if (endValue < startValue) cuts.reverse();
        let cursor = startValue;
        const point = (value: number) => horizontal ? { x: value, y: fixed } : { x: fixed, y: value };
        const pushLineTo = (value: number) => {
            const p = point(value);
            clipped.push(['L', p.x, p.y]);
        };
        const pushMoveTo = (value: number) => {
            const p = point(value);
            if (clipped.at(-1)?.[0] === 'M') clipped[clipped.length - 1] = ['M', p.x, p.y];
            else clipped.push(['M', p.x, p.y]);
        };
        for (const cut of cuts) {
            const from = endValue >= startValue ? cut.from : cut.to;
            const to = endValue >= startValue ? cut.to : cut.from;
            const reached = endValue >= startValue ? to > cursor + COORD_EPSILON : to < cursor - COORD_EPSILON;
            if (!reached) continue;
            if (!near(cursor, from)) pushLineTo(from);
            pushMoveTo(to);
            cursor = to;
        }
        if (!near(cursor, endValue)) pushLineTo(endValue);
        previous = end;
    }
    return clipped;
}

/** The lid's slots run horizontally, between its corner flaps and side walls. */
export function fefco0331LidSlots(panels: Panel[], sheetWidth: number, inside: boolean): Slot[] {
    const slots: Slot[] = [];
    for (const end of ['back', 'front']) for (const side of ['left', 'right']) {
        const corner = panels.find((p) => p.id === `lid-corner-${end}-${side}`);
        const wall = panels.find((p) => p.id === `lid-${side}`);
        if (!corner || !wall) continue;
        const c = bounds([corner.polygon]), w = bounds([wall.polygon]);
        const edge = end === 'back' ? c.maxY : c.minY;
        const crease = end === 'back' ? w.minY : w.maxY;
        const gap = Math.abs(edge - crease);
        if (gap < 0.0001) continue;
        const x = side === 'left' ? w.minX : w.maxX;
        slots.push({ edge, wall: crease, x: inside ? sheetWidth - x : x, minX: inside ? sheetWidth - c.maxX : c.minX, maxX: inside ? sheetWidth - c.minX : c.maxX, maxGap: gap + c.height / 4 });
    }
    return slots;
}

/** Widen only the on-screen representation at low zoom; cut files retain the real gap. */
export function visibleFefco0331LidSlots(commands: Path['path'], slots: Slot[], zoom: number, minVisiblePx = 3): Path['path'] {
    return commands.map((command) => {
        if (command[0] !== 'M' && command[0] !== 'L') return [...command];
        const [kind, x, y] = command;
        const slot = slots.find((s) => x >= s.minX - COORD_EPSILON && x <= s.maxX + COORD_EPSILON && (Math.abs(y - s.edge) <= COORD_EPSILON || Math.abs(y - s.wall) <= COORD_EPSILON));
        if (!slot) return [...command];
        const visible = fefco0331LidSlotVisibleGap(slot, zoom, minVisiblePx);
        const sign = Math.sign(slot.edge - slot.wall);
        return [kind, x, slot.wall + (Math.abs(y - slot.edge) < 0.0001 ? sign : -sign) * visible / 2];
    }) as Path['path'];
}

export function fefco0331LidSlotVisibleGap(slot: Slot, zoom: number, minVisiblePx = 3): number {
    const gap = Math.abs(slot.edge - slot.wall);
    return Math.min(slot.maxGap, Math.max(gap, minVisiblePx / Math.max(zoom, 0.001)));
}
