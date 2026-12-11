import { ElementsPanel, QrBarcodePanel, TextPanel, UploadsPanel } from '@/components/editor/AddPanels';
import AiAssistant from '@/components/editor/AiAssistant';
import BoxSettings, { BoxBasics } from '@/components/editor/BoxSettings';
import DielineBar, { AnnotationLegend } from '@/components/editor/DielineBar';
import DielineCanvas, { type CanvasController, type PanelAnchor } from '@/components/editor/DielineCanvas';
import EditorHeader from '@/components/editor/EditorHeader';
import EditorSidebar from '@/components/editor/EditorSidebar';
import ExportMenu from '@/components/editor/ExportMenu';
import FaceColorOverlay from '@/components/editor/FaceColorOverlay';
import { loadLibrary } from '@/components/editor/library';
import { OnboardingCoachmark, OnboardingProvider, useOnboardingTour } from '@/components/editor/OnboardingTour';
import { matchProduct } from '@/components/editor/products';
import QuoteDialog, { type QuotePreviews } from '@/components/editor/QuoteDialog';
import RightPanel from '@/components/editor/RightPanel';
import { clearDraft, DraftBanner, draftHasWork, readDraft, type Draft } from '@/components/editor/SaveControls';
import SelectionToolbar from '@/components/editor/SelectionToolbar';
import type { ProductItem } from '@/components/editor/types';
import { useDieline } from '@/hooks/use-dieline-carry-v3';
import { useSheetTextures, type SheetSurface } from '@/hooks/use-sheet-textures';
import type { SavedDesign } from '@/lib/api';
import { buildDielineResult, extractPart } from '@/lib/dieline';
import { bounds, pt, translate } from '@/lib/dieline/geometry';
import { registerMaterials, withMaterialBoard } from '@/lib/three/materials';
import { replacePath, replaceUrl } from '@/lib/url';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxSide } from '@/store/useEditorStore';
import type { CanvasObject, Design, DesignPartKey, DielineResult } from '@/types/design';
import { Head, usePage } from '@inertiajs/react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

const PART_LABELS: Record<string, string> = {
    lid: 'Lid',
    base: 'Base',
    liner: 'Liner',
    drawer: 'Drawer',
    sleeve: 'Sleeve',
    tray: 'Tray',
    'drawer-board': 'Drawer Board',
    'sleeve-board': 'Sleeve Board',
    'base-board': 'Base Board',
    'lid-board': 'Lid Board',
    'lid-liner': 'Lid Liner',
};

interface EditorPageProps {
    products: ProductItem[];
    activeProduct: ProductItem | null;
    /** Set when the URL has ?design={id} and the visitor owns it (EditorController). */
    savedDesign: SavedDesign | null;
    /** Set on /s/{token}: a shared design, opened read-only. */
    sharedDesign: { token: string; data: Design; expires_at: string } | null;
}

/** Upgrade this saved legacy box once its original default dimensions are detected. */
function migrateLegacyFlipTopDesign(id: number, design: Design): Design {
    if (id !== 4 || design.source.kind !== 'parametric') return design;
    const { params } = design.source;
    if (params.style !== 'flip-top' || params.length !== 150 || params.width !== 100 || params.depth !== 60) return design;
    return {
        ...design,
        source: {
            ...design.source,
            params: { ...params, length: 380, width: 290, depth: 57, thickness: 0.5, unit: 'mm' },
        },
    };
}

