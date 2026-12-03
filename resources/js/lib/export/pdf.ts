import {
    closePath,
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
    StandardFonts,
    stroke,
    type PDFPage,
    type PDFRef,
} from 'pdf-lib';
import type { BoxParams, DielineResult } from '../../types/design';
import { BLEED_MM, mirrorPathX } from '../dieline';
import { svgPathToPolylines } from '../dieline/svgPath';

/**
 * Print-ready PDF of a box (Dev 1): one page per printed sheet (each rigid part, and the
 * inside when it has artwork), at true size.
 *
 * - Artwork: the printed sheet, bleed included, as a 300 DPI image (text and vector art are
 *   flattened into it, so fonts can never go missing at the printer).
 * - CutContour / Crease: the knife and fold lines as vector paths in spot colours of those
 *   names (Separation colour spaces): cutting tables and RIP software pick them up by name and
 *   never print them.
 * - Layers (optional content): Artwork, CutContour, Crease, Marks, so prepress can hide any.
 * - Crop marks and a slug line outside the bleed; TrimBox / BleedBox set on every page.
 */

export type PrintSheet = {
    /** e.g. "Outside", "Lid outside". */
    name: string;
    result: DielineResult;
    /** The sheet drawn from -bleed to size + bleed (see ARTWORK_MARGIN_MM). Null = blank board. */
    artwork: HTMLCanvasElement | null;
    /** The inside is printed on the back: its lines are mirrored like the artwork. */
    mirrored?: boolean;
};

export type PrintPdfOptions = { title: string; params?: BoxParams | null; scale?: 'a4' | 'actual' };

/** Artwork canvases must cover the bleed on every side. */
export const ARTWORK_MARGIN_MM = BLEED_MM;
/** Room around the bleed for crop marks and the slug line. */
const PAGE_MARGIN_MM = 15;
const PT_PER_MM = 72 / 25.4;
/** Hairlines prepress expects for cut / crease (0.25 pt). */
const LINE_PT = 0.25;

type Spot = { name: string; cmyk: [number, number, number, number] };
const CUT: Spot = { name: 'CutContour', cmyk: [0, 1, 0, 0] };
const CREASE: Spot = { name: 'Crease', cmyk: [1, 0, 0, 0] };

async function canvasJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error('Could not encode the artwork.');
    return new Uint8Array(await blob.arrayBuffer());
}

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

