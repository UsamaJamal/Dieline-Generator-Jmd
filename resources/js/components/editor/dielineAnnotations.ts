import { bounds, fromMm, mirrorPolygonX, round } from '@/lib/dieline';
import type { BoxSide } from '@/store/useEditorStore';
import type { DielineResult, Panel, Pt } from '@/types/design';
import { FabricText, Line, Path, type FabricObject } from 'fabric';

export type DimensionSpec = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    valueMm: number;
    orientation: 'horizontal' | 'vertical';
    color: string;
    labelColor?: string;
    placement: 'inside' | 'outside';
    fontSizeMm?: number;
    labelBelow?: boolean;
    crossingX?: number;
    /** Witness lines extending from the dieline edge to an overall dimension arrow. */
    witness?: [number, number, number, number][];
};

const AUXILIARY_PANEL_RE = /(turnin|dust|ear|glue|tuck|flap|corner|notch|wing|lip|chamfer|inner)/i;
const BASIC_DIM_COLOR = '#18776d';
const OVERALL_LINE_COLOR = '#64748b';
const OVERALL_TEXT_COLOR = '#334155';
const DIMENSION_STROKE_WIDTH = 1.25;

export function formatDimension(valueMm: number, unit: 'mm' | 'in'): string {
    if (unit === 'in') {
        return `${round(fromMm(valueMm, 'in'), 3)} in`;
    }
    return `${round(valueMm, 1)} mm`;
}

type PanelBox = { panel: Panel; minX: number; maxX: number; minY: number; maxY: number; width: number; height: number; area: number };

function measurePanels(panels: Panel[], side: BoxSide, sheetWidth: number): PanelBox[] {
    return panels
        .map((panel) => {
            const poly: Pt[] = side === 'inside' ? mirrorPolygonX(panel.polygon, sheetWidth) : panel.polygon;
            const b = bounds([poly]);
            return {
                panel,
                minX: b.minX,
                maxX: b.maxX,
                minY: b.minY,
                maxY: b.maxY,
                width: b.width,
                height: b.height,
                area: b.width * b.height,
            };
        })
        .filter((b) => b.width >= 10 && b.height >= 10);
}

