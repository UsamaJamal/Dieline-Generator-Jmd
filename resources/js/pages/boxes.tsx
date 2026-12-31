import BoxCard from '@/components/boxes/BoxCard';
import CategoryNav from '@/components/boxes/CategoryNav';
import FlatDieline from '@/components/boxes/FlatDieline';
import type { BoxCategory, BoxView, CatalogueBox } from '@/components/boxes/types';
import { useBoxModels } from '@/components/boxes/useBoxModels';
import { cn } from '@/lib/utils';
import { Head, Link } from '@inertiajs/react';
import { Box, Cuboid, PencilRuler, Scissors, Search, X } from 'lucide-react';
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

/** Cards rendered at first, and each time the visitor scrolls to the end of the grid. */
const PAGE = 24;

const ThumbnailRenderer = lazy(() => import('@/components/preview3d/ThumbnailRenderer'));

/** Without WebGL the cards keep their flat sheets. */
class No3D extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError = () => ({ failed: true });
    render = () => (this.state.failed ? null : this.props.children);
}

type Construction = CatalogueBox['construction'];
const BOARDS: { key: Construction | 'all'; label: string }[] = [
    { key: 'all', label: 'Any board' },
    { key: 'folding', label: 'Folding' },
    { key: 'corrugated', label: 'Corrugated' },
    { key: 'rigid', label: 'Rigid' },
];
const VIEWS: { key: BoxView; label: string; icon: typeof Box }[] = [
    { key: '3d', label: '3D', icon: Cuboid },
    { key: 'flat', label: 'Flat', icon: Scissors },
];

type Props = { products: CatalogueBox[]; categories: BoxCategory[]; category: string | null };

