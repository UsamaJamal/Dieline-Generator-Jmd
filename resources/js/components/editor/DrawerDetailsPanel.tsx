import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { ChevronRight } from 'lucide-react';
import UnitSwitch from './UnitSwitch';
import { drawerDetails } from './drawerMeasurements';

export default function DrawerDetailsPanel({ params }: { params: BoxParams }) {
    const focus = useEditorStore((s) => s.flapFocus), setFocus = useEditorStore((s) => s.setFlapFocus);
    const open = useEditorStore((s) => s.trayOpenGroups), setOpen = useEditorStore((s) => s.setTrayOpenGroups);
    return <div className="flex flex-col gap-3">
        {params.drawer128020
            ? <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">Pacdora 128020 Details groups, values read from the current geometry: side panel glue flaps (G), sleeve glue flap (GG), cushioning wall end flaps (L5), cushioning side wall width and tray-to-sleeve spacing.</p>
            : !params.options?.slidingSurprise && <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">Values marked Reference are from the Pacdora screenshot; the current drawer geometry does not yet define those features.</p>}
        <div className="flex items-center justify-between"><h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">Flap details</h3><UnitSwitch params={params} /></div>
        <div className="flex flex-col gap-2">{drawerDetails(params).map((d) => {
            const expanded = open.includes(d.key), active = focus === d.key || d.children?.some((c) => c.key === focus);
            return <div key={d.key} className={`rounded-xl border ${active ? 'border-teal-400 bg-teal-50 text-teal-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                <button type="button" aria-expanded={d.children ? expanded : undefined} onClick={() => { setFocus(d.key); setOpen(d.children && !expanded ? [d.key] : []); }} className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm"><span className="flex items-center gap-1">{d.children && <ChevronRight className={`size-4 ${expanded ? 'rotate-90' : ''}`} />}{d.label}{d.reference && <span className="text-[10px] text-slate-400">Reference</span>}</span><span className="shrink-0 font-semibold tabular-nums">{d.value === null ? '—' : `${d.value} ${d.unit}`}</span></button>
                {expanded && d.children && <div className="border-t border-slate-200 px-3 py-1">{d.children.map((c) => <button key={c.key} type="button" disabled={c.value === null} onClick={() => setFocus(c.key)} className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs text-slate-600 hover:bg-white disabled:cursor-default"><span>{c.label}{c.reference && <span className="ml-1 text-[10px] text-slate-400">Reference</span>}</span><span>{c.value === null ? '—' : `${c.value} ${c.unit}`}</span></button>)}</div>}
            </div>;
        })}</div>
    </div>;
}
