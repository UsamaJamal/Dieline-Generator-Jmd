import { bounds, fromMm, round, toMm, type FlapGroupKey } from '@/lib/dieline';
import type { BoxSide } from '@/store/useEditorStore';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import type { FlapMark } from './flapAnnotations';

type Key = Extract<FlapKey, `pizza${string}`>;
export type PizzaDetail = { key: Key; label: string; value: number; unit: string; children?: PizzaDetail[] };

/** Measurements follow the pizza dieline's construction, in the current display unit. */
export function pizzaDetails(params: BoxParams): PizzaDetail[] {
    const L = toMm(params.length, params.unit), W = toMm(params.width, params.unit), H = toMm(params.depth, params.unit);
    const slotW = Math.max(6, Math.round(W / 5)), sideH = Math.max(H - 1.5, 4);
    const sideLength = L - 6.5, frontLength = W - 3;
    const reach = (length: number) => Math.min(sideH, length / 4 / Math.tan(20 * Math.PI / 180));
    const length = (key: Key, label: string, mm: number, children?: PizzaDetail[]): PizzaDetail => ({ key, label, value: round(fromMm(mm, params.unit), params.unit === 'in' ? 4 : 2), unit: params.unit, children });
    const degree = (key: Key, label: string, value: number): PizzaDetail => ({ key, label, value, unit: '°' });
    return [
        length('pizzaRear', 'Rear corner flaps', (W - slotW) / 2, [length('pizzaNX', 'NX', 5)]),
        length('pizzaLocks', 'Locking tabs and slots', 2, [length('pizzaSW', 'SW', slotW), length('pizzaSP', 'SP', 2 * slotW), length('pizzaCR', 'CR', 2), length('pizzaSW1', 'SW1', slotW - 1)]),
        length('pizzaInner', 'Inner side panels', H + 1.5, [length('pizzaD2', 'D2', H - 2.25), length('pizzaSX', 'SX', 1.5)]),
        length('pizzaLid', 'Lid side flaps', reach(sideLength), [length('pizzaMT', 'MT', 20), length('pizzaMR', 'MR', Math.min(15, reach(sideLength) / 3))]),
        length('pizzaThumb', 'Thumb cut', Math.min(7.5, W * 0.1, reach(frontLength) * 0.4), [length('pizzaR2', 'R2', Math.min(7.5, W * 0.1, reach(frontLength) * 0.4)), length('pizzaR3', 'R3', Math.min(10, H * 0.4, W * 0.15))]),
        length('pizzaSlot', 'Slot', Math.min(9, reach(sideLength) * 0.2), [length('pizzaSW2', 'SW2', Math.round(L / 3))]),
        length('pizzaFront', 'Front corner flaps', H + 1.5), length('pizzaFold', 'Fold offset', 0.75), length('pizzaLayer', 'Second layer offset', 1.5), length('pizzaBleed', 'Bleed', 5),
    ];
}

