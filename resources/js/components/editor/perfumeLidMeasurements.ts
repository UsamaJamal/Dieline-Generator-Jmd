import { bounds, fromMm, round, type FlapGroupKey } from '@/lib/dieline';
import { dims } from '@/lib/dieline/styles/parts';
import { measuredPerfumeLidCorner, perfumeLidRule } from '@/lib/dieline/styles/perfume-lid';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = 'gableGlue' | 'gableGT' | 'gableSnap' | 'gableS1' | 'gableK3' | 'gableMT' | 'gableMR' | 'gableBR' | 'gableRY';
type Detail = { key: Key; label: string; value: number; unit: 'mm' | 'in'; reference: boolean; children?: Detail[] };

export function perfumeLidDetails(p: BoxParams): Detail[] {
    const { L, W, D, t } = dims(p);
    const { notch, inset, ease } = perfumeLidRule(t);
    // Match the tray's relief limit for small custom boxes.
    const radius = Math.min(notch, D / 2, L / 4, W / 4);
    const detail = (key: Key, label: string, mm: number, children?: Detail[]): Detail => ({
        key, label, value: round(fromMm(mm, p.unit), p.unit === 'in' ? 4 : 2), unit: p.unit, reference: true, children,
    });
    return [
        detail('gableGlue', 'Lid length allowance', 2 * t + ease, [detail('gableGT', 'Lid width allowance (SD1)', 3 * t + ease)]),
        detail('gableSnap', 'Tray corner flap length', D),
        detail('gableS1', 'Lid corner flap length', measuredPerfumeLidCorner(p) ?? D + t),
        detail('gableK3', 'Tray corner relief radius', radius),
        detail('gableMT', 'Lid height', D + t),
        detail('gableMR', 'Side crease inset', Math.min(inset, radius)),
        detail('gableBR', 'Part spacing', 15),
        detail('gableRY', 'Bleed', 5),
    ];
}

export function perfumeLidMarks(r: DielineResult, p: BoxParams, side: BoxSide, focus: FlapGroupKey | null, groups: FlapGroupKey[]): FlapMark[] {
    const base = r.panels.filter(q => q.part === 'base');
    const lid = r.panels.filter(q => q.part === 'lid');
    const baseFloor = base.find(q => q.id === 'base-floor');
    const lidFloor = lid.find(q => q.id === 'lid-floor');
    const baseCorner = base.find(q => q.id === 'base-right-top-corner');
    const lidCorner = lid.find(q => q.id === 'lid-right-top-corner');
    const sideFold = base.find(q => q.id === 'base-left')?.hinge;
    if (!baseFloor || !lidFloor || !baseCorner || !lidCorner || !sideFold) return [];

    const b = bounds(base.map(q => q.polygon)), l = bounds(lid.map(q => q.polygon));
    const bf = bounds([baseFloor.polygon]), lf = bounds([lidFloor.polygon]);
    const bc = bounds([baseCorner.polygon]), lc = bounds([lidCorner.polygon]);
    const f = Math.max(6, Math.max(r.overallSize.width, r.overallSize.height) * .029);
    const flip = (q: Pt) => ({ x: side === 'inside' ? r.overallSize.width - q.x : q.x, y: q.y });
    const lead = (key: Key, at: Pt, to: Pt): FlapMark => ({ key, text: '', at: flip(at), to: flip(to) });
    const arrow = (key: Key, at: Pt, a: Pt, z: Pt): FlapMark => ({
        key, text: '', at: flip(at), line: { a: flip(a), b: flip(z) }, to: flip({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 }),
    });

    // Target an actual point on the quarter-round, independent of board thickness.
    const relief = baseCorner.polygon.filter(q => q.x < bc.maxX && q.y > bc.minY);
    const radiusPoint = relief[Math.floor(relief.length / 2)] ?? sideFold.a;
    const insetStart = { x: sideFold.a.x, y: bf.minY };
    const insetLabel = { x: bf.minX + f * 1.5, y: bf.minY - f * .8 };
    const marks: Record<Key, FlapMark> = {
        gableGlue: lead('gableGlue', { x: l.minX + f * 2, y: l.minY - f }, { x: lf.minX, y: (lf.minY + lf.maxY) / 2 }),
        gableGT: lead('gableGT', { x: l.minX + f * 6, y: l.minY - f }, { x: (lf.minX + lf.maxX) / 2, y: lf.minY }),
        gableSnap: arrow('gableSnap', { x: bc.maxX + f, y: (bc.minY + bc.maxY) / 2 },
            { x: bc.maxX, y: bc.minY }, { x: bc.maxX, y: bc.maxY }),
        gableS1: arrow('gableS1', { x: lc.maxX + f, y: (lc.minY + lc.maxY) / 2 },
            { x: lc.maxX, y: lc.minY }, { x: lc.maxX, y: lc.maxY }),
        gableK3: lead('gableK3', { x: bf.maxX - f * 1.8, y: bf.minY + f * .8 }, radiusPoint),
        gableMT: arrow('gableMT', { x: (lf.minX + lf.maxX) / 2 + f * 2, y: (l.minY + lf.minY) / 2 },
            { x: (lf.minX + lf.maxX) / 2, y: l.minY }, { x: (lf.minX + lf.maxX) / 2, y: lf.minY }),
        gableMR: sideFold.a.y === bf.minY ? lead('gableMR', insetLabel, insetStart) : arrow('gableMR', insetLabel, insetStart, sideFold.a),
        gableBR: arrow('gableBR', { x: (b.maxX + l.minX) / 2, y: (b.minY + b.maxY) / 2 + f * 1.3 },
            { x: b.maxX, y: (b.minY + b.maxY) / 2 }, { x: l.minX, y: (b.minY + b.maxY) / 2 }),
        gableRY: lead('gableRY', { x: b.minX - f, y: b.maxY + f }, { x: b.minX - 5, y: b.maxY }),
    };
    const details = perfumeLidDetails(p);
    // Marks may receive the stored parameters without the transient stock ID.
    if (r.previewTemplate === 16001002) {
        const corner = details.find(d => d.key === 'gableS1')!;
        corner.value = round(fromMm(lc.height, p.unit), p.unit === 'in' ? 4 : 2);
    }
    const open = details.filter(d => groups.includes(d.key));
    const expand = (d: Detail) => [d, ...(d.children ?? [])];
    const shown = open.length ? open.flatMap(expand) : focus ? details.flatMap(expand).filter(d => d.key === focus) : details;
    return shown.map(d => ({ ...marks[d.key], text: `${d.value} ${d.unit}` }));
}
