import type { BoxParams } from '../../../types/design';
import { dims } from './parts';

/** Explicit native DXF reference for untouched 151010 Manufacture defaults. */
export function measured0409Stock(params: BoxParams) {
    // BoxParams holds manufacturing dimensions, not the UI's displayed
    // dimension mode. Only an explicit verified selection can set this key.
    const kind = params.options?.fefco0409StockProof;
    if (params.style !== 'fefco-0409' || params.construction !== 'corrugated' ||
        (kind !== '151010-a5' && kind !== '151010-ab7') || Object.keys(params.flapSizes ?? {}).length) {
        return undefined;
    }
    const { L, W, D, t } = dims(params);
    const expectedThickness = kind === '151010-a5' ? 5 : 7;
    const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;
    const standard = same(L, 305) && same(W, 202) && same(D, 62);
    const smallerA = kind === '151010-a5' && same(L, 273) && same(W, 193) && same(D, 58);
    return (standard || smallerA) && same(t, expectedThickness) ? kind : undefined;
}

type PaperProof = NonNullable<NonNullable<BoxParams['options']>['fefco0409PaperProof']>;
const paperFixtures: Readonly<Record<PaperProof, { thickness: number; takeUp?: number; baseTipExtra?: number }>> = {
    'white-210g': { thickness: 0.27, takeUp: 0.15 },
    'white-300g': { thickness: 0.42, takeUp: 0.25 },
    'white-400g': { thickness: 0.55, takeUp: 0.35 },
    'kraft-190g': { thickness: 0.26, takeUp: 0.15 },
    'white-custom': { thickness: 0.8, baseTipExtra: -0.2 },
    'kraft-custom': { thickness: 0.8, baseTipExtra: -0.2 },
};

function paperProofKey(material?: string): material is PaperProof {
    return !!material && Object.prototype.hasOwnProperty.call(paperFixtures, material);
}

function manufactureProofTuple(params: BoxParams) {
    return params.style === 'fefco-0409' && params.construction === 'corrugated' && params.unit === 'mm' &&
        params.length === 305 && params.width === 202 && params.depth === 62 &&
        !Object.keys(params.flapSizes ?? {}).length;
}

/** Manufacture paper captures, no inference from thickness alone. */
export function measured0409Paper(params: BoxParams) {
    const proof = params.options?.fefco0409PaperProof;
    if (!manufactureProofTuple(params) || !paperProofKey(proof)) return undefined;
    const fixture = paperFixtures[proof];
    return Math.abs(params.thickness - fixture.thickness) < 1e-6 ? fixture : undefined;
}

type CorrugatedProof = NonNullable<NonNullable<BoxParams['options']>['fefco0409CorrugatedProof']>;
type CorrugatedCapture = {
    thickness: number;
    takeUp?: number;
    baseTipExtra?: number;
    reliefRadius?: number;
    cornerRadius?: number;
    bleedReliefDrop?: number;
};
const corrugatedFixtures: Readonly<Record<CorrugatedProof, readonly CorrugatedCapture[]>> = {
    'corrugated-f': [{ thickness: 1.2, takeUp: 0.5, baseTipExtra: 0.2 }],
    'corrugated-bc': [{ thickness: 7, bleedReliefDrop: 8.71745 }],
    'corrugated-custom': [
        { thickness: 5.56, reliefRadius: 3, cornerRadius: 3, baseTipExtra: 0.06 },
        { thickness: 7, bleedReliefDrop: 8.71745 },
    ],
};
function corrugatedProofKey(material?: string): material is CorrugatedProof {
    return !!material && Object.prototype.hasOwnProperty.call(corrugatedFixtures, material);
}

/** No extrapolation to unmeasured stock, thickness, size or manual settings. */
export function measured0409Corrugated(params: BoxParams) {
    const proof = params.options?.fefco0409CorrugatedProof;
    if (!manufactureProofTuple(params) || !corrugatedProofKey(proof)) return undefined;
    return corrugatedFixtures[proof].find(({ thickness }) => Math.abs(params.thickness - thickness) < 1e-6);
}

/** Explicit stock selection is the only way to gain the proof. Saved designs are not migrated. */
export function select0409MeasuredStock(params: BoxParams, material: string): BoxParams {
    if (params.style !== 'fefco-0409' || params.construction !== 'corrugated') return params;
    const { fefco0409StockProof, fefco0409PaperProof, fefco0409CorrugatedProof, ...options } = params.options ?? {};
    if (corrugatedProofKey(material) && manufactureProofTuple(params)) {
        // Selecting custom stock can precede editing its thickness.
        return { ...params, options: { ...options, fefco0409CorrugatedProof: material } };
    }
    if (paperProofKey(material) && manufactureProofTuple(params)) {
        // The custom stock may be selected before the user types 0.8 mm;
        // the generator applies its capture only at the measured thickness.
        return { ...params, options: { ...options, fefco0409PaperProof: material } };
    }
    const proof = material === 'corrugated-a' ? '151010-a5' : material === 'corrugated-ab' ? '151010-ab7' : undefined;
    if (proof) {
        const mm = proof === '151010-a5' ? 5 : 7;
        const candidate: BoxParams = {
            ...params,
            thickness: params.unit === 'in' ? mm / 25.4 : mm,
            options: { ...options, fefco0409StockProof: proof },
        };
        if (measured0409Stock(candidate)) return candidate;
    }
    return fefco0409StockProof || fefco0409PaperProof || fefco0409CorrugatedProof ? { ...params, options } : params;
}
