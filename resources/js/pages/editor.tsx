import { auditSheet, hasAuditProfile, type Sections } from '@/lib/dieline/audit25Sheet';
import { customMailerManufacture } from '@/lib/dieline/styles/mailer150010Stock';
import { editorCatalogueMeasurement } from '@/lib/dieline/catalogueMeasurements';
import { freshDrawerBoxFactoryParams } from '@/lib/dieline/drawerEditorFactory';
import { freshOpenTrayFactoryParams, measuredOpenTrayEditorSheet } from '@/lib/dieline/openTrayEditorSheet';
import { ElementsPanel, QrBarcodePanel, TextPanel, UploadsPanel } from '@/components/editor/AddPanels';
import AiAssistant from '@/components/editor/AiAssistant';
import BoxSettings, { BoxBasics } from '@/components/editor/BoxSettings';
import DielineBar, { AnnotationLegend } from '@/components/editor/DielineBar';
import DielineCanvas, { type CanvasController, type PanelAnchor } from '@/components/editor/DielineCanvas';
import EditorHeader from '@/components/editor/EditorHeader';
import EditorSidebar from '@/components/editor/EditorSidebar';
import ExportMenu from '@/components/editor/ExportMenu';
import FaceColorOverlay from '@/components/editor/FaceColorOverlay';
import FlapDetails from '@/components/editor/FlapDetails';
import MeasuredManufactureProofs from '@/components/editor/MeasuredManufactureProofs';
import { loadLibrary } from '@/components/editor/library';
import { OnboardingCoachmark, OnboardingProvider, useOnboardingTour } from '@/components/editor/OnboardingTour';
import { sheetFrame } from '@/components/editor/objects';
import { matchProduct } from '@/components/editor/products';
import QuoteDialog, { type QuotePreviews } from '@/components/editor/QuoteDialog';
import RightPanel from '@/components/editor/RightPanel';
import { clearDraft, DraftBanner, draftHasWork, readDraft, type Draft } from '@/components/editor/SaveControls';
import SelectionToolbar from '@/components/editor/SelectionToolbar';
import type { ProductItem } from '@/components/editor/types';
import { useDieline } from '@/hooks/use-dieline-carry-v3';
import { useSheetTextures, type SheetSurface } from '@/hooks/use-sheet-textures';
import type { SavedDesign } from '@/lib/api';
import { extractPart, hasOverallSize, newBoxParams } from '@/lib/dieline';
import { freshEditorProductSource, measuredMailerEditorInputs, measuredMailerEditorSheet } from '@/lib/dieline/mailer150010Proof';
import { withFreshManufactureProduct } from '@/lib/dieline/measuredManufactureCases';
import { boxStock } from '@/lib/three/boxStock';
import { materialFor, registerMaterials, withMaterialBoard } from '@/lib/three/materials';
import { replacePath, replaceUrl } from '@/lib/url';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { Design } from '@/types/design';
import { Head, usePage } from '@inertiajs/react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

