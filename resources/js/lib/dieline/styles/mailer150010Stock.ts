import type { BoxParams, Panel } from '@/types/design';
import rows from '../reference/mailer-150010-inner.json';

// Standard 150010 uses the entered inside dimensions. The separate 315 × 202 × 62
// archive, converted knife sizes and unmarked designs retain their existing paths.
export function isMailer150010Preset(p: BoxParams) {
    return p.style === 'mailer' && p.unit === 'mm' && p.construction === 'corrugated'
        && p.length === 300 && p.width === 200 && p.depth === 60
        && !Object.values(p.options ?? {}).some(Boolean)
        && !Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined);
}

export function mailer150010Grade(p: BoxParams, stock?: string) {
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
