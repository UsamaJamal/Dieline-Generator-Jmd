import type { MeasuredManufactureCase } from './measuredManufactureTypes';
import { generateMeasuredSmallNative2D } from './smallNative2D';
import { SLEEVE_240012_WHITE_050 } from './styles/sleeve240012';
import { FOUR_CORNER_120100_E15 } from './styles/fourCorner120100';

const sleeveDimensions = [55, 20, 105] as const;
const trayDimensions = [180, 120, 50] as const;

// Only the separately opened proof panel may use these fixed selections. They
// are not a conversion of the live editor, its displayed dimensions, or stock.
export const sleeveManufactureProof: MeasuredManufactureCase = Object.freeze({
    slug: 'sleeve',
    style: 'sleeve',
    templateId: '240012',
    name: 'Box Sleeve',
    dimensionsMm: sleeveDimensions,
    materialLabel: '350 g white paperboard',
    thicknessMm: .5,
    getEvidence: () => generateMeasuredSmallNative2D(
        { style: 'sleeve', length: sleeveDimensions[0], width: sleeveDimensions[1], depth: sleeveDimensions[2], thickness: .5, unit: 'mm', construction: 'folding' },
        { sourceModel: '240012', sizeMode: 'manufacture', material: 'white-350g', profile: SLEEVE_240012_WHITE_050 },
    ),
});

export const fourCornerManufactureProof: MeasuredManufactureCase = Object.freeze({
    slug: 'four-corner-tray',
    style: 'four-corner-tray',
    templateId: '120100',
    name: 'Four Corner Tray',
    dimensionsMm: trayDimensions,
    materialLabel: 'E-flute corrugated board',
    thicknessMm: 1.5,
    getEvidence: () => generateMeasuredSmallNative2D(
        { style: 'four-corner-tray', length: trayDimensions[0], width: trayDimensions[1], depth: trayDimensions[2], thickness: 1.5, unit: 'mm', construction: 'folding' },
        { sourceModel: '120100', sizeMode: 'manufacture', material: 'corrugated-e', profile: FOUR_CORNER_120100_E15 },
    ),
});