export function pickBasicDimensions(result: DielineResult, side: BoxSide): DimensionSpec[] {
    const hasBaseBoard =
        result.parts?.includes('base-board') || result.panels.some((panel) => panel.part === 'base-board');
    if (hasBaseBoard) {
        const baseBoard = result.panels.find((panel) => panel.id === 'base-board' && panel.part === 'base-board');
        if (!baseBoard) return [];

        const poly = side === 'inside' ? mirrorPolygonX(baseBoard.polygon, result.overallSize.width) : baseBoard.polygon;
        const b = bounds([poly]);
        const creaseCount = baseBoard.creases?.length ?? 0;
        const h = creaseCount >= 4 ? Math.max(0, (b.width - (creaseCount >= 2 ? 0 : 0)) * 0) : 0;
        const xCreases = (baseBoard.creases ?? [])
            .map((c) => {
                const pts = [c.a, c.b].map((p) => (side === 'inside' ? { x: result.overallSize.width - p.x, y: p.y } : p));
                return Math.abs(pts[0].x - pts[1].x) < 0.01 ? pts[0].x : null;
            })
            .filter((v): v is number => v !== null)
            .sort((a, bVal) => a - bVal);
        const yCreases = (baseBoard.creases ?? [])
            .map((c) => {
                const pts = [c.a, c.b].map((p) => (side === 'inside' ? { x: p.x, y: p.y } : p));
                return Math.abs(pts[0].y - pts[1].y) < 0.01 ? pts[0].y : null;
            })
            .filter((v): v is number => v !== null)
            .sort((a, bVal) => a - bVal);

        void h;
        const innerMinX = xCreases.length >= 2 ? xCreases[0] : b.minX;
        const innerMaxX = xCreases.length >= 2 ? xCreases[xCreases.length - 1] : b.maxX;
        const innerMinY = yCreases.length >= 2 ? yCreases[0] : b.minY;
        const innerMaxY = yCreases.length >= 2 ? yCreases[yCreases.length - 1] : b.maxY;
        const innerW = Math.max(0, innerMaxX - innerMinX);
        const innerH = Math.max(0, innerMaxY - innerMinY);
        const flapH = Math.max(0, innerMinY - b.minY);

        return [
            {
                x1: innerMinX,
                y1: innerMaxY - innerH * 0.14,
                x2: innerMaxX,
                y2: innerMaxY - innerH * 0.14,
                valueMm: innerW,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: innerMaxX - innerW * 0.08,
                y1: innerMinY,
                x2: innerMaxX - innerW * 0.08,
                y2: innerMaxY,
                valueMm: innerH,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: innerMinX + innerW * 0.5,
                y1: b.minY,
                x2: innerMinX + innerW * 0.5,
                y2: innerMinY,
                valueMm: flapH,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const hasDrawerBoard =
        result.parts?.includes('drawer-board') || result.panels.some((panel) => panel.part === 'drawer-board');
    if (hasDrawerBoard) {
        const backdrop = result.panels.find((panel) => panel.id === 'board-backdrop');
        const foldTop = result.panels.find((panel) => panel.id === 'board-flap-top');
        const foldBottom = result.panels.find((panel) => panel.id === 'board-flap-bottom');
        if (!backdrop || !foldTop || !foldBottom) return [];

        const transform = (pts: Pt[]) => (side === 'inside' ? mirrorPolygonX(pts, result.overallSize.width) : pts);
        const sheet = bounds([transform(backdrop.polygon)]);
        const topB = bounds([transform(foldTop.polygon)]);
        const bottomB = bounds([transform(foldBottom.polygon)]);

        const baseMinX = topB.minX;
        const baseMaxX = topB.maxX;
        const baseMinY = topB.minY;
        const baseMaxY = bottomB.minY;
        const baseW = baseMaxX - baseMinX;
        const baseH = baseMaxY - baseMinY;
        const height = Math.max(0, baseMinY - sheet.minY);

        return [
            {
                x1: baseMinX,
                y1: baseMaxY - baseH * 0.14,
                x2: baseMaxX,
                y2: baseMaxY - baseH * 0.14,
                valueMm: baseW,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: baseMaxX - baseW * 0.08,
                y1: baseMinY,
                x2: baseMaxX - baseW * 0.08,
                y2: baseMaxY,
                valueMm: baseH,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: baseMinX + baseW * 0.5,
                y1: sheet.minY,
                x2: baseMinX + baseW * 0.5,
                y2: baseMinY,
                valueMm: height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const measured = measurePanels(result.panels, side, result.overallSize.width);
    if (!measured.length) return [];

    const primary = measured.filter((m) => !AUXILIARY_PANEL_RE.test(m.panel.id));
    const pool = (primary.length ? primary : measured).sort((a, b) => b.area - a.area);

    const byId = new Map(measured.map((m) => [m.panel.id, m]));
    const carryBase = byId.get('base');
    const carryLeft = byId.get(side === 'inside' ? 'right' : 'left');
    if (carryBase && carryLeft && byId.has('handle-back') && byId.has('left-flap')) {
        const color = '#008cff';
        const fontSizeMm = carryBase.width * 0.075;
        const lengthY = carryBase.minY + carryBase.height * 0.75;
        const widthX = carryBase.minX + carryBase.width * 0.76;
        const depthY = carryLeft.minY + carryLeft.height * 0.25;
        return [
            { x1: carryBase.minX, y1: lengthY, x2: carryBase.maxX, y2: lengthY,
                valueMm: carryBase.width, orientation: 'horizontal', color, placement: 'inside', fontSizeMm, crossingX: widthX },
            { x1: widthX, y1: carryBase.minY, x2: widthX, y2: carryBase.maxY,
                valueMm: carryBase.height, orientation: 'vertical', color, placement: 'inside', fontSizeMm },
            { x1: carryLeft.minX, y1: depthY, x2: carryLeft.maxX, y2: depthY,
                valueMm: carryLeft.width, orientation: 'horizontal', color, placement: 'inside', fontSizeMm, labelBelow: true },
        ];
    }
    const dispBase = byId.get('base');
    const dispBack = byId.get('back');
    if (dispBase && dispBack && byId.has('inner-back') && byId.has('corner-front-left')) {
        return [
            {
                x1: dispBase.minX,
                y1: dispBase.minY + dispBase.height * 0.28,
                x2: dispBase.maxX,
                y2: dispBase.minY + dispBase.height * 0.28,
                valueMm: dispBase.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: dispBase.minX + dispBase.width * 0.72,
                y1: dispBase.minY,
                x2: dispBase.minX + dispBase.width * 0.72,
                y2: dispBase.maxY,
                valueMm: dispBase.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: dispBack.minX + dispBack.width * 0.5,
                y1: dispBack.minY,
                x2: dispBack.minX + dispBack.width * 0.5,
                y2: dispBack.maxY,
                valueMm: dispBack.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const bakeryBase = byId.get('base');
    const bakeryRight = byId.get('right');
    const bakeryBack = byId.get('back');
    if (bakeryBase && bakeryRight && bakeryBack && byId.has('front') && byId.has('lid')) {
        return [
            {
                x1: bakeryBase.minX,
                y1: bakeryBase.minY + bakeryBase.height * 0.90,
                x2: bakeryBase.maxX,
                y2: bakeryBase.minY + bakeryBase.height * 0.90,
                valueMm: bakeryBase.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: bakeryRight.minX + bakeryRight.width * 0.1,
                y1: bakeryRight.minY,
                x2: bakeryRight.minX + bakeryRight.width * 0.1,
                y2: bakeryRight.maxY,
                valueMm: bakeryRight.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: bakeryBack.minX + bakeryBack.width * 0.9,
                y1: bakeryBack.minY,
                x2: bakeryBack.minX + bakeryBack.width * 0.9,
                y2: bakeryBack.maxY,
                valueMm: bakeryBack.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const envelopeFace = byId.get('face');
    if (envelopeFace && byId.has('seal') && byId.has('side-left') && byId.has('side-right')) {
        return [
            {
                x1: envelopeFace.minX,
                y1: envelopeFace.minY + envelopeFace.height * 0.85,
                x2: envelopeFace.maxX,
                y2: envelopeFace.minY + envelopeFace.height * 0.85,
                valueMm: envelopeFace.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: envelopeFace.minX + envelopeFace.width * 0.75,
                y1: envelopeFace.minY,
                x2: envelopeFace.minX + envelopeFace.width * 0.75,
                y2: envelopeFace.maxY,
                valueMm: envelopeFace.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const sleeveBottom = byId.get('bottom');
    const sleeveSideRight = byId.get('side-right');
    const sleeveTop = byId.get('top');
    if (sleeveBottom && sleeveSideRight && sleeveTop && (byId.has('side-left') || byId.has('glue'))) {
        return [
            {
                x1: sleeveBottom.minX,
                y1: sleeveBottom.minY + sleeveBottom.height * 0.5,
                x2: sleeveBottom.maxX,
                y2: sleeveBottom.minY + sleeveBottom.height * 0.5,
                valueMm: sleeveBottom.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: sleeveSideRight.minX,
                y1: sleeveSideRight.minY + sleeveSideRight.height * 0.5,
                x2: sleeveSideRight.maxX,
                y2: sleeveSideRight.minY + sleeveSideRight.height * 0.5,
                valueMm: sleeveSideRight.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: sleeveTop.minX + sleeveTop.width * 0.5,
                y1: sleeveTop.minY,
                x2: sleeveTop.minX + sleeveTop.width * 0.5,
                y2: sleeveTop.maxY,
                valueMm: sleeveTop.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // Hexagon / octagon box (lib/dieline/styles/polygon.ts): sized by its side and height alone, so
    // show the side across the back wall and the height down a side wall. The lids are the largest
    // panels; the generic pick below would label their across-the-flats size twice.
    const polyBack = byId.get('wall-0');
    const polySide = byId.get('wall-2');
    if (polyBack && polySide && byId.has('top-lid') && byId.has('top-tuck')) {
        return [
            {
                x1: polyBack.minX,
                y1: polyBack.minY + polyBack.height * 0.5,
                x2: polyBack.maxX,
                y2: polyBack.minY + polyBack.height * 0.5,
                valueMm: polyBack.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                // The back wall is the one of full height (the others stop 0.5 mm short at each end).
                x1: polySide.minX + polySide.width * 0.5,
                y1: polyBack.minY,
                x2: polySide.minX + polySide.width * 0.5,
                y2: polyBack.maxY,
                valueMm: polyBack.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // Popcorn box (lib/dieline/styles/popcorn.ts): sized by its foot, and the walls widen to the top,
    // so show the foot's length and width along the bottom creases and the height down the front.
    const popFront = byId.get('front');
    const popSide = byId.get('side-right');
    if (popFront && popSide?.panel.parentId === 'front' && byId.has('bottom-back') && result.panels.some((p) => p.id === 'bottom-back-tab')) {
        const { a, b } = result.panels.find((p) => p.id === 'bottom-front')!.hinge!;
        const right = result.panels.find((p) => p.id === 'bottom-right')!.hinge!;
        const mirrored = (x: number) => (side === 'inside' ? result.overallSize.width - x : x);
        const above = Math.max(popFront.height * 0.08, result.overallSize.width * 0.022);
        const across = (h: { a: Pt; b: Pt }, value: number): DimensionSpec => {
            const y = Math.min(h.a.y, h.b.y) - above;
            return {
                x1: Math.min(mirrored(h.a.x), mirrored(h.b.x)),
                y1: y,
                x2: Math.max(mirrored(h.a.x), mirrored(h.b.x)),
                y2: y,
                valueMm: value,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            };
        };
        const length = (h: { a: Pt; b: Pt }) => Math.hypot(h.b.x - h.a.x, h.b.y - h.a.y);
        const x = popFront.minX + popFront.width * 0.5;
        return [
            across({ a, b }, length({ a, b })),
            across(right, length(right)),
            {
                x1: x,
                y1: popFront.minY,
                x2: x,
                y2: popFront.maxY - 2.2 * above,
                valueMm: popFront.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // Paper tube (lib/dieline/styles/tube.ts): the wrap around the tube, the two heights it is cut
    // into, and the caps' diameter.
    const tubeLid = byId.get('tube-lid');
    const tubeBody = byId.get('tube-base');
    const tubeCap = byId.get('lid-cap');
    if (tubeLid && tubeBody && tubeCap) {
        const across = (box: PanelBox, at: number): DimensionSpec => ({
            x1: box.minX,
            y1: box.minY + box.height * at,
            x2: box.maxX,
            y2: box.minY + box.height * at,
            valueMm: box.width,
            orientation: 'horizontal',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        const down = (box: PanelBox, at: number): DimensionSpec => ({
            x1: box.minX + box.width * at,
            y1: box.minY,
            x2: box.minX + box.width * at,
            y2: box.maxY,
            valueMm: box.height,
            orientation: 'vertical',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        return [across(tubeBody, 0.72), down(tubeLid, 0.82), down(tubeBody, 0.82), across(tubeCap, 0.5)];
    }

    const specs: DimensionSpec[] = [];
    const seenHorizontal = new Set<number>();

    const first = pool[0];
    const hasVerticalOnSame = pool.length === 1;
    specs.push({
        x1: first.minX,
        y1: first.minY + first.height * (hasVerticalOnSame ? 0.72 : 0.5),
        x2: first.maxX,
        y2: first.minY + first.height * (hasVerticalOnSame ? 0.72 : 0.5),
        valueMm: first.width,
        orientation: 'horizontal',
        color: BASIC_DIM_COLOR,
        placement: 'inside',
    });
    seenHorizontal.add(Math.round(first.width * 10));

    const secondHoriz = pool.find((p) => p.panel.id !== first.panel.id && !seenHorizontal.has(Math.round(p.width * 10)));
    if (secondHoriz) {
        specs.push({
            x1: secondHoriz.minX,
            y1: secondHoriz.minY + secondHoriz.height * 0.5,
            x2: secondHoriz.maxX,
            y2: secondHoriz.minY + secondHoriz.height * 0.5,
            valueMm: secondHoriz.width,
            orientation: 'horizontal',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        seenHorizontal.add(Math.round(secondHoriz.width * 10));
    }

    const usedHIds = new Set([first.panel.id, ...(secondHoriz ? [secondHoriz.panel.id] : [])]);
    const vertPanel = pool.find((p) => !usedHIds.has(p.panel.id)) ?? first;
    const xRatio = vertPanel.panel.id === first.panel.id ? 0.72 : 0.5;
    specs.push({
        x1: vertPanel.minX + vertPanel.width * xRatio,
        y1: vertPanel.minY,
        x2: vertPanel.minX + vertPanel.width * xRatio,
        y2: vertPanel.maxY,
        valueMm: vertPanel.height,
        orientation: 'vertical',
        color: BASIC_DIM_COLOR,
        placement: 'inside',
    });

    return specs;
}

export function buildOverallDimensionSpecs(result: DielineResult): DimensionSpec[] {
    const { width: W, height: H } = result.overallSize;
    if (W <= 0 || H <= 0) return [];
    const offset = Math.max(12, Math.max(W, H) * 0.032);
    return [
        {
            x1: 0,
            y1: H + offset,
            x2: W,
            y2: H + offset,
            valueMm: W,
            orientation: 'horizontal',
            color: OVERALL_LINE_COLOR,
            labelColor: OVERALL_TEXT_COLOR,
            placement: 'outside',
            witness: [
                [0, H + 2, 0, H + offset + 5],
                [W, H + 2, W, H + offset + 5],
            ],
        },
        {
            x1: W + offset,
            y1: 0,
            x2: W + offset,
            y2: H,
            valueMm: H,
            orientation: 'vertical',
            color: OVERALL_LINE_COLOR,
            labelColor: OVERALL_TEXT_COLOR,
            placement: 'outside',
            witness: [
                [W + 2, 0, W + offset + 5, 0],
                [W + 2, H, W + offset + 5, H],
            ],
        },
    ];
}

const LOCKED_ANNOTATION = {
    selectable: false,
    hasControls: false,
    lockMovementX: true,
    lockMovementY: true,
    objectCaching: false,
    strokeUniform: true,
    excludeFromExport: true,
    evented: false,
} as const;

export function createDimensionFabricObjects(
    specs: DimensionSpec[],
    unit: 'mm' | 'in',
    sheetSize: { width: number; height: number },
    zoom = 1,
    normalizeStrokeToZoom = false,
): FabricObject[] {
    const out: FabricObject[] = [];
    const zoomScale = normalizeStrokeToZoom ? Math.max(zoom, 0.01) : 1;
    const screenStrokeWidth = DIMENSION_STROKE_WIDTH / zoomScale;
    const witnessStrokeWidth = 1.1 / zoomScale;
    const baseFont = Math.max(6.5, Math.max(sheetSize.width, sheetSize.height) * 0.03);

    for (const s of specs) {
        const span = s.orientation === 'horizontal' ? Math.abs(s.x2 - s.x1) : Math.abs(s.y2 - s.y1);
        if (span < 6) continue;

        const fontSize = s.fontSizeMm ?? Math.max(4, Math.min(baseFont, span * 0.15));
        const isOutside = s.placement === 'outside';
        const outsideGap = fontSize * 1.15;
        const label = new FabricText(formatDimension(s.valueMm, unit), {
            ...LOCKED_ANNOTATION,
            fontSize,
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            fontWeight: '500',
            fill: s.labelColor ?? s.color,
            originX: 'center',
            originY: 'center',
            left: (s.x1 + s.x2) / 2 + (isOutside && s.orientation === 'vertical' ? outsideGap : 0),
            top: (s.y1 + s.y2) / 2 + (isOutside && s.orientation === 'horizontal' ? outsideGap : 0),
            angle: isOutside && s.orientation === 'vertical' ? -90 : 0,
        });

        const arrowLen = Math.max(3.5, Math.min(span * 0.14, baseFont * 0.52));
        const arrowHalfW = arrowLen * 0.42;

        if (s.witness) {
            for (const w of s.witness) {
                out.push(new Line(w, { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: witnessStrokeWidth }));
            }
        }

        if (s.orientation === 'horizontal') {
            const left = Math.min(s.x1, s.x2);
            const right = Math.max(s.x1, s.x2);
            const y = s.y1;
            const mid = (left + right) / 2;
            const labelExtent = Math.max(10, (label.width || fontSize * 4) + fontSize * 0.5);
            const gapHalf = labelExtent / 2;

            if (!isOutside && span > labelExtent + arrowLen * 2 + 2) {
                out.push(new Line([left + arrowLen, y, mid - gapHalf, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                const start = mid + gapHalf;
                const end = right - arrowLen;
                const gap = fontSize * 0.3;
                if (s.crossingX !== undefined && s.crossingX + gap < end) {
                    out.push(new Line([Math.max(start, s.crossingX + gap), y, end, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                } else {
                    out.push(new Line([start, y, end, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                }
            } else {
                if (span > arrowLen * 2) {
                    out.push(new Line([left + arrowLen, y, right - arrowLen, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                }
                // Span too small for the label to sit in a gap: lift it above the line so it isn't cut through.
                if (!isOutside) label.set({ top: y + (s.labelBelow ? 1 : -1) * (fontSize * 1.1 + arrowHalfW) });
            }

            out.push(
                new Path(`M ${left} ${y} L ${left + arrowLen} ${y - arrowHalfW} L ${left + arrowLen} ${y + arrowHalfW} Z`, {
                    ...LOCKED_ANNOTATION,
                    fill: s.color,
                }),
            );
            out.push(
                new Path(`M ${right} ${y} L ${right - arrowLen} ${y - arrowHalfW} L ${right - arrowLen} ${y + arrowHalfW} Z`, {
                    ...LOCKED_ANNOTATION,
                    fill: s.color,
                }),
            );
        } else {
            const top = Math.min(s.y1, s.y2);
            const bottom = Math.max(s.y1, s.y2);
            const x = s.x1;
            const mid = (top + bottom) / 2;
            const labelExtent = Math.max(8, (label.height || fontSize) + fontSize * 0.55);
            const gapHalf = labelExtent / 2;

            if (!isOutside && span > labelExtent + arrowLen * 2 + 2) {
                out.push(new Line([x, top + arrowLen, x, mid - gapHalf], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                out.push(new Line([x, mid + gapHalf, x, bottom - arrowLen], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
            } else {
                if (span > arrowLen * 2) {
                    out.push(new Line([x, top + arrowLen, x, bottom - arrowLen], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                }
                if (!isOutside) label.set({ left: x - ((label.width || fontSize * 4) / 2 + fontSize * 0.7) });
            }

            out.push(
                new Path(`M ${x} ${top} L ${x - arrowHalfW} ${top + arrowLen} L ${x + arrowHalfW} ${top + arrowLen} Z`, {
                    ...LOCKED_ANNOTATION,
                    fill: s.color,
                }),
            );
            out.push(
                new Path(`M ${x} ${bottom} L ${x - arrowHalfW} ${bottom - arrowLen} L ${x + arrowHalfW} ${bottom - arrowLen} Z`, {
                    ...LOCKED_ANNOTATION,
                    fill: s.color,
                }),
            );
        }

        out.push(label);
    }

    return out;
}
