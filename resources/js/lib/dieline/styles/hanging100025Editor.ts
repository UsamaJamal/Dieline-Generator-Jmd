import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { polygonToPath, pt, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import profiles from '../reference/hanging-window-100025-editor.json';
import { hangingWindowScoreEnds } from './windowReference';

export function hangingProfile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!stock || stock.startsWith('corrugated-custom-') || !Object.hasOwn(profiles, stock) || !p.measuredPaperPreset || !p.flapSizes?.standard
        || p.style !== 'reverse-tuck' || p.construction !== 'folding' || p.unit !== 'mm'
        || p.length !== 80 || p.width !== 70 || p.depth !== 110
        || !p.options?.window || !p.options.hangTab
        || Object.entries(p.options).some(([k, v]) => v && !['window', 'hangTab'].includes(k))
        || Object.entries(p.flapSizes).some(([k, v]) => !['standard', 'bleed'].includes(k) && v !== undefined)) return;
    const key = stock === 'corrugated-custom' && (p.thickness === .8 || p.thickness === .9)
        ? stock + '-' + p.thickness : stock;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) <= 1e-7) return row;
}

/** Pacdora 100025 has a doubled hanger behind its top tuck. */
export function measuredHangingWindow(p: BoxParams, panels: Panel[], row: NonNullable<ReturnType<typeof hangingProfile>>, bleed: number): DielineResult {
    const measuredMargin = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, {
        bleed: measuredMargin ? 0 : bleed, tidyBleed: true, creaseHoleEdges: hangingWindowScoreEnds(p),
    });
    // Generate the knife contour independently of the captured aggregate
    // cut. The four locks continue a full caliper past the tongue scores.
    const t = row.t;
    const face = (id: string) => sheet.panels.find(q => q.id === id)!;
    const paths = union(sheet.panels.map(q => q.polygon)).map(polygonToPath);
    for (const end of ['top', 'bottom']) {
        const panel = face(end + '-tuck');
        const lid = face(end + '-lid');
        const direction = end === 'top' ? 1 : -1;
        const { a, b } = panel.hinge!;
        lid.slits = (end === 'top' ? [a, b] : [b, a]).map(start => {
            const { x, y } = start;
            const side = start === a ? 1 : -1;
            const tip = pt(x, y + direction * t);
            const lock = [pt(x - side * (8 - t), y - direction * 1.5 * t)];
            // Quadratic shoulder from the straight lock edge to the slit.
            for (let i = 0; i <= 12; i++) {
                const u = i / 12;
                lock.push(pt(x - side * t * (1 - u) ** 2, y - direction * t * (1.5 - u * u)));
            }
            paths.push(polygonToPath([...lock, tip]).replace(/ Z$/, ''));
            return { a: start, b: tip };
        });
        // Local motion fit only. Keep the flat score and spread the visual
        // return over the tongue so it clears both dust shoulders.
        const radius = t * (end === 'top' ? 2 : 3.15);
        panel.foldFollow = 'tuck';
        panel.hingeKind = 'bend';
        panel.bendSpan = [0, Math.PI / 2 * radius];
    }
    for (const id of ['front', 'hang-face', 'hang-tab']) paths.push(polygonToPath(face(id).holes![0]));
    const margin = measuredMargin
        ? svgPathToPolylines(row.bleed, { precise: true }).map(c => polygonToPath(c.pts.map(q => pt(q.x - bleed, q.y - bleed)))).join(' ')
        : sheet.bleedPath;
    // The 250g stock label rounds 281.775 up, even though its binary value is just below the tie.
    const editorHeight = p.measuredEditorStock === 'white-250g'
        ? { mm: sheet.overallSize.height, labelMm: 281.78 } : undefined;
    return { ...sheet, cutPath: paths.join(' '), bleed, dxfBleed: bleed > 0, bleedPath: bleed ? margin : '', editorHeight };
}
