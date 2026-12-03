import FoldMappingPanel from '@/components/preview3d/FoldMappingPanel';
import PhotoMockupViewer from '@/components/preview3d/PhotoMockupViewer';
import type { SheetTextures } from '@/hooks/use-sheet-textures';
import { toMm } from '@/lib/dieline';
import { downloadText } from '@/lib/export/download';
import { dielineToDxf } from '@/lib/export/dxf';
import { dielineFileName, dielineToSvg } from '@/lib/export/svg';
import { faceColorFor } from '@/lib/faceColors';
import { materialColor } from '@/lib/three/materials';
import { defaultMockupQuad } from '@/lib/three/perspective';
import { downloadDataUrl } from '@/lib/three/screenshot';
import { cn } from '@/lib/utils';
import { surfaceObjects, useEditorStore, type CameraPreset } from '@/store/useEditorStore';
import type { BoxParams, DielineResult } from '@/types/design';
import {
    AlertTriangle,
    Box,
    Camera,
    Download,
    Eye,
    FileText,
    Layers,
    Loader2,
    MousePointerClick,
    Package,
    PackageOpen,
    RotateCcw,
    Ruler,
    Scissors,
    Sparkles,
    X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LOW_PRINT_DPI, lowDpiImages } from './objects';
import { OnboardingCoachmark, type useOnboardingTour } from './OnboardingTour';
import { exportPrintPdf } from './printPdf';

// Three.js is large; load the 3D view in its own chunk so the 2D editor paints first.
const Preview3D = lazy(() => import('@/components/preview3d/Preview3D'));

const PRESETS: { id: CameraPreset; label: string; short: string }[] = [
    { id: 'front', label: 'Front', short: 'F' },
    { id: 'back', label: 'Back', short: 'B' },
    { id: 'left', label: 'Left', short: 'L' },
    { id: 'right', label: 'Right', short: 'R' },
    { id: 'top', label: 'Top', short: 'T' },
    { id: 'bottom', label: 'Bottom', short: 'Bt' },
];

/** Faces of a small cube drawn in cabinet projection (front square, depth up and to the right). */
const CUBE_FACES: Record<CameraPreset, string> = {
    front: '4,9 15,9 15,20 4,20',
    back: '9,4 20,4 20,15 9,15',
    left: '4,9 9,4 9,15 4,20',
    right: '15,9 20,4 20,15 15,20',
    top: '4,9 9,4 20,4 15,9',
    bottom: '4,20 9,15 20,15 15,20',
};

/** A cube with the face the camera looks at filled in; faces at the back show with dashed edges. */
function ViewIcon({ view }: { view: CameraPreset }) {
    return (
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" aria-hidden>
            <polygon points={CUBE_FACES[view]} fill="currentColor" fillOpacity={0.35} stroke="none" />
            <path d="M9 4v11M9 15h11M9 15l-5 5" strokeDasharray="1.6 1.6" strokeOpacity={0.55} />
            <path d="M4 9h11v11H4zM4 9l5-5h11l-5 5M20 4v11l-5 5" />
        </svg>
    );
}

type Props = {
    /** The whole box (all parts), for the 3D view. */
    result: DielineResult | null;
    /** The sheet shown in the editor (the active part of a rigid box). */
    sheetResult?: DielineResult | null;
    params: BoxParams | null;
    textures?: SheetTextures | null;
    open?: boolean;
    onClose?: () => void;
    tour?: ReturnType<typeof useOnboardingTour>;
};

function Card({ title, icon, children, aside }: { title: string; icon?: ReactNode; children: ReactNode; aside?: ReactNode }) {
    return (
        <section className="shrink-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.03]">
            <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800 [&>svg]:size-4">
                    {icon}
                    {title}
                </h3>
                {aside}
            </div>
            {children}
        </section>
    );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <div className="text-[10px] font-medium text-slate-500">{label}</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">{value}</div>
        </div>
    );
}

