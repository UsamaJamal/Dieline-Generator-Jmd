import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { Boxes, Cookie, Gift, LayoutGrid, Mail, PartyPopper, ShoppingBag, Sparkles, Store, Truck, type LucideIcon } from 'lucide-react';
import type { BoxCategory } from './types';

const ICONS: Record<string, LucideIcon> = {
    gift: Gift,
    food: Cookie,
    beauty: Sparkles,
    retail: Store,
    shipping: Truck,
    party: PartyPopper,
    trays: LayoutGrid,
    bags: Mail,
};

/** The library's categories: a column on large screens, a row to swipe on small ones. */
export default function CategoryNav({ categories, active, total }: { categories: BoxCategory[]; active: string | null; total: number }) {
    const items = [{ key: null, label: 'All boxes', count: total }, ...categories];

    // On small screens the row may start with the current category out of sight.
    const row = useRef<HTMLElement>(null);
    useEffect(() => {
        const link = row.current?.querySelector<HTMLElement>('[aria-current]');
        if (row.current && link) row.current.scrollTo({ left: link.offsetLeft - (row.current.clientWidth - link.offsetWidth) / 2, behavior: 'smooth' });
    }, [active]);

    return (
        <nav ref={row} aria-label="Box categories" className="relative -mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden">
            <h2 className="mb-3 hidden px-2 text-xs font-bold tracking-[0.08em] text-slate-400 uppercase lg:block">What is it for?</h2>
            <ul className="flex gap-2 lg:flex-col lg:gap-1">
                {items.map(({ key, label, count }) => {
                    const on = key === active;
                    const Icon = key === null ? Boxes : (ICONS[key] ?? ShoppingBag);
                    return (
                        <li key={key ?? 'all'} className="shrink-0">
                            <Link
                                href={key === null ? '/boxes' : `/boxes/${key}`}
                                only={['category']}
                                preserveState
                                preserveScroll
                                aria-current={on ? 'page' : undefined}
                                className={cn(
                                    'focus-visible:ring-brand-500/50 flex items-center gap-2.5 rounded-2xl border py-1.5 pr-3.5 pl-1.5 text-sm font-medium transition focus-visible:ring-4 focus-visible:outline-none lg:pr-3',
                                    on
                                        ? 'border-brand-700 bg-brand-700 shadow-brand-900/20 text-white shadow-md'
                                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 lg:border-transparent lg:bg-transparent lg:hover:border-slate-200 lg:hover:bg-white',
                                )}
                            >
                                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-xl', on ? 'bg-white/15' : 'bg-brand-50 text-brand-700')}>
                                    <Icon className="size-4" />
                                </span>
                                <span className="whitespace-nowrap lg:flex-1">{label}</span>
                                <span className={cn('text-xs tabular-nums', on ? 'text-brand-100' : 'text-slate-400')}>{count}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
