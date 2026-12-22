import type { BoxParams } from '@/types/design';

// Manufacture 302 × 202 × 62 mm. The band and receiving slot share a width.
// The end-wall tab's reach and taper vary independently of the board caliper.
function grade(t: number, band: number, reach: number, inset: number, taper: number) {
    return { t, band, reach, inset, taper };
}

const stocks: Record<string, ReturnType<typeof grade>> = {
    'white-210g': grade(.27, .5, 2.25, .25, .25),
    'white-250g': grade(.35, 1, 2.25, .35, .25),
    'white-300g': grade(.42, 1, 2.25, .4, .5),
    'white-350g': grade(.5, 1.5, 2.25, .5, .5),
    'white-400g': grade(.55, 1.5, 2.25, .55, .5),
    'white-custom': grade(.5, 1.5, 2.25, .5, .5),
    'kraft-190g': grade(.26, .5, 2.25, .25, .25),
    'kraft-250g': grade(.33, 1, 2.25, .35, .25),
    'kraft-350g': grade(.46, 1, 2.25, .45, .5),
    'kraft-custom': grade(.5, 1.5, 2.25, .5, .5),
    'art-200g': grade(.2, .5, 1.5, .2, .25),
    'art-350g': grade(.32, 1, 2.25, .3, .25),
    'art-custom': grade(.2, .5, 1.5, .2, .25),
    'corrugated-n': grade(1, 2.5, 3, 1, 1),
    'corrugated-f': grade(1.2, 3, 3, 1.2, 1.25),
    'corrugated-b': grade(3, 9, 6.5, 3, 3),
    'corrugated-c': grade(4, 12, 8, 4, 4),
    'corrugated-be': grade(4, 12, 8, 4, 4),
    'corrugated-a': grade(5, 15, 9.5, 5, 5),
    'corrugated-custom': grade(1.5, 4, 3.75, 1.5, 1.5),
};

export function covered310270Stock(params: BoxParams, stock = params.measuredEditorStock) {
    if (params.style !== 'insert-covered' || params.construction !== 'folding' || params.unit !== 'mm'
        || !params.measuredPaperPreset || params.length !== 302 || params.width !== 202 || params.depth !== 62
        || params.options || params.flapSizes || !stock || !Object.hasOwn(stocks, stock)) return;
    const row = stocks[stock];
    if (params.thickness === row.t) return row;
}

export function isCovered310270(params: BoxParams, stock = params.measuredEditorStock) {
    return !!covered310270Stock(params, stock);
}
