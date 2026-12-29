import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import { Minus, MousePointer2, Move, Plus, Redo2, SlidersHorizontal, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useStore } from 'zustand';
import type { CanvasController } from './DielineCanvas';

function BarButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            onClick={onClick}
            className={cn(
                'flex size-8 cursor-pointer items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-900/5 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-35',
                active && 'bg-brand-700 shadow-brand-900/25 hover:bg-brand-700 text-white shadow-sm hover:text-white',
            )}
        >
            {children}
        </button>
    );
}

function SettingSwitch({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={onToggle}
            className="flex w-full items-center gap-3 rounded-xl px-1.5 py-2 text-left text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
        >
            <span
                className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
                    checked ? 'bg-brand-700' : 'bg-slate-200',
                )}
            >
                <span
                    className={cn(
                        'inline-block size-4 rounded-full bg-white shadow-sm transition-transform',
                        checked ? 'translate-x-[18px]' : 'translate-x-0.5',
                    )}
                />
            </span>
            <span>{label}</span>
        </button>
    );
}

/**
 * Centered floating bar beneath the dieline: select/pan tool, zoom +/-, and display settings.
 */
export default function DielineBar({ controller, hideOverallDimensions = false, hideBasicDimensions = false, hideSafeLine = false, hasTurnIns = false }: { controller: RefObject<CanvasController | null>; hideOverallDimensions?: boolean; hideBasicDimensions?: boolean; hideSafeLine?: boolean; hasTurnIns?: boolean }) {
    const canUndo = useStore(useEditorStore.temporal, (s) => s.pastStates.length > 0);
    const canRedo = useStore(useEditorStore.temporal, (s) => s.futureStates.length > 0);
    const canvasTool = useEditorStore((s) => s.canvasTool);
    const setCanvasTool = useEditorStore((s) => s.setCanvasTool);
    const showOverallDimensions = useEditorStore((s) => s.showOverallDimensions);
    const toggleOverallDimensions = useEditorStore((s) => s.toggleOverallDimensions);
    const showBasicDimensions = useEditorStore((s) => s.showBasicDimensions);
    const toggleBasicDimensions = useEditorStore((s) => s.toggleBasicDimensions);
    const showBleedLine = useEditorStore((s) => s.showBleedLine);
    const toggleBleedLine = useEditorStore((s) => s.toggleBleedLine);
    const showSafeLine = useEditorStore((s) => s.showSafeLine);
    const toggleSafeLine = useEditorStore((s) => s.toggleSafeLine);
    const showTurnInWarning = useEditorStore((s) => s.showTurnInWarning);
    const toggleTurnInWarning = useEditorStore((s) => s.toggleTurnInWarning);
    const showAnnotationInfo = useEditorStore((s) => s.showAnnotationInfo);
    const toggleAnnotationInfo = useEditorStore((s) => s.toggleAnnotationInfo);

    const [settingsOpen, setSettingsOpen] = useState(false);
    const settingsWrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!settingsOpen) return;
        const onPointerDown = (e: PointerEvent) => {
            if (!settingsWrapRef.current?.contains(e.target as Node)) setSettingsOpen(false);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setSettingsOpen(false);
        };
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [settingsOpen]);

    return (
        <div
            ref={settingsWrapRef}
            className="editor-glass pointer-events-auto relative flex items-center gap-0.5 rounded-2xl border border-white/60 p-1 shadow-lg ring-1 shadow-slate-900/10 ring-slate-900/5"
        >
            <BarButton label="Select objects" active={canvasTool === 'select'} onClick={() => setCanvasTool('select')}>
                <MousePointer2 className="size-[18px]" strokeWidth={2} />
            </BarButton>
            <BarButton label="Move around the canvas" active={canvasTool === 'pan'} onClick={() => setCanvasTool('pan')}>
                <Move className="size-[18px]" strokeWidth={2} />
            </BarButton>

            <div className="mx-1 h-6 w-px bg-slate-200" />

            <BarButton label="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => useEditorStore.temporal.getState().undo()}>
                <Undo2 className="size-[18px]" strokeWidth={2} />
            </BarButton>
            <BarButton label="Redo (Ctrl+Y)" disabled={!canRedo} onClick={() => useEditorStore.temporal.getState().redo()}>
                <Redo2 className="size-[18px]" strokeWidth={2} />
            </BarButton>

            <div className="mx-1 h-6 w-px bg-slate-200" />

            <BarButton label="Zoom in" onClick={() => controller.current?.zoomIn()}>
                <Plus className="size-[18px]" strokeWidth={2} />
            </BarButton>
            <BarButton label="Zoom out" onClick={() => controller.current?.zoomOut()}>
                <Minus className="size-[18px]" strokeWidth={2} />
            </BarButton>

            <div className="mx-1 h-6 w-px bg-slate-200" />

            <button
                type="button"
                title="Display settings"
                aria-label="Display settings"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((v) => !v)}
                className={cn(
                    'flex size-8 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-900/5 hover:text-slate-950',
                    settingsOpen && 'bg-slate-900/5 text-slate-950',
                )}
            >
                <SlidersHorizontal className="size-[18px]" strokeWidth={1.9} />
            </button>

            {settingsOpen && (
                <div
                    role="dialog"
                    aria-label="Dieline display settings"
                    className="absolute top-full right-0 z-30 mt-3 w-64 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xl shadow-slate-900/15"
                >
                    {!hideOverallDimensions && <SettingSwitch label="Show overall dimensions" checked={showOverallDimensions} onToggle={toggleOverallDimensions} />}
                    {!hideBasicDimensions && <SettingSwitch label="Show basic dimensions" checked={showBasicDimensions} onToggle={toggleBasicDimensions} />}
                    <SettingSwitch label="Show bleed line" checked={showBleedLine} onToggle={toggleBleedLine} />
                    {!hideSafeLine && <SettingSwitch label="Show safe line" checked={showSafeLine} onToggle={toggleSafeLine} />}
                    {hasTurnIns && <SettingSwitch label="Show turn-in zone" checked={showTurnInWarning} onToggle={toggleTurnInWarning} />}
                    <SettingSwitch label="Show annotation information" checked={showAnnotationInfo} onToggle={toggleAnnotationInfo} />
                </div>
            )}
        </div>
    );
}

