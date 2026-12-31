import { bounds, fromMm, round, toMm, type FlapGroupKey } from '@/lib/dieline';
import { gable112290Samples, isGable112290 } from '@/lib/dieline/styles/gable112290Profile';
import type { BoxSide } from '@/store/useEditorStore';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import type { FlapMark } from './flapAnnotations';

type Key = Exclude<Extract<FlapKey, `gable${string}`>, 'gableHeight'>;
type Detail = { key: Key; label: string; value: number; unit: string; children?: Detail[]; reference: boolean };

/** Reference numbers are taken from the provided Pacdora screenshots. */
export function gableDetails(params: BoxParams, bleed?: number): Detail[] {
    const unit = params.unit;
    const measured = params.measuredEditorStock && isGable112290(params) ? gable112290Samples[params.measuredEditorStock] : undefined;
    const value = params.flapSizes?.bleed;
    // Values follow the current dimensions/board with the same rules the
    // generator draws (recorded at 300 x 150 x 180 mm), instead of staying
    // at the recorded size when L/W/H or the stock changes.
    const L = toMm(params.length, unit), W = toMm(params.width, unit), D = toMm(params.depth, unit), t = toMm(params.thickness, unit);
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const glue = Math.min(45, W * 0.3);
    const snap = clamp(W * 0.2, 4, W / 2);
    const corner = t <= 1.2 ? .5 : t <= 2 ? 1 : t <= 3 ? 2 : t <= 4 ? 2.5 : 3;
    const relief = t <= 1.2 ? .3 : t <= 2 ? .7 : t <= 3 ? 1.3 : t <= 4 ? 1.7 : 2;
    const handle = clamp(Math.max(20, W / 2), 5, Math.min(L / 2, D));
    const gripW = Math.min(L / 3, Math.max(20, L - 2 * Math.min(W / 6, L * 0.12) - 2 * handle * (43 / 75) - 10));
    const gripD = handle * (38 / 75);
    const margin = typeof value === 'number' && Number.isFinite(value)
        ? Math.min(10, Math.max(0, toMm(value, unit))) : measured?.bleedMm ?? (t <= .8 ? 3 : 5);
    const ref = (key: Key, label: string, mm: number, children?: Detail[]): Detail => ({ key, label, value: round(fromMm(mm, unit), unit === 'in' ? 4 : 2), unit, children, reference: true });
    return [
        ref('gableGlue', 'Glue flap', glue, [ref('gableGT', 'GT', glue / 3)]),
        ref('gableSnap', 'Snap-lock bottom', snap, [ref('gableS1', 'S1', 0), ref('gableK3', 'K3', snap), ref('gableMT', 'MT', 0), ref('gableMR', 'MR', Math.min(8, (W / 2 + snap) / 3, W / 4)), ref('gableMR1', 'MR1', 0), ref('gableBR', 'BR', measured?.cornerMm ?? corner), ref('gableRY', 'RY', measured?.reliefMm ?? relief)]),
        ref('gableHandle', 'Handle flap', handle, [ref('gableHR', 'HR', handle * (13 / 75)), ref('gableSW', 'SW', gripW), ref('gableSD', 'SD', gripD), ref('gableHT', 'HT', handle * (30 / 75)), ref('gableR1', 'R1', 0.25), ref('gableR', 'R', 0.5), ref('gableSR', 'SR', Math.min(12, gripW * 0.15, gripD * 0.35))]),
        ref('gableMating', 'Handle mating slide flap', 25, [ref('gableHR1', 'HR1', W * (20 / 150)), ref('gableHX', 'HX', measured?.slotMm ?? Math.max(3, 2 * t))]),
        ref('gableAngle', 'Gable angle', 30),
        { key: 'gableBleed', label: 'Bleed', value: round(fromMm(bleed ?? margin, unit), unit === 'in' ? 4 : 2), unit, reference: false },
    ];
}

