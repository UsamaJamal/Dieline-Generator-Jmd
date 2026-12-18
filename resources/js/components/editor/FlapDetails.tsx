import { flapFields, flapGroups, flapLabel, flapsChanged, type FlapGroup } from '@/lib/dieline';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, FlapKey } from '@/types/design';
import { ChevronRight, MousePointerClick, RotateCcw, Scissors } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import UnitSwitch from './UnitSwitch';
import SelfLockFlapDetails from './TrayDetailsPanel';
import PizzaDetailsPanel from './PizzaDetailsPanel';
import DrawerDetailsPanel from './DrawerDetailsPanel';
import GableDetailsPanel from './GableDetailsPanel';

type Field = { value: number; min: number; max: number; unit: string };

/**
 * The flap sizes of the box (glue, tuck and dust flaps, bleed). While this tab is open the canvas
 * shows them on the dieline instead of the box's size; opening a row shows only that flap's.
 */
export default function FlapDetails({ params }: { params: BoxParams | null }) {
    const focus = useEditorStore((s) => s.flapFocus);
    const setFocus = useEditorStore((s) => s.setFlapFocus);
    const resetFlapSizes = useEditorStore((s) => s.resetFlapSizes);
    const groups = flapGroups(params);

    if (params?.options?.buttonholeFaceCream || params?.options?.bodyLotion || params?.options?.partyFavor || params?.options?.arcOverlap || params?.options?.perfumeLid) return <GableDetailsPanel params={params} />;

    if ((params?.style === 'gable' || params?.style === 'carry-handle' || params?.style === 'flip-top' || params?.style === 'display')) return <GableDetailsPanel params={params} />;
    if (params?.style === 'drawer') return <DrawerDetailsPanel params={params} />;
    if (params?.style === 'hinged-lid-tray' && !params.options?.window) return <PizzaDetailsPanel params={params} />;
    if (params?.style === 'self-lock-tray') return <SelfLockFlapDetails params={params} />;

    if (!params || !groups.length) {
        return (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-8 text-center">
                <span className="text-brand-500 flex size-11 items-center justify-center rounded-2xl bg-white shadow-sm">
                    <Scissors className="size-5" />
                </span>
                <p className="text-[13px] leading-relaxed text-slate-500">
                    Flap sizes can be set on Reverse Tuck and Straight Tuck boxes for now. On this box they are worked out from its size.
                </p>
            </div>
        );
    }

    const fields = flapFields(params);
    return (
        <div className="flex flex-col gap-3">
            <p className="border-brand-100 bg-brand-50/70 text-brand-900 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed">
                <MousePointerClick className="text-brand-600 mt-0.5 size-4 shrink-0" />
                Change a size here, or click its number on the dieline.
            </p>
            <div className="mt-1 flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-[0.08em] text-slate-400 uppercase">Flap sizes</h3>
                <UnitSwitch params={params} />
            </div>
            <div className="flex flex-col gap-2">
                {groups.map((group) => (
                    <FlapRow
                        key={group.key}
                        group={group}
                        fields={fields}
                        open={focus === group.key}
                        onToggle={() => setFocus(focus === group.key ? null : group.key)}
                    />
                ))}
            </div>
            <button
                type="button"
                disabled={!flapsChanged(params)}
                onClick={resetFlapSizes}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-45"
            >
                <RotateCcw className="size-3.5" />
                Reset flap sizes
            </button>
        </div>
    );
}

function FlapRow({ group, fields, open, onToggle }: { group: FlapGroup; fields: Record<FlapKey, Field>; open: boolean; onToggle: () => void }) {
    const setHint = useEditorStore((s) => s.setFlapHint);
    /** Pointing at a size, or typing in it, picks out its number on the dieline. */
    const hints = (key: FlapKey) => ({
        onMouseEnter: () => setHint(key),
        onMouseLeave: () => setHint(null),
        onFocus: () => setHint(key),
        onBlur: () => setHint(null),
    });
    return (
        <div className={cn('rounded-2xl border p-2.5 transition', open ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-slate-50/70')}>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={onToggle}
                    aria-expanded={open}
                    className="focus-visible:ring-brand-500/60 flex min-w-0 flex-1 items-center gap-1.5 rounded-lg py-1.5 text-left text-sm font-semibold text-slate-800 focus-visible:ring-2 focus-visible:outline-none"
                >
                    <ChevronRight className={cn('size-4 shrink-0 text-slate-400 transition-transform', open && 'text-brand-600 rotate-90')} />
                    <span className="truncate">{group.label}</span>
                </button>
                <span {...hints(group.size)}>
                    <FlapInput field={group.size} label={group.label} {...fields[group.size]} />
                </span>
            </div>
            {open && (
                <div className="mt-2 flex flex-col gap-2 border-t border-slate-200/80 pt-2.5 pl-[22px]">
                    {group.more.map((f) => (
                        <div key={f.key} {...hints(f.key)} className="flex items-center justify-between gap-2">
                            <span className="min-w-0">
                                <span className="block truncate text-xs font-medium text-slate-600">{f.label}</span>
                                <Range {...fields[f.key]} />
                            </span>
                            <FlapInput field={f.key} label={flapLabel(f.key)} {...fields[f.key]} />
                        </div>
                    ))}
                    <p className="text-[11px] text-slate-500">
                        {group.label}: <Range inline {...fields[group.size]} />
                    </p>
                </div>
            )}
        </div>
    );
}

function Range({ min, max, unit, inline }: Field & { inline?: boolean }) {
    const gap = unit === '°' ? '' : ' ';
    return (
        <span className={cn('text-[11px] text-slate-400 tabular-nums', !inline && 'block')}>
            {min} – {max}
            {gap}
            {unit}
        </span>
    );
}

/**
 * A flap size to type in. It is applied on Enter or on leaving the field, within the limits the box
 * allows. Also laid over a number on the canvas (`onDone` then closes it).
 */
export function FlapInput({
    field,
    label,
    value,
    min,
    max,
    unit,
    onDone,
}: Field & { field: FlapKey; label: string; onDone?: () => void }) {
    const setFlapSize = useEditorStore((s) => s.setFlapSize);
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    /** Escape was pressed: leaving the field must not apply what was typed. */
    const cancelled = useRef(false);

    const commit = () => {
        if (cancelled.current) {
            cancelled.current = false;
            return;
        }
        const n = Number(text);
        const next = text.trim() === '' || !Number.isFinite(n) ? value : Math.max(min, Math.min(max, n));
        setText(String(next));
        if (next !== value) setFlapSize(field, next);
        onDone?.();
    };

    const input = (
        <span
            className={cn(
                'focus-within:border-brand-400 focus-within:ring-brand-500/20 flex w-[92px] shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 transition focus-within:ring-4 hover:border-brand-300',
                onDone && 'shadow-lg',
            )}
        >
            <input
                type="number"
                inputMode="decimal"
                step="any"
                min={min}
                max={max}
                aria-label={label}
                title={`${min} – ${max} ${unit}`}
                autoFocus={!!onDone}
                onFocus={(e) => e.target.select()}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') {
                        cancelled.current = true;
                        setText(String(value));
                        e.currentTarget.blur();
                        onDone?.();
                    }
                }}
                className="w-full min-w-0 [appearance:textfield] bg-transparent py-1.5 text-sm font-semibold text-slate-900 tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span className="text-brand-600 text-xs font-medium">{unit}</span>
        </span>
    );
    if (!onDone) return input;
    // On the canvas the field says which size it is.
    return (
        <span className="relative flex">
            <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white">
                {label}
            </span>
            {input}
        </span>
    );
}


