import type { BoxParams, DielinePieceSegments, DielineResult, DielineSegment, Pt } from '../../types/design';
import { round } from '../dieline/geometry';
import { fefco0300SizeModes } from '../dieline/styles/fefco0300';
import { pieceBoxes, type PieceBox } from './pieces';

/**
 * FEFCO 0300 (Pacdora 160010) export presentation, gated to that preset.
 *
 * Measured from Pacdora downloads (E-flute 1.5, BB-flute 6, White 210g
 * 0.27; Manufacture 302 x 204 x 61): one combined sheet, design area
 * plus 200 mm wide, the design origin at (100, 38.75 + 0.140625 x
 * design width) mm from the sheet's top-left and a 110 mm bottom
 * margin, so the sheet height is design height + 148.75 + 0.140625 x
 * design width. That origin formula is exact on all four measured
 * sheets: E 872 x 336.5 -> sheet 1072 x 607.875, origin y 161.375;
 * BB 899 x 368 -> 1099 x 643.171875, origin y 165.171875; White 210g
 * with dimensions 864.8 x 347.26 -> 1064.8 x 617.6225, origin y
 * 160.3625; and the same White download repeated with the Dimensions
 * annotation off, 864.53 x 328.26 -> sheet design + 70 x origin y +
 * design + 45, origin (35, 160.324531). Dimensions off is therefore
 * an export option, not a material property (the earlier White set
 * has the arrows), so it is an option here too, defaulting on. Nested
 * Dieline > Dieline 1/2 > Cut/Crease/Bleed layers in solid 0.5 mm
 * #2028b0 / #fa0000 / #46ba00 (no Safe layer, no dashes), a Dimensions
 * layer with seven arrows (base/lid overall height and width, plus
 * H/W/L) and an info layer (title, rounded box, inside/outside/
 * manufacture/material/thickness, design area, model ID, legend).
 * PDF and AI are the same combined page with Bleed/Creasing/Cutting
 * spot colours; DXF is AC1024 with cuts/bleeds/folds layers and the
 * slot/tongue quadratics as degree-2 SPLINEs.
 *
 * The dimension arrows' bounding box is the design grown 65 mm left,
 * 35 mm right and 65 mm below (extension lines at origin x - 65 to
 * origin x - 5, overall-height line at origin x - 55, H/W line at
 * origin x - 25, overall-width line 55 mm below the design with
 * extensions to 65 mm below). The info box is x 30 to sheet width
 * - 30; its height and row step scale with design width + 240 (box
 * height (design width + 240) x 57/256 pt, row step x 9/256 pt, exact
 * on E/BB/White) and its top is 45.221457 + 9 x design width / 128
 * pt. Info column x positions are content-driven in Pacdora (the
 * long White material value pushes the middle/legend columns right),
 * so those stay at the E-measured positions. Geometry points are the
 * generator's own, unchanged: only the presentation around them is
 * Pacdora's.
 */

export const PRESENTATION_0300 = {
    originX: 100,
    /** Design origin y = originYBase + originYSlope x design width. */
    originYBase: 38.75,
    originYSlope: 0.140625,
    extraWidth: 200,
    bottomMargin: 110,
    /** Dimensions annotation off: origin x 35, sheet design + 70 wide, 45 mm bottom margin, same origin y. */
    noDimensions: { originX: 35, extraWidth: 70, bottomMargin: 45 },
    lineWidthMm: 0.5,
    colours: { cut: '#2028b0', crease: '#fa0000', bleed: '#46ba00', dimension: '#7f7f7f', dimensionText: '#191919' },
    /** Spot colour alternates read from the Pacdora PDF/AI. */
    spots: {
        Bleed: [0.69, 0, 1, 0] as [number, number, number, number],
        Creasing: [0, 0.97, 0.98, 0] as [number, number, number, number],
        Cutting: [0.94, 0.88, 0, 0] as [number, number, number, number],
    },
    modelId: '160010',
} as const;

/** Only the measured 160010 preset gets this presentation; every other box keeps its export byte for byte. */
export function isPresentation0300(result: DielineResult, params?: BoxParams | null): boolean {
    if (result.exportPresentation !== 'fefco0300' || !result.exportSegments?.length) return false;
    if (params && !(params.style === 'fefco-0300' && params.measuredPaperPreset)) return false;
    return true;
}

