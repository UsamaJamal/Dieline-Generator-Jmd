import { bounds, flapFields, flapGroups, mirrorPolygonX, type FlapGroupKey } from '@/lib/dieline';
import type { BoxSide } from '@/store/useEditorStore';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import { Circle, FabricText, Line, Path, Rect, type FabricObject } from 'fabric';

/**
 * A flap size on the dieline: its number, centred at `at`, with the arrow it measures, or a lead from
 * the number `to` what it sets when that is too small for an arrow.
 */
export type FlapMark = { key: FlapKey; text: string; at: Pt; line?: { a: Pt; b: Pt }; to?: Pt; keepPosition?: boolean };

const COLOR = '#0f5b53';
const LABEL_TEXT = '#ffffff';
/** The size being pointed at in the panel. */
const HINT_COLOR = '#ea580c';
/** Width of a character of the labels' font, in ems. */
const CHAR_EM = 0.58;
/** Room left and right of the number on its label, in ems. */
const PAD_EM = 0.45;

/** Size (mm) of the numbers on the sheet. */
const fontFor = (result: DielineResult) => Math.max(6, Math.max(result.overallSize.width, result.overallSize.height) * 0.029);

/**
 * The flap sizes shown on the dieline while the Flap Details tab is open: the main size of each
 * flap, or with `focus` everything that can be set on that one. Flaps that come in pairs are
 * measured once, on the top ones; the small sizes are spread over both tucks or both top dust flaps, for room.
 */