interface EditorPageProps {
    products: ProductItem[];
    activeProduct: ProductItem | null;
    /** Only set for a server-bound editor product route, not a catalogue fallback. */
    routeProductSlug?: string | null;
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

export default function EditorPage({ products, activeProduct, routeProductSlug = null, savedDesign, sharedDesign }: EditorPageProps) {
    const { auth } = usePage<{ auth?: { user?: unknown } }>().props;
    // Shared links open read-only until the visitor chooses "Edit a copy".
    const [readOnly, setReadOnly] = useState(!!sharedDesign);
    const [inspectorOpen, setInspectorOpen] = useState(false);
    // Sidebar product switches replace the URL without a new Inertia response.
    const [pickedSheetProductSlug, setPickedSheetProductSlug] = useState<string | null>(null);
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
    const flapDetailsOpen = useEditorStore((s) => s.activeTab === 'flaps');
    const faceColors = useEditorStore((s) => s.design.faceColors);
    const selectedPanelId = useEditorStore((s) => s.selectedPanelId);
    const setSelectedPanelId = useEditorStore((s) => s.setSelectedPanelId);
    const outsideObjects = useEditorStore((s) => s.design.outside);
    const insideObjects = useEditorStore((s) => s.design.inside);

    const { params, result: ordinary, errors, supported } = useDieline();
    const updateParams = useEditorStore((s) => s.updateParams);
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
    const lineTaggingMode = useEditorStore((s) => s.lineTaggingMode);
    const setLineTaggingMode = useEditorStore((s) => s.setLineTaggingMode);

    const trayRoute = pickedSheetProductSlug ?? routeProductSlug;
    const measuredOpenTray = useMemo(() => measuredOpenTrayEditorSheet(source, material, ordinary, trayRoute, !!savedDesign || !!sharedDesign), [source, material, ordinary, trayRoute, savedDesign, sharedDesign]);
    // N-flute uses the same coordinate frame for artwork, print PDF
    // and the folding preview. Other stock drawings affect the flat view.
    const result = measuredOpenTray && material === 'corrugated-n' ? measuredOpenTray : ordinary;
    const measuredMailer = useMemo(() => measuredMailerEditorSheet(source, material, result), [source, material, result]);
    const mailerManufactureInputs = measuredMailerEditorInputs(source, material, 'manufacture');
    const mailerInsideInputs = measuredMailerEditorInputs(source, material, 'inside');
    const flat = useMemo(() => result?.flatPanels ? { ...result, panels: result.flatPanels } : result, [result]);
    const [sections, setSections] = useState<Sections>();
    const blankProfile = !savedDesign && !sharedDesign && params && hasAuditProfile(params.style) &&
        !outsideObjects.length && !insideObjects.length && !Object.keys(faceColors ?? {}).length;
    useEffect(() => {
        if (blankProfile && !sections) {
            void import('@/lib/dieline/reference/audit25Sections.json')
                .then(data => setSections(data.default)).catch(() => setSections({}));
        }
    }, [blankProfile, sections]);
    const measuredFlat = useMemo(() => blankProfile && params && flat && sections
        ? auditSheet(sections,params,material,flat) : undefined, [blankProfile,params,material,flat,sections]);
    const sheetResult = measuredMailer?.sheet ?? measuredOpenTray ?? measuredFlat ?? flat;
    // 151240: Pacdora designs one identical half (359 x 543 at defaults); its
    // DXF carries both halves overlapping (389 x 603). Show/design the single
    // half on the canvas and in 3D textures, keep the two-half sheet for
    // SVG/DXF export via sheetResult.
    const designSheet = useMemo(
        () => params?.style === 'four-sided-corner-flip-top' && result?.parts?.includes('base') ? extractPart(result, 'base') : null,
        [params, result],
    );
    const canvasResult = designSheet ?? sheetResult;
    const surfaces = useMemo<SheetSurface[]>(
        () => result ? [{ key: 'main', result: designSheet ?? result, outside: outsideObjects, inside: insideObjects }] : [],
        [result, designSheet, outsideObjects, insideObjects],
    );

    const textures = useSheetTextures(surfaces, faceColors, material);

    /** The printed sheet as small PNGs for a quote. */
    const getPreviews = (): QuotePreviews => {
        const sheet = textures.surfaces.main;
        return { outside: toPreviewPng(sheet?.outside ?? null), inside: toPreviewPng(sheet?.inside ?? null) };
    };
    const sheet = useMemo(() => (canvasResult ? sheetFrame(canvasResult, activeSide) : null), [canvasResult, activeSide]);
    // Read the local draft once, before the autosave can overwrite it.
    const [draftOffer, setDraftOffer] = useState<Draft | null>(() => {
        if (savedDesign || sharedDesign || typeof window === 'undefined') return null;
        const draft = readDraft();
        return draft && draftHasWork(draft) ? draft : null;
    });

    // The box being designed right now. The URL's product is only the starting point: picking
    // another style, opening a saved design or restoring a draft can change it.
    const selectedProductSlug = pickedSheetProductSlug ?? (savedDesign || sharedDesign ? null : routeProductSlug);
    const currentProduct = matchProduct(products, params, selectedProductSlug) ?? activeProduct;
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
        const state = useEditorStore.getState();
        const { source: current, material: stock } = state.design;
        const sameStyle = current.kind === 'parametric' && current.params.style === product.default_params.style;
        const preset = editorCatalogueMeasurement(product.default_params, product.slug);
        const tooThick = !preset && sameStyle && boxStock(product.default_params, stock) === 'greyed';
        if (tooThick) state.setMaterial(materialFor(product.default_params, stock));
        const specialStock = product.default_params.options?.arcOverlap || product.default_params.options?.perfumeLid || product.default_params.options?.lockFlipTop || product.default_params.options?.cosmeticsJar;
        const tray = freshOpenTrayFactoryParams(product.default_params, product.slug, product.slug,
            !savedDesign && !sharedDesign && products.some(p => p.id === product.id && p.slug === product.slug));
        if (tray) {
            setSource(withFreshManufactureProduct({ kind: 'parametric', params: tray }, product.slug, product, true));
            state.setMaterial('corrugated-n', tray.thickness);
        } else {
            setSource({ kind: 'parametric', params: newBoxParams(preset?.params ?? (sameStyle && !tooThick && !specialStock ? withMaterialBoard(product.default_params, stock) : product.default_params)) });
        }
        if (preset) state.setMaterial(preset.material, preset.params.thickness);
        if (product.default_params.options?.arcOverlap || product.default_params.options?.perfumeLid) state.setMaterial('corrugated-e');
        if (product.default_params.options?.lockFlipTop || product.default_params.options?.cosmeticsJar || product.default_params.hanging102052 || product.default_params.tuckBottle110430) state.setMaterial('white-350g');
        // Keep automatically generated names in sync with the selected box, while preserving
        // a name the customer has chosen for a saved design.
        const name = state.designMeta.name;
        if (name && products.some((item) => name === `${item.name} design`)) {
            state.setDesignMeta({ name: `${product.name} design` });
        }
        // Keep the address in step (a reload reopens this style); ?design= stays as it is.
        replacePath(`/editor/${product.slug}`);
        setPickedSheetProductSlug(product.slug);
    };

