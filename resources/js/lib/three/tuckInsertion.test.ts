import { expect, it } from 'vitest';
import type { Panel } from '../../types/design';
import { generateDieline } from '../dieline';
import { SNAP_LOCK_MOTION } from '../dieline/styles/options';
import { foldCases } from './foldCases';
import { foldClashes, summariseClashes } from './foldCollisions';
import { buildFoldTree, panelMatrices } from './foldTree';

// These are local motion checks for existing, unmarked designs. Measured
// editor drawings have separate stock and closed-pose regression fixtures.
const cases = foldCases();
const selected = [
    'reverse-tuck', 'plain straight-tuck', 'hanging-window-box', 'snap-lock-bottom-box',
    'auto-lock-bottom-box', 'plain auto-bottom', 'plain macaron', 'plain barbie-gift',
];

for (const name of selected) {
    it(name + ' clears the dust and lock flaps between slider steps without moving either endpoint', { timeout: 15_000 }, () => {
        const { params } = cases.find(c => c.name === name)!;
        const { panels } = generateDieline(params);
        // Also sample the positions between the standard 1% steps. During
        // the return stroke a fold can cross the neighbouring flap and
        // return to the same side before the next whole percent.
        expect(summariseClashes(foldClashes(panels, .002))).toEqual([]);

        const before = structuredClone(panels);
        for (const p of before) {
            delete p.tuckInsertionClearance;
            delete p.tuckInsertionRelease;
            if (p.foldLink) delete p.foldLink.hookReleaseDeg;
            if (params.options?.bottom !== 'snap-lock') continue;
            const profile: Pick<Panel, 'foldCurve'> | undefined = originalSnap(p.id);
            if (profile?.foldCurve) p.foldCurve = profile.foldCurve;
        }
        const original = buildFoldTree(before);
        const updated = buildFoldTree(panels);
        for (const position of [0, 1]) {
            expect(panelMatrices(updated, position)).toEqual(panelMatrices(original, position));
        }
    });
}

function originalSnap(id: string) {
    const profile = SNAP_LOCK_MOTION[id as keyof typeof SNAP_LOCK_MOTION];
    if (profile && 'foldCurve' in profile) return { foldCurve: profile.foldCurve.map(frame => ({ ...frame })) };
}
