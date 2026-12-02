import {
    clearDesignHistory,
    deleteDesignHistoryEntry,
    formatDesignSummary,
    readDesignHistory,
    type DesignHistoryEntry,
} from '@/lib/designHistory';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import { Box, History, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

function formatSavedTime(iso: string): string {
    try {
        const d = new Date(iso);
        const now = new Date();
        const sameDay = d.toDateString() === now.toDateString();
        return sameDay
            ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
        return '';
    }
}

export default function DesignHistoryMenu() {
    const [open, setOpen] = useState(false);
    const [entries, setEntries] = useState<DesignHistoryEntry[]>(() => (typeof window === 'undefined' ? [] : readDesignHistory()));
    const menuRef = useRef<HTMLDivElement>(null);

    const refresh = () => setEntries(readDesignHistory());

    useEffect(() => {
        if (!open) return;
        refresh();
        const onPointerDown = (e: PointerEvent) => {
            if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const restore = (entry: DesignHistoryEntry) => {
        useEditorStore.getState().loadDesign(entry.design, { id: entry.designId, name: entry.name, baseline: null });
        setOpen(false);
    };

    const remove = (id: string) => {
        setEntries(deleteDesignHistoryEntry(id));
    };

    const clearAll = () => {
        clearDesignHistory();
        setEntries([]);
    };

    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label="Design history"
                title="Design history (saved in browser cache)"
                className={cn(
                    'focus-visible:ring-brand-500/60 flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold shadow-sm shadow-slate-900/[0.03] transition focus-visible:ring-2 focus-visible:outline-none sm:px-3',
                    open
                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900',
                )}
            >
                <History className="size-4" />
                <span className="hidden md:inline">History</span>
            </button>

            {open && (
                <div className="absolute top-12 right-0 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
                    <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
                        <div>
                            <p className="text-xs font-bold text-slate-900">Design history</p>
                            <p className="text-[10.5px] text-slate-500">Saved in browser cache</p>
                        </div>
                        {entries.length > 0 && (
                            <button
                                type="button"
                                onClick={clearAll}
                                className="text-[11px] font-medium text-rose-600 transition hover:text-rose-700"
                            >
                                Clear all
                            </button>
                        )}
                    </div>

                    <div className="max-h-80 overflow-y-auto p-2 [scrollbar-width:thin]">
                        {entries.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-8 text-center text-slate-400">
                                <History className="mb-2 size-6 opacity-50" />
                                <p className="text-xs font-medium text-slate-600">No cached designs yet</p>
                                <p className="mt-0.5 text-[11px]">Boxes you customize will appear here automatically.</p>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-1">
                                {entries.map((entry) => (
                                    <div
                                        key={entry.id}
                                        className="group flex items-center gap-2 rounded-xl border border-transparent p-2 transition hover:border-brand-200 hover:bg-brand-50/40"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => restore(entry)}
                                            className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                                        >
                                            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                                                <Box className="size-4" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-xs font-semibold text-slate-800">{entry.name}</span>
                                                <span className="block truncate text-[10.5px] text-slate-500">{formatDesignSummary(entry.design)}</span>
                                                <span className="block text-[10px] text-slate-400">{formatSavedTime(entry.savedAt)}</span>
                                            </span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => remove(entry.id)}
                                            aria-label={`Delete ${entry.name}`}
                                            title="Remove from history"
                                            className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-70 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                                        >
                                            <Trash2 className="size-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
