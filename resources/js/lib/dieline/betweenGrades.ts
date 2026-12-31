import type { Pt } from '../../types/design';
import { offset, polygonsToPath, pt, union } from './geometry';
import { svgPathToPolylines } from './svgPath';

/**
 * The drawing of a custom board between the grades a template was measured in.
 *
 * Pacdora draws a custom board like the fixed grade of the same thickness, and between two grades its measures do not
 * run in a straight line: each follows the thickness through a few roundings (a crease drop of 1.5 boards to 0.05 mm, a
 * relief of a third of a board to 0.1 mm, half millimetres). So every number of a measured drawing is written as a sum
 * of at most three of those `STEPS`, the fewest that give back all the grades, and read off at the custom thickness.
 * What the steps leave over (tangent points on a curve, mostly) goes straight from one grade to the next. A grade
 * itself always comes back as it was measured. Checked against readings of 2026-12-30: customThickness.test.ts.
 */
const to = (x: number, step: number) => Math.floor(x / step + 0.5) * step;
/** To 0.05 mm, a half going up. Multiplied and not divided, so that 1.5 × 0.35 goes down as it does on Pacdora. */
const fine = (x: number) => Math.floor(x * 20 + 0.5) / 20;
const past = (limit: number) => (t: number) => (t > limit ? 1 : 0);
const drop = (t: number) => fine(t <= 0.5 ? 1.5 * t : t);
const round = (t: number) => (t <= 0.5 ? fine(1.3 * t) : Math.min(3, fine(1.2 * t)));
const rise = (t: number) => Math.min(t, 2);
const relief = (t: number) => to(t / 3, 0.1);
const joint = (t: number) => Math.max(0.5, to(0.6 * t, 0.5));

const SHOULDER = [[0.83, 3], [1.18, 3.5], [1.23, 4], [1.45, 5], [2.05, 6], [2.15, 6.5], [2.25, 7], [2.4, 8], [2.8, 9], [3.5, 12], [4.5, 15]];

const seat = (t: number) => (t <= 0.6 ? t : t < 0.675 ? 2 * t - 0.6 : t < 0.75 ? 2 * t - 0.55 : t < 2.25 ? to(t, 0.5) : to(t, 0.5) + 1);

export const STEPS = {
    board: (t: number) => t,
    /** How far a tuck's crease lies in from the edge of its lid. */
    drop,
    /** From 0.6 mm on the wall at the glue joint is 0.5 mm narrower; 0.55 mm still has the wide one. */
    trim: past(0.575),
    /** Past 0.5 mm the board is drawn as a thick one. */
    thick: past(0.525),
    rise,
    round,
    fine,
    /** Whole half millimetres, but for the thinnest papers. */
    half: (t: number) => (t <= 0.25 ? t : to(t, 0.5)),
    /** The relief at the foot of a wall: an arc of `joint`, its middle `relief` off the crease, `run` along it. */
    relief,
    joint,
    run: (t: number) => Math.sqrt(joint(t) ** 2 - relief(t) ** 2),
    stand: (t: number) => round(t) + Math.sqrt(Math.max(0, round(t) ** 2 - rise(t) ** 2)),
    gap: (t: number) => (t <= 0.5 ? fine(0.6 * t) : fine(t)),
    share: (t: number) => fine(0.6 * t),
    /** Two thirds of a board, to the 0.05 mm under it (an exact one too); whole half millimetres from 1 mm on. */
    under: (t: number) => (t < 1 ? (Math.ceil((t * 40) / 3 - 1e-6) - 1) / 20 : Math.floor((t * 4) / 3 + 1e-9) / 2),
    /** The board to 0.6 mm, then twice as fast less a step, half millimetres from 0.75 mm on (109020, sizes read every 0.02 mm). */
    seat,
    /** The round of the lid over it: at least a millimetre smaller than the flap is long. */
    lid: (t: number) => Math.max(1, seat(t)),
    /** How much shorter than its lid's a flap is there: what the board is past a step of about half a millimetre. */
    slack: (t: number) => (t <= 0.6 ? 0 : t < 0.675 ? t - 0.6 : t < 0.75 ? t - 0.55 : t < 1.35 ? t - 0.5 : t < 2.25 ? t : t + 1),
    /**
     * The room between two boards that go round each other. The board is floored to a 0.075 mm grid below 1 mm, where one
     * exactly on a line counts as the step under it, and to a 0.75 mm grid from there on.
     */
    ease: (t: number) => (t < 1 ? 0.15 * Math.floor((t - 1e-9) / 0.075) : 1.5 * Math.floor((t + 1e-9) / 0.75)),
    /**
     * How wide a rolled wall's shoulder is (160160): 2 mm for a paper, which has one crease there, then about three
     * boards. Each limit lies between two readings at most 0.1 mm apart, past 2.3 mm 0.2 mm; from 3 to 5 mm only the
     * three flutes were read.
     */
    shoulder: (t: number) => SHOULDER.reduce((width, [from, next]) => (t >= from ? next : width), 2),
    quarter: (t: number) => Math.max(t, 0.25),
    flute: past(1.1),
    heavy: past(2.2),
    /** What the overall height of 156221 loses besides, in whole millimetres; read from its sheet sizes. */
    whole: (t: number) => (t < 0.95 ? 0 : t < 1.75 ? 1 : t < 2.5 ? 2 : t < 3.5 ? 4 : 5),
    over: (t: number) => Math.max(0, t - 2),
    /** From 1.5 mm on, two boards a millimetre. */
    twice: (t: number) => Math.max(0, 2 * t - 3),
};
export type Step = keyof typeof STEPS;

