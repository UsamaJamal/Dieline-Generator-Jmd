import type { DielineResult } from '@/types/design';

/** A box's flat sheet as a line drawing in the current text colour: cuts solid, folds dashed. */
export default function FlatDieline({ result, className }: { result: DielineResult; className?: string }) {
    const { width, height } = result.overallSize;
    const pad = Math.max(width, height) * 0.02;
    const line = { fill: 'none', stroke: 'currentColor', vectorEffect: 'non-scaling-stroke' } as const;

    return (
        <svg viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`} className={className} aria-hidden="true">
            {[...result.creasePaths, ...(result.solidCreasePaths ?? [])].map((d, i) => (
                <path key={i} d={d} {...line} strokeWidth={1} strokeDasharray="3 3" opacity={0.55} />
            ))}
            <path d={result.cutPath} {...line} strokeWidth={1.4} strokeLinejoin="round" />
        </svg>
    );
}
