import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { vslotCoverParts } from './styles/rigidVslot36018006';
it('dbg', () => {
    const p = vslotCoverParts(55, 55, 27, 0.5)[1];
    writeFileSync('/private/tmp/claude-501/s/724046019694/scratchpad/rvtools/dbg.txt', p.bleedPath);
});