export async function buildPrintPdf(sheets: PrintSheet[], opts: PrintPdfOptions): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    doc.setTitle(opts.title);
    doc.setCreator('Dieline Studio');
    doc.setProducer('Dieline Studio (pdf-lib)');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fitA4 = opts.scale === 'a4';

    const cutCs = separation(doc, CUT);
    const creaseCs = separation(doc, CREASE);
    // "All" is the registration colour: crop marks print on every plate.
    const regCs = separation(doc, { name: 'All', cmyk: [1, 1, 1, 1] });

    const layer = (name: string) => doc.context.register(doc.context.obj({ Type: 'OCG', Name: PDFString.of(name) }));
    const layers = { Artwork: layer('Artwork'), CutContour: layer('CutContour'), Crease: layer('Crease'), Marks: layer('Marks') };
    const all = Object.values(layers);
    doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({ OCGs: all, D: { Order: all, ON: all } }));

    for (const sheet of sheets) {
        const { width: W, height: H } = sheet.result.overallSize;
        const B = ARTWORK_MARGIN_MM;
        const k = PT_PER_MM;

        let pageW: number;
        let pageH: number;
        let scale = 1;
        let originXmm = PAGE_MARGIN_MM;
        let originYmm = PAGE_MARGIN_MM;

        if (fitA4) {
            const landscape = W > H * 1.15;
            const pageMmW = landscape ? 297 : 210;
            const pageMmH = landscape ? 210 : 297;
            pageW = pageMmW * k;
            pageH = pageMmH * k;

            const outerMargin = 14;
            const frameTop = 64;
            const frameBottom = pageMmH - 15;
            const frameW = pageMmW - 2 * outerMargin;
            const frameH = frameBottom - frameTop;
            const pad = 12;

            const totalTemplateW = W + 2 * (B + 7);
            const totalTemplateH = H + 2 * (B + 7);
            scale = Math.min((frameW - 2 * pad) / totalTemplateW, (frameH - 2 * pad) / totalTemplateH, 1) * 0.9;

            originXmm = outerMargin + (frameW - W * scale) / 2;
            originYmm = frameTop + (frameH - H * scale) / 2;
        } else {
            const M = PAGE_MARGIN_MM;
            pageW = (W + 2 * M) * k;
            pageH = (H + 2 * M) * k;
        }

        const page = doc.addPage([pageW, pageH]);
        if (!fitA4) {
            const M = PAGE_MARGIN_MM;
            page.setTrimBox(M * k, M * k, W * k, H * k);
            page.setBleedBox((M - B) * k, (M - B) * k, (W + 2 * B) * k, (H + 2 * B) * k);
        }

        const colorSpaces = resourceDict(doc, page, 'ColorSpace');
        colorSpaces.set(PDFName.of('CutContour'), cutCs);
        colorSpaces.set(PDFName.of('Crease'), creaseCs);
        colorSpaces.set(PDFName.of('All'), regCs);
        const properties = resourceDict(doc, page, 'Properties');
        for (const [name, ref] of Object.entries(layers)) properties.set(PDFName.of(name), ref);

        const X = (x: number) => (originXmm + x * scale) * k;
        const Y = (y: number) => pageH - (originYmm + y * scale) * k;
        const begin = (name: keyof typeof layers) => page.pushOperators(op(Ops.BeginMarkedContentSequence, PDFName.of('OC'), PDFName.of(name)));
        const end = () => page.pushOperators(op(Ops.EndMarkedContent));

        if (fitA4) {
            const pageMmW = pageW / k;
            const pageMmH = pageH / k;
            const outerMargin = 14;
            const contentW = pageMmW - 2 * outerMargin;
            const brand = rgb(19 / 255, 95 / 255, 88 / 255);
            const slate900 = rgb(15 / 255, 23 / 255, 42 / 255);
            const slate500 = rgb(100 / 255, 116 / 255, 139 / 255);
            const cardBg = rgb(248 / 255, 250 / 255, 252 / 255);
            const borderCol = rgb(226 / 255, 232 / 255, 240 / 255);

            // Top brand accent bar
            page.drawRectangle({ x: outerMargin * k, y: pageH - 13 * k, width: contentW * k, height: 2.2 * k, color: brand });

            // Title & badge row
            page.drawText(opts.title || 'Dieline Specification', { x: outerMargin * k, y: pageH - 20.5 * k, size: 13.5, font: fontBold, color: slate900 });
            page.drawText(`${sheet.name} · Packaging Dieline Sheet`, { x: outerMargin * k, y: pageH - 25 * k, size: 8.5, font, color: slate500 });
            const badgeText = 'A4 SPEC SHEET';
            const badgeW = fontBold.widthOfTextAtSize(badgeText, 7) + 12;
            page.drawRectangle({
                x: (outerMargin + contentW) * k - badgeW,
                y: pageH - 22.5 * k,
                width: badgeW,
                height: 15,
                color: rgb(238 / 255, 250 / 255, 247 / 255),
                borderColor: rgb(175 / 255, 227 / 255, 216 / 255),
                borderWidth: 0.6,
            });
            page.drawText(badgeText, { x: (outerMargin + contentW) * k - badgeW + 6, y: pageH - 20.8 * k, size: 7, font: fontBold, color: brand });

            // Sequenced specification card at top
            const cardTop = 29;
            const cardH = 19;
            page.drawRectangle({
                x: outerMargin * k,
                y: pageH - (cardTop + cardH) * k,
                width: contentW * k,
                height: cardH * k,
                color: cardBg,
                borderColor: borderCol,
                borderWidth: 0.7,
            });

            const p = opts.params;
            const cols = [
                { label: 'STYLE', value: p ? p.style.toUpperCase() : 'CUSTOM', sub: p?.construction ?? sheet.name },
                {
                    label: 'DIMENSIONS (L × W × D)',
                    value: p ? `${p.length} × ${p.width} × ${p.depth} ${p.unit}` : '—',
                    sub: 'Inside box size',
                },
                {
                    label: 'BOARD & BLEED',
                    value: p ? `${p.thickness} ${p.unit} · ${B} mm bleed` : `Bleed ${B} mm`,
                    sub: 'Material spec',
                },
                {
                    label: 'FLAT SHEET SIZE',
                    value: `${W.toFixed(1)} × ${H.toFixed(1)} mm`,
                    sub: `Scale ${Math.round(scale * 100)}% on A4`,
                },
            ];
            const colW = contentW / cols.length;
            cols.forEach((col, idx) => {
                const cx = (outerMargin + idx * colW + 4) * k;
                if (idx > 0) {
                    page.drawLine({
                        start: { x: (outerMargin + idx * colW) * k, y: pageH - (cardTop + 3) * k },
                        end: { x: (outerMargin + idx * colW) * k, y: pageH - (cardTop + cardH - 3) * k },
                        thickness: 0.5,
                        color: borderCol,
                    });
                }
                page.drawText(col.label, { x: cx, y: pageH - (cardTop + 5.5) * k, size: 6.5, font: fontBold, color: slate500 });
                page.drawText(col.value, { x: cx, y: pageH - (cardTop + 11.2) * k, size: 8.5, font: fontBold, color: slate900 });
                page.drawText(col.sub, { x: cx, y: pageH - (cardTop + 15.5) * k, size: 7, font, color: slate500 });
            });

            // Legend row below details card
            const legY = pageH - 55.5 * k;
            page.drawLine({ start: { x: outerMargin * k, y: legY + 2.5 }, end: { x: (outerMargin + 7) * k, y: legY + 2.5 }, thickness: 1.2, color: rgb(236 / 255, 0, 140 / 255) });
            page.drawText('CutContour (Knife)', { x: (outerMargin + 9) * k, y: legY, size: 7.5, font, color: slate500 });

            page.drawLine({
                start: { x: (outerMargin + 44) * k, y: legY + 2.5 },
                end: { x: (outerMargin + 51) * k, y: legY + 2.5 },
                thickness: 1.2,
                dashArray: [3, 2],
                color: rgb(0, 160 / 255, 233 / 255),
            });
            page.drawText('Crease (Fold)', { x: (outerMargin + 53) * k, y: legY, size: 7.5, font, color: slate500 });

            page.drawLine({ start: { x: (outerMargin + 83) * k, y: legY + 2.5 }, end: { x: (outerMargin + 90) * k, y: legY + 2.5 }, thickness: 0.8, color: slate900 });
            page.drawText('Crop Marks', { x: (outerMargin + 92) * k, y: legY, size: 7.5, font, color: slate500 });

            // Template preview frame
            const frameTop = 64;
            const frameBottom = pageMmH - 15;
            page.drawRectangle({
                x: outerMargin * k,
                y: pageH - frameBottom * k,
                width: contentW * k,
                height: (frameBottom - frameTop) * k,
                color: rgb(1, 1, 1),
                borderColor: borderCol,
                borderWidth: 0.7,
            });
        }

        if (sheet.artwork) {
            const image = await doc.embedJpg(await canvasJpeg(sheet.artwork));
            begin('Artwork');
            page.drawImage(image, {
                x: X(-B),
                y: Y(H + B),
                width: (W + 2 * B) * scale * k,
                height: (H + 2 * B) * scale * k,
            });
            end();
        }

        const strokePaths = (paths: string[], colorSpace: string, dash: number[]) => {
            const ops = [
                pushGraphicsState(),
                op(Ops.StrokingColorspace, PDFName.of(colorSpace)),
                op(Ops.StrokingColorN, PDFNumber.of(1)),
                setLineWidth(fitA4 ? 0.65 : LINE_PT),
            ];
            if (dash.length) ops.push(setDashPattern(dash, 0));
            for (const d of paths) {
                for (const line of svgPathToPolylines(sheet.mirrored ? mirrorPathX(d, W) : d)) {
                    ops.push(moveTo(X(line.pts[0].x), Y(line.pts[0].y)));
                    for (const p of line.pts.slice(1)) ops.push(lineTo(X(p.x), Y(p.y)));
                    if (line.closed) ops.push(closePath());
                }
            }
            ops.push(stroke(), popGraphicsState());
            page.pushOperators(...ops);
        };

        begin('CutContour');
        strokePaths([sheet.result.cutPath], 'CutContour', []);
        end();
        begin('Crease');
        strokePaths(sheet.result.creasePaths, 'Crease', [3 * k * scale, 2 * k * scale]);
        end();

        // Crop marks at the sheet's corners, starting 1 mm outside the bleed, 6 mm long.
        begin('Marks');
        const gap = B + 1;
        const len = 6;
        const marks: string[] = [];
        for (const [cx, sx] of [
            [0, -1],
            [W, 1],
        ] as const) {
            for (const [cy, sy] of [
                [0, -1],
                [H, 1],
            ] as const) {
                marks.push(`M${cx + sx * gap} ${cy} L${cx + sx * (gap + len)} ${cy}`);
                marks.push(`M${cx} ${cy + sy * gap} L${cx} ${cy + sy * (gap + len)}`);
            }
        }
        const markOps = [
            pushGraphicsState(),
            op(Ops.StrokingColorspace, PDFName.of('All')),
            op(Ops.StrokingColorN, PDFNumber.of(1)),
            setLineWidth(fitA4 ? 0.5 : LINE_PT),
        ];
        for (const d of marks) {
            const [line] = svgPathToPolylines(d);
            markOps.push(moveTo(X(line.pts[0].x), Y(line.pts[0].y)), lineTo(X(line.pts[1].x), Y(line.pts[1].y)));
        }
        markOps.push(stroke(), popGraphicsState());
        page.pushOperators(...markOps);

        if (fitA4) {
            const pageMmH = pageH / k;
            page.drawText(`Dieline Studio · ${sheet.name} · Scaled ${Math.round(scale * 100)}% to fit A4`, {
                x: 14 * k,
                y: pageH - (pageMmH - 9) * k,
                size: 7,
                font,
                color: rgb(100 / 255, 116 / 255, 139 / 255),
            });
        } else {
            const size = opts.params
                ? `${opts.params.length} × ${opts.params.width} × ${opts.params.depth} ${opts.params.unit}`
                : `${Math.round(W)} × ${Math.round(H)} mm sheet`;
            page.drawText(`${opts.title} · ${sheet.name} · ${size} · sheet ${W.toFixed(1)} × ${H.toFixed(1)} mm · bleed ${B} mm`, {
                x: X(0),
                y: Y(H + B + 6),
                size: 7,
                font,
            });
        }
        end();
    }

    // No object streams (a PDF 1.5 feature): older print RIPs and PDF/X-1a workflows expect plain objects.
    return doc.save({ useObjectStreams: false });
}

/** Saves the PDF in the browser. */
export function downloadPdf(fileName: string, bytes: Uint8Array): void {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