export type GradeRule = {
    /** Which of the `faces` is the glue flap, if the bleed does not go round it. */
    glue?: number;
    /** What the measures of this template step by. */
    by: Step[];
    /** Thicknesses past which it is another drawing: only grades on the same side are used together. */
    breaks?: number[];
    /** The range that was compared with Pacdora (mm). Beyond it the caller keeps its own way. */
    from?: number;
    to?: number;
    /** The thickest grade to find the steps with, if not 3 mm. */
    grades?: number;
};

export type Measured = { t: number; cut: string; faces?: string[]; panels?: string[]; bleed: string; bleedMm: number };
type Model = { at: (t: number) => number; miss: number };

const NUMBER = /-?\d*\.?\d+(?:e-?\d+)?/g;
/** Pacdora gives three decimals; two thousandths of a miss are its rounding. */
const EXACT = 0.0016;

/** Least squares; nothing if the columns say the same. */
function solve(rows: number[][], values: number[]): number[] | undefined {
    const n = rows[0].length;
    const m = Array.from({ length: n }, (_, i) => [
        ...Array.from({ length: n }, (_, j) => rows.reduce((sum, r) => sum + r[i] * r[j], 0)),
        rows.reduce((sum, r, k) => sum + r[i] * values[k], 0),
    ]);
    for (let i = 0; i < n; i++) {
        let best = i;
        for (let k = i + 1; k < n; k++) if (Math.abs(m[k][i]) > Math.abs(m[best][i])) best = k;
        if (Math.abs(m[best][i]) < 1e-9) return;
        [m[i], m[best]] = [m[best], m[i]];
        for (let k = 0; k < n; k++) {
            if (k === i) continue;
            const f = m[k][i] / m[i][i];
            for (let j = i; j <= n; j++) m[k][j] -= f * m[i][j];
        }
    }
    return m.map((row, i) => row[n] / row[i]);
}

/** Every choice of one, two or three steps, the short ones first. */
function choices(by: Step[]): Step[][] {
    const out: Step[][] = by.map((a) => [a]);
    by.forEach((a, i) => by.slice(i + 1).forEach((b) => out.push([a, b])));
    by.forEach((a, i) => by.forEach((b, j) => j > i && by.slice(j + 1).forEach((c) => out.push([a, b, c]))));
    return out;
}

function fit(grades: number[], values: number[], tries: Step[][]): Model {
    let best: Model | undefined;
    let terms = 1;
    for (const steps of tries) {
        if (steps.length > terms) {
            // More steps than the grades can tell apart prove nothing, nor does a third for a few hundredths.
            if (best && (best.miss < EXACT || (terms === 2 && best.miss < 0.02))) break;
            if (steps.length > 1 && grades.length < steps.length + 2) break;
            terms = steps.length;
        }
        const rows = grades.map((t) => [1, ...steps.map((s) => STEPS[s](t))]);
        const k = solve(rows, values);
        if (!k) continue;
        const miss = Math.max(...rows.map((r, i) => Math.abs(r.reduce((sum, x, j) => sum + x * k[j], 0) - values[i])));
        if (!best || miss < best.miss - 0.001) best = { miss, at: (t) => steps.reduce((sum, s, j) => sum + k[j + 1] * STEPS[s](t), k[0]) };
        if (best.miss < EXACT) break;
    }
    return best ?? { miss: 0, at: () => 0 };
}

/** One set of numbers of the drawing, from the grades to the thickness asked for. */
function reader(grades: number[], t: number, by: Step[], seen: Map<string, Model>) {
    const tries = choices(by);
    const high = grades.findIndex((g) => g >= t - 1e-9);
    const [a, b] = high < 0 ? [grades.length - 1, grades.length - 1] : [grades[high] - t < 1e-9 ? high : Math.max(0, high - 1), high];
    const part = a === b ? 0 : (t - grades[a]) / (grades[b] - grades[a]);
    return (values: number[]) => {
        const first = values[0];
        const shape = values.map((v) => v - first);
        if (shape.every((v) => Math.abs(v) < 1e-9)) return first;
        const key = shape.map((v) => v.toFixed(3)).join();
        let model = seen.get(key);
        if (!model) seen.set(key, (model = fit(grades, shape, tries)));
        const left = [a, b].map((i) => shape[i] - model.at(grades[i]));
        return first + model.at(t) + left[0] + (left[1] - left[0]) * part;
    };
}