const STOCK_LABELS: Record<string, string> = {
    'white-210g': '210g white paperboard(0.27mm)',
    'white-250g': '250g white paperboard(0.35mm)',
    'white-300g': '300g white paperboard(0.42mm)',
    'white-350g': '350g white paperboard(0.5mm)',
    'white-400g': '400g white paperboard(0.55mm)',
    'white-custom': 'Custom white paperboard',
    'kraft-120g': '120g kraft paperboard(0.14mm)',
    'kraft-190g': '190g kraft paperboard(0.26mm)',
    'kraft-250g': '250g kraft paperboard(0.33mm)',
    'kraft-350g': '350g kraft paperboard(0.46mm)',
    'kraft-custom': 'Custom kraft paperboard',
    'art-200g': '200g art paper(0.2mm)',
    'art-350g': '350g art paper(0.32mm)',
    'art-custom': 'Custom art paper',
    'corrugated-n': 'N-flute',
    'corrugated-f': 'F-flute',
    'corrugated-e': 'E-flute',
    'corrugated-b': 'B-flute',
    'corrugated-c': 'C-flute',
    'corrugated-be': 'BE-flute',
    'corrugated-a': 'A-flute',
    'corrugated-bb': 'BB-flute',
    'corrugated-bc': 'BC-flute',
    'corrugated-ab': 'AB-flute',
    'corrugated-ac': 'AC-flute',
    'corrugated-aa': 'AA-flute',
    'corrugated-custom': 'Custom corrugated board',
};

/** Default-stock label by caliper, for exports whose params carry no stock identity. */
const THICKNESS_LABELS: Record<number, string> = {
    0.2: STOCK_LABELS['art-200g'], 0.26: STOCK_LABELS['kraft-190g'], 0.27: STOCK_LABELS['white-210g'],
    0.32: STOCK_LABELS['art-350g'], 0.35: STOCK_LABELS['white-250g'], 0.42: STOCK_LABELS['white-300g'],
    0.46: STOCK_LABELS['kraft-350g'], 0.55: STOCK_LABELS['white-400g'],
    1: 'N-flute', 1.2: 'F-flute', 1.5: 'E-flute', 3: 'B-flute', 5: 'A-flute',
    6: 'BB-flute', 7: 'BC-flute', 8: 'AB-flute',
};

export function materialLabel0300(params?: BoxParams | null): string {
    const stock = params?.measuredEditorStock;
    if (stock && STOCK_LABELS[stock]) return STOCK_LABELS[stock];
    if (stock?.startsWith('corrugated-')) return `${stock.slice('corrugated-'.length).toUpperCase()}-flute`;
    const byThickness = params ? THICKNESS_LABELS[params.thickness] : undefined;
    return byThickness ?? 'Custom board';
}

/** Trimmed number: 424, 336.5, 60.85, 0.27. */
export const trimNum = (v: number, places = 2): string => String(round(v, places));

export type DimensionArrow = {
    name: string;
    label: string;
    vertical: boolean;
    /** Dimension line position (x when vertical, y when horizontal), sheet mm. */
    at: number;
    from: number;
    to: number;
    /** Witness/extension lines: [fixed coordinate, start, end] each, sheet mm. */
    extensions: [number, number, number][];
};

export type InfoRow = { label: string; value: string };

export type Presentation0300Options = { dimensions?: boolean };

export type Presentation0300 = {
    sheet: { width: number; height: number };
    origin: Pt;
    dimensions: boolean;
    infoGeometry: InfoGeometry0300;
    design: { width: number; height: number };
    pieces: (PieceBox & { segments: DielinePieceSegments })[];
    arrows: DimensionArrow[];
    info: { left: InfoRow[]; middle: InfoRow[]; legend: ('Bleed' | 'Cut' | 'Crease')[] };
    title: string;
};

/** Fixed label gap in the dimension line, measured on the Pacdora arrows. */
export const ARROW_LABEL_GAP = 47.15;
export const ARROW_HEAD = { length: 3.5, halfWidth: 1.5 } as const;

