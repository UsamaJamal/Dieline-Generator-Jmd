import { bounds, type FlapGroup, type FlapGroupKey, type flapFields } from '@/lib/dieline';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import type { FlapMark } from './flapAnnotations';

type Fields = ReturnType<typeof flapFields>;
type Target = { point: Pt; line?: { a: Pt; b: Pt }; direction: 'left' | 'right' | 'above' | 'below' };
const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Measure in unmirrored sheet coordinates, then mirror the entire callout for Inside. */
export function constructionMarks(
    result: DielineResult,
    params: BoxParams,
    groups: FlapGroup[],
    fields: Fields,
    focus: FlapGroupKey | null,
    inside: boolean,
): FlapMark[] {
    const { width, height } = result.overallSize;
    const font = Math.min(Math.max(width, height) * 0.021, Math.min(width, height) * 0.045);
    const targets = new Map<FlapKey, Target>();
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const box = (id: string) => {
        const b = bounds([panel(id).polygon]);
        return { ...b, x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    };
    const point = (key: FlapKey, p: Pt, direction: Target['direction']) => targets.set(key, { point: p, direction });
    const horizontal = (key: FlapKey, x: number, end: number, y: number, direction: Target['direction'] = 'below') => {
        const a = { x: Math.min(x, end), y },
            b = { x: Math.max(x, end), y };
        targets.set(key, { point: mid(a, b), line: { a, b }, direction });
    };
    const vertical = (key: FlapKey, x: number, y: number, end: number, direction: Target['direction'] = 'right') => {
        const a = { x, y: Math.min(y, end) },
            b = { x, y: Math.max(y, end) };
        targets.set(key, { point: mid(a, b), line: { a, b }, direction });
    };
    const bleed = result.bleed ?? 3;
    const glue = (id: string) => {
        const g = box(id);
        horizontal('glue', g.minX, g.maxX, g.y);
        const [a, b] = panel(id).polygon;
        point('glueAngle', mid(a, b), 'above');
    };

    if (params.style === 'envelope') {
        const face = box('face'),
            back = box('bottom'),
            seal = box('seal');
        glue('side-left');
        const side = panel('side-left').polygon;
        // The offset is measured to the sharp construction corner, before rounding.
        const endDrop = fields.glueEndDrop.value * (params.unit === 'in' ? 25.4 : 1);
        vertical('glueEndDrop', box('side-left').minX, face.minY, face.minY + endDrop, 'left');
        point('glueRadius', side.length > 4 ? side.at(-6)! : side[2], 'right');
        vertical('backDepth', back.minX + back.width * 0.25, back.minY, back.maxY);
        const p = panel('bottom');
        const inset = p.polygon.length === 6 || p.polygon.length === 22;
        horizontal('backInset', back.minX, inset ? p.polygon[1].x : back.minX, inset ? p.polygon[1].y : back.minY, 'below');
        vertical('backTransition', back.maxX, back.minY, p.polygon[1].y, 'left');
        point('backRadius', fields.backRadius.value ? p.polygon.at(-5)! : { x: back.maxX, y: back.maxY }, 'left');
        vertical('sealDepth', seal.x, seal.minY, seal.maxY);
        const shoulder = panel('seal').polygon[fields.sealCornerRadius.value > 0 ? 7 : 1];
        point('sealCornerRadius', shoulder, 'left');
        const rise = fields.sealShoulder.value * (params.unit === 'in' ? 25.4 : 1);
        vertical('sealShoulder', shoulder.x, seal.maxY - rise, seal.maxY, 'right');
        const slit = p.slits!;
        const a = slit[0].a,
            b = slit[slit.length - 1].b;
        horizontal('slotWidth', a.x, b.x, a.y, 'above');
        vertical('slotDepth', seal.x, a.y, slit[Math.floor(slit.length / 2)].a.y);
        horizontal('bleed', width, width + bleed, face.y, 'left');
    } else if (params.style === 'folder') {
        const pocket = box('pocket-left');
        glue('glue-left');
        vertical('pocketDepth', pocket.x, pocket.minY, pocket.maxY);
        const leftPoints = panel('pocket-left').polygon;
        const a = leftPoints[leftPoints.length - 2], b = leftPoints[leftPoints.length - 1];
        point('pocketAngle', mid(a, b), 'left');
        point('pocketRadius', leftPoints.length > 5 ? leftPoints[7] : leftPoints[3], 'left');
        const rightPocket = box('pocket-right');
        vertical('pocketDepthRight', rightPocket.x, rightPocket.minY, rightPocket.maxY);
        const rightPoints = panel('pocket-right').polygon;
        point('pocketAngleRight', mid(rightPoints[0], rightPoints[1]), 'right');
        point('pocketRadiusRight', rightPoints.length > 5 ? rightPoints[rightPoints.length - 8] : rightPoints[1], 'right');
        const rightGlue = box('glue-right');
        horizontal('glueRight', rightGlue.minX, rightGlue.maxX, rightGlue.y);
        const rightGluePoints = panel('glue-right').polygon;
        point('glueAngleRight', mid(rightGluePoints[2], rightGluePoints[3]), 'right');
        const leftPocket = panel('pocket-left').polygon;
        vertical('spineGap', leftPocket[0].x, leftPocket[0].y, leftPocket[1].y, 'left');
        vertical('bleed', box('back-cover').x, -bleed, 0, 'below');
    } else if (params.style === 'polygon') {
        glue('glue');
        const oct = params.options?.sides === 8;
        const dust = box(oct ? 'top-dust-5' : 'top-dust-4');
        vertical('dust', dust.x, dust.minY, dust.maxY);
        const top = panel('top-tuck');
        const t = box(top.id);
        vertical('tuck', t.x, t.minY, top.hinge!.a.y);
        point('tuckRadius', top.polygon[4], 'left');
        // The first two points lie at the lock setback and bevel, followed by
        // the slit and tuck edge. Recover the lid corner from those points.
        const mm = params.unit === 'in' ? 25.4 : 1;
        const lidCornerX = top.polygon[0].x - fields.lock.value * mm;
        horizontal('tuckGap', lidCornerX, top.polygon[3].x, top.polygon[3].y, 'below');
        horizontal('lock', lidCornerX, top.hinge!.a.x, top.hinge!.a.y, 'below');
        vertical('lockOffset', top.hinge!.a.x, top.hinge!.a.y, top.polygon[2].y, 'left');
        // The octagon has three pairs of cuts. Match the far tongue by its hinge.
        const nick = panel('top-lid').slits?.find(s => s.a.x === top.hinge!.a.x && s.a.y === top.hinge!.a.y);
        vertical('lockNotch', top.hinge!.a.x, top.hinge!.a.y, nick?.b.y ?? top.hinge!.a.y, 'right');
        horizontal('lockRadius', top.polygon[1].x, top.polygon[2].x, top.polygon[2].y, 'above');
        if (!oct) {
            // The hexagon's far tuck is symmetric, so use its right-hand
            // features for these measurements to separate the connectors.
            const crease = top.hinge!;
            const mirrorX = (x: number) => crease.a.x + crease.b.x - x;
            const rightGap = mirrorX(top.polygon[3].x);
            horizontal('tuckGap', rightGap, mirrorX(lidCornerX), top.polygon[3].y, 'below');
            vertical('lockOffset', crease.b.x, crease.b.y, top.polygon[2].y, 'right');
            const rightSlit = panel('top-lid').slits?.find(s => s.a.x === crease.b.x && s.a.y === crease.b.y);
            vertical('lockNotch', crease.b.x, crease.b.y, rightSlit?.b.y ?? crease.b.y, 'right');
        }
        horizontal('bleed', width, width + bleed, box(oct ? 'wall-4' : 'wall-2').y, 'left');
    } else if (params.style === 'insert') {
        const base = box('base'),
            back = box('back');
        const top = panel('base');
        point('relief', top.polygon[2], 'right');
        const wall = panel('back').polygon;
        const shaped = fields.wallTaper.value || fields.wallRadius.value;
        const taper = fields.wallTaper.value * (params.unit === 'in' ? 25.4 : 1);
        const hingeStart = panel('back').hinge!.a;
        horizontal('wallTaper', hingeStart.x, hingeStart.x + taper, back.minY, 'below');
        point('wallRadius', wall.length > 4 ? wall.at(-5)! : shaped ? wall[2] : { x: back.maxX, y: back.minY }, 'left');
        const holes = top.holes ?? [];
        if (holes.length) {
            const first = bounds([holes[0]]);
            const cx = first.minX + first.width / 2,
                cy = first.minY + first.height / 2;
            const last = bounds([holes[holes.length - 1]]);
            point('cols', { x: (first.minX + last.maxX) / 2, y: first.minY }, 'above');
            point('rows', { x: last.maxX, y: (first.minY + last.maxY) / 2 }, 'right');
            horizontal('holeRadius', cx, first.maxX, cy);
            horizontal('holeSize', first.minX, first.maxX, cy);
            horizontal('marginX', base.minX, first.minX, cy, 'above');
            vertical('marginY', cx, base.minY, first.minY, 'right');
        }
        horizontal('bleed', width, width + bleed, base.y, 'left');
    } else if (params.style === 'shopping-bag' && (params.options?.arcHolesPaperBag || !result.panels.some((p) => p.id === 'hem-front'))) {
        // Arc holes bag (220041) has no hem panels and one hole per wall: never read hem-front/
        // hem-glue or holes[1] here (that crashed the canvas). Guarded by panel presence too.
        const g = box('glue'), bottom = box('bottom-front'), front = box('front');
        horizontal('glue', g.minX, g.maxX, g.y, 'left');
        const hole = panel('front').holes?.[0];
        if (hole?.length) {
            const h = bounds([hole]);
            const cx = h.minX + h.width / 2;
            const mm = params.unit === 'in' ? 25.4 : 1;
            const cy = h.minY + (fields.slotHeight?.value ?? 20) * mm;
            horizontal('slotLength', h.minX, h.maxX, cy, 'below');
            vertical('slotHeight', cx, h.minY, cy, 'right');
            vertical('slotWidth', h.maxX, cy, h.maxY, 'right');
            vertical('slotDepth', front.minX + front.width * 0.25, front.minY, h.minY, 'left');
        }
        vertical('dust', bottom.x, bottom.minY, bottom.maxY);
        horizontal('bleed', -bleed, 0, front.y, 'right');
    } else if (params.style === 'shopping-bag') {
        const g = box('glue'),
            hem = box('hem-front'),
            bottom = box('bottom-front'),
            front = box('front');
        horizontal('glue', g.minX, g.maxX, g.y, 'left');
        const [start, end] = panel('hem-glue').polygon;
        // The taper is the drop at the free end, not the length of the slanted cut or the bleed.
        vertical('dustRadius', end.x, start.y, end.y, 'left');
        vertical('tuckGap', hem.x, hem.minY, hem.maxY);
        const holes = panel('front').holes!.map((h) => bounds([h]));
        const [a, b] = holes.map((h) => ({ x: h.minX + h.width / 2, y: h.minY + h.height / 2 }));
        horizontal('tuck', a.x, b.x, a.y);
        vertical('lock', a.x, front.minY, a.y, 'left');
        horizontal('tuckRadius', b.x, holes[1].maxX, b.y, 'right');
        vertical('dust', bottom.x, bottom.minY, bottom.maxY);
        horizontal('bleed', -bleed, 0, front.y, 'right');
    }

    const keys = groups.flatMap((g) => (focus === null ? [g.size] : focus === g.key ? [g.size, ...g.more.map((f) => f.key)] : []));
    const placed: { x: number; y: number; half: number; target: Pt }[] = [];
    const mirror = (p: Pt) => (inside ? { x: width - p.x, y: p.y } : p);
    const marks: FlapMark[] = [];
    for (const key of keys) {
        if (params.style === 'insert' && (key === 'cols' || key === 'rows')) continue;
        const target = targets.get(key);
        if (!target) continue;
        const { value, unit } = fields[key];
        const suffix = unit === '°' ? unit : unit ? ' ' + unit : '';
        const group = groups.find(g => g.size === key || g.more.some(f => f.key === key))!;
        const caption = group.size === key ? group.label : group.more.find(f => f.key === key)!.label;
        const radius = ['relief', 'holeRadius', 'tuckRadius', 'glueRadius', 'backRadius', 'wallRadius', 'sealCornerRadius', 'pocketRadius', 'pocketRadiusRight'].includes(key);
        const text = (radius ? 'R ' : '') + value + suffix;
        const half = Math.max(text.length * 0.33 + 0.65, caption.length * 0.19 + 0.65) * font;
        const { point: p, direction, line } = target;
        const x = p.x + (direction === 'right' ? 1 : direction === 'left' ? -1 : 0) * (half + font);
        const y = p.y + (direction === 'below' ? 1 : direction === 'above' ? -1 : 0) * font * 2.1;
        const clamp = (v: number, margin: number, span: number) => Math.max(margin, Math.min(span - margin, v));
        // Keep the chips inside the sheet and clear of each other and the measured spans.
        const candidates = [];
        for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
            for (const dx of [0, 1, -1, 2, -2, 3, -3]) {
                candidates.push({ x: clamp(x + dx * (half + font), half, width), y: clamp(y + dy * 2.6 * font, font * 1.3, height) });
            }
        }
        const distance = (q: Pt) => Math.hypot(q.x - x, q.y - y);
        candidates.sort((a,b) => distance(a) - distance(b));
        const free = candidates.filter(q => !placed.some(o => Math.abs(o.x-q.x) < half+o.half && Math.abs(o.y-q.y) < font * 2.5));
        const clear = free.filter(
                (q) =>
                    keys.every((k) => {
                        const t = targets.get(k);
                        if (!t) return true;
                        const { a, b } = t.line ?? { a: t.point, b: t.point };
                        return q.x + half < a.x || q.x - half > b.x || q.y + font * 1.4 < a.y || q.y - font * 1.4 > b.y;
                    }),
            );
        // Reject placements where either connector would pass behind another chip.
        const crosses = (from: Pt, to: Pt, centre: Pt, w: number) => {
            const dx = to.x - from.x, dy = to.y - from.y;
            const x = centre.x - from.x, y = centre.y - from.y;
            return Math.abs(x * dy - y * dx) <= w * Math.abs(dy) + 1.2 * font * Math.abs(dx)
                && Math.abs(x - dx / 2) <= w + Math.abs(dx / 2) && Math.abs(y - dy / 2) <= 1.2 * font + Math.abs(dy / 2);
        };
        let at = clear.find(q => placed.every(o => !crosses(q,p,o,o.half) && !crosses(o,o.target,q,half))) ?? clear[0] ?? free[0] ?? candidates[0];
        if (params.style === 'polygon' && params.options?.sides !== 8 && focus === 'tuck') {
            const tuck = box('top-tuck');
            const positions: Partial<Record<FlapKey, [number, number]>> = {
                tuck: [1, 0], lock: [-1, 0], tuckGap: [1, 1],
                lockOffset: [1, 2], lockNotch: [1, 3], lockRadius: [-1, 1],
            };
            const position = positions[key];
            if (position) {
                const [side, row] = position;
                at = {
                    x: clamp(side < 0 ? tuck.minX - half - font * 3 : tuck.maxX + half + font * 3, half, width),
                    y: clamp(tuck.minY + (row + 1) * font * 3, font * 1.3, height),
                };
            }
        }
        if (params.style === 'insert' && line) {
            // Keep the chip beside the dimension so it cannot hide short arrows.
            const horizontalLine = line.a.y === line.b.y;
            at = horizontalLine
                ? { x: p.x, y: p.y - font * 1.2 }
                : { x: p.x + half + font * 0.5, y: p.y };
        }
        if (params.style === 'envelope' && key === 'glueEndDrop' && line) {
            at = { x: p.x - half - font * 0.55, y: p.y };
        }
        placed.push({ ...at, half, target: p });
        const span = line ? Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y) : 0;
        const arrow = line && span > 0 ? { a: mirror(line.a), b: mirror(line.b) } : undefined;
        if (arrow && arrow.a.x > arrow.b.x) [arrow.a, arrow.b] = [arrow.b, arrow.a];
        const guide =
            params.style === 'shopping-bag' && key === 'dustRadius' && line && span > 0
                ? { a: mirror(panel('hem-glue').polygon[0]), b: mirror(line.a) }
                : params.style === 'envelope' && key === 'glueEndDrop' && line && span > 0
                  ? { a: mirror(panel('side-left').hinge!.a), b: mirror(line.a) }
                : undefined;
        const directLabel = arrow && (params.style === 'insert' || (params.style === 'envelope' && key === 'glueEndDrop'));
        marks.push({ key, text, font, at: mirror(at), line: arrow, to: directLabel ? undefined : mirror(p), guide });
    }
    return marks;
}
