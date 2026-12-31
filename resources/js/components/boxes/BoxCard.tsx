import { hasDepth, hasWidth } from '@/lib/dieline/carry-handle-v3';
import { cn } from '@/lib/utils';
import { ArrowRight } from 'lucide-react';
import { memo } from 'react';
import FlatDieline from './FlatDieline';
import type { BoxView, CatalogueBox } from './types';
import type { BoxModel } from './useBoxModels';

const BOARD: Record<CatalogueBox['construction'], { label: string; dot: string }> = {
    folding: { label: 'Folding carton', dot: 'bg-sky-400' },
    corrugated: { label: 'Corrugated', dot: 'bg-amber-500' },
    rigid: { label: 'Rigid board', dot: 'bg-violet-400' },
};

/** The size the box opens with, leaving out what the style does not have. */
function sizeOf({ default_params: p }: CatalogueBox): string {
    if (p.rigidCoreProfile === 362030) {
        const t = p.rigid?.boardThickness ?? p.thickness;
        return `${p.length + 2 * t} × ${p.width + 2 * t} × ${p.depth + t} ${p.unit}`;
    }
    const sides = [p.length, ...(hasWidth(p) ? [p.width] : []), ...(hasDepth(p) ? [p.depth] : [])];
    return `${sides.map((v) => Number(v)).join(' × ')} ${p.unit}`;
}

/** One box of the library: its 3D picture or flat sheet (the other one on hover), opening the editor. */
function BoxCard({ box, model, picture, view }: { box: CatalogueBox; model: BoxModel | null; picture?: string; view: BoxView }) {
    const board = BOARD[box.construction];
    // Until its picture is ready (or without 3D) the flat sheet stands in for it.
    const showFlat = view === 'flat' || !picture;
    const swaps = !!picture && !!model;

    return (
        // A full page load, so the editor starts clean and can offer the visitor's draft.
        <a
            href={`/editor/${box.slug}`}
            className="group hover:border-brand-300 focus-visible:ring-brand-500/50 flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-300/40 focus-visible:ring-4 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
            <div className="to-brand-50/70 relative m-2 h-36 rounded-2xl bg-gradient-to-br from-slate-100 sm:h-48">
                {picture && (
                    <img
                        src={picture}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className={cn(
                            'absolute inset-0 size-full object-contain p-4 drop-shadow-[0_10px_10px_rgba(15,23,42,0.16)] transition-opacity duration-200',
                            showFlat ? 'opacity-0 group-hover:opacity-100' : swaps && 'group-hover:opacity-0',
                        )}
                    />
                )}
                {model && (
                    <FlatDieline
                        result={model.result}
                        className={cn(
                            'text-brand-700 absolute inset-0 size-full p-5 transition-opacity duration-200',
                            showFlat ? swaps && 'group-hover:opacity-0' : 'opacity-0 group-hover:opacity-100',
                        )}
                    />
                )}
            </div>
            <div className="flex flex-1 flex-col px-4 pt-1.5 pb-4">
                <h3 className="text-sm leading-5 font-semibold text-slate-900 sm:text-[15px]">{box.name}</h3>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">{sizeOf(box)}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span className="flex items-center gap-1.5 text-xs text-slate-600">
                        <span className={cn('size-2 rounded-full', board.dot)} />
                        {board.label}
                    </span>
                    <span className="bg-brand-50 text-brand-700 group-hover:bg-brand-700 flex size-8 shrink-0 items-center justify-center rounded-full transition group-hover:text-white">
                        <ArrowRight className="size-4" />
                    </span>
                </div>
            </div>
        </a>
    );
}

// Memoized: a thumbnail finishing for one card must not re-render every other card.
export default memo(BoxCard);
