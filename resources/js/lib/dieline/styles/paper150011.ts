import type { DielineResult } from '../../../types/design';
import { facePolygon, measuredLayers, netSegments, type MeasuredNet } from '../measuredNet';
import drawing from '../reference/150011-paper-05.json';

const paper: MeasuredNet = drawing;
const names: Record<string, string> = {
    base: 'H', back: 'FL', front: 'HL', lid: 'F',
    'ear-back-left': 'FLT', 'ear-back-right': 'FLB', 'ear-front-left': 'HLT', 'ear-front-right': 'HLB',
    'side-left': 'T', 'side-right': 'B', 'side-left-inner': 'HT', 'side-right-inner': 'HB',
    'lid-dust-left': 'FT', 'lid-dust-right': 'FB', 'lid-front': 'FR',
    'lid-front-ear-left': 'FRT', 'lid-front-ear-right': 'FRB',
};

/** Keep the folding tree and slit gaps, align each face and its hinge to the measured knife. */
export function paper150011(sheet: DielineResult): DielineResult {
    const folds = netSegments(paper);
    const panels = sheet.panels.map(panel => {
        const name = names[panel.id];
        const polygon = facePolygon(paper.faces[name]);
        // These two hinges are split into three scores around the two
        // slits. The folding axis still spans the whole base.
        if (!panel.parentId || name === 'T' || name === 'B') return { ...panel, polygon };
        const parent = names[panel.parentId];
        const line = folds.find(f => f.key === parent + '_' + name || f.key === name + '_' + parent);
        if (!line || !panel.hinge) throw new Error('Missing 150011 hinge for ' + panel.id);
        const { a, b } = panel.hinge;
        const forward = (line.b.x - line.a.x) * (b.x - a.x) + (line.b.y - line.a.y) * (b.y - a.y) >= 0;
        const hinge = forward ? { a: line.a, b: line.b } : { a: line.b, b: line.a };
        return { ...panel, polygon, hinge };
    });
    return { ...sheet, ...measuredLayers(paper, panels, 5) };
}
