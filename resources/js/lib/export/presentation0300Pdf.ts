import {
    closePath,
    degrees,
    fill,
    lineTo,
    moveTo,
    PDFOperatorNames as Ops,
    PDFDict,
    PDFDocument,
    PDFName,
    PDFNumber,
    PDFOperator,
    PDFString,
    popGraphicsState,
    pushGraphicsState,
    rgb,
    setFillingColor,
    setLineWidth,
    setStrokingColor,
    StandardFonts,
    stroke,
    type PDFPage,
    type PDFRef,
} from 'pdf-lib';
import type { BoxParams, DielineResult, DielineSegment, Pt } from '../../types/design';
import {
    ARROW_HEAD,
    ARROW_LABEL_GAP,
    DIMENSION_TEXT_SIZE,
    PRESENTATION_0300,
    presentation0300,
    type Presentation0300,
    type Presentation0300Options,
} from './presentation0300';

/**
 * The FEFCO 0300 combined sheet as a PDF page: the same page for the
 * PDF and AI exports, as in Pacdora (their .ai and .pdf downloads are
 * byte-identical). One true-size page, Media/Trim/Bleed box all the
 * sheet, nested optional-content layers info / Dimensions / Dieline
 * (Bleed, Crease, Cut), Bleed/Creasing/Cutting spot colours with the
 * measured CMYK alternates, overprint on, solid 0.5 mm lines, seven
 * dimension arrows and the info block. Text is live Helvetica where
 * Pacdora outlines it; positions and sizes are the measured ones.
 */

const PT_PER_MM = 72 / 25.4;

type SpotName = keyof typeof PRESENTATION_0300.spots;

function separation(doc: PDFDocument, name: SpotName): PDFRef {
    const tint = doc.context.register(doc.context.obj({
        FunctionType: 2, Domain: [0, 1], Range: [0, 1, 0, 1, 0, 1, 0, 1],
        C0: [0, 0, 0, 0], C1: [...PRESENTATION_0300.spots[name]], N: 1,
    }));
    return doc.context.register(doc.context.obj([PDFName.of('Separation'), PDFName.of(name), PDFName.of('DeviceCMYK'), tint]));
}

function resourceDict(doc: PDFDocument, page: PDFPage, key: string): PDFDict {
    const { Resources } = page.node.normalizedEntries();
    const existing = Resources.lookupMaybe(PDFName.of(key), PDFDict);
    if (existing) return existing;
    const dict = doc.context.obj({});
    Resources.set(PDFName.of(key), dict);
    return dict;
}

type OperatorArg = NonNullable<Parameters<typeof PDFOperator.of>[1]>[number];
const op = (name: Ops, ...args: OperatorArg[]) => PDFOperator.of(name, args);

const hex = (value: string) => rgb(
    parseInt(value.slice(1, 3), 16) / 255,
    parseInt(value.slice(3, 5), 16) / 255,
    parseInt(value.slice(5, 7), 16) / 255,
);

