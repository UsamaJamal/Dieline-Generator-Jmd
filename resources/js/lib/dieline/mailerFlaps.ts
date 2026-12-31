import { customMailerGrade, customMailerManufacture, mailer150010Stock } from './styles/mailer150010Stock';
import type { BoxParams, FlapKey } from '../../types/design';
import { fromMm, round, toMm } from './geometry';

type MailerKey = 'mailerCorner' | 'mailerLockCount' | 'mailerSlotLength' | 'mailerSlotPitch' | 'mailerInner' | 'mailerLidSide' | 'mailerLidAngle' | 'mailerLidRadius' | 'mailerFront' | 'mailerFrontRadius' | 'mailerCornerSetback' | 'mailerCornerRadius' | 'mailerInnerSetback' | 'mailerInnerBody' | 'mailerSlotWidth' | 'mailerSlotOffset' | 'mailerTabDepth' | 'mailerTabClearance' | 'mailerLidRelief' | 'mailerFrontChamfer' | 'bleed';
type Spec = { value: number; min: number; max: number };
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Pacdora 15001002 Sweet Box rim (roll-over channel) by board grade, mm:
 * paperboard has none, E-flute (1.5 mm) 5, A-flute (5 mm) 15, matching the
 * live design widths 638 / 648 / 669 mm at 315 x 202 x 80 mm manufacture.
 * Intermediate grades follow the measured 150010 mailer profile.
 */
export function sweetBoxRim(t: number): number {
    return t < 0.8 ? 0 : t <= 1.2 ? 3.5 : t <= 2 ? 5 : t <= 3 ? 9 : t <= 4 ? 12 : 15;
}

/** 150011. Distance between the outer and inner side folds in mm.
 * In the adjustable bands the channel is three calipers rounded to
 * half a millimetre. The E, B and A ranges hold their stock channel.
 * The C range stays adjustable (9.5 at 3.09 and 12.5 at 4.09).
 */
export function fefco0427Channel(t: number): number {
    const mm = round(t, 8);
    if (mm <= 1.2) return sweetBoxRim(mm);
    if (mm > 1.4 && mm <= 2) return 5;
    if (mm > 2.4 && mm <= 3) return 9;
    if (mm > 4.4) return 15;
    return Math.round(6 * mm) / 2;
}

/** A sweet-box size stepped by board grade: paper, N/F, E, B, C/BE, A. */
function sweetGrade(t: number, paper: number, nf: number, e: number, b: number, c: number, a: number): number {
    return t < 0.8 ? paper : t <= 1.2 ? nf : t <= 2 ? e : t <= 3 ? b : t <= 4 ? c : a;
}

/**
 * Whether the Sweet Box board is paperboard. Thickness alone cannot say:
 * white/kraft custom paperboard runs to 0.8 mm, where custom corrugated
 * starts, so at exactly 0.8 mm the stock slug (or construction) decides.
 * Without either, boards under 0.8 mm are paper, as before.
 */
export function sweetBoxIsPaper(p: BoxParams): boolean {
    const stock = p.measuredEditorStock;
    if (stock) return /^(white|kraft|art)-/.test(stock);
    if (p.construction === 'folding') return true;
    return toMm(p.thickness, p.unit) < 0.8;
}

/**
 * FEFCO 0427 (Pacdora 150011) Inner size mode REINTERPRETS the entered
 * size (own-browser proven 2026-12-28: entered 315 x 202 x 62 at E 1.5
 * keeps the fields and grows the design to 600 x 599, derived
 * Manufacture 330 x 204 x 64). The generator and flap specs therefore
 * run on the derived Manufacture size; the stored params stay the
 * entered Inner size. Inverse of fefco0427Sizes (styles/mailer.ts):
 * length loses rim + band + clearance a side, width/depth the
 * clearance a side. Outer mode reinterprets ONLY at the exact E 1.5
 * default (entered 315 x 202 x 62 -> Manufacture 314 x 199.5 x 61,
 * design 582 x 571; gate in fefco0427EffectiveParams below); every
 * other size/caliper keeps the old convert display. The capture
 * record for that exact-E Outer read is disputed (prediction vs
 * capture), so do not expand or revert the gate until a fresh
 * Pacdora capture (wait >= 7 s after the mode click) decides it.
 */
