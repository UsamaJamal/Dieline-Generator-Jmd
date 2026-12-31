import type { Pt } from '@/types/design';
import { FabricText, Group, Path, Polygon, type FabricObject } from 'fabric';

/** How long the drawing takes to move to its new size (ms). */
export const MORPH_MS = 450;
/** The sizes, arrows and names come in over the last part of it, once the lines are nearly there. */
const LABELS_FROM = 0.6;

type Commands = Path['path'];
type NamedPolygon = { id: string; polygon: Pt[] };

/** Slow at both ends. */
export const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Where each place along one axis of the new drawing was in the old one, by the edges of the panels both have. */
function axisBack(pairs: [to: number, from: number][]): (v: number) => number {
    const knots: { to: number; from: number; n: number }[] = [];
    for (const [to, from] of [...pairs].sort((a, b) => a[0] - b[0])) {
        const last = knots[knots.length - 1];
        if (last && to - last.to < 0.05) {
            last.from = (last.from * last.n + from) / (last.n + 1);
            last.n++;
        } else knots.push({ to, from, n: 1 });
    }
    // Never folds back on itself.
    for (let i = 1; i < knots.length; i++) knots[i].from = Math.max(knots[i].from, knots[i - 1].from);
    return (v) => {
        if (!knots.length) return v;
        const [first, last] = [knots[0], knots[knots.length - 1]];
        if (v <= first.to) return first.from + v - first.to;
        if (v >= last.to) return last.from + v - last.to;
        const i = knots.findIndex((k) => k.to >= v);
        const [a, b] = [knots[i - 1], knots[i]];
        return mix(a.from, b.from, (v - a.to) / (b.to - a.to));
    };
}

/** Takes a point of the new drawing to where it was in the old one. */
export function placeBefore(from: NamedPolygon[], to: NamedPolygon[]): (p: Pt) => Pt {
    const old = new Map(from.map((p) => [p.id, p.polygon]));
    const xs: [number, number][] = [];
    const ys: [number, number][] = [];
    for (const { id, polygon } of to) {
        const was = old.get(id);
        if (!was?.length || !polygon.length) continue;
        for (const end of [Math.min, Math.max]) {
            xs.push([end(...polygon.map((p) => p.x)), end(...was.map((p) => p.x))]);
            ys.push([end(...polygon.map((p) => p.y)), end(...was.map((p) => p.y))]);
        }
    }
    const [x, y] = [axisBack(xs), axisBack(ys)];
    return (p) => ({ x: x(p.x), y: y(p.y) });
}

const sameCommands = (a: Commands, b: Commands) => a.length === b.length && a.every((c, i) => c[0] === b[i][0]);

function mapCommands(commands: Commands, place: (p: Pt) => Pt): Commands {
    return commands.map((command) => {
        const out: (string | number)[] = [command[0]];
        for (let i = 1; i + 1 < command.length; i += 2) {
            const p = place({ x: command[i] as number, y: command[i + 1] as number });
            out.push(p.x, p.y);
        }
        return out;
    }) as Commands;
}

const mixCommands = (a: Commands, b: Commands, k: number): Commands =>
    b.map((command, i) => command.map((v, j) => (typeof v === 'number' ? mix(a[i][j] as number, v, k) : v))) as Commands;

/**
 * Moves the drawing's objects, already in their new shape, from the old one: `step(0)` is the old drawing,
 * `step(1)` the new one exactly. A line made of the same pieces as before moves piece by piece (`before` gives
 * its old commands), any other one along with the panels around it.
 */
export function sheetMorph(objects: FabricObject[], place: (p: Pt) => Pt, before: (obj: FabricObject) => Commands | Pt[] | undefined) {
    const moves: ((k: number, labels: number) => void)[] = [];
    const visit = (obj: FabricObject) => {
        if (obj instanceof Path && before(obj) !== undefined) {
            const end = obj.path;
            const old = before(obj) as Commands;
            const start = old.length && sameCommands(old, end) ? old : mapCommands(end, place);
            moves.push((k) => (obj.path = k >= 1 ? end : mixCommands(start, end, k)));
        } else if (obj instanceof Polygon && before(obj) !== undefined) {
            const end = obj.points;
            const old = before(obj) as Pt[];
            const start = old.length === end.length ? old : end.map(place);
            moves.push((k) => (obj.points = k >= 1 ? end : end.map((p, i) => ({ x: mix(start[i].x, p.x, k), y: mix(start[i].y, p.y, k) })) as typeof end));
        } else if (obj instanceof Group && !(obj instanceof FabricText) && obj.getObjects().some((o) => before(o) !== undefined)) {
            obj.getObjects().forEach(visit);
        } else {
            const opacity = obj.opacity;
            moves.push((_, labels) => (obj.opacity = opacity * labels));
        }
    };
    objects.forEach(visit);
    /** `u`: the time gone, 0 to 1. */
    return (u: number) => {
        const k = u >= 1 ? 1 : ease(Math.max(0, u));
        const labels = u >= 1 ? 1 : Math.max(0, (u - LABELS_FROM) / (1 - LABELS_FROM));
        moves.forEach((move) => move(k, labels));
        return k;
    };
}
