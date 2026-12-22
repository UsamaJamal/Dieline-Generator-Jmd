import type { BoxParams, Panel } from '@/types/design';
import rows from '../reference/mailer-150010-inner.json';
import manufacture from '../reference/mailer-150010-manufacture.json';

function plainMailer(p: BoxParams) {
    return p.style === 'mailer' && p.unit === 'mm' && p.construction === 'corrugated'
        && !Object.values(p.options ?? {}).some(Boolean)
        && !Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined);
}

export function isMailer150010Preset(p: BoxParams) {
    return plainMailer(p) && p.length === 300 && p.width === 200 && p.depth === 60;
}

// A picker change needs the new grade's default before the editor has applied its caliper.
function manufactureGrade(p: BoxParams, stock?: string) {
    if (!p.mailer150010Manufacture || !p.measuredPaperPreset || !stock || !Object.hasOwn(manufacture, stock) || !plainMailer(p)) return;
    if (p.mailer150010Manufacture === true && stock !== 'white-210g') return;
    if (stock === 'corrugated-b' && p.mailer150010BInside) return;
    const row = manufacture[stock as keyof typeof manufacture];
    const [length, width, depth] = row.knife;
    if (p.length === length && p.width === width && p.depth === depth) return row;
}

export function mailer150010Manufacture(p: BoxParams, stock = p.measuredEditorStock) {
    const row = manufactureGrade(p, stock);
    return row?.t === p.thickness ? row : undefined;
}

export function mailer150010Grade(p: BoxParams, stock?: string) {
    const knife = manufactureGrade(p, stock);
    if (knife) return knife;
    if (!p.measuredPaperPreset || !stock || !Object.hasOwn(rows, stock) || !isMailer150010Preset(p)) return;
    return rows[stock as keyof typeof rows];
}

export function mailer150010Stock(p: BoxParams) {
    const row = mailer150010Grade(p, p.measuredEditorStock);
    return row?.t === p.thickness ? row : undefined;
}

// On the paper masks the tab roots run all the way to the ends of the
// 40 mm locks. The tool path starts 0.5 mm inside each end. Only move the
// shoulder adjacent to an outer tip. Keep the artwork outline intact.
export function mailer150010Knife(panels: Panel[], stock: NonNullable<ReturnType<typeof mailer150010Stock>>) {
    if (stock.rim) return panels;
    return panels.map(panel => {
        if (panel.id !== 'side-left-inner' && panel.id !== 'side-right-inner') return panel;
        const tip = panel.id === 'side-left-inner' ? 0 : stock.w;
        const pts = panel.polygon;
        const polygon = pts.map((point, i) => {
            if (Math.abs(Math.abs(point.x - tip) - stock.details.mailerTabDepth) > 1e-6) return point;
            const adjacent = [pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length]]
                .find(p => Math.abs(p.x - tip) < 1e-6);
            return adjacent ? { ...point, y: point.y + .5 * Math.sign(adjacent.y - point.y) } : point;
        });
        return { ...panel, polygon };
    });
}