export function flapMarks(result: DielineResult, params: BoxParams | null, side: BoxSide, focus: FlapGroupKey | null): FlapMark[] {
    const groups = flapGroups(params);
    if (!params || !groups.length) return [];
    const fields = flapFields(params);
    const sheetW = result.overallSize.width;
    const x = (v: number) => (side === 'inside' ? sheetW - v : v);
    const part = (id: string) => {
        const p = result.panels.find((q) => q.id === id);
        if (!p) return null;
        const b = bounds([side === 'inside' ? mirrorPolygonX(p.polygon, sheetW) : p.polygon]);
        const creaseXs = p.hinge ? [x(p.hinge.a.x), x(p.hinge.b.x)] : [b.minX, b.maxX];
        return { ...b, midX: (b.minX + b.maxX) / 2, creaseY: p.hinge?.a.y ?? b.maxY, creaseMinX: Math.min(...creaseXs), creaseMaxX: Math.max(...creaseXs) };
    };
    if (params.style === 'rsc') {
        const panel = (id: string) => result.panels.find((p) => p.id === id);
        const glue = panel('glue'), main = panel('top-back'), sideFlap = panel('top-side-1'), wall = panel('side-1');
        if (!glue || !main?.hinge || !sideFlap?.hinge || !wall) return [];
        const gb = bounds([glue.polygon]), mb = bounds([main.polygon]), sb = bounds([sideFlap.polygon]), wb = bounds([wall.polygon]);
        const font = fontFor(result);
        const line = (a: Pt, b: Pt) => { const ax = x(a.x), bx = x(b.x); return { a: { x: Math.min(ax, bx), y: a.y }, b: { x: Math.max(ax, bx), y: b.y } }; };
        const marks: FlapMark[] = [
            { key: 'glue', text: '', at: { x: x((gb.minX + gb.maxX) / 2), y: gb.minY + gb.height / 2 + font * 1.5 }, line: line({ x: gb.minX, y: gb.minY + gb.height / 2 }, { x: gb.maxX, y: gb.minY + gb.height / 2 }) },
            { key: 'rscMain', text: '', at: { x: x(mb.minX + mb.width / 2) + font * 2, y: (mb.minY + main.hinge.a.y) / 2 }, line: line({ x: mb.minX + mb.width / 2, y: mb.minY }, { x: mb.minX + mb.width / 2, y: main.hinge.a.y }) },
            { key: 'rscSide', text: '', at: { x: x(sb.minX + sb.width / 2) + font * 2, y: (sb.minY + sideFlap.hinge.a.y) / 2 }, line: line({ x: sb.minX + sb.width / 2, y: sb.minY }, { x: sb.minX + sb.width / 2, y: sideFlap.hinge.a.y }) },
            { key: 'rscShared', text: '', at: { x: x(wb.maxX) + font * 1.7, y: sideFlap.hinge.a.y + font * 2 }, to: { x: x(wb.maxX), y: sideFlap.hinge.a.y } },
            { key: 'rscFold', text: '', at: { x: x(wb.minX) + font * 1.7, y: sideFlap.hinge.a.y + font * 2 }, to: { x: x(wb.minX), y: sideFlap.hinge.a.y } },
        ];
        return marks.filter((m) => focus === null || m.key === focus).map((m) => ({ ...m, text: `${fields[m.key].value} ${fields[m.key].unit}` }));
    }
    const [glue, tuck, lid, dust, wall] = ['glue', 'top-tuck', 'top-lid', 'top-dust-1', 'side-2'].map(part);
    if (!glue || !tuck || !lid || !dust || !wall) return [];
    const [tuck2, lid2] = ['bottom-tuck', 'bottom-lid'].map(part);
    const [side1, dust2] = ['side-1', 'top-dust-2'].map(part);
    if (!side1 || !dust2) return [];

    const font = fontFor(result);
    const text = (key: FlapKey) => {
        const { value, unit } = fields[key];
        const number = unit === '°' ? `${value}°` : `${value} ${unit}`;
        return key === 'tuckRadius' || key === 'dustRadius' || key === 'lockRadius' || key === 'dustRelief' ? `R ${number}` : number;
    };
    /** Half the width of a label. */
    const half = (key: FlapKey) => (text(key).length * CHAR_EM * font) / 2 + PAD_EM * font;
    /** The dust flap's sloping side is the one away from the lid. */
    const slope = lid.midX < dust.midX ? { x: dust.maxX, s: 1 } : { x: dust.minX, s: -1 };
    /** The last side wall's free edge, where the bleed is measured. */
    const edge = wall.midX > sheetW / 2 ? { x: wall.maxX, s: 1 } : { x: wall.minX, s: -1 };

    const mm = (key: FlapKey) => fields[key].value * (fields[key].unit === 'in' ? 25.4 : 1);
    /** How far the tuck's corners are in from its sides' feet. */
    const tuckLean = (mm('tuck') - mm('lockOffset')) * Math.tan((fields.tuckAngle.value * Math.PI) / 180);

    /**
     * The end the lock cut's small sizes are shown on: the bottom tuck, or the top one (below what is
     * there already) on a bottom without a tuck. `d` points from the tuck into the lid.
     */
    const end = tuck2 && lid2 ? { tuck: tuck2, lid: lid2, d: -1, row: 0 } : { tuck, lid, d: 1, row: 1 };
    // Long numbers (inches) or a short lid: the two columns do not fit side by side, so they take turns.
    const lidKeys: FlapKey[] = ['lock', 'lockOffset', 'lockNotch', 'tuckGap'];
    const turns = Math.max(...lidKeys.map(half)) * 4 + font * 0.5 > lid.width;
    /** A place on a lid: in the left or right column, `row` rows in from the tuck's crease. */
    const onLid = (e: { tuck: typeof tuck; lid: typeof lid; d: number }, key: FlapKey, right: boolean, row: number): Pt => ({
        x: right ? e.lid.maxX - half(key) - 1 : e.lid.minX + half(key) + 1,
        y: e.tuck.creaseY + e.d * font * (1.8 + (turns ? row * 2 + (right ? 1 : 0) : row) * 1.8),
    });
    const lidEdgeY = end.d > 0 ? end.lid.minY : end.lid.maxY;

    /**
     * The dust flap's small sizes, as a column of numbers beside a wall corner, each with a lead to its
     * feature: those of the flap's lid end over the lid next to it (the first dust flap), those of its
     * far end over the wall before the other dust flap. `into` points from the corner into the flap.
     * With the lid on the front that far end is at the sheet's edge, where long numbers run off the
     * canvas: they go to the first dust flap's far end, and its round and angle to the other flap's.
     */
    /** How far the dust flap's own number, from its arrow (0.84 of the way across), reaches past the slope. */
    const past = font * 0.6 + half('dust') * 2 - dust.width * 0.84;
    const lidCorner = { x: slope.s > 0 ? side1.minX : side1.maxX, into: slope.s };
    const farAtEdge = slope.s !== edge.s;
    const farCorner = farAtEdge
        ? { x: slope.s > 0 ? side1.maxX : side1.minX, into: -slope.s, off: Math.max(0, past - font * 1.2) }
        : { x: slope.s > 0 ? wall.minX : wall.maxX, into: slope.s };
    const taper = farAtEdge ? { x: edge.s > 0 ? dust2.maxX : dust2.minX, s: edge.s } : slope;
    const beside = (corner: { x: number; into: number; off?: number }, key: FlapKey, row: number, x: number, y: number) => ({
        at: { x: corner.x - corner.into * (half(key) + font * 1.6 + (corner.off ?? 0)), y: dust.creaseY + font * 1.8 * row },
        to: { x: corner.x + corner.into * x, y: dust.creaseY - y },
    });

    const place: Partial<Record<FlapKey, () => Omit<FlapMark, 'key' | 'text'>>> = {
        traySD1: () => ({ at: { x: 0, y: 0 } }), traySW1: () => ({ at: { x: 0, y: 0 } }), traySP: () => ({ at: { x: 0, y: 0 } }), trayCR: () => ({ at: { x: 0, y: 0 } }), traySWW: () => ({ at: { x: 0, y: 0 } }), traySWW1: () => ({ at: { x: 0, y: 0 } }), traySP1: () => ({ at: { x: 0, y: 0 } }), trayCR1: () => ({ at: { x: 0, y: 0 } }), trayDC: () => ({ at: { x: 0, y: 0 } }),
        trayLongLocks: () => ({ at: { x: 0, y: 0 } }), trayShortLocks: () => ({ at: { x: 0, y: 0 } }), trayInner: () => ({ at: { x: 0, y: 0 } }), traySide: () => ({ at: { x: 0, y: 0 } }), trayFold: () => ({ at: { x: 0, y: 0 } }), traySecond: () => ({ at: { x: 0, y: 0 } }), trayFlap: () => ({ at: { x: 0, y: 0 } }), trayClosure: () => ({ at: { x: 0, y: 0 } }), trayBleed: () => ({ at: { x: 0, y: 0 } }),
        rscMain: () => ({ at: { x: 0, y: 0 } }), rscSide: () => ({ at: { x: 0, y: 0 } }), rscShared: () => ({ at: { x: 0, y: 0 } }), rscFold: () => ({ at: { x: 0, y: 0 } }),
        glue: () => {
            const y = glue.minY + glue.height * 0.6;
            return { at: { x: glue.midX, y: y + font * 1.3 }, line: { a: { x: glue.minX, y }, b: { x: glue.maxX, y } } };
        },
        glueAngle: () => ({ at: { x: glue.midX, y: glue.minY - font * 1.0 } }),
        tuck: () => ({
            at: { x: tuck.midX + half('tuck') + font * 0.6, y: (tuck.minY + tuck.creaseY) / 2 },
            line: { a: { x: tuck.midX, y: tuck.minY }, b: { x: tuck.midX, y: tuck.creaseY } },
        }),
        tuckRadius: () => {
            const r = mm('tuckRadius') * 0.3;
            return {
                at: { x: tuck.midX, y: tuck.minY - font * 1.4 },
                to: { x: tuck.maxX - r - tuckLean, y: tuck.minY + r },
            };
        },
        // Beside the tuck, over the dust flap.
        tuckAngle: () => ({
            at: { x: (slope.s > 0 ? lid.maxX : lid.minX) + slope.s * (half('tuckAngle') + font * 1.4), y: tuck.minY + font * 0.4 },
            to: { x: slope.s > 0 ? tuck.maxX - tuckLean / 2 : tuck.minX + tuckLean / 2, y: (tuck.minY + lid.minY) / 2 },
        }),
        tuckGap: () => ({ at: onLid({ tuck, lid, d: 1 }, 'tuckGap', true, 0), to: { x: lid.maxX - mm('tuckGap') / 2, y: lid.minY } }),
        lockOffset: () => ({ at: onLid(end, 'lockOffset', false, end.row), to: { x: end.tuck.creaseMinX, y: (end.tuck.creaseY + lidEdgeY) / 2 } }),
        lockNotch: () => ({ at: onLid(end, 'lockNotch', true, end.row), to: { x: end.tuck.creaseMaxX, y: end.tuck.creaseY + end.d * mm('lockNotch') } }),
        lockRadius: () => ({
            // Outside the bottom tuck, where nothing else is.
            at: end.row ? onLid(end, 'lockRadius', false, 2) : { x: end.tuck.midX, y: end.tuck.maxY + font * 1.4 },
            to: { x: end.row ? end.tuck.creaseMinX : end.tuck.creaseMaxX, y: lidEdgeY },
        }),
        lock: () => {
            const y = tuck.creaseY + font * 0.6;
            return { at: { x: lid.minX + half('lock') + 1, y: y + font * 1.2 }, line: { a: { x: lid.minX, y }, b: { x: tuck.creaseMinX, y } } };
        },
        dust: () => {
            // Beside the straight side, clear of the rounded corner.
            const lineX = slope.x - slope.s * dust.width * 0.84;
            return {
                at: { x: lineX + slope.s * (half('dust') + font * 0.6), y: dust.minY + dust.height * 0.55 },
                line: { a: { x: lineX, y: dust.minY }, b: { x: lineX, y: dust.creaseY } },
            };
        },
        dustAngle: () => {
            // Clear of the round's number, which is on that flap.
            const clear = farAtEdge ? Math.max(0, half('dustRadius') - dust2.width / 2) : 0;
            const x = taper.x + taper.s * (half('dustAngle') + font * 0.5 + clear);
            const y = dust.minY + dust.height * 0.55;
            // A long number on the flap (inches) reaches over the slope: the angle goes below the crease.
            const over = !farAtEdge && past > 0;
            return over ? { at: { x, y: dust.creaseY + font * 3.6 }, to: { x: slope.x - slope.s * dust.width * 0.08, y } } : { at: { x, y } };
        },
        dustRadius: () => {
            if (!farAtEdge) return { at: { x: slope.x, y: dust.minY - font * 1.3 } };
            const r = mm('dustRadius') * 0.3;
            const lean = (mm('dust') - mm('dustFoot')) * Math.tan((fields.dustAngle.value * Math.PI) / 180) + mm('dustShoulderWidth');
            return { at: { x: dust2.midX, y: dust2.minY + dust2.height * 0.55 }, to: { x: taper.x - taper.s * (lean + r), y: dust2.minY + r } };
        },
        dustLidTop: () => beside(lidCorner, 'dustLidTop', -2, mm('dustLidTop'), mm('dust')),
        dustLidGap: () => beside(lidCorner, 'dustLidGap', -1, mm('dustLidGap'), mm('dustLidFoot')),
        dustLidFoot: () => beside(lidCorner, 'dustLidFoot', 0, mm('dustLidGap') * 0.65, mm('dustLidFoot') * 0.5),
        dustRelief: () => beside(lidCorner, 'dustRelief', 1, mm('dustRelief'), mm('dustOffset') - mm('dustRelief')),
        dustOffset: () => ({
            at: { x: side1.midX, y: dust.creaseY + font * 1.8 },
            to: { x: lidCorner.x, y: dust.creaseY - mm('dustOffset') / 2 },
        }),
        dustShoulderWidth: () =>
            beside(farCorner, 'dustShoulderWidth', -2, mm('dustGap') + mm('dustShoulderWidth'), mm('dustFoot') + mm('dustShoulderHeight')),
        dustShoulderHeight: () =>
            beside(farCorner, 'dustShoulderHeight', -1, mm('dustGap') + mm('dustShoulderWidth') / 2, mm('dustFoot') + mm('dustShoulderHeight') / 2),
        dustFoot: () => beside(farCorner, 'dustFoot', 0, mm('dustGap'), mm('dustFoot') / 2),
        dustGap: () => beside(farCorner, 'dustGap', 1, mm('dustGap') / 2, 0),
        bleed: () => {
            const y = wall.minY + wall.height * 0.5;
            const { value, unit } = fields.bleed;
            const out = edge.x + edge.s * (unit === 'in' ? value * 25.4 : value);
            return {
                at: { x: out + edge.s * (half('bleed') + font * 0.6), y },
                ...(out === edge.x ? {} : { line: { a: { x: Math.min(edge.x, out), y }, b: { x: Math.max(edge.x, out), y } } }),
            };
        },
    };

    const keys = groups.flatMap((g) => (focus === null ? [g.size] : g.key === focus ? [g.size, ...g.more.map((f) => f.key)] : []));
    return keys.map((key) => ({ key, text: text(key), ...place[key]!() }));
}

