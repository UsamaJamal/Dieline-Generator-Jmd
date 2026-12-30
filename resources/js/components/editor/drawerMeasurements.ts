import { bounds, fromMm, generateDieline, round, toMm, type FlapGroupKey } from '@/lib/dieline';
import { drawerCornerSize, drawerLockDepth, drawerSleeveGlue } from '@/lib/dieline/styles/drawer';
import type { BoxSide } from '@/store/useEditorStore';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import type { FlapMark } from './flapAnnotations';

type Key = Extract<FlapKey, `drawer${string}`>;
type Detail = { key: Key; label: string; value: number | null; unit: string; reference?: boolean; children?: Detail[] };

/** Only report values that can be read from the current drawer construction. */
export function drawerDetails(params: BoxParams): Detail[] {
    const { depth, unit } = params;
    const strip = drawerLockDepth(toMm(depth, unit));
    const result = generateDieline(params);
    const panelSize = (id: string) => bounds(result.panels.filter(panel => panel.id === id).map(panel => panel.polygon));
    const top = panelSize('sleeve-top'), side = panelSize('sleeve-side-right');
    const size = (key: Key, label: string, mm: number | null, children?: Detail[]): Detail => ({ key, label, value: mm === null ? null : round(fromMm(mm, unit), unit === 'in' ? 4 : 2), unit, children });
    const reference = (key: Key, label: string, mm: number): Detail => ({ ...size(key, label, mm), reference: true });
    if (params.options?.slidingSurprise) {
        // Sliding surprise 12802001 Flap Details, read from the generated panels:
        // G = tip depth, Cushion = inner wall, L5 = locking ear, GG = sleeve glue.
        const tip = panelSize('drawer-back-tip'), cushion = panelSize('drawer-back-inner');
        const ear = panelSize('drawer-back-ear-left'), glue = panelSize('sleeve-glue');
        const sleeve = bounds(result.panels.filter(p => p.part === 'sleeve').map(p => p.polygon));
        const tray = bounds(result.panels.filter(p => p.part === 'drawer').map(p => p.polygon));
        return [
            size('drawerBody', 'Body folded flaps', tip.height, [
                size('drawerBodyCT', 'G', tip.height),
                size('drawerBodyOF4', 'Cushion', cushion.height),
                size('drawerBodyR1', 'L5', ear.width),
            ]),
            size('drawerSleeve', 'Sleeve', top.width, [size('drawerTW', 'TW', top.height), size('drawerTD', 'TD', side.height)]),
            size('drawerGlue', 'Sleeve glue flap', glue.height, [size('drawerGT', 'GG', glue.height)]),
            size('drawerGap', 'Tray-to-sleeve spacing', tray.minX - sleeve.maxX),
            // Pacdora's Details read Bleed 5 mm, but the DXF bleed outline is 3 mm.
            // Report the Details reading here; the geometry bleed stays 3 mm
            // (generateDrawer), so this label does not move the bleed outline.
            size('drawerBleed', 'Bleed', 5),
        ];
    }
    return [
        size('drawerBody', 'Body folded flaps', strip, [reference('drawerBodyCT', 'CT', 20), reference('drawerBodyOF4', 'OF4', 0.3), reference('drawerBodyR1', 'R1', 0.3)]),
        size('drawerCorner', 'Corner flaps', drawerCornerSize(params), [reference('drawerXR', 'XR', 1), reference('drawerX2', 'X2', 10), reference('drawerOF1', 'OF1', 1.3), reference('drawerD2', 'D2', 11), reference('drawerR', 'R', 0.5), reference('drawerL1', 'L1', 9), reference('drawerW1', 'W1', 5), reference('drawerS', 'S', 2.5), reference('drawerT', 'T', 10)]),
        size('drawerSleeve', 'Sleeve', top.width, [size('drawerTW', 'TW', top.height), size('drawerTD', 'TD', side.height)]),
        size('drawerGlue', 'Sleeve glue flap', drawerSleeveGlue(params), [reference('drawerGT', 'GT', 15)]),
        reference('drawerFold', 'Fold offset', 0.5), size('drawerGap', 'Tray-to-sleeve spacing', 20), size('drawerBleed', 'Bleed', result.bleed ?? 3),
    ];
}

