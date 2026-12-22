import { expect, it } from 'vitest';
import { generateDieline } from '../dieline';
import { foldClashes, summariseClashes } from './foldCollisions';
import { buildFoldTree, panelMatrices } from './foldTree';
import lid from '../dieline/reference/tuck-lid.json';
import roof from '../dieline/reference/tuck-roof-type.json';
import buckles from '../dieline/reference/tuck-bottom-buckles.json';
import automatic from '../dieline/reference/tuck-auto-lock-bottom.json';

const variants = {
    'tuck-lid': lid, 'tuck-roof-type': roof, 'tuck-bottom-buckles': buckles, 'tuck-auto-lock-bottom': automatic,
};

// Unmarked shallow designs, separate from the measured catalogue profiles.
// The 120 mm tongue insert has an undersized slot. The existing whole-family
// collision test continues to report its lid and tongue interference.
for (const style of Object.keys(variants) as (keyof typeof variants)[]) {
    it(style + ' folds its shallow flaps in sequence and retains both archived poses', { timeout: 30_000 }, () => {
        const { panels } = generateDieline({
            style, length: 120, width: 80, depth: 40, thickness: .4, construction: 'folding', unit: 'mm',
        });
        expect(summariseClashes(foldClashes(panels, .002))).toEqual([]);
        const original = structuredClone(panels);
        for (const p of original) {
            const source = variants[style].panels.find(q => q.name === p.id)!;
            expect(p.foldAngle).toBe(source.angle);
            expect(p.parentId ?? '').toBe(source.parent);
            p.foldStage = [source.stage[0], source.stage[1]];
        }
        const archived = buildFoldTree(original);
        const updated = buildFoldTree(panels);
        for (const position of [0, 1]) {
            expect(panelMatrices(updated, position)).toEqual(panelMatrices(archived, position));
        }
    });
}
