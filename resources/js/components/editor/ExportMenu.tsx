import { hasOverallSize } from '@/lib/dieline';
import { dielineToAi, downloadAi } from '@/lib/export/ai';
import { downloadText } from '@/lib/export/download';
import { dielineToDxf } from '@/lib/export/dxf';
import { dielineFileName, dielineToSvg } from '@/lib/export/svg';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, DielineResult } from '@/types/design';
import { ChevronDown, Download, FileText, Layers, Loader2, RotateCcw, Scissors } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { exportPrintPdf } from './printPdf';

type Props = {
    result: DielineResult | null;
    sheetResult: DielineResult | null;
    params: BoxParams | null;
    onCapturePng?: () => string | null;
};

/**
 * Header Download dropdown placed between "Get quote" and "Share":
 * clicking it opens the SVG / DXF / AI / Print PDF export options.
 */
// Dimensions on/off (2026-12-28): lib/export plumbing (dimensions.ts;
// SVG/DXF/AI/PDF options) is wired to the toggle below, default ON so
// existing downloads are unchanged. This is internal reachability only:
// Pacdora's FREE download dialog (control place/label/default, crown
// per format) is still not checked, so no Pacdora-match claim attaches
// to this toggle's placement or label until that capture lands.
export default function ExportMenu({ result, sheetResult, params }: Props) {
    const sheet = sheetResult ?? result;
    const source = useEditorStore((s) => s.design.source);
    const isPhotoMockup = source.kind === 'photo-mockup';

    const [open, setOpen] = useState(false);
    const [pdfBusy, setPdfBusy] = useState<'a4' | 'actual' | null>(null);
    const [aiBusy, setAiBusy] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);
    const [pdfScale, setPdfScale] = useState<'a4' | 'actual'>('a4');
    const [dimensions, setDimensions] = useState(true);
    const [pdfError, setPdfError] = useState<string | null>(null);
    const wrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: PointerEvent) => {
            if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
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

    if (!result || isPhotoMockup) return null;

    const downloadSvg = () => {
        if (!sheet) return;
        // Loose-piece boxes (e.g. Flip Top Magnetic) have no meaningful overall
        // sheet size, so hide only those arrows; the Manufacture/Inside box
        // size label and piece names must still be in the download. Params
        // can be null while a result exists; the six-piece sheet detection
        // (as in the DXF export) still hides the invented overall size then.
        const hideOverallDimensions = params ? !hasOverallSize(params)
            : !!sheet.parts?.includes('base-board') && !!sheet.parts?.includes('lid-board');
        downloadText(dielineFileName(params), dielineToSvg(sheet, {
            params: params ?? undefined,
            overallDimensions: !hideOverallDimensions,
            dimensions,
        }));
        setOpen(false);
    };

    const downloadDxf = () => {
        if (!sheet) return;
        downloadText(dielineFileName(params, 'dxf'), dielineToDxf(sheet, params, { dimensions }));
        setOpen(false);
    };

    // Illustrator (.ai), PDF-compatible at 1:1 with Cut/Crease/Bleed/Safe
    // layers, like Pacdora's AI dieline. Loose-piece boxes hide the
    // overall sheet arrows here too, keeping piece names and box label.
    const downloadAiFile = async () => {
        if (!sheet) return;
        setAiBusy(true);
        setAiError(null);
        try {
            const hideOverallDimensions = params ? !hasOverallSize(params)
                : !!sheet.parts?.includes('base-board') && !!sheet.parts?.includes('lid-board');
            const bytes = await dielineToAi(sheet, {
                params: params ?? undefined,
                overallDimensions: !hideOverallDimensions,
                dimensions,
            });
            downloadAi(dielineFileName(params, 'ai'), bytes);
            setOpen(false);
        } catch (e) {
            setAiError((e as Error).message || 'Could not build the AI file.');
        } finally {
            setAiBusy(false);
        }
    };

    // Two PDFs: the A4 specification sheet (die scaled to fit the page)
    // and the true-size 1:1 print sheet. They must not be conflated: the
    // A4 card used to claim "1:1 actual size" for a scaled drawing.
    const downloadPdf = async (scale: 'a4' | 'actual') => {
        if (!result) return;
        setPdfScale(scale);
        setPdfBusy(scale);
        setPdfError(null);
        try {
            const { design, designMeta } = useEditorStore.getState();
            await exportPrintPdf(result, design, params, designMeta.name || 'Box design', scale, { dimensions });
            setOpen(false);
        } catch (e) {
            setPdfError((e as Error).message || 'Could not build the PDF.');
        } finally {
            setPdfBusy(null);
        }
    };

    return (
        <div ref={wrapRef} className="relative">
            <button
                type="button"
                aria-expanded={open}
                aria-haspopup="menu"
                onClick={() => setOpen((v) => !v)}
                className="from-brand-600 to-brand-800 shadow-brand-900/20 hover:from-brand-500 hover:to-brand-700 focus-visible:ring-brand-500/70 flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b px-3 text-sm font-semibold text-white shadow-sm transition focus-visible:ring-2 focus-visible:outline-none sm:px-4"
            >
                <Download className="size-4" />
                <span className="hidden sm:inline">Download</span>
                <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
            </button>

            {open && (
                <div
                    role="menu"
                    aria-label="Export files"
                    className="absolute right-0 top-full z-40 mt-2 w-72 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl shadow-slate-900/10"
                >
                    <div className="px-2.5 pt-1 pb-2 text-xs font-bold tracking-wider text-slate-400 uppercase">Export files</div>

                    <label className="mb-1 flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-900 transition hover:bg-slate-50">
                        Dimensions
                        <input
                            type="checkbox"
                            checked={dimensions}
                            onChange={(e) => setDimensions(e.target.checked)}
                            className="size-4 accent-emerald-600"
                        />
                    </label>

                    <div className="flex flex-col gap-1">
                        {sheet && !isPhotoMockup && (
                            <>
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={downloadSvg}
                                    className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50"
                                >
                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
                                        <Scissors className="size-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-xs font-semibold text-slate-900">Vector Dieline</span>
                                        <span className="block text-xs text-slate-500">SVG · Cut, crease, bleed & safe</span>
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={downloadDxf}
                                    className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50"
                                >
                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                                        <Layers className="size-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-xs font-semibold text-slate-900">CAD Drawing</span>
                                        <span className="block text-xs text-slate-500">DXF · Millimetres CUT & FOLD</span>
                                    </span>
                                </button>

                                <div>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        disabled={aiBusy}
                                        onClick={() => void downloadAiFile()}
                                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50 disabled:opacity-60"
                                    >
                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-100">
                                            {aiBusy ? <Loader2 className="size-4 animate-spin" /> : <Layers className="size-4" />}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-xs font-semibold text-slate-900">
                                                {aiBusy ? 'Preparing AI…' : 'Illustrator Dieline'}
                                            </span>
                                            <span className="block text-xs text-slate-500">AI · 1:1 Cut, crease, bleed & safe layers</span>
                                        </span>
                                    </button>
                                    {aiError && (
                                        <div className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                                            <span className="truncate">{aiError}</span>
                                            <button
                                                type="button"
                                                onClick={() => void downloadAiFile()}
                                                className="inline-flex shrink-0 items-center gap-1 font-semibold text-rose-800"
                                            >
                                                <RotateCcw className="size-3" />
                                                Retry
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        {result && !isPhotoMockup && (
                            <div>
                                {([
                                    { scale: 'a4', title: 'Dieline PDF (A4)', sub: 'Specification sheet · die scaled to fit A4' },
                                    { scale: 'actual', title: 'Dieline PDF (1:1)', sub: 'Actual size · print-ready diecut template' },
                                ] as const).map((option) => (
                                    <button
                                        key={option.scale}
                                        type="button"
                                        role="menuitem"
                                        disabled={!!pdfBusy}
                                        onClick={() => void downloadPdf(option.scale)}
                                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50 disabled:opacity-60"
                                    >
                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                                            {pdfBusy === option.scale ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-xs font-semibold text-slate-900">
                                                {pdfBusy === option.scale ? 'Preparing PDF…' : option.title}
                                            </span>
                                            <span className="block text-xs text-slate-500">{option.sub}</span>
                                        </span>
                                    </button>
                                ))}
                                {pdfError && (
                                    <div className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                                        <span className="truncate">{pdfError}</span>
                                        <button
                                            type="button"
                                            onClick={() => void downloadPdf(pdfScale)}
                                            className="inline-flex shrink-0 items-center gap-1 font-semibold text-rose-800"
                                        >
                                            <RotateCcw className="size-3" />
                                            Retry
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
