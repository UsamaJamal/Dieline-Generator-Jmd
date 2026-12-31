import type { BoxParams, DielineResult } from '../../types/design';
import { boardThickness } from '../dieline/boxKind';
import { isCreaseSized, magnetic361011SizeModes } from '../dieline/size';
import { fefco0427EffectiveParams } from '../dieline/mailerFlaps';
import { formatMeasuredDimension, round, toMm } from '../dieline/geometry';
import { resolveDimensions } from './dimensions';
import { isDrawer350Reference } from '../dieline/styles/drawer128020Contours';
import { pieceBoxes } from './pieces';
import { isPresentation0300, presentation0300Svg } from './presentation0300';

/**
 * Print/cutting SVG of a dieline (Dev 1). One <g> per layer so prepress tools (Illustrator,
 * Inkscape, CorelDRAW) show them as separate layers:
 *
 *   Bleed       - 3 mm outside the cut, where artwork must extend
 *   Safe        - keep text and logos inside
 *   CutContour  - knife line (solid). The usual spot colour name for cutters.
 *   Crease      - fold lines (dashed)
 *   Dimensions  - overall size, the box size and any piece names, in mm or inches
 *
 * Coordinates stay in mm (viewBox units = mm, width/height carry the "mm" unit), so the file
 * opens at true size whatever unit the labels use.
 */

export type SvgLayer = 'bleed' | 'safe' | 'cut' | 'crease' | 'dimensions';

export type SvgExportOptions = {
    /** Unit for dimension labels. Geometry is always mm. */
    unit?: 'mm' | 'in';
    layers?: Partial<Record<SvgLayer, boolean>>;
    /**
     * Overall sheet width/height arrows. Set false for combined sheets of loose
     * pieces, whose whole-layout size means nothing; the box size label and any
     * piece names still show. Hiding the dimensions layer hides all three.
     */
    overallDimensions?: boolean;
    /** Whole Dimensions layer on/off (see dimensions.ts); undefined = on. */
    dimensions?: boolean;
    /** Shown as the box size label and in <title>. */
    params?: BoxParams;
    title?: string;
    /** PNG data URL of the customized print surface, embedded below the dieline layers. */
    artworkDataUrl?: string;
};

export const LAYER_STYLE: Record<Exclude<SvgLayer, 'dimensions'>, { id: string; stroke: string; width: number; dash?: string }> = {
    bleed: { id: 'Bleed', stroke: '#38bdf8', width: 0.25, dash: '2 1.5' },
    safe: { id: 'Safe', stroke: '#22c55e', width: 0.25, dash: '1 1.5' },
    cut: { id: 'CutContour', stroke: '#ec008c', width: 0.3 },
    crease: { id: 'Crease', stroke: '#00a0e9', width: 0.3, dash: '3 2' },
};

const DIMENSION_COLOR = '#334155';
/** Room around the sheet for the dimension lines, in mm. */
const MARGIN_MM = 18;
const TEXT_MM = 3.2;

