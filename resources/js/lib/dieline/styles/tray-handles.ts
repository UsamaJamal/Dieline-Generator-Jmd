import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, segmentsToPath } from '../geometry';
import { buildDielineResult } from '../result';
import { handle120290Profile, measuredHandle120290 } from './handle120290Editor';
import { svgPathToPolylines } from '../svgPath';
import { dims, hinge } from './parts';
import reference from '../reference/tray-handles.json';
import { interpolateReference, referencePath, type ReferenceEntity } from './reference-paths';

/** Tray with paired rounded covers and finger-hole handles. */
export function generateTrayHandles(params: BoxParams): DielineResult {
    const measured = handle120290Profile(params);
    if (measured) return measuredHandle120290(measured);
    const { L, W, D } = dims(params);
    const l=Math.max(20,L), w=Math.max(10,W), d=Math.max(5,D), tab=l*63/90.6;
    const wing=l*113/90.6, handle=l*72/90.6, total=wing+handle, x=tab+d;
    const sourceX = [30, 93, 133.6, 224.2, 264.8, 327.8];
    const sourceY = [63, 135, 248, 308.6, 421.6, 493.6];
    const targetX = [0, tab, x, x+l, x+l+d, 2*tab+2*d+l];
    const targetY = [2*total+w, total+w+wing, total+w, total, total-wing, 0];
    const map = (p: Pt) => ({
        x: interpolateReference(p.x, sourceX, targetX),
        y: interpolateReference(p.y, sourceY, targetY),
    });
    const entities = reference.entities as ReferenceEntity[];
    const paths = entities.map((entity) => referencePath(entity, map));
    // Chain the DXF entities between the folds that delimit each face.
    const contour = (indices: number[], start: Pt) => {
        const points = [map(start)];
        const near = (a: Pt, b: Pt) => Math.hypot(a.x-b.x, a.y-b.y) < .001;
        for (const index of indices) {
            const next = [...svgPathToPolylines(paths[index])[0].pts];
            if (near(points[points.length-1], next[next.length-1])) next.reverse();
            points.push(...next.slice(near(points[points.length-1], next[0]) ? 1 : 0));
        }
        if (near(points[0], points[points.length-1])) points.pop();
        return points;
    };
    const panels: Panel[] = [{id:'base', name:'Base', polygon:rect(x,total,l,w), foldAngle:0, side:'outside'}];
    const add = (id: string, name: string, polygon: Pt[], parentId: string, a: Pt, b: Pt, foldStage: [number, number], holes?: Pt[][], foldAngle = 90) => {
        panels.push({id, name, polygon, parentId, hinge:hinge(map(a),map(b)), foldAngle, foldStage, side:'outside', ...(holes ? { holes } : {})});
    };
    for (const [side, wallX, baseX, tabEdges, start] of [
        ['left', 93, 133.6, [15,23,14,22,13,21,12,35,11,20,10], 308.6],
        ['right', 264.8, 224.2, [2,16,3,29,4,17,5,18,6,19,7], 308.6],
    ] as const) {
        add(side, side === 'left' ? 'Left wall' : 'Right wall', rect(map(pt(Math.min(wallX,baseX),308.6)).x,total,d,w),
            'base', pt(baseX,308.6), pt(baseX,248), [.1,.4]);
        // Long opposing tabs overlap the centre. On the shallow tray
        // lay one inside before bringing the other down on top of it.
        const tabStage: [number, number] = 2*d <= w && 2*tab > l
            ? side === 'left' ? [.4,.52] : [.53,.65]
            : [.4,.65];
        add(side+'-tab', side === 'left' ? 'Left locking flap' : 'Right locking flap', contour([...tabEdges],pt(wallX,start)),
            side, pt(wallX,308.6), pt(wallX,248), tabStage);
    }
    for (const upper of [true,false]) {
        const side = upper ? 'upper' : 'lower';
        const y = upper ? 308.6 : 248, hy = upper ? 421.6 : 135;
        const a = pt(133.6,y), b = pt(224.2,y);
        const ha = pt(147.93227486559593,hy), hb = pt(209.86772513440403,hy);
        add(side+'-cover', upper ? 'Upper cover' : 'Lower cover',
            contour(upper ? [96,24,94,28,95] : [98,34,97,30,99],a),
            'base',a,b,[.45,.8]);
        const holeStart = pt(178.9,upper ? 432.6 : 74);
        add(side+'-handle',upper ? 'Upper handle' : 'Lower handle',contour(upper ? [25,26,27] : [33,32,31],ha),
            side+'-cover',ha,hb,[.75,1],[contour(upper ? [36,37] : [39,38],holeStart)],5);
        for (const [wall, outerX, inner, diagonal] of [
            ['left',93,a,upper ? 0 : 9],
            ['right',264.8,b,upper ? 1 : 8],
        ] as const) {
            const outer = pt(outerX,y);
            add(side+'-'+wall+'-gusset','Corner gusset', [...contour([diagonal],outer),map(inner)],
                wall,outer,inner,[.1,.4]);
        }
    }
    const result = buildDielineResult(panels,{bleed:3});
    // Fabric fills each subpath independently. Join the DXF entities into the
    // complete bleed outline so curves are not filled with straight chords.
    const bleedPath = segmentsToPath(paths.filter((_, i) => entities[i].layer === 'bleeds')
        .flatMap((path) => svgPathToPolylines(path))
        .flatMap(({ pts }) => pts.slice(1).map((b, i) => ({ a: pts[i], b }))));
    return {
        ...result,
        cutPath: paths.filter((_, i) => entities[i].layer === 'cuts').join(' '),
        creasePaths: paths.filter((_, i) => entities[i].layer === 'folds'),
        bleedPath,
    };
}
