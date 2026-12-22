import type { BoxParams, DielineResult } from '@/types/design';
import { bounds, polygonToPath, pt, segmentToPath } from '../geometry';
import { svgPathToPolylines } from '../svgPath';

type Drawing = { cut: string; folds: string; bleed: string };
type Profiles = Record<string, Record<string, Drawing>>;

// Rendered Pacdora core and paper drawings use separate local origins. Only
// the bleed has an extra 3 mm margin. Keep the editor sheet grid for the
// combined view and keep each piece at its own origin for the DXF exporter.
function paths(source: Drawing, x: number, y: number) {
    const draw = (s: string, shift: number) => s ? svgPathToPolylines(s, { precise: true }).map(({ pts, closed }) => {
        const points = pts.map(p => pt(p.x + x - shift, p.y + y - shift));
        const path = polygonToPath(points);
        return closed ? path : path.replace(/ Z$/, '');
    }).join(' ') : '';
    const creasePaths = source.folds ? source.folds.split(' ').map(line => {
        const [a, b, c, d] = line.split(',').map(Number);
        return segmentToPath({ a: pt(a + x, b + y), b: pt(c + x, d + y) });
    }) : [];
    return { cutPath: draw(source.cut, 0), creasePaths, bleedPath: draw(source.bleed, 3) };
}

export function coreProfile(params: BoxParams, profiles: Profiles) {
    if (params.unit !== 'mm' || params.construction !== 'rigid' || params.rigid?.boardThickness !== params.thickness
        || Object.values(params.flapSizes ?? {}).some(v => v !== undefined) || Object.values(params.options ?? {}).some(Boolean)) return;
    return profiles[params.thickness];
}

export function rigidCoreSheets(result: DielineResult, sheets: Record<string, Drawing> | undefined) {
    if (!sheets) return;
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = Object.entries(sheets).map(([part, sheet]) => {
        const box = bounds(result.panels.filter(p => p.part === part).map(p => p.polygon));
        partPaths[part] = paths(sheet, 0, 0);
        return paths(sheet, box.minX, box.minY);
    });
    return {
        ...result, partPaths, dxfBleed: true, bleed: 3,
        cutPath: combined.map(s => s.cutPath).join(' '),
        creasePaths: combined.flatMap(s => s.creasePaths),
        bleedPath: combined.map(s => s.bleedPath).filter(Boolean).join(' '),
    };
}