export function presentation0300(
    result: DielineResult, params?: BoxParams | null, options?: Presentation0300Options,
): Presentation0300 {
    const design = result.overallSize;
    const dimensions = options?.dimensions ?? true;
    const frame = dimensions ? PRESENTATION_0300 : PRESENTATION_0300.noDimensions;
    const origin = {
        x: frame.originX,
        y: PRESENTATION_0300.originYBase + PRESENTATION_0300.originYSlope * design.width,
    };
    const sheet = {
        width: design.width + frame.extraWidth,
        height: origin.y + design.height + frame.bottomMargin,
    };
    const boxes = pieceBoxes(result);
    const pieces = (result.exportSegments ?? []).map((segments, i) => ({
        ...(boxes[i] ?? { name: `Piece ${i + 1}`, x: 0, y: 0, width: design.width, height: design.height }),
        segments,
    }));
    const [base, lid] = pieces;
    const modes = params ? fefco0300SizeModes(params) : null;
    const manufacture = modes?.manufacture ?? { length: 302, width: 204, depth: 61 };
    const { length: L, width: W, depth: H } = manufacture;
    const bottom = origin.y + design.height;
    const right = origin.x + design.width;
    // The base floor panel: H in from the piece edges, L x W.
    const floor = { x: origin.x + base.x + H, y: origin.y + base.y + H };
    const arrow = (
        name: string, value: number, vertical: boolean, at: number, from: number, to: number,
        extensions: [number, number, number][],
    ): DimensionArrow => ({ name, label: `${trimNum(value)} mm`, vertical, at, from, to, extensions });
    const arrows: DimensionArrow[] = !dimensions ? [] : [
        arrow('Overall height', base.height, true, origin.x - 55, origin.y + base.y, origin.y + base.y + base.height,
            [[origin.y + base.y, origin.x - 65, origin.x - 5], [origin.y + base.y + base.height, origin.x - 65, origin.x - 5]]),
        arrow('Overall height', lid.height, true, right + 25, origin.y + lid.y, origin.y + lid.y + lid.height,
            [[origin.y + lid.y, right + 5, right + 35], [origin.y + lid.y + lid.height, right + 5, right + 35]]),
        arrow('Overall width', base.width, false, bottom + 55, origin.x + base.x, origin.x + base.x + base.width,
            [[origin.x + base.x, origin.y + base.y + base.height + 5, bottom + 65],
             [origin.x + base.x + base.width, origin.y + base.y + base.height + 5, bottom + 65]]),
        arrow('Overall width', lid.width, false, bottom + 55, origin.x + lid.x, origin.x + lid.x + lid.width,
            [[origin.x + lid.x, bottom + 5, bottom + 65], [origin.x + lid.x + lid.width, bottom + 5, bottom + 65]]),
        arrow('H', H, true, origin.x - 25, floor.y, floor.y + H,
            [[floor.y, origin.x - 35, origin.x - 5], [floor.y + H, origin.x - 35, origin.x - 5]]),
        arrow('W', W, true, origin.x - 25, floor.y + H, floor.y + H + W,
            [[floor.y + H, origin.x - 35, origin.x - 5], [floor.y + H + W, origin.x - 35, origin.x - 5]]),
        arrow('L', L, false, bottom + 25, floor.x, floor.x + L,
            [[floor.x, floor.y + W + 5, bottom + 35], [floor.x + L, floor.y + W + 5, bottom + 35]]),
    ];
    const size = (s: { length: number; width: number; depth: number }) =>
        `${trimNum(s.length)}(L) × ${trimNum(s.width)}(W) × ${trimNum(s.depth)}(H) mm`;
    const info: Presentation0300['info'] = {
        left: [
            { label: 'Inside dimensions', value: modes ? size(modes.inner) : '' },
            { label: 'Outside dimensions', value: modes ? size(modes.outer) : '' },
            { label: 'Manufacture dimensions', value: size(manufacture) },
            { label: 'Material', value: materialLabel0300(params) },
            { label: 'Thickness', value: params ? `${trimNum(params.thickness)} mm` : '' },
        ],
        middle: [
            { label: 'Design area', value: `${trimNum(design.width, 1)} × ${trimNum(design.height, 1)} mm` },
            { label: 'Model ID', value: PRESENTATION_0300.modelId },
        ],
        legend: ['Bleed', 'Cut', 'Crease'],
    };
    const title = `FEFCO_0300_full_telescope_side_slotted_box_(FTSSC)_${trimNum(L)}×${trimNum(W)}×${trimNum(H)}_mm`;
    return { sheet, origin, dimensions, infoGeometry: infoGeometry0300(design.width), design, pieces, arrows, info, title };
}

