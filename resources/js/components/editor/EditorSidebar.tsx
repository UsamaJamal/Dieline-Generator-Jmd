import { cn } from '@/lib/utils';
import { useEditorStore, type EditorTab } from '@/store/useEditorStore';
import { ChevronsLeft, ChevronsRight, CloudUpload, Lightbulb, Package, QrCode, Ruler, Shapes, Type, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { OnboardingCoachmark, type useOnboardingTour } from './OnboardingTour';

const TABS: { id: EditorTab; label: string; title: string; hint: string; icon: LucideIcon; comingIn?: string }[] = [
    { id: 'box', label: 'Box Styles', title: 'Box Styles', hint: 'Choose a pre-made style or start from scratch', icon: Package },
    { id: 'basics', label: 'Dimensions', title: 'Dimensions', hint: 'Size, thickness and board material', icon: Ruler },
    { id: 'uploads', label: 'Uploads', title: 'Uploads', hint: 'Your logos and artwork', icon: CloudUpload },
    { id: 'elements', label: 'Shapes', title: 'Shapes', hint: 'Shapes to build with', icon: Shapes },
    { id: 'text', label: 'Text', title: 'Text', hint: 'Headings, combos, quick text', icon: Type },
    {
        id: 'inspirations',
        label: 'Design Ideas',
        title: 'Design Ideas',
        hint: 'Ready-made looks',
        icon: Lightbulb,
        comingIn: 'Ready-made design ideas arrive after the MVP.',
    },
    {
        id: 'qr',
        label: 'QR / Code',
        title: 'QR & barcodes',
        hint: 'Scannable codes',
        icon: QrCode,
    },
];

/**
 * Dark tool rail plus the panel of the active tool.
 * On desktop (xl+), the panel sits inline; on tablet/narrow screens, it acts as a collapsible
 * slide-over drawer so the 2D canvas keeps maximum workspace. "Collapse" hides the panel on
 * desktop too; picking a tool opens it again. `footer` stays under every tool's panel.
 */
export default function EditorSidebar({
    panels,
    tour,
    footer,
}: {
    panels: Partial<Record<EditorTab, ReactNode>>;
    tour?: ReturnType<typeof useOnboardingTour>;
    footer?: ReactNode;
}) {
    const activeTab = useEditorStore((s) => s.activeTab);
    const setActiveTab = useEditorStore((s) => s.setActiveTab);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const tab = TABS.find((t) => t.id === activeTab) ?? TABS[0];
    const panel = panels[tab.id];

    const onSelectTab = (id: EditorTab) => {
        if (collapsed) {
            setCollapsed(false);
            setActiveTab(id);
            return;
        }
        if (id === activeTab) {
            setMobileOpen((open) => !open);
        } else {
            setActiveTab(id);
            setMobileOpen(true);
        }
    };

    /** Desktop: hide / show the panel. Smaller screens: close the drawer. */
    const toggleCollapsed = () => {
        if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches) setCollapsed((c) => !c);
        else setMobileOpen(false);
    };

    const navContent = (
        <nav
            className="from-brand-800 via-brand-900 to-brand-950 relative z-30 flex h-full w-[68px] shrink-0 flex-col items-center gap-1.5 overflow-y-auto bg-gradient-to-b py-3 [scrollbar-width:none] sm:w-[84px] sm:py-4"
            aria-label="Editor tools"
        >
            {TABS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                    <button
                        key={id}
                        type="button"
                        onClick={() => onSelectTab(id)}
                        aria-pressed={active}
                        className={cn(
                            'group focus-visible:ring-brand-300 relative flex w-[58px] flex-col items-center gap-1.5 rounded-2xl py-1.5 text-center text-[11px] leading-tight transition focus-visible:ring-2 focus-visible:outline-none sm:w-[70px]',
                            active ? 'font-semibold text-white' : 'text-brand-100/75 font-medium hover:text-white',
                        )}
                    >
                        {active && (
                            <span className="from-brand-200 to-brand-400 shadow-brand-300/60 absolute top-1/2 -left-1.5 h-9 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b shadow-[0_0_10px] sm:-left-[7px]" />
                        )}
                        {/* Icon tile: frosted glass when idle, a lit white tile with a duotone icon when active. */}
                        <span
                            className={cn(
                                'relative flex size-10 items-center justify-center rounded-[13px] transition duration-200',
                                active
                                    ? 'to-brand-100 text-brand-700 shadow-brand-950/40 bg-gradient-to-br from-white shadow-lg ring-1 ring-white/70'
                                    : 'bg-white/[0.06] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] ring-1 ring-white/[0.09] group-hover:-translate-y-0.5 group-hover:bg-white/[0.12] group-hover:ring-white/20',
                            )}
                        >
                            <Icon
                                className={cn('size-5 transition', active ? 'fill-brand-300/45' : 'fill-white/[0.07] group-hover:fill-white/15')}
                                strokeWidth={active ? 2 : 1.75}
                            />
                        </span>
                        {label}
                    </button>
                );
            })}
            <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={collapsed ? 'Expand tool panel' : 'Collapse tool panel'}
                className="group focus-visible:ring-brand-300 text-brand-100/75 mt-auto flex w-[58px] shrink-0 flex-col items-center gap-1.5 rounded-2xl py-1.5 text-[11px] font-medium transition hover:text-white focus-visible:ring-2 focus-visible:outline-none sm:w-[70px]"
            >
                <span className="flex size-10 items-center justify-center rounded-[13px] border border-dashed border-white/15 transition group-hover:border-white/30 group-hover:bg-white/[0.08]">
                    {collapsed ? (
                        <ChevronsRight className="size-[22px]" strokeWidth={1.7} />
                    ) : (
                        <ChevronsLeft className="size-[22px]" strokeWidth={1.7} />
                    )}
                </span>
                {collapsed ? 'Expand' : 'Collapse'}
            </button>
        </nav>
    );

    return (
        <aside className="relative flex h-full shrink-0">
            {tour ? (
                <OnboardingCoachmark stepId="tools" tour={tour} className="flex h-full">
                    {navContent}
                </OnboardingCoachmark>
            ) : (
                navContent
            )}

            {mobileOpen && (
                <div
                    aria-hidden
                    onClick={() => setMobileOpen(false)}
                    className="fixed inset-0 top-16 z-20 bg-slate-950/25 backdrop-blur-[1px] xl:hidden"
                />
            )}

            <div
                className={cn(
                    'fixed inset-y-0 top-16 left-[68px] z-30 flex w-[288px] flex-col border-r border-slate-200/80 bg-white shadow-2xl transition-transform duration-200 ease-out sm:left-[84px] sm:w-[300px] xl:static xl:z-auto xl:translate-x-0 xl:shadow-none',
                    mobileOpen ? 'translate-x-0' : '-translate-x-[calc(100%+6rem)] xl:translate-x-0',
                    collapsed && 'xl:hidden',
                )}
            >
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-5 pt-4 pb-3.5 sm:pt-5 sm:pb-4">
                    <div>
                        <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900">
                            <tab.icon className="size-5 text-slate-700" strokeWidth={1.9} />
                            {tab.title}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">{tab.hint}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        aria-label="Close tools drawer"
                        className="focus-visible:ring-brand-500/60 flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:outline-none xl:hidden"
                    >
                        <X className="size-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4 [scrollbar-width:thin]">
                    {panel ?? (
                        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-8 text-center">
                            <span className="text-brand-500 flex size-11 items-center justify-center rounded-2xl bg-white shadow-sm">
                                <tab.icon className="size-5" />
                            </span>
                            <p className="text-xs leading-relaxed text-slate-500">{tab.comingIn}</p>
                        </div>
                    )}
                </div>
                {footer}
            </div>
        </aside>
    );
}