export default function RightPanel({ result, sheetResult, params, textures, open = false, onClose, tour }: Props) {
    const sheet = sheetResult ?? result;
    const activeSide = useEditorStore((s) => s.activeSide);
    const foldProgress = useEditorStore((s) => s.foldProgress);
    const xRay = useEditorStore((s) => s.xRay);
    const toggleXRay = useEditorStore((s) => s.toggleXRay);
    const cameraPreset = useEditorStore((s) => s.cameraPreset);
    const setCameraPreset = useEditorStore((s) => s.setCameraPreset);
    const source = useEditorStore((s) => s.design.source);
    const updateUploadedPanels = useEditorStore((s) => s.updateUploadedPanels);
    const updateMockupQuad = useEditorStore((s) => s.updateMockupQuad);
    const designName = useEditorStore((s) => s.designMeta.name);
    const material = useEditorStore((s) => s.design.material);
    const finish = useEditorStore((s) => s.design.finish);
    const setFinish = useEditorStore((s) => s.setFinish);
    const faceColors = useEditorStore((s) => s.design.faceColors);
    const setFaceColor = useEditorStore((s) => s.setFaceColor);
    const selectedPanelId = useEditorStore((s) => s.selectedPanelId);
    const setSelectedPanelId = useEditorStore((s) => s.setSelectedPanelId);
    const activePart = useEditorStore((s) => s.activePart);
    const setSelectedObjectIds = useEditorStore((s) => s.setSelectedObjectIds);
    const objects = useEditorStore((s) => surfaceObjects(s.design, activePart, activeSide));
    const dpiWarnings = useMemo(() => lowDpiImages(objects), [objects]);
    const captureRef = useRef<(() => string | null) | null>(null);
    const [modelError, setModelError] = useState<string | null>(null);

    const registerCapture = useCallback((fn: (() => string | null) | null) => {
        captureRef.current = fn;
    }, []);

    const downloadScreenshot = () => {
        const dataUrl = captureRef.current?.();
        if (!dataUrl) return;
        const base = (designName || params?.style || 'dieline').toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
        const suffix = source.kind === 'photo-mockup' ? 'mockup' : '3d';
        downloadDataUrl(`${base}-${suffix}.png`, dataUrl);
    };

    const size = useMemo(
        () =>
            params
                ? {
                      length: toMm(params.length, params.unit),
                      width: toMm(params.width, params.unit),
                      depth: toMm(params.depth, params.unit),
                      thickness: toMm(params.thickness, params.unit),
                  }
                : null,
        [params?.length, params?.width, params?.depth, params?.thickness, params?.unit],
    );

    const rigid = !!result?.parts?.length;
    const isPhotoMockup = source.kind === 'photo-mockup';
    const isGlbModel = source.kind === 'uploaded-model';
    const selectedPanel = result?.panels.find((p) => p.id === selectedPanelId) ?? null;

    const studioCard = (
        <section className="shrink-0 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm shadow-slate-900/[0.03]">
            <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Box className="size-4 text-slate-700" />
                    {isPhotoMockup ? 'Photo Mockup' : isGlbModel ? '3D Model' : '3D Preview'}
                    <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                        Live
                    </span>
                </h3>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={downloadScreenshot}
                        title={isPhotoMockup ? 'Export mockup PNG' : 'Export 3D PNG screenshot'}
                        className="focus-visible:ring-brand-400 flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold tracking-wide text-slate-600 uppercase transition hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:outline-none"
                    >
                        <Camera className="size-3" />
                        PNG
                    </button>
                    {!isPhotoMockup && (
                        <button
                            type="button"
                            onClick={toggleXRay}
                            aria-pressed={xRay}
                            className={cn(
                                'focus-visible:ring-brand-400 flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold tracking-wide uppercase transition focus-visible:ring-2 focus-visible:outline-none',
                                xRay
                                    ? 'border-brand-700 bg-brand-700 text-white'
                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                            )}
                        >
                            <Eye className="size-3" />
                            X-Ray
                        </button>
                    )}
                </div>
            </div>
            <div className="editor-studio relative aspect-[1/1] overflow-hidden rounded-xl ring-1 ring-slate-900/5">
                {isPhotoMockup ? (
                    <PhotoMockupViewer
                        photoUrl={source.photoUrl}
                        quad={source.quad}
                        textures={textures}
                        onChangeQuad={updateMockupQuad}
                        onResetQuad={() => updateMockupQuad(defaultMockupQuad())}
                        onRegisterCapture={registerCapture}
                    />
                ) : (
                    <>
                        <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-slate-400">Loading 3D…</div>}>
                            <Preview3D
                                result={result}
                                style={params?.style}
                                construction={params?.construction}
                                textures={textures}
                                size={size}
                                progress={foldProgress}
                                material={material}
                                finish={finish}
                                xRay={xRay}
                                faceColors={faceColors}
                                cameraPreset={cameraPreset}
                                selectedPanelId={selectedPanelId}
                                onSelectPanel={setSelectedPanelId}
                                onRegisterCapture={registerCapture}
                                onModelLoadError={setModelError}
                            />
                        </Suspense>
                        {!result && !isGlbModel && (
                            <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-xs text-slate-500">
                                3D preview appears when this box style has a dieline.
                            </div>
                        )}
                        {modelError && isGlbModel && (
                            <div className="absolute inset-x-4 bottom-16 rounded-xl bg-rose-950/90 p-2.5 text-center text-xs text-rose-200">
                                {modelError}
                            </div>
                        )}
                    </>
                )}
            </div>
            {/* Camera presets, under the viewer */}
            {!isPhotoMockup && (
                <div className="mt-2.5 grid grid-cols-6 gap-1">
                    {PRESETS.map((p) => {
                        const active = cameraPreset === p.id;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                title={`${p.label} view`}
                                aria-pressed={active}
                                onClick={() => setCameraPreset(p.id)}
                                className={cn(
                                    'focus-visible:ring-brand-400 flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition focus-visible:ring-2 focus-visible:outline-none',
                                    active
                                        ? 'bg-brand-700 shadow-brand-900/25 text-white shadow-sm'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                                )}
                            >
                                <ViewIcon view={p.id} />
                                {p.label}
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );

    return (
        <>
            {open && <div aria-hidden onClick={onClose} className="fixed inset-0 top-16 z-20 bg-slate-950/25 backdrop-blur-[1px] xl:hidden" />}
            <aside
                aria-label="3D preview and inspector"
                className={cn(
                    'fixed inset-y-0 top-16 right-0 z-30 flex w-[340px] max-w-[92vw] shrink-0 flex-col gap-3 overflow-y-auto border-l border-slate-200/80 bg-slate-50/95 p-3 shadow-2xl transition-transform duration-200 ease-out [scrollbar-width:thin] sm:w-[360px] xl:static xl:z-auto xl:h-full xl:translate-x-0 xl:bg-slate-50/80 xl:shadow-none',
                    open ? 'translate-x-0' : 'translate-x-full xl:translate-x-0',
                )}
            >
                {onClose && (
                    <div className="flex items-center justify-between px-1 xl:hidden">
                        <span className="text-xs font-bold tracking-wide text-slate-500 uppercase">3D Preview & Export</span>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close inspector drawer"
                            className="focus-visible:ring-brand-500/60 flex size-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 focus-visible:ring-2 focus-visible:outline-none"
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                )}

                {tour ? (
                    <OnboardingCoachmark stepId="preview-3d" tour={tour}>
                        {studioCard}
                    </OnboardingCoachmark>
                ) : (
                    studioCard
                )}

                {/* Open / close */}
                {!isPhotoMockup && !isGlbModel && <FoldCard style={params?.style} rigid={rigid} />}

                {/* Surface finish */}
                {!isPhotoMockup && (
                    <Card title="Finish" icon={<Sparkles className="size-3.5" />}>
                        <div className="flex flex-col gap-2.5">
                            <div className="grid grid-cols-3 gap-1.5">
                                {(['matte', 'gloss', 'soft-touch'] as const).map((lam) => (
                                    <button
                                        key={lam}
                                        type="button"
                                        onClick={() => setFinish({ lamination: lam })}
                                        className={cn(
                                            'rounded-lg py-1.5 text-[11px] font-semibold capitalize transition',
                                            (finish?.lamination ?? 'matte') === lam
                                                ? 'bg-brand-700 text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                        )}
                                    >
                                        {lam}
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex gap-1">
                                    {(['none', 'gold', 'silver'] as const).map((foil) => (
                                        <button
                                            key={foil}
                                            type="button"
                                            onClick={() => setFinish({ foil })}
                                            className={cn(
                                                'rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition',
                                                (finish?.foil ?? 'none') === foil
                                                    ? 'bg-brand-700 text-white'
                                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                            )}
                                        >
                                            {foil === 'none' ? 'No foil' : `${foil} foil`}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFinish({ spotUv: !finish?.spotUv })}
                                    className={cn(
                                        'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition',
                                        finish?.spotUv ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                    )}
                                >
                                    Spot UV
                                </button>
                            </div>
                        </div>
                    </Card>
                )}

                {source.kind === 'uploaded-dieline' && (
                    <FoldMappingPanel
                        panels={source.panels}
                        selectedPanelId={selectedPanelId}
                        onSelectPanel={setSelectedPanelId}
                        onChangePanels={(panels) => updateUploadedPanels(panels, true)}
                    />
                )}

                {/* Selected panel */}
                <Card title="Panel" icon={<MousePointerClick className="size-3.5" />}>
                    {selectedPanel ? (
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-slate-900">{selectedPanel.name}</div>
                                <div className="text-[11px] text-slate-500">Fill colour · {activeSide}</div>
                            </div>
                            <label
                                className="relative size-10 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-slate-200 shadow-inner"
                                style={{ background: faceColorFor(faceColors, activeSide, selectedPanel.id) ?? materialColor(material, activeSide) }}
                            >
                                <input
                                    type="color"
                                    aria-label={`${selectedPanel.name} colour`}
                                    value={toHexColor(faceColorFor(faceColors, activeSide, selectedPanel.id) ?? materialColor(material, activeSide))}
                                    onChange={(e) => setFaceColor(selectedPanel.id, e.target.value)}
                                    className="absolute inset-0 cursor-pointer opacity-0"
                                />
                            </label>
                        </div>
                    ) : (
                        <p className="text-xs leading-relaxed text-slate-500">Click a panel on the dieline or on the 3D box to colour it.</p>
                    )}
                </Card>

                {/* Sheet facts */}
                {sheet && (
                    <Card title="Sheet" icon={<Ruler className="size-3.5" />}>
                        <div className="grid grid-cols-2 gap-2">
                            <Stat
                                label="Flat size"
                                value={
                                    <>
                                        {Math.round(sheet.overallSize.width)} × {Math.round(sheet.overallSize.height)}
                                        <span className="ml-0.5 text-[10px] font-medium text-slate-400">mm</span>
                                    </>
                                }
                            />
                            <Stat label="Panels" value={sheet.panels.length} />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
                            <Legend color="#1e3a8a" label="Cut" />
                            <Legend color="#ef4444" label="Crease" dashed />
                            <Legend color="#be123c" label="Bleed" />
                            <Legend color="#22c55e" label="Safe" dashed />
                            {sheet.panels.some((p) => p.id.includes('turnin-')) && <Legend color="#d97706" label="Turn-in" dashed />}
                        </div>
                    </Card>
                )}

                {dpiWarnings.length > 0 && (
                    <Card
                        title="Print quality"
                        icon={<AlertTriangle className="size-3.5 text-amber-500" />}
                        aside={
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 tabular-nums">
                                {dpiWarnings.length} low DPI
                            </span>
                        }
                    >
                        <p className="mb-2 text-xs text-slate-600">Images below 300 DPI may print blurry. Click an item to select and resize it.</p>
                        <ul className="flex flex-col gap-1.5">
                            {dpiWarnings.map(({ object, dpi }, idx) => (
                                <li key={object.id}>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedObjectIds([object.id])}
                                        className={cn(
                                            'flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-xs transition hover:border-slate-300',
                                            dpi < LOW_PRINT_DPI
                                                ? 'border-rose-200 bg-rose-50/60 text-rose-800'
                                                : 'border-amber-200 bg-amber-50/60 text-amber-800',
                                        )}
                                    >
                                        <span className="truncate font-medium">{String(object.props.name || `Image ${idx + 1}`)}</span>
                                        <span className="font-bold tabular-nums">{dpi} DPI</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}

                {result?.chipboard && (
                    <Card title="Chipboard cutting list" icon={<Layers className="size-3.5" />}>
                        <ul className="divide-y divide-slate-100 text-xs">
                            {result.chipboard.map((c) => (
                                <li key={c.name} className="flex items-center justify-between gap-2 py-1.5">
                                    <span className="text-slate-600">{c.name}</span>
                                    <span className="flex items-center gap-2 font-semibold text-slate-900 tabular-nums">
                                        {c.width} × {c.height}
                                        <span className="rounded-md bg-slate-100 px-1.5 py-px text-[10px] font-bold text-slate-500">
                                            ×{c.quantity}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}

                {(result || isPhotoMockup || isGlbModel) && (
                    <Card title="Export files" icon={<Download className="size-4" />}>
                        <div className="grid grid-cols-2 gap-2">
                            <ExportTile
                                icon={<Camera className="size-4" />}
                                title={isPhotoMockup ? 'Mockup' : '3D Snapshot'}
                                format="PNG"
                                tone="sky"
                                hint={isPhotoMockup ? 'High-res perspective composite' : '3D studio snapshot'}
                                onClick={downloadScreenshot}
                            />
                            {sheet && !isPhotoMockup && (
                                <>
                                    <ExportTile
                                        icon={<Scissors className="size-4" />}
                                        title="Vector Dieline"
                                        format="SVG"
                                        hint="Layered SVG · cut, crease, bleed, safe"
                                        onClick={() => downloadText(dielineFileName(params), dielineToSvg(sheet, { params: params ?? undefined }))}
                                    />
                                    <ExportTile
                                        icon={<Layers className="size-4" />}
                                        title="CAD Drawing"
                                        format="DXF"
                                        tone="indigo"
                                        hint="Millimetres · CUT and FOLD layers"
                                        onClick={() => downloadText(dielineFileName(params, 'dxf'), dielineToDxf(sheet))}
                                    />
                                </>
                            )}
                            {result && !isPhotoMockup && <PrintPdfButton result={result} params={params} />}
                        </div>
                    </Card>
                )}
            </aside>
        </>
    );
}

/** Slider + animated Open / Close buttons for the 3D box preview. */
function FoldCard({ style, rigid }: { style?: BoxParams['style']; rigid: boolean }) {
    const foldProgress = useEditorStore((s) => s.foldProgress);
    const setFoldProgress = useEditorStore((s) => s.setFoldProgress);
    const [animatingTo, setAnimatingTo] = useState<0 | 1 | null>(null);
    const rafRef = useRef<number | null>(null);

    const cancelAnimation = () => {
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
    };

    useEffect(() => cancelAnimation, []);

    const animateTo = (target: 0 | 1) => {
        cancelAnimation();
        const start = useEditorStore.getState().foldProgress;
        const dist = Math.abs(target - start);
        if (dist < 0.001) {
            setFoldProgress(target);
            setAnimatingTo(null);
            return;
        }
        // Slow enough to follow each fold step (a folding box closes in five to seven steps).
        const fullDurationMs = rigid ? 1800 : 3800;
        const durationMs = Math.max(400, fullDurationMs * dist);
        const startedAt = performance.now();
        setAnimatingTo(target);

        const tick = (now: number) => {
            const t = Math.min(1, (now - startedAt) / durationMs);
            const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            setFoldProgress(start + (target - start) * eased);
            if (t < 1) {
                rafRef.current = requestAnimationFrame(tick);
            } else {
                rafRef.current = null;
                setFoldProgress(target);
                setAnimatingTo(null);
            }
        };

        rafRef.current = requestAnimationFrame(tick);
    };

    const percent = Math.round(foldProgress * 100);
    const isOpen = percent === 0;
    const isClosed = percent === 100;

    return (
        <Card
            title={style === 'rigid-drawer' ? 'Drawer' : rigid ? 'Lid' : 'Fold'}
            icon={<Box className="size-3.5" />}
            aside={<span className="bg-brand-50 text-brand-700 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums">{percent}%</span>}
        >
            <input
                id="fold-progress"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={foldProgress}
                aria-label="Open or close the box"
                onChange={(e) => {
                    cancelAnimation();
                    setAnimatingTo(null);
                    setFoldProgress(Number(e.target.value));
                }}
                className="fold-range w-full cursor-pointer"
                style={{ background: `linear-gradient(90deg, #18776d ${percent}%, #e2e8f0 ${percent}%)` }}
            />
            <div className="mt-1.5 flex justify-between text-[10px] font-medium text-slate-400">
                <span>Flat</span>
                <span>Closed</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Animate the box">
                {(
                    [
                        { target: 0, label: 'Open', icon: <PackageOpen className="size-4" />, active: isOpen },
                        { target: 1, label: 'Close', icon: <Package className="size-4" />, active: isClosed },
                    ] as const
                ).map((b) => (
                    <button
                        key={b.label}
                        type="button"
                        onClick={() => animateTo(b.target)}
                        aria-pressed={b.active}
                        className={cn(
                            'focus-visible:ring-brand-500/60 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:outline-none',
                            b.active || animatingTo === b.target
                                ? 'text-brand-700 bg-white shadow-sm ring-1 ring-slate-900/5'
                                : 'text-slate-500 hover:text-slate-900',
                        )}
                    >
                        {animatingTo === b.target ? <Loader2 className="size-4 animate-spin" /> : b.icon}
                        {b.label}
                    </button>
                ))}
            </div>
        </Card>
    );
}

/** Builds the print PDF (all sheets, 300 DPI artwork, spot-colour cut / crease, crop marks). */
function PrintPdfButton({ result, params }: { result: DielineResult; params: BoxParams | null }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const run = async () => {
        setBusy(true);
        setError(null);
        try {
            const { design, designMeta } = useEditorStore.getState();
            await exportPrintPdf(result, design, params, designMeta.name || 'Box design');
        } catch (e) {
            setError((e as Error).message || 'Could not build the PDF.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <ExportTile
                icon={busy ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
                title={busy ? 'Preparing…' : 'Print-Ready'}
                format="PDF"
                hint="300 DPI artwork · CutContour & Crease spot colours · crop marks"
                onClick={() => void run()}
                disabled={busy}
                tone="rose"
            />
            {error && (
                <div className="col-span-2 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                    <span className="min-w-0 flex-1">{error}</span>
                    <button
                        type="button"
                        onClick={() => void run()}
                        className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-rose-800 hover:bg-rose-100"
                    >
                        <RotateCcw className="size-3" />
                        Retry
                    </button>
                </div>
            )}
        </>
    );
}

const TILE_TONES = {
    sky: 'bg-sky-50 text-sky-600 ring-sky-100',
    brand: 'bg-brand-50 text-brand-700 ring-brand-100',
    indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
    rose: 'bg-rose-50 text-rose-600 ring-rose-100',
} as const;

/** One download in the Export files grid: coloured icon, name and file format. */
function ExportTile({
    icon,
    title,
    format,
    hint,
    onClick,
    disabled,
    tone = 'brand',
}: {
    icon: ReactNode;
    title: string;
    format: string;
    hint: string;
    onClick: () => void;
    disabled?: boolean;
    tone?: keyof typeof TILE_TONES;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={hint}
            aria-label={`Download ${title} ${format}`}
            className="group hover:border-brand-300 hover:shadow-brand-100 focus-visible:ring-brand-500/60 relative flex min-w-0 flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:outline-none disabled:translate-y-0 disabled:opacity-60"
        >
            <span className="flex items-start justify-between">
                <span className={cn('flex size-9 items-center justify-center rounded-lg ring-1', TILE_TONES[tone])}>{icon}</span>
                <Download className="group-hover:text-brand-600 size-3.5 text-slate-300 transition" />
            </span>
            <span className="min-w-0 leading-tight">
                <span className="block text-[13px] font-semibold text-slate-900">{title}</span>
                <span className="mt-1 inline-block rounded-md bg-slate-100 px-1.5 py-px text-[10px] font-bold tracking-wide text-slate-600">
                    {format}
                </span>
            </span>
        </button>
    );
}

/** <input type="color"> only accepts #rrggbb. */
function toHexColor(color: string): string {
    return /^#[0-9a-f]{6}$/i.test(color) ? color : '#ffffff';
}

function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
    return (
        <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className="inline-block w-4 border-t-2" style={{ borderColor: color, borderStyle: dashed ? 'dashed' : 'solid' }} />
            {label}
        </span>
    );
}
