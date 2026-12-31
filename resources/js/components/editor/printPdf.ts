import { boxKind, extractPart, magnetic361011SizeModes } from '@/lib/dieline';
import { faceColorFor } from '@/lib/faceColors';
import { MATERIAL_COLORS, materialColor } from '@/lib/three/materials';
import { surfaceObjects } from '@/store/useEditorStore';
import type { BoxParams, CanvasObject, Design, DesignPartKey, DielineResult } from '@/types/design';
import { ownPartName } from './partNames';
import { renderSheetTexture } from './textureCanvas';

/** Print resolution: 300 DPI. */
const PRINT_PX_PER_MM = 300 / 25.4;
/** Browsers refuse very large canvases; big sheets drop below 300 DPI rather than fail. */
const MAX_PRINT_PX = 9000;

const PART_NAMES: Record<string, string> = {
    lid: 'Lid',
    base: 'Base',
    liner: 'Liner',
    drawer: 'Drawer',
    sleeve: 'Sleeve',
    tray: 'Tray',
    'sleeve-a': 'Neck left',
    'sleeve-b': 'Neck right',
    insert: 'Insert',
    'lid-liner': 'Cover liner',
    'back-strip': 'Tray back strip',
    tube: 'Outer tube',
    neck: 'Inner tube',
    'lid-cap': 'Lid cap',
    'base-cap': 'Base cap',
    'connect-left': 'Left connection paper',
    'connect-right': 'Right connection paper',
    left: 'Left side wall wrap',
    right: 'Right side wall wrap',
    'support-liner': 'Support board lining',
    'support-wrap': 'Support board wrap',
    'interior-wrap': 'Inner cover wrap',
    'interior-liner': 'Inner cover lining',
    support: 'Support board wrap',
};

/** The whole sheet's artwork moved so this part's own sheet starts at (0, 0), as extractPart moves it. */
function onPart(result: DielineResult, part: string, objects: CanvasObject[]): CanvasObject[] {
    const pts = result.panels.filter((p) => p.part === part).flatMap((p) => p.polygon);
    const dx = Math.min(...pts.map((q) => q.x));
    const dy = Math.min(...pts.map((q) => q.y));
    const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);
    return objects.map((o) => ({ ...o, props: { ...o.props, left: num(o.props.left) - dx, top: num(o.props.top) - dy } }));
}

/**
 * "Download print PDF": renders every printed sheet at 300 DPI (outside always; inside only
 * when it has artwork) and builds the PDF with lib/export/pdf.ts. pdf-lib is loaded only
 * when someone asks for a PDF, so it never weighs on the editor.
 */
export async function exportPrintPdf(
    result: DielineResult,
    design: Design,
    params: BoxParams | null,
    title: string,
    scale: 'a4' | 'actual' = 'a4',
    options?: { dimensions?: boolean },
): Promise<void> {
    const { buildPrintPdf, downloadPdf, artworkMargin } = await import('@/lib/export/pdf');
    // FEFCO 0300 (160010) with no artwork or face colours downloads as
    // Pacdora's one combined sheet (same page as the AI export), not
    // separate base/lid print pages. A coloured/artwork design keeps
    // the per-part print sheets below.
    const blank0300 = params?.style === 'fefco-0300' && params.measuredPaperPreset
        && result.exportPresentation === 'fefco0300'
        && !design.outside.length && !design.inside.length
        && !Object.values(design.faceColors).some(Boolean)
        && !Object.values(design.parts ?? {}).some((part) => part.outside.length || part.inside.length);
    if (blank0300) {
        const bytes = await buildPrintPdf(
            [{ name: 'Outside', result, artwork: null }],
            { title, params, scale, dimensions: options?.dimensions },
        );
        downloadPdf(`fefco-0300-${params.length}x${params.width}x${params.depth}${params.unit}-dieline.pdf`, bytes);
        return;
    }
    // Chipboard sheets (`*-board`) are cut, not printed.
    const parts = ((result.parts ?? []) as DesignPartKey[]).filter((p) => !p.endsWith('-board'));
    const surfaces = parts.length ? parts.map((part) => ({ part, result: extractPart(result, part) })) : [{ part: null, result }];

    const sheets = [];
    for (const surface of surfaces) {
        for (const side of ['outside'] as const) {
            // A combined sheet keeps its artwork on the whole sheet: move it onto this part's own.
            // 151240 designs one half for both identical pieces: the same
            // artwork goes on each half unshifted, not moved by part offset.
            const objects = params?.style === 'four-sided-corner-flip-top'
                ? design[side]
                : result.combinedSheet && surface.part ? onPart(result, surface.part, design[side]) : surfaceObjects(design, surface.part, side);
            const hasColours = surface.result.panels.some((p) => faceColorFor(design.faceColors, side, p.id));

            const { width: W, height: H } = surface.result.overallSize;
            const margin = artworkMargin(surface.result);
            const pxPerMm = Math.min(PRINT_PX_PER_MM, MAX_PRINT_PX / (Math.max(W, H) + 2 * margin));
            const artwork = document.createElement('canvas');
            await renderSheetTexture(artwork, {
                result: surface.result,
                objects,
                faceColors: design.faceColors,
                baseColor: materialColor(design.material, side),
                side,
                pxPerMm,
                margin,
            });
            // Flip Top Magnetic (361011) pages go by Pacdora's sheet names
            // (Interior/Cover · Outside/Inside wrapping), which the generator
            // records in sheetLabels in parts order; other boxes keep part names.
            const partIndex = surface.part ? result.parts?.indexOf(surface.part) ?? -1 : -1;
            const flipLabel = params?.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011
                && partIndex >= 0 && result.sheetLabels?.length === result.parts?.length
                ? result.sheetLabels?.[partIndex]?.text
                : undefined;
            const partName = surface.part ? `${ownPartName(params?.style, surface.part) ?? PART_NAMES[surface.part] ?? surface.part} ` : '';
            sheets.push({
                name: flipLabel ?? `${partName}${side}`.replace(/^./, (c) => c.toUpperCase()),
                result: surface.result,
                artwork,
                mirrored: false,
            });
        }
    }

    const rawMaterial = design.material;
    const stock = MATERIAL_COLORS[rawMaterial]?.label ?? (rawMaterial.startsWith('#') ? 'Custom surface' : rawMaterial.replace(/[-_]/g, ' '));
    const material = params && boxKind(params) === 'rigid' ? `Greyboard, ${stock} wrap` : stock;
    const bytes = await buildPrintPdf(sheets, { title, params, material, scale, dimensions: options?.dimensions });
    const slug = (params?.style ?? 'dieline').replace(/[^a-z0-9-]+/gi, '-');
    // 361011 stores inside-based numbers matching no displayed size;
    // the PDF name carries the Manufacture size, as dielineFileName does.
    const dims = params?.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011
        ? (() => { const m = magnetic361011SizeModes(params).manufacture; const k = params.unit === 'in' ? 25.4 : 1; const f = (v: number) => Number((v / k).toFixed(2)); return [f(m.length), f(m.width), f(m.depth)]; })()
        : params ? [params.length, params.width, params.depth] : null;
    const size = params && dims ? `-${dims[0]}x${dims[1]}x${dims[2]}${params.unit}` : '';
    downloadPdf(`${slug}${size}-dieline.pdf`, bytes);
}