/** Leaders indicate corresponding areas; reference figures are not presented as measured cuts. */
export function gableMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, groups: FlapGroupKey[]): FlapMark[] {
    const find = (id: string) => result.panels.find((panel) => panel.id === id);
    const glue = find('glue'), wall = find('back'), handle = find('handle-back'), gable = find('top-gable-1');
    if (!glue || !wall || !handle || !gable) return [];
    const box = (poly: Pt[]) => bounds([poly]);
    const gb = box(glue.polygon), wb = box(wall.polygon), hb = box(handle.polygon), gb2 = box(gable.polygon);
    const bottomBack = find('bottom-back'), bottomSide = find('bottom-side-1'), roof = find('top-back');
    const bb = bottomBack ? box(bottomBack.polygon) : wb, bs = bottomSide ? box(bottomSide.polygon) : wb;
    // On the measured 112290 handle the opening reaches the fold.
    // Its two shoulders are the inner ends of the two crease segments.
    const shoulders = handle.creases;
    const notch = shoulders?.length === 2 && !handle.holes?.length
        ? handle.polygon.filter(p => p.x >= shoulders[0].b.x && p.x <= shoulders[1].a.x) : [];
    const hole = handle.holes?.[0] ? box(handle.holes[0]) : notch.length ? box(notch) : hb;
    const opening = gable.holes?.[0] ? box(gable.holes[0]) : gb2;
    const font = Math.max(4, Math.max(result.overallSize.width, result.overallSize.height) * 0.02);
    const flip = (p: Pt): Pt => ({ x: side === 'inside' ? result.overallSize.width - p.x : p.x, y: p.y });
    const leader = (at: Pt, to: Pt) => ({ at: flip(at), to: flip(to) });
    const gableMid = (gb2.minX + gb2.maxX) / 2, handleMid = (hb.minX + hb.maxX) / 2;
    const pts: Record<Key, { at: Pt; to?: Pt; line?: { a: Pt; b: Pt } }> = {
        gableGlue: leader({ x: gb.minX + gb.width / 2, y: gb.minY + gb.height / 2 + font }, { x: gb.maxX, y: gb.minY + gb.height / 2 }),
        gableGT: leader({ x: gb.minX + font, y: gb.minY - font }, { x: gb.minX, y: gb.minY }),
        gableSnap: leader({ x: bb.minX + bb.width * 0.5, y: bb.maxY + font }, { x: bb.minX + bb.width * 0.5, y: bb.maxY }),
        gableS1: leader({ x: bb.maxX + font, y: bb.minY + font * 3 }, { x: bb.maxX, y: bb.minY }),
        gableK3: leader({ x: bs.maxX - font, y: bs.maxY - font }, { x: bs.maxX, y: bs.maxY }),
        gableMT: leader({ x: bb.maxX + font, y: bb.minY + font }, { x: bb.maxX, y: bb.minY }),
        gableMR: leader({ x: bb.minX + bb.width * 0.25, y: bb.maxY + font * 1.4 }, { x: bb.minX + bb.width * 0.25, y: bb.maxY }),
        gableMR1: leader({ x: bs.minX + font, y: bs.maxY + font * 1.4 }, { x: bs.minX, y: bs.maxY }),
        gableBR: leader({ x: bb.maxX - font, y: bb.minY - font * 1.2 }, { x: bb.maxX, y: bb.minY }),
        gableRY: leader({ x: bb.maxX + font * 1.5, y: bb.minY + font * 0.6 }, { x: bb.maxX, y: bb.minY }),
        gableHandle: leader({ x: hb.maxX + font, y: hb.minY + hb.height / 2 }, { x: hb.maxX, y: hb.minY }),
        gableHR: leader({ x: hb.minX - font, y: hb.minY - font }, { x: hb.minX, y: hb.minY }),
        gableSW: leader({ x: handleMid, y: hole.maxY + font }, { x: hole.minX, y: hole.maxY }),
        gableSD: leader({ x: hole.maxX + font, y: (hole.minY + hole.maxY) / 2 }, { x: hole.maxX, y: hole.minY }),
        gableHT: leader({ x: hb.minX + font, y: hb.minY - font * 2 }, { x: hb.minX + hb.width * 0.2, y: hb.minY }),
        gableR1: leader({ x: hb.minX - font, y: hb.minY + font }, { x: hb.minX, y: hb.minY + font * 0.5 }),
        gableR: leader({ x: wb.maxX - font * 2, y: wb.minY + font * 0.5 }, { x: wb.maxX, y: wb.minY }),
        gableSR: leader({ x: hole.minX - font, y: hole.minY - font }, { x: hole.minX, y: hole.minY }),
        gableMating: leader({ x: gableMid + font * 1.5, y: gb2.minY + font }, { x: gableMid, y: gb2.minY }),
        gableHR1: leader({ x: gableMid - font, y: gb2.minY - font }, { x: gableMid, y: gb2.minY }),
        gableHX: leader({ x: gableMid, y: opening.maxY + font }, { x: gableMid, y: opening.maxY }),
        gableAngle: leader({ x: wb.minX + font * 3, y: wb.minY - font }, { x: roof?.polygon[0].x ?? wb.minX, y: roof?.polygon[0].y ?? wb.minY }),
        gableBleed: leader({ x: wb.maxX + font * 2, y: wb.maxY }, { x: wb.maxX, y: wb.maxY }),
    };
    // Use dimension arrows where the current net actually contains the corresponding feature.
    // The remaining Pacdora values stay as reference leaders until their geometry is defined.
    const dimension = (at: Pt, a: Pt, b: Pt) => ({ at: flip(at), line: { a: flip(a), b: flip(b) } });
    const glueMiddleY = (wb.minY + wb.maxY) / 2;
    const outerTop = glue.polygon.filter((point) => Math.abs(point.x - gb.minX) < 0.01)
        .reduce((top, point) => Math.min(top, point.y), Infinity);
    pts.gableGlue = dimension(
        { x: (gb.minX + gb.maxX) / 2, y: glueMiddleY + font * 1.2 },
        { x: gb.minX, y: glueMiddleY }, { x: gb.maxX, y: glueMiddleY },
    );
    if (Number.isFinite(outerTop)) pts.gableGT = dimension(
        { x: wb.minX + wb.width * 0.2, y: wb.minY - font * 1.4 },
        { x: gb.minX, y: wb.minY }, { x: gb.minX, y: outerTop },
    );
    // The two 30 mm arrows in the reference span the locking tongue, from its
    // shoulder to its outer edge, on the back notch and the adjoining side.
    const sideWall = find('side-1');
    const tongue = Math.max(4, (sideWall ? box(sideWall.polygon).width : bs.width) * 0.2);
    const shoulderY = bb.maxY - tongue;
    if (bottomBack && bottomSide) {
        const notchX = bb.minX + bb.width / 2;
        const sideX = bs.minX + bs.width * 0.75;
        pts.gableK3 = dimension({ x: notchX + font * 1.7, y: (shoulderY + bb.maxY) / 2 },
            { x: notchX, y: shoulderY }, { x: notchX, y: bb.maxY });
        pts.gableSnap = dimension({ x: sideX + font * 1.7, y: (shoulderY + bs.maxY) / 2 },
            { x: sideX, y: shoulderY }, { x: sideX, y: bs.maxY });
        const notchCorner = { x: bb.minX + bb.width * 0.25, y: bb.maxY };
        const joint = { x: wb.maxX, y: wb.maxY };
        pts.gableMR = leader({ x: notchCorner.x + font * 2, y: notchCorner.y + font * 0.6 }, notchCorner);
        pts.gableBR = leader({ x: joint.x - font * 2, y: joint.y - font * 1.4 }, joint);
        pts.gableRY = leader({ x: joint.x + font * 2, y: joint.y }, joint);
        pts.gableS1 = leader({ x: joint.x + font, y: joint.y + font * 4 }, joint);
        pts.gableMR1 = leader({ x: bs.minX + bs.width / 2, y: bs.maxY - font }, { x: bs.minX + bs.width / 2, y: bs.maxY });
    }
    pts.gableHandle = dimension(
        { x: hb.maxX - font * 1.5, y: (hb.minY + hb.maxY) / 2 },
        { x: hb.maxX - font * 2.5, y: hb.minY }, { x: hb.maxX - font * 2.5, y: hb.maxY },
    );
    pts.gableSW = dimension(
        { x: (hole.minX + hole.maxX) / 2, y: hole.maxY + font * 1.2 },
        { x: hole.minX, y: hole.maxY }, { x: hole.maxX, y: hole.maxY },
    );
    // The handle opening's height is indicated at its right edge in the reference.
    pts.gableSD = dimension(
        { x: hole.maxX + font * 1.3, y: (hole.minY + hole.maxY) / 2 },
        { x: hole.maxX + font * 0.45, y: hole.minY },
        { x: hole.maxX + font * 0.45, y: hole.maxY },
    );
    pts.gableHX = dimension(
        { x: gableMid, y: opening.maxY + font * 1.5 },
        { x: opening.minX, y: opening.maxY + font * 0.3 }, { x: opening.maxX, y: opening.maxY + font * 0.3 },
    );
    const details = gableDetails(params, result.bleed ?? 3), open = groups.filter((key) => details.some((d) => d.key === key && d.children));
    const all = details.flatMap((d) => [d, ...(d.children ?? [])]);
    const selected = all.find((d) => d.key === focus);
    const shown = open.length ? details.filter((d) => open.includes(d.key)).flatMap((d) => [d, ...(d.children ?? [])]) : selected ? [selected] : details;
    return shown.filter((d) => d.key !== 'gableMT' && d.key !== 'gableMR1').map((d) => ({
        key: d.key,
        // This arrow spans the actual flap, which can differ from the reference 45 mm.
        text: `${d.key === 'gableGlue' ? round(fromMm(gb.width, params.unit), params.unit === 'in' ? 4 : 2) : d.value}`,
        ...pts[d.key],
    }));
}
