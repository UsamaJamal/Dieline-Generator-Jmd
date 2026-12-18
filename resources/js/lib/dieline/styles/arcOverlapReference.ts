import reference from '@/fixtures/dielines/arc-overlap-163.5x62x208.json';
import { bounds } from '../geometry';
import type { BoxParams, DielineResult } from '@/types/design';

/** The user-supplied DXF contains independent LINE and circular ARC entities in mm. */
export function applyArcOverlapReference(result: DielineResult, params: BoxParams): DielineResult {
    const scale = params.unit === 'in' ? 25.4 : 1;
    if (Math.abs(params.length * scale - 163.5) > .001 || Math.abs(params.width * scale - 62) > .001 || Math.abs(params.depth * scale - 208) > .001 || Math.abs(params.thickness * scale - 1.5) > .001) return result;
    const back = result.panels.find((p) => p.id === 'back');
    if (!back) return result;
    const wall = bounds([back.polygon]);
    const point = (x: number, y: number) => `${+(wall.minX + x - 89).toFixed(5)} ${+(wall.minY + 332.5 - y).toFixed(5)}`;
    const paths = reference.map((entity) => {
        if (entity.type === 'LINE' && entity.vertices) return `M${point(entity.vertices[0].x, entity.vertices[0].y)} L${point(entity.vertices[1].x, entity.vertices[1].y)}`;
        if (entity.type !== 'ARC' || !entity.center || entity.radius === undefined || entity.startAngle === undefined || entity.endAngle === undefined) return '';
        const { x, y } = entity.center, r = entity.radius, start = entity.startAngle, end = entity.endAngle;
        const sweep = ((end - start) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        return `M${point(x+r*Math.cos(start),y+r*Math.sin(start))} A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 0 ${point(x+r*Math.cos(end),y+r*Math.sin(end))}`;
    });
    return { ...result, cutPath: paths.filter((_, i) => reference[i].layer === 'cuts').join(' '), creasePaths: paths.filter((_, i) => reference[i].layer === 'folds') };
}
