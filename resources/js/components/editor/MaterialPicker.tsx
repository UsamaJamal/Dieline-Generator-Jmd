import { greyedMaterialConversion, pickerMaterialGroups } from './pickerMaterialGroups';
import {
    isSquareDrawer36201103,
    SQUARE_DRAWER_36201103_THICKNESS_RANGE_MM,
    squareDrawerBoardPatch,
    squareDrawerSizeMode,
    squareDrawerSizeModePatch,
    type SquareDrawer36201103SizeMode,
} from '@/lib/dieline/squareDrawer36201103Size';
import {
    isSkincare36601001,
    SKINCARE_36601001_THICKNESS_RANGE_MM,
    skincareBoardPatch,
    skincareSizeMode,
    skincareSizeModePatch,
    type Skincare36601001SizeMode,
} from '@/lib/dieline/skincare36601001Size';
import { thicknessOnly } from '@/lib/dieline/rigidFields';
import { rigidTemplateId } from '@/lib/dieline/rigidOuter';
import { hasSizeMode, sizeModeOf } from '@/lib/dieline/sizeMode';
import { catalogueCaliper } from '@/lib/dieline/catalogueMeasurements';
import { isFlipTopMagnetic361011 } from '@/lib/three/boxStock';
import { boardThickness, boxKind, fromMm, LIMITS, roundThickness, toMm, withBoard } from '@/lib/dieline';
import {
    clampThickness,
    customThicknessDefault,
    greyboardsFor,
    MATERIAL_COLORS,
    materialColor,
    nearestMaterial,
    pickedThickness,
    thicknessRange,
    useMaterialsVersion,
    type MaterialGroup,
    type MaterialOption,
} from '@/lib/three/materials';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { ChevronDown, ChevronRight, ChevronUp, Info, Minus, Palette, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

function Swatch({ item, customColor }: { item?: MaterialOption | null; customColor?: string }) {
    if (!item && customColor) {
        return <span className="size-5 shrink-0 rounded-full border border-slate-200" style={{ backgroundColor: customColor }} />;
    }
    if (!item) return null;
    if (item.value === 'transparent') {
        return (
            <span className="size-5 shrink-0 rounded-full border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#fff_0%_50%)] bg-[length:8px_8px]" />
        );
    }
    if (item.image_url) {
        return <img src={item.image_url} alt="" className="size-5 shrink-0 rounded-full border border-slate-200 object-cover" />;
    }
    return <span className="size-5 shrink-0 rounded-full border border-slate-200" style={{ backgroundColor: item.outside }} />;
}

type SelectProps = {
    title: string;
    /** What the "i" button explains. */
    info: string;
    groups: MaterialGroup[];
    /** The item in use, or null when the box has something that is not on the list. */
    activeItem: MaterialOption | null;
    /** Name and colour of what is in use. */
    label: string;
    colour: string;
    onPick: (item: MaterialOption) => void;
    /** A greyed item Pacdora converts instead of rejecting; true when handled. */
    onDisabledPick?: (item: MaterialOption) => boolean;
    children?: ReactNode;
};

/** Cascading selector like a CAD stock picker: categories on the left, weights / flutes on the right. */
function MaterialSelect({ title, info, groups, activeItem, label, colour, onPick, onDisabledPick, children }: SelectProps) {
    const [open, setOpen] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);
    const [hoveredGroup, setHoveredGroup] = useState<string>('');
    const [pos, setPos] = useState<{ left: number; top: number; width: number; maxH: number } | null>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const openMenu = () => {
        const defaultGroup = activeItem?.group || groups[0]?.group || '';
        setHoveredGroup(defaultGroup);
        setOpen(true);
    };

    useLayoutEffect(() => {
        if (!open || !triggerRef.current) return;
        const updatePos = () => {
            const r = triggerRef.current?.getBoundingClientRect();
            if (!r) return;
            const spaceBelow = window.innerHeight - r.bottom - 12;
            // Always open below the trigger, like before: flipping above
            // covered the size fields. Tall enough for every material group
            // (White/Kraft/Art/Corrugated) at once: a shorter menu hid Kraft
            // and Art behind an unmarked scroll, so the picker looked like
            // White + Corrugated only.
            const maxH = Math.min(340, Math.max(200, spaceBelow));
            const top = r.bottom + 6;
            setPos({ left: r.left, top, width: r.width, maxH });
        };
        updatePos();
        window.addEventListener('resize', updatePos);
        window.addEventListener('scroll', updatePos, true);
        return () => {
            window.removeEventListener('resize', updatePos);
            window.removeEventListener('scroll', updatePos, true);
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: PointerEvent) => {
            const t = e.target as Node;
            if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t)) setOpen(false);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const currentGroup = groups.find((g) => g.group === hoveredGroup) ?? groups[0];

    const pickItem = (item: MaterialOption) => {
        // Greyed stock is shown but not suited to this box: never pick
        // it, even if a click reaches here past the disabled button.
        // The one proven exception (10001038 greyed B-flute) converts
        // to Custom corrugated through onDisabledPick instead.
        if (item.disabled) {
            if (onDisabledPick?.(item)) setOpen(false);
            return;
        }
        onPick(item);
        setOpen(false);
    };

    return (
        <section>
            <div className="mb-2.5 flex items-center gap-1.5">
                <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                <button
                    type="button"
                    aria-label={`${title}: info`}
                    title={info}
                    onClick={() => setInfoOpen((v) => !v)}
                    className="text-slate-400 transition hover:text-slate-600"
                >
                    <Info className="size-4" />
                </button>
            </div>
            {infoOpen && <p className="mb-2.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">{info}</p>}

            <button
                ref={triggerRef}
                type="button"
                aria-label={`${title}: ${label}`}
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => (open ? setOpen(false) : openMenu())}
                className={cn(
                    'flex w-full items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5 text-left text-sm text-slate-900 transition',
                    open ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-300',
                )}
            >
                <Swatch item={activeItem} customColor={colour} />
                <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
                {open ? <ChevronUp className="size-4 shrink-0 text-slate-500" /> : <ChevronDown className="size-4 shrink-0 text-slate-500" />}
            </button>

            {children}

            {open &&
                pos &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="dialog"
                        aria-label="Material categories"
                        style={{ left: pos.left, top: pos.top }}
                        className="fixed z-[110] flex items-start gap-2"
                    >
                        <div
                            role="listbox"
                            aria-label="Material groups"
                            style={{ width: Math.max(220, pos.width), maxHeight: pos.maxH }}
                            className="overflow-y-auto rounded-2xl border border-slate-200/80 bg-white py-1.5 shadow-2xl shadow-slate-900/15"
                        >
                            {groups.map((g) => {
                                const selected = currentGroup?.group === g.group;
                                return (
                                    <button
                                        key={g.group}
                                        type="button"
                                        onMouseEnter={() => setHoveredGroup(g.group)}
                                        onClick={() => setHoveredGroup(g.group)}
                                        className={cn(
                                            'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition',
                                            selected ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-600 hover:bg-slate-50',
                                        )}
                                    >
                                        <span>{g.group}</span>
                                        <ChevronRight className="size-3.5 text-slate-400" />
                                    </button>
                                );
                            })}
                        </div>

                        {currentGroup && (
                            <div
                                role="listbox"
                                aria-label={`${currentGroup.group} options`}
                                style={{ maxHeight: pos.maxH }}
                                className="max-w-[330px] min-w-[260px] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white py-1.5 shadow-2xl shadow-slate-900/15"
                            >
                                {currentGroup.items.map((item) => {
                                    const isActive = activeItem?.value === item.value;
                                    return (
                                        <button
                                            key={item.value}
                                            type="button"
                                            role="option"
                                            aria-selected={isActive}
                                            disabled={item.disabled && !onDisabledPick}
                                            aria-disabled={item.disabled || undefined}
                                            title={item.disabled ? 'Not suited to this box' : undefined}
                                            onClick={() => pickItem(item)}
                                            className={cn(
                                                'flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition',
                                                item.disabled ? 'cursor-not-allowed text-slate-400 [&_span:first-child]:opacity-50' : isActive ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-700 hover:bg-slate-50',
                                            )}
                                        >
                                            <Swatch item={item} />
                                            <span className="truncate">{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>,
                    document.body,
                )}
        </section>
    );
}

/**
 * "Choose material": the stock this kind of box can be made of, from Filament's Library -> Materials.
 * A rigid box has two: the greyboard it is built from, which sets its sizes, and the wrap paper
 * over it, which only sets how it looks.
 */
export default function MaterialPicker({ params, doubleDoorSizeMode }: { params: BoxParams | null; doubleDoorSizeMode?: 'manufacture' | 'inside' }) {
    const material = useEditorStore((s) => s.design.material);
    const setMaterial = useEditorStore((s) => s.setMaterial);
    const updateParams = useEditorStore((s) => s.updateParams);
    useMaterialsVersion();

    const kind = params ? boxKind(params) : undefined;
    const rigid = kind === 'rigid';
    const groups = pickerMaterialGroups(params);
    const allItems = groups.flatMap((g) => g.items);
    const boardMm = params ? toMm(boardThickness(params), params.unit) : 0;

    // 'white' and 'kraft' are only a colour: show the stock of that colour nearest the box's thickness.
    const spec = MATERIAL_COLORS[material];
    const activeItem =
        allItems.find((i) => i.value === material) ??
        (material === 'white' || material === 'kraft'
            ? nearestMaterial(
                  allItems.filter((i) => i.group === spec?.group),
                  rigid ? 0 : boardMm,
              )
            : null) ??
        null;
    const isCustomHex = material.startsWith('#');
    const activeOutside = activeItem?.outside ?? materialColor(material, 'outside');

    const setBoard = (mm?: number | null) => {
        if (!mm || !params) return;
        const thickness = roundThickness(fromMm(clampThickness(mm, thicknessRange(params, 'greyboard-2')), params.unit), params.unit);
        if (thickness !== boardThickness(params) || thickness !== params.thickness) updateParams(withBoard(params, thickness, doubleDoorSizeMode));
    };

    const boards = greyboardsFor(params);
    const board = boards.find((b) => Math.abs((b.thicknessMm ?? 0) - boardMm) < 0.02) ?? null;

    // Pacdora 361011 Flip Top Magnetic: chipboard only, no material
    // menu. BoxSettings hides this picker when the profile flag is
    // present; a saved draft without it gets the chipboard selector
    // here instead of the generic rigid wrap-paper picker.
    if (params && isFlipTopMagnetic361011(params)) {
        return (
            <MaterialSelect
                title="Choose board"
                info="The greyboard (chipboard) the box is built from. Its thickness sets the dieline, the 3D box and the outside size."
                groups={[{ group: 'Greyboard', items: boards }]}
                activeItem={board}
                label={board?.label ?? `Custom greyboard (${boardThickness(params)} ${params.unit})`}
                colour={MATERIAL_COLORS['greyboard-2']?.outside ?? '#a8a59e'}
                onPick={(item) => setBoard(item.thicknessMm)}
            />
        );
    }
    // Pacdora has no board or wrap menu on a rigid box, only the board's thickness.
    if (params && thicknessOnly(params)) {
        return hasSizeMode(params) ? (
            <div className="flex flex-col gap-5">
                <ThicknessStepper params={params} material={material} />
                <SizeModeSelect params={params} />
            </div>
        ) : <ThicknessStepper params={params} material={material} />;
    }
    // 36201103, 36601001 and the boxes of `rigidTemplateId` have no board or wrap choice on Pacdora, only a custom thickness.
    if (params && rigidTemplateId(params)) return <ThicknessStepper params={params} material={material} sizeMode={doubleDoorSizeMode} />;
    if (params && (isSquareDrawer36201103(params) || isSkincare36601001(params))) {
        return (
            <div className="flex flex-col gap-5">
                <ThicknessStepper params={params} material={material} />
                <SizeModeSelect params={params} />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {rigid && params && (
                <MaterialSelect
                    title="Choose board"
                    info="The greyboard (chipboard) the box is built from. Its thickness sets the dieline, the 3D box and the outside size."
                    groups={[{ group: 'Greyboard', items: boards }]}
                    activeItem={board}
                    label={board?.label ?? `Custom greyboard (${boardThickness(params)} ${params.unit})`}
                    colour={MATERIAL_COLORS['greyboard-2']?.outside ?? '#a8a59e'}
                    onPick={(item) => setBoard(item.thicknessMm)}
                />
            )}
            <MaterialSelect
                title={rigid ? 'Choose wrap paper' : 'Choose material'}
                info={
                    rigid
                        ? 'The paper glued over the greyboard. It changes how the box looks, not its size.'
                        : 'Only the stock this kind of box can be made of. Picking a weight or flute also sets the board thickness.'
                }
                groups={groups}
                activeItem={activeItem}
                label={activeItem?.label ?? (isCustomHex ? `Custom (${material.toUpperCase()})` : (spec?.label ?? material))}
                colour={activeOutside}
                onDisabledPick={params?.options?.cosmeticsJar && !rigid ? (item) => {
                    const conversion = greyedMaterialConversion(params, item.value);
                    if (!conversion) return false;
                    setMaterial(conversion.value, conversion.thicknessMm);
                    return true;
                } : undefined}
                onPick={(item) => {
                    if (rigid || !params) {
                        setMaterial(item.value);
                        return;
                    }
                    // Stock and thickness are one undoable selection. A custom board starts at Pacdora's own thickness, not the last stock's.
                    if (!item.customizable || item.value !== material) {
                        // 102052/110430 generators read measuredEditorStock: keep it in
                        // step so custom white/kraft thickness moves the overall size.
                        if (params.tuckBottle110430 || params.hanging102052 || params.christmas112031 || params.flipTop158230 || params.options?.buttonholeFaceCream) updateParams({ measuredEditorStock: item.value });
                        setMaterial(item.value, customThicknessDefault(params, item.value) ?? pickedThickness(params, item.value, item.thicknessMm));
                    }
                }}
            >
                {/* A colour-only material has no stock ID for the 158080 cutter. */}
                {params?.style !== 'octagon-flip-top' && (activeItem?.customizable || isCustomHex) && (
                    <label className="mt-2.5 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 transition hover:border-slate-300">
                        <span className="flex items-center gap-2 font-medium">
                            <Palette className="size-3.5 text-slate-500" />
                            Custom board colour
                        </span>
                        <span className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-500 uppercase">{isCustomHex ? material : activeOutside}</span>
                            <span
                                className="relative size-5 overflow-hidden rounded-full border border-slate-300"
                                style={{ backgroundColor: activeOutside }}
                            >
                                <input
                                    type="color"
                                    aria-label="Custom board colour"
                                    value={isCustomHex ? material : activeOutside}
                                    onChange={(e) => setMaterial(e.target.value)}
                                    className="absolute inset-0 cursor-pointer opacity-0"
                                />
                            </span>
                        </span>
                    </label>
                )}
            </MaterialSelect>
            {params && !rigid && <ThicknessStepper params={params} material={material} />}
            {params && hasSizeMode(params) && <SizeModeSelect params={params} />}
        </div>
    );
}

/**
 * The size mode of 36201103, 36601001 and the boxes of sizeMode.ts, under Custom thickness. Custom menu:
 * hovered/selected green, others light grey. The menu is explicitly anchored
 * below its trigger (absolute top-full left-0 right-0, z-[110]) inside the
 * relative wrapper, so it never opens upward. Note for the dropdown agent:
 * MaterialSelect above is a separate portal menu with its own below/above
 * positioning and was deliberately left untouched here.
 */
function SizeModeSelect({ params }: { params: BoxParams }) {
    const general = hasSizeMode(params);
    const updateParams = useEditorStore((s) => s.updateParams);
    const [open, setOpen] = useState(false);
    const [hovered, setHovered] = useState<SquareDrawer36201103SizeMode | Skincare36601001SizeMode | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const skincare = isSkincare36601001(params);
    const mode = general ? sizeModeOf(params) : skincare ? skincareSizeMode(params) : squareDrawerSizeMode(params);
    const options: { value: SquareDrawer36201103SizeMode; label: string }[] = [
        { value: 'manufacture', label: 'Manufacture dimensions' },
        { value: 'inner', label: 'Inner dimensions' },
        { value: 'outer', label: 'Outer dimensions' },
    ];
    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);
    return (
        <section>
            <h3 className="text-sm font-semibold text-slate-900">Size mode</h3>
            <div ref={rootRef} className="relative mt-2.5">
                <button
                    type="button"
                    aria-label="Size mode"
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    onClick={() => setOpen((v) => !v)}
                    className={cn('flex w-full items-center justify-between rounded-xl border bg-white px-3 py-2.5 text-left text-sm font-medium text-slate-900 transition', open ? 'border-emerald-800 ring-2 ring-emerald-100' : 'border-slate-200 hover:border-slate-300')}
                >
                    <span>{options.find((o) => o.value === mode)?.label}</span>
                    {open ? <ChevronUp className="size-4 shrink-0 text-slate-500" /> : <ChevronDown className="size-4 shrink-0 text-slate-500" />}
                </button>
                {open && (
                    <div role="listbox" aria-label="Size mode options" className="absolute top-full right-0 left-0 z-[110] mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-2xl shadow-slate-900/15">
                        {options.map((o) => {
                            const active = hovered ? hovered === o.value : mode === o.value;
                            return (
                                <button
                                    key={o.value}
                                    type="button"
                                    role="option"
                                    aria-selected={mode === o.value}
                                    onMouseEnter={() => setHovered(o.value)}
                                    onMouseLeave={() => setHovered(null)}
                                    onFocus={() => setHovered(o.value)}
                                    onBlur={() => setHovered(null)}
                                    onClick={() => { updateParams(general ? { sizeMode: o.value } : skincare ? skincareSizeModePatch(params, o.value) : squareDrawerSizeModePatch(params, o.value)); setOpen(false); }}
                                    className={cn('w-full px-4 py-2.5 text-left text-sm transition', active ? 'bg-emerald-800 font-medium text-white' : 'bg-slate-100 text-slate-600')}
                                >
                                    {o.label}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
}

/**
 * The board's thickness under the material, as on Pacdora: "Custom thickness" with the range the
 * material allows on this box and − / + buttons, or a locked "Thickness" for a stock that comes in one
 * thickness only (docs/pacdora-thickness-limits.md).
 */
export function ThicknessStepper({ params, material, sizeMode }: {
    params: BoxParams;
    material: string;
    sizeMode?: 'manufacture' | 'inside';
}) {
    const updateParams = useEditorStore((s) => s.updateParams);
    const squareDrawer = isSquareDrawer36201103(params);
    const skincare = isSkincare36601001(params);
    const rigidLidBase = params.style === 'rigid-lid-base' && !params.options?.skincareLid;
    const range = rigidLidBase
        ? { min: 0.5, max: 4, fixed: false }
        : squareDrawer
        ? { ...SQUARE_DRAWER_36201103_THICKNESS_RANGE_MM, fixed: false }
        : skincare
          ? { ...SKINCARE_36601001_THICKNESS_RANGE_MM, fixed: false }
          : thicknessRange(params, material);
    const { unit } = params;
    const inUnit = (mm: number) => roundThickness(fromMm(mm, unit), unit);
    const min = inUnit(range?.min ?? LIMITS.thickness.min);
    const max = inUnit(range?.max ?? LIMITS.thickness.max);
    const fixed = !!range?.fixed;
    const step = unit === 'in' ? 0.01 : 0.1;
    const value = params.construction === 'rigid' ? boardThickness(params) : params.thickness;

    // Pacdora shows 0.5, not 0.5000000: trim float noise to the unit's decimals.
    const fmt = (v: number) => String(roundThickness(v, unit));
    const [text, setText] = useState(fmt(value));
    useEffect(() => setText(fmt(value)), [value, unit]);

    const set = (v: number) => {
        const next = roundThickness(Math.min(max, Math.max(min, v)), unit);
        setText(fmt(next));
        // 36201103 / 36601001 keep the size shown in their size mode when the board changes.
        // Otherwise thickness + stock identity together: 102052/110430 overall size
        // moves with custom white/kraft thickness only when the generator
        // knows the stock (otherwise t>0.55 reads as corrugated).
        if (next !== value) updateParams(
            squareDrawer
                ? squareDrawerBoardPatch(params, next)
                : skincare
                  ? skincareBoardPatch(params, next)
                  : {
                        ...withBoard(params, next, sizeMode),
                        ...((params.tuckBottle110430 || params.hanging102052 || params.christmas112031 || params.flipTop158230) ? { measuredEditorStock: material } : {}),
                    },
        );
    };
    const commit = () => {
        const n = Number(text);
        if (!Number.isFinite(n) || n <= 0) setText(fmt(value));
        else set(n);
    };

    const button = 'flex size-9 shrink-0 items-center justify-center text-slate-500 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-300';
    return (
        <section>
            <h3 className="text-sm font-semibold text-slate-900">{range && !fixed ? 'Custom thickness' : 'Thickness'}</h3>
            {range && !fixed && (
                <p className="mt-0.5 text-[11px] text-slate-400">
                    ({fmt(min)}~{fmt(max)}{unit})
                </p>
            )}
            <div className={cn('mt-2.5 flex items-center rounded-xl border border-slate-200 bg-white', fixed && 'bg-slate-50')}>
                <button type="button" aria-label="Thinner" disabled={fixed || value <= min} onClick={() => set(value - step)} className={button}>
                    <Minus className="size-4" />
                </button>
                <input
                    type="number"
                    inputMode="decimal"
                    aria-label="Thickness"
                    min={min}
                    max={max}
                    step={step}
                    value={text}
                    disabled={fixed}
                    onChange={(e) => setText(e.target.value)}
                    onBlur={commit}
                    onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    className="w-full min-w-0 [appearance:textfield] bg-transparent py-2 text-center text-sm font-semibold text-slate-900 tabular-nums outline-none disabled:text-slate-400 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button type="button" aria-label="Thicker" disabled={fixed || value >= max} onClick={() => set(value + step)} className={button}>
                    <Plus className="size-4" />
                </button>
            </div>
        </section>
    );
}
