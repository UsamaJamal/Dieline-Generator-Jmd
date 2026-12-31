import { boxKind, withBoard } from '@/lib/dieline/boxKind';
import { drawer128020Limits } from '@/lib/dieline/styles/drawer128020Sizes';
import {
    isSquareDrawer36201103,
    squareDrawerDisplayValue,
    squareDrawerManufactureValue,
    squareDrawerOffset,
    squareDrawerSizeMode,
} from '@/lib/dieline/squareDrawer36201103Size';
import {
    isSkincare36601001,
    skincareDisplayValue,
    skincareManufactureValue,
    skincareOffset,
    skincareSizeMode,
} from '@/lib/dieline/skincare36601001Size';
import { fieldLimits, keepNumbers, numbersShown, typeNumber } from '@/lib/dieline/heldNumbers';
import { hasSizeMode, sizeModeOf, typeSize } from '@/lib/dieline/sizeMode';
import { isManufactureTemplate, telescopicEditorMode } from '@/lib/dieline/catalogueMeasurements';
import { magnetic361011SizeModes } from '@/lib/dieline/size';
import { fefco0427Sizes } from '@/lib/dieline/styles/mailer';
import { fefco0300BbOuterDisplaySize } from '@/lib/dieline/styles/fefco0300';
import { isMeasuredOpenTraySelection } from '@/lib/dieline/openTrayEditorSheet';
import {
    acceptsReverseTuck100010Reference,
    REVERSE_TUCK_100010_REFERENCE,
    doubleDoorManufactureAllowance,
    fromMm,
    roundSize,
    hasDepth,
    hasWidth,
    pacdoraFormSize,
    withSquareFloor,
    isCreaseSized,
    isRound,
    isStyleSupported,
    dimensionLimits,
    LIMITS,
    optionDefaults,
    round,
    styleOptions,
} from '@/lib/dieline/carry-handle-v3';
import { rigidOuterDimensions, rigidThicknessRange, roundThickness, shownDimensionMax, shownDimensionMin } from '@/lib/dieline';
import { isFlipMagnetic360110 } from '@/lib/dieline/flipMagnetic';
import { parseUploadedDielineFile, scaleUploadedDieline } from '@/lib/dieline/upload';
import { uploadAndActivateGlb, uploadAndActivatePhotoMockup } from '@/lib/three/customBoxUpload';
import { rigidTemplateId } from '@/lib/dieline/rigidOuter';
import { fitRigidBoard, rigidBoardRange } from '@/lib/dieline/boardRange';
import { thicknessOnly } from '@/lib/dieline/rigidFields';
import { useBoxModels } from '@/components/boxes/useBoxModels';
import ThumbnailRenderer from '@/components/preview3d/ThumbnailRenderer';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxOptions, BoxParams } from '@/types/design';
import { ArrowRight, Box, Check, Image as ImageIcon, LayoutGrid, Loader2, Palette, Scissors, Search, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import MaterialPicker, { ThicknessStepper } from './MaterialPicker';
import { thicknessRange } from '@/lib/three/materials';
import { isFrontTabLock151120 } from '@/lib/three/boxStock';
import { matchProduct } from './products';
import type { ProductItem } from './types';
import UnitSwitch from './UnitSwitch';

type Props = {
    products: ProductItem[];
    params: BoxParams | null;
    errors: string[];
    onPickProduct: (product: ProductItem) => void;
    selectedProductSlug?: string | null;
};

type DimKey = 'length' | 'width' | 'depth' | 'thickness';

/** A size in mm, in the box's unit. */
const inUnit = (vMm: number, unit: BoxParams['unit']) => roundSize(fromMm(vMm, unit), unit);

type RigidKey = 'boardThickness' | 'turnIn' | 'lidDepth' | 'lidClearance' | 'shoulderHeight';
const RIGID_FIELDS: {
    key: RigidKey;
    label: string;
    minMm: number;
    stepMm: number;
    stepIn: number;
    /** Value shown when none is set, in the box's unit. */
    fallback: (p: BoxParams) => number;
    /** Shown for these styles only (default: every rigid style). */
    only?: BoxParams['style'][];
    /** Hidden for these styles. */
    skip?: BoxParams['style'][];
    /** The paper tube's own name for it. */
    tubeLabel?: string;
}[] = [
    { key: 'boardThickness', label: 'Chipboard', minMm: LIMITS.thickness.min, stepMm: 0.1, stepIn: 0.01, fallback: (p) => (p.squarePerfume36018008 || p.snapCover362110 || p.bookLuxury360091 || p.rigidCoreProfile === 36101111 ? inUnit(2, p.unit) : p.thickness), skip: ['rigid-tube'] },
    { key: 'turnIn', label: 'Turn-in', minMm: 5, stepMm: 1, stepIn: 0.1, fallback: (p) => inUnit(isRound(p) ? 10 : p.style === 'rigid-double-door' ? 15 : p.style === 'rigid-magnetic-gift' ? 30 : p.style === 'rigid-flip-magnetic' ? 30.3 : p.style === 'lotion-lid-36601009' || p.style === 'rigid-vslot-frame' ? 15 : 18, p.unit), skip: ['rigid-double-door-open', 'rigid-magnetic', 'rigid-open-gift', 'rigid-half-center-open', 'rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-jewelry-gift', 'rigid-lined-lid', 'rigid-flip-top-luxury', 'rigid-box-with-lid', 'rigid-luxury-360090', 'rigid-luxury-360151', 'rigid-square-drawer', 'rigid-book-handle', 'rigid-lotion-flip-top'], tubeLabel: 'Curled edge' },
    { key: 'lidDepth', label: 'Lid depth', minMm: 5, stepMm: 1, stepIn: 0.1, fallback: (p) => roundSize(p.depth / (isRound(p) ? 4 : 2), p.unit), tubeLabel: 'Lid height', skip: ['rigid-double-door', 'rigid-double-door-open', 'rigid-magnetic-gift', 'rigid-drawer', 'rigid-lid-base', 'lotion-lid-36601009', 'rigid-book', 'rigid-magnetic', 'long-sleeve-drawer', 'drawer-gift-36021001', 'rigid-open-gift', 'rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-vslot-frame', 'rigid-half-center-open', 'rigid-jewelry-gift', 'rigid-lined-lid', 'rigid-flip-top-luxury', 'rigid-box-with-lid', 'rigid-luxury-360090', 'rigid-luxury-360151', 'rigid-square-drawer', 'rigid-book-handle', 'rigid-lotion-flip-top'] },
    // The shoulder box's lid sits on the neck, not over the base, so it has no clearance to set.
    { key: 'lidClearance', label: 'Clearance', minMm: 0, stepMm: 0.1, stepIn: 0.01, fallback: (p) => inUnit(isRound(p) ? 0.5 : p.style === 'lotion-lid-36601009' ? 1.4 : 1.5, p.unit), skip: ['rigid-shoulder', 'rigid-magnetic', 'long-sleeve-drawer', 'rigid-open-gift', 'rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-vslot-frame', 'rigid-half-center-open', 'rigid-jewelry-gift', 'rigid-lined-lid', 'rigid-flip-top-luxury', 'rigid-box-with-lid', 'rigid-luxury-360090', 'rigid-luxury-360151', 'rigid-square-drawer', 'rigid-book-handle', 'rigid-lotion-flip-top'] },
    // The band of neck that shows between the lid and the base.
    { key: 'shoulderHeight', label: 'Neck band', minMm: 0, stepMm: 1, stepIn: 0.05, fallback: (p) => inUnit(11, p.unit), only: ['rigid-shoulder'] },
];

const FIELDS: { key: DimKey; label: string; short: string; minMm: number; stepMm: number; stepIn: number }[] = [
    { key: 'length', label: 'Length', short: 'L', minMm: LIMITS.dimension.min, stepMm: 1, stepIn: 0.1 },
    { key: 'width', label: 'Width', short: 'W', minMm: LIMITS.dimension.min, stepMm: 1, stepIn: 0.1 },
    { key: 'depth', label: 'Depth (Height)', short: 'D', minMm: LIMITS.dimension.min, stepMm: 1, stepIn: 0.1 },
    { key: 'thickness', label: 'Thickness', short: 'T', minMm: LIMITS.thickness.min, stepMm: 0.1, stepIn: 0.01 },
];

const minForUnit = (minMm: number, unit: 'mm' | 'in') => (minMm <= 0 ? 0 : roundSize(fromMm(minMm, unit), unit));

function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
    return (
        <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold tracking-[0.08em] text-slate-400 uppercase">{children}</h3>
            {aside}
        </div>
    );
}
/** A number input that only commits on blur / Enter, so typing does not flood the undo history. */
function DimensionInput({
    label,
    short,
    value,
    unit,
    min = 0,
    max,
    step = 'any',
    disabled = false,
    stepper = false,
    onCommit,
}: {
    label: string;
    short?: string;
    value: number;
    unit: string;
    min?: number;
    /** Typed values above it are brought down to it. */
    max?: number;
    step?: number | 'any';
    /** Shown but not editable (a stock that comes in one thickness only). */
    disabled?: boolean;
    /** Pacdora-style minus/plus buttons either side of the value. */
    stepper?: boolean;
    onCommit: (v: number) => void;
}) {
    const displayValue = String(unit === 'mm' ? round(value, 2) : unit === 'in' ? round(value, 4) : value);
    const [text, setText] = useState(displayValue);
    useEffect(() => setText(displayValue), [displayValue]);

    const commit = () => {
        // Merely tabbing through a rounded display must not overwrite a stored dimension.
        if (text === displayValue) return;
        const typed = Number(text);
        if (!Number.isFinite(typed) || typed < 0 || (min > 0 && typed <= 0)) {
            setText(displayValue);
            return;
        }
        // Inside the limits, as Pacdora keeps a board inside its material's range.
        const n = Math.max(min, max === undefined ? typed : Math.min(typed, max));
        if (n !== value) onCommit(n);
        else setText(displayValue);
    };

    return (
        <label className="group flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-600">{label}</span>
            <div className={cn(disabled && 'opacity-60', 'focus-within:border-brand-400 focus-within:ring-brand-500/20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 transition focus-within:bg-brand-50/30 focus-within:ring-4 hover:border-brand-300')}>
                {short && <span className="text-brand-600 text-[10px] font-bold">{short}</span>}
                {stepper && (
                    <button type="button" aria-label={`Decrease ${label}`} disabled={disabled || value <= min}
                        onClick={() => onCommit(Math.max(min, Math.round((value - (typeof step === 'number' ? step : 0.1)) * 100) / 100))}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-base font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40">−</button>
                )}
                <input
                    type="number"
                    inputMode="decimal"
                    min={min}
                    max={max}
                    step={step}
                    disabled={disabled}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onBlur={commit}
                    onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    className="w-full min-w-0 bg-transparent py-2 text-sm font-semibold text-slate-900 tabular-nums outline-none"
                />
                <span className="text-xs text-brand-600 font-medium">{unit}</span>
                {stepper && (
                    <button type="button" aria-label={`Increase ${label}`} disabled={disabled || (max !== undefined && value >= max)}
                        onClick={() => onCommit(Math.min(max ?? Infinity, Math.round((value + (typeof step === 'number' ? step : 0.1)) * 100) / 100))}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-base font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40">+</button>
                )}
            </div>
        </label>
    );
}

