import type { BoxParams } from '@/types/design';
import readings from '../reference/rigid-362011-editor.json';
import { coreProfile } from './rigidCoreSheets';

// 362011 uses the dimensions at the fold lines of the tray, in mm. Only
// the fresh rectangular preset should use these four five-sheet drawings.
export function rectangularDrawerSheets(params: BoxParams) {
    const r = params.rigid;
    if (params.style !== 'rigid-drawer' || params.rigidCoreProfile !== 362011
        || params.length !== 180 || params.width !== 120 || params.depth !== 45
        || !r?.ribbonPull || r.turnIn !== 16 || r.lidClearance !== 1.5 || Object.keys(r).length !== 4
        || params.options || params.flapSizes) return;
    return coreProfile(params, readings);
}
