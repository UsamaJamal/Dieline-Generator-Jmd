import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

export const ONBOARDING_STORAGE_KEY = 'dieline-editor:onboarding-done';

export type OnboardingStepId = 'tools' | 'sheet-controls' | 'canvas' | 'preview-3d' | 'save-export';

export type OnboardingStep = {
    id: OnboardingStepId;
    title: string;
    description: string;
    side: 'top' | 'right' | 'bottom' | 'left';
};

export const ONBOARDING_STEPS: OnboardingStep[] = [
    {
        id: 'tools',
        title: 'Design tools',
        description: 'Choose your box style and dimensions, upload artwork, or add icons, patterns, text, and QR/barcodes.',
        side: 'right',
    },
    {
        id: 'sheet-controls',
        title: 'Sheet & part controls',
        description: 'Switch between Outside and Inside printing, pick rigid box parts, or toggle turn-in warnings.',
        side: 'bottom',
    },
    {
        id: 'canvas',
        title: '2D dieline canvas',
        description: 'Click panels to colour them, drag artwork onto the sheet, and use shortcuts like Ctrl+Z, Ctrl+D, and Arrow keys.',
        side: 'bottom',
    },
    {
        id: 'preview-3d',
        title: 'Live 3D & export',
        description: 'Test folding in real time, preview lamination/foil finishes, and download layered SVG or 300 DPI print PDFs.',
        side: 'left',
    },
    {
        id: 'save-export',
        title: 'Autosave, share & quote',
        description: 'Your work is backed up automatically. Save to the cloud, share a read-only link, or request a factory quote.',
        side: 'bottom',
    },
];

export function isOnboardingDismissed(): boolean {
    if (typeof window === 'undefined') return true;
    try {
        return localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
    } catch {
        return false;
    }
}

export function setOnboardingDismissed(done: boolean): void {
    if (typeof window === 'undefined') return;
    try {
        if (done) localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
        else localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    } catch {
        // Private mode / blocked storage: keep state in memory only.
    }
}

export function useOnboardingTour(disabled = false) {
    const [active, setActive] = useState<boolean>(() => !disabled && !isOnboardingDismissed());
    const [stepIndex, setStepIndex] = useState(0);

    useEffect(() => {
        if (disabled) setActive(false);
    }, [disabled]);

    const dismiss = useCallback(() => {
        setActive(false);
        setOnboardingDismissed(true);
    }, []);

    const next = useCallback(() => {
        setStepIndex((i) => {
            if (i + 1 >= ONBOARDING_STEPS.length) {
                setActive(false);
                setOnboardingDismissed(true);
                return i;
            }
            return i + 1;
        });
    }, []);

    const prev = useCallback(() => {
        setStepIndex((i) => Math.max(0, i - 1));
    }, []);

    const restart = useCallback(() => {
        if (disabled) return;
        setOnboardingDismissed(false);
        setStepIndex(0);
        setActive(true);
    }, [disabled]);

    const currentStep = active ? (ONBOARDING_STEPS[stepIndex] ?? null) : null;

    return {
        active,
        stepIndex,
        totalSteps: ONBOARDING_STEPS.length,
        currentStep,
        next,
        prev,
        dismiss,
        restart,
    };
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
    return <TooltipProvider delayDuration={250}>{children}</TooltipProvider>;
}

/** Lightweight hover tooltip powered by @radix-ui/react-tooltip. */
export function EditorTooltip({
    label,
    children,
    side = 'bottom',
}: {
    label: string;
    children: ReactNode;
    side?: 'top' | 'right' | 'bottom' | 'left';
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent side={side} className="rounded-lg border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg">
                {label}
            </TooltipContent>
        </Tooltip>
    );
}

/** Anchored coachmark tooltip shown during the first-time onboarding tour. */
export function OnboardingCoachmark({
    stepId,
    tour,
    children,
    className,
}: {
    stepId: OnboardingStepId;
    tour: ReturnType<typeof useOnboardingTour>;
    children: ReactNode;
    className?: string;
}) {
    const isCurrent = tour.active && tour.currentStep?.id === stepId;
    const step = tour.currentStep;
    const isFirst = tour.stepIndex === 0;
    const isLast = tour.stepIndex === tour.totalSteps - 1;

    return (
        <Tooltip open={isCurrent}>
            <TooltipTrigger asChild>
                <div className={cn(className, isCurrent && 'ring-brand-500 relative z-40 rounded-2xl ring-2 ring-offset-2 ring-offset-slate-100')}>
                    {children}
                </div>
            </TooltipTrigger>
            {isCurrent && step && (
                <TooltipContent
                    side={step.side}
                    sideOffset={10}
                    collisionPadding={16}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="pointer-events-auto z-[100] w-72 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl shadow-slate-900/15"
                >
                    <div className="flex items-start justify-between gap-2">
                        <div className="text-brand-600 flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase">
                            <Sparkles className="size-3.5" />
                            Step {tour.stepIndex + 1} of {tour.totalSteps}
                        </div>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                tour.dismiss();
                            }}
                            aria-label="Skip onboarding tour"
                            className="focus-visible:ring-brand-500/60 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:outline-none"
                        >
                            <X className="size-3.5" />
                        </button>
                    </div>
                    <h4 className="mt-1.5 text-sm font-bold text-slate-900">{step.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{step.description}</p>
                    <div className="mt-3.5 flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                tour.dismiss();
                            }}
                            className="focus-visible:ring-brand-500/60 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:outline-none"
                        >
                            Skip tour
                        </button>
                        <div className="flex items-center gap-1.5">
                            {!isFirst && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        tour.prev();
                                    }}
                                    className="focus-visible:ring-brand-500/60 flex items-center gap-0.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:outline-none"
                                >
                                    <ChevronLeft className="size-3.5" />
                                    Back
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    tour.next();
                                }}
                                className="hover:bg-brand-600 focus-visible:ring-brand-500/60 flex items-center gap-0.5 rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white transition focus-visible:ring-2 focus-visible:outline-none"
                            >
                                {isLast ? 'Done' : 'Next'}
                                {!isLast && <ChevronRight className="size-3.5" />}
                            </button>
                        </div>
                    </div>
                </TooltipContent>
            )}
        </Tooltip>
    );
}
