import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import { Box, ChevronRight, Eye, HelpCircle, PanelRight, Redo2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { OnboardingCoachmark, type useOnboardingTour } from './OnboardingTour';
import DesignHistoryMenu from './DesignHistoryMenu';
import SaveControls from './SaveControls';
import ShareDialog from './ShareDialog';

type Props = {
    productName: string;
    defaultName: string;
    autosave: boolean;
    cloudAutosave?: boolean;
    readOnly: boolean;
    onEditCopy: () => void;
    onRestartTour?: () => void;
    inspectorOpen?: boolean;
    onToggleInspector?: () => void;
    tour?: ReturnType<typeof useOnboardingTour>;
    /** Extra actions before Download / Share (e.g. Get quote). */
    actions?: ReactNode;
    /** Download / Export dropdown placed between Get quote and Share. */
    exportMenu?: ReactNode;
};

function HeaderIcon({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
            className="focus-visible:ring-brand-500/60 flex size-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30"
        >
            {children}
        </button>
    );
}

/** Top app bar: brand, the design being edited, history and the save / share actions. */
export default function EditorHeader({
    productName,
    defaultName,
    autosave,
    cloudAutosave = false,
    readOnly,
    onEditCopy,
    onRestartTour,
    inspectorOpen,
    onToggleInspector,
    tour,
    actions,
    exportMenu,
}: Props) {
    const canUndo = useStore(useEditorStore.temporal, (s) => s.pastStates.length > 0);
    const canRedo = useStore(useEditorStore.temporal, (s) => s.futureStates.length > 0);
    const { undo, redo } = useEditorStore.temporal.getState();

    const headerActions = (
        <div className="flex items-center gap-1.5 sm:gap-2">
            <div className={cn('hidden items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm shadow-slate-900/[0.03] sm:flex')}>
                <HeaderIcon label="Undo (Ctrl+Z)" onClick={() => undo()} disabled={!canUndo}>
                    <Undo2 className="size-4" />
                </HeaderIcon>
                <HeaderIcon label="Redo (Ctrl+Y)" onClick={() => redo()} disabled={!canRedo}>
                    <Redo2 className="size-4" />
                </HeaderIcon>
            </div>
            <DesignHistoryMenu />
            {actions}
            {exportMenu}
            <ShareDialog />
            {onRestartTour && (
                <button
                    type="button"
                    title="Quick editor tour"
                    aria-label="Quick editor tour"
                    onClick={onRestartTour}
                    className="focus-visible:ring-brand-500/60 flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm shadow-slate-900/[0.03] transition hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                >
                    <HelpCircle className="size-[18px]" />
                </button>
            )}
            {onToggleInspector && (
                <button
                    type="button"
                    onClick={onToggleInspector}
                    aria-expanded={inspectorOpen}
                    aria-label="Toggle 3D preview & export panel"
                    className={cn(
                        'focus-visible:ring-brand-500/60 flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:outline-none xl:hidden',
                        inspectorOpen ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    )}
                >
                    <PanelRight className="size-4" />
                    <span className="hidden md:inline">3D & Export</span>
                </button>
            )}
        </div>
    );

    return (
        <header className="relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-slate-200/80 bg-white px-2.5 sm:gap-4 sm:px-4">
            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3 sm:pr-2">
                <a
                    href="/boxes"
                    title="All boxes"
                    aria-label="All boxes"
                    className="from-brand-700 to-brand-900 shadow-brand-900/30 focus-visible:ring-brand-500/60 flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md focus-visible:ring-2 focus-visible:outline-none"
                >
                    <Box className="size-6" strokeWidth={2} />
                </a>
                <div className="hidden min-w-0 w-40 leading-tight lg:block xl:w-52">
                    <div className="text-base font-bold tracking-tight text-slate-900">Dieline Studio</div>
                    <div className="flex min-w-0 items-center gap-1 text-xs text-slate-500">
                        <span className="shrink-0">Editor</span> <ChevronRight className="size-3 shrink-0" /> <span title={productName} className="min-w-0 truncate font-medium text-slate-700">{productName}</span>
                    </div>
                </div>
            </div>
            <div className="hidden h-8 w-px bg-slate-200 lg:block" />

            {readOnly ? (
                <div className="flex flex-1 items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm text-slate-700">
                        <span className="bg-brand-50 text-brand-600 flex size-7 items-center justify-center rounded-lg">
                            <Eye className="size-4" />
                        </span>
                        <span className="font-semibold">Shared design</span>
                        <span className="hidden text-slate-400 sm:inline">· view only</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onEditCopy}
                            className="from-brand-500 to-brand-700 shadow-brand-500/30 hover:to-brand-600 focus-visible:ring-brand-500/60 flex h-9 items-center rounded-xl bg-gradient-to-b px-3.5 text-sm font-semibold text-white shadow-md transition focus-visible:ring-2 focus-visible:outline-none sm:px-4"
                        >
                            Edit a copy
                        </button>
                        {onToggleInspector && (
                            <button
                                type="button"
                                onClick={onToggleInspector}
                                aria-expanded={inspectorOpen}
                                aria-label="Toggle 3D preview & export panel"
                                className={cn(
                                    'flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition xl:hidden',
                                    inspectorOpen
                                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                                )}
                            >
                                <PanelRight className="size-4" />
                                <span className="hidden md:inline">3D & Export</span>
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <SaveControls defaultName={defaultName} autosave={autosave} cloudAutosave={cloudAutosave}>
                    {tour ? (
                        <OnboardingCoachmark stepId="save-export" tour={tour}>
                            {headerActions}
                        </OnboardingCoachmark>
                    ) : (
                        headerActions
                    )}
                </SaveControls>
            )}
        </header>
    );
}
