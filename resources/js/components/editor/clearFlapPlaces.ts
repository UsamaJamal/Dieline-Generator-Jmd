import type { FlapGroup } from '@/lib/dieline/flapSpecs';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import type { DielineResult, FlapKey, Pt } from '@/types/design';
import type { FlapPlace, FlapPlaces } from './boxFlapPlaces';

type Box = { x0: number; x1: number; y0: number; y1: number };
type Line = readonly [Pt, Pt];

/** Sizes a number may be drawn at, as parts of its usual size: smaller only where it finds no room near its arrow. */
const SCALES = [1, 0.9, 0.8, 0.7];
/** How far a number may go from its usual place, in font sizes, and the step of the search. */
const REACH = 6;
const STEP = 0.4;
/** What a number drawn at half size, and one on the bleed line, cost against a move of one font size. */
const SMALLER = 8;
const ON_BLEED = 3;
/** Clear space round a label (mm). */
const GAP = 0.3;
/** Every spot to try, the cheapest first. */
const SPOTS = SCALES.flatMap((scale) => {
    const steps = Array.from({ length: 2 * Math.round(REACH / STEP) + 1 }, (_, i) => i * STEP - REACH);
    return steps.flatMap((dx) => steps.map((dy) => ({ dx, dy, scale, away: Math.hypot(dx, dy), cost: Math.hypot(dx, dy) + (1 - scale) * 2 * SMALLER })));
}).filter((s) => s.away <= REACH).sort((a, b) => a.cost - b.cost);

const linesOf = (d: string): Line[] =>
    svgPathToPolylines(d).flatMap(({ pts, closed }) => {
        const all = closed ? [...pts, pts[0]] : pts;
        return all.slice(1).map((b, i) => [all[i], b] as const);
    });

/** Whether a line touches a box (Liang-Barsky). */
function touches([a, b]: Line, r: Box): boolean {
    let [t0, t1] = [0, 1];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    for (const [p, q] of [[-dx, a.x - r.x0], [dx, r.x1 - a.x], [-dy, a.y - r.y0], [dy, r.y1 - a.y]]) {
        if (Math.abs(p) < 1e-12) {
            if (q < 0) return false;
        } else if (p < 0) t0 = Math.max(t0, q / p);
        else t1 = Math.min(t1, q / p);
        if (t0 > t1) return false;
    }
    return true;
}

/**
 * The same places, each number moved off the cut and crease lines, off the arrows and off the numbers shown with it:
 * to the nearest clear spot round its usual place, a little smaller where there is none. A number with no clear spot
 * in reach stays where it is. `halfSize` is half the width and height of a label drawn at `font`; `fixed` keeps its place.
 */
export function clearFlapPlaces(places: FlapPlaces, result: DielineResult, groups: FlapGroup[], halfSize: (key: FlapKey, font: number) => { w: number; h: number }, fixed: FlapKey[]): FlapPlaces {
    const hard = linesOf([result.cutPath, ...result.creasePaths].join(' '));
    const bleed = linesOf(result.bleedPath ?? '');
    const done: Partial<Record<FlapKey, FlapPlace | null>> = {};
    const boxAt = (key: FlapKey, at: Pt, font: number, gap = 0): Box => {
        const { w, h } = halfSize(key, font);
        return { x0: at.x - w - gap, x1: at.x + w + gap, y0: at.y - h - gap, y1: at.y + h + gap };
    };
    const place = (key: FlapKey, shownWith: FlapKey[]) => {
        const own = places[key]?.() ?? null;
        done[key] = own;
        if (!own?.font || fixed.includes(key)) return;
        const f = own.font;
        const others = shownWith.filter((k) => k !== key).flatMap((k) => {
            const q = k in done ? done[k] : places[k]?.();
            return q ? [{ key: k, place: q, set: k in done }] : [];
        });
        const taken = others.filter((o) => o.set).map((o) => boxAt(o.key, o.place.at, o.place.font ?? f));
        const arrows: Line[] = [own, ...others.map((o) => o.place)].flatMap((q) => [...(q.line ? [[q.line.a, q.line.b] as const] : []), ...(q.to ? [[q.to, q.to] as const] : [])]);
        const reach = REACH * f + halfSize(key, f).h;
        const near = (lines: Line[]) => {
            const { w, h } = halfSize(key, f);
            const all = { x0: own.at.x - reach - w, x1: own.at.x + reach + w, y0: own.at.y - reach - h, y1: own.at.y + reach + h };
            return lines.filter((l) => touches(l, all));
        };
        const [stay, soft] = [near([...hard, ...arrows]), near(bleed)];
        let best = Infinity;
        for (const { dx, dy, scale, cost } of SPOTS) {
            if (cost >= best) break;
            const at = { x: own.at.x + dx * f, y: own.at.y + dy * f };
            const box = boxAt(key, at, f * scale, GAP);
            if (taken.some((t) => t.x0 < box.x1 && t.x1 > box.x0 && t.y0 < box.y1 && t.y1 > box.y0) || stay.some((l) => touches(l, box))) continue;
            const total = cost + (soft.some((l) => touches(l, box)) ? ON_BLEED : 0);
            if (total >= best) continue;
            best = total;
            done[key] = { ...own, at, font: f * scale };
        }
    };
    // With no group open the groups' own sizes are shown together; an open group shows all of its sizes.
    const main = groups.map((g) => g.size);
    const ready = (key: FlapKey) => {
        if (key in done) return;
        // In the panel's order, so that a number is at the same spot whichever size is asked for first.
        if (main.includes(key)) for (const k of main) { if (!(k in done)) place(k, main); if (k === key) return; }
        const group = groups.find((g) => g.more.some((m) => m.key === key));
        if (!group) return void place(key, []);
        ready(group.size);
        for (const { key: k } of group.more) { if (!(k in done)) place(k, [group.size, ...group.more.map((m) => m.key)]); if (k === key) return; }
    };
    return Object.fromEntries((Object.keys(places) as FlapKey[]).map((key) => [key, () => (ready(key), done[key] ?? null)])) as FlapPlaces;
}