/** Segment chain as an SVG path, translated by (dx, dy). */
export function segmentsToSvgPath(segments: DielineSegment[], dx = 0, dy = 0, close = false): string {
    if (!segments.length) return '';
    const n = (v: number) => String(round(v, 4));
    const parts = [`M${n(segments[0].a.x + dx)} ${n(segments[0].a.y + dy)}`];
    for (const seg of segments) {
        if (seg.kind === 'quad') {
            parts.push(`Q${n(seg.c.x + dx)} ${n(seg.c.y + dy)} ${n(seg.b.x + dx)} ${n(seg.b.y + dy)}`);
        } else {
            parts.push(`L${n(seg.b.x + dx)} ${n(seg.b.y + dy)}`);
        }
    }
    if (close) parts.push('Z');
    return parts.join('');
}

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => String(round(v, 4));

/** Info block geometry in sheet mm, measured on the E-flute sheet (design width 872). */
export const INFO_0300 = {
    titleX: 31.2, titleBaseline: 28.5, titleSize: 10,
    rectX: 30, rectY: 37.59, rectHeight: 87.37, rectRadius: 5.29, rectStroke: 0.265,
    rowBaseline: 53.67, rowStep: 13.79, textSize: 6.7,
    labelX: 44.4, valueX: 138.3, middleLabelX: 255.5, middleValueX: 304,
    legendLabelX: 379.7, legendLineX: 411.4, legendLineEnd: 443.6, legendLineWidth: 1.32,
    legendLineOffset: 3.23,
} as const;

export type InfoGeometry0300 = { [K in keyof typeof INFO_0300]: number };

/**
 * Info geometry at another design width. Pacdora scales the block
 * with design width + 240: box height (width + 240) x 57/256 pt and
 * row step (width + 240) x 9/256 pt are exact on the E (872), BB
 * (899) and White 210g (864.53) downloads, as is the box top
 * 45.221457 + 9 x width / 128 pt. Text sizes and baselines scale by
 * (width + 240) / 1112 from the E measurements; the box radius
 * (15 pt), box stroke (0.75 pt) and legend stroke (3.75 pt) are
 * constant in pt on all three. Column x positions are content-driven
 * in Pacdora and stay at the E positions.
 */
export function infoGeometry0300(designWidth: number): InfoGeometry0300 {
    const mmPerPt = 25.4 / 72;
    const scale = (designWidth + 240) / 1112;
    return {
        ...INFO_0300,
        titleBaseline: INFO_0300.titleBaseline * scale,
        titleSize: INFO_0300.titleSize * scale,
        rectY: (45.221457 + 9 * designWidth / 128) * mmPerPt,
        rectHeight: (designWidth + 240) * 57 / 256 * mmPerPt,
        rowBaseline: INFO_0300.rowBaseline * scale,
        rowStep: (designWidth + 240) * 9 / 256 * mmPerPt,
        textSize: INFO_0300.textSize * scale,
        legendLineEnd: INFO_0300.legendLineX + (designWidth + 240) * 21 / 256 * mmPerPt,
        legendLineOffset: INFO_0300.legendLineOffset * scale,
    };
}

export const DIMENSION_TEXT_SIZE = 7.12;

function svgArrow(a: DimensionArrow): string {
    const { dimension, dimensionText } = PRESENTATION_0300.colours;
    const mid = (a.from + a.to) / 2;
    const gapFrom = mid - ARROW_LABEL_GAP / 2;
    const gapTo = mid + ARROW_LABEL_GAP / 2;
    const line = (x1: number, y1: number, x2: number, y2: number) =>
        `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${dimension}" stroke-width="${PRESENTATION_0300.lineWidthMm}" fill="none"/>`;
    const head = (tip: number, dir: 1 | -1) => {
        const { length, halfWidth } = ARROW_HEAD;
        const pts = a.vertical
            ? `${n(a.at - halfWidth)} ${n(tip + dir * length)} ${n(a.at)} ${n(tip)} ${n(a.at + halfWidth)} ${n(tip + dir * length)}`
            : `${n(tip + dir * length)} ${n(a.at - halfWidth)} ${n(tip)} ${n(a.at)} ${n(tip + dir * length)} ${n(a.at + halfWidth)}`;
        return `<path d="M${pts}Z" fill="${dimension}"/>`;
    };
    const seg = (from: number, to: number) => (a.vertical ? line(a.at, from, a.at, to) : line(from, a.at, to, a.at));
    const extensions = a.extensions.map(([fixed, start, end]) =>
        a.vertical ? line(start, fixed, end, fixed) : line(fixed, start, fixed, end)).join('');
    const text = a.vertical
        ? `<text x="${n(a.at)}" y="${n(mid)}" transform="rotate(-90 ${n(a.at)} ${n(mid)})" text-anchor="middle" dominant-baseline="central" fill="${dimensionText}" font-family="Helvetica, Arial, sans-serif" font-size="${DIMENSION_TEXT_SIZE}">${esc(a.label)}</text>`
        : `<text x="${n(mid)}" y="${n(a.at)}" text-anchor="middle" dominant-baseline="central" fill="${dimensionText}" font-family="Helvetica, Arial, sans-serif" font-size="${DIMENSION_TEXT_SIZE}">${esc(a.label)}</text>`;
    return `    <g data-group-name="${esc(a.name)}">${extensions}${seg(a.from, gapFrom)}${head(a.from, 1)}${seg(gapTo, a.to)}${head(a.to, -1)}${text}</g>`;
}