/**
 * Recorded live inner/outer offsets from Manufacture at each enabled
 * stock's default caliper (Pacdora 150011, manufacture 315 x 202 x 62):
 * [caliper, inner offsets, outer offsets] for (length, width, depth).
 * Single source for fefco0427Sizes (styles/mailer.ts) and the Inner
 * reinterpret inverse below, so the two can never drift: at N/F/C the
 * recorded offsets differ from the grade-band formula (N inner -9/-1/-1
 * vs formula -11/-2/-2), and a band-only inverse would not return the
 * entered Inner size.
 */
export const fefco0427RecordedOffsets: [number, [number, number, number], [number, number, number]][] = [
    [1, [-9, -1, -1], [1, 2, 1]],
    [1.1, [-10.2, -1, -1], [1.2, 2.3, 1.2]],
    [1.2, [-10.4, -1, -1], [1.4, 2.6, 1.4]],
    [1.5, [-15, -2, -2], [1, 2.5, 1]],
    [1.6, [-15.2, -2, -2], [1.2, 2.8, 1.2]],
    [2, [-16, -2, -2], [2, 4, 2]],
    [3, [-28, -4, -4], [2, 5, 2]],
    [4, [-37, -5, -5], [3, 7, 3]],
    [5, [-46, -6, -6], [4, 9, 4]],
];

export function fefco0427EffectiveParams(p: BoxParams): BoxParams {
    if (!p.options?.fefco0427 || !p.fefco0427SizeMode || p.fefco0427SizeMode === 'manufacture') return p;
    const t = toMm(p.thickness, p.unit);
    const point = fefco0427RecordedOffsets.find(([caliper]) => Math.abs(t - caliper) < 1e-6);
    // Outer reinterpretation was read on Pacdora at E 1.5. Other
    // calipers remain unverified and keep their existing behaviour.
    if (p.fefco0427SizeMode === 'outer' && (t !== 1.5 || Math.abs(toMm(p.length, p.unit) - 315) > 1e-6
        || Math.abs(toMm(p.width, p.unit) - 202) > 1e-6 || Math.abs(toMm(p.depth, p.unit) - 62) > 1e-6)) return p;
    let mfg: { length: number; width: number; depth: number };
    if (point) {
        const [, innerOff, outerOff] = point;
        const offset = p.fefco0427SizeMode === 'outer' ? outerOff : innerOff;
        mfg = {
            length: toMm(p.length, p.unit) - offset[0],
            width: toMm(p.width, p.unit) - offset[1],
            depth: toMm(p.depth, p.unit) - offset[2],
        };
    } else {
        const band = t <= 1.2 ? 1 : t <= 2 ? 1.5 : t <= 3 ? 3 : t <= 4 ? 4 : 5;
        const clear = Math.round((2 / 3) * band);
        const rim = sweetBoxRim(band);
        mfg = {
            length: toMm(p.length, p.unit) + 2 * (rim + band + clear),
            width: toMm(p.width, p.unit) + 2 * clear,
            depth: toMm(p.depth, p.unit) + 2 * clear,
        };
    }
    return {
        ...p,
        length: round(fromMm(mfg.length, p.unit), 8),
        width: round(fromMm(mfg.width, p.unit), 8),
        depth: round(fromMm(mfg.depth, p.unit), 8),
        fefco0427SizeMode: 'manufacture',
    };
}

