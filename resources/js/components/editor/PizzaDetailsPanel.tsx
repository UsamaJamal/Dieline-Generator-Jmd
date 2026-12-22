import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { ChevronRight } from 'lucide-react';
import UnitSwitch from './UnitSwitch';
import { pizzaDetails } from './pizzaMeasurements';

export default function PizzaDetailsPanel({ params }: { params: BoxParams }) {
    const pizzaStock = useEditorStore((s) => s.design.material);
    const focus = useEditorStore((s) => s.flapFocus);
    const setFocus = useEditorStore((s) => s.setFlapFocus);
    const open = useEditorStore((s) => s.trayOpenGroups);
    const setOpen = useEditorStore((s) => s.setTrayOpenGroups);
    return <div className="flex flex-col gap-3">
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">Expand a detail to see its measurements on the dieline.</p>
        <div className="flex items-center justify-between"><h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">Flap details</h3><UnitSwitch params={params} /></div>
        <div className="flex flex-col gap-2">{pizzaDetails({ ...params, pizzaStock }).map((d) => {
            const expanded = open.includes(d.key), active = focus === d.key || d.children?.some((c) => c.key === focus);
            return <div key={d.key} className={`rounded-xl border ${active ? 'border-teal-400 bg-teal-50 text-teal-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                <button type="button" aria-expanded={d.children ? expanded : undefined} onClick={() => { setFocus(d.key); setOpen(d.children && !expanded ? [d.key] : []); }} className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm"><span className="flex items-center gap-1">{d.children && <ChevronRight className={`size-4 ${expanded ? 'rotate-90' : ''}`} />}{d.label}</span><span className="shrink-0 font-semibold tabular-nums">{d.value}{d.unit && ` ${d.unit}`}</span></button>
                {expanded && d.children && <div className="border-t border-slate-200 px-3 py-1">{d.children.map((c) => <button key={c.key} type="button" onClick={() => setFocus(c.key)} aria-pressed={focus === c.key} className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs text-slate-600 hover:bg-white"><span>{c.label}</span><span>{c.value}{c.unit === '°' ? '°' : ` ${c.unit}`}</span></button>)}</div>}
            </div>;
        })}</div>
    </div>;
}