function svgInfo(p: Presentation0300): string {
    const I = p.infoGeometry;
    const text = (value: string, x: number, y: number, size: number = I.textSize) =>
        `<text x="${n(x)}" y="${n(y)}" fill="#000000" font-family="Helvetica, Arial, sans-serif" font-size="${size}">${esc(value)}</text>`;
    const rows = p.info.left.map((row, i) => {
        const y = I.rowBaseline + i * I.rowStep;
        return `    <g data-group-name="${esc(row.label)}">${text(row.label, I.labelX, y)}${text(row.value, I.valueX, y)}</g>`;
    });
    const middle = p.info.middle.map((row, i) => {
        const y = I.rowBaseline + i * I.rowStep;
        return `    <g data-group-name="${esc(row.label)}">${text(row.label, I.middleLabelX, y)}${text(row.value, I.middleValueX, y)}</g>`;
    });
    const legendColour = { Bleed: PRESENTATION_0300.colours.bleed, Cut: PRESENTATION_0300.colours.cut, Crease: PRESENTATION_0300.colours.crease };
    const legend = p.info.legend.map((name, i) => {
        const y = I.rowBaseline + i * I.rowStep;
        return `    <g data-group-name="info - ${name}">${text(name, I.legendLabelX, y)}<line x1="${n(I.legendLineX)}" y1="${n(y - I.legendLineOffset)}" x2="${n(I.legendLineEnd)}" y2="${n(y - I.legendLineOffset)}" stroke="${legendColour[name]}" stroke-width="${I.legendLineWidth}"/></g>`;
    });
    return [
        `  <g id="info" data-layer-name="info" i:layer="yes">`,
        `    <g data-group-name="Dieline information">${text('Dieline information', I.titleX, I.titleBaseline, I.titleSize)}<rect x="${I.rectX}" y="${I.rectY}" rx="${I.rectRadius}" ry="${I.rectRadius}" width="${n(p.sheet.width - 2 * I.rectX)}" height="${I.rectHeight}" stroke="#000000" fill="none" stroke-width="${I.rectStroke}"/></g>`,
        ...rows, ...middle, ...legend,
        '  </g>',
    ].join('\n');
}

