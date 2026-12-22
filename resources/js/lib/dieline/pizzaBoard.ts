import type { BoxParams } from '../../types/design';
import { dims } from './styles/parts';

// 156216, Manufacture 265 × 267 × 47. The paperboard offset is quantized
// separately from the caliper. The lid tucks have a common reach on each stock.
type Stock = {
    wallDeduction: number;
    ease: number;
    half: number;
    lidShort: number;
    flapReach?: number;
    lipExtra: number;
    rim: number;
};

function measured(wallDeduction: number, ease: number, half: number, lidShort: number, flapReach: number, lipExtra: number, rim = 0): Stock {
    return { wallDeduction, ease, half, lidShort, flapReach, lipExtra, rim };
}

const profiles: Record<string, Stock> = {
    'corrugated-n': measured(1, 1, 0.5, 3.5, 46, 1.5, 2.5),
    'corrugated-f': measured(1.2, 1.2, 0.6, 4.4, 45.5, 1.5, 3),
    'corrugated-e': measured(1.5, 1.5, 0.75, 5, 45.5, 1.5, 4),
    'corrugated-b': measured(3, 3, 1.5, 5, 44, 2, 3),
    'corrugated-c': measured(4, 4, 2, 5.5, 43, 2, 2.5),
    'corrugated-be': measured(4, 4, 2, 5.5, 43, 2, 2.5),
    'corrugated-a': measured(5, 5, 2.5, 6, 42, 2, 2),
    'white-210g': measured(0.27, 0.25, 0.15, 0.74, 46.5, 2),
    'white-250g': measured(0.35, 0.35, 0.2, 0.8, 46.5, 2),
    'white-300g': measured(0.42, 0.4, 0.2, 1.34, 46.5, 2.5),
    'white-350g': measured(0.5, 0.5, 0.25, 1.4, 46.5, 2.5),
    'white-400g': measured(0.55, 0.55, 0.3, 1.4, 46, 2.5),
    'kraft-190g': measured(0.26, 0.25, 0.15, 0.72, 46.5, 2),
    'kraft-250g': measured(0.33, 0.35, 0.15, 0.76, 46.5, 2),
    'kraft-350g': measured(0.46, 0.45, 0.25, 1.32, 46.5, 2.5),
    'art-200g': measured(0.2, 0.2, 0.1, 0.7, 46.5, 2),
    'art-350g': measured(0.32, 0.3, 0.15, 0.74, 46.5, 2),
};

// Each custom stock has its own editor capture. These defaults share the
// indicated fixed material's panel sizes, locking tabs and creases.
const customProfiles: Record<string, Stock> = {
    'white-custom': profiles['white-350g'],
    'kraft-custom': profiles['white-350g'],
    'art-custom': profiles['art-200g'],
    'corrugated-custom': profiles['corrugated-e'],
};

function stockProfile(params: BoxParams): Stock {
    const { L, W, D, t } = dims(params);
    const board = params.pizzaStock && (profiles[params.pizzaStock]
        ?? (params.measuredPaperPreset ? customProfiles[params.pizzaStock] : undefined));
    if (board && params.style === 'hinged-lid-tray' && params.construction === 'folding'
        && params.unit === 'mm' && L === 265 && W === 267 && D === 47 && t === board.wallDeduction
        && params.flapSizes?.standard === true && !Object.entries(params.flapSizes).some(([k, v]) => k !== 'standard' && v !== undefined)
        && !Object.values(params.options ?? {}).some(Boolean)) return board;

    // Preserve unmarked drawings, including the earlier unverified 5 mm approximation.
    const legacy = { ease: 1.5, half: 0.75, lipExtra: 1.5 };
    if (Math.abs(L - 265) < .002 && Math.abs(W - 267) < .002 && Math.abs(D - 47) < .002
        && Math.abs(t - 5) < .002 && !params.options?.window) return { ...legacy, wallDeduction: 5, lidShort: 9.5, rim: 6.5 };
    return { ...legacy, wallDeduction: 1.5, lidShort: 5, rim: 4 };
}

/** The measured profiles share a 53 mm lock and 52 mm tab. Paper has a direct
 * 180° fold and two cut clefts in place of the separate rim and slots. */
export function pizzaBoard(params: BoxParams) {
    const stock = stockProfile(params);
    const paper = stock.rim === 0;
    const fitted = stock.flapReach !== undefined;
    const bevel = paper ? stock.lipExtra === 2 ? 0.5 : 1 : 0;
    const tabH = paper ? (stock.wallDeduction === 0.2 ? 1.5 : 2.25)
        : stock.ease === 1.2 ? 3 : stock.lipExtra + 1.5 * stock.ease;
    return {
        ...stock,
        lipShort: tabH - stock.lipExtra,
        tabH,
        bevel,
        taper: paper ? bevel / 2 : stock.ease === 1.2 ? 1.25 : stock.ease,
        lipInset: fitted && stock.wallDeduction >= 3 ? 0.5 : stock.half,
        wingSlant: fitted ? Math.round((47 - stock.wallDeduction) / 10) : 5,
        sideRecess: fitted ? (paper ? (stock.wallDeduction < 0.4 ? 91 : 90) : stock.ease < 1.5 ? 89 : 88) : undefined,
        notch: stock.flapReach === undefined ? undefined : Math.round(stock.flapReach / 5),
    };
}