export function drawerMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, groups: FlapGroupKey[]): FlapMark[] {
    const get = (id: string) => result.panels.find((p) => p.id === id);
    const tray = get('drawer-base'), leftLock = get('drawer-left-lock'), corner = get('drawer-corner-back-left'), rightWall = get('drawer-right');
    const backLock = get('drawer-back-lock'), backInner = get('drawer-back-inner'), rightCorner = get('drawer-corner-back-right');
    const sleeve = get('sleeve-top'), sleeveSide = get('sleeve-side-right'), glue = get('sleeve-glue');
    const sliding = !!params.options?.slidingSurprise;
    if (!tray || (!sliding && (!leftLock || !backLock)) || !corner || !rightWall || !backInner || !rightCorner || !sleeve || !sleeveSide || !glue) return [];
    const p = (v: NonNullable<typeof tray>) => bounds([v.polygon]);
    const tb = p(tray), lock = p(leftLock ?? tray), cb = p(corner), rw = p(rightWall), back = p(backLock ?? backInner), inner = p(backInner), rc = p(rightCorner), sb = p(sleeve), ss = p(sleeveSide), gb = p(glue);
    const trayPanels = result.panels.filter((panel) => panel.part === 'drawer');
    const sleevePanels = result.panels.filter((panel) => panel.part === 'sleeve');
    const trayBounds = bounds(trayPanels.map((panel) => panel.polygon)), sleeveBounds = bounds(sleevePanels.map((panel) => panel.polygon));
    const [left, right] = trayBounds.minX < sleeveBounds.minX ? [trayBounds, sleeveBounds] : [sleeveBounds, trayBounds];
    const font = Math.max(4, Math.max(result.overallSize.width, result.overallSize.height) * 0.02);
    const mirror = (v: Pt): Pt => ({ x: side === 'inside' ? result.overallSize.width - v.x : v.x, y: v.y });
    const line = (a: Pt, b: Pt) => { const x = mirror(a), y = mirror(b); return x.x > y.x || (x.x === y.x && x.y > y.y) ? { a: y, b: x } : { a: x, b: y }; };
    const horizontal = (a: number, b: number, y: number) => ({ line: line({ x: a, y }, { x: b, y }), at: mirror({ x: (a + b) / 2, y: y + font }) });
    const vertical = (x: number, a: number, b: number) => ({ line: line({ x, y: a }, { x, y: b }), at: mirror({ x: x + font, y: (a + b) / 2 }) });
    const leader = (at: Pt, to: Pt): Pick<FlapMark, 'at' | 'to'> => ({ at: mirror(at), to: mirror(to) });
    if (params.options?.slidingSurprise) {
        // Sliding panels have no lock strips, so the generic marks below cannot
        // run; label G / Cushion / L5 / GG / spacing from the actual panels.
        const tip = p(get('drawer-back-tip')!), cushion = p(get('drawer-back-inner')!);
        const ear = p(get('drawer-back-ear-left')!);
        const slidingSpecs: Partial<Record<Key, Pick<FlapMark, 'at' | 'line' | 'to'>>> = {
            drawerBody: vertical(tip.minX + tip.width / 2, tip.minY, tip.maxY),
            drawerBodyCT: vertical(tip.minX + tip.width / 3, tip.minY, tip.maxY),
            drawerBodyOF4: vertical(cushion.minX + cushion.width / 2, cushion.minY, cushion.maxY),
            drawerBodyR1: horizontal(ear.minX, ear.maxX, (ear.minY + ear.maxY) / 2),
            drawerSleeve: horizontal(sb.minX, sb.maxX, sb.minY + sb.height / 2),
            drawerTW: vertical(sb.minX + sb.width / 3, sb.minY, sb.maxY),
            drawerTD: vertical(ss.minX + ss.width * 0.7, ss.minY, ss.maxY),
            drawerGlue: vertical(gb.minX + gb.width * 0.7, gb.minY, gb.maxY),
            drawerGT: vertical(gb.minX + gb.width * 0.3, gb.minY, gb.maxY),
            drawerGap: horizontal(sleeveBounds.maxX, trayBounds.minX, trayBounds.minY + trayBounds.height / 2),
            // Geometry bleed is the DXF's 3 mm; the '5' text is Pacdora's Details
            // reading (see drawerDetails), drawn on the actual bleed outline.
            drawerBleed: horizontal(sleeveBounds.maxX, sleeveBounds.maxX + (result.bleed ?? 3), sb.minY + sb.height / 2),
        };
        const details = drawerDetails(params), expanded = groups.filter((key) => details.some((d) => d.key === key && d.children));
        const selected = details.find((d) => d.key === focus);
        const show = expanded.length ? details.filter((d) => expanded.includes(d.key)).flatMap((d) => [d, ...(d.children ?? [])]) : selected ? [selected] : details;
        return show.flatMap((d) => { const spec = slidingSpecs[d.key]; return d.value !== null && spec ? [{ key: d.key, text: `${d.value}`, ...spec }] : []; });
    }
    const specs: Partial<Record<Key, Pick<FlapMark, 'at' | 'line' | 'to'>>> = {
        drawerBody: horizontal(lock.minX, lock.maxX, (lock.minY + lock.maxY) / 2),
        drawerBodyCT: leader({ x: back.maxX + font * 1.6, y: back.minY + font * 0.5 }, { x: back.maxX, y: back.minY + back.height * 0.55 }),
        drawerBodyOF4: leader({ x: inner.minX - font * 1.3, y: inner.maxY + font * 0.9 }, { x: cb.maxX, y: inner.maxY }),
        drawerBodyR1: leader({ x: inner.maxX + font * 1.3, y: inner.maxY + font * 0.9 }, { x: rc.minX, y: inner.maxY }),
        // The screenshot values are reference annotations. These leaders identify the
        // corresponding areas; they do not imply the present cut has that exact size.
        drawerXR: leader({ x: cb.minX - font * 2.5, y: cb.minY - font * 2.6 }, { x: cb.minX, y: cb.minY }),
        drawerX2: leader({ x: cb.minX - font * 2.5, y: cb.minY - font * 1.4 }, { x: cb.minX, y: cb.minY + cb.height * 0.25 }),
        drawerOF1: leader({ x: cb.maxX + font * 0.7, y: cb.minY - font * 0.5 }, { x: cb.maxX, y: cb.minY }),
        drawerD2: leader({ x: inner.minX - font * 1.4, y: inner.minY + font }, { x: inner.minX, y: inner.minY + inner.height * 0.25 }),
        drawerR: leader({ x: rc.maxX + font * 1.5, y: rc.maxY + font * 0.8 }, { x: rc.maxX, y: rc.maxY }),
        drawerL1: leader({ x: back.minX + font, y: back.maxY + font * 1.3 }, { x: back.minX, y: back.maxY }),
        drawerW1: leader({ x: lock.maxX - font, y: lock.minY + font * 1.4 }, { x: lock.maxX, y: lock.minY }),
        drawerS: leader({ x: (back.minX + back.maxX) / 2, y: back.maxY + font * 2 }, { x: (back.minX + back.maxX) / 2, y: back.maxY }),
        drawerT: leader({ x: cb.minX + cb.width * 0.45, y: cb.maxY + font * 1.2 }, { x: cb.minX + cb.width * 0.5, y: cb.minY + cb.height * 0.5 }),
        drawerCorner: {
            line: line({ x: tb.minX, y: tb.minY }, { x: cb.minX, y: tb.minY - (tb.minX - cb.minX) }),
            at: mirror({ x: (tb.minX + cb.minX) / 2 - font, y: tb.minY - (tb.minX - cb.minX) / 2 - font }),
        },
        drawerSleeve: horizontal(sb.minX, sb.maxX, sb.minY + sb.height / 2),
        drawerTW: vertical(sb.minX + sb.width / 3, sb.minY, sb.maxY),
        drawerTD: vertical(ss.minX + ss.width * 0.7, ss.minY, ss.maxY),
        drawerGlue: vertical(gb.minX + gb.width * 0.7, gb.minY, gb.maxY),
        drawerGT: leader({ x: gb.maxX + font * 1.1, y: gb.maxY - font * 0.9 }, { x: gb.maxX - gb.height * Math.tan(15 * Math.PI / 180), y: gb.maxY }),
        // Reference fold offset points at the upper-right wall/crease junction.
        drawerFold: leader({ x: rw.minX + rw.width * 0.32, y: tb.minY + font }, { x: rw.maxX, y: tb.minY }),
        drawerGap: horizontal(left.maxX, right.minX, tb.minY + tb.height / 2),
        drawerBleed: horizontal(sleeveBounds.maxX, sleeveBounds.maxX + (result.bleed ?? 3), sb.minY + sb.height / 2),
    };
    const details = drawerDetails(params), expanded = groups.filter((key) => details.some((d) => d.key === key && d.children));
    const selected = details.find((d) => d.key === focus);
    const show = expanded.length ? details.filter((d) => expanded.includes(d.key)).flatMap((d) => [d, ...(d.children ?? [])]) : selected ? [selected] : details;
    return show.flatMap((d) => { const spec = specs[d.key]; return d.value !== null && spec ? [{ key: d.key, text: `${d.value}`, ...spec }] : []; });
}