/** Where a number is on the sheet, to find the one that was clicked. */
export type FlapLabelBox = { key: FlapKey; x: number; y: number; width: number; height: number };

export const flapLabelAt = (boxes: FlapLabelBox[], p: Pt) =>
    boxes.find((b) => Math.abs(p.x - b.x) <= b.width / 2 && Math.abs(p.y - b.y) <= b.height / 2);

export function flapMarkObjects(marks: FlapMark[], result: DielineResult, trayStyle = false): {
    objects: FabricObject[];
    boxes: FlapLabelBox[];
    /** What each size is drawn with, to make it stand out (hintFlapMark). */
    parts: Map<FlapKey, FabricObject[]>;
} {
    const font = trayStyle ? Math.max(4, Math.max(result.overallSize.width, result.overallSize.height) * 0.026) : fontFor(result);
    const color = trayStyle ? '#0084ff' : COLOR;
    const common = { selectable: false, evented: false, objectCaching: false, excludeFromExport: true } as const;
    const objects: FabricObject[] = [];
    const labels: FabricObject[] = [];
    const boxes: FlapLabelBox[] = [];
    const parts = new Map<FlapKey, FabricObject[]>();
    const placed: { left: number; right: number; top: number; bottom: number }[] = [];
    for (const { key, text, line, to, keepPosition, at: originalAt } of marks) {
        let at = { ...originalAt };
        const estimatedWidth = Math.max(font * 2, text.length * CHAR_EM * font + PAD_EM * font * 2);
        const labelHeight = font * 1.45;
        const overlaps = (x: number, y: number) => placed.some((r) =>
            x + estimatedWidth / 2 + 2 > r.left && x - estimatedWidth / 2 - 2 < r.right &&
            y + labelHeight / 2 + 2 > r.top && y - labelHeight / 2 - 2 < r.bottom,
        );
        if (!keepPosition && overlaps(at.x, at.y)) {
            // Keep crowded measurements legible by moving their chips into the
            // nearest free row/column around the feature they describe.
            const offsets = Array.from({ length: 8 }, (_, i) => (i + 1) * font * 1.65).flatMap((d) =>
                [[0, -d], [0, d], [-d, 0], [d, 0], [-d, -d], [d, -d], [-d, d], [d, d]],
            );
            const spot = offsets.find(([dx, dy]) => !overlaps(at.x + dx, at.y + dy));
            if (spot) at = { x: at.x + spot[0], y: at.y + spot[1] };
        }
        placed.push({ left: at.x - estimatedWidth / 2 - 2, right: at.x + estimatedWidth / 2 + 2, top: at.y - labelHeight / 2 - 2, bottom: at.y + labelHeight / 2 + 2 });
        const from = objects.length;
        if (to) {
            const dot = font * 0.16;
            // Keep the leader outside the glyphs, so small decimals remain legible.
            const start = trayStyle
                ? { x: at.x + Math.sign(to.x - at.x) * font * (text.length * 0.3 + 0.2), y: at.y + Math.sign(to.y - at.y) * font * 0.25 }
                : at;
            objects.push(
                new Line([start.x, start.y, to.x, to.y], { ...common, stroke: color, strokeWidth: 1.25, strokeUniform: true }),
                new Circle({ ...common, left: to.x, top: to.y, originX: 'center', originY: 'center', radius: dot, fill: color, strokeWidth: 0 }),
            );
        }
        if (line) {
            const { a, b } = line;
            const dx = b.x - a.x, dy = b.y - a.y;
            const span = Math.hypot(dx, dy);
            const ux = span ? dx / span : 0, uy = span ? dy / span : 1;
            const tiny = trayStyle && span < font * 0.8;
            const head = tiny ? font * 0.32 : Math.min(font * 0.45, span * 0.35);
            const wing = head * 0.42;
            objects.push(new Line([a.x, a.y, b.x, b.y], { ...common, stroke: color, strokeWidth: trayStyle ? 1 : 1.75, strokeUniform: true }));
            for (const [p, s] of [[a, 1], [b, -1]] as const) {
                const direction = tiny ? -s : s;
                const cx = p.x + direction * head * ux, cy = p.y + direction * head * uy;
                const d = `M ${p.x} ${p.y} L ${cx - wing * uy} ${cy + wing * ux} L ${cx + wing * uy} ${cy - wing * ux} Z`;
                objects.push(new Path(d, { ...common, fill: color }));
            }
        }
        const label = new FabricText(text, {
            ...common,
            left: at.x,
            top: at.y,
            originX: 'center',
            originY: 'center',
            fontSize: font,
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            fontWeight: trayStyle ? '400' : '700',
            fill: trayStyle ? color : LABEL_TEXT,
        });
        const width = label.width + PAD_EM * 2 * font;
        const height = font * 1.45;
        const chip = new Rect({ ...common, left: at.x, top: at.y, originX: 'center', originY: 'center', width, height, rx: font * 0.35, ry: font * 0.35, fill: COLOR, strokeWidth: 0 });
        if (trayStyle) labels.push(label);
        else labels.push(chip, label);
        parts.set(key, [...objects.slice(from), trayStyle ? label : chip]);
        // A little slack around small numbers, so they are easy to hit.
        boxes.push({ key, x: at.x, y: at.y, width: width + font * 0.3, height: height + font * 0.3 });
    }
    return { objects: [...objects, ...labels], boxes, parts };
}

/** Makes one size stand out among the others (null: none). */
export function hintFlapMark(parts: Map<FlapKey, FabricObject[]>, hint: FlapKey | null): void {
    for (const [key, objects] of parts) {
        const color = key === hint ? HINT_COLOR : COLOR;
        for (const o of objects) {
            o.set(o instanceof Line ? { stroke: color } : { fill: color });
            o.group?.set({ dirty: true });
        }
    }
}