export function pizzaMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, openGroups: FlapGroupKey[] = []): FlapMark[] {
    const get = (id: string) => result.panels.find((p) => p.id === id);
    const base = get('lid'), lip = get('lid-lip'), backWing = get('lid-left-top'), frontWing = get('lid-left-bottom'), sideWall = get('lid-left'), lid = get('base'), lidSide = get('left'), front = get('front');
    if (!base || !lip || !backWing || !frontWing || !sideWall || !lid || !lidSide || !front) return [];
    const b = bounds([base.polygon]), top = bounds([lip.polygon]), wing = bounds([backWing.polygon]), wall = bounds([sideWall.polygon]), fw = bounds([frontWing.polygon]), ld = bounds([lid.polygon]), flap = bounds([lidSide.polygon]), fr = bounds([front.polygon]);
    const L = toMm(params.length, params.unit), W = toMm(params.width, params.unit), slotW = Math.max(6, Math.round(W / 5));
    const font = Math.max(4, Math.max(result.overallSize.width, result.overallSize.height) * 0.02);
    const x0 = wall.maxX, mid = x0 + W / 2, first = mid - slotW, second = mid + slotW;
    const flip = (p: Pt): Pt => ({ x: side === 'inside' ? result.overallSize.width - p.x : p.x, y: p.y });
    const seg = (a: Pt, z: Pt) => { const x = flip(a), y = flip(z); return x.x > y.x || (x.x === y.x && x.y > y.y) ? { a: y, b: x } : { a: x, b: y }; };
    type Spec = { at: Pt; line?: { a: Pt; b: Pt }; to?: Pt };
    const horiz = (a: number, z: number, y: number): Spec => ({ at: { x: (a + z) / 2, y: y + font }, line: seg({ x: a, y }, { x: z, y }) });
    const vert = (x: number, a: number, z: number): Spec => ({ at: { x: x + font, y: (a + z) / 2 }, line: seg({ x, y: a }, { x, y: z }) });
    const leader = (at: Pt, target: Pt): Spec => ({ at, to: flip(target) });
    const slotY = b.minY + 2;
    const specs: Record<Key, Spec> = {
        pizzaRear: vert(wing.minX + wing.width / 2, wing.minY, wing.maxY),
        pizzaNX: leader({ x: wing.maxX + font, y: wing.minY + font }, { x: wing.maxX, y: wing.minY }),
        pizzaLocks: horiz(first, second, slotY),
        pizzaSW: horiz(first - slotW / 2, first + slotW / 2, slotY),
        pizzaSP: horiz(first, second, slotY - font * 0.7),
        pizzaCR: leader({ x: second + font, y: slotY + font * 1.6 }, { x: second - slotW / 2, y: slotY }),
        pizzaSW1: horiz(first - (slotW - 1) / 2, first + (slotW - 1) / 2, top.minY + 3.75),
        pizzaInner: { ...vert(top.maxX - font * 5.5, top.minY, top.maxY), at: { x: top.maxX - font * 3.8, y: (top.minY + top.maxY) / 2 - font * 0.55 } },
        pizzaD2: { ...vert(top.maxX - font * 2, top.minY + 3.75, top.maxY), at: { x: top.maxX - font * 0.3, y: (top.minY + 3.75 + top.maxY) / 2 + font * 0.55 } },
        pizzaSX: leader({ x: wall.minX + font, y: top.minY + font * 2 }, { x: wall.maxX, y: top.minY + 3.75 }),
        pizzaLid: horiz(flap.minX, flap.maxX, flap.minY + font * 3),
        pizzaMT: leader({ x: fr.minX + font, y: fr.maxY - font }, { x: fr.minX + font * 0.7, y: fr.maxY - font * 0.5 }),
        pizzaMR: leader({ x: fr.maxX - font, y: fr.maxY - font }, { x: fr.maxX - font * 0.7, y: fr.maxY - font * 0.5 }),
        pizzaThumb: leader({ x: mid - font * 2, y: fr.minY - font }, { x: mid, y: fr.minY }),
        pizzaR2: leader({ x: mid - font * 2, y: fr.maxY - font }, { x: mid, y: fr.maxY }),
        pizzaR3: leader({ x: mid + font * 1.5, y: top.maxY - font * 2 }, { x: mid, y: top.maxY - 2 }),
        pizzaSlot: leader({ x: flap.minX + font, y: (flap.minY + flap.maxY) / 2 + font * 2 }, { x: flap.minX, y: (flap.minY + flap.maxY) / 2 }),
        pizzaSW2: vert(lidSide.hinge?.a.x ?? flap.maxX, (flap.minY + flap.maxY - Math.round(L / 3)) / 2, (flap.minY + flap.maxY + Math.round(L / 3)) / 2),
        pizzaFront: vert(fw.maxX - font, fw.minY, fw.maxY),
        pizzaFold: horiz(x0 - 0.75, x0, b.maxY - font),
        pizzaLayer: horiz(x0, x0 + 1.5, b.maxY),
        pizzaBleed: leader({ x: ld.maxX + font * 2, y: ld.maxY }, { x: ld.maxX, y: ld.maxY }),
    };
    const details = pizzaDetails(params), open = openGroups.filter((k) => details.some((d) => d.key === k && d.children));
    const all = details.flatMap((d) => [d, ...(d.children ?? [])]);
    const selected = all.find((d) => d.key === focus) ?? details[0];
    const display = open.length ? details.filter((d) => open.includes(d.key)).flatMap((d) => d.key === 'pizzaLocks' ? d.children ?? [] : [d, ...(d.children ?? [])]) : focus?.startsWith('pizza') ? [selected] : details.flatMap((d) => d.children ? (d.key === 'pizzaLocks' ? d.children : [d, ...d.children]) : [d]);
    return display.flatMap((d) => { const mark = specs[d.key]; return mark ? [{ key: d.key, text: `${d.value}${d.unit === '°' ? '°' : ''}`, ...mark, at: flip(mark.at) }] : []; });
}
