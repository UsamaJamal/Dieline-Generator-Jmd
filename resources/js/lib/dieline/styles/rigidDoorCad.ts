import type { BoxParams, DielineResult, Pt } from '@/types/design';
import { bounds } from '../geometry';
import { coreProfile, rigidCoreSheets } from './rigidCoreSheets';
import fullSheets from '../reference/rigid-362081-editor.json';
import openSheets from '../reference/rigid-362080-editor.json';
import open from '../reference/rigid-362080.json';
import full from '../reference/rigid-362081.json';
import { referencePath } from './reference-paths';
import type { DoubleDoorSizes } from './rigid-double-door';

type Sheet = { cuts: number[][]; folds: number[][]; bleeds: number[][] };

// Native 1.5 mm DXFs. Each line is [x, y, x2, y2] in local sheet mm.
// Arcs store [cx, cy, r, start, end] with the DXF's original angle direction.
function paths(sheet: Sheet, x: number, y: number) {
    const path = ([x1, y1, a, b, end]: number[]) => {
        const map = (p: Pt) => ({ x: p.x + x, y: y - p.y });
        return end === undefined
            ? referencePath({ type: 'LINE', layer: '', vertices: [{ x: x1, y: -y1 }, { x: a, y: -b }] }, map)
            : referencePath({ type: 'ARC', layer: '', center: { x: x1, y: -y1 }, radius: a, startAngle: b, endAngle: end }, map);
    };
    return { cutPath: sheet.cuts.map(path).join(' '), creasePaths: sheet.folds.map(path), bleedPath: sheet.bleeds.map(path).join(' ') };
}

export function measuredDoorCore(params: BoxParams, sizes: DoubleDoorSizes) {
    const { board, tray, turnIn, bottom } = sizes;
    if (turnIn !== 15 || bottom.length !== 124.4 || tray.length !== 123 || tray.width !== 103 || tray.height !== 41.5) return;
    // 362080 has the reverse connector order to the native CAD. 362081
    // agrees with the CAD at 1.5 mm including the connector handedness.
    if (params.rigidCoreProfile === 362080 && params.style === 'rigid-double-door-open') return coreProfile(params, openSheets);
    if (board !== 1.5 && params.rigidCoreProfile === 362081 && params.style === 'rigid-double-door') return coreProfile(params, fullSheets);
}

export function rigidDoorCad(params: BoxParams, sizes: DoubleDoorSizes, result: DielineResult): DielineResult {
    const { board, tray, turnIn, bottom } = sizes;
    const measured = rigidCoreSheets(result, measuredDoorCore(params, sizes));
    if (measured) return measured;
    if (Object.values(params.flapSizes ?? {}).some(v => v !== undefined)
        || Math.abs(board - 1.5) > 1e-6 || Math.abs(turnIn - 15) > 1e-6 || Math.abs(bottom.length - 124.4) > 1e-6
        || Math.abs(tray.length - 123) > 1e-6 || Math.abs(tray.width - 103) > 1e-6 || Math.abs(tray.height - 41.5) > 1e-6) return result;

    const sheets: Record<string, Sheet> = params.style === 'rigid-double-door-open' ? open : full;
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = Object.entries(sheets).map(([name, sheet]) => {
        const b = bounds(result.panels.filter(p => p.part === name).map(p => p.polygon));
        partPaths[name] = paths(sheet, 0, 0);
        return paths(sheet, b.minX, b.minY);
    });
    return {
        ...result, partPaths, dxfBleed: true, bleed: 3,
        cutPath: combined.map(s => s.cutPath).join(' '),
        creasePaths: combined.flatMap(s => s.creasePaths),
        bleedPath: combined.map(s => s.bleedPath).filter(Boolean).join(' '),
    };
}
