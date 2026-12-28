import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import type { BoxParams } from '@/types/design';
import { registerMaterials, type RegisteredMaterial } from './materials';

// Admin library incl. extra grades Pacdora does not list (screenshot
// 2026-12-28: kraft 200/300/400g showing). 12 checklist boxes must show
// only Pacdora grades per category; greyed stay visible disabled.
const spec = { outside: '#c8a27a', inside: '#b98f63', roughness: .9, bumpScale: .1 };
const lib: [string, string][] = [
    ...['210g','250g','300g','350g','400g','500g','custom'].map(w => [`white-${w}`, 'White Paperboard'] as [string,string]),
    ...['120g','190g','200g','250g','300g','350g','400g','custom'].map(w => [`kraft-${w}`, 'Kraft Paperboard'] as [string,string]),
    ...['157g','200g','300g','350g','custom'].map(w => [`art-${w}`, 'Art Paper'] as [string,string]),
    ...['n','f','e','b','c','be','a','x','custom'].map(f => [`corrugated-${f}`, 'Corrugated Board'] as [string,string]),
    ['holographic', 'Specialty'],
];
registerMaterials(lib.map(([slug, group], sortOrder) => ({
    ...spec, slug, label: slug, group, sortOrder,
    customizable: slug.endsWith('-custom'),
    constructions: ['folding','tray','mailer','corrugated','paper','rigid'],
})) as RegisteredMaterial[]);

const BOXES: [string, BoxParams][] = [
    ['110080', { style:'tuck-round-lock', length:230, width:10, depth:310, thickness:.5, unit:'mm', construction:'folding' }],
    ['157080', { style:'flip-top-renovate', length:150, width:60, depth:60, thickness:.5, unit:'mm', construction:'folding' }],
    ['110090', { style:'tuck-lid-110090', length:164, width:164, depth:270, thickness:.5, unit:'mm', construction:'folding' }],
    ['163020', { style:'flower-lid-base', length:100.6, width:100.6, depth:100.6, thickness:.5, unit:'mm', construction:'folding' }],
    ['156200', { style:'flip-top-handle', length:305, width:205.5, depth:100.5, thickness:1.5, unit:'mm', construction:'corrugated' }],
    ['112100', { style:'barbie-favor-112100', length:150, width:93, depth:350, thickness:.5, unit:'mm', construction:'folding' }],
    ['161013', { style:'double-ears-lid-base', length:202.6, width:201.6, depth:40.6, thickness:.5, unit:'mm', construction:'folding' }],
    ['156004', { style:'tuck-snap-lock', length:162.5, width:102, depth:82, thickness:.5, unit:'mm', construction:'folding' }],
    ['106010', { style:'back-open-auto-lock', length:120.6, width:60.6, depth:161.6, thickness:.5, unit:'mm', construction:'folding' }],
    ['150040', { style:'fefco-0421', length:310, width:203.5, depth:62, thickness:1.5, unit:'mm', construction:'corrugated' }],
    ['311030', { style:'divider-folds', length:202, width:154, depth:52, thickness:3, unit:'mm', construction:'folding' }],
    ['188260', { style:'square-lid-base', length:120, width:120, depth:161, thickness:.5, unit:'mm', construction:'folding' }],
];
const EXTRA = ['white-500g','kraft-200g','kraft-300g','kraft-400g','art-157g','art-300g','corrugated-x','holographic'];
const PACDORA = new Set(['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']);

describe('12 checklist boxes material list exactly Pacdora', () => {
    for (const [id, params] of BOXES) {
        it(`${id}: no extra grades, greyed visible`, () => {
            const groups = pickerMaterialGroups(params);
            expect(groups.map(g => g.group).sort(), id).toEqual(['Art Paper','Corrugated Board','Kraft Paperboard','White Paperboard']);
            const items = groups.flatMap(g => g.items);
            for (const slug of EXTRA) expect(items.some(i => i.value === slug), `${id} ${slug}`).toBe(false);
            for (const i of items) expect(PACDORA.has(i.value), `${id} ${i.value}`).toBe(true);
            // Kraft list exactly Pacdora grades, in order (greyed first if greyed).
            const kraft = groups.find(g => g.group === 'Kraft Paperboard')!.items.map(i => i.value).sort();
            expect(kraft, id).toEqual(['kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom']);
            expect(items.some(i => i.disabled), `${id} greyed visible`).toBe(true);
        });
    }
});
