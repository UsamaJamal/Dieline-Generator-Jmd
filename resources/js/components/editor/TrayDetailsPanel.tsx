import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { ChevronRight } from 'lucide-react';
import UnitSwitch from './UnitSwitch';
import { selfLockDetails, selfLockSubdetails } from './trayFlapMeasurements';

export default function SelfLockFlapDetails({ params }: { params: BoxParams }) {
    const focus = useEditorStore((s) => s.flapFocus);
    const setFocus = useEditorStore((s) => s.setFlapFocus);
    const open = useEditorStore((s) => s.trayOpenGroups);
    const setOpen = useEditorStore((s) => s.setTrayOpenGroups);
    const details = selfLockDetails(params);
    const children = selfLockSubdetails(params);
    const selected = focus ?? 'trayInner';
    return <div className="flex flex-col gap-3">
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">Expand a row to see its measurements on the dieline. Values follow the tray dimensions and board.</p>
        <div className="flex items-center justify-between"><h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">Flap details</h3><UnitSwitch params={params} /></div>
        <div className="flex flex-col gap-2">{details.map((detail) => {
            const subdetails = children[detail.key];
            const expanded = open.includes(detail.key);
            const active = selected === detail.key || !!subdetails?.some((child) => child.key === selected);
            return <div key={detail.key} className={`rounded-xl border ${active ? 'border-teal-400 bg-teal-50 text-teal-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                <button type="button" aria-expanded={subdetails ? expanded : undefined} aria-pressed={!subdetails ? selected === detail.key : undefined} onClick={() => { setFocus(detail.key); if (subdetails) setOpen(expanded ? open.filter((key) => key !== detail.key) : [...open, detail.key]); else setOpen([]); }} className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm">
                    <span className="flex items-center gap-1">{subdetails && <ChevronRight className={`size-4 transition-transform ${expanded ? 'rotate-90' : ''}`} />}{detail.label}</span><span className="shrink-0 font-semibold tabular-nums">{detail.value}{detail.unit && ` ${detail.unit}`}</span>
                </button>
                {expanded && subdetails && <div className="border-t border-slate-200 px-3 py-1">{subdetails.map((child) => <button key={child.key} type="button" aria-pressed={selected === child.key} onClick={() => setFocus(child.key)} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs ${selected === child.key ? 'bg-teal-100 font-semibold text-teal-900' : 'text-slate-600 hover:bg-white'}`}><span>{child.label}</span><span className="tabular-nums">{child.value} {child.unit}</span></button>)}</div>}
            </div>;
        })}</div>
    </div>;
}
