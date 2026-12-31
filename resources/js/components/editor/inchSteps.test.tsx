// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import least from '@/fixtures/dielines/flip-top-boxes-fixed-150440-least.json';
import read from '@/fixtures/dielines/inch-steps.json';
import { flapFields, generateDieline, validateParams } from '@/lib/dieline';
import type { FlapKey } from '@/types/design';
import { bounds } from '@/lib/dieline/geometry';
import { pathLines } from '@/lib/dieline/pacdoraReading';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design, Pt } from '@/types/design';
import { BoxBasics } from './BoxSettings';
import { pickBasicDimensions } from './dielineAnnotations';
import { inOtherUnit } from './UnitSwitch';

/** Four Pacdora boxes with the unit switch on inches, and 150440's least sizes in mm, typed into our own form one after another as on the page (the fixture says how it was read). Every expected number is the page's. */
type Drawing = { pieces: number[][]; bleed: ((number | null)[] | null)[] };
type Step = Partial<Drawing> & { set: [string, number | string, /** The thickness the page picks a stock with, mm. */ number?][]; shown?: (number | null)[]; stock?: string; /** Where the page went another way than it did in mm: see the fixture's note. */ apart?: string; details?: Partial<Record<FlapKey, number>> };
type Sequence = { start: { mm: number[]; boardMm?: number; material?: string; unit?: string }; steps: Step[] };

const BOXES: Record<string, { params: Partial<BoxParams>; /** The page's cut has the outline twice. */ outlineTwice?: true }> = {
    '36201102': { params: { style: 'rigid-square-drawer', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20 } as BoxParams['rigid'] } },
    '181230': { params: { style: 'gusseted-polygon-tube', construction: 'folding' }, outlineTwice: true },
    '150440': { params: { style: 'flip-top-fixed', construction: 'folding' } },
    '204030': { params: { style: 'six-grid', construction: 'folding' } },
    '36101108': { params: { style: 'rigid-lotion-flip-top', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20 } as BoxParams['rigid'] } },
};
const store = useEditorStore.getState, original = store().design;
const now = () => (store().design.source as { params: BoxParams }).params;
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;

function Basics() {
    const source = useEditorStore((s) => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}
const start = (id: string, { mm: [length, width, depth], boardMm, material, unit = 'in' }: Sequence['start']) => act(() => {
    const params = { unit: 'mm', length, width, depth, thickness: boardMm ?? 0.5, ...BOXES[id].params } as BoxParams;
    store().loadDesign({ ...original, ...(material && { material: material as Design['material'] }), source: { kind: 'parametric', params: { ...params, ...(material && { measuredEditorStock: material }) } as BoxParams } });
    if (unit === 'in') store().updateParams(inOtherUnit(now(), 'in'));
});
const typeInto = (input: HTMLInputElement, value: number) => act(() => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.blur();
});
const field = (label: string) => Array.from(host.querySelectorAll('label')).find((l) => l.textContent?.startsWith(label))!.querySelector('input')!;
const LABEL: Record<string, string> = { length: 'Length', width: 'Width', depth: 'Depth' };
function set([what, value, mm]: Step['set'][number]) {
    if (what in LABEL) typeInto(field(LABEL[what]), value as number);
    else if (what === 'board') typeInto(host.querySelector<HTMLInputElement>('input[aria-label="Thickness"]') ?? field('Chipboard'), value as number);
    else if (what === 'mode') act(() => store().updateParams({ sizeMode: value as BoxParams['sizeMode'] }));
    else if (what === 'material') act(() => store().setMaterial(value as Design['material'], mm));
    else act(() => store().setFlapSize(what as FlapKey, Math.max(flapFields(now())[what as FlapKey].min, Math.min(flapFields(now())[what as FlapKey].max, value as number))));
}