/**
 * Size of an uploaded dieline and the unit it was read in, with the parser's warnings. When the
 * unit was a guess (pixels, or no unit at all) the customer types the real width and the whole
 * drawing is rescaled (plan: "units se asli size; user ek dimension confirm kare").
 */
function UploadedSize() {
    const source = useEditorStore((s) => s.design.source);
    const setSource = useEditorStore((s) => s.setSource);
    const [draft, setDraft] = useState('');
    if (source.kind !== 'uploaded-dieline' || !source.widthMm || !source.heightMm) return null;
    const width = source.widthMm;
    const height = source.heightMm;

    // Once the customer has checked the size, the "check the size" warnings are done with.
    const sizeSettled = () => (source.warnings ?? []).filter((w) => !w.includes('Check the size below'));

    const confirm = (realWidth: number) => {
        if (!(realWidth > 0)) return;
        setSource({ ...scaleUploadedDieline(source, realWidth / width), scaleConfirmed: true, warnings: sizeSettled() });
        setDraft('');
    };

    return (
        <div
            className={cn(
                'mt-2.5 rounded-2xl border p-3 text-xs',
                source.scaleConfirmed ? 'border-slate-200 bg-slate-50/70' : 'border-amber-300 bg-amber-50',
            )}
        >
            <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Size</span>
                <span className="text-slate-600 tabular-nums">
                    {round(width, 1)} × {round(height, 1)} mm
                </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
                Read in {source.unit ?? 'mm'} · {source.panels.length} panel{source.panels.length === 1 ? '' : 's'}
                {source.foldMapped ? ' · folds mapped' : ''}
            </p>
            {(source.warnings ?? []).map((w) => (
                <p key={w} className="mt-1.5 text-[11px] text-amber-800">
                    {w}
                </p>
            ))}
            <form
                className="mt-2 flex items-center gap-1.5"
                onSubmit={(e) => {
                    e.preventDefault();
                    confirm(Number(draft));
                }}
            >
                <input
                    type="number"
                    min={1}
                    step="0.1"
                    inputMode="decimal"
                    aria-label="Real width in mm"
                    placeholder={`Real width (${round(width, 1)} mm)`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums"
                />
                <button
                    type="submit"
                    disabled={!(Number(draft) > 0)}
                    className="bg-brand-700 h-8 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold text-white disabled:opacity-40"
                >
                    Rescale
                </button>
                {!source.scaleConfirmed && (
                    <button
                        type="button"
                        onClick={() => setSource({ ...source, scaleConfirmed: true, warnings: sizeSettled() })}
                        className="h-8 shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700"
                    >
                        Size is right
                    </button>
                )}
            </form>
        </div>
    );
}

export default function BoxSettings({ products, onPickProduct, selectedProductSlug }: Omit<Props, 'errors'>) {
    const source = useEditorStore((s) => s.design.source);
    const setSource = useEditorStore((s) => s.setSource);
    const lineTaggingMode = useEditorStore((s) => s.lineTaggingMode);
    const setLineTaggingMode = useEditorStore((s) => s.setLineTaggingMode);
    const dielineInputRef = useRef<HTMLInputElement>(null);
    const glbInputRef = useRef<HTMLInputElement>(null);
    const photoInputRef = useRef<HTMLInputElement>(null);
    const [dielineError, setDielineError] = useState<string | null>(null);
    const [customBusy, setCustomBusy] = useState<'glb' | 'photo' | null>(null);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<ProductItem['construction'] | 'all'>('all');

    const onUploadDieline = async (file: File | undefined) => {
        if (!file) return;
        setDielineError(null);
        try {
            const parsed = await parseUploadedDielineFile(file);
            setSource({ kind: 'uploaded-dieline', ...parsed });
            setLineTaggingMode(true);
        } catch (e) {
            setDielineError((e as Error).message || 'Could not parse dieline file.');
        } finally {
            if (dielineInputRef.current) dielineInputRef.current.value = '';
        }
    };

    const onUploadGlb = async (file: File | undefined) => {
        if (!file) return;
        setDielineError(null);
        setCustomBusy('glb');
        try {
            await uploadAndActivateGlb(file);
        } catch (e) {
            setDielineError((e as Error).message || 'Could not load 3D GLB model.');
        } finally {
            setCustomBusy(null);
            if (glbInputRef.current) glbInputRef.current.value = '';
        }
    };

    const onUploadPhoto = async (file: File | undefined) => {
        if (!file) return;
        setDielineError(null);
        setCustomBusy('photo');
        try {
            await uploadAndActivatePhotoMockup(file);
        } catch (e) {
            setDielineError((e as Error).message || 'Could not upload mockup photo.');
        } finally {
            setCustomBusy(null);
            if (photoInputRef.current) photoInputRef.current.value = '';
        }
    };

    // Derive the card state from the same source that owns the selection. Using the
    // `params` prop here can briefly pair a new source with stale derived params.
    const matched = source.kind === 'parametric' ? matchProduct(products, source.params, selectedProductSlug) : undefined;

    // Search and construction filter over the catalogue (only the constructions it has).
    const categories = useMemo(
        () => (['folding', 'corrugated', 'rigid'] as const).filter((c) => products.some((p) => p.construction === c)),
        [products],
    );
    const needle = query.trim().toLowerCase();
    const shown = products.filter(
        (p) =>
            (category === 'all' || p.construction === category) &&
            (!needle || p.name.toLowerCase().includes(needle) || p.style.toLowerCase().replace(/-/g, ' ').includes(needle)),
    );
    // The boxes' 3D pictures, the same as in the box library: those on screen are drawn first.
    // Avoid running the catalogue's background geometry and WebGL jobs while
    // the eight-sheet double door editor and its live preview are opening.
    const openingDoubleDoorGift = source.kind === 'parametric' && source.params.rigidCoreProfile === 362030;
    const pictures = useBoxModels(products, openingDoubleDoorGift ? [] : shown);

    return (
        <div className="flex h-full min-h-0 flex-col">
            {pictures.job && <ThumbnailRenderer job={pictures.job} onReady={pictures.onReady} />}
            <section className="-mx-5 flex min-h-0 flex-1 flex-col overflow-hidden px-5">
                <a
                    href="/boxes"
                    className="border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100 focus-visible:ring-brand-500/50 mb-2 flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                >
                    <LayoutGrid className="size-4 shrink-0" />
                    <span className="flex-1">Browse by category</span>
                    <ArrowRight className="size-4 shrink-0" />
                </a>
                <label className="focus-within:border-brand-400 focus-within:ring-brand-100 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:bg-white focus-within:ring-4">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Search className="size-4 shrink-0 text-slate-400" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search box styles…"
                            aria-label="Search box styles"
                            className="w-full min-w-0 bg-transparent py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                        />
                    </div>
                </label>
                <div className="mt-2 flex shrink-0 items-center justify-between gap-2">
                    <div className="mt-1 flex min-w-0 flex-nowrap gap-1.5 overflow-x-auto overflow-y-hidden pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="radiogroup" aria-label="Construction">
                        {(['all', ...categories] as const).map((c) => (
                            <button
                                key={c}
                                type="button"
                                role="radio"
                                aria-checked={category === c}
                                onClick={() => setCategory(c)}
                                className={cn(
                                    'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize transition',
                                    category === c
                                        ? 'bg-brand-700 text-white shadow-sm'
                                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                                )}
                            >
                                {c}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="mt-3 -mr-5 w-full min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-width:thin]">
                    {shown.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                            No box style matches &ldquo;{query}&rdquo;.
                        </div>
                    ) : (
                        <div className="grid min-w-0 grid-cols-2 gap-2.5 pt-2 pr-2">
                            {shown.map((product) => {
                                const active = source.kind === 'parametric' && matched?.id === product.id;
                                const picture = pictures.pictureOf(product);
                                return (
                                    <button
                                        key={product.id}
                                        ref={pictures.watch(product.id)}
                                        type="button"
                                        aria-pressed={active}
                                        aria-label={`Select ${product.name}`}
                                        onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            onPickProduct(product);
                                        }}
                                        className={cn(
                                            'group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border text-center transition-transform duration-150 ease-out motion-reduce:transition-none',
                                            active
                                                ? 'border-2 border-brand-600 bg-brand-50'
                                                : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md hover:shadow-slate-200/80',
                                        )}
                                    >
                                        {active && (
                                            <span
                                                aria-hidden="true"
                                                className="bg-brand-700 absolute top-1.5 right-1.5 z-20 flex size-5 items-center justify-center rounded-full text-white shadow-sm ring-2 ring-white"
                                            >
                                                <Check className="size-3" strokeWidth={3} />
                                            </span>
                                        )}
                                        <div
                                            className={cn(
                                                'relative z-10 flex h-[88px] items-center justify-center p-2.5',
                                                active ? 'bg-brand-50' : 'bg-gradient-to-b from-slate-50 to-white',
                                            )}
                                        >
                                            <div className="relative z-10 flex h-full w-full items-center justify-center">
                                                {picture ? (
                                                    <img src={picture} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain drop-shadow-[0_6px_6px_rgba(15,23,42,0.12)]" />
                                                ) : (
                                                    <span className="flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-50 to-white text-brand-700">
                                                        <svg viewBox="0 0 48 48" className="size-9" fill="none" aria-hidden="true">
                                                            <path d="M24 5.5 41 14.5v19L24 43 7 33.5v-19L24 5.5Z" fill="currentColor" fillOpacity=".08" />
                                                            <path d="M24 5.5 41 14.5 24 24 7 14.5 24 5.5Z" fill="currentColor" fillOpacity=".13" />
                                                            <path d="M7 14.5 24 24m0 0 17-9.5M24 24v19m0-37.5 17 9v19L24 43 7 33.5v-19L24 5.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                                                            <path d="m15.5 10 17 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                                                        </svg>
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="relative z-10 px-2 pt-1 pb-2.5">
                                            <div className="flex min-h-8 items-center justify-center">
                                                <span
                                                    className={cn(
                                                        'line-clamp-2 text-xs leading-4 font-semibold',
                                                        active ? 'text-brand-900' : 'text-slate-800',
                                                    )}
                                                >
                                                    {product.name}
                                                </span>
                                            </div>
                                            <div className="mt-0.5 flex min-h-[18px] items-center justify-center gap-1 text-[11px] text-slate-500 capitalize">
                                                {product.construction}
                                                {!isStyleSupported(product.default_params.style) && (
                                                    <span className="rounded-full bg-slate-100 px-1.5 py-px text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                                                        Soon
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            {/* Custom upload (Dieline / 3D / Photo) section - will be enabled in later stage */}
            {/*
            <section>
                <SectionTitle>Custom upload (Dieline / 3D / Photo)</SectionTitle> */}
            {/*
            <section>
                <input
                    ref={dielineInputRef}
                    type="file"
                    accept=".svg,.dxf,image/svg+xml"
                    className="hidden"
                    onChange={(e) => void onUploadDieline(e.target.files?.[0])}
                />
                <input
                    ref={glbInputRef}
                    type="file"
                    accept=".glb,model/gltf-binary"
                    className="hidden"
                    onChange={(e) => void onUploadGlb(e.target.files?.[0])}
                />
                <input
                    ref={photoInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => void onUploadPhoto(e.target.files?.[0])}
                />
                <div className="flex flex-col gap-2">
                    <button
                        type="button"
                        onClick={() => dielineInputRef.current?.click()}
                        className="hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-700 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold text-slate-700 transition"
                    >
                        <Upload className="size-3.5" />
                        Upload custom dieline (SVG / DXF)
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            disabled={customBusy !== null}
                            onClick={() => glbInputRef.current?.click()}
                            className="hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-700 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition disabled:opacity-60"
                        >
                            {customBusy === 'glb' ? <Loader2 className="size-3.5 animate-spin" /> : <Box className="size-3.5" />}
                            {customBusy === 'glb' ? 'Validating…' : '3D GLB'}
                        </button>
                        <button
                            type="button"
                            disabled={customBusy !== null}
                            onClick={() => photoInputRef.current?.click()}
                            className="hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-700 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition disabled:opacity-60"
                        >
                            {customBusy === 'photo' ? <Loader2 className="size-3.5 animate-spin" /> : <ImageIcon className="size-3.5" />}
                            {customBusy === 'photo' ? 'Uploading…' : 'Photo mockup'}
                        </button>
                    </div>
                </div>

                {dielineError && <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">{dielineError}</p>}
                {source.kind === 'uploaded-dieline' && <UploadedSize />}
                {source.kind === 'uploaded-dieline' && (
                    <div className="mt-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">Line tagging</span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                                {(source.lines ?? []).filter((l) => l.tag === 'cut').length} cut ·{' '}
                                {(source.lines ?? []).filter((l) => l.tag === 'fold').length} fold
                            </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                            Enable tagging, then click any line on the canvas to switch it between Cut (solid) and Fold (dashed).
                        </p>
                        <button
                            type="button"
                            aria-pressed={lineTaggingMode}
                            onClick={() => setLineTaggingMode(!lineTaggingMode)}
                            className={cn(
                                'mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
                                lineTaggingMode
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                            )}
                        >
                            <Scissors className="size-3.5" />
                            {lineTaggingMode ? 'Tagging active (click lines)' : 'Tag cut / fold lines'}
                        </button>
                    </div>
                )}
            </section>
            */}
        </div>
    );
}

/** A row of buttons picking one value (same look as the mm / in switch). */
function Segmented<T extends string | number>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: T;
    options: { value: T; label: string }[];
    onChange: (v: T) => void;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-500">{label}</span>
            <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold" role="radiogroup" aria-label={label}>
                {options.map((o) => (
                    <button
                        key={String(o.value)}
                        type="button"
                        role="radio"
                        aria-checked={value === o.value}
                        onClick={() => onChange(o.value)}
                        className={cn(
                            'flex-1 rounded-lg px-2 py-1.5 transition',
                            value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
                        )}
                    >
                        {o.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
            <span>
                <span className="block text-xs font-semibold text-slate-800">{label}</span>
                <span className="block text-xs text-slate-500">{hint}</span>
            </span>
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-brand-600 size-4" />
        </label>
    );
}

/** Variations the current style supports (lib/dieline STYLE_OPTIONS): bottom, window, hang tab, … */
function StyleOptions({ params }: { params: BoxParams }) {
    const updateParams = useEditorStore((s) => s.updateParams);
    const keys = styleOptions(params.style);
    if (!keys.length) return null;
    const defaults = optionDefaults(params.style);
    const o = params.options ?? {};
    const set = (patch: Partial<BoxOptions>) => updateParams({ options: { ...o, ...patch } });
    const holes = o.holes ?? defaults.holes;

    return (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="text-xs font-bold tracking-[0.08em] text-slate-400 uppercase">Style options</div>
            {keys.includes('bottom') && (
                <Segmented
                    label="Bottom"
                    value={o.bottom ?? defaults.bottom}
                    options={[
                        { value: 'tuck', label: 'Tuck' },
                        { value: 'snap-lock', label: 'Snap lock' },
                        { value: 'auto-lock', label: 'Auto lock' },
                    ]}
                    onChange={(bottom) => set({ bottom })}
                />
            )}
            {keys.includes('sides') && (
                <Segmented
                    label="Shape"
                    value={o.sides ?? defaults.sides}
                    options={[
                        { value: 6, label: 'Hexagon' },
                        { value: 8, label: 'Octagon' },
                    ]}
                    onChange={(sides) => set({ sides })}
                />
            )}
            {keys.includes('flaps') && (
                <Segmented
                    label="Flaps"
                    value={o.flaps ?? defaults.flaps}
                    options={[
                        { value: 'rsc', label: 'Meet (RSC)' },
                        { value: 'fol', label: 'Overlap' },
                        { value: 'hsc', label: 'Open top' },
                    ]}
                    onChange={(flaps) => set({ flaps })}
                />
            )}
            {keys.includes('holes') && (
                <>
                    <div className="grid grid-cols-2 gap-2.5">
                        <DimensionInput
                            label="Rows"
                            value={holes.rows}
                            unit=""
                            min={1}
                            step={1}
                            onCommit={(rows) => set({ holes: { ...holes, rows: Math.max(1, Math.min(12, Math.round(rows))) } })}
                        />
                        <DimensionInput
                            label="Columns"
                            value={holes.cols}
                            unit=""
                            min={1}
                            step={1}
                            onCommit={(cols) => set({ holes: { ...holes, cols: Math.max(1, Math.min(12, Math.round(cols))) } })}
                        />
                    </div>
                    <Segmented
                        label="Hole shape"
                        value={holes.shape}
                        options={[
                            { value: 'round', label: 'Round' },
                            { value: 'square', label: 'Square' },
                        ]}
                        onChange={(shape) => set({ holes: { ...holes, shape } })}
                    />
                </>
            )}
            {keys.includes('window') && (
                <Toggle label="Window" hint="Cut-out to show the product" checked={!!o.window} onChange={(window) => set({ window })} />
            )}
            {keys.includes('hangTab') && (
                <Toggle label="Hang tab" hint="Euro slot for retail pegs" checked={!!o.hangTab} onChange={(hangTab) => set({ hangTab })} />
            )}
        </div>
    );
}

/** Inside dimensions, units, board thickness and board material controls (Basics sidebar tab). */
export function BoxBasics({ params, errors, cappedSizes = false }: Pick<Props, 'params' | 'errors'> & { cappedSizes?: boolean }) {
    const updateParams = useEditorStore((s) => s.updateParams);
    const source = useEditorStore((s) => s.design.source);
    const inBoxUnit = (mm: number) => (params ? roundThickness(fromMm(mm, params.unit), params.unit) : mm);
    // A rigid box whose board Pacdora limits by its size (boardRange.ts) takes that range; the others keep the editor's.
    const boardRange = params ? rigidThicknessRange(params) ?? rigidBoardRange(params) : null;
    const [doubleDoorSizeMode, setDoubleDoorSizeMode] = useState<'manufacture' | 'inside'>('manufacture');
    const measuredOctagon = params?.style === 'octagon-flip-top';
    const frontTabLock = isFrontTabLock151120(params);
    const showDoubleDoorSizeMode = params?.style === 'rigid-double-door-open' || params?.style === 'rigid-double-door';
    const rigidGift = params?.sleevePen36201107 || params?.rigidCoreProfile === 360150 || params?.rigidCoreProfile === 360012 || params?.rigidCoreProfile === 36101111;
    const magneticSize = params?.rigidCoreProfile === 36101102 && params.style === 'rigid-magnetic-gift';
    const doorSizeMode = params?.rigidCoreProfile === 362030 ? params.doubleDoorGiftSizeMode ?? 'manufacture' : doubleDoorSizeMode;
    const currentSizeMode = showDoubleDoorSizeMode ? doorSizeMode : 'manufacture';
    const manufactureSize = magneticSize || params?.rigidCoreProfile === 360101 || params?.rigidCoreProfile === 361011 || params?.rigidCoreProfile === 360180 || (showDoubleDoorSizeMode && doorSizeMode === 'manufacture');
    const allowance = (key: DimKey) => magneticSize ? (key === 'depth' ? params.thickness : 0)
        : params && manufactureSize ? doubleDoorManufactureAllowance(params, key) : 0;
    // 36201103 / 36601001 only: stored sizes stay manufacture; the fields show/commit the selected mode.
    const squareDrawer = isSquareDrawer36201103(params);
    const skincare = isSkincare36601001(params);
    const material = useEditorStore((s) => s.design.material);
    // The boxes of sizeMode.ts, in Inner or Outer mode: the same, and another board or stock keeps the numbers shown (the store).
    const generalMode = params && hasSizeMode(params) ? sizeModeOf(params) : undefined;
    const fieldRange = (key: DimKey) => (params && key !== 'thickness' ? fieldLimits(params, key) : undefined);
    const inMode = params && generalMode && (generalMode !== 'manufacture' || fieldRange('length')) ? numbersShown(params, material) : undefined;
    const sizeMode = generalMode ?? (squareDrawer ? squareDrawerSizeMode(params) : skincareSizeMode(params));
    const sizeModeDisplay = (key: DimKey) =>
        params && key !== 'thickness'
            ? squareDrawer
                ? squareDrawerDisplayValue(params, key)
                : skincare
                  ? skincareDisplayValue(params, key)
                  : inMode?.[key]
            : undefined;
    const sizeModeOffset = (key: DimKey) =>
        params && key !== 'thickness'
            ? squareDrawer
                ? squareDrawerOffset(params, sizeMode, key)
                : skincare
                  ? skincareOffset(params, sizeMode, key)
                  : undefined
            : undefined;
    const sizeModeCommit = (key: DimKey, v: number): Partial<BoxParams> | undefined =>
        params && key !== 'thickness' && inMode
            ? typeSize(params, key, v, material)
            : params && key !== 'thickness' && (squareDrawer || skincare)
            ? ({ [key]: squareDrawer ? squareDrawerManufactureValue(params, key, v) : skincareManufactureValue(params, key, v) } as Partial<BoxParams>)
            : undefined;
    const reverseTuckReferenceAvailable = !!params && acceptsReverseTuck100010Reference(params);
    const reference = REVERSE_TUCK_100010_REFERENCE;
    // Pacdora custom board thickness for the rigid boxes Muse made
    // (book 0.5-4, cosmetics 0.5-3; default 2). Perfume 36018008 and
    // snap cover 362110 show no custom thickness option, like other
    // rigid dielines.
    const pacdoraRigidRange = params && (params.sleevePen36201107 || params.bookLuxury360091 || params.rigidCoreProfile === 36101111)
        ? thicknessRange(params, 'board') : null;
    // Snap cover 362110 is a square rigid box (Pacdora L/W/H), but its
    // product style is rigid-tube, which made the generic tube fields
    // show (Diameter, Thickness, Curled edge, Lid height, no Width).
    // Treat it like the other rigid boxes (perfume/book/cosmetics).
    const snapCover = !!params?.snapCover362110;
    // Rigid lid & base (Pacdora 366010): no board/wrap/finish options,
    // only Pacdora's Custom thickness (0.5~4mm, default 2).
    const rigidLidBase = params?.style === 'rigid-lid-base' && !params.options?.skincareLid;
    const isTube = !!params && isRound(params) && !snapCover;
    const telescopicMode = params?.style === 'lid-base' ? telescopicEditorMode(params, material) : undefined;
    const outerSize = params && !(rigidLidBase && params.rigidCoreProfile === 366010)
        ? rigidOuterDimensions(params) : null;
    // 128020: Pacdora reinterprets the entered size per mode (live
    // 2026-12-28 Inner/Outer fields stay 341.6x241.6x61, geometry
    // grows/shrinks), so fields always show the entered size and
    // generateDrawerGift128020 applies the mode offset.
    const drawerMode = params?.drawer128020 ? params.drawer128020SizeMode ?? 'manufacture' : undefined;
    // 112700 hexagon: fields keep the entered side/height in every mode;
    // hexagon112700EffectiveParams reinterprets them for the drawing.
    const hexagonMode = params?.style === 'polygon' && params.options?.sides === 6 ? params.hexagon112700SizeMode ?? 'manufacture' : undefined;
    const drawerLimits = drawerMode && params ? drawer128020Limits(params, material) : undefined;
    const drawerPrintWarning = params && drawerLimits && (
        params.length === drawerLimits.length?.max || params.width === drawerLimits.width?.max
        || params.depth === drawerLimits.depth?.max
        || (params.length === 341.6 && params.width === 48.8 && params.depth === 48.8)
    );
    // 10001038: Pacdora mode switch leaves the fields at the entered
    // 50 x 50 x 45 (live read 2026-12-28, Inner and Outer), so the
    // fields show/store the entered size in every mode like 128020.
    // At the white 350 g default size the captured mode offsets are
    // applied to geometry; other sizes and boards are still unverified.
    const jarMode = params?.options?.cosmeticsJar ? params.cosmeticsJarSizeMode ?? 'manufacture' : undefined;
    // 160010 FEFCO 0300: unlike the boxes above, Pacdora reinterprets
    // the same entered numbers per mode (live-read 2026-12-27:
    // Manufacture/Inner/Outer all keep 302 x 204 x 61 entered at
    // E-flute and draw different sheets), so the fields always show
    // the entered size and innerDims in fefco0300.ts applies the mode.
    // fefco0300SizeModes still gives the equivalent sizes (inner
    // 300 x 200 x 60 / outer 309 x 213.5 x 63 at Manufacture
    // 302 x 204 x 61, E-flute 1.5 mm) for labels/exports.
    const fefco0300Mode = params?.style === 'fefco-0300' && params.measuredPaperPreset ? params.fefco0300SizeMode ?? 'manufacture' : undefined;
    // 112310 FEFCO 0217: the three mode fields keep the entered numbers.
    // At E 1.5, entering 302 x 152 x 182 in Inner or Outer changes the
    // generated sheet while those three field values stay 302 x 152 x 182.
    const fefco0217Mode = params?.style === 'fefco-0217' && params.measuredPaperPreset ? params.fefco0217SizeMode ?? 'manufacture' : undefined;
    // 361011 Flip Top Magnetic: stored dimensions are inside-based and the
    // Manufacture allowance above is added for display; inner/outer modes
    // only change the numbers shown, by magnetic361011SizeModes' offsets
    // from Manufacture (inner 180 x 100 x 40 / outer 190.3 x 109.3 x 47.6
    // at Manufacture 184 x 104 x 42.15, 2 mm board). A thickness change
    // keeps Manufacture fixed, so inner shrinks and outer grows.
    const magneticMode = params?.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011 ? params.magnetic361011SizeMode ?? 'manufacture' : undefined;
    // 150011 FEFCO 0427: Inner reinterprets (entered 315 x 202 x 62 at
    // E 1.5 stays in the fields, derived Manufacture 330 x 204 x 64,
    // design 600 x 599; Pacdora-proven 2026-12-28), so it takes no
    // display offset below. Outer at the default E size reinterprets
    // the same way (derived Manufacture 314 x 199.5 x 61, design
    // 582 x 571); its capture record is disputed, so the gate stays
    // exact-E only until a fresh Pacdora capture decides it.
    // At other sizes/calipers the older conversion remains. fefco0427Sizes
    // gives Pacdora's inner 300 x 200 x 60 / outer 316 x 204.5 x 63 at
    // Manufacture 315 x 202 x 62, E-flute 1.5 mm (A-flute 269 x 196 x 56
    // / 319 x 211 x 66).
    const fefco0427Mode = params?.style === 'mailer' && params.options?.fefco0427 ? params.fefco0427SizeMode ?? 'manufacture' : undefined;
    // 15001002 Sweet Box: Pacdora's Info shows Manufacture only, with
    // no inner/outer dimensions, so there is deliberately no Sweet
    // size-mode selector (unlike 150011 above). A sweetBoxSizeMode left
    // in a saved design is ignored; the fields always read Manufacture.
    const drawerOffset = (key: DimKey) => {
        if (!params || key === 'thickness') return 0;
        // 160010 BB-flute Outer exception: Pacdora rewrites the entered
        // 302 x 204 x 61 as 296 x 193 x 58 in the fields only; the
        // stored size (and the geometry) stays 302 x 204 x 61, so this
        // is a display offset like the modes below, never a params
        // rewrite. Committing the shown numbers stores the original.
        const bbOuterDisplay = fefco0300BbOuterDisplaySize({ ...params, measuredEditorStock: material });
        if (bbOuterDisplay) return bbOuterDisplay[key] - params[key];
        // 112310 keeps the entered L/W/H in all three mode fields. The
        // selected mode reinterprets those numbers; it does not rewrite them.
        // 0427 Inner mode reinterprets: fields show/store the entered
        // size and generateMailer derives Manufacture from it, so no
        // display offset (an offset here would double-apply, the Drawer
        // 128020 bug). Outer does the same only at the exact E 1.5
        // default (capturedOuter0427 below; capture record disputed);
        // elsewhere it keeps the convert offset until its reinterpret
        // capture lands.
        const rollEndMode = fefco0427Mode;
        const capturedOuter0427 = Math.abs(params.thickness * (params.unit === 'in' ? 25.4 : 1) - 1.5) < 1e-6
            && Math.abs(params.length * (params.unit === 'in' ? 25.4 : 1) - 315) < 1e-6
            && Math.abs(params.width * (params.unit === 'in' ? 25.4 : 1) - 202) < 1e-6
            && Math.abs(params.depth * (params.unit === 'in' ? 25.4 : 1) - 62) < 1e-6;
        if (rollEndMode === 'outer' && !capturedOuter0427) {
            const k = params.unit === 'in' ? 25.4 : 1;
            const sizes = fefco0427Sizes(params.length * k, params.width * k, params.depth * k, params.thickness * k);
            const shown = sizes.outer;
            return fromMm(shown[key] - params[key] * k, params.unit);
        }
        // 10001038 fields stay at the entered size in every mode
        // (Pacdora-proven 2026-12-28); converting them by the selector
        // offsets (49/50.5) was the proven display FAIL. Geometry
        // reinterpret offset is capture-gated, not guessed here.
        if (jarMode) return 0;
        if (magneticMode && magneticMode !== 'manufacture') {
            const modes = magnetic361011SizeModes(params);
            const shown = magneticMode === 'inside' ? modes.inner : modes.outer;
            return fromMm(shown[key] - modes.manufacture[key], params.unit);
        }
        // 128020 fields show/store the entered size in every mode;
        // generateDrawerGift128020 applies the mode offset once.
        // Returning the offset here double-applied it (live Outer
        // entered 341.6 drew sleeve 340.7 / L5 118, Pacdora 341.6 / 120).
        if (drawerMode) return 0;
        return 0;
    };
    const isReverseTuckReference = reverseTuckReferenceAvailable && material === reference.material &&
        Object.entries(reference.params).every(([key, value]) => params?.[key as keyof BoxParams] === value);
    // Sarim 2026-12-31: these 10 Pacdora boxes always head Box Details
    // "Manufacture dimensions" (never crease-to-crease / inside size).
    const manufactureHeading = !!params && (params.options?.buttonholeFaceCream || params.options?.partyFavor
        || params.style === 'flip-top-gift'
        || (params.style === 'mailer' && !params.options?.sweetBox && !params.options?.fefco0427)
        || params.style === 'insert-support' || params.style === 'insert-tuck'
        || params.options?.bodyLotion
        || (params.style === 'gable' && params.options?.window && (params.options.bottom ?? 'snap-lock') === 'snap-lock')
        || params.reverseTuck100010 || params.style === 'fefco-0409');

    return (
        <div className="flex flex-col gap-7">
            {params ? (
                <section>
                    <SectionTitle
                        aside={<UnitSwitch params={params} />}
                    >
                        {params.sleevePen36201107 ? (Math.abs(inBoxUnit(2) - params.thickness) > 1e-6 ? 'Manufacture dimensions' : ({ manufacture: 'Manufacture dimensions', inside: 'Inner dimensions', outer: 'Outer dimensions' }[params.sleevePenMode ?? 'manufacture'])) : squareDrawer || skincare || generalMode ? sizeMode === 'outer' ? 'Outer dimensions' : sizeMode === 'inner' ? 'Inner dimensions' : 'Manufacture dimensions' : hexagonMode === 'outer' || drawerMode === 'outer' || jarMode === 'outer' || fefco0300Mode === 'outer' || fefco0217Mode === 'outer' || fefco0427Mode === 'outer' || magneticMode === 'outer' || telescopicMode === 'outer' ? 'Outer dimensions' : hexagonMode === 'inside' || drawerMode === 'inside' || jarMode === 'inside' || fefco0300Mode === 'inside' || fefco0217Mode === 'inside' || fefco0427Mode === 'inside' || magneticMode === 'inside' || telescopicMode === 'inside' ? 'Inner dimensions' : rigidGift ? ({ manufacture: 'Manufacture dimensions', inside: 'Inner dimensions', outer: 'Outer dimensions' }[params.rigidGiftSizeMode ?? 'manufacture']) : manufactureSize || manufactureHeading || params.style === 'rigid-vslot-frame' || params.hanging102052 || params.tuckBottle110430 || params.christmas112031 || params.flipTop158230 || params.squarePerfume36018008 || params.snapCover362110 || params.bookLuxury360091 || isManufactureTemplate(params, material) || isReverseTuckReference || isMeasuredOpenTraySelection(source, material) ? 'Manufacture dimensions' : reverseTuckReferenceAvailable ? 'Box dimensions' : isCreaseSized(params) ? 'Crease to crease size' : 'Inside size'}
                    </SectionTitle>
                    {reverseTuckReferenceAvailable && (
                        <button
                            type="button"
                            className="mb-3 text-left text-xs font-medium text-brand-600 hover:underline disabled:opacity-60"
                            disabled={isReverseTuckReference}
                            onClick={() => {
                                useEditorStore.getState().setMaterial(reference.material);
                                updateParams(reference.params);
                            }}
                        >
                            {isReverseTuckReference ? 'Pacdora reference: 120 × 60 × 160 mm, 350g white paperboard' : 'Load Pacdora reference: 120 × 60 × 160 mm, 350g white paperboard'}
                        </button>
                    )}
                    {telescopicMode && material === 'kraft-250g' && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={telescopicMode}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture') updateParams({ telescopicSizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    {showDoubleDoorSizeMode && params.rigidCoreProfile !== 362030 && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={doorSizeMode}
                                onChange={(e) => {
                                    const mode = e.target.value === 'inside' ? 'inside' : 'manufacture';
                                    setDoubleDoorSizeMode(mode);
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inside dimensions</option>
                            </select>
                        </label>
                    )}
                    {params.sleevePen36201107 && (
                        <p className="mb-2 text-xs text-amber-800" role="status">
                            The preview uses the standard sleeve layout. The five-piece die is unverified.
                            {Math.abs(inBoxUnit(2) - params.thickness) > 1e-6 && ' Size conversions are available at 2 mm only.'}
                        </p>
                    )}
                    {(drawerMode || (params.sleevePen36201107 && Math.abs(inBoxUnit(2) - params.thickness) <= 1e-6)) && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={drawerMode ?? params.sleevePenMode ?? 'manufacture'}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture')
                                        updateParams(params.sleevePen36201107 ? { sleevePenMode: mode } : { drawer128020SizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    {hexagonMode && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={hexagonMode}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture') updateParams({ hexagon112700SizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    {jarMode && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={jarMode}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture') updateParams({ cosmeticsJarSizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    {fefco0300Mode && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={fefco0300Mode}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture') updateParams({ fefco0300SizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    {fefco0217Mode && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={fefco0217Mode}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture') updateParams({ fefco0217SizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    {magneticMode && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={magneticMode}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture') updateParams({ magnetic361011SizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    {fefco0427Mode && (
                        <label className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
                            Size mode
                            <select className="rounded-lg border border-slate-200 bg-white px-2 py-1" value={fefco0427Mode}
                                onChange={(e) => {
                                    const mode = e.target.value;
                                    if (mode === 'inside' || mode === 'outer' || mode === 'manufacture') updateParams({ fefco0427SizeMode: mode });
                                }}>
                                <option value="manufacture">Manufacture dimensions</option>
                                <option value="inside">Inner dimensions</option>
                                <option value="outer">Outer dimensions</option>
                            </select>
                        </label>
                    )}
                    <div className="grid grid-cols-2 gap-2.5">
                        {/* The hexagon, octagon and paper tube have no width, the presentation folder and envelope no height (lib/dieline/size.ts). */}
                        {FIELDS.filter(
                            (f) =>
                                (f.key !== 'width' || hasWidth(params) || params.christmas112031 || snapCover) &&
                                (f.key !== 'depth' || hasDepth(params)) &&
                                // The board's thickness sits under the material (MaterialPicker); a rigid box's is the
                                // Chipboard field below, and only the tube has it here.
                                (f.key !== 'thickness' || (params.construction === 'rigid' && isTube)),
                        ).map((f) => (
                            <DimensionInput
                                key={f.key}
                                disabled={measuredOctagon || (f.key === 'width' && !!params.christmas112031)}
                                label={f.key === 'length' && isTube ? 'Diameter' : f.label}
                                short={f.key === 'length' && isTube ? 'Ø' : f.short}
                                value={sizeModeDisplay(f.key) ?? (f.key === 'width' && params.christmas112031 ? params.length : params[f.key] + (manufactureSize ? allowance(f.key) : 0) + drawerOffset(f.key))}
                                unit={params.unit}
                                min={fieldRange(f.key)?.min ?? (params.style === 'flip-top-gift' && f.key !== 'thickness' ? inUnit(f.key === 'depth' ? 19 : 20, params.unit) : squareDrawer || skincare ? minForUnit(f.minMm, params.unit) + (sizeModeOffset(f.key) ?? allowance(f.key)) : (f.key !== 'thickness' ? drawerLimits?.[f.key]?.min : undefined)
                                    ?? (minForUnit(f.key === 'thickness' ? f.minMm : params.style === 'tuck-round-lock' && f.key === 'width' ? 5 : f.key === 'depth' && params.squarePerfume36018008 ? 20 : shownDimensionMin(params, f.key, material), params.unit) + allowance(f.key) + drawerOffset(f.key)))}
                                max={f.key === 'thickness' ? inBoxUnit(LIMITS.thickness.max) : params.style === 'flip-top-gift' ? inUnit(f.key === 'depth' ? (params.unit === 'in' ? params.length * 25.4 : params.length) : 6000, params.unit) : fieldRange(f.key)?.max ?? drawerLimits?.[f.key]?.max ?? (shownDimensionMax(params, f.key, material) !== undefined ? fromMm(shownDimensionMax(params, f.key, material)!, params.unit)
                                    : (hexagonMode && (f.key === 'length' || f.key === 'depth')) || params.style === 'cake-bag' ? inUnit(dimensionLimits(params, f.key).max, params.unit)
                                    // Typed over the box's largest size: brought down to it, in the size mode the field shows.
                                    : cappedSizes ? inUnit(dimensionLimits(params, f.key).max, params.unit) + (sizeModeOffset(f.key) ?? allowance(f.key)) + drawerOffset(f.key) : undefined)}
                                step={params.unit === 'in' ? f.stepIn : f.stepMm}
                                onCommit={(v) => {
                                    // The field keeps its number where Pacdora holds only the box (heldNumbers.ts).
                                    if (f.key !== 'thickness' && fieldRange(f.key)) {
                                        const { patch, asked } = typeNumber(params, f.key, v, material);
                                        updateParams(patch);
                                        const { source: now, material: stock } = useEditorStore.getState().design;
                                        if (now.kind === 'parametric') keepNumbers(now.params, asked, stock);
                                        return;
                                    }
                                    // 36201103 / 36601001: the typed size is in the selected
                                    // size mode; store its manufacture value as-is.
                                    const sizeModePatch = sizeModeCommit(f.key, v);
                                    if (sizeModePatch) {
                                        updateParams(sizeModePatch);
                                        return;
                                    }
                                    if (f.key === 'width' && v === drawerLimits?.width?.min) {
                                        // White 210 at L341.6 H61 brings both W and H down to 48.8.
                                        updateParams({ width: v, depth: v });
                                        return;
                                    }
                                    const typed: Partial<BoxParams> = params.style === 'flip-top-gift' && f.key !== 'thickness' ? (() => { const k = params.unit === 'in' ? 25.4 : 1; const next = { length: params.length, width: params.width, depth: params.depth, [f.key]: v }; const L = Math.min(Math.max(next.length * k, 20), 6000); return { length: L / k, width: Math.min(Math.max(next.width * k, 20), 6000) / k, depth: Math.min(Math.max(next.depth * k, 19), L) / k }; })() : f.key === 'length' && ((!hasWidth(params) && !snapCover) || params.christmas112031 || params.options?.partyFavor) ? { length: v, width: v } : f.key === 'width' && params.options?.partyFavor ? { length: v, width: v } : f.key === 'depth' && params.options?.partyFavor ? { depth: Math.max(inUnit(20.6, params.unit), v) } : withSquareFloor(params, { [f.key]: round(v - (manufactureSize ? allowance(f.key) : 0) - drawerOffset(f.key), 8) });
                                    // Where Pacdora's form moves another dimension with the typed one, so does ours.
                                    const sized = { ...typed, ...pacdoraFormSize({ ...params, ...typed }) };
                                    // Cake bag: Pacdora only reverts an over-length width as it is typed; lowering the
                                    // length under an entered width leaves the width field, and the generator caps it.
                                    if (params.style === 'cake-bag' && f.key !== 'width') delete sized.width;
                                    // A smaller rigid box may not take the board it had.
                                    updateParams({ ...sized, ...fitRigidBoard({ ...params, ...sized }) });
                                }}
                            />
                        ))}
                    </div>
                    {drawerPrintWarning && (
                        <p className="mt-2 text-xs text-red-600" role="status">The dimensions you define may cause printing errors</p>
                    )}
                    {source.kind === 'parametric' && !frontTabLock && !rigidGift && !snapCover && !params.options?.doubleDoor && <StyleOptions params={params} />}
                    {/* 36601001, 36201103 and the boxes of rigidTemplateId set only their Custom thickness; no Chipboard, Turn-in or Clearance fields.
                        Perfume 36018008: Pacdora shows no rigid-construction fields
                        (only custom thickness, hidden per Sarim like other rigid);
                        its generator uses the fixed DXF turn-in, so Turn-in/Clearance
                        here were dead controls that only misled. */}
                    {rigidLidBase && !rigidTemplateId(params) && (
                        <div className="mt-4">
                            <ThicknessStepper params={params} material={material} />
                        </div>
                    )}
                    {params.construction === 'rigid' && !rigidLidBase && !skincare && !squareDrawer && !params.squarePerfume36018008 && !rigidTemplateId(params) && !thicknessOnly(params) && (
                        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                            <div className="mb-2.5 text-[11px] font-bold tracking-[0.08em] text-slate-400 uppercase">{rigidLidBase || params.options?.doubleDoor || params.rigidCoreProfile === 360120 || params.style === 'rigid-vslot-frame' ? 'Custom thickness' : 'Rigid construction'}</div>
                            <div className="grid grid-cols-2 gap-2.5">
                                {RIGID_FIELDS.filter((f) => !((params.squarePerfume36018008 || snapCover) && f.key === 'boardThickness') && !(snapCover && f.key === 'lidDepth') && (!(params.options?.doubleDoor || params.rigidCoreProfile === 360120) || f.key === 'boardThickness') && !(params.rigidCoreProfile === 36101101 && f.key === 'lidDepth') && !(isFlipMagnetic360110(params) && f.key !== 'boardThickness') && (!rigidGift || f.key === 'boardThickness') && (!rigidLidBase || f.key === 'boardThickness') && (!f.only || f.only.includes(params.style)) && !f.skip?.includes(params.style)).map((f) => (
                                    <DimensionInput
                                        key={f.key}
                                        label={rigidLidBase && f.key === 'boardThickness' ? `Custom thickness (${inBoxUnit(0.5)}~${inBoxUnit(4)}${params.unit})` : f.key === 'boardThickness' && pacdoraRigidRange ? `Custom thickness (${inBoxUnit(pacdoraRigidRange.min)}~${inBoxUnit(pacdoraRigidRange.max)}${params.unit})` : (isTube && f.tubeLabel) || f.label}
                                        value={Number(params.rigid?.[f.key] ?? f.fallback(params))}
                                        unit={params.unit}
                                        min={rigidLidBase && f.key === 'boardThickness' ? minForUnit(0.5, params.unit) : f.key === 'boardThickness' && boardRange ? inBoxUnit(boardRange.min) : f.key === 'boardThickness' && pacdoraRigidRange ? minForUnit(pacdoraRigidRange.min, params.unit) : f.key === 'boardThickness' && params.rigidCoreProfile === 361011 ? minForUnit(0.5, params.unit) : minForUnit(f.minMm, params.unit)}
                                        max={f.key === 'boardThickness' ? inBoxUnit(rigidLidBase ? 4 : boardRange?.max ?? pacdoraRigidRange?.max ?? (params.rigidCoreProfile === 361011 ? 4 : LIMITS.thickness.max)) : undefined}
                                        stepper={rigidLidBase && f.key === 'boardThickness'}
                                        step={params.unit === 'in' ? f.stepIn : f.stepMm}
                                        onCommit={(v) =>
                                            updateParams({
                                                ...(f.key === 'boardThickness' ? withBoard(params, v, currentSizeMode) : {}),
                                                rigid: { boardThickness: params.thickness, turnIn: inUnit(18, params.unit), ...params.rigid, [f.key]: v },
                                            })
                                        }
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                    {outerSize && (
                        <p className="mt-3 text-xs text-slate-600">
                            Outer dimensions{' '}
                            <span className="font-semibold text-slate-900 tabular-nums">
                                {outerSize.length} × {outerSize.width} × {outerSize.depth} mm
                            </span>
                        </p>
                    )}
                    {errors.length > 0 && (
                        <ul className="mt-3 space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                            {errors.map((e) => (
                                <li key={e}>{e}</li>
                            ))}
                        </ul>
                    )}
                </section>
            ) : (
                source.kind === 'uploaded-dieline' && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
                        Custom uploaded dieline active. Scale its size in the <span className="font-semibold text-slate-800">Box Styles</span> tab, or
                        choose its board material below.
                    </div>
                )
            )}

            {measuredOctagon && !params.measuredPaperPreset ? (
                <section>
                    <SectionTitle>Reference stock</SectionTitle>
                    <p className="text-xs text-slate-600">E-flute corrugated board · 1.5 mm · Fixed Manufacture size</p>
                </section>
            ) : (!rigidLidBase || (params && rigidTemplateId(params))) && !params?.sleevePen36201107 && !params?.options?.doubleDoor && params?.rigidCoreProfile !== 361011 && <MaterialPicker params={params} doubleDoorSizeMode={currentSizeMode} />}
            {/* Pacdora 361011 is rigid with no material menu: its board thickness
                is the Chipboard field above (0.5-4 mm), so no picker is shown. */}
            {/* Finish options; a rigid box shows none. */}
            {!frontTabLock && !(params && boxKind(params) === 'rigid') && !params?.options?.doubleDoor && <FinishOptions />}
        </div>
    );
}

/** Surface finish options (Lamination, Foil, Spot UV) */
function FinishOptions() {
    const finish = useEditorStore((s) => s.design.finish);
    const setFinish = useEditorStore((s) => s.setFinish);

    return (
        <section className="mb-4">
            <SectionTitle>Finish</SectionTitle>
            <div className="flex flex-col gap-3">
                {/* Lamination */}
                <div>
                    <div className="mb-2 text-[11px] font-semibold text-slate-600 uppercase tracking-wide">Lamination</div>
                    <div className="grid grid-cols-3 gap-1.5">
                        {(['matte', 'gloss', 'soft-touch'] as const).map((lam) => (
                            <button
                                key={lam}
                                type="button"
                                onClick={() => setFinish({ lamination: lam })}
                                className={cn(
                                    'rounded-lg py-1.5 text-[11px] font-semibold capitalize transition',
                                    (finish?.lamination ?? 'matte') === lam
                                        ? 'bg-brand-700 text-white shadow-sm'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                )}
                            >
                                {lam}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Foil */}
                <div>
                    <div className="mb-2 text-[11px] font-semibold text-slate-600 uppercase tracking-wide">Foil</div>
                    <div className="grid grid-cols-2 gap-1.5">
                        {(['none', 'gold', 'silver'] as const).map((foil) => (
                            <button
                                key={foil}
                                type="button"
                                onClick={() => setFinish({ foil })}
                                className={cn(
                                    'rounded-lg px-2.5 py-1.5 text-[11px] font-semibold capitalize transition',
                                    (finish?.foil ?? 'none') === foil
                                        ? 'bg-brand-700 text-white shadow-sm'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                )}
                            >
                                {foil === 'none' ? 'No Foil' : `${foil} Foil`}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Spot UV */}
                <div>
                    <div className="mb-2 text-[11px] font-semibold text-slate-600 uppercase tracking-wide">Special Effects</div>
                    <button
                        type="button"
                        onClick={() => setFinish({ spotUv: !finish?.spotUv })}
                        className={cn(
                            'w-full rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition',
                            finish?.spotUv ? 'bg-brand-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                        )}
                    >
                        Spot UV
                    </button>
                </div>
            </div>
        </section>
    );
}