    const eligibleFreshProduct = !!activeProduct && products.some((candidate) => candidate.id === activeProduct.id && candidate.slug === activeProduct.slug);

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
            const preset = eligibleFreshProduct && routeProductSlug === activeProduct.slug
                ? editorCatalogueMeasurement(activeProduct.default_params, activeProduct.slug) : undefined;
            const factoryTray = freshOpenTrayFactoryParams(activeProduct.default_params, routeProductSlug, activeProduct.slug, eligibleFreshProduct);
            const factoryDrawer = freshDrawerBoxFactoryParams(activeProduct.default_params, routeProductSlug, activeProduct.slug, eligibleFreshProduct);
            const fresh = freshEditorProductSource(newBoxParams(preset?.params ?? factoryTray ?? factoryDrawer ?? activeProduct.default_params), routeProductSlug, activeProduct.slug);
            setSource(withFreshManufactureProduct(fresh, routeProductSlug, activeProduct, eligibleFreshProduct));
            if (preset) useEditorStore.getState().setMaterial(preset.material, preset.params.thickness);
            if (factoryTray) useEditorStore.getState().setMaterial('corrugated-n', 1);
            if (activeProduct.default_params.options?.arcOverlap || activeProduct.default_params.options?.perfumeLid) useEditorStore.getState().setMaterial('corrugated-e');
            if (activeProduct.default_params.options?.lockFlipTop || activeProduct.default_params.options?.cosmeticsJar || activeProduct.default_params.hanging102052 || activeProduct.default_params.tuckBottle110430) useEditorStore.getState().setMaterial('white-350g');
            useEditorStore.temporal.getState().clear();
        }
    }, [activeProduct, eligibleFreshProduct, routeProductSlug, savedDesign, sharedDesign, setSource]);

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
                                box: <BoxSettings products={products} params={params} onPickProduct={pickProduct} selectedProductSlug={selectedProductSlug} />,
                                basics: <><BoxBasics params={params} errors={errors} />
                                    {mailerManufactureInputs && (
                                        <section className="my-3 grid gap-2 rounded-lg border border-slate-200 p-3 text-xs">
                                            <b>Mailer 150010 verified 2D settings</b>
                                            <p>{measuredMailer
                                                ? `Canvas, SVG and DXF use the measured ${measuredMailer.mode} contour. 3D and print PDF are not reference-verified.`
                                                : params && customMailerManufacture(params, material)
                                                    ? 'The arrows show the manufacture dimensions you entered. The preset below restores the reference size.'
                                                    : 'The current dimensions use the standard generator. Choose an archived reference to load its matching dimensions.'}</p>
                                            <button type="button" className="rounded-md border px-2 py-1" onClick={() => updateParams(mailerManufactureInputs)}>
                                                Use Manufacture 315 × 202 × 62 mm
                                            </button>
                                            {mailerInsideInputs && <button type="button" className="rounded-md border px-2 py-1" onClick={() => updateParams(mailerInsideInputs)}>
                                                Use Inside 315 × 202 × 62 mm
                                            </button>}
                                        </section>
                                    )}
                                    {params?.style === 'tuck-snap-lock' && params.measuredEditorStock &&
                                        params.depth > params.width && <p role="status" className="my-3 rounded-lg border border-amber-400 p-3 text-xs">
                                            The die-cut depth is limited to the width. Check the finished size before exporting.
                                        </p>}
                                    {measuredFlat && <p className="my-3 rounded-lg border border-slate-200 p-3 text-xs">
                                        {measuredFlat.calibratedSize ? 'Measured 2D sheet.' : 'Estimated 2D layout. Check the folds and cuts before production.'}
                                        {' '}Adding artwork switches to the folding layout.
                                    </p>}
                                    <MeasuredManufactureProofs />
                                </>,
                                flaps: <FlapDetails params={params} />,
                                text: <TextPanel sheet={sheet} />,
                                uploads: <UploadsPanel sheet={sheet} />,
                                elements: (
                                    <div className="flex flex-col gap-5">
                                        <ElementsPanel sheet={sheet} result={canvasResult} />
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
                            hideOverallDimensions={!!params && (!hasOverallSize(params) || (!!params.snapCover362110 || !!params.bookLuxury360091))}
                            material={material}
                            faceColors={faceColors}
                            selectedPanelId={selectedPanelId}
                            onSelectPanel={setSelectedPanelId}
                            onPanelAnchor={handlePanelAnchor}
                            controllerRef={controller}
                            readOnly={readOnly}
                        />
                        <FaceColorOverlay anchor={panelAnchor} readOnly={readOnly} />

                        {/* Canvas overlay: which side is shown on the left, draft notice on the right. */}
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
                                    <DielineBar controller={controller} hideBasicDimensions={params?.rigidCoreProfile === 360150 || params?.rigidCoreProfile === 362030} hideOverallDimensions={!!params && (!hasOverallSize(params) || (!!params.snapCover362110 || !!params.bookLuxury360091))} hasTurnIns={sheetResult?.panels.some((p) => p.id.includes('turnin-'))} hideSafeLine={!sheetResult?.safePath} />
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

                        <div className={cn('pointer-events-none absolute inset-x-4 top-20 z-10 sm:inset-x-4', flapDetailsOpen && source.kind === 'parametric' && source.params.style === 'mailer' && 'flex justify-end')}>
                            <AnnotationLegend hideSafeLine={!sheetResult?.safePath} />
                        </div>

                        <div className="pointer-events-none absolute inset-x-3 bottom-4 z-20 flex justify-center sm:inset-x-4">
                            {!readOnly && <SelectionToolbar controller={controller} />}
                        </div>
                    </main>

                    <RightPanel
                        result={result}
                        sheetResult={designSheet ?? sheetResult}
                        sheetProductSlug={pickedSheetProductSlug ?? (savedDesign || sharedDesign ? null : routeProductSlug)}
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