function esc(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function n(v: number): string {
    return String(round(v, 3));
}

export function formatLength(mm: number, unit: 'mm' | 'in'): string {
    return formatMeasuredDimension(mm, unit);
}

function layer(id: string, body: string): string {
    return `  <g id="${id}" inkscape:groupmode="layer" inkscape:label="${id}">\n${body}\n  </g>`;
}

function pathLayer(key: Exclude<SvgLayer, 'dimensions'>, paths: string[], solid = false): string {
    const s = LAYER_STYLE[key];
    const dash = s.dash && !solid ? ` stroke-dasharray="${s.dash}"` : '';
    const body = paths
        .filter(Boolean)
        .map(
            (d) =>
                `    <path d="${d}" fill="none" stroke="${s.stroke}" stroke-width="${s.width}"${dash} stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join('\n');
    return layer(solid ? `${s.id}-solid` : s.id, body);
}

/** A dimension line with end ticks and a centred label. */
function dimension(x1: number, y1: number, x2: number, y2: number, label: string, vertical: boolean): string {
    const tick = 2;
    const ticks = vertical
        ? `<line x1="${n(x1 - tick)}" y1="${n(y1)}" x2="${n(x1 + tick)}" y2="${n(y1)}"/><line x1="${n(x2 - tick)}" y1="${n(y2)}" x2="${n(x2 + tick)}" y2="${n(y2)}"/>`
        : `<line x1="${n(x1)}" y1="${n(y1 - tick)}" x2="${n(x1)}" y2="${n(y1 + tick)}"/><line x1="${n(x2)}" y1="${n(y2 - tick)}" x2="${n(x2)}" y2="${n(y2 + tick)}"/>`;
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const text = vertical
        ? `<text x="${n(cx - 1.5)}" y="${n(cy)}" transform="rotate(-90 ${n(cx - 1.5)} ${n(cy)})" text-anchor="middle">${esc(label)}</text>`
        : `<text x="${n(cx)}" y="${n(cy - 1.5)}" text-anchor="middle">${esc(label)}</text>`;
    return `    <g><line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>${ticks}${text}</g>`;
}

export function dielineToSvg(result: DielineResult, options: SvgExportOptions = {}): string {
    // FEFCO 0300 (160010) exports on Pacdora's combined sheet; artwork,
    // hidden layers or hidden overall arrows keep the generic export.
    if (isPresentation0300(result, options.params) && !options.artworkDataUrl
        && options.overallDimensions !== false
        && !Object.values(options.layers ?? {}).some((shown) => shown === false)) {
        return presentation0300Svg(result, options.params, { dimensions: options.dimensions });
    }
    const unit = options.unit ?? options.params?.unit ?? 'mm';
    const show = { bleed: true, safe: true, cut: true, crease: true, dimensions: true, ...options.layers };
    // dimensions:false hides the whole Dimensions content (dimensions.ts
    // contract); a layers.dimensions:true must not resurrect it.
    show.dimensions = show.dimensions && resolveDimensions(options);
    const { width: W, height: H } = result.overallSize;
    const m = MARGIN_MM;
    // 128020 White 350 g, dimensioned Manufacture SVG. The measured
    // translation in points is (272.125984252, 503.233759843). Move
    // the page origin only, preserving the die's millimetre coordinates.
    const drawerPage = isDrawer350Reference(options.params, result)
        && show.dimensions && options.overallDimensions !== false && !options.artworkDataUrl;
    const vbW = drawerPage ? '1193.1' : n(W + 2 * m);
    const vbH = drawerPage ? '1050.729688' : n(H + 2 * m);
    const origin = drawerPage ? '-96 -177.5296875' : `${n(-m)} ${n(-m)}`;

    const layers: string[] = [];
    if (options.artworkDataUrl?.startsWith('data:image/png;base64,')) {
        layers.push(
            layer('Artwork', `    <image x="0" y="0" width="${n(W)}" height="${n(H)}" href="${options.artworkDataUrl}" preserveAspectRatio="none"/>`),
        );
    }
    if (show.bleed) layers.push(pathLayer('bleed', [result.bleedPath]));
    if (show.safe) layers.push(pathLayer('safe', [result.safePath]));
    if (show.crease) layers.push(pathLayer('crease', result.creasePaths));
    if (show.crease && result.solidCreasePaths?.length) layers.push(pathLayer('crease', result.solidCreasePaths, true));
    if (show.cut) layers.push(pathLayer('cut', [result.cutPath]));

    if (show.dimensions) {
        // Flip Top Magnetic 361011's combined sheet is a local layout
        // (invented gaps), so its overall size is never quoted, even when
        // a caller forgets overallDimensions:false or passes no params
        // (same guard as the DXF/PDF exports).
        const flipSheet = !!result.combinedSheet
            && !!result.parts?.includes('base-board') && !!result.parts?.includes('lid-board');
        const flipParams = options.params?.style === 'rigid-magnetic'
            && options.params.rigidCoreProfile === 361011;
        const dims: string[] = options.overallDimensions === false || flipSheet || flipParams ? [] : [
            dimension(0, -m / 2 - 2, W, -m / 2 - 2, `${formatLength(W, unit)}`, false),
            dimension(-m / 2 - 2, 0, -m / 2 - 2, H, `${formatLength(H, unit)}`, true),
        ];
        // Per-piece name and flat size, centred above each cut-apart piece:
        // FEFCO 0300 base/lid, Drawer sleeve/tray (sheetBoxes) and Flip Top
        // Magnetic's six boards/wraps (sheetLabels); Flip's combined
        // overall arrows are hidden above (local layout, not a design size).
        const pieces = pieceBoxes(result);
        if (pieces.length) {
            for (const piece of pieces) {
                const size = `${formatLength(piece.width, unit).replace(/ (mm|in)$/, '')} × ${formatLength(piece.height, unit)}`;
                dims.push(`    <text x="${n(piece.x + piece.width / 2)}" y="${n(piece.y - 4)}" text-anchor="middle">${esc(`${piece.name} · ${size}`)}</text>`);
            }
        } else {
            for (const label of result.sheetLabels ?? []) {
                dims.push(`    <text x="${n(label.x + label.width / 2)}" y="${n(label.y)}" text-anchor="middle">${esc(label.text)}</text>`);
            }
        }
        // 0427 Inner mode: label the derived Manufacture size, not the entered Inner size as Manufacture.
        const p = options.params ? fefco0427EffectiveParams(options.params) : options.params;
        if (p) {
            // Pacdora 361011 (Flip Top Magnetic) stores inside 180 x 100 x 40.15
            // at 2 mm board; its Manufacture size is 184 x 104 x 42.15, and the
            // stored depth is inner + 0.15, so labelling the stored numbers
            // Inside would misstate both sizes. Show Manufacture instead.
            const magnetic361011 = p.style === 'rigid-magnetic' && p.rigidCoreProfile === 361011;
            const manufacture = magnetic361011 ? magnetic361011SizeModes(p).manufacture : null;
            const size = (manufacture ? [manufacture.length, manufacture.width, manufacture.depth]
                : [p.length, p.width, p.depth].map((v) => toMm(v, p.unit)))
                .map((v) => formatLength(v, unit).replace(/ (mm|in)$/, ''));
            // 160010 FEFCO 0300 is entered in Manufacture size (302 × 204 × 61;
            // inner is 300 × 200 × 60), so do not label those numbers Inside.
            // gift-box-with-window is manufacture-entered too; the other
            // manufacture-entered styles are covered by isCreaseSized.
            const manufactureEntered = magnetic361011 || p.drawer128020 || p.options?.cosmeticsJar || isCreaseSized(p)
                || p.style === 'gift-box-with-window'
                || p.style === 'sweet-lid-base' || p.style === 'platform-lid-base' || p.style === 'ribbon-tray' || p.style === 'heart-lock' || p.style === 'front-open' || p.style === 'tear-open' || p.style === 'square-box'
                || (p.style === 'fefco-0300' && p.measuredPaperPreset)
                || (p.style === 'fefco-0217' && p.measuredPaperPreset);
            // Drawer 128020 reinterprets the entered size per mode (Pacdora
            // proven 2026-12-28): label it Inner/Outer in those modes, not
            // Manufacture. Default/Manufacture mode keeps the old label.
            const enteredLabel = p.sleevePen36201107
                ? (p.sleevePenMode === 'inside' ? 'Inner' : p.sleevePenMode === 'outer' ? 'Outer' : 'Manufacture')
                : p.drawer128020
                ? (p.drawer128020SizeMode === 'inside' ? 'Inside' : p.drawer128020SizeMode === 'outer' ? 'Outer' : 'Manufacture')
                : (manufactureEntered ? 'Manufacture' : 'Inside');
            const label = `${enteredLabel} L ${size[0]} × W ${size[1]} × H ${size[2]} ${unit} · T ${formatLength(toMm(boardThickness(p), p.unit), unit)}`;
            dims.push(`    <text x="${n(W / 2)}" y="${n(H + m / 2 + TEXT_MM)}" text-anchor="middle">${esc(label)}</text>`);
        }
        if (dims.length) layers.push(
            layer(
                'Dimensions',
                `    <g fill="${DIMENSION_COLOR}" stroke="${DIMENSION_COLOR}" stroke-width="0.2" font-family="Arial, Helvetica, sans-serif" font-size="${TEXT_MM}">\n${dims
                    .map((d) => d.replace(/<text /g, '<text stroke="none" '))
                    .join('\n')}\n    </g>`,
            ),
        );
    }

    const title = options.title ?? (options.params ? `${options.params.style} dieline` : 'Dieline');
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        // width/height in mm keep the true print size for prepress tools; the inline style
        // lets a browser scale the file down to fit the window (no huge scroll on open).
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${vbW}mm" height="${vbH}mm" viewBox="${origin} ${vbW} ${vbH}" style="max-width:1200px;max-height:90vh;width:100%;height:auto;display:block;margin:24px auto">`,
        `  <title>${esc(title)}</title>`,
        ...layers,
        '</svg>',
        '',
    ].join('\n');
}

/** File name like "mailer-220x160x70mm.svg". */
export function dielineFileName(params: BoxParams | null, ext = 'svg'): string {
    if (!params) return `dieline.${ext}`;
    const fmt = (v: number) => String(round(v, 2)).replace('.', '_');
    // Flip Top Magnetic 361011 stores inside-based numbers (180 x 100 x
    // 40.15 at 2 mm board) that match no displayed size; name the file
    // after the Manufacture size the editor and dimension label show
    // (184 x 104 x 42.15), like every other box's entered size.
    if (params.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011) {
        const m = magnetic361011SizeModes(params).manufacture;
        const k = params.unit === 'in' ? 25.4 : 1;
        return `${params.style}-${fmt(m.length / k)}x${fmt(m.width / k)}x${fmt(m.depth / k)}${params.unit}.${ext}`;
    }
    return `${params.style}-${fmt(params.length)}x${fmt(params.width)}x${fmt(params.depth)}${params.unit}.${ext}`;
}
