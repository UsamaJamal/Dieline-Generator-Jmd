import type { BoxOptions } from '@/types/design';
import type { MeasuredManufactureCase } from '@/lib/dieline/measuredManufactureTypes';
import { generateDieline } from './index';

type Definition = Omit<MeasuredManufactureCase, 'getEvidence'> & {
    flatMm: readonly [number, number];
    proof?: Pick<BoxOptions, 'fivePanelProfile' | 'rscReference'>;
};

/** Only a detached, flat view for explicitly selected original Manufacture captures. */
function fixedCapture(definition: Definition): MeasuredManufactureCase {
    const { flatMm: [expectedWidth, expectedHeight], proof, ...description } = definition;
    const [length, width, depth] = description.dimensionsMm;
    const { style, thicknessMm: thickness } = description;
    return {
        ...description,
        getEvidence: () => {
            const result = generateDieline({
                style, length, width, depth, thickness, unit: 'mm', construction: 'corrugated',
                ...(proof ? { options: { ...proof } } : {}),
            });
            if (result.overallSize.width !== expectedWidth || result.overallSize.height !== expectedHeight ||
                !result.cutPath || !result.creasePaths.length || !result.bleedPath || !result.dxfBleed) {
                return undefined;
            }
            // Never send reference data into the normal artwork or 3D editor.
            return { ...result, panels: [], safePath: '' };
        },
    };
}

const fivePanel = {
    slug: 'five-panel-folder', style: 'five-panel-folder', templateId: '151011',
    name: 'Five Panel Folder (0410)', dimensionsMm: [300, 200, 50],
} as const;

export const measuredFivePanelManufactureCases: readonly MeasuredManufactureCase[] = [
    fixedCapture({ ...fivePanel, materialLabel: 'E-flute', thicknessMm: 1.5, flatMm: [400, 527.25] }),
    fixedCapture({
        ...fivePanel, materialLabel: 'B-flute', thicknessMm: 3, flatMm: [400, 529.5],
        proof: { fivePanelProfile: '151011-manufacture-b3' },
    }),
    fixedCapture({
        ...fivePanel, materialLabel: '350 g white paperboard', thicknessMm: 0.5, flatMm: [400, 525.75],
        proof: { fivePanelProfile: '151011-manufacture-white350' },
    }),
    fixedCapture({
        ...fivePanel, materialLabel: '350 g kraft paperboard', thicknessMm: 0.46, flatMm: [400, 525.69],
        proof: { fivePanelProfile: '151011-manufacture-kraft350' },
    }),
];

const rsc = {
    slug: 'shipping-box', style: 'rsc', templateId: '200010', name: 'Shipping Box (RSC)',
} as const;

export const measuredRscManufactureCases: readonly MeasuredManufactureCase[] = [
    fixedCapture({
        ...rsc, dimensionsMm: [300, 200, 150], materialLabel: 'E-flute', thicknessMm: 1.5, flatMm: [1044, 351],
    }),
    fixedCapture({
        ...rsc, dimensionsMm: [434, 214, 278], materialLabel: 'B-flute', thicknessMm: 3, flatMm: [1340, 494],
        proof: { rscReference: 'pacdora-200010-b3-manufacture-v1' },
    }),
];
