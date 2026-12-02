import { ApiError, saveDesign } from '@/lib/api';
import { replaceUrl } from '@/lib/url';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { Design } from '@/types/design';
import { Check, Loader2, Pencil, RotateCcw, Save } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Saving (Dev 2 UI on Dev 4's /api/designs):
 * - "Save" stores the design on the server; the URL becomes /editor/...?design={id} so a
 *   reload or bookmark reopens it.
 * - Authenticated users and linked designs also autosave to the server after a short debounce.
 * - Every change is also kept as a local draft (localStorage), offered back after a reload or
 *   when offline/network errors prevent server saving.
 */

export const DRAFT_KEY = 'dieline-editor:draft';
const DRAFT_DEBOUNCE_MS = 800;
const CLOUD_AUTOSAVE_DEBOUNCE_MS = 2500;

export type Draft = { design: Design; designId: number | null; name: string; savedAt: string };

export function readDraft(): Draft | null {
    try {
        const raw = localStorage.getItem(DRAFT_KEY);
        const draft = raw ? (JSON.parse(raw) as Draft) : null;
        return draft?.design?.source ? draft : null;
    } catch {
        return null;
    }
}

export function clearDraft(): void {
    try {
        localStorage.removeItem(DRAFT_KEY);
    } catch {
        // Storage can be blocked (private mode); drafts are best effort.
    }
}

/** A draft is worth offering only if the customer actually designed something. */
export function draftHasWork(draft: Draft): boolean {
    const d = draft.design;
    const partWork = Object.values(d.parts ?? {}).some((p) => (p?.outside?.length ?? 0) > 0 || (p?.inside?.length ?? 0) > 0);
    return (
        d.outside.length > 0 || d.inside.length > 0 || partWork || d.source.kind === 'uploaded-dieline' || Object.keys(d.faceColors ?? {}).length > 0
    );
}

function setDesignInUrl(id: number) {
    const url = new URL(window.location.href);
    url.searchParams.set('design', String(id));
    replaceUrl(url);
}

export type SaveControlsProps = {
    defaultName: string;
    autosave?: boolean;
    cloudAutosave?: boolean;
    children?: ReactNode;
};

/** `autosave` is off while the restore-draft banner is open, so the old draft is not overwritten. */
export default function SaveControls({ defaultName, autosave = true, cloudAutosave = false, children }: SaveControlsProps) {
    const design = useEditorStore((s) => s.design);
    const meta = useEditorStore((s) => s.designMeta);
    const setDesignMeta = useEditorStore((s) => s.setDesignMeta);
    const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
    const [error, setError] = useState<string | null>(null);
    const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
    const savingRef = useRef(false);
    const designId = meta.id;
    const name = meta.name || defaultName;
    const dirty = meta.baseline !== design;
    const hasWork = draftHasWork({ design, designId, name, savedAt: '' });
    const shouldCloudAutosave = autosave && dirty && (designId !== null || (cloudAutosave && hasWork));

    // Local draft backup a moment after each change.
    useEffect(() => {
        if (!autosave) return;
        const timer = window.setTimeout(() => {
            try {
                const savedAt = new Date().toISOString();
                const draft: Draft = { design, designId, name, savedAt };
                localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
                setDraftSavedAt(savedAt);
            } catch {
                // Quota or private mode: nothing to do.
            }
        }, DRAFT_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [design, designId, name, autosave]);

    const save = useCallback(async () => {
        if (savingRef.current) return;
        savingRef.current = true;
        const current = useEditorStore.getState().design;
        const latestMeta = useEditorStore.getState().designMeta;
        const targetName = (latestMeta.name || defaultName).trim() || defaultName;
        setStatus('saving');
        setError(null);
        try {
            const { data } = await saveDesign(latestMeta.id, targetName, current);
            setDesignInUrl(data.id);
            setDesignMeta({ id: data.id, name: data.name, baseline: current });
            clearDraft();
            setDraftSavedAt(null);
            setStatus('idle');
        } catch (e) {
            const err = e as ApiError;
            setError(Object.values(err.errors ?? {})[0]?.[0] ?? err.message);
            setStatus('error');
        } finally {
            savingRef.current = false;
        }
    }, [defaultName, setDesignMeta]);

    // Debounced backend autosave when authenticated or already linked to a saved design.
    useEffect(() => {
        if (!shouldCloudAutosave) return;
        const timer = window.setTimeout(() => {
            void save();
        }, CLOUD_AUTOSAVE_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [shouldCloudAutosave, design, name, save]);

    // Warn before closing/reloading if there are unsaved cloud changes or a failed save.
    useEffect(() => {
        if (!dirty && status !== 'saving' && status !== 'error') return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [dirty, status]);

    // Ctrl/Cmd + S
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                void save();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [save]);

    const label =
        status === 'saving'
            ? 'Saving…'
            : status === 'error'
              ? 'Save failed'
              : dirty
                ? designId
                    ? 'Unsaved changes'
                    : draftSavedAt
                      ? 'Draft saved locally'
                      : 'Unsaved changes'
                : 'Saved';

    const tone = status === 'error' ? 'error' : dirty ? 'dirty' : 'saved';

    return (
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:gap-4">
            {/* Design name, edited in place, with its save state underneath. */}
            <div className="flex min-w-0 flex-col">
                <label className="group flex min-w-0 items-center gap-1">
                    <input
                        value={name}
                        onChange={(e) => setDesignMeta({ name: e.target.value })}
                        aria-label="Design name"
                        maxLength={120}
                        className="focus-visible:ring-brand-500/60 w-36 max-w-full truncate rounded-md bg-transparent px-1.5 py-0.5 text-[15px] font-bold tracking-tight text-slate-900 transition outline-none hover:bg-slate-100 focus:bg-slate-100 focus-visible:ring-2 sm:w-52 lg:w-60"
                    />
                    <Pencil className="hidden size-3.5 shrink-0 text-slate-400 transition group-hover:text-slate-600 sm:block" aria-hidden />
                </label>
                <div className="flex items-center gap-1.5 px-1.5 text-[11px] whitespace-nowrap text-slate-500">
                    <span title={error ?? undefined} className="flex items-center gap-1.5">
                        {tone === 'saved' ? (
                            <span className="flex size-3.5 items-center justify-center rounded-full bg-emerald-500 text-white">
                                <Check className="size-2.5" strokeWidth={3} />
                            </span>
                        ) : (
                            <span className={cn('inline-block size-1.5 rounded-full', tone === 'error' ? 'bg-rose-500' : 'bg-amber-500')} />
                        )}
                        <span className={cn(tone === 'error' && 'font-medium text-rose-600')}>{label}</span>
                        {status === 'saving' && <Loader2 className="size-3 animate-spin text-slate-400" />}
                    </span>
                    {status === 'error' && (
                        <button
                            type="button"
                            onClick={() => void save()}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:ring-2 focus-visible:ring-rose-500/50 focus-visible:outline-none"
                        >
                            <RotateCcw className="size-2.5" />
                            Retry
                        </button>
                    )}
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {children}
                <button
                    type="button"
                    onClick={() => void save()}
                    disabled={status === 'saving'}
                    title="Save (Ctrl+S)"
                    className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b from-violet-500 to-violet-700 px-3 text-sm font-semibold text-white shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_6px_16px_-6px_rgba(109,40,217,0.7)] transition hover:from-violet-500 hover:to-violet-600 focus-visible:ring-2 focus-visible:ring-violet-500/70 focus-visible:outline-none disabled:opacity-60 sm:px-5"
                >
                    {tone === 'saved' && status !== 'saving' ? <Check className="size-4" /> : <Save className="size-4" />}
                    <span className="hidden sm:inline">Save</span>
                </button>
            </div>
        </div>
    );
}

/** Offers the local draft back after a reload (only when no saved design was opened). */
export function DraftBanner({ draft, onRestore, onDiscard }: { draft: Draft; onRestore: () => void; onDiscard: () => void }) {
    const when = new Date(draft.savedAt);
    return (
        <div className="editor-glass pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-amber-200/80 px-3.5 py-2 text-xs text-amber-900 shadow-lg shadow-amber-900/5 sm:gap-3 sm:py-2.5">
            <span>
                You have an unsaved draft from {when.toLocaleDateString()} {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
            </span>
            <div className="flex items-center gap-1.5">
                <button
                    type="button"
                    onClick={onRestore}
                    className="rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-white transition hover:bg-amber-600 focus-visible:ring-2 focus-visible:ring-amber-600/60 focus-visible:outline-none"
                >
                    Restore
                </button>
                <button
                    type="button"
                    onClick={onDiscard}
                    className="rounded-lg px-2 py-1 font-medium transition hover:bg-amber-100 focus-visible:ring-2 focus-visible:ring-amber-600/60 focus-visible:outline-none"
                >
                    Discard
                </button>
            </div>
        </div>
    );
}
