import { convertFlaps, convertStoredDimension, roundsInches, sizeToMm } from '@/lib/dieline';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';

/** The box's sizes in another unit. */
export function inOtherUnit(params: BoxParams, unit: BoxParams['unit']): Partial<BoxParams> {
    const convert = (v: number) => convertStoredDimension(v, params.unit, unit);
    // A box that is drawn at its typed inches' hundredth of a millimetre keeps that size in millimetres, so that the switch moves no line.
    const side = (v: number) => (roundsInches(params) && unit === 'mm' ? sizeToMm(v, params) : convert(v));
    // The rigid and flap sizes are in the box's unit too: convert them with it.
    const rigid = params.rigid
        ? Object.fromEntries(
              Object.entries(params.rigid).map(([k, v]) => [k, typeof v === 'number' ? (k === 'boardThickness' ? side(v) : convert(v)) : v]),
          )
        : undefined;
    return {
        unit,
        length: side(params.length),
        width: side(params.width),
        depth: side(params.depth),
        thickness: side(params.thickness),
        ...(rigid ? { rigid: rigid as BoxParams['rigid'] } : {}),
        ...(params.flapSizes ? { flapSizes: convertFlaps(params.flapSizes, params.unit, unit, params.style) } : {}),
    };
}

/** The mm / in switch of the box's sizes. */
export default function UnitSwitch({ params }: { params: BoxParams }) {
    const updateParams = useEditorStore((s) => s.updateParams);
    return (
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
            {(['mm', 'in'] as const).map((u) => (
                <button
                    key={u}
                    type="button"
                    onClick={() => {
                        if (params.unit !== u) updateParams(inOtherUnit(params, u));
                    }}
                    className={cn(
                        'rounded-md px-2.5 py-0.5 transition',
                        params.unit === u ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
                    )}
                >
                    {u}
                </button>
            ))}
        </div>
    );
}