/** The box library: every box by what it is used for, each opening in the editor. */
export default function BoxesPage({ products, categories, category }: Props) {
    const [query, setQuery] = useState('');
    const [pickedBoard, setBoard] = useState<Construction | 'all'>('all');
    const [view, setView] = useState<BoxView>('3d');

    const current = categories.find((c) => c.key === category);
    const inCategory = category ? products.filter((p) => p.categories.includes(category)) : products;
    // A board this category has no boxes of does not empty it.
    const boards = BOARDS.filter((b) => b.key === 'all' || inCategory.some((p) => p.construction === b.key));
    const board = boards.some((b) => b.key === pickedBoard) ? pickedBoard : 'all';
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = inCategory.filter((p) => {
        const text = `${p.name} ${p.style.replace(/-/g, ' ')}`.toLowerCase();
        return (board === 'all' || p.construction === board) && words.every((w) => text.includes(w));
    });
    // Render the grid a page at a time: building every card's dieline model and flat
    // sheet up front (153 boxes) froze the page. More cards load as the visitor scrolls.
    const [limit, setLimit] = useState(PAGE);
    useEffect(() => setLimit(PAGE), [query, board, category]);
    const page = shown.slice(0, limit);
    const sentinel = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = sentinel.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) setLimit((n) => n + PAGE);
            },
            { rootMargin: '600px 0px' },
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [page.length, shown.length]);
    const { models, job, onReady, pictureOf, watch, onScreen } = useBoxModels(products, page, 2);
    const art = models.get(inCategory[0]?.id ?? -1);

    const title = current?.label ?? 'All boxes';
    const clear = () => {
        setQuery('');
        setBoard('all');
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={current ? `${current.label} boxes` : 'Box library'} />
            <No3D>
                <Suspense fallback={null}>{job && <ThumbnailRenderer job={job} onReady={onReady} dpr={2} />}</Suspense>
            </No3D>

            <header className="border-b border-slate-200/80 bg-white">
                <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
                    <Link href="/boxes" className="flex items-center gap-3">
                        <span className="from-brand-700 to-brand-900 flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md">
                            <Box className="size-6" strokeWidth={2} />
                        </span>
                        <span className="leading-tight">
                            <span className="block text-base font-bold tracking-tight">Dieline Studio</span>
                            <span className="block text-xs text-slate-500">Box library</span>
                        </span>
                    </Link>
                    <a
                        href="/editor"
                        className="bg-brand-700 hover:bg-brand-800 focus-visible:ring-brand-500/50 flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition focus-visible:ring-4 focus-visible:outline-none"
                    >
                        <PencilRuler className="size-4" /> Open editor
                    </a>
                </div>
            </header>

            <section className="from-brand-950 via-brand-900 to-brand-700 relative overflow-hidden bg-gradient-to-r text-white">
                {art && <FlatDieline result={art.result} className="absolute top-1/2 right-[4%] hidden h-[150%] w-[34%] -translate-y-1/2 -rotate-6 text-white/25 md:block" />}
                <div className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-11">
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
                    <p className="text-brand-100 mt-2 max-w-xl text-sm sm:text-base">
                        {current?.description ?? 'Pick a box, set your own size, and print or download its dieline.'}
                    </p>
                    <label className="mt-6 flex h-12 max-w-xl items-center gap-3 rounded-2xl bg-white px-4 text-slate-900 shadow-lg shadow-black/10 focus-within:ring-4 focus-within:ring-white/30">
                        <Search className="size-5 shrink-0 text-slate-400" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={`Search ${current ? current.label.toLowerCase() : 'all boxes'}…`}
                            aria-label="Search boxes"
                            className="h-full w-full min-w-0 bg-transparent text-base outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
                        />
                        {query && (
                            <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="rounded-lg p-1 text-slate-400 hover:text-slate-700">
                                <X className="size-4" />
                            </button>
                        )}
                    </label>
                </div>
            </section>

            <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-8 lg:py-8">
                <aside className="lg:sticky lg:top-6 lg:self-start">
                    <CategoryNav categories={categories} active={category} total={products.length} />
                </aside>

                <main>
                    <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                        <p className="text-sm text-slate-500" aria-live="polite">
                            <span className="font-semibold text-slate-900 tabular-nums">{shown.length}</span> {shown.length === 1 ? 'box' : 'boxes'}
                        </p>
                        <div role="radiogroup" aria-label="Board" className="flex flex-wrap gap-1.5 sm:ml-auto">
                            {boards.map(({ key, label }) => (
                                <button
                                    key={key}
                                    type="button"
                                    role="radio"
                                    aria-checked={board === key}
                                    onClick={() => setBoard(key)}
                                    className={cn(
                                        'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                                        board === key ? 'border-brand-700 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <div role="radiogroup" aria-label="Show boxes as" className="flex rounded-xl border border-slate-200 bg-white p-1">
                            {VIEWS.map(({ key, label, icon: Icon }) => (
                                <button
                                    key={key}
                                    type="button"
                                    role="radio"
                                    aria-checked={view === key}
                                    onClick={() => setView(key)}
                                    className={cn(
                                        'flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition',
                                        view === key ? 'bg-brand-700 text-white' : 'text-slate-600 hover:text-slate-900',
                                    )}
                                >
                                    <Icon className="size-3.5" /> {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {shown.length > 0 ? (
                        <>
                            <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
                                {page.map((box) => (
                                    <li key={box.id} ref={watch(box.id)} className="grid">
                                        <BoxCard
                                            box={box}
                                            model={onScreen.has(box.id) ? (models.get(box.id) ?? null) : null}
                                            picture={pictureOf(box)}
                                            view={view}
                                        />
                                    </li>
                                ))}
                            </ul>
                            {page.length < shown.length && (
                                <div ref={sentinel} className="flex justify-center pt-8">
                                    <button
                                        type="button"
                                        onClick={() => setLimit((n) => n + PAGE)}
                                        className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-300"
                                    >
                                        Show more boxes ({shown.length - page.length} more)
                                    </button>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                            <p className="font-semibold">No box matches this search</p>
                            <p className="mt-1 text-sm text-slate-500">Try another word, or look through all the boxes.</p>
                            <div className="mt-4 flex justify-center gap-2 text-sm font-semibold">
                                <button type="button" onClick={clear} className="bg-brand-700 rounded-xl px-4 py-2 text-white">
                                    Clear filters
                                </button>
                                {category && (
                                    <Link href="/boxes" only={['category']} preserveState preserveScroll className="rounded-xl border border-slate-200 px-4 py-2 text-slate-700">
                                        Search all boxes
                                    </Link>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
