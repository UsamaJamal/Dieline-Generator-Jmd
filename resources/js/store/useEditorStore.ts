import { select0409MeasuredStock } from '@/lib/dieline/styles/fefco0409-profile';
import { flapFields, generateDieline, optionDefaults, raisedToLeast, resetFlaps, type FlapGroupKey } from '@/lib/dieline';
import { drawingForMaterial, withoutStaleCosmeticsJarTuck } from '@/lib/dieline/catalogueMeasurements';
import { resolveFlaps } from '@/lib/dieline/flaps';
import { withoutStaleFefco0300Flaps } from '@/lib/dieline/styles/fefco0300';
import { heldBleed } from '@/lib/dieline/flapSpecs';
import { fefco0471Mailer156000Details } from '@/lib/dieline/styles/fefco0471Mailer156000Profile';
import { bagFlapLimits } from '@/lib/dieline/styles/bag';
import { dims } from '@/lib/dieline/styles/parts';
import { fivePanelProofFits } from '@/lib/dieline/styles/corrugated';
import { boxKind } from '@/lib/dieline/boxKind';
import { carryNumbers } from '@/lib/dieline/heldNumbers';
import { keepShownSize, numbersTyped } from '@/lib/dieline/sizeMode';
import { bounds, fromMm, round, roundThickness, toMm } from '@/lib/dieline/geometry';
import { panelsFromLineTags } from '@/lib/dieline/uploadedSvg';
import { faceColorKey } from '@/lib/faceColors';
import { isUnavailableStock } from '@/lib/three/boxStock';
import { afterThicknessEdit, boardAsShown, fitStockToSize, materialFor, withMaterialBoard } from '@/lib/three/materials';
import type { BoxParams, BoxSource, CanvasObject, Design, DesignPartKey, FlapKey, FlapSizes, Panel, Pt, UvFace } from '@/types/design';
import { temporal } from 'zundo';
import { create } from 'zustand';

export type EditorTab = 'box' | 'basics' | 'flaps' | 'uploads' | 'elements' | 'text' | 'inspirations' | 'qr' | 'ai';
export type BoxSide = 'outside' | 'inside';
export type CanvasTool = 'select' | 'pan';
export type CameraPreset = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
export type ZOrderMove = 'forward' | 'backward' | 'front' | 'back';

/** Server copy of the design: its id, name and the design as last saved (to tell if there are unsaved changes). */
export type DesignMeta = { id: number | null; name: string; baseline: Design | null };

/** A partial update for one canvas object: props are merged, other fields replaced. */
export type ObjectPatch = { id: string; props?: Record<string, unknown>; locked?: boolean; effect?: CanvasObject['effect'] };

