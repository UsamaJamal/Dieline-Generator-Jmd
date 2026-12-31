import type { DielineResult } from '../../../types/design';
import { facePolygon, measuredLayers, netSegments, type MeasuredNet } from '../measuredNet';
import { svgPathToPolylines } from '../svgPath';
import at141 from '../reference/150011-corrugated-1-41.json';
import at150 from '../reference/150011-corrugated-1-5.json';
import at309 from '../reference/150011-corrugated-3-09.json';
import at409 from '../reference/150011-corrugated-4-09.json';
import small150 from '../reference/150011-corrugated-170-80-70-1-5.json';
import medium150 from '../reference/150011-corrugated-220-120-60-1-5.json';
import large150 from '../reference/150011-corrugated-400-300-100-1-5.json';

// Each row is one saved Pacdora API net. No row extrapolates to other
// dimensions or thicknesses.
const nets: [number, number, number, number, MeasuredNet][] = [
    [315, 202, 62, 1.41, at141],
    [315, 202, 62, 1.5, at150],
    [315, 202, 62, 3.09, at309],
    [315, 202, 62, 4.09, at409],
    [170, 80, 70, 1.5, small150],
    [220, 120, 60, 1.5, medium150],
    [400, 300, 100, 1.5, large150],
];

const names: Record<string, string> = {
    base: 'H', back: 'FL', front: 'HL', lid: 'F',
    'ear-back-left': 'FLT', 'ear-back-right': 'FLB',
    'ear-front-left': 'HLT', 'ear-front-right': 'HLB',
    'side-left': 'T', 'side-right': 'B',
    'side-left-roll': 'TT', 'side-right-roll': 'BB',
    'side-left-inner': 'HT', 'side-right-inner': 'HB',
    'lid-dust-left': 'FT', 'lid-dust-right': 'FB',
    'lid-front': 'FR',
    'lid-front-ear-left': 'FRT', 'lid-front-ear-right': 'FRB',
};

export function corrugated150011(sheet: DielineResult, length: number, width: number, depth: number, thickness: number): DielineResult | undefined {
    const net = nets.find(([l, w, d, t]) =>
        l === length && w === width && d === depth && Math.abs(t - thickness) < 1e-6)?.[4];
    if (!net) return undefined;
    const folds = netSegments(net);
    const panels = sheet.panels.map(panel => {
        const name = names[panel.id];
        if (!name || !net.faces[name]) throw new Error('Missing 150011 face for ' + panel.id);
        const polygon = facePolygon(net.faces[name]);
        if (!panel.parentId) {
            return {
                ...panel, polygon,
                holes: net.holes.map(path => svgPathToPolylines(path, { precise: true })[0].pts),
            };
        }
        const parent = names[panel.parentId];
        // The side scores are interrupted at the four locking slots.
        // Keep one folding axis from the first to last measured segment.
        const split = name === 'T' || name === 'B';
        const named = folds.find(f => f.key === parent + '_' + name || f.key === name + '_' + parent);
        const pieces = split && named
            ? folds.filter(f => f === named || (f.key === 'x' && Math.abs(f.a.y - named.a.y) < 1e-6))
            : named ? [named] : [];
        if (!pieces.length || !panel.hinge) throw new Error('Missing 150011 hinge for ' + panel.id);
        const line = { a: pieces[0].a, b: pieces[pieces.length - 1].b };
        const { a, b } = panel.hinge;
        const forward = (line.b.x - line.a.x) * (b.x - a.x)
            + (line.b.y - line.a.y) * (b.y - a.y) >= 0;
        return { ...panel, polygon, hinge: forward ? line : { a: line.b, b: line.a } };
    });
    return { ...sheet, ...measuredLayers(net, panels, 5) };
}