/** The combined 160010 SVG sheet: nested Dieline layers, Dimensions, info. */
export function presentation0300Svg(
    result: DielineResult, params?: BoxParams | null, options?: Presentation0300Options,
): string {
    const p = presentation0300(result, params, options);
    const { colours, lineWidthMm } = PRESENTATION_0300;
    const piece = (pieceBox: Presentation0300['pieces'][number], index: number) => {
        const layer = (name: 'Cut' | 'Crease' | 'Bleed', body: string) =>
            `      <g id="Dieline-${index + 1}-${name}" data-layer-name="${name}" data-group-name="${name}" fill="none" stroke-width="${lineWidthMm}">${body}</g>`;
        const cut = `<path id="cut-component-${index + 1}-0" d="${segmentsToSvgPath(pieceBox.segments.cut, p.origin.x, p.origin.y, true)}" stroke="${colours.cut}"/>`;
        const crease = `<g id="Dieline-${index + 1}-Crease-lines" data-group-name="Crease lines">${pieceBox.segments.crease.map((seg, i) =>
            `<path id="fold-${index + 1}-${i}" d="${segmentsToSvgPath([seg], p.origin.x, p.origin.y)}" stroke="${colours.crease}"/>`).join('')}</g>`;
        const bleed = `<path id="bleed-component-${index + 1}-0" d="${segmentsToSvgPath(pieceBox.segments.bleed, p.origin.x, p.origin.y, true)}" stroke="${colours.bleed}"/>`;
        return [
            `    <g id="Dieline-${index + 1}" data-group-name="Dieline ${index + 1}">`,
            layer('Cut', cut),
            layer('Crease', crease),
            layer('Bleed', bleed),
            '    </g>',
        ].join('\n');
    };
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:i="http://ns.adobe.com/AdobeIllustrator/10.0/" width="${n(p.sheet.width)}mm" height="${n(p.sheet.height)}mm" viewBox="0 0 ${n(p.sheet.width)} ${n(p.sheet.height)}">`,
        `  <title>${esc(p.title)}</title>`,
        '  <g id="Dieline" data-layer-name="Dieline" i:layer="yes" i:dimmedPercent="50">',
        ...p.pieces.map(piece),
        '  </g>',
        ...(p.dimensions ? [
            '  <g id="Dimensions" data-layer-name="Dimensions" i:layer="yes">',
            ...p.arrows.map(svgArrow),
            '  </g>',
        ] : []),
        svgInfo(p),
        '</svg>',
        '',
    ].join('\n');
}

/**
 * DXF entities for the 160010 sheet, in Pacdora's order (cut lines,
 * cut splines, bleed lines, bleed splines, folds) and placement: the
 * design's bottom-left at (30, 65) mm, y up, no annotations.
 */
export function presentation0300DxfEntities(result: DielineResult): string {
    const design = result.overallSize;
    const X = (x: number) => 30 + x;
    const Y = (y: number) => 65 + design.height - y;
    const value = (code: number, data: string | number) => `${code}\n${data}\n`;
    const num = (v: number) => String(round(v, 6));
    const line = (layer: string, a: Pt, b: Pt) =>
        value(0, 'LINE') + value(8, layer)
        + value(10, num(X(a.x))) + value(20, num(Y(a.y))) + value(30, 0)
        + value(11, num(X(b.x))) + value(21, num(Y(b.y))) + value(31, 0);
    const spline = (layer: string, seg: Extract<DielineSegment, { kind: 'quad' }>) =>
        value(0, 'SPLINE') + value(8, layer)
        + value(70, 0) + value(71, 2) + value(72, 6) + value(73, 3) + value(74, 0)
        + [0, 0, 0, 1, 1, 1].map((knot) => value(40, knot)).join('')
        + [seg.a, seg.c, seg.b].map((pt) =>
            value(10, num(X(pt.x))) + value(20, num(Y(pt.y))) + value(30, 0)).join('');
    const chains = (pick: (piece: DielinePieceSegments) => DielineSegment[]) =>
        (result.exportSegments ?? []).flatMap(pick);
    const entities: string[] = [];
    for (const layer of ['cuts', 'bleeds'] as const) {
        const segments = chains((piece) => (layer === 'cuts' ? piece.cut : piece.bleed));
        for (const seg of segments) if (seg.kind === 'line') entities.push(line(layer, seg.a, seg.b));
        for (const seg of segments) if (seg.kind === 'quad') entities.push(spline(layer, seg));
    }
    for (const seg of chains((piece) => piece.crease)) {
        if (seg.kind === 'line') entities.push(line('folds', seg.a, seg.b));
    }
    const layerTable = (name: string, colour: number) =>
        value(0, 'LAYER') + value(2, name) + value(70, 0) + value(62, colour) + value(6, 'Continuous');
    return [
        value(0, 'SECTION') + value(2, 'HEADER')
            + value(9, '$ACADVER') + value(1, 'AC1024')
            + value(9, '$INSUNITS') + value(70, 4)
            + value(9, '$MEASUREMENT') + value(70, 1)
            + value(0, 'ENDSEC'),
        value(0, 'SECTION') + value(2, 'TABLES')
            + value(0, 'TABLE') + value(2, 'LAYER') + value(70, 3)
            + layerTable('cuts', 5) + layerTable('bleeds', 3) + layerTable('folds', 1)
            + value(0, 'ENDTAB') + value(0, 'ENDSEC'),
        value(0, 'SECTION') + value(2, 'ENTITIES') + entities.join('') + value(0, 'ENDSEC'),
        value(0, 'EOF'),
    ].join('');
}
