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
import { boardThickness } from '../dieline/boxKind';
import { sheetBoxes } from '../dieline/result';
import { hasDepth, hasWidth, isCreaseSized, isRound, magnetic361011SizeModes, sizeText } from '../dieline/size';
import { fefco0427EffectiveParams } from '../dieline/mailerFlaps';
import { formatMeasuredDimension, measuredDimensionValue } from '../dieline/geometry';
import { svgPathToPolylines } from '../dieline/svgPath';
import { resolveDimensions } from './dimensions';
import { isPresentation0300 } from './presentation0300';
import { presentation0300Pdf } from './presentation0300Pdf';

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
    /** The sheet drawn from -bleed to size + bleed (see artworkMargin). Null = blank board. */
    artwork: HTMLCanvasElement | null;
    /** The inside is printed on the back: its lines are mirrored like the artwork. */
    mirrored?: boolean;
};

export type PrintPdfOptions = { title: string; params?: BoxParams | null; material?: string; scale?: 'a4' | 'actual'; dimensions?: boolean };

/**
 * Box size as labelled on the sheet. Pacdora 361011 (Flip Top Magnetic)
 * stores inside 180 x 100 x 40.15 at 2 mm board (stored depth is inner
 * + 0.15); label its Manufacture size, 184 x 104 x 42.15, not the stored
 * numbers as Inside. Other boxes keep their entered size.
 */
function boxSizeText(p: BoxParams): string {
    p = fefco0427EffectiveParams(p); // 0427 Inner: label derived Manufacture (see svg.ts)
    if (p.style === 'rigid-magnetic' && p.rigidCoreProfile === 361011) {
        const m = magnetic361011SizeModes(p).manufacture;
        return `${measuredDimensionValue(m.length)} × ${measuredDimensionValue(m.width)} × ${measuredDimensionValue(m.depth)} mm`;
    }
    return sizeText(p);
}

/**
 * Drawer 128020 reinterprets the entered size per mode (proven live
 * 2026-12-28; the A4 card, SVG and AI already label it Inside/Outer/
 * Manufacture). The 1:1 spec table and slug must carry the same mode
 * label, or the entered numbers read as an unqualified box size.
 */
function drawer128020ModeLabel(p?: BoxParams | null): string | null {
    if (!p?.drawer128020) return null;
    return p.drawer128020SizeMode === 'inside' ? 'Inside' : p.drawer128020SizeMode === 'outer' ? 'Outer' : 'Manufacture';
}

function sleevePenModeLabel(p?: BoxParams | null): string | null {
    if (!p?.sleevePen36201107) return null;
    return p.sleevePenMode === 'inside' ? 'Inner' : p.sleevePenMode === 'outer' ? 'Outer' : 'Manufacture';
}

