import type { BoxParams } from '@/types/design';
import stocks from '../reference/insert-tuck-310190-stock.json';
import { dims } from './parts';

/** The 22 December Manufacture readings apply only at the captured caliper of each stock. */
export function tuck310190Caliper(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.style !== 'insert-tuck' || p.construction !== 'folding' || !p.measuredPaperPreset
        || !stock || !Object.hasOwn(stocks, stock) || p.options || p.flapSizes) return;
    const { L, W, D } = dims(p);
    if (Math.max(Math.abs(L - 302), Math.abs(W - 202), Math.abs(D - 52)) < (p.unit === 'in' ? .0013 : 1e-6))
        return stocks[stock as keyof typeof stocks].t;
}

export function isTuck310190(p: BoxParams, stock = p.measuredEditorStock) {
    const t = tuck310190Caliper(p, stock);
    return t !== undefined && Math.abs(dims(p).t - t) < (p.unit === 'in' ? .0013 : 1e-6);
}

export function tuck310190Stock(p: BoxParams) {
    if (isTuck310190(p)) return stocks[p.measuredEditorStock as keyof typeof stocks];
}

export function tuck310190Input(p: BoxParams): BoxParams {
    const stock = tuck310190Stock(p);
    if (!stock || p.unit === 'mm') return p;
    return { ...p, length: 302, width: 202, depth: 52, unit: 'mm', thickness: stock.t };
}
