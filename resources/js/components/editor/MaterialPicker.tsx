import { boardThickness, boxKind, fromMm, LIMITS, roundThickness, toMm, withBoard } from '@/lib/dieline';
import {
    clampThickness,
    greyboards,
    MATERIAL_COLORS,
    materialColor,
    materialGroups,
    materialGroupsFor,
    nearestMaterial,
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
    children?: ReactNode;
};

/** Cascading selector like a CAD stock picker: categories on the left, weights / flutes on the right. */
function MaterialSelect({ title, info, groups, activeItem, label, colour, onPick, children }: SelectProps) {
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
            const spaceAbove = r.top - 12;
            const openBelow = spaceBelow >= 110 || spaceBelow >= spaceAbove;
            const maxH = Math.min(300, Math.max(110, openBelow ? spaceBelow : spaceAbove));
            const top = openBelow ? r.bottom + 6 : Math.max(8, r.top - maxH - 6);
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
                                            disabled={item.disabled}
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
export default function MaterialPicker({ params }: { params: BoxParams | null }) {
    const material = useEditorStore((s) => s.design.material);
    const setMaterial = useEditorStore((s) => s.setMaterial);
    const updateParams = useEditorStore((s) => s.updateParams);
    useMaterialsVersion();

    const kind = params ? boxKind(params) : undefined;
    const rigid = kind === 'rigid';
    const baseGroups = materialGroupsFor(params);
    const envelopeMaterials = new Set(['white-210g', 'white-250g', 'white-custom', 'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom']);
    const sleeveMaterials = new Set(['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom']);
    const displayMaterials = new Set(['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom', 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom']);
    const giftTuckFlutes = new Set(['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom']);
    const cosmeticsMaterials = new Set(['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom', ...giftTuckFlutes]);
    const arcFlutes = ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom'];
    const groups = params?.options?.lockFlipTop || params?.options?.bodyLotion
        ? materialGroups().filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(group.group))
        : params?.options?.arcOverlap || params?.options?.perfumeLid
        ? [...materialGroups().filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper'].includes(group.group)), { group: 'Corrugated Board', items: arcFlutes.map((value) => ({ value, ...MATERIAL_COLORS[value] })) }]
        : params?.options?.cosmeticsJar
        ? baseGroups.filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(group.group))
            .map((group) => ({ ...group, items: group.items.filter((item) => cosmeticsMaterials.has(item.value)).map((item) => ({ ...item, disabled: item.value === 'kraft-120g' || item.disabled })) }))
            .filter((group) => group.items.length > 0)
        : params?.style === 'straight-tuck' && params.options?.giftTuckEnd
        ? baseGroups.filter((group) => ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board'].includes(group.group))
            .map((group) => ({ ...group, items: group.items.filter((item) => group.group !== 'Corrugated Board' || giftTuckFlutes.has(item.value)).sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) }))
            .filter((group) => group.items.length > 0)
        : params?.style === 'envelope'
        ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => envelopeMaterials.has(item.value)) })).filter((group) => group.items.length > 0)
        : params?.style === 'sleeve'
          ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => sleeveMaterials.has(item.value)).sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) })).filter((group) => group.items.length > 0)
        : params?.style === 'display'
          ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => displayMaterials.has(item.value)).sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) })).filter((group) => group.items.length > 0)
        : params?.style === 'hinged-lid-tray' && params.options?.window
          ? baseGroups.map((group) => ({ ...group, items: group.items.filter((item) => displayMaterials.has(item.value) && item.value !== 'corrugated-a').sort((a, b) => Number(!!a.customizable) - Number(!!b.customizable)) })).filter((group) => group.items.length > 0)
        : params?.style === 'hex-lid-base' || params?.style === 'roll-lid-base' || params?.style === 'fefco-0300' || params?.style === 'fefco-0331'
          ? // Pacdora's lists for these boxes (161080, 160160): what is too thick or too thin for their double walls is shown greyed out, last.
            baseGroups
                .map((group) => ({
                    ...group,
                    items: group.items
                        .filter((item) => displayMaterials.has(item.value) || item.value === 'kraft-120g')
                        .map((item) => ({ ...item, disabled:
                                params.style === 'roll-lid-base' || params.style === 'fefco-0300' || params.style === 'fefco-0331'
                                    ? item.value === 'kraft-120g'
                                    : group.group === 'Corrugated Board' && !['corrugated-n', 'corrugated-f', 'corrugated-custom'].includes(item.value),
                        }))
                        .sort((a, b) => Number(a.disabled) - Number(b.disabled) || Number(!!a.customizable) - Number(!!b.customizable)),
                }))
                .filter((group) => group.items.length > 0)
        : baseGroups;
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
        const thickness = roundThickness(fromMm(mm, params.unit), params.unit);
        if (thickness !== boardThickness(params) || thickness !== params.thickness) updateParams(withBoard(params, thickness));
    };

    const boards = greyboards();
    const board = boards.find((b) => Math.abs((b.thicknessMm ?? 0) - boardMm) < 0.02) ?? null;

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
                onPick={(item) => {
                    if (rigid || !params) {
                        setMaterial(item.value);
                        return;
                    }
                    // Stock and thickness are one undoable selection; custom stock clamps to its range.
                    setMaterial(item.value, item.thicknessMm ?? clampThickness(boardMm, thicknessRange(params, item.value), item.value));
                }}
            >
                {(activeItem?.customizable || isCustomHex) && (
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
        </div>
    );
}

/**
 * The board's thickness under the material, as on Pacdora: "Custom thickness" with the range the
 * material allows on this box and − / + buttons, or a locked "Thickness" for a stock that comes in one
 * thickness only (docs/pacdora-thickness-limits.md).
 */
function ThicknessStepper({ params, material }: { params: BoxParams; material: string }) {
    const updateParams = useEditorStore((s) => s.updateParams);
    const range = thicknessRange(params, material);
    const { unit } = params;
    const inUnit = (mm: number) => roundThickness(fromMm(mm, unit), unit);
    const min = inUnit(range?.min ?? LIMITS.thickness.min);
    const max = inUnit(range?.max ?? LIMITS.thickness.max);
    const fixed = !!range?.fixed;
    const step = unit === 'in' ? 0.01 : 0.1;
    const value = params.thickness;

    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);

    const set = (v: number) => {
        const next = roundThickness(Math.min(max, Math.max(min, v)), unit);
        setText(String(next));
        if (next !== value) updateParams(withBoard(params, next));
    };
    const commit = () => {
        const n = Number(text);
        if (!Number.isFinite(n) || n <= 0) setText(String(value));
        else set(n);
    };

    const button = 'flex size-9 shrink-0 items-center justify-center text-slate-500 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-300';
    return (
        <section>
            <h3 className="text-sm font-semibold text-slate-900">{range && !fixed ? 'Custom thickness' : 'Thickness'}</h3>
            {range && !fixed && (
                <p className="mt-0.5 text-[11px] text-slate-400">
                    ({min}~{max}
                    {unit})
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
