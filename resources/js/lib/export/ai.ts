import {
    closePath,
    degrees,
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
    setDashPattern,
    setLineWidth,
    setStrokingColor,
    StandardFonts,
    stroke,
    type PDFPage,
    type PDFRef,
} from 'pdf-lib';
import type { BoxParams, DielineResult } from '../../types/design';
import { boardThickness } from '../dieline/boxKind';
import { isCreaseSized, magnetic361011SizeModes } from '../dieline/size';
import { fefco0427EffectiveParams } from '../dieline/mailerFlaps';
import { formatMeasuredDimension, toMm } from '../dieline/geometry';
import { svgPathToPolylines } from '../dieline/svgPath';
import { resolveDimensions } from './dimensions';
import { pieceBoxes } from './pieces';
import { isPresentation0300 } from './presentation0300';
import { presentation0300Pdf } from './presentation0300Pdf';

/**
 * Illustrator (.ai) dieline, PDF-compatible: modern .ai files are PDF
 * documents, and Illustrator opens this one with its optional-content
 * groups as layers. One true-size (1:1) page, the same sheet the SVG
 * export draws, on named layers so prepress can hide or lock each:
 *
 *   Bleed       - the result's bleed outside the cut (5 mm on FEFCO 0300),
 *                 where artwork must extend; the BleedBox matches it
 *   Safe        - keep text and logos inside
 *   Crease      - fold lines (dashed, spot colour "Crease")
 *   Cut         - knife line (solid, spot colour "Cut")
 *   Dimensions  - overall size, per-piece names/sizes, box size label
 *
 * Geometry is millimetres converted at 72/25.4 pt per mm; the TrimBox
 * is the sheet itself, so the die measures true size in Illustrator.
 */

export type AiExportOptions = {
    /** Shown as the box size label and in the document title. */
    params?: BoxParams;
    title?: string;
    /**
     * Overall sheet width/height arrows. Set false for combined sheets of
     * loose pieces (Flip Top Magnetic), as in the SVG export; the box
     * size label and piece names still show.
     */
    overallDimensions?: boolean;
    /** Whole Dimensions layer on/off (see dimensions.ts); undefined = on. */
    dimensions?: boolean;
};

/** Room around the sheet for the dimension lines, in mm (as the SVG). */
const MARGIN_MM = 18;
const PT_PER_MM = 72 / 25.4;
/** Hairline prepress expects for cut / crease (0.25 pt, as the PDF). */
const LINE_PT = 0.25;
const TEXT_MM = 3.2;

type Spot = { name: string; cmyk: [number, number, number, number] };
const CUT: Spot = { name: 'Cut', cmyk: [0, 1, 0, 0] };
const CREASE: Spot = { name: 'Crease', cmyk: [1, 0, 0, 0] };

/** A Separation colour space for a spot colour (tint 1 = the CMYK fallback for proofs). */
function separation(doc: PDFDocument, spot: Spot): PDFRef {
    const tint = doc.context.register(doc.context.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: spot.cmyk, N: 1 }));
    return doc.context.register(doc.context.obj([PDFName.of('Separation'), PDFName.of(spot.name), PDFName.of('DeviceCMYK'), tint]));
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

/** The box size label, worded exactly as the SVG export words it. */
function boxSizeLabel(p: BoxParams): string {
    p = fefco0427EffectiveParams(p); // 0427 Inner: label derived Manufacture (see svg.ts)
    const unit = p.unit ?? 'mm';
    // Pacdora 361011 stores inside 180 x 100 x 40.15 at 2 mm board; its
    // Manufacture size is 184 x 104 x 42.15. Show Manufacture (see svg.ts).
    const magnetic361011 = p.style === 'rigid-magnetic' && p.rigidCoreProfile === 361011;
    const manufacture = magnetic361011 ? magnetic361011SizeModes(p).manufacture : null;
    const size = (manufacture ? [manufacture.length, manufacture.width, manufacture.depth]
        : [p.length, p.width, p.depth].map((v) => toMm(v, p.unit)))
        .map((v) => formatMeasuredDimension(v, unit).replace(/ (mm|in)$/, ''));
    const manufactureEntered = magnetic361011 || p.drawer128020 || p.options?.cosmeticsJar || isCreaseSized(p) || p.style === 'gift-box-with-window'
        || (p.style === 'fefco-0300' && p.measuredPaperPreset)
        || (p.style === 'fefco-0217' && p.measuredPaperPreset);
    // Drawer 128020 reinterprets the entered size per mode (see svg.ts).
    const enteredLabel = p.drawer128020
        ? (p.drawer128020SizeMode === 'inside' ? 'Inside' : p.drawer128020SizeMode === 'outer' ? 'Outer' : 'Manufacture')
        : (manufactureEntered ? 'Manufacture' : 'Inside');
    return `${enteredLabel} L ${size[0]} × W ${size[1]} × H ${size[2]} ${unit} · T ${formatMeasuredDimension(toMm(boardThickness(p), p.unit), unit)}`;
}

