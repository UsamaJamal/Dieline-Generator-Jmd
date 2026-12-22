import type { BoxParams } from '@/types/design';
import covered from '../reference/insert-covered-310270-editor.json';
import rows from '../reference/inserts-310140-310190-editor.json';
import { dims } from './parts';

// Only the public Manufacture presets captured on 22 December 2026.
// A material sharing their caliper is not evidence of the same knife.
const inserts = {
    'insert-support': rows['310140'],
    'insert-tuck': rows['310190'],
    'insert-covered': covered['310270'],
};

export function isEditorInsert(p: BoxParams): p is BoxParams & { style: keyof typeof inserts } {
    return Object.hasOwn(inserts, p.style);
}

function insertRow(p: BoxParams) {
    if (!isEditorInsert(p)) return;
    if (p.construction !== 'folding' || p.options || p.flapSizes) return;
    const row = inserts[p.style];
    const { L, W, D, t } = dims(p);
    const tolerance = p.unit === 'in' ? .0013 : 1e-6;
    if ([L, W, D, t].every((v, i) => Math.abs(v - row.input[i]) < tolerance)) return row;
}

export function freshInsertPreset(p: BoxParams, slug: string) {
    if (p.unit !== 'mm') return;
    const row = insertRow(p);
    if (row && row.slug === slug) return { params: { ...p, measuredPaperPreset: true as const }, material: row.material };
}

export function measuredInsert(p: BoxParams, stock = p.measuredEditorStock) {
    if (!p.measuredPaperPreset || !stock) return;
    const row = insertRow(p);
    if (row?.material === stock) return row;
}

// Preserve the captured crease positions when the UI rounds inches to four places.
export function insertDrawingParams(p: BoxParams) {
    const row = measuredInsert(p);
    if (!row || p.unit === 'mm') return p;
    const [length, width, depth, thickness] = row.input;
    return { ...p, unit: 'mm' as const, length, width, depth, thickness };
}
