import type { BoxParams } from '@/types/design';
import profiles from '../reference/buttonhole-cream-10201103-editor.json';
import { dims } from './parts';

// The existing 80 mm catalogue row stores a complete set of flap values.
// Preserve these when the customer later resizes the box or edits a flap.
const seedFlaps = {
    glue: 16, glueAngle: 15, tuck: 13, lock: 8, tuckRadius: 7, tuckAngle: 0,
    tuckGap: .5, lockOffset: .75, lockNotch: .5, lockRadius: .5,
    dust: 37, dustRadius: 11, dustAngle: 13, dustGap: .3, dustFoot: 6,
    dustShoulderWidth: 3, dustShoulderHeight: 3, dustLidTop: 3.5, dustLidFoot: 4.5,
    dustLidGap: 3.5, dustRelief: .65, dustOffset: .5,
};

function creamOptions(p: BoxParams) {
    return p.style === 'reverse-tuck' && p.construction === 'folding'
        && p.options?.bottom === 'snap-lock' && p.options.buttonholeFaceCream
        && Object.entries(p.options).every(([key, value]) => !value || key === 'bottom' || key === 'buttonholeFaceCream');
}

function originalFlaps(p: BoxParams) {
    const flaps = p.flapSizes;
    if (!flaps || Object.entries(flaps).some(([k, v]) => k !== 'bleed' && !Object.hasOwn(seedFlaps, k) && v !== undefined)) return false;
    return Object.entries(seedFlaps).every(([key, mm]) => {
        const value = flaps[key as keyof typeof seedFlaps];
        const inch = p.unit === 'in' && !key.endsWith('Angle');
        return typeof value === 'number' && Math.abs(value * (inch ? 25.4 : 1) - mm) < (inch ? .0013 : 1e-6);
    });
}

export function newCream10201103(p: BoxParams): BoxParams | undefined {
    if (p.unit !== 'mm' || p.length !== 80 || p.width !== 75 || p.depth !== 60 || p.thickness !== .4
        || !creamOptions(p) || !originalFlaps(p) || p.flapSizes?.bleed !== 3) return;
    return { ...p, length: 75, thickness: .5, measuredPaperPreset: true, flapSizes: { ...seedFlaps } };
}

export function isCream10201103(p: BoxParams) {
    if (!p.measuredPaperPreset || !creamOptions(p)) return false;
    const { L, W, D } = dims(p);
    return Math.max(Math.abs(L - 75), Math.abs(W - 75), Math.abs(D - 60)) < (p.unit === 'in' ? .0013 : 1e-6)
        && originalFlaps(p);
}

export function cream10201103Profile(p: BoxParams, bleed?: number) {
    const stock = p.measuredEditorStock;
    if (!stock || stock.startsWith('corrugated-custom-') || !isCream10201103(p)) return;
    const { t } = dims(p);
    const tolerance = p.unit === 'in' ? .0013 : 1e-6;
    const key = stock === 'corrugated-custom' && Math.abs(t - 1.5) > tolerance ? stock + '-' + Number(t.toFixed(2)) : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (!(Math.abs(row.t - t) < tolerance)) return;
    // The archived 350 gsm DXF has a 5 mm margin. The editor opens at 3 mm.
    if (stock === 'white-350g' && bleed === 5) return { ...row, bleedMm: 5, bleed: profiles['white-350g'].archiveBleed5 };
    return row;
}