/** Top-left line-type legend shown when "Show annotation information" is enabled. */
export function AnnotationLegend({ hideSafeLine = false }: { hideSafeLine?: boolean } = {}) {
    const showAnnotationInfo = useEditorStore((s) => s.showAnnotationInfo);
    const showBleedLine = useEditorStore((s) => s.showBleedLine);
    const showCutCrease = useEditorStore((s) => s.showCutCrease);
    const showSafeLine = useEditorStore((s) => s.showSafeLine);

    if (!showAnnotationInfo) return null;

    const rows = [
        ...(showBleedLine ? [{ label: 'Bleed', color: '#22c55e', dashed: false }] : []),
        ...(showCutCrease
            ? [
                  { label: 'Cut', color: '#1e3a8a', dashed: false },
                  { label: 'Crease', color: '#ef4444', dashed: true },
              ]
            : []),
        ...(!hideSafeLine && showSafeLine ? [{ label: 'Safe', color: '#0ea5e9', dashed: true }] : []),
    ];

    if (!rows.length) return null;

    return (
        <div className="pointer-events-none flex w-fit flex-col items-start gap-2 rounded-lg bg-white/80 px-3 py-3 text-xs font-medium text-slate-600 shadow-sm backdrop-blur-sm">
            {rows.map((row) => (
                <div key={row.label} className="flex items-center gap-2">
                    <span
                        className="inline-block w-5 border-t-2"
                        style={{ borderColor: row.color, borderTopStyle: row.dashed ? 'dashed' : 'solid' }}
                    />
                    <span className="whitespace-nowrap">{row.label}</span>
                </div>
            ))}
        </div>
    );
}
