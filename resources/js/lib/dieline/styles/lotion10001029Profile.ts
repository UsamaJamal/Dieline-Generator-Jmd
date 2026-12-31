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

/**
 * Board-dependent tooling at caliper t (mm), fitted to all 17 measured
 * stocks above (t 0.2-1.5 at 60 x 45 x 120): every value below reproduces
 * that stock's recorded tooling, and the sheet height
 * 236 + dustOffset - 2 * lockOffset reproduces every recorded label.
 * Stepped on a 0.05 grid (ties down), not interpolated: lockOffset is
 * round05(1.5t) to 0.5 mm board then t itself, the lid crease raise
 * (dustOffset) and relief switch on past 1/3 mm, and the last wall trim
 * steps 0.5 to 1 between white-400g (0.55, sheet 222.5 wide) and N-flute
 * (1, sheet 222 wide); the 0.6 boundary is the shared tuck-family read,
 * not probed on this box. Changed L/W/H were not read on Pacdora, so
 * glue/tuck/dust lengths stay the seed sizes until a range sweep.
 */
export function lotion10001029Board(t: number) {
    const round05 = (v: number) => Math.round(v * 20 - 1e-9) / 20;
    const raise = t <= 1 / 3 ? 0 : t <= 1.5 ? t : Math.max(1, t - 1);
    const lidGap = round05(3 + t);
    return {
        raise,
        trim: t < 0.6 ? 0.5 : 1,
        tuckGap: t,
        lockRadius: t,
        lockOffset: t > 0.5 ? t : round05(1.5 * t),
        lockNotch: t > 0.5 ? t : round05(t),
        dustOffset: raise,
        dustGap: t > 0.5 ? t : round05(0.6 * t),
        dustRelief: t <= 1 / 3 ? 0 : t <= 0.5 ? round05(1.3 * t) : round05(Math.min(1.2 * t, 1.5 + 0.5 * t)),
        dustLidGap: lidGap,
        dustLidTop: lidGap,
        dustLidFoot: lidGap + 1,
    };
}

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
