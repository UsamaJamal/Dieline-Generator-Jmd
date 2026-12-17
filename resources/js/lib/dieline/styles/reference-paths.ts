import type { Pt } from '../../../types/design';

export type ReferenceEntity = { type: string; layer: string; vertices?: Pt[]; center?: Pt; radius?: number; startAngle?: number; endAngle?: number; controlPoints?: Pt[] };

/** Sample the supplied DXF curves after mapping its coordinates to the requested box. */
export function referencePath(entity: ReferenceEntity, map: (p: Pt) => Pt): string {
    let points = entity.vertices ?? [];
    if (entity.type === 'ARC' && entity.center && entity.radius !== undefined && entity.startAngle !== undefined && entity.endAngle !== undefined) {
        let sweep = entity.endAngle - entity.startAngle;
        while (sweep < 0) sweep += 2 * Math.PI;
        const c = entity.center, r = entity.radius, start = entity.startAngle;
        points = Array.from({ length: 33 }, (_, i) => ({ x: c.x + r * Math.cos(start + sweep * i / 32), y: c.y + r * Math.sin(start + sweep * i / 32) }));
    } else if (entity.type === 'SPLINE' && entity.controlPoints?.length === 3) {
        const [a, b, c] = entity.controlPoints;
        points = Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = 1 - t; return { x: u*u*a.x + 2*u*t*b.x + t*t*c.x, y: u*u*a.y + 2*u*t*b.y + t*t*c.y }; });
    }
    return points.map((p, i) => { const q = map(p); return `${i ? 'L' : 'M'} ${q.x.toFixed(4)} ${q.y.toFixed(4)}`; }).join(' ');
}

export function interpolateReference(v: number, source: number[], target: number[]): number {
    if (v <= source[0]) return target[0] + (v - source[0]) * Math.sign(target[1] - target[0]);
    for (let i = 1; i < source.length; i++) if (v <= source[i]) return target[i - 1] + (v - source[i - 1]) * (target[i] - target[i - 1]) / (source[i] - source[i - 1]);
    const last = target.length - 1;
    return target[last] + (v - source[source.length - 1]) * Math.sign(target[last] - target[last - 1]);
}