const near = (ours: number, theirs: number, within: number, what: string) => expect(Math.abs(ours - theirs), `${what}: ${ours} for ${theirs}`).toBeLessThanOrEqual(within);
const total = (paths: string[]) => pathLines(paths).reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
/** Our cut as the browser measures it: it takes a round as cubic curves (4/3 (√2 - 1) as the handle), 1.403e-4 of its length too long (sizeMode.test.ts). */
const measured = (path: string) => {
    const lines = pathLines([path]), long = ([a, b]: [Pt, Pt]) => Math.hypot(b.x - a.x, b.y - a.y), way = ([a, b]: [Pt, Pt]) => Math.atan2(b.y - a.y, b.x - a.x);
    return lines.reduce((sum, line, i) => {
        const round = [lines[i - 1], lines[i + 1]].some((next) => next && Math.abs(long(next) / long(line) - 1) < 0.01 && Math.abs(Math.sin(way(next) - way(line))) > 1e-4 && Math.abs(Math.sin(way(next) - way(line))) < 0.05);
        return sum + long(line) * (round ? 1 + 1.403e-4 : 1);
    }, 0);
};
const extent = (pts: Pt[]) => { const b = bounds([pts]); return [b.width, b.height]; };
function drawnAs(id: string, { pieces, bleed }: Drawing, at: string) {
    const { material } = store().design, result = generateDieline(now(), material);
    expect(validateParams(now(), material), at).toEqual([]);
    const own = result.partPaths ? result.parts!.map((part) => result.partPaths![part]!) : [result];
    expect(own).toHaveLength(pieces.length);
    own.forEach(({ cutPath, creasePaths, bleedPath }, i) => {
        const [w, h, cut, crease] = pieces[i], what = `${at}, piece ${i}`;
        const size = extent(pathLines([cutPath]).flat());
        near(size[0], w, 0.03, `${what} width`);
        near(size[1], h, 0.03, `${what} height`);
        near(measured(cutPath) * (BOXES[id].outlineTwice ? 2 : 1), cut, 0.15, `${what} cut`);
        near(total(creasePaths), crease, 0.1, `${what} creases`);
        const theirs = bleed[i];
        if (!theirs) return expect(bleedPath, what).toBe('');
        const rings = svgPathToPolylines(bleedPath, { precise: true, arcSegments: 128 }).map(({ pts }) => pts), edge = extent(rings.flat());
        [' width', ' height'].forEach((side, k) => { if (theirs[k] !== null) near(edge[k], theirs[k]!, 0.03, `${what} print edge${side}`); });
        near(rings.reduce((sum, ring) => sum + ring.reduce((n, p, k) => n + Math.hypot(ring[(k + 1) % ring.length].x - p.x, ring[(k + 1) % ring.length].y - p.y), 0), 0), theirs[2]!, 0.15, `${what} print edge`);
    });
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root.render(<Basics />));
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
    store().loadDesign(original);
    vi.unstubAllGlobals();
});

const inches = Object.entries(read.boxes as unknown as Record<string, { sequences: Sequence[] }>).map(([id, box]) => [`${id} typed in inches`, { id, ...box }] as const);
describe.each([...inches, ['150440, the least sizes in mm', { id: '150440', sequences: [least as unknown as Sequence] }] as const])('Pacdora %s', (_name, { id, sequences }) => {
    it.each(sequences.map((s, i) => [i + 1, s] as const))('sequence %i: every step is drawn and written as on the page', (_i, { start: from, steps }) => {
        start(id, from);
        for (const step of steps) {
            step.set.forEach(set);
            const at = step.set.map((s) => s.join(' ')).join(', ');
            if (step.apart === 'drawing') continue;
            if (step.stock && !step.apart) expect(store().design.material, `${at}: the material`).toBe(step.stock);
            if (step.shown) {
                const keys = ['length', 'width', 'depth'].filter((_, k) => step.shown![k] !== null), said = step.shown.filter((v) => v !== null);
                // Our field keeps the number typed, 10.125, where the drawing says what became of it, 10.1248.
                keys.forEach((k, i) => near(Number(field(LABEL[k]).value), said[i]!, 0.0003, `${at}: ${k} in the form`));
                const labels = pickBasicDimensions(generateDieline(now(), store().design.material), 'outside', now()).map((d) => Math.round(d.valueMm / (now().unit === 'in' ? 25.4 : 1) * 1e4) / 1e4);
                expect(labels, `${at}: numbers on the drawing`).toEqual(expect.arrayContaining(said));
            }
            for (const [key, value] of Object.entries(step.details ?? {})) expect(flapFields(now())[key as FlapKey].value, `${at}: ${key}`).toBe(value);
            if (step.pieces) drawnAs(id, step as Drawing, at);
        }
    });
});
