import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { resolveFlaps } from '../flaps';
import reference from '../reference/fefco-0409.json';
import { interpolateReference, referencePath, type ReferenceEntity } from './reference-paths';

/** FEFCO 0409: five consecutive wrap panels with end flaps. */
export function generateFefco0409(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const l = Math.max(20, L), w = Math.max(10, W), d = Math.max(5, D);
    const sizes = resolveFlaps(params);
    const customKeys = ['cornerFlap', 'fefcoCornerAngle', 'fefcoCornerRadius', 'fefcoThumbDepth', 'fefcoThumbRadius', 'fefcoThumbOffset', 'lidDepth', 'foldOffset', 'fefcoSecondLayerOffset', 'bleed'];
    const customized = customKeys.some((key) => params.flapSizes?.[key as keyof NonNullable<BoxParams['flapSizes']>] !== undefined);
    const flap = d + 3.75, xs = [0, d, d+w, 2*d+w, 2*d+2*w, 3*d+2*w];
    const panel = (id: string, name: string, i: number, parentId?: string, edge?: number): Panel => ({
        id, name, polygon: rect(xs[i], 0, xs[i+1]-xs[i], l), side: 'outside', foldAngle: parentId ? 90 : 0,
        ...(parentId && edge !== undefined ? { parentId, hinge: hinge(pt(xs[edge], 0), pt(xs[edge], l)), foldStage: [.2, .7] as [number, number] } : {}),
    });
    const panels: Panel[] = [panel('base','Base',1), panel('left','Left wall',0,'base',1), panel('right','Right wall',2,'base',2), panel('cover','Cover',3,'right',3), panel('end','End panel',4,'cover',4)];
    const parents = ['left','base','right','cover','end'];
    // The reference cut path has a thumb notch even before the customer edits a flap value.
    // Keep the panel's printable/3D face clipped to that same contour; otherwise its fill runs
    // underneath the notch and appears outside the blue cut line.
    const endPanel = panels.find((item) => item.id === 'end')!;
    const centerY = Math.max(0, Math.min(l, sizes.fefcoThumbOffset));
    const halfOpening = Math.max(0, Math.min(sizes.fefcoThumbDepth, centerY, l - centerY));
    const inset = Math.max(0, Math.min(sizes.fefcoThumbRadius, d * 0.3));
    if (halfOpening > 0 && inset > 0) {
        const count = 16;
        const notch = Array.from({ length: count + 1 }, (_, i) => {
            const a = -Math.PI / 2 + (Math.PI * i) / count;
            return pt(xs[5] - inset * Math.cos(a), centerY + halfOpening * Math.sin(a));
        });
        endPanel.polygon = [pt(xs[4], 0), pt(xs[5], 0), ...notch, pt(xs[5], l), pt(xs[4], l)];
    }
    for (let i=0; i<5; i++) {
        const shortFlap = i % 2 === 0;
        const depth = shortFlap ? sizes.cornerFlap : sizes.lidDepth + sizes.fefcoSecondLayerOffset;
        const taper = shortFlap ? Math.min(depth * Math.tan(sizes.fefcoCornerAngle * Math.PI / 180), (xs[i+1]-xs[i]) * 0.2) : 0;
        const radius = Math.min(sizes.fefcoCornerRadius, depth * 0.45, (xs[i+1]-xs[i]) * 0.2);
        for (const bottom of [false,true]) {
            const y=bottom?l:0, free=bottom?l+depth:-depth;
            const inset = customized ? Math.min(sizes.foldOffset, (xs[i+1]-xs[i]) * 0.08) : 0;
            const x0 = xs[i] + (bottom ? inset : -inset), x1 = xs[i+1] - (bottom ? inset : -inset);
            const arc = (cx: number, cy: number, from: number, to: number) => Array.from({ length: 5 }, (_, index) => {
                const angle = from + (to - from) * index / 4;
                return pt(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
            });
            const cornerPoints = radius > 0
                ? bottom
                    ? [pt(x0, y), pt(x0 + taper, free - radius), ...arc(x0 + taper + radius, free - radius, Math.PI, Math.PI / 2), ...arc(x1 - taper - radius, free - radius, Math.PI / 2, 0), pt(x1, y)]
                    : [pt(x0, y), pt(x0 + taper, free + radius), ...arc(x0 + taper + radius, free + radius, Math.PI, Math.PI * 1.5), ...arc(x1 - taper - radius, free + radius, -Math.PI / 2, 0), pt(x1, y)]
                : [pt(x0,y),pt(x0+taper,free),pt(x1-taper,free),pt(x1,y)];
            panels.push({ id: `${parents[i]}-${bottom?'bottom':'top'}-flap`, name: `${parents[i]} ${bottom?'bottom':'top'} flap`, polygon: cornerPoints, parentId: parents[i], hinge: hinge(pt(xs[i],y),pt(xs[i+1],y)), foldAngle: 90, foldStage: [0,.3], side:'outside' });
        }
    }
    const result=buildDielineResult(panels,{bleed:customized ? sizes.bleed : 3});
    if (customized) return result;
    const srcX=[30,91,293,355,558.5,620.5], dstX=[...xs];
    const srcY=[65,128.5,130.75,432.75,435,498.5], dstY=[flap+l+flap,flap+l+1.5,flap+l,flap,flap-1.5,0];
    const map=(p:Pt) => ({x:interpolateReference(p.x,srcX,dstX),y:interpolateReference(p.y,srcY,dstY)});
    const entities=reference.entities as ReferenceEntity[];
    return {...result, cutPath:entities.filter(e=>e.layer==='cuts').map(e=>referencePath(e,map)).join(' '), creasePaths:entities.filter(e=>e.layer==='folds').map(e=>referencePath(e,map)), bleedPath:entities.filter(e=>e.layer==='bleeds').map(e=>referencePath(e,map)).join(' ')};
}