export default function EditorPage({ products, activeProduct, savedDesign, sharedDesign }: EditorPageProps) {
    const { auth } = usePage<{ auth?: { user?: unknown } }>().props;
    // Shared links open read-only until the visitor chooses "Edit a copy".
    const [readOnly, setReadOnly] = useState(!!sharedDesign);
    const [inspectorOpen, setInspectorOpen] = useState(false);
    const tour = useOnboardingTour(readOnly);

    useEffect(() => {
        if (tour.active && tour.currentStep?.id === 'preview-3d') {
            setInspectorOpen(true);
        }
    }, [tour.active, tour.currentStep?.id]);
    const setSource = useEditorStore((s) => s.setSource);
    const activeSide = useEditorStore((s) => s.activeSide);
    const setActiveSide = useEditorStore((s) => s.setActiveSide);
    const material = useEditorStore((s) => s.design.material);
    const source = useEditorStore((s) => s.design.source);
    const faceColors = useEditorStore((s) => s.design.faceColors);
    const selectedPanelId = useEditorStore((s) => s.selectedPanelId);
    const setSelectedPanelId = useEditorStore((s) => s.setSelectedPanelId);
    const outsideObjects = useEditorStore((s) => s.design.outside);
    const insideObjects = useEditorStore((s) => s.design.inside);

    const { params, result, errors, supported } = useDieline();
    const controller = useRef<CanvasController>(null);
    const capturePngRef = useRef<(() => string | null) | null>(null);
    const [panelAnchor, setPanelAnchor] = useState<PanelAnchor | null>(null);
    const handlePanelAnchor = useRef((next: PanelAnchor | null) => {
        setPanelAnchor((prev) =>
            prev?.panelId === next?.panelId && Math.abs((prev?.x ?? 0) - (next?.x ?? 0)) < 0.5 && Math.abs((prev?.y ?? 0) - (next?.y ?? 0)) < 0.5
                ? prev
                : next,
        );
    }).current;
    const activePart = useEditorStore((s) => s.activePart);
    const setActivePart = useEditorStore((s) => s.setActivePart);
    const designParts = useEditorStore((s) => s.design.parts);
    const showTurnInWarning = useEditorStore((s) => s.showTurnInWarning);
    const toggleTurnInWarning = useEditorStore((s) => s.toggleTurnInWarning);
    const lineTaggingMode = useEditorStore((s) => s.lineTaggingMode);
    const setLineTaggingMode = useEditorStore((s) => s.setLineTaggingMode);

    // Rigid magnetic and drawer dielines are shown as complete sheets. Other rigid styles keep
    // their per-part tabs; combined sheets are also shown whole.
    const showCompleteRigidSheet = params?.style === 'rigid-magnetic' || params?.style === 'rigid-drawer';
    const parts = useMemo(
        () => (result?.combinedSheet || showCompleteRigidSheet ? [] : (result?.parts ?? [])) as DesignPartKey[],
        [result, showCompleteRigidSheet],
    );
    const partResults = useMemo(() => {
        const map: Partial<Record<DesignPartKey, DielineResult>> = {};
        if (result) for (const p of parts) map[p] = extractPart(result, p);
        return map;
    }, [result, parts]);
    const sheetResult = (activePart && partResults[activePart]) || result;
    const makeCanvasResult = (viewSide: BoxSide) => {
        if (!sheetResult || !['rigid-magnetic', 'rigid-drawer'].includes(params?.style ?? '') || !sheetResult.combinedSheet) return sheetResult;
        const magnetic = params?.style === 'rigid-magnetic';
        const visibleParts = viewSide === 'inside'
            ? new Set(magnetic ? ['liner', 'lid-liner'] : ['liner'])
            : new Set(magnetic ? ['base-board', 'base', 'lid-board', 'lid'] : ['drawer-board', 'drawer', 'sleeve-board', 'sleeve']);
        // A dieline part can contain reverse-facing turn-ins (for example the wrap's
        // inside-facing glue/turn-in flaps). Keep the complete part outline together;
        // the Outside/Inside view selects the relevant part set, not individual panels.
        let visiblePanels = sheetResult.panels.filter((panel) => visibleParts.has(panel.part ?? ''));
        const labelParts = magnetic
            ? ['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner']
            : ['drawer-board', 'drawer', 'liner', 'sleeve-board', 'sleeve'];
        let labels = (sheetResult.sheetLabels ?? []).flatMap((label, index) =>
            visibleParts.has(labelParts[index]) ? [{ ...label, part: labelParts[index] }] : [],
        );
        if (viewSide === 'inside') {
            const baseLiner = visiblePanels.filter((panel) => panel.part === 'liner');
            const lidLiner = visiblePanels.filter((panel) => panel.part === 'lid-liner');
            if (baseLiner.length && lidLiner.length) {
                const baseBounds = bounds(baseLiner.map((panel) => panel.polygon));
                const lidBounds = bounds(lidLiner.map((panel) => panel.polygon));
                const shiftY = baseBounds.maxY + 60 - lidBounds.minY;
                visiblePanels = visiblePanels.map((panel) => panel.part !== 'lid-liner' ? panel : ({
                    ...panel,
                    polygon: translate(panel.polygon, 0, shiftY),
                    hinge: panel.hinge ? { a: pt(panel.hinge.a.x, panel.hinge.a.y + shiftY), b: pt(panel.hinge.b.x, panel.hinge.b.y + shiftY) } : undefined,
                }));
                labels = labels.map((label) => label.part === 'lid-liner' ? { ...label, y: label.y + shiftY } : label);
            }
        }
        return {
            ...buildDielineResult(visiblePanels, { parts: sheetResult.parts, combinedSheet: true, sheetLabels: labels, bleed: 3 }),
            chipboard: sheetResult.chipboard,
        };
    };
    const canvasResult = useMemo(() => makeCanvasResult(activeSide), [sheetResult, params?.style, activeSide]);
    const outsideSheet = useMemo(() => makeCanvasResult('outside'), [sheetResult, params?.style]);
    const insideSheet = useMemo(() => makeCanvasResult('inside'), [sheetResult, params?.style]);

    // Keep the part tab valid when the style changes (folding styles have no parts).
    const prevStyleRef = useRef(params?.style);
    useEffect(() => {
        const currentStyle = params?.style;
        const styleChanged = prevStyleRef.current !== currentStyle;
        prevStyleRef.current = currentStyle;

        if (!parts.length) {
            if (activePart) setActivePart(null);
        } else if (currentStyle === 'rigid-lid-base') {
            if (styleChanged && activePart !== null) {
                setActivePart(null);
            } else if (activePart && !parts.includes(activePart)) {
                setActivePart(null);
            }
        } else if (!activePart || !parts.includes(activePart)) {
            setActivePart(parts[0]);
        }
    }, [parts, activePart, setActivePart, params?.style]);

    // Translate the coordinates of the displayed, cropped sheets back into the full
    // assembly sheet. Inside coordinates are mirrored in each sheet's own width.
    const mapRigidObjects = (objects: CanvasObject[], view: DielineResult | null, side: BoxSide): CanvasObject[] => {
        if (!result || !view || !showCompleteRigidSheet) return objects;
        const original = new Map(result.panels.map((panel) => [panel.id, panel]));
        return objects.map((object) => {
            const x = Number(object.props.left ?? 0);
            const y = Number(object.props.top ?? 0);
            const sheetX = side === 'inside' ? view.overallSize.width - x : x;
            const panel = view.panels.find((p) => p.id === object.panelId) ?? view.panels.find((p) => {
                const b = bounds([p.polygon]);
                return sheetX >= b.minX && sheetX <= b.maxX && y >= b.minY && y <= b.maxY;
            });
            const sourcePanel = panel && original.get(panel.id);
            if (!panel || !sourcePanel || !panel.polygon.length || !sourcePanel.polygon.length) return object;
            const dx = sourcePanel.polygon[0].x - panel.polygon[0].x;
            const dy = sourcePanel.polygon[0].y - panel.polygon[0].y;
            const mappedX = side === 'inside' ? result.overallSize.width - view.overallSize.width - dx + x : x + dx;
            return { ...object, props: { ...object.props, left: mappedX, top: y + dy } };
        });
    };
    const surfaces = useMemo<SheetSurface[]>(() => {
        if (!result) return [];
        if (!parts.length) return [{ key: 'main', result, outside: mapRigidObjects(outsideObjects, outsideSheet, 'outside'), inside: mapRigidObjects(insideObjects, insideSheet, 'inside') }];
        return parts.map((p) => ({
            key: p,
            result: partResults[p]!,
            outside: designParts?.[p]?.outside ?? [],
            inside: designParts?.[p]?.inside ?? [],
        }));
    }, [result, parts, partResults, outsideObjects, insideObjects, designParts, outsideSheet, insideSheet, showCompleteRigidSheet]);
    const textures = useSheetTextures(surfaces, faceColors, material);

    /** The printed sheets (folding box, or the base of a rigid box) as small PNGs for a quote. */
    const getPreviews = (): QuotePreviews => {
        const sheet = textures.surfaces.main ?? textures.surfaces.base ?? Object.values(textures.surfaces)[0];
        return { outside: toPreviewPng(sheet?.outside ?? null), inside: toPreviewPng(sheet?.inside ?? null) };
    };
    const sheet = canvasResult ? canvasResult.overallSize : null;
    // Read the local draft once, before the autosave can overwrite it.
    const [draftOffer, setDraftOffer] = useState<Draft | null>(() => {
        if (savedDesign || sharedDesign || typeof window === 'undefined') return null;
        const draft = readDraft();
        return draft && draftHasWork(draft) ? draft : null;
    });

    // The box being designed right now. The URL's product is only the starting point: picking
    // another style, opening a saved design or restoring a draft can change it.
    const currentProduct = matchProduct(products, params) ?? activeProduct;
    // fileId is "<file name>-<upload stamp>": show the file's own name, without stamp or extension.
    const uploadName =
        source.kind === 'uploaded-dieline'
            ? source.fileId.replace(/-[a-z0-9]+$/i, '').replace(/\.[a-z0-9]+$/i, '') || 'Custom dieline'
            : source.kind === 'uploaded-model'
              ? 'Custom 3D Model'
              : source.kind === 'photo-mockup'
                ? 'Photo Mockup'
                : null;
    const editorTitle = uploadName ?? currentProduct?.name ?? 'Box';
    const defaultDesignName = `${editorTitle} design`;

    const pickProduct = (product: ProductItem) => {
        setSelectedPanelId(null);
        // Another variant of the same style keeps its material, so it keeps that stock's board too.
        const { source: current, material: stock } = useEditorStore.getState().design;
        const sameStyle = current.kind === 'parametric' && current.params.style === product.default_params.style;
        setSource({ kind: 'parametric', params: sameStyle ? withMaterialBoard(product.default_params, stock) : product.default_params });
        // Keep the address in step (a reload reopens this style); ?design= stays as it is.
        replacePath(`/editor/${product.slug}`);
    };

    // Open the saved design from ?design=, otherwise the product from the URL (/editor/{slug}),
    // with a fresh undo history either way.
    useEffect(() => {
        if (savedDesign) {
            const data = migrateLegacyFlipTopDesign(savedDesign.id, savedDesign.data);
            useEditorStore.getState().loadDesign(data, { id: savedDesign.id, name: savedDesign.name, baseline: savedDesign.data });
            return;
        }
        if (sharedDesign) {
            useEditorStore.getState().loadDesign(sharedDesign.data, { id: null, name: 'Shared design', baseline: null });
            return;
        }
        if (activeProduct?.default_params) {
            setSource({ kind: 'parametric', params: activeProduct.default_params });
            useEditorStore.temporal.getState().clear();
        }
    }, [activeProduct, savedDesign, sharedDesign, setSource]);

    /** Turns the shared view into the visitor's own unsaved copy (saving creates a new design). */
    const editCopy = () => {
        setReadOnly(false);
        useEditorStore.getState().setDesignMeta({ id: null, name: 'Copy of shared design', baseline: null });
        replaceUrl(`/editor/${currentProduct?.slug ?? ''}`);
    };

    const restoreDraft = () => {
        if (!draftOffer) return;
        useEditorStore.getState().loadDesign(draftOffer.design, { id: draftOffer.designId, name: draftOffer.name, baseline: null });
        setDraftOffer(null);
    };
    const discardDraft = () => {
        clearDraft();
        setDraftOffer(null);
    };

    // Materials managed in Filament (Library) join the picker, the 2D sheet and the 3D box.
    useEffect(() => {
        loadLibrary()
            .then((library) => registerMaterials(library.materials.map((m) => ({ ...m, label: m.name }))))
            .catch(() => undefined); // the built-in materials keep working
    }, []);

    // Ctrl/Cmd + Z / Y (Shift+Z) for undo / redo, ignored while typing in a field or editing canvas text.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (readOnly) return;
            const el = document.activeElement as HTMLElement | null;
            const tag = (el?.tagName ?? '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable || controller.current?.isEditingText()) return;
            if (!(e.ctrlKey || e.metaKey)) return;
            const key = e.key.toLowerCase();
            const { undo, redo } = useEditorStore.temporal.getState();
            if (key === 'z' && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
                e.preventDefault();
                redo();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [readOnly]);

    // When the dieline cannot be built, keep the canvas showing the last good one or show invalid size guidance.
    const canvasNotice = !supported && params ? `The ${params.style} dieline is coming in a later sprint.` : null;
    const invalidDieline = supported && !sheetResult && errors.length > 0;

    return (
        <OnboardingProvider>
            <Head title={`${editorTitle} — Dieline Editor`} />
            <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100 text-slate-900">
                <EditorHeader
                    productName={editorTitle}
                    defaultName={defaultDesignName}
                    autosave={!draftOffer}
                    cloudAutosave={!!auth?.user}
                    readOnly={readOnly}
                    onEditCopy={editCopy}
                    onRestartTour={tour.restart}
                    inspectorOpen={inspectorOpen}
                    onToggleInspector={() => setInspectorOpen((o) => !o)}
                    tour={tour}
                    actions={<QuoteDialog params={params} getPreviews={getPreviews} />}
                    exportMenu={
                        <ExportMenu
                            result={result}
                            sheetResult={sheetResult}
                            params={params}
                            onCapturePng={() => capturePngRef.current?.() ?? null}
                        />
                    }
                />

                <div className="relative flex min-h-0 flex-1">
                    <div className={cn('flex h-full', readOnly && 'pointer-events-none opacity-50')} aria-disabled={readOnly}>
                        <EditorSidebar
                            tour={tour}
                            panels={{
                                box: <BoxSettings products={products} params={params} onPickProduct={pickProduct} />,
                                basics: <BoxBasics params={params} errors={errors} />,
                                text: <TextPanel sheet={sheet} />,
                                uploads: <UploadsPanel sheet={sheet} />,
                                elements: (
                                    <div className="flex flex-col gap-5">
                                        <ElementsPanel sheet={sheet} result={sheetResult} />
                                        <div className="border-t border-slate-200 pt-5">
                                            <QrBarcodePanel sheet={sheet} />
                                        </div>
                                    </div>
                                ),
                                ai: <AiAssistant params={params} embedded />,
                            }}
                        />
                    </div>

                    <main className="editor-grid @container relative min-w-0 flex-1 overflow-hidden">
                        <DielineCanvas
                            result={canvasResult}
                            side={activeSide}
                            hideOverallDimensions={params?.style === 'rigid-magnetic' || params?.style === 'rigid-drawer'}
                            material={material}
                            faceColors={faceColors}
                            selectedPanelId={selectedPanelId}
                            onSelectPanel={setSelectedPanelId}
                            onPanelAnchor={handlePanelAnchor}
                            controllerRef={controller}
                            readOnly={readOnly}
                        />
                        <FaceColorOverlay anchor={panelAnchor} readOnly={readOnly} />

                        {/* Canvas overlay: which sheet is shown (side, part) on the left, draft notice on the right. */}
                        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
                            <OnboardingCoachmark stepId="sheet-controls" tour={tour} className="pointer-events-auto max-w-full">
                                <div className="editor-glass flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-white/60 p-1.5 shadow-lg ring-1 shadow-slate-900/10 ring-slate-900/5">
                                    <Segmented
                                        label="Printed side"
                                        value={activeSide}
                                        options={[
                                            { value: 'outside', label: 'Outside' },
                                            { value: 'inside', label: 'Inside' },
                                        ]}
                                        onChange={(v) => setActiveSide(v as typeof activeSide)}
                                    />
                                    {parts.length > 0 && (
                                        <>
                                            <div className="mx-1 h-6 w-px bg-slate-200" />
                                            <Segmented
                                                label="Box part"
                                                value={activePart ?? (params?.style === 'rigid-lid-base' ? 'all' : '')}
                                                options={[
                                                    ...(params?.style === 'rigid-lid-base' ? [{ value: 'all', label: 'All' }] : []),
                                                    ...parts.map((p) => ({ value: p, label: PART_LABELS[p] ?? p })),
                                                ]}
                                                onChange={(v) => setActivePart(v === 'all' ? null : (v as DesignPartKey))}
                                            />
                                        </>
                                    )}
                                    {sheetResult?.panels.some((p) => p.id.includes('turnin-')) && (
                                        <>
                                            <div className="mx-1 h-6 w-px bg-slate-200" />
                                            <button
                                                type="button"
                                                aria-pressed={showTurnInWarning}
                                                onClick={toggleTurnInWarning}
                                                title="Toggle turn-in wrap zone warning shade"
                                                className={cn(
                                                    'focus-visible:ring-brand-500/60 rounded-xl px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:outline-none',
                                                    showTurnInWarning
                                                        ? 'bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/30'
                                                        : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900',
                                                )}
                                            >
                                                Turn-in zone
                                            </button>
                                        </>
                                    )}
                                    {source.kind === 'uploaded-dieline' && (
                                        <>
                                            <div className="mx-1 h-6 w-px bg-slate-200" />
                                            <button
                                                type="button"
                                                aria-pressed={lineTaggingMode}
                                                onClick={() => setLineTaggingMode(!lineTaggingMode)}
                                                title="Click dieline paths to tag them as Cut or Fold"
                                                className={cn(
                                                    'focus-visible:ring-brand-500/60 rounded-xl px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:outline-none',
                                                    lineTaggingMode
                                                        ? 'bg-rose-600 text-white shadow-sm'
                                                        : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900',
                                                )}
                                            >
                                                {lineTaggingMode ? 'Tagging lines (click path)' : 'Tag cut / fold'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </OnboardingCoachmark>
                            <div className="ml-auto flex flex-col items-end gap-2">
                                <OnboardingCoachmark stepId="canvas" tour={tour} className="pointer-events-auto">
                                    <DielineBar controller={controller} hideOverallDimensions={params?.style === 'rigid-magnetic' || params?.style === 'rigid-drawer'} />
                                </OnboardingCoachmark>
                                {draftOffer && <DraftBanner draft={draftOffer} onRestore={restoreDraft} onDiscard={discardDraft} />}
                            </div>
                        </div>

                        {readOnly && <div className="absolute inset-0 z-10" aria-hidden onPointerDown={(e) => e.stopPropagation()} />}
                        {canvasNotice && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/70 backdrop-blur-[2px]">
                                <div className="max-w-sm rounded-3xl border border-slate-200 bg-white px-7 py-6 text-center shadow-xl shadow-slate-900/5">
                                    <div className="text-sm font-semibold text-slate-900">{canvasNotice}</div>
                                    <div className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                        Folding styles (Mailer, Tuck, Burger, Tray, Sleeve) and Rigid Lid & Base work today.
                                    </div>
                                </div>
                            </div>
                        )}
                        {invalidDieline && (
                            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
                                <div className="pointer-events-auto max-w-sm rounded-3xl border border-rose-200 bg-white px-6 py-5 text-center shadow-xl shadow-slate-900/10">
                                    <AlertTriangle className="mx-auto size-6 text-rose-500" />
                                    <div className="mt-2 text-sm font-semibold text-slate-900">Invalid box dimensions</div>
                                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{errors[0]}</p>
                                    {currentProduct && (
                                        <button
                                            type="button"
                                            onClick={() => pickProduct(currentProduct)}
                                            className="bg-brand-700 hover:bg-brand-600 mt-3 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition"
                                        >
                                            <RotateCcw className="size-3.5" />
                                            Reset to default size
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="pointer-events-none absolute inset-x-4 top-20 z-10 sm:inset-x-4">
                            <AnnotationLegend />
                        </div>

                        <div className="pointer-events-none absolute inset-x-3 bottom-4 z-20 flex justify-center sm:inset-x-4">
                            {!readOnly && <SelectionToolbar controller={controller} />}
                        </div>
                    </main>

                    <RightPanel
                        result={result}
                        sheetResult={sheetResult}
                        params={params}
                        textures={textures}
                        open={inspectorOpen}
                        onClose={() => setInspectorOpen(false)}
                        onRegisterCapture={(fn) => {
                            capturePngRef.current = fn;
                        }}
                        tour={tour}
                    />
                </div>
            </div>
        </OnboardingProvider>
    );
}

/** Pill-style segmented control used on the canvas overlay. */
function Segmented({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (v: string) => void;
}) {
    return (
        <div role="tablist" aria-label={label} className="flex min-w-0 flex-wrap items-center gap-1">
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="tab"
                    aria-selected={value === o.value}
                    onClick={() => onChange(o.value)}
                    className={cn(
                        'shrink-0 rounded-xl px-3.5 py-1.5 text-[13px] font-semibold leading-5 transition',
                        value === o.value
                            ? 'bg-brand-700 shadow-brand-900/25 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900',
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

/** Max preview edge in px: keeps the PNG well under the server's 6 MB limit. */
const PREVIEW_MAX_PX = 1600;

function toPreviewPng(source: HTMLCanvasElement | null): string | undefined {
    if (!source || !source.width || !source.height) return undefined;
    const scale = Math.min(1, PREVIEW_MAX_PX / Math.max(source.width, source.height));
    const out = document.createElement('canvas');
    out.width = Math.round(source.width * scale);
    out.height = Math.round(source.height * scale);
    out.getContext('2d')?.drawImage(source, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
}