let idCounter = 0;
export function newObjectId(): string {
    idCounter += 1;
    return `obj-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

/** Deep copy with fresh ids (group children too), so copies never share ids with originals. */
export function cloneWithNewIds(obj: CanvasObject): CanvasObject {
    const children = Array.isArray(obj.props.children) ? (obj.props.children as CanvasObject[]).map(cloneWithNewIds) : undefined;
    return { ...obj, id: newObjectId(), props: { ...obj.props, ...(children ? { children } : {}) } };
}

const NO_OBJECTS: CanvasObject[] = [];

/**
 * Pacdora keeps the bleed it draws when another stock is picked, and only raises it to that stock's least one (3 mm on paper, 5 on
 * corrugated): white, N-flute, white again is drawn at 5, where a fresh page has 3; a bleed typed after that counts. Only the boxes on
 * which this was read step by step: 181230, 10201801, 184130, 150440 and 128024 (30 December 2026), 156260, 156000, 112043 and 203010 (31 December 2026); where a size edit changes the stock, on 10201801, 150440 and 184130, and 203010 (8 typed on B-flute stays on the E-flute a size brings; a size that brings paper back was not read; 31 December 2026). A design that is opened keeps the bleed it was saved with.
 */
const HOLDS_BLEED: readonly BoxParams['style'][] = ['gusseted-polygon-tube', 'ampoule-lock-top', 'rotating-gift', 'flip-top-fixed', 'gift-sleeve-128024', 'flip-top-folio', 'fefco-0471', 'tuck-end-handle', 'lock-end'];
const HOLDS_BLEED_OVER_SIZE: readonly BoxParams['style'][] = ['ampoule-lock-top', 'flip-top-fixed', 'rotating-gift', 'lock-end'];

/**
 * Pacdora's Details tab on these boxes: once one size there is typed, the others stay as they were too, over a new size, size mode or
 * board, and are only held to its limits, each time from the number they had (150440, 10201801, 181230, 128024, 203010, 112043, 156260 and 156000, read 31 December 2026). Until then all follow the box, with a typed bleed too. The bleed has its own rule.
 */
const HOLDS_DETAILS: readonly BoxParams['style'][] = ['fefco-0471', 'flip-top-folio', 'flip-top-fixed', 'ampoule-lock-top', 'gusseted-polygon-tube', 'gift-sleeve-128024', 'lock-end', 'tuck-end-handle'];
/** Of these, the boxes on which every number typed holds the others anew, as they are shown at that moment. */
const HOLDS_AS_SHOWN: readonly BoxParams['style'][] = ['fefco-0471', 'ampoule-lock-top', 'gusseted-polygon-tube', 'gift-sleeve-128024', 'lock-end', 'tuck-end-handle'];
/** 128024's sleeve takes nothing typed: it goes by the tray. */
const FOLLOWS_TRAY = ['outerLength', 'outerWidth', 'outerHeight'];
const heldDetails = (params: BoxParams): FlapSizes => {
    // 156260 (read 31 December 2026): all but SX, which is the board's own whatever was typed. Held to the last digit, so that typing one number moves no other.
    if (params.style === 'flip-top-folio') {
        const mm = resolveFlaps(params);
        return Object.fromEntries(Object.entries(flapFields(params)).flatMap(([key, { unit }]) => (key === 'bleed' || key === 'innerSetback' ? [] : [[key, unit === 'in' ? fromMm(mm[key as FlapKey], 'in') : mm[key as FlapKey]]])));
    }
    // 156000: all nine as they are drawn, to the last digit too: the panel writes only the hundredths (0.175 as 0.17).
    if (params.style === 'fefco-0471') return Object.fromEntries(Object.entries(fefco0471Mailer156000Details(params).values).flatMap(([key, mm]) => (key === 'bleed' ? [] : [[key, round(fromMm(mm, params.unit), 8)]])));
    const fields = flapFields(params);
    // 10201801's page holds the hundredth of a millimetre, of which the 4 decimals of an inch are not the whole (K3 20.745 mm, read 31 December 2026).
    if (params.style === 'ampoule-lock-top' && params.unit === 'in') {
        const mm = resolveFlaps(params);
        for (const [key, field] of Object.entries(fields)) if (field.unit === 'in') field.value = round(fromMm(round(mm[key as FlapKey], 2), 'in'), 8);
    }
    // 10201801 has no inner corner radius to keep until there is an inner lock.
    const none = params.style === 'ampoule-lock-top' && !fields.lockCount.value ? 'tongueRadius' : null;
    return Object.fromEntries(Object.entries(fields).flatMap(([key, field]) => (key === 'bleed' || key === none || (params.style === 'gift-sleeve-128024' && FOLLOWS_TRAY.includes(key)) ? [] : [[key, field.value]])));
};
function withHeldBleed(params: BoxParams, before: BoxParams, from: string, to: string): BoxParams {
    if (from === to || !HOLDS_BLEED.includes(params.style) || !/^(white|kraft|art|corrugated)-/.test(to)) return params;
    const drawn = (p: BoxParams, stock: string) => {
        const box = drawingForMaterial(p, stock);
        // 128024 takes up to a second to draw at its largest; its bleed is the Details panel's own number.
        return (box.style === 'gift-sleeve-128024' ? resolveFlaps(box).bleed : generateDieline(box).bleed) ?? 0;
    };
    try {
        const held = Math.max(drawn(before, from), to.startsWith('corrugated-') ? 5 : 3);
        return Math.abs(drawn(params, to) - held) < 1e-6 ? params : { ...params, flapSizes: { ...params.flapSizes, bleed: fromMm(held, params.unit) } };
    } catch {
        return params; // a size this board is refused on is not drawn: nothing to keep
    }
}

/**
 * Drawer Gift 128020 only: the generator keys bleed off
 * measuredEditorStock (paper 3 mm, corrugated 5 mm), and the two
 * classes overlap at 0.8 mm (custom kraft vs N-flute / custom
 * corrugated), so the selected stock slug must travel in the params
 * or a 0.8 mm corrugated pick draws and exports the 3 mm paper
 * bleed. A colour / custom hex is not a stock: it keeps the previous
 * measured slug, so its bleed and thickness range stay the stock it
 * was picked from. Other boxes are untouched.
 */
const DRAWER_128020_STOCK_SLUG = /^(white|kraft|art)-(\d+g|custom)$|^corrugated-[a-z]+$/;
function withDrawer128020Stock(params: BoxParams, material: string): BoxParams {
    if (params.style !== 'drawer' || !params.drawer128020 || !DRAWER_128020_STOCK_SLUG.test(material)) return params;
    if (params.measuredEditorStock === material) return params;
    // 128020 Details retained 5 mm on B → White 210 and N → Custom
    // Art → White 210. Fresh White 210 starts with the 3 mm paper bleed.
    const previous = params.measuredEditorStock;
    const retained = (material === 'white-210g' && (previous === 'corrugated-b' || previous === 'corrugated-custom'
        || (previous === 'art-custom' && params.drawer128020RetainedBleed)))
        || (material === 'art-custom' && previous === 'corrugated-n');
    return { ...params, measuredEditorStock: material, drawer128020RetainedBleed: retained ? true : undefined };
}
function withDrawer128020Source(source: BoxSource, material: string): BoxSource {
    return source.kind === 'parametric' ? { ...source, params: withDrawer128020Stock(source.params, material) } : source;
}

/**
 * The objects of one printed surface. Folding boxes have one sheet (design.outside/inside);
 * rigid boxes keep each part's objects in design.parts[part]. Returns a stable empty array
 * so React selectors do not loop.
 */
export function surfaceObjects(design: Design, part: DesignPartKey | null, side: BoxSide): CanvasObject[] {
    if (!part) return design[side];
    return design.parts?.[part]?.[side] ?? NO_OBJECTS;
}

/** Inserts after the run of patterns at the bottom of the stack, below everything else. */
function insertBehindArtwork(objects: CanvasObject[], object: CanvasObject): CanvasObject[] {
    let i = 0;
    while (i < objects.length && objects[i].type === 'pattern') i++;
    return [...objects.slice(0, i), object, ...objects.slice(i)];
}

function objectsOf(state: Pick<EditorState, 'design' | 'activePart'>, side: BoxSide): CanvasObject[] {
    return surfaceObjects(state.design, state.activePart, side);
}

function withObjects(design: Design, part: DesignPartKey | null, side: BoxSide, objects: CanvasObject[]): Design {
    if (!part) return { ...design, [side]: objects };
    const current = design.parts?.[part] ?? { outside: [], inside: [] };
    return { ...design, parts: { ...design.parts, [part]: { ...current, [side]: objects } } };
}

/**
 * Designs saved when the lid and the base were separate sheets keep their artwork per part. Both are
 * one sheet now, so it moves to where that part lies on it.
 */
export function onOneSheet(design: Design): Design {
    const { source, parts } = design;
    if (source?.kind !== 'parametric' || !['lid-base', 'rigid-lid-base'].includes(source.params.style)) return design;
    if (!parts || !Object.values(parts).some((p) => p?.outside?.length || p?.inside?.length)) return design;
    let panels: Panel[];
    try {
        panels = generateDieline(source.params).panels;
    } catch {
        return design;
    }
    const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);
    const next = { ...design, outside: [...design.outside], inside: [...design.inside] };
    for (const part of ['lid', 'base'] as const) {
        const own = panels.filter((p) => p.part === part);
        if (!own.length) continue;
        const { minX, minY } = bounds(own.map((p) => p.polygon));
        for (const side of ['outside', 'inside'] as const) {
            const moved = (parts[part]?.[side] ?? []).map((o) => ({ ...o, props: { ...o.props, left: num(o.props.left) + minX, top: num(o.props.top) + minY } }));
            next[side].push(...moved);
        }
    }
    return { ...next, parts: { ...parts, lid: undefined, base: undefined } };
}

function withoutInvalidFivePanelProof(params: BoxParams, material: Design['material'] | null): BoxParams {
    if (!params.options?.fivePanelProfile || fivePanelProofFits(params, material)) return params;
    const options = { ...params.options };
    delete options.fivePanelProfile;
    if (Object.keys(options).length) return { ...params, options };
    const next = { ...params };
    delete next.options;
    return next;
}

/**
 * The design with other flap sizes. The sheet starts at its outermost flap, so a longer glue or tuck
 * flap moves every panel on it: the artwork moves along and stays where it was on the box. A lid and a
 * base on one sheet can move by different amounts, so artwork goes with the part it lies on.
 */
function withFlapSizes(design: Design, flapSizes: FlapSizes | undefined, bagDetails?: BoxParams['bagDetails']): Design {
    if (design.source.kind !== 'parametric') return design;
    const before = design.source.params;
    const after: BoxParams = { ...before, flapSizes };
    if (!flapSizes) delete after.flapSizes;
    if (before.style === 'shopping-bag') after.bagDetails = bagDetails;
    if (before.style === 'insert' && !flapSizes && before.options?.holes) {
        const { rows, cols } = optionDefaults('insert').holes;
        after.options = { ...before.options, holes: { ...before.options.holes, rows, cols } };
    }
    const cleanAfter = raisedToLeast(keepShownSize(before, withoutInvalidFivePanelProof(after, design.material), { before: design.material, after: design.material }), design.material);
    const next: Design = { ...design, source: { ...design.source, params: cleanAfter } };
    // Insert changes stay within the same four wall creases and never translate the sheet.
    if (before.style === 'insert' || (!design.inside?.length && !design.outside?.length)) return next;
    try {
        const [a, b] = [generateDieline(before), generateDieline(cleanAfter)];
        // A wall no flap size changes: a carton's side wall, else the base (or front) the box is built on.
        // Its middle, as a tub's front can get wider.
        const at = (panels: typeof a.panels) => {
            const wall = bounds([(panels.find((p) => p.id === 'side-1') ?? panels.find((p) => !p.parentId))!.polygon]);
            return { x: (wall.minX + wall.maxX) / 2, y: wall.minY };
        };
        const parts = a.combinedSheet && a.parts?.length ? a.parts : [undefined];
        const shifts = parts.map((part) => {
            const [from, to] = [a, b].map(({ panels }) => (part ? panels.filter((p) => p.part === part) : panels));
            const [f, t] = [at(from), at(to)];
            return { box: bounds(from.map((p) => p.polygon)), dx: t.x - f.x, dy: t.y - f.y };
        });
        const moved = (objects: CanvasObject[], inside: boolean) =>
            shifts.every((s) => Math.abs(s.dx) < 1e-6 && Math.abs(s.dy) < 1e-6) && a.overallSize.width === b.overallSize.width
                ? objects
                : objects.map((o) => {
                      const [left, top] = [Number(o.props.left ?? 0), Number(o.props.top ?? 0)];
                      // The inside is drawn as the sheet's mirror image.
                      const x = inside ? a.overallSize.width - left : left;
                      const off = ({ box }: (typeof shifts)[number]) =>
                          Math.hypot(Math.max(box.minX - x, 0, x - box.maxX), Math.max(box.minY - top, 0, top - box.maxY));
                      const { dx, dy } = shifts.reduce((best, s) => (off(s) < off(best) ? s : best));
                      const across = inside ? b.overallSize.width - a.overallSize.width - dx : dx;
                      return { ...o, props: { ...o.props, left: left + across, top: top + dy } };
                  });
        return { ...next, outside: moved(design.outside, false), inside: moved(design.inside, true) };
    } catch {
        return next; // the box's size is not valid yet: there is no sheet to keep the artwork on
    }
}

/** In-memory clipboard for Ctrl+C / Ctrl+V (objects, not the system clipboard). */
let clipboard: CanvasObject[] = [];
let pasteCount = 0;

/**
 * Identity of a source for face colours. Panel ids (`front`, `a`, …) are reused across box
 * styles, so colours must be dropped when the style — or the source kind — changes, otherwise
 * a colour set on one style bleeds onto another. A size change keeps the same style, so colours
 * persist through it.
 */
function sourceColorKey(source: BoxSource): string {
    return source.kind === 'parametric' ? `parametric:${source.params.style}` : source.kind;
}

export interface EditorState {
    activeTab: EditorTab;
    activeSide: BoxSide;
    /** Rigid boxes: the part being designed (lid / base / liner). null for folding boxes. */
    activePart: DesignPartKey | null;
    foldProgress: number;
    xRay: boolean;
    showTurnInWarning: boolean;
    lineTaggingMode: boolean;
    canvasTool: CanvasTool;
    showCutCrease: boolean;
    showSafeLine: boolean;
    showBleedLine: boolean;
    showBasicDimensions: boolean;
    showOverallDimensions: boolean;
    showAnnotationInfo: boolean;
    cameraPreset: CameraPreset;
    selectedObjectIds: string[];
    selectedPanelId: string | null;
    design: Design;
    designMeta: DesignMeta;
    setDesignMeta: (meta: Partial<DesignMeta>) => void;
    setActiveTab: (tab: EditorTab) => void;
    setActiveSide: (side: BoxSide) => void;
    setActivePart: (part: DesignPartKey | null) => void;
    setFoldProgress: (value: number) => void;
    toggleXRay: () => void;
    toggleTurnInWarning: () => void;
    setLineTaggingMode: (on: boolean) => void;
    setCanvasTool: (tool: CanvasTool) => void;
    toggleCutCrease: () => void;
    toggleSafeLine: () => void;
    toggleBleedLine: () => void;
    toggleBasicDimensions: () => void;
    toggleOverallDimensions: () => void;
    toggleAnnotationInfo: () => void;
    setUploadedLineTag: (lineId: string, tag: 'cut' | 'fold') => void;
    setCameraPreset: (preset: CameraPreset) => void;
    setSelectedObjectIds: (ids: string[]) => void;
    setSelectedPanelId: (panelId: string | null) => void;
    /** The flap whose sizes alone are shown on the canvas (Flap Details tab); null shows the main size of each. */
    flapFocus: FlapGroupKey | null;
    setFlapFocus: (group: FlapGroupKey | null) => void;
    trayOpenGroups: FlapGroupKey[];
    setTrayOpenGroups: (groups: FlapGroupKey[]) => void;
    /** The size the pointer or cursor is on in the panel: its number stands out on the canvas. */
    flapHint: FlapKey | null;
    setFlapHint: (key: FlapKey | null) => void;
    /** Sets one flap size (box's unit, or degrees). Artwork stays in place on the box. */
    setFlapSize: (key: FlapKey, value: number) => void;
    resetFlapSizes: () => void;
    updateParams: (params: Partial<BoxParams>) => void;
    setSource: (source: BoxSource) => void;
    setMaterial: (material: Design['material'], stockThicknessMm?: number) => void;
    setFinish: (finish: Partial<NonNullable<Design['finish']>>) => void;
    updateUploadedPanels: (panels: Panel[], foldMapped?: boolean) => void;
    updateModelUvLayout: (uvLayout: UvFace[]) => void;
    updateMockupQuad: (quad: [Pt, Pt, Pt, Pt]) => void;
    /** Colours one panel on one side (defaults to the active side). */
    setFaceColor: (panelId: string, color: string | null, side?: BoxSide) => void;
    setObjects: (side: BoxSide, objects: CanvasObject[]) => void;
    /**
     * Adds an object on top and selects it. 'back' puts it behind the artwork but above the
     * patterns already at the back (a panel pattern then covers an earlier whole-box one).
     */
    addObject: (side: BoxSide, object: CanvasObject, at?: 'top' | 'back') => void;
    /** Adds several objects on top (e.g. a font combination) and selects them all. */
    addObjects: (side: BoxSide, objects: CanvasObject[]) => void;
    /** Applies several patches as one undo step (e.g. moving a multi-selection). */
    updateObjects: (side: BoxSide, patches: ObjectPatch[]) => void;
    removeObjects: (side: BoxSide, ids: string[]) => void;
    /** Copies the objects slightly offset, puts them on top and selects the copies. */
    duplicateObjects: (side: BoxSide, ids: string[]) => void;
    moveObjects: (side: BoxSide, ids: string[], move: ZOrderMove) => void;
    /**
     * Removes `removeIds` and puts `insert` where the top-most removed object was, as one undo
     * step, then selects the inserted objects. Used by group / ungroup.
     */
    replaceObjects: (side: BoxSide, removeIds: string[], insert: CanvasObject[]) => void;
    copyObjects: (side: BoxSide, ids: string[]) => void;
    pasteObjects: (side: BoxSide) => void;
    /** Replaces the whole design (loading a saved design or a draft) and clears the history. */
    loadDesign: (design: Design, meta?: Partial<DesignMeta>) => void;
}

/** Offset used for pasted / duplicated objects, in mm. */
const DUPLICATE_OFFSET = 5;

function reorder(list: CanvasObject[], ids: string[], move: ZOrderMove): CanvasObject[] {
    const picked = new Set(ids);
    if (move === 'front') return [...list.filter((o) => !picked.has(o.id)), ...list.filter((o) => picked.has(o.id))];
    if (move === 'back') return [...list.filter((o) => picked.has(o.id)), ...list.filter((o) => !picked.has(o.id))];
    const out = [...list];
    // Walk away from the direction of travel so neighbours in the selection keep their order.
    const indices = out.map((o, i) => (picked.has(o.id) ? i : -1)).filter((i) => i >= 0);
    if (move === 'forward') indices.reverse();
    for (const i of indices) {
        const j = move === 'forward' ? i + 1 : i - 1;
        if (j < 0 || j >= out.length || picked.has(out[j].id)) continue;
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

const defaultParams: BoxParams = {
    style: 'mailer',
    length: 300,
    width: 200,
    depth: 60,
    thickness: 1.5,
    unit: 'mm',
    construction: 'corrugated',
};

export const useEditorStore = create<EditorState>()(
    temporal(
        (set, get) => ({
            activeTab: 'box',
            activeSide: 'outside',
            activePart: null,
            foldProgress: 1,
            xRay: false,
            showTurnInWarning: true,
            lineTaggingMode: false,
            canvasTool: 'select',
            showCutCrease: true,
            showSafeLine: false,
            showBleedLine: true,
            showBasicDimensions: true,
            showOverallDimensions: true,
            showAnnotationInfo: true,
            cameraPreset: 'front',
            selectedObjectIds: [],
            selectedPanelId: null,
            designMeta: { id: null, name: '', baseline: null },
            setDesignMeta: (meta) => set((state) => ({ designMeta: { ...state.designMeta, ...meta } })),
            design: {
                source: { kind: 'parametric', params: defaultParams },
                outside: [],
                inside: [],
                faceColors: {},
                material: 'corrugated-e',
            },
            setActiveTab: (activeTab) => set({ activeTab }),
            setActiveSide: (activeSide) => set({ activeSide, selectedObjectIds: [] }),
            setActivePart: (activePart) => set({ activePart, selectedObjectIds: [] }),
            setFoldProgress: (foldProgress) => set({ foldProgress: Math.max(0, Math.min(1, foldProgress)) }),
            toggleXRay: () => set((state) => ({ xRay: !state.xRay })),
            toggleTurnInWarning: () => set((state) => ({ showTurnInWarning: !state.showTurnInWarning })),
            setLineTaggingMode: (lineTaggingMode) => set({ lineTaggingMode }),
            setCanvasTool: (canvasTool) => set({ canvasTool }),
            toggleCutCrease: () => set((state) => ({ showCutCrease: !state.showCutCrease })),
            toggleSafeLine: () => set((state) => ({ showSafeLine: !state.showSafeLine })),
            toggleBleedLine: () => set((state) => ({ showBleedLine: !state.showBleedLine })),
            toggleBasicDimensions: () => set((state) => ({ showBasicDimensions: !state.showBasicDimensions })),
            toggleOverallDimensions: () => set((state) => ({ showOverallDimensions: !state.showOverallDimensions })),
            toggleAnnotationInfo: () => set((state) => ({ showAnnotationInfo: !state.showAnnotationInfo })),
            setUploadedLineTag: (lineId, tag) =>
                set((state) => {
                    if (state.design.source.kind !== 'uploaded-dieline' || !state.design.source.lines) {
                        return state;
                    }
                    const lines = state.design.source.lines.map((l) => (l.id === lineId ? { ...l, tag } : l));
                    // Re-tagging changes where the panels are: rebuild them (the fold mapping starts over).
                    const panels = panelsFromLineTags(lines);
                    return {
                        design: {
                            ...state.design,
                            source: {
                                ...state.design.source,
                                lines,
                                ...(panels.length ? { panels } : {}),
                                foldMapped: panels.some((p) => p.parentId),
                            },
                        },
                    };
                }),
            setCameraPreset: (cameraPreset) => set({ cameraPreset }),
            setSelectedObjectIds: (selectedObjectIds) => set({ selectedObjectIds }),
            setSelectedPanelId: (selectedPanelId) => set({ selectedPanelId }),
            flapFocus: null,
            trayOpenGroups: [],
            setTrayOpenGroups: (trayOpenGroups) => set({ trayOpenGroups }),
            setFlapFocus: (flapFocus) => set({ flapFocus, flapHint: null }),
            flapHint: null,
            setFlapHint: (flapHint) => set({ flapHint }),
            setFlapSize: (key, value) =>
                set(({ design }) => {
                    if (design.source.kind !== 'parametric') return {};
                    const params = design.source.params;
                    const factor = params.unit === 'in' ? 25.4 : 1;
                    if (params.style === 'insert' && (key === 'cols' || key === 'rows')) {
                        const holes = params.options?.holes ?? optionDefaults('insert').holes;
                        const options = { ...params.options, holes: { ...holes, [key]: Math.max(1, Math.min(12, Math.round(value))) } };
                        return { design: { ...design, source: { ...design.source, params: { ...params, options } } } };
                    }
                    if (params.style === 'pillow') {
                        const detailKey = key === 'tuck' ? 'thumb' : key === 'lock' ? 'thumbDepth' : key;
                        return {
                            design: {
                                ...design,
                                source: { ...design.source, params: { ...params, pillowDetails: { ...params.pillowDetails, [detailKey]: value * factor } } },
                            },
                        };
                    }
                    if (params.style === 'shopping-bag') {
                        const keys: Partial<Record<FlapKey, keyof NonNullable<BoxParams['bagDetails']>>> = {
                            glue: 'glue', dustRadius: 'glueTaper', tuckGap: 'hem', tuck: 'handleSpacing', lock: 'handleOffset', tuckRadius: 'holeRadius', dust: 'bottomPanel', dustGap: 'bottomPanel', lockOffset: 'bottomPanel', bleed: 'bleed', slotLength: 'arcHoleWidth', slotHeight: 'arcHoleRise', slotWidth: 'arcHoleChord', slotDepth: 'arcHoleTop',
                        };
                        const detailKey = keys[key];
                        if (!detailKey) return {};
                        const { L, W, D } = dims(params);
                        const { hem: range } = bagFlapLimits(L, W, D);
                        const hem = Math.max(range.min, Math.min(params.bagDetails?.hem ?? Math.min(40, D / 4), range.max));
                        const detailValue = key === 'lock' ? hem - value * factor : key === 'dustGap' ? (W + value * factor) / 2 : value * factor;
                        return { design: withFlapSizes(design, params.flapSizes, { ...params.bagDetails, [detailKey]: detailValue }) };
                    }
                    if (params.style === 'folder') {
                        const partners: Partial<Record<FlapKey, FlapKey>> = {
                            pocketDepth: 'pocketDepthRight', pocketAngle: 'pocketAngleRight',
                            glue: 'glueRight', glueAngle: 'glueAngleRight',
                        };
                        const other = partners[key];
                        const keep = other && params.flapSizes?.[other] === undefined
                            ? { [other]: flapFields(params)[other].value }
                            : {};
                        return { design: withFlapSizes(design, { ...params.flapSizes, ...keep, [key]: value }) };
                    }
                    if (key === 'bleed') value = heldBleed(params, value, design.material);
                    const held = key !== 'bleed' && HOLDS_DETAILS.includes(params.style) ? heldDetails(params.style === 'flip-top-folio' ? drawingForMaterial(params, design.material) : params) : {};
                    const next = { ...held, ...params.flapSizes, [key]: value };
                    // These hold what the panel shows when a number is typed, and take the number itself as far as the box lets it.
                    if (key !== 'bleed' && HOLDS_AS_SHOWN.includes(params.style)) {
                        const at = (flapSizes?: FlapSizes) => drawingForMaterial({ ...params, flapSizes }, design.material), { bleed } = params.flapSizes ?? {};
                        const kept: FlapSizes = { ...(bleed === undefined ? {} : { bleed }), ...heldDetails(at(params.flapSizes)) };
                        // 112043: SW and SP1 limit each other, so the number typed goes by the limits shown before it.
                        const { min, max } = params.style === 'tuck-end-handle' ? flapFields(at(kept))[key] : { min: -Infinity, max: Infinity };
                        return { design: withFlapSizes(design, { ...kept, [key]: flapFields(at({ ...kept, [key]: Math.min(max, Math.max(min, value)) }))[key].value }) };
                    }
                    return { design: withFlapSizes(design, next) };
                }),
            resetFlapSizes: () =>
                set(({ design }) =>
                    design.source.kind !== 'parametric'
                        ? {}
                        : design.source.params.style === 'shopping-bag'
                          ? { design: withFlapSizes(design, design.source.params.flapSizes) }
                          : design.source.params.style === 'pillow'
                            ? { design: { ...design, source: { ...design.source, params: { ...design.source.params, pillowDetails: undefined } } } }
                            : { design: withFlapSizes(design, resetFlaps(design.source.params)) },
                ),
            updateParams: (params) =>
                set((state) => {
                    if (state.design.source.kind !== 'parametric') {
                        return state;
                    }
                    const typed = withoutInvalidFivePanelProof({ ...state.design.source.params, ...params }, state.design.material);
                    const before = state.design.source.params;
                    // Pacdora 128020 resets the stock on these measured size edits.
                    // The reverse order (size first, then thickness) keeps Custom White.
                    if (before.drawer128020 && before.style === 'drawer' && before.unit === 'mm'
                        && (before.drawer128020SizeMode ?? 'manufacture') === 'manufacture'
                        && Object.keys(params).length === 1) {
                        const white = state.design.material === 'white-custom' && before.length === 341.6 && before.width === 241.6;
                        const heightEdit = white && before.thickness === 0.7
                            && ((before.depth === 61 && params.depth === 62) || (before.depth === 62 && params.depth === 61));
                        const lengthEdit = white && before.thickness === 0.8 && before.depth === 61 && params.length === 357.3;
                        const corrugated = state.design.material === 'corrugated-custom' && before.thickness === 1.8
                            && before.length === 357.3 && before.width === 223.7 && before.depth === 67.9 && params.length === 341.6;
                        if (heightEdit || lengthEdit || corrugated) {
                            const material = corrugated ? 'corrugated-b' : 'art-200g';
                            const selected = withDrawer128020Stock({ ...typed, thickness: corrugated ? 3 : 0.2 }, material);
                            return { design: { ...state.design, material, source: { ...state.design.source, params: selected } } };
                        }
                    }
                    // Another size may change the stock, as on Pacdora; the same size in another unit is no other size.
                    const resized = typed.style === before.style && (['length', 'width', 'depth'] as const).some((k) => Math.abs(toMm(typed[k], typed.unit) - toMm(before[k], before.unit)) > 0.02);
                    const fitted = resized ? fitStockToSize(typed, state.design.material, numbersTyped(params)) : { params: typed, material: state.design.material };
                    const material = fitted.material;
                    // In a size mode another board or stock leaves the numbers shown, as on Pacdora.
                    const kept = raisedToLeast(keepShownSize(before, boardAsShown(before, fitted.params), { before: state.design.material, after: material }, params), material);
                    const edited = afterThicknessEdit(before, kept, material);
                    const nextParams = carryNumbers(before, HOLDS_BLEED_OVER_SIZE.includes(edited.style) ? withHeldBleed(edited, before, state.design.material, material) : edited, params, material);
                    // Switching style (not just resizing) changes the panels: drop stale colours.
                    const styleChanged = nextParams.style !== state.design.source.params.style;
                    return {
                        design: {
                            ...state.design,
                            material,
                            source: styleChanged ? { kind: 'parametric', params: nextParams } : { ...state.design.source, params: nextParams },
                            ...(styleChanged ? { faceColors: {} } : {}),
                        },
                    };
                }),
            setSource: (source) =>
                set((state) => {
                    // A new style / source kind means different panels, so drop stale panel colours.
                    const before = state.design.source;
                    const styleChanged = sourceColorKey(source) !== sourceColorKey(before);
                    // Another box may not be made of this material. The same one, resized, keeps what it has.
                    const newBox =
                        source.kind === 'parametric' &&
                        (styleChanged || (before.kind === 'parametric' && boxKind(source.params) !== boxKind(before.params)));
                    const material = newBox ? materialFor(source.params, state.design.material) : state.design.material;
                    const next = newBox ? { ...source, params: withMaterialBoard(source.params, material) } : source;
                    const cleanSource = next.kind === 'parametric' && next.params.options?.fivePanelProfile
                        ? { ...next, params: withoutInvalidFivePanelProof(next.params, material) }
                        : next;
                    return {
                        design: { ...state.design, source: withDrawer128020Source(cleanSource, material), material, ...(styleChanged ? { faceColors: {} } : {}) },
                    };
                }),
            setMaterial: (material, stockThicknessMm) =>
                set(({ design }) => {
                    const source = design.source;
                    // Greyed stock (proven unavailable for this box) is a
                    // no-op, whoever calls this. Colour-only, admin and
                    // unlisted materials are not greyed, so they pass.
                    if (source.kind === 'parametric' && isUnavailableStock(source.params, material)) return {};
                    const next = source.kind === 'parametric' && boxKind(source.params) !== 'rigid'
                        && typeof stockThicknessMm === 'number' && Number.isFinite(stockThicknessMm) && stockThicknessMm > 0
                        ? { ...source, params: { ...source.params, typedThickness: undefined, thickness: roundThickness(fromMm(stockThicknessMm, source.params.unit), source.params.unit) } }
                        : source;
                    // A different named or custom stock invalidates the proof even at the same caliper.
                    const cleanSource = next.kind === 'parametric' && next.params.options?.fivePanelProfile
                        ? { ...next, params: withoutInvalidFivePanelProof(next.params, design.material === material ? material : null) }
                        : next;
                    const selected = cleanSource.kind === 'parametric' && source.kind === 'parametric' && source.params.style === 'fefco-0409'
                        ? { ...cleanSource, params: select0409MeasuredStock(cleanSource.params, material) }
                        : cleanSource.kind === 'parametric'
                            // 160010: a stale generic fit/shared override from the
                            // previous stock must not mask this stock's recorded
                            // pair (AA SD 37.5 vs AC/custom-9 SD 36).
                            ? { ...cleanSource, params: withoutStaleFefco0300Flaps(cleanSource.params, material) }
                            : cleanSource;
                    const held = selected.kind === 'parametric' && source.kind === 'parametric'
                        ? { ...selected, params: carryNumbers(source.params, withHeldBleed(raisedToLeast(keepShownSize(source.params, selected.params, { before: design.material, after: material }), material), source.params, design.material, material), {}, material) }
                        : selected;
                    return { design: { ...design, material, source: withDrawer128020Source(held, material) } };
                }),
            setFinish: (finish) =>
                set((state) => ({
                    design: { ...state.design, finish: { ...state.design.finish, ...finish } },
                })),
            updateUploadedPanels: (panels, foldMapped = true) =>
                set((state) => {
                    if (state.design.source.kind !== 'uploaded-dieline') return state;
                    return {
                        design: {
                            ...state.design,
                            source: { ...state.design.source, panels, foldMapped },
                        },
                    };
                }),
            updateModelUvLayout: (uvLayout) =>
                set((state) => {
                    if (state.design.source.kind !== 'uploaded-model') return state;
                    return {
                        design: {
                            ...state.design,
                            source: { ...state.design.source, uvLayout },
                        },
                    };
                }),
            updateMockupQuad: (quad) =>
                set((state) => {
                    if (state.design.source.kind !== 'photo-mockup') return state;
                    return {
                        design: {
                            ...state.design,
                            source: { ...state.design.source, quad },
                        },
                    };
                }),
            setFaceColor: (panelId, color, side) =>
                set((state) => {
                    const target = side ?? state.activeSide;
                    const key = faceColorKey(target, panelId);
                    const next = { ...state.design.faceColors };
                    // The outside side owns the legacy bare key, so migrate / clear it alongside.
                    if (target === 'outside') delete next[panelId];
                    if (!color) delete next[key];
                    else next[key] = color;
                    return {
                        design: {
                            ...state.design,
                            faceColors: next,
                        },
                    };
                }),
            setObjects: (side, objects) =>
                set((state) => ({
                    design: withObjects(state.design, state.activePart, side, objects),
                })),
            addObject: (side, object, at = 'top') =>
                set((state) => ({
                    design: withObjects(
                        state.design,
                        state.activePart,
                        side,
                        at === 'back'
                            ? insertBehindArtwork(objectsOf(state, side), { ...object, side })
                            : [...objectsOf(state, side), { ...object, side }],
                    ),
                    selectedObjectIds: [object.id],
                })),
            addObjects: (side, objects) =>
                set((state) => ({
                    design: withObjects(state.design, state.activePart, side, [...objectsOf(state, side), ...objects.map((o) => ({ ...o, side }))]),
                    selectedObjectIds: objects.map((o) => o.id),
                })),
            updateObjects: (side, patches) =>
                set((state) => {
                    const byId = new Map(patches.map((p) => [p.id, p]));
                    let changed = false;
                    const next = objectsOf(state, side).map((o) => {
                        const p = byId.get(o.id);
                        if (!p) return o;
                        changed = true;
                        return {
                            ...o,
                            ...(p.locked !== undefined ? { locked: p.locked } : {}),
                            ...(p.effect !== undefined ? { effect: p.effect } : {}),
                            props: p.props ? { ...o.props, ...p.props } : o.props,
                        };
                    });
                    return changed ? { design: withObjects(state.design, state.activePart, side, next) } : state;
                }),
            removeObjects: (side, ids) =>
                set((state) => ({
                    design: withObjects(
                        state.design,
                        state.activePart,
                        side,
                        objectsOf(state, side).filter((o) => !ids.includes(o.id)),
                    ),
                    selectedObjectIds: state.selectedObjectIds.filter((id) => !ids.includes(id)),
                })),
            duplicateObjects: (side, ids) =>
                set((state) => {
                    const copies = objectsOf(state, side)
                        .filter((o) => ids.includes(o.id))
                        .map(cloneWithNewIds)
                        .map((o) => ({
                            ...o,
                            locked: false,
                            props: {
                                ...o.props,
                                left: Number(o.props.left ?? 0) + DUPLICATE_OFFSET,
                                top: Number(o.props.top ?? 0) + DUPLICATE_OFFSET,
                            },
                        }));
                    if (!copies.length) return state;
                    return {
                        design: withObjects(state.design, state.activePart, side, [...objectsOf(state, side), ...copies]),
                        selectedObjectIds: copies.map((c) => c.id),
                    };
                }),
            moveObjects: (side, ids, move) =>
                set((state) => ({
                    design: withObjects(state.design, state.activePart, side, reorder(objectsOf(state, side), ids, move)),
                })),
            replaceObjects: (side, removeIds, insert) =>
                set((state) => {
                    const list = objectsOf(state, side);
                    const top = list.reduce((max, o, i) => (removeIds.includes(o.id) ? i : max), -1);
                    const before = list.slice(0, top + 1).filter((o) => !removeIds.includes(o.id));
                    const after = list.slice(top + 1).filter((o) => !removeIds.includes(o.id));
                    const placed = insert.map((o) => ({ ...o, side }));
                    return {
                        design: withObjects(state.design, state.activePart, side, [...before, ...placed, ...after]),
                        selectedObjectIds: placed.map((o) => o.id),
                    };
                }),
            copyObjects: (side, ids) => {
                clipboard = objectsOf(get(), side).filter((o) => ids.includes(o.id));
                pasteCount = 0;
            },
            pasteObjects: (side) =>
                set((state) => {
                    if (!clipboard.length) return state;
                    pasteCount += 1;
                    const offset = DUPLICATE_OFFSET * pasteCount;
                    const copies = clipboard.map(cloneWithNewIds).map((o) => ({
                        ...o,
                        side,
                        locked: false,
                        props: { ...o.props, left: Number(o.props.left ?? 0) + offset, top: Number(o.props.top ?? 0) + offset },
                    }));
                    return {
                        design: withObjects(state.design, state.activePart, side, [...objectsOf(state, side), ...copies]),
                        selectedObjectIds: copies.map((c) => c.id),
                    };
                }),
            loadDesign: (design, meta) => {
                // Saved designs and restored local drafts go through here:
                // drop 10001038's stale 9.5 mm tuck override (212.5 x 163)
                // so the corrected 11 mm default draws 212.5 x 166 again, and
                // 160010's stale generic fit/shared overrides so its recorded
                // per-material sheet sizes draw again (material/size mode kept).
                const migrated = design.source.kind === 'parametric'
                    ? { ...design, source: { ...design.source, params: withDrawer128020Stock(withoutStaleFefco0300Flaps(withoutStaleCosmeticsJarTuck(design.source.params), design.material), design.material) } }
                    : design;
                set((state) => ({
                    design: onOneSheet(migrated),
                    selectedObjectIds: [],
                    selectedPanelId: null,
                    designMeta: { ...state.designMeta, ...meta },
                }));
                useEditorStore.temporal.getState().clear();
            },
        }),
        {
            limit: 50,
            partialize: (state) => ({ design: state.design }),
            // Only real design changes become undo steps (not tab switches, selection, sliders).
            equality: (past, current) => past.design === current.design,
        },
    ),
);