/** Artwork canvases must cover the bleed on every side. */
export const artworkMargin = (result: DielineResult): number => result.bleed ?? BLEED_MM;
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
    // FEFCO 0300 (160010) without artwork: one combined Pacdora sheet,
    // the same page as its AI export, not base/lid pages. A design with
    // artwork keeps the per-part print sheets below.
    if (sheets.length === 1 && !sheets[0].artwork && isPresentation0300(sheets[0].result, opts.params)) {
        return presentation0300Pdf(sheets[0].result, opts.params, { dimensions: opts.dimensions });
    }
    const doc = await PDFDocument.create();
    doc.setTitle(opts.title);
    doc.setCreator('Dieline Studio');
    doc.setProducer('Dieline Studio (pdf-lib)');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fitA4 = opts.scale === 'a4';
    // Per-sheet below: rigid-magnetic/rigid-drawer hide sheet dimensions, and
    // with no params a combined six-piece rigid sheet (base-board + lid-board,
    // e.g. Flip 361011's invented 983.6 x 716.2 layout) must not regain them.
    // Per-part sheets (extractPart: no parts/combinedSheet) keep their true
    // piece bounds when params are absent.

    const cutCs = separation(doc, CUT);
    const creaseCs = separation(doc, CREASE);
    // "All" is the registration colour: crop marks print on every plate.
    const regCs = separation(doc, { name: 'All', cmyk: [1, 1, 1, 1] });

    const layer = (name: string) => doc.context.register(doc.context.obj({ Type: 'OCG', Name: PDFString.of(name) }));
    // Dimension arrows are drawn only on the A4 sheet (below); the 1:1
    // sheet carries the slug/spec table instead. Declare the Dimensions
    // layer only where it is drawn, so a 1:1 export with dimensions on
    // does not ship an empty layer (same rule as dimensions:false).
    const sheetShowDimensions = (sheet: PrintSheet) => resolveDimensions(opts) && (opts.params
        ? !['rigid-magnetic', 'rigid-drawer', 'drawer-gift-36021001'].includes(opts.params.style)
        : !(sheet.result.combinedSheet && sheet.result.parts?.includes('base-board') && sheet.result.parts?.includes('lid-board')));
    const dimensionsDrawn = fitA4 && sheets.some(sheetShowDimensions);
    const layers = { Artwork: layer('Artwork'), CutContour: layer('CutContour'), Crease: layer('Crease'), Marks: layer('Marks'), ...(dimensionsDrawn ? { Dimensions: layer('Dimensions') } : {}) };
    const all = Object.values(layers);
    doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({ OCGs: all, D: { Order: all, ON: all } }));

    for (const sheet of sheets) {
        const combinedRigidSheet = !!sheet.result.combinedSheet
            && !!sheet.result.parts?.includes('base-board')
            && !!sheet.result.parts?.includes('lid-board');
        const showDimensions = sheetShowDimensions(sheet);
        const { width: W, height: H } = sheet.result.overallSize;
        const B = artworkMargin(sheet.result);
        const k = PT_PER_MM;

        let pageW: number;
        let pageH: number;
        let scale = 1;
        let originXmm = PAGE_MARGIN_MM;
        let originYmm = PAGE_MARGIN_MM;
        let dimensionOffset = 0;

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

            dimensionOffset = showDimensions ? Math.max(12, Math.max(W, H) * 0.032) : 0;
            const dimensionRoomX = showDimensions ? 22 : 0;
            const dimensionRoomY = showDimensions ? 10 : 0;
            const totalTemplateW = W + 2 * (B + dimensionOffset + dimensionRoomX);
            const totalTemplateH = H + 2 * (B + dimensionOffset + dimensionRoomY);
            scale = Math.min((frameW - 2 * pad) / totalTemplateW, (frameH - 2 * pad) / totalTemplateH, 1) * 0.9;

            originXmm = outerMargin + (frameW - W * scale) / 2;
            originYmm = frameTop + (frameH - H * scale) / 2;
        } else {
            // 1:1 Print version - add professional header
            const headerSpaceM = 55;
            const M = PAGE_MARGIN_MM;
            pageW = (W + 2 * M) * k;
            pageH = (H + 2 * M + headerSpaceM) * k;
            originYmm = PAGE_MARGIN_MM + headerSpaceM;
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
                { label: 'STYLE', value: p ? p.style.toUpperCase() : 'CUSTOM', sub: p?.construction ? p.construction.charAt(0).toUpperCase() + p.construction.slice(1) : sheet.name },
                {
                    label: `DIMENSIONS (${[p && isRound(p) ? 'Ø' : 'L', ...(!p || hasWidth(p) ? ['W'] : []), ...(!p || hasDepth(p) ? ['D'] : [])].join(' × ')})`,
                    value: p ? boxSizeText(p) : '—',
                    // 160010 FEFCO 0300 entered size is Manufacture, not Inside;
                    // 361011 is labelled by its Manufacture size (boxSizeText).
                    // 10001038 Square Cosmetics Jar is likewise entered in
                    // Manufacture size (50 x 50 x 45; inner 49 x 49 x 44 on
                    // 350 g white), as its SVG slug already says.
                    // Drawer 128020 reinterprets the entered size per mode
                    // (Pacdora proven 2026-12-28): Inside/Outer modes label
                    // the entered size as such, not Manufacture.
                    sub: p?.sleevePen36201107
                        ? `${sleevePenModeLabel(p)} box size`
                        : p?.drawer128020
                        ? (p.drawer128020SizeMode === 'inside' ? 'Inside box size' : p.drawer128020SizeMode === 'outer' ? 'Outer box size' : 'Manufacture box size')
                        : p?.style === 'gift-box-with-window' || p?.style === 'book-sleeve' || p?.style === 'gusset-auto-lock' || p?.style === 'flip-top-fixed' || p?.style === 'auto-lock-lid' || p?.style === 'finger-lid-base' || p?.style === 'one-piece-folder' || p?.style === 'gift-drawer-insert' || p?.style === 'tuck-back-open' || p?.style === 'snap-back-open' || p?.style === 'four-fold-lid-base' || p?.style === 'sweet-lid-base' || p?.style === 'platform-lid-base' || p?.style === 'ribbon-tray' || p?.style === 'heart-lock' || p?.style === 'front-open' || p?.style === 'tear-open' || p?.style === 'square-box' || p?.style === 'triangle-twist' || p?.style === 'folding-display' || p?.style === 'tuck-end-handle' || p?.style === 'six-grid' || p?.style === 'lock-end' || p?.style === 'gift-sleeve-128024' || p?.style === 'ampoule-lock-top' || p?.style === 'gusseted-polygon-tube' || p?.style === 'rotating-gift' || p?.style === 'hanging-flip-top-window' || p?.style === 'slide-square-gift' || p?.style === 'flip-top-folio' || p?.style === 'fefco-0471' || p?.style === 'cake-handle' ? 'Manufacture dimensions'
                        : p && ((p.style === 'rigid-magnetic' && p.rigidCoreProfile === 361011) || p.options?.cosmeticsJar || isCreaseSized(p) || ((p.style === 'fefco-0300' || p.style === 'fefco-0217') && p.measuredPaperPreset)) ? 'Manufacture box size' : 'Inside box size',
                },
                {
                    label: 'MATERIAL & BOARD',
                    value: opts.material || p?.construction || 'Custom board',
                    sub: `${p ? `${boardThickness(p)} ${p.unit} board · ` : ''}${B} mm bleed`,
                },
                {
                    label: 'FLAT SHEET SIZE',
                    // A combined rigid sheet's W x H is our layout invention
                    // (Flip 361011: 983.6 x 716.2), not a Pacdora size; per-part
                    // sheets keep their true piece bound here.
                    value: combinedRigidSheet ? '—' : `${measuredDimensionValue(W)} × ${measuredDimensionValue(H)} mm`,
                    // This card is on the A4 sheet, where the die is scaled
                    // to fit the frame; 1:1 is the separate 'actual' export.
                    sub: `Scaled to fit A4 (not 1:1)`,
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
            page.drawText('Cut', { x: (outerMargin + 9) * k, y: legY, size: 7.5, font, color: slate500 });

            page.drawLine({
                start: { x: (outerMargin + 44) * k, y: legY + 2.5 },
                end: { x: (outerMargin + 51) * k, y: legY + 2.5 },
                thickness: 1.2,
                dashArray: [3, 2],
                color: rgb(0, 160 / 255, 233 / 255),
            });
            page.drawText('Fold', { x: (outerMargin + 53) * k, y: legY, size: 7.5, font, color: slate500 });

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
        } else if (!fitA4) {
            // 1:1 Print header
            const outerMargin = 14;
            const contentW = (W + 2 * PAGE_MARGIN_MM);
            const brand = rgb(19 / 255, 95 / 255, 88 / 255);
            const slate900 = rgb(15 / 255, 23 / 255, 42 / 255);
            const slate500 = rgb(100 / 255, 116 / 255, 139 / 255);
            const slate700 = rgb(51 / 255, 65 / 255, 85 / 255);
            const borderCol = rgb(226 / 255, 232 / 255, 240 / 255);

            // Top brand accent bar
            page.drawRectangle({ x: outerMargin * k, y: pageH - 13 * k, width: contentW * k, height: 2.2 * k, color: brand });

            // Title
            page.drawText('DIE CUT TEMPLATES', { x: outerMargin * k, y: pageH - 20 * k, size: 13.5, font: fontBold, color: slate900 });
            page.drawText(opts.title || 'Box Design', { x: outerMargin * k, y: pageH - 25 * k, size: 8.5, font, color: slate500 });

            // Specifications Table
            const tableX = outerMargin * k;
            const tableY = pageH - 32 * k;
            const tableW = contentW * k;
            const rowH = 4 * k;
            const colW = tableW / 2;

            // Drawer mode reinterprets all three entered values, so the
            // mode qualifier belongs on b/c as well as a (see helper).
            const drawerMode = drawer128020ModeLabel(opts.params);
            // Square Cosmetics Jar 10001038 is entered in Manufacture size
            // (50 x 50 x 45), as the A4 card, SVG and AI already label it;
            // the 1:1 spec table must not leave it unqualified either.
            const jarManufacture = !!opts.params?.options?.cosmeticsJar;
            const rows = [
                { label: 'Material', value: `${opts.params ? boardThickness(opts.params) : '—'} ${opts.params?.unit || 'mm'} board` },
                { label: opts.params && isRound(opts.params) ? 'a : diameter' : drawerMode ? `a : length (${drawerMode})` : jarManufacture ? 'a : length (Manufacture)' : opts.params?.style === 'fefco-0300' && opts.params.measuredPaperPreset ? 'a : length (Manufacture)' : 'a : length', value: `${opts.params?.length || '—'} ${opts.params?.unit}` },
                { label: drawerMode ? `b : width (${drawerMode})` : jarManufacture ? 'b : width (Manufacture)' : 'b : width', value: `${opts.params?.width || '—'} ${opts.params?.unit}` },
                { label: drawerMode ? `c : height (${drawerMode})` : jarManufacture ? 'c : height (Manufacture)' : 'c : height', value: `${opts.params?.depth || '—'} ${opts.params?.unit}` },
            ].filter(
                (row) =>
                    !opts.params || ((!row.label.startsWith('b : width') || hasWidth(opts.params)) && (!row.label.startsWith('c : height') || hasDepth(opts.params))),
            );

            // Draw table border
            page.drawRectangle({
                x: tableX,
                y: tableY - rows.length * rowH,
                width: tableW,
                height: rows.length * rowH,
                color: rgb(1, 1, 1),
                borderColor: borderCol,
                borderWidth: 0.7,
            });

            // Draw table rows
            rows.forEach((row, idx) => {
                const rowY = tableY - idx * rowH;
                if (idx > 0) {
                    page.drawLine({
                        start: { x: tableX, y: rowY },
                        end: { x: tableX + tableW, y: rowY },
                        thickness: 0.5,
                        color: borderCol,
                    });
                }
                // Draw column separator
                page.drawLine({
                    start: { x: tableX + colW, y: rowY - rowH },
                    end: { x: tableX + colW, y: rowY },
                    thickness: 0.5,
                    color: borderCol,
                });
                page.drawText(row.label, { x: tableX + 8, y: rowY - 2.5 * k, size: 7, font: fontBold, color: slate900 });
                page.drawText(row.value, { x: tableX + colW + 8, y: rowY - 2.5 * k, size: 7, font, color: slate700 });
            });

            // Legend
            const legY = pageH - 50 * k;
            page.drawLine({ start: { x: outerMargin * k, y: legY + 2.5 }, end: { x: (outerMargin + 7) * k, y: legY + 2.5 }, thickness: 1.2, color: rgb(236 / 255, 0, 140 / 255) });
            page.drawText('CutContour (Knife)', { x: (outerMargin + 9) * k, y: legY, size: 7, font, color: slate500 });

            page.drawLine({
                start: { x: (outerMargin + 44) * k, y: legY + 2.5 },
                end: { x: (outerMargin + 51) * k, y: legY + 2.5 },
                thickness: 1.2,
                dashArray: [3, 2],
                color: rgb(0, 160 / 255, 233 / 255),
            });
            page.drawText('Crease (Fold)', { x: (outerMargin + 53) * k, y: legY, size: 7, font, color: slate500 });

            page.drawLine({ start: { x: (outerMargin + 83) * k, y: legY + 2.5 }, end: { x: (outerMargin + 90) * k, y: legY + 2.5 }, thickness: 0.8, color: slate900 });
            page.drawText('Bleed', { x: (outerMargin + 92) * k, y: legY, size: 7, font, color: slate500 });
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
        strokePaths(sheet.result.solidCreasePaths ?? [], 'Crease', []);
        end();

        // Show flat sheet dimensions with witness lines and dimension lines
        if (fitA4 && showDimensions) {
            begin('Dimensions');
            const dimensionBlack = rgb(0, 0, 0);
            const dimensionSize = 7.5;
            const dimLineWidth = 0.6;
            
            // Place dimensions well outside the dieline geometry
            // Use a larger gap to ensure no overlap with any dieline curves or flaps
            const safeGap = Math.max(dimensionOffset * 0.7, 15); // Minimum 15pt safe gap
            const witnessStartGap = Math.max(dimensionOffset * 0.3, 8); // Witness starts further out
            
            // Two parts side by side each get their own size; the left one's height goes on its left.
            const boxes = sheetBoxes(sheet.result);
            boxes.forEach((box, index) => {
                const left = X(box.x);
                const right = X(box.x + box.width);
                const top = Y(box.y);
                const bottom = Y(box.y + box.height);
                const widthLabel = formatMeasuredDimension(box.width);
                const heightLabel = formatMeasuredDimension(box.height);
                const line = (x1: number, y1: number, x2: number, y2: number, dashArray?: number[]) =>
                    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: dimLineWidth, color: dimensionBlack, dashArray });
                const text = (label: string, x: number, y: number) => page.drawText(label, { x, y, size: dimensionSize, font: fontBold, color: dimensionBlack });

                // Width, below the part (PDF y increases upward).
                const widthY = bottom - safeGap;
                line(left, bottom - witnessStartGap, left, widthY, [2, 1]);
                line(right, bottom - witnessStartGap, right, widthY, [2, 1]);
                line(left, widthY, right, widthY);
                text(widthLabel, (left + right - fontBold.widthOfTextAtSize(widthLabel, dimensionSize)) / 2, widthY - dimensionSize - 3);

                // Height, beside it.
                const onLeft = boxes.length > 1 && index === 0;
                const out = onLeft ? -1 : 1;
                const edge = onLeft ? left : right;
                const heightX = edge + out * safeGap;
                line(edge + out * witnessStartGap, top, heightX, top, [2, 1]);
                line(edge + out * witnessStartGap, bottom, heightX, bottom, [2, 1]);
                line(heightX, top, heightX, bottom);
                text(heightLabel, onLeft ? heightX - 4 - fontBold.widthOfTextAtSize(heightLabel, dimensionSize) : heightX + 4, (top + bottom) / 2 - dimensionSize / 2);
            });
            end();
        }

        if (fitA4) {
            const pageMmH = pageH / k;
            page.drawText(`Dieline Studio · ${sheet.name}`, {
                x: 14 * k,
                y: pageH - (pageMmH - 9) * k,
                size: 7,
                font,
                color: rgb(100 / 255, 116 / 255, 139 / 255),
            });
        } else {
            const size = opts.params ? boxSizeText(opts.params) : `${Math.round(W)} × ${Math.round(H)} mm sheet`;
            // 160010 FEFCO 0300 entered size is Manufacture (302 x 204 x 61;
            // inner 300 x 200 x 60 at E-flute), not Inside. The A4 card says
            // so; the 1:1 slug and spec table must not leave it unlabelled.
            const manufacture0300 = (opts.params?.style === 'fefco-0300' && opts.params.measuredPaperPreset)
                || !!opts.params?.options?.cosmeticsJar;
            const enteredMode = sleevePenModeLabel(opts.params) ?? drawer128020ModeLabel(opts.params);
            page.drawText(`${opts.title} · ${sheet.name} · ${enteredMode ? `${enteredMode} box size ` : manufacture0300 ? 'Manufacture box size ' : ''}${size} · ${combinedRigidSheet ? 'combined sheet' : `sheet ${measuredDimensionValue(W)} × ${measuredDimensionValue(H)} mm`} · bleed ${B} mm`, {
                x: X(0),
                y: Y(H + B + 6),
                size: 7,
                font,
            });
        }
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