function blend(values: unknown[], read: (values: number[]) => number): unknown {
    const [first] = values;
    if (typeof first === 'number') return Number(read(values as number[]).toFixed(6));
    if (typeof first === 'string') {
        const numbers = (values as string[]).map((v) => (v.match(NUMBER) ?? []).map(Number));
        let i = 0;
        return first.replace(NUMBER, () => {
            const at = i++;
            return String(Number(read(numbers.map((n) => n[at])).toFixed(6)));
        });
    }
    if (Array.isArray(first)) return first.map((_, i) => blend(values.map((v) => (v as unknown[])[i]), read));
    if (first && typeof first === 'object')
        return Object.fromEntries(Object.keys(first).map((key) => [key, blend(values.map((v) => (v as Record<string, unknown>)[key]), read)]));
    return first;
}

/** The outline without the points a curve does not need: within 0.02 mm of it. */
function sparse(points: Pt[]): Pt[] {
    const keep = (from: number, to: number): Pt[] => {
        const [a, b] = [points[from], points[to % points.length]];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const length = Math.hypot(dx, dy);
        let far = 0.02;
        let at = -1;
        for (let i = from + 1; i < to; i++) {
            const [x, y] = [points[i].x - a.x, points[i].y - a.y];
            const away = length < 1e-9 ? Math.hypot(x, y) : Math.abs(x * dy - y * dx) / length;
            if (away > far) [far, at] = [away, i];
        }
        return at < 0 ? [a] : [...keep(from, at), ...keep(at, to)];
    };
    const half = Math.floor(points.length / 2);
    return [...keep(0, half), ...keep(half, points.length)];
}

/** The edge of the print, drawn as in the measured ones: `mm` out from the cut, and the sheet moved by as much. */
export function bleedOf(row: Pick<Measured, 'faces' | 'panels'>, mm: number, glue?: number) {
    const faces = (row.faces ?? row.panels ?? []).filter((_, i) => i !== glue).map((d) => svgPathToPolylines(d, { precise: true })[0].pts);
    return polygonsToPath(offset(union(faces).map(sparse), mm, true).map((ring) => ring.map((p) => pt(p.x + mm, p.y + mm))));
}

const layout = (row: Measured) => row.cut.replace(NUMBER, '#');
const drawn = new WeakMap<object, Map<string, unknown>>();
/** What the measures step by is the same at every thickness: found once for each drawing. */
const models = new WeakMap<GradeRule, Map<number, Map<string, Model>>>();

/**
 * The measured drawing in a custom board of any thickness, or nothing for a stock that is not custom or a thickness
 * outside the measured ones.
 */
export function betweenGrades<T extends Measured>(profiles: Record<string, T>, stock: string | undefined, t: number, rule: GradeRule): T | undefined {
    const custom = /^(white|kraft|art|corrugated)-custom$/.exec(stock ?? '');
    if (!custom || !Number.isFinite(t)) return;
    const thickest = Math.min(rule.to ?? 3, 3);
    if (t < (rule.from ?? 0.2) - 1e-9 || t > thickest + 1e-9) return;
    const paper = custom[1] !== 'corrugated';
    const cache = drawn.get(profiles) ?? new Map<string, unknown>();
    drawn.set(profiles, cache);
    const key = `${paper} ${t.toFixed(6)}`;
    if (cache.has(key)) return cache.get(key) as T | undefined;

    const side = (x: number) => (rule.breaks ?? []).filter((limit) => x > limit).length;
    const byGrade = new Map<number, T>();
    for (const row of Object.values(profiles)) if (row.t <= (rule.grades ?? 3) && side(row.t) === side(t) && !byGrade.has(row.t)) byGrade.set(row.t, row);
    const rows = [...byGrade.values()].sort((p, q) => p.t - q.t);
    const thinnest = Object.values(profiles).reduce((p, q) => (q.t < p.t ? q : p));
    let result: T | undefined;
    if (rows.length && rows.every((row) => layout(row) === layout(rows[0]))) {
        const plain = rows.map((row) => ({ ...row, bleed: '' }));
        const known = models.get(rule) ?? new Map<number, Map<string, Model>>();
        models.set(rule, known);
        const seen = known.get(side(t)) ?? new Map<string, Model>();
        known.set(side(t), seen);
        const made = blend(plain, reader(rows.map((row) => row.t), t, rule.by, seen)) as T;
        const bleedMm = paper ? thinnest.bleedMm : 5;
        result = { ...made, t, bleedMm, bleed: bleedOf(made, bleedMm, rule.glue) };
    }
    cache.set(key, result);
    if (cache.size > 60) cache.delete(cache.keys().next().value!);
    return result;
}