/** Sizes in millimetres, except for the angle and number of tabs. */
export function mailerFlapSpecs(p: BoxParams): Record<MailerKey, Spec> {
    // 0427 Inner mode: flap defaults follow the derived Manufacture
    // size (E entered 315: DC 65.5 / M 62.5 / TRH 54), like the die.
    p = fefco0427EffectiveParams(p);
    const L = toMm(p.length, p.unit), W = toMm(p.width, p.unit), D = toMm(p.depth, p.unit), t = toMm(p.thickness, p.unit);
    // FEFCO 0427 and the Sweet Box are entered in manufacture dimensions,
    // like the generator treats them.
    const manufacture = customMailerManufacture(p) || !!p.options?.fefco0427 || !!p.options?.sweetBox;
    const allowance = manufacture ? 0 : clamp(1.35 * t, t, 4);
    const wb = W + allowance, dk = D + allowance;
    const lidW = manufacture ? L - 2 * (clamp(3 * t, 2.5, 9) + clamp(t * 0.4, 0.3, 1.5)) : L + 3.3 * t;
    const specs = {} as Record<MailerKey, Spec>;
    const take = (key: MailerKey, fallback: number, min: number, max: number, scalar = false) => {
        max = Math.max(min, max);
        const value = p.flapSizes?.[key];
        const asked = typeof value === 'number' && Number.isFinite(value) ? (scalar ? value : toMm(value, p.unit)) : fallback;
        const v = clamp(key === 'mailerLockCount' ? Math.round(asked) : asked, min, max);
        specs[key] = { value: v, min, max };
        return v;
    };
    if (p.options?.fefco0427) {
        // Pacdora 150011 N = round(0.4W), proven W40..400, no cap.
        take('mailerCorner', Math.round(wb * 0.4), 4, Math.max(4, wb / 2));
    } else {
        take('mailerCorner', Math.round(Math.min(clamp(wb * 0.4, 16, 120), (wb - 10) / 2)), 4, Math.min(120, (wb - 4) / 2));
    }
    const cornerSetback = take('mailerCornerSetback', clamp(2 * t, 1.5, 5), 0.4, Math.min(10, dk / 5, wb / 8));
    take('mailerCornerRadius', round(clamp(t * 0.67, 0.6, 2), 1), 0.1, Math.min(4, cornerSetback, dk / 6));
    const setback = take('mailerInnerSetback', clamp(t, 0.8, 3), 0.2, Math.min(5, wb / 8, dk / 5));
    const margin = setback + 2;
    const maxCount = Math.max(1, Math.min(4, Math.floor((wb - 2 * margin + 8) / 12)));
    const count = take('mailerLockCount', 2, 1, maxCount, true);
    const slot = take('mailerSlotLength', Math.round(Math.min(clamp((wb - 2) * 0.2, 16, 56), (wb - 24) / 2)), 4, Math.min(80, (wb - 8 * (count - 1) - 2 * margin) / count));
    take('mailerSlotPitch', Math.round(Math.max(slot + 8, Math.min((wb - 2) * 0.4, wb - slot - 14))), slot + 2, count > 1 ? (wb - slot - 2 * margin) / (count - 1) : wb);
    const slotWidth = take('mailerSlotWidth', clamp(t * (10 / 3), 2.5, 6), 1, Math.min(12, slot / 2, dk / 4));
    specs.mailerSlotOffset = { value: slotWidth / 2, min: slotWidth / 2, max: slotWidth / 2 };
    const tabDepth = take('mailerTabDepth', clamp(t * 2.5, 2.5, 5.5), 0.5, Math.min(8, dk / 3));
    take('mailerTabClearance', 1, 0.1, Math.min(5, slot / 3));
    const grade = customMailerGrade(p);
    const innerDefault = grade && grade.t === t ? dk + grade.details.mailerInner - grade.knife[2]
        : Math.round((Math.max(8, dk - 1.5 * t) + tabDepth) * 4) / 4;
    const inner = take('mailerInner', innerDefault, tabDepth + 4, Math.max(tabDepth + 4, Math.min(L / 2, dk + clamp(t * 0.5, 0.4, 2) + tabDepth)));
    specs.mailerInnerBody = { value: inner - tabDepth, min: inner - tabDepth, max: inner - tabDepth };
    const dust = take('mailerLidSide', Math.round(Math.min(dk - clamp(t, 0.5, 2), lidW * 0.38) * 2) / 2, 3, Math.max(3, Math.min(lidW / 2 - 1, D * 1.5)));
    const angle = take('mailerLidAngle', 20, 0, 35, true);
    const lidDepth = wb + clamp(t, 0.6, 3);
    const relief = take('mailerLidRelief', clamp(t, 0.8, 2.5), 0.2, Math.min(5, lidDepth / 8));
    const span = lidDepth - 2 * relief;
    const taper = Math.min(Math.tan(angle * Math.PI / 180) * dust, Math.max(0, span / 2 - 4));
    take('mailerLidRadius', Math.min(15, Math.round(dust * 0.25)), 0, Math.max(0, Math.min(30, dust * 0.75, (span - 2 * taper) / 2 - 0.5)));
    // Pacdora 150011 TRH is 52 at manufacture depth 62, E 1.5: the front
    // ear is sized off the inner depth (62 - 4/3 x 1.5 = 60), like the
    // 300 x 200 x 60 inner reference, not the manufacture depth (54).
    const frontDepth = p.options?.fefco0427 ? D - (4 / 3) * t : D;
    const front = take('mailerFront', Math.min(Math.round(frontDepth * 0.85 + 1), (wb - 10) * 0.4), 3, Math.max(3, Math.min(80, (wb - 4) / 2)));
    const chamfer = take('mailerFrontChamfer', round(clamp(t * 1.67, 1.5, 4), 1), 0.2, Math.min(6, dk / 5));
    take('mailerFrontRadius', Math.min(13, Math.round(front * 0.25)), 0, Math.max(0, Math.min(30, front * 0.45, (dk - chamfer - specs.mailerCornerRadius.value) * 0.45)));
    if (p.options?.sweetBox) {
        // Pacdora 15001002 live defaults at 315 x 202 x 80 mm manufacture:
        // E-flute 1.5 mm (range 1.1-2) design 648 x 644, bleed 5, N=81,
        // K=2, DC=81.5, M=78.5, TRH=45; white 400 g (0.55 mm) design
        // 638 x 644.05, M=79, TRH=46; art 350 g (0.32 mm) design
        // 638 x 643.82, M=79.5, TRH=47; A-flute 5 mm (range 4.5-5)
        // design 669 x 644, DC=82, M=75, TRH=43.
        // DC is the inner side panel incl. tabs, M the lid side flap and
        // TRH the front closure ear. Other details follow the measured
        // 150010 profile of the same cut at each grade's default caliper
        // (DC/M there are 18 mm less, the depth difference); a custom
        // caliper inside a grade steps by thickness, which is not
        // separately measured on 15001002. A size the customer set in
        // flapSizes always wins.
        const paper = sweetBoxIsPaper(p);
        const step = (paperV: number, nf: number, e: number, b: number, c: number, a: number) =>
            paper ? paperV : sweetGrade(t, paperV, nf, e, b, c, a);
        const sweet: Partial<Record<MailerKey, number>> = {
            mailerCornerSetback: Math.max(3, 1.5 * t),
            mailerCornerRadius: paper ? Math.round(t * 20) / 20 : t <= 1.5 ? t : 0.75 * t,
            // 150010: paper rounds to 0.1, N/F/E take the caliper itself,
            // then B 2, C/BE 2.5, A 3.
            mailerInnerSetback: paper ? Math.round(t * 10) / 10 : t <= 1.5 ? t : Math.min(3, (t + 1) / 2),
            mailerSlotWidth: paper ? (t < 0.3 ? 0.5 : t < 0.5 ? 1 : 1.5) : sweetBoxRim(t),
            // 150010: 0.2 mm art takes a 1.5 tab, other paperboard 2.25.
            mailerTabDepth: t <= 0.2 ? 1.5 : step(2.25, 3, 3.75, 6.5, 8, 9.5),
            mailerTabClearance: paper ? (t >= 0.42 ? 2 : 1.5) : step(2, t <= 1 ? 3 : 3.5, 4, 7, 9, 11),
            mailerInner: D + (t >= 2.5 ? 2 : 1.5),
            mailerLidSide: D - Math.ceil(2 * t) / 2,
            // CR recorded 0.5 at art 350 g (0.32 mm) and 0.75 at white
            // 400 g (0.55 mm, the step paper value). Exact point only:
            // other calipers keep the prior profile, not separately
            // checked against Pacdora.
            mailerLidRelief: Math.abs(t - 0.32) < 1e-9 ? 0.5 : t <= 0.2 ? 0.6 : t < 0.3 ? 0.5 : step(0.75, 0.75, 1.5, 3, 3.75, 4.5),
            mailerFront: paper ? (t <= 0.35 ? 47 : 46) : step(46, 46, 45, 44, 44, 43),
            mailerFrontChamfer: paper ? (t < 0.5 ? 0.5 : 1) : step(1, t <= 1 ? 1.5 : 2, 2.5, 3, 4, 5),
            mailerFrontRadius: step(14, 14, 13, 13, 13, 12),
            // Bleed defaults to 5 below, as Pacdora gives it.
        };
        for (const [key, value] of Object.entries(sweet) as [MailerKey, number][]) {
            if (p.flapSizes?.[key] !== undefined) continue;
            const spec = specs[key];
            if (!spec) continue;
            spec.value = value;
            spec.min = Math.min(spec.min, value);
            spec.max = Math.max(spec.max, value);
        }
        specs.mailerSlotOffset = { value: specs.mailerSlotWidth.value / 2, min: specs.mailerSlotWidth.value / 2, max: specs.mailerSlotWidth.value / 2 };
        const inner = specs.mailerInner.value - specs.mailerTabDepth.value;
        specs.mailerInnerBody = { value: inner, min: inner, max: inner };
    }
    if (p.options?.fefco0427) {
        // Pacdora 150011 Flap Details live in Chrome 2026-12-25 at
        // 315 x 202 x 62 mm manufacture, N 1 / F 1.2 / E 1.5 mm:
        // N/NX/NY 81/3/3 and R = t at all three; K/SW/SP/SW1
        // 2/40/80/39, CR 1.5/1.75/2.5; DC 63.5, D2 60.5/60.5/59.75,
        // SX = t; M 61/60.5/60.5, MT/MR/MT1 20/15/19, R1/R2
        // 0.75/0.75, 0.75/0.75, 1/1.5; TRH 53/53/52, TRR 14 at N
        // and 13 at E (F unread), bleed 5. A 5 mm recorded
        // 2026-12-24: DC 64, M 57, TRH 48, NX/NY 6/6, R 3, CR 7.5,
        // SX 3. Mapping: NY = corner setback (NX = NY in
        // mailerSizes), R = corner radius, CR = slot width / 2,
        // SX = inner setback, D2 = DC - tab depth, R2 = lid relief,
        // TRR = front radius. R1 and MT1 have no local field yet.
        // B/C/BE/custom details were not live-read in this phase
        // (shared Chrome/profile contention), so their steps below
        // follow the measured 150010/Sweet roll-end profile capped
        // at the A readings, not a Pacdora 150011 reading. TRH is
        // the live inner depth less 8 (61/61/60/56 -> 53/53/52/48).
        // A size the customer set in flapSizes always wins.
        const tray: Partial<Record<MailerKey, number>> = {
            // Paper White350 t0.5 live 2026-12-29: NX/NY 2, CR 0.5
            // (slot width 1), D2 61.25 = DC63.5 - tab depth 2.25.
            // Other paper calipers not separately read.
            mailerCornerSetback: sweetBoxIsPaper(p) ? 2 : Math.min(6, Math.max(3, 1.5 * t)),
            mailerCornerRadius: t <= 1.5 ? t : Math.min(3, 0.75 * t),
            mailerInnerSetback: t <= 1.5 ? t : Math.min(3, (t + 1) / 2),
            mailerTabDepth: sweetBoxIsPaper(p) ? 2.25 : sweetGrade(t, 2.25, 3, 3.75, 6.5, 8, 9.5),
            mailerTabClearance: 1,
            // Pacdora 150011 E t1.6/t2 design 590 x 577 (t1.5: 590 x
            // 576): the inner allowance steps to 2 above t1.5, +0.5 a side.
            // Paper (capture 2026-12-29, no roll): design heights 566 at
            // 0.2, 564.5 at 0.26-0.35, 565.5 at 0.42-0.55, 565 at 0.8
            // give these inner allowances; step points between the
            // captured calipers are not separately read.
            mailerInner: sweetBoxIsPaper(p) ? D + (t < 0.25 ? 1.75 : t < 0.38 ? 1 : t < 0.63 ? 1.5 : t < 0.75 ? 2 : 1.25) : D + (t > 1.5 ? 2 : 1.5),
            // Pacdora 150011 capture 2026-12-29 at 200 x 102 x 120,
            // white 400 g: M 51 (= W / 2), dust a truncated trapezoid
            // at every W step, never a pointed triangle. Uncapped
            // D - ceil(2t)/2 = 119.5 here drew the triangle Abdullah
            // flagged; the W / 2 cap is the proven bound (default
            // 315 x 202 x 62 is unaffected: 60.5 < 101).
            mailerLidSide: Math.min(D - Math.ceil(2 * t) / 2, W / 2),
            mailerLidRelief: sweetGrade(t, 0.75, 0.75, 1.5, 3, 3.75, 4.5),
            // TRH proven 2026-12-29: paper ceil(0.9D-2.5) cap106, E t1.5
            // round(0.9D-4), both capped floor(0.6W); other corrugated
            // grades keep the recorded grade formula, W-capped.
            mailerFront: Math.min(Math.floor(W * 0.6), sweetBoxIsPaper(p)
                ? Math.min(106, Math.ceil(D * 0.9 - 2.5))
                : Math.abs(t - 1.5) < 1e-9 ? Math.round(D * 0.9 - 4)
                : D - sweetGrade(t, 1, 1, 2, 4, 5, 6) - 8),
            mailerFrontRadius: sweetGrade(t, 14, 14, 13, 13, 13, 12),
            // CR is half the slot width: 3 at N (rim is 3.5), then
            // the rim width itself (3.5 F, 5 E, 15 A).
            mailerSlotWidth: sweetBoxIsPaper(p) ? 1 : t < 0.8 ? clamp(t * (10 / 3), 2.5, 6) : t <= 1 ? 3 : fefco0427Channel(t),
        };
        for (const [key, value] of Object.entries(tray) as [MailerKey, number][]) {
            if (p.flapSizes?.[key] !== undefined) continue;
            const spec = specs[key];
            if (!spec) continue;
            spec.value = value;
            spec.min = Math.min(spec.min, value);
            spec.max = Math.max(spec.max, value);
        }
        specs.mailerSlotOffset = { value: specs.mailerSlotWidth.value / 2, min: specs.mailerSlotWidth.value / 2, max: specs.mailerSlotWidth.value / 2 };
        const trayInner = specs.mailerInner.value - specs.mailerTabDepth.value;
        specs.mailerInnerBody = { value: trayInner, min: trayInner, max: trayInner };
    }
    if (customMailerManufacture(p) && !p.options?.sweetBox && !p.options?.fefco0427) {
        // Pacdora 150010 at 315 x 202 x 62 mm manufacture, every grade
        // (reference/mailer-150010-manufacture.json): the flap sizes step
        // by board grade, not with the caliper inside a grade, so a
        // custom mid caliper takes its grade's sizes. Paperboard has no
        // roll channel; the inner panel is D + 1.5 up to E-flute and
        // D + 2 above it (E t1.6/t2 design width steps +1, as on the
        // same cut at 150011). A size the customer set always wins; the
        // measured snapshot below still overrides at its exact size.
        // Live 2026-12-31: t <= 0.8 takes the paper flap sizes even in
        // custom corrugated / N-flute; slots return above 0.8.
        const paper = sweetBoxIsPaper(p) || t <= 0.8;
        const step = (paperV: number, nf: number, e: number, b: number, c: number, a: number) =>
            paper ? paperV : sweetGrade(t, paperV, nf, e, b, c, a);
        // Pacdora 150010 sweep 2026-12-31 (E 1.5): N 10 at W22, 81 at
        // W202, 124 at W400/W606 (0.4W, floor 10, cap 2D); K3 at
        // W400/W606 (K2 at W202; tier boundary fitted, not probed);
        // M15 at W22, TRH12 at W22 and 109 at D186 (caps fitted).
        const plain: Partial<Record<MailerKey, number>> = {
            mailerCorner: Math.min(2 * D, Math.max(10, Math.round(wb * 0.4))),
            // Re-inspection 2026-12-31: small K1, default K2,
            // large 1000x650x200 K3 (boundaries fitted, not probed).
            mailerLockCount: W < 100 ? 1 : W >= 350 ? 3 : 2,
            mailerCornerSetback: Math.max(3, 1.5 * t),
            mailerCornerRadius: paper ? Math.round(t * 20) / 20 : t <= 1.5 ? t : 0.75 * t,
            mailerInnerSetback: paper ? Math.round(t * 10) / 10 : t <= 1.5 ? t : Math.min(3, (t + 1) / 2),
            mailerSlotWidth: paper ? (t < 0.3 ? 0.5 : t < 0.5 ? 1 : 1.5) : t < 1 ? 3 : t > 5 ? 3 * t : sweetBoxRim(t),
            mailerTabDepth: t <= 0.2 ? 1.5 : t > 5 ? 9.5 + 1.5 * (t - 5) : step(2.25, 3, 3.75, 6.5, 8, 9.5),
            mailerTabClearance: paper ? (t >= 0.42 ? 2 : 1.5) : t > 5 ? 11 + 2 * (t - 5) : step(2, t <= 1 ? 3 : 3.5, 4, 7, 9, 11),
            // Small-D audit: Pacdora H19 overall X402 (not 404),
            // H30 448 -- inner allowance drops 1/side at small D
            // (threshold fitted between 19 and 30, not probed).
            // Large re-inspection 1000x650x200 E: overall 1807x1900
            // (inner allowance -1.5 at D200; D186 sweep was +1.5,
            // threshold fitted between, not probed).
            mailerInner: D + (t > 1.5 ? 2 : D < 25 ? 0.5 : D >= 200 ? -1.5 : 1.5),
            mailerLidSide: Math.min(D - Math.ceil(2 * t) / 2, Math.max(15, W / 2)),
            mailerLidRadius: Math.min(15, Math.ceil((D - Math.ceil(2 * t) / 2) / 4)),
            mailerLidRelief: paper ? (t <= 0.2 ? 0.6 : t < 0.3 ? 0.5 : 0.75) : t > 5 ? 4.5 + 0.75 * (t - 5) : step(0.75, 0.75, 1.5, 3, 3.75, 4.5),
            mailerFront: Math.min(109, Math.max(3, W - 10), paper ? (t < 0.3 ? Math.ceil(D * 0.9 - 1.5) : Math.ceil(D * 0.9 - 2.5)) : D - (t > 5 ? t + 1 : sweetGrade(t, 1, 1, 2, 3, 5, 6)) - 8), // TRH12 W22, 52 D62, 109 D186
            mailerFrontChamfer: paper ? (t < 0.5 ? 0.5 : 1) : t > 5 ? t : step(1, t <= 1 ? 1.5 : 2, 2.5, 3, 4, 5),
            mailerFrontRadius: step(14, 14, 13, 13, 13, 12),
        };
        for (const [key, value] of Object.entries(plain) as [MailerKey, number][]) {
            if (p.flapSizes?.[key] !== undefined) continue;
            const spec = specs[key];
            if (!spec) continue;
            spec.value = value;
            spec.min = Math.min(spec.min, value);
            spec.max = Math.max(spec.max, value);
        }
        specs.mailerSlotOffset = { value: specs.mailerSlotWidth.value / 2, min: specs.mailerSlotWidth.value / 2, max: specs.mailerSlotWidth.value / 2 };
        const plainInner = specs.mailerInner.value - specs.mailerTabDepth.value;
        specs.mailerInnerBody = { value: plainInner, min: plainInner, max: plainInner };
    }
    const stock = mailer150010Stock(p);
    take('bleed', stock?.bleedMm ?? 5, 0, 10);
    if (stock) {
        for (const [key, value] of Object.entries(stock.details)) {
            const spec = specs[key as MailerKey];
            spec.value = value;
            spec.min = Math.min(spec.min, value);
            spec.max = Math.max(spec.max, value);
        }
    }
    return specs;
}

export function mailerFlapFields(p: BoxParams): Partial<Record<FlapKey, Spec & { unit: string }>> {
    return Object.fromEntries(Object.entries(mailerFlapSpecs(p)).map(([key, spec]) => {
        const scalar = key === 'mailerLockCount' || key === 'mailerLidAngle';
        const factor = scalar || p.unit === 'mm' ? 1 : 1 / 25.4;
        const places = key === 'mailerLockCount' ? 0 : scalar ? 1 : p.unit === 'mm' ? 2 : 4;
        const scale = 10 ** places;
        const min = Math.ceil(round(spec.min * factor * scale, 6)) / scale;
        const max = Math.max(min, Math.floor(round(spec.max * factor * scale, 6)) / scale);
        return [key, { value: clamp(round(spec.value * factor, places), min, max), min, max, unit: key === 'mailerLockCount' ? '' : scalar ? '°' : p.unit }];
    }));
}
