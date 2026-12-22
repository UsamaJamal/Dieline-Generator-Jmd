import type { MeasuredManufactureCase } from './measuredManufactureTypes';
import {
    standardMailer150010B3Manufacture,
    standardMailer150010E15Manufacture,
    standardMailer150010White50Manufacture,
} from './mailer150010B3Manufacture';

const base = {
    slug: 'mailer-box',
    style: 'mailer',
    templateId: '150010',
    name: 'Standard Mailer',
    dimensionsMm: [315, 202, 62],
} as const;
const input = { templateId: '150010', sizeMode: 'manufacture', unit: 'mm', length: 315, width: 202, depth: 62 } as const;

function makeCase(
    materialLabel: string,
    thicknessMm: number,
    material: 'corrugated-b' | 'corrugated-e' | 'white-350g',
    generate: typeof standardMailer150010B3Manufacture,
): MeasuredManufactureCase {
    return {
        ...base, materialLabel, thicknessMm,
        getEvidence: () => {
            const proof = generate({ ...input, material, thickness: thicknessMm });
            return proof ? { ...proof, panels: [], safePath: '' } : undefined;
        },
    };
}

export const standardMailerManufactureCases: readonly MeasuredManufactureCase[] = [
    makeCase('B-flute', 3, 'corrugated-b', standardMailer150010B3Manufacture),
    makeCase('E-flute', 1.5, 'corrugated-e', standardMailer150010E15Manufacture),
    makeCase('White paperboard 350 gsm', 0.5, 'white-350g', standardMailer150010White50Manufacture),
];
