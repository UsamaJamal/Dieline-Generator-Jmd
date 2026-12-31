import type { BoxParams } from '@/types/design';
import { polygonToPath, pt } from '../geometry';
import { svgPathToPolylines } from '../svgPath';

// 18022001 Manufacture, standard handles. Rendered SVG groups as measured on
// 2026-12-21. One extra pleat allowance on EACH wall, also used at the gusset.
// Pacdora readings 2026-12-31 (160x100.6x100.6, Manufacture): overall height steps
// 406.55 -> 407.55 -> 408.55 as thickness crosses 0.5 and 0.84 (custom Kraft
// 0.49/0.5 and custom corrugated 0.83/0.84 at 1000x30x200 pin the steps: 513.12
// at 0.83, 514.12 at 0.84/0.9/1). Inset is therefore a step function of
// thickness, not 2t. Custom stocks take any thickness in their range.
const boards: Record<string, [number, number] | 'custom-paper' | 'custom-corrugated'> = {
    'white-210g': [.27, .5], 'white-250g': [.35, .5], 'white-300g': [.42, .5],
    'white-350g': [.5, 1], 'white-400g': [.55, 1], 'white-custom': 'custom-paper',
    'kraft-120g': [.14, .5],
    'kraft-190g': [.26, .5], 'kraft-250g': [.33, .5], 'kraft-350g': [.46, .5], 'kraft-custom': 'custom-paper',
    'art-200g': [.2, .5], 'art-350g': [.32, .5], 'art-custom': 'custom-paper',
    'corrugated-n': [1, 1.5], 'corrugated-f': [1, 1.5], 'corrugated-custom': 'custom-corrugated',
};

export const cakeBagInset = (t: number) => (t < .5 ? .5 : t < .84 ? 1 : 1.5);

export function measuredCakeBag(p: BoxParams) {
    if (!p.cakeBagStock || p.unit !== 'mm' || p.construction !== 'folding'
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => !['standard', 'bleed'].includes(key) && value !== undefined)
        || Object.values(p.options ?? {}).some(Boolean)) return;
    const row = boards[p.cakeBagStock];
    if (!row) return;
    const corrugated = p.cakeBagStock.startsWith('corrugated');
    if (Array.isArray(row) && row[0] !== p.thickness && !(corrugated && p.thickness >= .8 && p.thickness <= 1)) return;
    if (row === 'custom-paper' && (p.thickness < .2 || p.thickness > .8)) return;
    if (row === 'custom-corrugated' && (p.thickness < .8 || p.thickness > 1)) return;
    return {
        inset: cakeBagInset(p.thickness),
        bleed: corrugated ? 5 : 3,
        measuredOutline: p.length === 160 && p.width === 100.6 && p.depth === 100.6,
    };
}

// The green editor paths include the bleed margin on both axes, separate
// from the blue cut paths. Only the three observed inset/bleed pairs apply.
const outline: Record<number, string> = {
    .5: `M356.04291,319.68933 L266.60001,275.41245 L266.60001,403.54843 Q266.60001,407.27634,263.96396,409.91238
        Q261.32791,412.54843,257.60001,412.54843 L109.6,412.54843 Q105.87208,412.54843,103.23603,409.91238
        Q100.599998,407.27637,100.599998,403.54843 L100.599998,275.41245 L11.1570807,319.68933 L0,307.00592
        L0,105.5425 L11.1570816,92.8591 L100.599998,137.136 L100.599998,9 Q100.599998,5.2720714,103.23603,2.63603914
        Q105.87207,0,109.6,0 L257.60001,0 Q261.32791,0,263.96396,2.63603902 Q266.60001,5.2720864,266.60001,9
        L266.60001,137.136 L356.04291,92.8591 L367.20001,105.5425 L367.20001,307.00592 Z`,
    1: `M356.09827,319.22186 L266.60001,275.3624 L266.60001,404.54843 Q266.60001,408.27634,263.96396,410.91238
        Q261.32788,413.54846,257.59999,413.54843 L109.6,413.54843 Q105.8721,413.54846,103.23603,410.91238
        Q100.599998,408.27637,100.599998,404.54843 L100.599998,275.3624 L11.1017561,319.22186 L0,306.49908
        L0,107.04935 L11.101759,94.326576 L100.599998,138.18605 L100.599998,9 Q100.599998,5.2720714,103.23603,2.63603914
        Q105.87207,0,109.6,0 L257.60001,0 Q261.32791,0,263.96396,2.63603902 Q266.60001,5.2720864,266.60001,9
        L266.60001,138.18605 L356.09824,94.326576 L367.20001,107.04935 L367.20001,306.49908 Z`,
    1.5: `M358.66177,323.22351 L270.60001,280.50568 L270.60001,407.54843 Q270.60001,412.10474,267.37817,415.32657
        Q264.15628,418.54846,259.59998,418.54843 L111.6,418.54843 Q107.04371,418.54846,103.821823,415.32657
        Q100.599998,412.10474,100.599998,407.54843 L100.599998,280.50568 L12.5382128,323.22351 L0,308.73755
        L0,258.07422 L0,160.47421 L0,109.81088 L12.5382128,95.324898 L100.599998,138.04276 L100.599998,11
        Q100.599998,6.4436498,103.821823,3.2218255 Q107.04365,0,111.6,0 L259.60001,0 Q264.15634,0,267.37817,3.2218254
        Q270.60001,6.4436576,270.60001,11 L270.60001,138.04276 L358.66177,95.324898 L371.20001,109.81087 L371.20001,308.73755 Z`,
};

export function cakeBagBleed({ inset, bleed }: { inset: number; bleed: number }) {
    const [path] = svgPathToPolylines(outline[inset], { precise: true });
    return polygonToPath(path.pts.map(p => pt(p.x - bleed, p.y - bleed)));
}
