import type { BoxParams, DielineResult } from '@/types/design';
import { bounds } from '../geometry';
import readings from '../reference/rigid-36201101.json';

type Drawing = {cut: string; folds: string; bleed: string};
type Sheets = Record<string, Drawing>;

// 36201101. Measurements are specific to these four custom calipers with
// the original settings. A generic drawer of the same size keeps its design.
export function squareDrawerSheets(params: BoxParams): Sheets | undefined {
    const r = params.rigid;
    if (!params.flapSizes?.standard || Object.keys(params.flapSizes).some(k => k !== 'standard')
        || params.options || params.unit !== 'mm' || params.length !== 210 || params.width !== 210 || params.depth !== 60
        || !r?.ribbonPull || r.turnIn !== 16 || r.lidClearance !== 1.5 || params.thickness !== r.boardThickness) return;
    return (readings as Record<string, Sheets>)[String(r.boardThickness)];
}

// Each recorded absolute command ends in an x,y pair. Translate only
// that pair, retaining arc radii, axis rotation and both flags unchanged.
function translatePath(path: string, dx: number, dy: number) {
    return path.replace(/([\d.]+),([\d.]+)(?= [MLAZ]|$)/g, (_, x, y) =>
        Number((Number(x) + dx).toFixed(6)) + ',' + Number((Number(y) + dy).toFixed(6)));
}

function paths(sheet: Drawing, x: number, y: number) {
    const creasePaths = sheet.folds ? sheet.folds.split(' ').map(line => {
        const [x1, y1, x2, y2] = line.split(',');
        return translatePath('M' + x1 + ',' + y1 + ' L' + x2 + ',' + y2, x, y);
    }) : [];
    return {
        cutPath: translatePath(sheet.cut, x, y),
        creasePaths,
        // The visible editor's green contours use a 3 mm margin at the origin.
        bleedPath: translatePath(sheet.bleed, x - 3, y - 3),
    };
}

export function squareDrawerPaths(result: DielineResult, sheets: Sheets): DielineResult {
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = Object.entries(sheets).map(([part, drawing]) => {
        const box = bounds(result.panels.filter(p => p.part === part).map(p => p.polygon));
        partPaths[part] = paths(drawing, 0, 0);
        return paths(drawing, box.minX, box.minY);
    });
    return {
        ...result, dxfBleed: true, bleed: 3, partPaths,
        cutPath: combined.map(p => p.cutPath).join(' '),
        creasePaths: combined.flatMap(p => p.creasePaths),
        bleedPath: combined.map(p => p.bleedPath).filter(Boolean).join(' '),
    };
}