export async function dielineToAi(result: DielineResult, options: AiExportOptions = {}): Promise<Uint8Array> {
    // FEFCO 0300 (160010): the combined Pacdora sheet, same page as its PDF.
    if (isPresentation0300(result, options.params) && options.overallDimensions !== false) {
        return presentation0300Pdf(result, options.params, { dimensions: options.dimensions });
    }
    const doc = await PDFDocument.create();
    doc.setTitle(options.title ?? (options.params ? `${options.params.style} dieline` : 'Dieline'));
    doc.setCreator('Dieline Studio');
    doc.setProducer('Dieline Studio (pdf-lib)');
    const font = await doc.embedFont(StandardFonts.Helvetica);

    const { width: W, height: H } = result.overallSize;
    const m = MARGIN_MM;
    const k = PT_PER_MM;
    const pageW = (W + 2 * m) * k;
    const pageH = (H + 2 * m) * k;
    const page = doc.addPage([pageW, pageH]);
    page.setTrimBox(m * k, m * k, W * k, H * k);
    const bleed = result.bleed ?? 3;
    page.setBleedBox((m - bleed) * k, (m - bleed) * k, (W + 2 * bleed) * k, (H + 2 * bleed) * k);

    const layer = (name: string) => doc.context.register(doc.context.obj({ Type: 'OCG', Name: PDFString.of(name) }));
    // Bottom to top, cut last so the knife line stays visible (as the SVG).
    // No Dimensions layer at all when dims are off (0300 precedent).
    const layers = { Bleed: layer('Bleed'), Safe: layer('Safe'), Crease: layer('Crease'), Cut: layer('Cut'), ...(resolveDimensions(options) ? { Dimensions: layer('Dimensions') } : {}) };
    const all = Object.values(layers);
    doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({ OCGs: all, D: { Order: all, ON: all } }));

    const colorSpaces = resourceDict(doc, page, 'ColorSpace');
    colorSpaces.set(PDFName.of('Cut'), separation(doc, CUT));
    colorSpaces.set(PDFName.of('Crease'), separation(doc, CREASE));
    const properties = resourceDict(doc, page, 'Properties');
    for (const [name, ref] of Object.entries(layers)) properties.set(PDFName.of(name), ref);

    // Sheet mm (origin top-left, y down) to page pt (origin bottom-left).
    const X = (x: number) => (m + x) * k;
    const Y = (y: number) => pageH - (m + y) * k;
    const begin = (name: keyof typeof layers) => page.pushOperators(op(Ops.BeginMarkedContentSequence, PDFName.of('OC'), PDFName.of(name)));
    const end = () => page.pushOperators(op(Ops.EndMarkedContent));

    const strokePaths = (paths: string[], paint: () => ReturnType<typeof pushGraphicsState>[], dashMm: number[]) => {
        const ops = [pushGraphicsState(), ...paint(), setLineWidth(LINE_PT)];
        if (dashMm.length) ops.push(setDashPattern(dashMm.map((d) => d * k), 0));
        for (const d of paths) {
            for (const line of svgPathToPolylines(d)) {
                if (!line.pts.length) continue;
                ops.push(moveTo(X(line.pts[0].x), Y(line.pts[0].y)));
                for (const p of line.pts.slice(1)) ops.push(lineTo(X(p.x), Y(p.y)));
                if (line.closed) ops.push(closePath());
            }
        }
        ops.push(stroke(), popGraphicsState());
        page.pushOperators(...ops);
    };
    const spotPaint = (name: string) => () => [
        op(Ops.StrokingColorspace, PDFName.of(name)),
        op(Ops.StrokingColorN, PDFNumber.of(1)),
    ];
    const rgbPaint = (hex: [number, number, number]) => () => [setStrokingColor(rgb(hex[0] / 255, hex[1] / 255, hex[2] / 255))];

    begin('Bleed');
    strokePaths([result.bleedPath], rgbPaint([0x38, 0xbd, 0xf8]), [2, 1.5]);
    end();
    begin('Safe');
    strokePaths([result.safePath], rgbPaint([0x22, 0xc5, 0x5e]), [1, 1.5]);
    end();
    begin('Crease');
    strokePaths(result.creasePaths, spotPaint('Crease'), [3, 2]);
    strokePaths(result.solidCreasePaths ?? [], spotPaint('Crease'), []);
    end();
    begin('Cut');
    strokePaths([result.cutPath], spotPaint('Cut'), []);
    end();

    if (resolveDimensions(options)) {
    begin('Dimensions');
    const ink = rgb(0x33 / 255, 0x41 / 255, 0x55 / 255);
    const textSize = TEXT_MM * k;
    const centred = (label: string, xMm: number, yMm: number) => {
        page.drawText(label, { x: X(xMm) - font.widthOfTextAtSize(label, textSize) / 2, y: Y(yMm), size: textSize, font, color: ink });
    };
    const dimLine = (x1: number, y1: number, x2: number, y2: number) => {
        page.drawLine({ start: { x: X(x1), y: Y(y1) }, end: { x: X(x2), y: Y(y2) }, thickness: 0.2 * k, color: ink });
    };
    // Flip Top Magnetic 361011's combined sheet is a local layout
    // (invented gaps): never quote its overall size, even when a caller
    // forgets overallDimensions:false or passes no params (as DXF/PDF).
    const flipSheet = !!result.combinedSheet
        && !!result.parts?.includes('base-board') && !!result.parts?.includes('lid-board');
    const flipParams = options.params?.style === 'rigid-magnetic'
        && options.params.rigidCoreProfile === 361011;
    if (options.overallDimensions !== false && !flipSheet && !flipParams) {
        const y = -m / 2 - 2;
        dimLine(0, y, W, y);
        dimLine(0, y - 2, 0, y + 2);
        dimLine(W, y - 2, W, y + 2);
        centred(formatMeasuredDimension(W), W / 2, y - 1.5);
        const x = -m / 2 - 2;
        dimLine(x, 0, x, H);
        dimLine(x - 2, 0, x + 2, 0);
        dimLine(x - 2, H, x + 2, H);
        // Rotated height label, reading bottom to top like the SVG's.
        const label = formatMeasuredDimension(H);
        page.drawText(label, {
            x: X(x - 1.5),
            y: Y(H / 2) - font.widthOfTextAtSize(label, textSize) / 2,
            size: textSize,
            font,
            color: ink,
            rotate: degrees(90),
        });
    }
    // Per-piece name and flat size above each cut-apart piece (0300
    // base/lid, Drawer sleeve/tray, Flip Top's six pieces), as the SVG.
    const pieces = pieceBoxes(result);
    if (pieces.length) {
        for (const piece of pieces) {
            const size = `${formatMeasuredDimension(piece.width).replace(/ mm$/, '')} × ${formatMeasuredDimension(piece.height)}`;
            centred(`${piece.name} · ${size}`, piece.x + piece.width / 2, piece.y - 4);
        }
    } else {
        for (const label of result.sheetLabels ?? []) centred(label.text, label.x + label.width / 2, label.y);
    }
    if (options.params) centred(boxSizeLabel(options.params), W / 2, H + m / 2 + TEXT_MM);
    end();
    }

    // No object streams: older prepress tools expect plain objects (as the PDF).
    return doc.save({ useObjectStreams: false });
}

/** Saves the .ai in the browser. */
export function downloadAi(fileName: string, bytes: Uint8Array): void {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
