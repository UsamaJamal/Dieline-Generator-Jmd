import type { BoxParams } from '@/types/design';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import white from '../reference/cake-11229001-editor.json';
import replacements from '../reference/cake-11229001-stocks.json';
import { dims } from './parts';

export const cake11229001Profiles = { ...replacements, 'white-350g': white };

const steps: GradeRule = { glue: 0, breaks: [0.48], by: ['board', 'trim', 'joint', 'relief', 'run', 'half', 'heavy', 'over'] };

export function cake11229001Row(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.style !== 'cake-gable' || !p.measuredPaperPreset || !stock || !Object.hasOwn(cake11229001Profiles, stock)
        || p.construction !== 'folding' || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => value !== undefined && key !== 'bleed')) return;
    const { L, W, D, t } = dims(p);
    if (Math.max(Math.abs(L - 220), Math.abs(W - 110), Math.abs(D - 120)) > 1e-6) return;
    const row = cake11229001Profiles[stock as keyof typeof cake11229001Profiles];
    if (Math.abs(t - row.t) < 1e-6) return row;
    return betweenGrades(cake11229001Profiles, stock, t, steps);
}

export function isCake11229001(p: BoxParams, stock = p.measuredEditorStock) {
    return !!cake11229001Row(p, stock);
}
