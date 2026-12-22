import type { BoxParams } from '@/types/design';
import original from '../reference/default-10001029-editor.json';
import replacements from '../reference/lotion-10001029-stocks.json';

// The Body Lotion catalogue item includes explicit tooling. Leave edited
// flaps, unmeasured calipers and older drawings on their original generator.
const lotionTooling = {
    glue: 13, glueAngle: 15, tuck: 13, lock: 6, tuckRadius: 7, tuckAngle: 0,
    tuckGap: .5, lockOffset: .75, lockNotch: .5, lockRadius: .5, dust: 29,
    dustRadius: 7, dustAngle: 13, dustGap: .3, dustFoot: 4, dustShoulderWidth: 3,
    dustShoulderHeight: 3, dustLidTop: 3.5, dustLidFoot: 4.5, dustLidGap: 3.5,
    dustRelief: .65, dustOffset: .5,
};

export const lotion10001029Profiles = { ...replacements, 'white-350g': { ...original, tooling: lotionTooling } };

function lotionPreset(p: BoxParams) {
    const o = p.options, flaps = p.flapSizes;
    if (!p.measuredPaperPreset
        || p.unit !== 'mm' || p.construction !== 'folding' || p.style !== 'reverse-tuck'
        || p.length !== 60 || p.width !== 45 || p.depth !== 120 || !o?.bodyLotion || o.bottom !== 'tuck'
        || Object.entries(o).some(([k, v]) => v && k !== 'bodyLotion' && k !== 'bottom')
        || !flaps || Object.entries(flaps).some(([k, v]) => v !== undefined && k !== 'bleed' && !Object.hasOwn(lotionTooling, k))
        || Object.entries(lotionTooling).some(([k, v]) => flaps[k as keyof typeof lotionTooling] !== v)) return;
    return true;
}

export function lotion10001029Caliper(p: BoxParams, stock: string) {
    if (lotionPreset(p) && Object.hasOwn(lotion10001029Profiles, stock))
        return lotion10001029Profiles[stock as keyof typeof lotion10001029Profiles].t;
}

export function lotion10001029Row(p: BoxParams, stock = p.measuredEditorStock) {
    if (!stock || !lotionPreset(p) || !Object.hasOwn(lotion10001029Profiles, stock)) return;
    const row = lotion10001029Profiles[stock as keyof typeof lotion10001029Profiles];
    if (Math.abs(row.t - p.thickness) < 1e-6) return row;
}

export function isLotion10001029(p: BoxParams, stock = p.measuredEditorStock) {
    return !!lotion10001029Row(p, stock);
}