export async function presentation0300Pdf(
    result: DielineResult, params?: BoxParams | null, options?: Presentation0300Options,
): Promise<Uint8Array> {
    const p: Presentation0300 = presentation0300(result, params, options);
    const doc = await PDFDocument.create();
    doc.setTitle(p.title);
    doc.setCreator('Dieline Studio');
    doc.setProducer('Dieline Studio (pdf-lib)');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const k = PT_PER_MM;
    const pageW = p.sheet.width * k;
    const pageH = p.sheet.height * k;
    const page = doc.addPage([pageW, pageH]);
    page.setMediaBox(0, 0, pageW, pageH);
    page.setTrimBox(0, 0, pageW, pageH);
    page.setBleedBox(0, 0, pageW, pageH);

    const layer = (name: string, group?: string, type?: string) => doc.context.register(doc.context.obj({
        Type: 'OCG',
        Name: PDFString.of(name),
        Intent: [PDFName.of('View'), PDFName.of('Design')],
        ...(group ? {
            GTS_Metadata: {
                GTS_ProcStepsGroup: PDFName.of(group),
                ...(type ? { GTS_ProcStepsType: PDFName.of(type) } : {}),
            },
        } : {}),
    }));
    const layers = {
        info: layer('info', 'Legend'),
        // No Dimensions layer at all when the annotation is off, as in
        // the Pacdora White 210g download without dimension arrows.
        ...(p.dimensions ? { Dimensions: layer('Dimensions', 'Dimensions') } : {}),
        Dieline: layer('Dieline'),
        Bleed: layer('Bleed', 'Structural', 'Bleed'),
        Crease: layer('Crease', 'Structural', 'Creasing'),
        Cut: layer('Cut', 'Structural', 'Cutting'),
    };
    const all = Object.values(layers);
    doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({
        OCGs: all,
        D: {
            BaseState: PDFName.of('ON'),
            Order: [layers.info, ...(p.dimensions ? [layers.Dimensions!] : []), layers.Dieline, [layers.Bleed, layers.Crease, layers.Cut]],
            ON: all,
        },
    }));

    const colorSpaces = resourceDict(doc, page, 'ColorSpace');
    (Object.keys(PRESENTATION_0300.spots) as SpotName[]).forEach((name) =>
        colorSpaces.set(PDFName.of(name), separation(doc, name)));
    const properties = resourceDict(doc, page, 'Properties');
    for (const [name, ref] of Object.entries(layers)) properties.set(PDFName.of(name), ref);
    const extGState = resourceDict(doc, page, 'ExtGState');
    extGState.set(PDFName.of('GSOverprint'), doc.context.register(doc.context.obj({
        Type: 'ExtGState', OP: true, op: true,
    })));
    page.pushOperators(op(Ops.SetGraphicsStateParams, PDFName.of('GSOverprint')));

    // Sheet mm (origin top-left, y down) to page pt (origin bottom-left).
    const X = (x: number) => x * k;
    const Y = (y: number) => pageH - y * k;
    const begin = (...names: (keyof typeof layers)[]) =>
        page.pushOperators(...names.map((name) => op(Ops.BeginMarkedContentSequence, PDFName.of('OC'), PDFName.of(name))));
    const end = (count = 1) => page.pushOperators(...Array.from({ length: count }, () => op(Ops.EndMarkedContent)));

    const strokeSegments = (segments: DielineSegment[], spot: SpotName, dx: number, dy: number, close: boolean) => {
        if (!segments.length) return;
        const ops = [
            pushGraphicsState(),
            op(Ops.StrokingColorspace, PDFName.of(spot)),
            op(Ops.StrokingColorN, PDFNumber.of(1)),
            setLineWidth(PRESENTATION_0300.lineWidthMm * k),
            op(Ops.SetLineCapStyle, PDFNumber.of(0)),
            op(Ops.SetLineJoinStyle, PDFNumber.of(0)),
        ];
        const at = (pt: Pt) => ({ x: X(pt.x + dx), y: Y(pt.y + dy) });
        const start = at(segments[0].a);
        ops.push(moveTo(start.x, start.y));
        for (const seg of segments) {
            const b = at(seg.b);
            if (seg.kind === 'quad') {
                // Quadratic to cubic, exact: controls at 2/3 towards c.
                const a = at(seg.a);
                const c = at(seg.c);
                ops.push(op(Ops.AppendBezierCurve,
                    PDFNumber.of(a.x + 2 * (c.x - a.x) / 3), PDFNumber.of(a.y + 2 * (c.y - a.y) / 3),
                    PDFNumber.of(b.x + 2 * (c.x - b.x) / 3), PDFNumber.of(b.y + 2 * (c.y - b.y) / 3),
                    PDFNumber.of(b.x), PDFNumber.of(b.y)));
            } else {
                ops.push(lineTo(b.x, b.y));
            }
        }
        if (close) ops.push(closePath());
        ops.push(stroke(), popGraphicsState());
        page.pushOperators(...ops);
    };

    for (const piece of p.pieces) {
        begin('Dieline', 'Bleed');
        strokeSegments(piece.segments.bleed, 'Bleed', p.origin.x, p.origin.y, true);
        end(2);
        begin('Dieline', 'Crease');
        for (const seg of piece.segments.crease) strokeSegments([seg], 'Creasing', p.origin.x, p.origin.y, false);
        end(2);
        begin('Dieline', 'Cut');
        strokeSegments(piece.segments.cut, 'Cutting', p.origin.x, p.origin.y, true);
        end(2);
    }

    if (p.dimensions) begin('Dimensions');
    const dimensionInk = hex(PRESENTATION_0300.colours.dimension);
    const dimensionTextInk = hex(PRESENTATION_0300.colours.dimensionText);
    const dimLine = (x1: number, y1: number, x2: number, y2: number) =>
        page.drawLine({ start: { x: X(x1), y: Y(y1) }, end: { x: X(x2), y: Y(y2) }, thickness: PRESENTATION_0300.lineWidthMm * k, color: dimensionInk });
    for (const a of p.arrows) {
        const mid = (a.from + a.to) / 2;
        const gapFrom = mid - ARROW_LABEL_GAP / 2;
        const gapTo = mid + ARROW_LABEL_GAP / 2;
        for (const [fixed, start, endAt] of a.extensions) {
            if (a.vertical) dimLine(start, fixed, endAt, fixed);
            else dimLine(fixed, start, fixed, endAt);
        }
        const seg = (from: number, to: number) => (a.vertical ? dimLine(a.at, from, a.at, to) : dimLine(from, a.at, to, a.at));
        seg(a.from, gapFrom);
        seg(gapTo, a.to);
        const head = (tip: number, dir: 1 | -1) => {
            const { length, halfWidth } = ARROW_HEAD;
            const pts = a.vertical
                ? [{ x: a.at - halfWidth, y: tip + dir * length }, { x: a.at, y: tip }, { x: a.at + halfWidth, y: tip + dir * length }]
                : [{ x: tip + dir * length, y: a.at - halfWidth }, { x: tip, y: a.at }, { x: tip + dir * length, y: a.at + halfWidth }];
            page.pushOperators(
                pushGraphicsState(), setFillingColor(dimensionInk),
                moveTo(X(pts[0].x), Y(pts[0].y)), lineTo(X(pts[1].x), Y(pts[1].y)), lineTo(X(pts[2].x), Y(pts[2].y)),
                closePath(), fill(), popGraphicsState(),
            );
        };
        head(a.from, 1);
        head(a.to, -1);
        const size = DIMENSION_TEXT_SIZE * k;
        const width = font.widthOfTextAtSize(a.label, size);
        if (a.vertical) {
            page.drawText(a.label, {
                x: X(a.at), y: Y(mid) - width / 2, size, font, color: dimensionTextInk, rotate: degrees(90),
            });
        } else {
            page.drawText(a.label, {
                x: X(mid) - width / 2, y: Y(a.at) - size * 0.35, size, font, color: dimensionTextInk,
            });
        }
    }
    if (p.dimensions) end();

    begin('info');
    const I = p.infoGeometry;
    const black = rgb(0, 0, 0);
    const text = (value: string, x: number, baselineY: number, sizeMm: number = I.textSize) => {
        if (!value) return;
        page.drawText(value, { x: X(x), y: Y(baselineY), size: sizeMm * k, font, color: black });
    };
    text('Dieline information', I.titleX, I.titleBaseline, I.titleSize);
    // Rounded info box, as drawn (rx 15 pt).
    {
        const x0 = I.rectX, x1 = p.sheet.width - I.rectX, y0 = I.rectY, y1 = I.rectY + I.rectHeight, r = I.rectRadius;
        const curve = (a: Pt, c: Pt, b: Pt) => op(Ops.AppendBezierCurve,
            PDFNumber.of(X(a.x + 2 * (c.x - a.x) / 3)), PDFNumber.of(Y(a.y + 2 * (c.y - a.y) / 3)),
            PDFNumber.of(X(b.x + 2 * (c.x - b.x) / 3)), PDFNumber.of(Y(b.y + 2 * (c.y - b.y) / 3)),
            PDFNumber.of(X(b.x)), PDFNumber.of(Y(b.y)));
        page.pushOperators(
            pushGraphicsState(), setStrokingColor(black), setLineWidth(I.rectStroke * k),
            moveTo(X(x0 + r), Y(y0)), lineTo(X(x1 - r), Y(y0)),
            curve({ x: x1 - r, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y0 + r }),
            lineTo(X(x1), Y(y1 - r)),
            curve({ x: x1, y: y1 - r }, { x: x1, y: y1 }, { x: x1 - r, y: y1 }),
            lineTo(X(x0 + r), Y(y1)),
            curve({ x: x0 + r, y: y1 }, { x: x0, y: y1 }, { x: x0, y: y1 - r }),
            lineTo(X(x0), Y(y0 + r)),
            curve({ x: x0, y: y0 + r }, { x: x0, y: y0 }, { x: x0 + r, y: y0 }),
            closePath(), stroke(), popGraphicsState(),
        );
    }
    p.info.left.forEach((row, i) => {
        const y = I.rowBaseline + i * I.rowStep;
        text(row.label, I.labelX, y);
        text(row.value, I.valueX, y);
    });
    p.info.middle.forEach((row, i) => {
        const y = I.rowBaseline + i * I.rowStep;
        text(row.label, I.middleLabelX, y);
        text(row.value, I.middleValueX, y);
    });
    const legendColour = {
        Bleed: hex(PRESENTATION_0300.colours.bleed),
        Cut: hex(PRESENTATION_0300.colours.cut),
        Crease: hex(PRESENTATION_0300.colours.crease),
    };
    p.info.legend.forEach((name, i) => {
        const y = I.rowBaseline + i * I.rowStep;
        text(name, I.legendLabelX, y);
        page.drawLine({
            start: { x: X(I.legendLineX), y: Y(y - I.legendLineOffset) },
            end: { x: X(I.legendLineEnd), y: Y(y - I.legendLineOffset) },
            thickness: I.legendLineWidth * k, color: legendColour[name],
        });
    });
    end();

    return doc.save({ useObjectStreams: false });
}
