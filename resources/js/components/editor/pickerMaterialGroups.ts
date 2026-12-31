import { boxStock, isFlipTopMagnetic361011 } from '@/lib/three/boxStock';
import { greyboards, materialGroups, materialGroupsFor, type MaterialGroup } from '@/lib/three/materials';
import type { BoxParams } from '@/types/design';

/**
 * Pacdora 10001038 (live 2026-12-28): B-flute is shown greyed, but
 * clicking it does not reject like greyed 120 g kraft does — it
 * converts the board to Custom corrugated at this box's 1.5 mm top
 * (range 0.8-1.5 mm). Only that one proven conversion is returned;
 * every other greyed click stays a no-op.
 */
export function greyedMaterialConversion(
    params: BoxParams | null,
    slug: string,
): { value: string; thicknessMm: number } | null {
    if (params?.style === 'reverse-tuck' && params.options?.cosmeticsJar && slug === 'corrugated-b')
        return { value: 'corrugated-custom', thicknessMm: 1.5 };
    return null;
}

/** Stock availability shared by the editor and the catalogue regression sweep. */
export function pickerMaterialGroups(params: BoxParams | null): MaterialGroup[] {
    if (params?.style === 'sleeve-mailer') {
        // Pacdora 150120 material menu, 23 December 2026: four categories, 120g kraft greyed, all flutes
        // through A offered. 350g kraft is greyed for now — its measured capture is still pending.
        const pending = new Set(['kraft-120g', 'kraft-350g']);
        return materialGroups().filter(g => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(g.group))
            .map(g => ({ ...g, items: g.items.filter(item => item.value !== 'art-157g')
                .map(item => pending.has(item.value) ? { ...item, disabled: true } : item) }));
    }
    // Pacdora 361011 Flip Top Magnetic is chipboard only, no material
    // menu: a saved draft without rigidCoreProfile must not fall back
    // to the generic rigid wrap-paper picker.
    if (isFlipTopMagnetic361011(params)) return [{ group: 'Greyboard', items: greyboards() }];
    const baseGroups = materialGroupsFor(params);
    // Buttonhole Face Cream (10201103): baseGroups already carries the
    // boxStock closed list (no art 157g, no 200g/300g/400g kraft, kraft
    // 120g greyed, A + multiwall greyed, C/BE on at the fitted L > 160).
    // Only the small-size tier is picker-side: below L 60 mm E/B are also
    // greyed. Corrugated order: enabled grades, Custom, then every greyed
    // grade below Custom (never hidden), at every size.
    if (params?.options?.buttonholeFaceCream) {
        const lengthMm = params.length * (params.unit === 'in' ? 25.4 : 1);
        const greyFlutes = new Set(lengthMm >= 60 ? [] : ['corrugated-e', 'corrugated-b']);
        const fluteOrder = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.filter(g => ['White Paperboard','Kraft Paperboard','Art Paper','Corrugated Board'].includes(g.group)).map(g => ({ ...g, items: g.items.map(item => greyFlutes.has(item.value) ? { ...item, disabled: true } : item).sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || fluteOrder.indexOf(a.value) - fluteOrder.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.style === 'fefco-0409') {
        // Pacdora 151010: no art 157g; corrugated enabled grades, then
        // Custom, then greyed AC/AA/triple-wall below it (never hidden).
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-custom','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.map(g => ({ ...g, items: g.items.filter(item => item.value !== 'art-157g').sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.style === 'gable' && params.options?.window && (params.options.bottom ?? 'snap-lock') === 'snap-lock') {
        // Pacdora 112290: no art 157g; corrugated enabled grades, then
        // Custom, then greyed grades below it (never hidden). Greyed
        // state itself comes from boxStock by size.
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.map(g => ({ ...g, items: g.items.filter(item => item.value !== 'art-157g').sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.reverseTuck100010) {
        // Pacdora 100010: art 200g/350g/custom only (no 157g); corrugated
        // enabled N/F/E/B, then Custom, then greyed C/BE/A/multiwall below
        // it (never hidden). Greyed state comes from boxStock by size.
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-custom','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.map(g => ({ ...g, items: g.items.filter(item => item.value !== 'art-157g').sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.style === 'mailer' && !params.options?.sweetBox && !params.options?.fefco0427) {
        // Pacdora 150010 (inspection + re-inspection 2026-12-31):
        // art 157g IS listed for Mailer (keep, greyed like other art
        // grades); white/art grades greyed, customs on, kraft 120g
        // greyed / 190/250/350g + custom on, single flutes N-A +
        // custom on, double/triple greyed below Custom every size.
        // Greyed state from boxStock; order enabled, Custom, greyed.
        const listed = new Set(['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-157g','art-200g','art-250g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']);
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.filter(g => ['White Paperboard','Kraft Paperboard','Art Paper','Corrugated Board'].includes(g.group)).map(g => ({ ...g, items: g.items.filter(item => listed.has(item.value)).sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.options?.partyFavor) {
        // Pacdora 112030 (scratch + re-inspection 2026-12-31): only the
        // grades Pacdora lists at this size -- white 210-400g + custom,
        // kraft 120g greyed / 190/250/350g + custom, art 200/350g +
        // custom (on, 0.2-0.5), corrugated grades by size (none at 30,
        // N-B + custom at 160, C/BE/A on at 300, multiwall greyed).
        // Greyed state comes from boxStock via baseGroups, never a
        // hardcoded set: art-custom was wrongly greyed and C/BE/A stayed
        // greyed at large sizes. No art 157g or other library grades.
        // Corrugated order: enabled grades, Custom, then every greyed
        // grade below Custom (never hidden), at every size.
        const listed = new Set(['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']);
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.filter(g => ['White Paperboard','Kraft Paperboard','Art Paper','Corrugated Board'].includes(g.group)).map(g => ({ ...g, items: g.items.filter(item => listed.has(item.value)).sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.style === 'flip-top-gift') {
        // Pacdora 15001103 (inspection + re-inspection 2026-12-31):
        // only listed grades, no art 157g; flutes N-AB on at default,
        // AC/AA/triple greyed even large; corrugated order enabled,
        // Custom, then greyed below Custom (never hidden) every size.
        // Greyed state per dimension comes from boxStock/baseGroups.
        const listed = new Set(['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-custom','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']);
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-custom','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.filter(g => ['White Paperboard','Kraft Paperboard','Art Paper','Corrugated Board'].includes(g.group)).map(g => ({ ...g, items: g.items.filter(item => listed.has(item.value)).sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.style === 'insert-support') {
        // Pacdora 310140 (inspection + re-inspection 2026-12-31):
        // only listed grades, no art 157g / extra kraft; flutes
        // N-BE + custom on at default, A onward greyed below Custom
        // (A on at large), art greyed at large 400x300x150.
        // Greyed state per dimension from boxStock/baseGroups;
        // order enabled, Custom, then greyed below Custom.
        const listed = new Set(['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-custom','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']);
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-custom','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.filter(g => ['White Paperboard','Kraft Paperboard','Art Paper','Corrugated Board'].includes(g.group)).map(g => ({ ...g, items: g.items.filter(item => listed.has(item.value)).sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.options?.bodyLotion) {
        // Pacdora 10001029 (inspection + re-inspection 2026-12-31):
        // only listed grades, no art 157g / extra library grades;
        // default N/F/E + custom on, B onward greyed below Custom,
        // small all corrugated greyed, large 300 N-A on, multiwall
        // greyed. Greyed state per dimension from boxStock/baseGroups;
        // order enabled, Custom, then greyed below Custom (never hidden).
        const listed = new Set(['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-custom','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']);
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-custom','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.filter(g => ['White Paperboard','Kraft Paperboard','Art Paper','Corrugated Board'].includes(g.group)).map(g => ({ ...g, items: g.items.filter(item => listed.has(item.value)).sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    if (params?.style === 'insert-tuck') {
        // Pacdora 310190 (re-inspection 2026-12-31): only listed
        // grades, no art 157g; material by dimension (small custom
        // corrugated 0.8-3, large 0.8-15, N-BC on, AB+ greyed, art
        // greyed). Greyed state from boxStock/baseGroups; corrugated
        // order enabled, Custom, then greyed below Custom.
        const listed = new Set(['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-custom','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']);
        const order = ['corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-bb','corrugated-bc','corrugated-custom','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
        const rank = (item: { value: string; disabled?: boolean }) => item.disabled ? 2 : item.value === 'corrugated-custom' ? 1 : 0;
        return baseGroups.filter(g => ['White Paperboard','Kraft Paperboard','Art Paper','Corrugated Board'].includes(g.group)).map(g => ({ ...g, items: g.items.filter(item => listed.has(item.value)).sort((a, b) => g.group === 'Corrugated Board' ? rank(a) - rank(b) || order.indexOf(a.value) - order.indexOf(b.value) : 0) })).filter(g => g.items.length > 0);
    }
    const envelopeMaterials = new Set(['white-210g', 'white-250g', 'white-custom', 'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom']);
    const sleeveMaterials = new Set(['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom']);
    const displayMaterials = new Set(['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom', 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom']);
    const giftTuckFlutes = new Set(['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom']);
    const cosmeticsMaterials = new Set(['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom', ...giftTuckFlutes]);
    // 10001038 Square Cosmetics Jar lists the same papers (white custom
    // included) and every corrugated grade: N, F, E and custom are on,
    // B and thicker (C, BE, A and the multiwall grades) are shown
    // disabled by boxStock, not hidden. The set above is shared with
    // the lock flip top / perfume lid lists, which stop at B-flute.
    const cosmeticsJarMaterials = new Set([...cosmeticsMaterials, 'white-custom',
        'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb', 'corrugated-bc',
        'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac',
        'corrugated-baa', 'corrugated-aca', 'corrugated-aaa']);
    const groups = params?.style === 'tuck-roof-type' && params.flapSizes?.standard
        ? baseGroups.map(group => ({ ...group, items: group.items.map(item =>
            ['corrugated-c', 'corrugated-be'].includes(item.value) ? { ...item, disabled: true } : item) }))
        : params?.style === 'tuck-auto-lock-bottom' && params.flapSizes?.standard
        ? baseGroups.map(group => ({ ...group, items: group.items.map(item =>
            item.value === 'white-400g' || item.value.startsWith('corrugated-') ? { ...item, disabled: true } : item) }))
        : params?.options?.lockFlipTop
        ? materialGroups().map(group => ({
            ...group,
            items: group.items.filter(item => item.value === 'white-custom' ||
                (cosmeticsMaterials.has(item.value) && item.value !== 'kraft-120g')),
        })).filter(group => group.items.length > 0)
        : params?.options?.bodyLotion && params.measuredPaperPreset && params.style === 'reverse-tuck'
            && params.options.bottom === 'tuck' && params.unit === 'mm' && params.construction === 'folding'
            && params.length === 60 && params.width === 45 && params.depth === 120
        ? baseGroups
        : params?.options?.bodyLotion
        ? materialGroups().filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(group.group))
        : params?.options?.perfumeLid
        ? materialGroups().map(group => ({
            ...group, items: group.items.filter(item => item.value === 'white-custom' || cosmeticsMaterials.has(item.value))
                .map(item => item.value === 'kraft-120g' ? { ...item, disabled: true } : item),
        })).filter(group => group.items.length > 0)
        : params?.options?.cosmeticsJar
        ? baseGroups.filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(group.group))
            .map((group) => ({ ...group, items: group.items.filter((item) => cosmeticsJarMaterials.has(item.value)).map((item) => ({ ...item, disabled: item.value === 'kraft-120g' || item.disabled })) }))
            .filter((group) => group.items.length > 0)
        : params?.style === 'straight-tuck' && params.options?.giftTuckEnd
        ? baseGroups.filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(group.group))
            .map((group) => ({ ...group, items: group.items.filter((item) => group.group !== 'Corrugated Board' || giftTuckFlutes.has(item.value)).sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) }))
            .filter((group) => group.items.length > 0)
        : params?.style === 'envelope'
        ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => envelopeMaterials.has(item.value)) })).filter((group) => group.items.length > 0)
        : params?.style === 'sleeve'
          ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => sleeveMaterials.has(item.value)).sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) })).filter((group) => group.items.length > 0)
        : params?.style === 'display'
          ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => displayMaterials.has(item.value)).sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) })).filter((group) => group.items.length > 0)
        : params?.style === 'hinged-lid-tray' && params.options?.window
          ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => displayMaterials.has(item.value) && item.value !== 'corrugated-a').sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) })).filter((group) => group.items.length > 0)
        : params?.style === 'flower-lid-base'
          ? // Pacdora 163020: white-400g shown greyed. (188260 white 210-400 all on, live 2026-12-28; its E+ greyed via boxStock.)
            baseGroups.map((group) => ({ ...group, items: group.items.map((item) => item.value === 'white-400g' ? { ...item, disabled: true } : item) })).filter((group) => group.items.length > 0)
        : params?.style === 'hex-lid-base' || params?.style === 'roll-lid-base' || params?.style === 'fefco-0300' || params?.style === 'fefco-0331'
          ? // Pacdora's lists for these boxes (161080, 160160): what is too thick or too thin for their double walls is shown greyed out, last.
            baseGroups
                .map((group) => ({
                    ...group,
                    items: group.items
                        // 160010 also lists the double-wall grades (BC 6-7 mm on) and
                        // the triple-wall grades greyed; boxStock carries that state,
                        // so do not filter them out of the 0300 picker.
                        .filter((item) => displayMaterials.has(item.value) || item.value === 'kraft-120g'
                            || (params.style === 'fefco-0300' && item.value.startsWith('corrugated-')))
                        .map((item) => ({ ...item, disabled:
                                params.style === 'fefco-0300'
                                    ? item.value === 'kraft-120g' || !!item.disabled
                                    : params.style === 'roll-lid-base' || params.style === 'fefco-0331'
                                    ? item.value === 'kraft-120g'
                                    : group.group === 'Corrugated Board' && !['corrugated-n', 'corrugated-f', 'corrugated-custom'].includes(item.value),
                        }))
                        .sort((a, b) => Number(a.disabled) - Number(b.disabled) || Number(!!a.customizable) - Number(!!b.customizable)),
                }))
                .filter((group) => group.items.length > 0)
        : params?.style === 'drawer' && params.drawer128020
        ? // Pacdora 128020 lists White/Kraft/Art/Corrugated only; library
          // Rigid & Wrap rows (leatherette/linen/wrap) are not on it.
          baseGroups.filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(group.group))
              .filter((group) => group.items.length > 0)
        : baseGroups;
    if (!params) return groups;
    // Final leak guard for the branches above that build from the
    // generic library list instead of materialGroupsFor: boxStock's
    // scoped state wins. White 120/190/230 g library rows are not on
    // the 128020/10001038 live lists (census 2026-12-28: white starts
    // at 210 g), so they stay hidden there, greyed on 150011, and an
    // admin row Pacdora does not list for a closed-list template
    // never reaches its picker enabled.
    return groups
        .map((group) => ({
            ...group,
            items: group.items.flatMap((item) => {
                const state = boxStock(params, item.value);
                if (state === 'none') return [];
                return [state === 'greyed' ? { ...item, disabled: true } : item];
            }),
        }))
        .filter((group) => group.items.length > 0);
}
