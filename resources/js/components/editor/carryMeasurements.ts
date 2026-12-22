import { carryBoard, carryHandleSettings } from '@/lib/dieline/carryHandleSettings';
import { carry121082Profile } from '@/lib/dieline/styles/carry121082Editor';
import { bounds, fromMm, round, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = Exclude<Extract<import('@/types/design').FlapKey, `gable${string}`>, 'gableHeight' | 'gableMR1'>;
type Detail = { key: Key; label: string; value: number; unit: string; children?: Detail[]; reference: boolean };

// Reference values correspond to the supplied 203 × 150 × 52 mm design.
export function carryDetails(params: BoxParams, bleed?: number): Detail[] {
    const fields = carryHandleSettings(params);
    const scores = carry121082Profile(params)?.sample.scores;
    // The ear starts at the end of the wall's quarter-round. Its horizontal
    // inset and vertical radius can differ on thicker board.
    const { inset, radius } = scores ? {
        inset: scores[5][0] - scores[3][0],
        radius: scores[0][1] - scores[4][1],
    } : carryBoard(params);
    const ref = (key: Key, label: string, value: number, children?: Detail[]): Detail => ({ key, label, value: round(fromMm(value, params.unit), params.unit === 'in' ? 4 : 2), unit: params.unit, children, reference: true });
    return [
        ref('gableGlue', 'Interlocking flaps', 57, [ref('gableGT', 'B2', 30), ref('gableSnap', 'BR', 8), ref('gableS1', 'BR2', 15), ref('gableK3', 'NX', 3), ref('gableMT', 'NY', 3), ref('gableMR', 'R', radius)]),
        ref('gableHandle', 'Handle flap', 25, [ref('gableHR', 'X', 15), ref('gableSW', 'Y', 50)]),
        ref('gableSD', 'Handle opening', fields.gableSD.value, [ref('gableHT', 'SW', fields.gableHT.value), ref('gableR1', 'SR1', 0), ref('gableR', 'SW1', fields.gableHT.value / 2)]),
        ref('gableMating', 'Handle mating side flaps', 50, [ref('gableHR1', 'KD1', fields.gableHR1.value), ref('gableHX', 'SR2', 16.5)]),
        ref('gableAngle', 'Fold offset', inset),
        { ...ref('gableBleed', 'Bleed', bleed ?? fields.gableBleed.value), reference: false },
    ];
}

export function carryMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, groups: FlapGroupKey[]): FlapMark[] {
    const panel = (id: string) => result.panels.find((p) => p.id === id);
    const ear = panel('back-ear-left'), handle = panel('handle-back'), front = panel('handle-front'), flap = panel('left-flap'), right = panel('right-flap'), base = panel('base');
    if (!ear || !handle || !front || !flap || !right || !base) return [];
    const b = (p: Pt[]) => bounds([p]);
    const e = b(ear.polygon), h = b(handle.polygon), f = b(flap.polygon), r = b(right.polygon), baseBox = b(base.polygon);
    // On 121082 the rounded opening runs to the hinge, so its outline
    // is part of the handle itself rather than a separate hole.
    const opening = (face: typeof handle, back: boolean) => {
        if (face.holes?.[0]) return b(face.holes[0]);
        const { gableSD, gableHT } = carryHandleSettings(params);
        const box = b(face.polygon);
        const x = (box.minX + box.maxX - gableSD.value) / 2;
        const y = back ? box.maxY - gableHT.value : box.minY;
        return b([{ x, y }, { x: x + gableSD.value, y: y + gableHT.value }]);
    };
    const hole = opening(handle, true), lowerHole = opening(front, false);
    const font = Math.max(6, Math.max(result.overallSize.width, result.overallSize.height) * 0.029);
    const flip = (p: Pt) => ({ x: side === 'inside' ? result.overallSize.width - p.x : p.x, y: p.y });
    const line = (a: Pt, c: Pt, at: Pt) => ({ at: flip(at), line: { a: flip(a), b: flip(c) } });
    const leader = (to: Pt, at: Pt) => ({ at: flip(at), to: flip(to) });
    const mid = (a: number, c: number) => (a + c) / 2;
    const positions: Record<Key, ReturnType<typeof leader> | ReturnType<typeof line> | (ReturnType<typeof leader> & { keepPosition: true })> = {
        gableGlue: line({x:e.minX,y:e.maxY},{x:e.maxX,y:e.maxY},{x:mid(e.minX,e.maxX),y:e.maxY+font}),
        gableGT: leader({x:e.minX,y:e.maxY},{x:e.minX-font,y:e.maxY+font*2}),
        gableSnap: leader({x:e.minX,y:e.maxY},{x:e.minX-font*2,y:e.maxY}),
        gableS1: leader({x:e.minX,y:e.minY},{x:e.minX,y:e.minY-font}),
        gableK3: leader({x:e.maxX,y:e.maxY},{x:e.maxX,y:e.maxY+font*3}),
        gableMT: leader({x:e.maxX,y:e.maxY},{x:e.maxX-font*2,y:e.maxY+font*2}),
        // The rounded corner at the end of the left locking ear's hinge.
        gableMR: { ...leader(ear.hinge?.b ?? {x:e.maxX,y:e.maxY},{x:baseBox.minX-font*0.6,y:baseBox.minY-font*0.4}), keepPosition: true },
        gableHandle: line({x:mid(h.minX,h.maxX),y:h.minY},{x:mid(h.minX,h.maxX),y:hole.minY},{x:mid(h.minX,h.maxX)+font*2,y:mid(h.minY,hole.minY)}),
        gableHR: leader({x:h.minX,y:h.minY+15},{x:h.minX-font,y:h.minY+font*2}),
        gableSW: line({x:h.maxX,y:h.minY+25},{x:h.maxX,y:hole.maxY},{x:h.maxX+font*2,y:mid(h.minY+25,hole.maxY)}),
        gableSD: line({x:lowerHole.minX,y:mid(lowerHole.minY,lowerHole.maxY)},{x:lowerHole.maxX,y:mid(lowerHole.minY,lowerHole.maxY)},{x:mid(lowerHole.minX,lowerHole.maxX),y:lowerHole.maxY+font}),
        gableHT: line({x:lowerHole.maxX+font,y:lowerHole.minY},{x:lowerHole.maxX+font,y:lowerHole.maxY},{x:lowerHole.maxX+font*3,y:mid(lowerHole.minY,lowerHole.maxY)}),
        gableR1: leader({x:h.minX,y:h.minY},{x:h.minX,y:h.minY-font}),
        gableR: line({x:mid(hole.minX,hole.maxX),y:hole.minY},{x:mid(hole.minX,hole.maxX),y:mid(hole.minY,hole.maxY)},{x:mid(hole.minX,hole.maxX)+font*2,y:hole.minY}),
        gableMating: line({x:f.minX,y:mid(f.minY,f.maxY)},{x:f.maxX,y:mid(f.minY,f.maxY)},{x:mid(f.minX,f.maxX),y:mid(f.minY,f.maxY)-font}),
        gableHR1: line({x:r.minX,y:mid(r.minY,r.maxY)+font},{x:r.maxX,y:mid(r.minY,r.maxY)+font},{x:mid(r.minX,r.maxX),y:mid(r.minY,r.maxY)+font*2}),
        gableHX: leader({x:f.minX,y:mid(f.minY,f.maxY)+16.5},{x:f.minX-font*2,y:mid(f.minY,f.maxY)+font*2}),
        gableAngle: leader({x:baseBox.maxX,y:baseBox.minY},{x:baseBox.maxX-font*2,y:baseBox.minY+font}),
        gableBleed: leader({x:baseBox.maxX,y:baseBox.maxY},{x:baseBox.maxX+font*3,y:baseBox.maxY+font}),
        gableBR: leader({x:0,y:0},{x:0,y:0}), gableRY: leader({x:0,y:0},{x:0,y:0}), gableSR: leader({x:0,y:0},{x:0,y:0}),
    };
    const details = carryDetails(params, result.bleed ?? 5);
    const expanded = details.filter((d) => groups.includes(d.key));
    const shown = expanded.length ? expanded.flatMap((d) => [d, ...(d.children ?? [])]) : focus ? details.flatMap((d) => [d, ...(d.children ?? [])]).filter((d) => d.key === focus) : details;
    return shown.map((d) => ({ key: d.key, text: `${d.value} ${d.unit}`, ...positions[d.key] }));
}
