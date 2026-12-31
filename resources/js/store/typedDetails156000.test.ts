import { describe, expect, it } from 'vitest';
import page from '../fixtures/dielines/fefco-0471-polygonal-mailer-156000-pacdora-typed-details.json';
import { generateDieline } from '../lib/dieline';
import { drawingForMaterial } from '../lib/dieline/catalogueMeasurements';
import { convertFlaps, flapFields } from '../lib/dieline/flaps';
import { pacdoraFormSize } from '../lib/dieline/size';
import { svgPathToPolylines } from '../lib/dieline/svgPath';
import type { BoxParams, Design, FlapKey } from '../types/design';
import { useEditorStore } from './useEditorStore';

/**
 * Pacdora 156000's nine Details numbers, typed one after another on its page (31 December 2026): least, most and values between, over
 * sizes and boards. The fixture has its steps in their order and what its drawing measured after each; ours takes the same steps.
 */
const KEY = {
    FBP: 'flapSideBottom', OF3: 'fefco0471FrontInset', LSF: 'fefco0471SideFlap', TRH: 'dust', TRR: 'dustRadius',
    LTW: 'lockTab', FO: 'foldOffset', SLO: 'fefcoSecondLayerOffset', FO2: 'secondOffset',
} as const satisfies Record<string, FlapKey>;
const NAMES = Object.keys(KEY) as (keyof typeof KEY)[];
const SIDE = { L: 'length', W: 'width', H: 'depth' } as const;
const MAILER: BoxParams = { style: 'fefco-0471', length: 165, width: 102, depth: 83.5, thickness: 1.5, unit: 'mm', construction: 'folding' };

const store = () => useEditorStore.getState();
const current = () => (store().design.source as { params: BoxParams }).params;
const shown = () => drawingForMaterial(current(), store().design.material as string);
const open = (params: BoxParams, material = 'corrugated-e') =>
    store().loadDesign({ source: { kind: 'parametric', params }, outside: [], inside: [], faceColors: {}, material } as unknown as Design);
const take = (what: string, value: number) => {
    if (what === 'BL') store().setFlapSize('bleed', value);
    else if (what in KEY) store().setFlapSize(KEY[what as keyof typeof KEY], value);
    else if (what in SIDE) {
        // As the size fields do: the height comes down to the width and the length.
        const size = { [SIDE[what as keyof typeof SIDE]]: value };
        store().updateParams({ ...size, ...pacdoraFormSize({ ...current(), ...size }) });
    }
    else store().setMaterial(what as Design['material'], value);
};
const length = (paths: string[]) =>
    paths.flatMap((d) => svgPathToPolylines(d, { precise: true })).reduce((sum, { pts, closed }) =>
        sum + (closed ? [...pts, pts[0]] : pts).slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0), 0);
const drawn = () => {
    const d = generateDieline(shown());
    return [d.overallSize.width, d.overallSize.height, length([d.cutPath]), length(d.creasePaths), length([d.bleedPath ?? ''])];
};
const numbers = () => { const f = flapFields(shown()); return NAMES.map((name) => f[KEY[name]].value); };

type Row = [what: string, value: number, numbers?: number[], sums?: number[]];
const SUMS = ['width', 'height', 'cut', 'crease', 'print edge'], NEAR = [0.011, 0.011, 0.06, 0.02, 0.06];

describe('156000: the nine Details numbers', () => {
    it.each(Object.entries(page.runs as unknown as Record<string, Row[]>))('%s: every step of the page', { timeout: 240_000 }, (_name, rows) => {
        open(MAILER);
        const faults: string[] = [];
        rows.forEach(([what, value, want, sums], i) => {
            take(what, value);
            if (!want || !sums) return;
            const got = numbers(), ours = drawn(), step = `${i} ${what} ${value}`;
            want.forEach((v, k) => { if (Math.abs(got[k] - v) > 0.0051) faults.push(`${step}: ${NAMES[k]} ${got[k]} for ${v}`); });
            sums.forEach((v, k) => { if (Math.abs(ours[k] - v) > NEAR[k]) faults.push(`${step}: ${SUMS[k]} ${ours[k].toFixed(3)} for ${v}`); });
        });
        expect(faults).toEqual([]);
    });
});

describe('156000: around the typed numbers', () => {
    const all = () => { const d = generateDieline(shown()); return [d.cutPath, d.bleedPath, ...d.creasePaths]; };

    it('a design saved without typed numbers opens, and follows its size, as before; so does one with a few numbers the box never followed', () => {
        for (const material of ['corrugated-e', 'white-350g']) {
            const params = { ...MAILER, thickness: material === 'white-350g' ? 0.5 : 1.5 };
            open(params, material);
            const [first, opened] = [all(), numbers()];
            expect(opened).toEqual(material === 'white-350g' ? [55, 1.25, 101.5, 74, 19, 34, 0.25, 0.5, 0.8] : [55, 3.75, 100.5, 72, 18, 34, 0.75, 1.5, 2.5]);
            store().updateParams({ length: 300, width: 180, depth: 120 });
            const [second, sized] = [all(), numbers()];
            expect(sized.slice(0, 1)).toEqual([100]);
            for (const flapSizes of [{ lockTab: 40 }, { flapSideBottom: 20, fefco0471SideFlap: 60, foldOffset: 0, fefcoSecondLayerOffset: 0, secondOffset: 2 }]) {
                open({ ...params, flapSizes }, material);
                expect([all(), numbers()]).toEqual([first, opened]);
                store().updateParams({ length: 300, width: 180, depth: 120 });
                expect([all(), numbers()]).toEqual([second, sized]);
            }
        }
    });

    it('typing one number moves no other, on boards whose numbers are no hundredths, in mm and inches', () => {
        for (const [unit, size, t, material] of [['mm', [165, 102, 83.5], 0.35, 'white-250g'], ['mm', [233.3, 151.7, 71.3], 1.63, 'corrugated-e'], ['in', [9.1, 6.3, 2.8], 0.0643, 'corrugated-e']] as const) {
            open({ ...MAILER, unit, length: size[0], width: size[1], depth: size[2], thickness: t }, material);
            const before = drawn();
            store().setFlapSize('lockTab', flapFields(shown()).lockTab.value);
            expect(Object.keys(current().flapSizes!)).toHaveLength(9);
            drawn().forEach((v, i) => expect(v, `${unit} ${t} ${SUMS[i]}`).toBeCloseTo(before[i], 3));
        }
    });

    it('typed numbers survive another unit, and are given back by the reset', () => {
        open(MAILER);
        const own = numbers();
        store().setFlapSize('dustRadius', 12.25);
        store().setFlapSize('foldOffset', 0.35);
        const typed = numbers();
        expect([typed[4], typed[6]]).toEqual([12.25, 0.35]);
        const { flapSizes } = current();
        const back = convertFlaps(convertFlaps(flapSizes!, 'mm', 'in', 'fefco-0471'), 'in', 'mm', 'fefco-0471');
        open({ ...MAILER, flapSizes: back });
        expect(numbers()).toEqual(typed);
        store().resetFlapSizes();
        expect(current().flapSizes).toBeUndefined();
        expect(numbers()).toEqual(own);
    });
});
