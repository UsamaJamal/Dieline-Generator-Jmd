import type { BoxParams } from '../../types/design';
import { generateDieline } from './carry-handle-v3';
import type { MeasuredManufactureCase } from './measuredManufactureTypes';
import { measuredSealEnd116011 } from './sealEnd116011Manufacture';

const dimensionsMm = [120.6, 60.6, 160.6] as const;

export const sealEndManufactureProof: MeasuredManufactureCase = {
    slug: 'seal-end',
    style: 'seal-end',
    templateId: '116011',
    name: 'Seal End',
    dimensionsMm,
    materialLabel: 'White paperboard 350 gsm',
    thicknessMm: 0.5,
    getEvidence() {
        const [length, width, depth] = dimensionsMm;
        const params: BoxParams = { style: 'seal-end', length, width, depth, thickness: 0.5, unit: 'mm', construction: 'folding' };
        const base = generateDieline(params);
        const measured = measuredSealEnd116011(base, params, { templateId: '116011', mode: 'manufacture', material: 'white-350g' });
        return measured === base ? undefined : { ...measured, panels: [], safePath: '' };
    },
};
