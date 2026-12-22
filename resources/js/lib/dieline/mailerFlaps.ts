import { customMailerGrade, customMailerManufacture, mailer150010Stock } from './styles/mailer150010Stock';
import type { BoxParams, FlapKey } from '../../types/design';
import { round, toMm } from './geometry';

type MailerKey = 'mailerCorner' | 'mailerLockCount' | 'mailerSlotLength' | 'mailerSlotPitch' | 'mailerInner' | 'mailerLidSide' | 'mailerLidAngle' | 'mailerLidRadius' | 'mailerFront' | 'mailerFrontRadius' | 'mailerCornerSetback' | 'mailerCornerRadius' | 'mailerInnerSetback' | 'mailerInnerBody' | 'mailerSlotWidth' | 'mailerSlotOffset' | 'mailerTabDepth' | 'mailerTabClearance' | 'mailerLidRelief' | 'mailerFrontChamfer' | 'bleed';
type Spec = { value: number; min: number; max: number };
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Sizes in millimetres, except for the angle and number of tabs. */
export function mailerFlapSpecs(p: BoxParams): Record<MailerKey, Spec> {
    const L = toMm(p.length, p.unit), W = toMm(p.width, p.unit), D = toMm(p.depth, p.unit), t = toMm(p.thickness, p.unit);
    const manufacture = customMailerManufacture(p);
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
    take('mailerCorner', Math.round(Math.min(clamp(wb * 0.4, 16, 120), (wb - 10) / 2)), 4, Math.min(120, (wb - 4) / 2));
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
    const front = take('mailerFront', Math.min(Math.round(D * 0.85 + 1), (wb - 10) * 0.4), 3, Math.max(3, Math.min(80, (wb - 4) / 2)));
    const chamfer = take('mailerFrontChamfer', round(clamp(t * 1.67, 1.5, 4), 1), 0.2, Math.min(6, dk / 5));
    take('mailerFrontRadius', Math.min(13, Math.round(front * 0.25)), 0, Math.max(0, Math.min(30, front * 0.45, (dk - chamfer - specs.mailerCornerRadius.value) * 0.45)));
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
