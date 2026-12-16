import { convertFlaps, fromMm, roundSize, roundThickness, toMm } from '@/lib/dieline';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';

/** The box's sizes in another unit. */
function inOtherUnit(params: BoxParams, unit: BoxParams['unit']): Partial<BoxParams> {
    const exact = (v: number) => fromMm(toMm(v, params.unit), unit);
    const convert = (v: number) => roundSize(exact(v), unit);
    const convertBoard = (v: number) => roundThickness(exact(v), unit);
    // The rigid and flap sizes are in the box's unit too: convert them with it.
    const rigid = params.rigid
        ? Object.fromEntries(
              Object.entries(params.rigid).map(([k, v]) => [k, typeof v === 'number' ? (k === 'boardThickness' ? convertBoard(v) : convert(v)) : v]),
          )
        : undefined;
    return {
        unit,
        length: convert(params.length),
        width: convert(params.width),
        depth: convert(params.depth),
        thickness: convertBoard(params.thickness),
        ...(rigid ? { rigid: rigid as BoxParams['rigid'] } : {}),
        ...(params.flapSizes ? { flapSizes: convertFlaps(params.flapSizes, params.unit, unit) } : {}),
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
