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
 * clicking it opens the SVG / DXF / Print PDF export options.
 */
export default function ExportMenu({ result, sheetResult, params }: Props) {
    const sheet = sheetResult ?? result;
    const source = useEditorStore((s) => s.design.source);
    const isPhotoMockup = source.kind === 'photo-mockup';

    const [open, setOpen] = useState(false);
    const [pdfBusy, setPdfBusy] = useState(false);
    const [pdfError, setPdfError] = useState<string | null>(null);
    const [pdfScale, setPdfScale] = useState<'a4' | 'actual'>('a4');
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
        downloadText(dielineFileName(params), dielineToSvg(sheet, { params: params ?? undefined }));
        setOpen(false);
    };

    const downloadDxf = () => {
        if (!sheet) return;
        downloadText(dielineFileName(params, 'dxf'), dielineToDxf(sheet));
        setOpen(false);
    };

    const downloadPdf = async () => {
        if (!result) return;
        setPdfBusy(true);
        setPdfError(null);
        try {
            const { design, designMeta } = useEditorStore.getState();
            await exportPrintPdf(result, design, params, designMeta.name || 'Box design', pdfScale);
            setOpen(false);
        } catch (e) {
            setPdfError((e as Error).message || 'Could not build the PDF.');
        } finally {
            setPdfBusy(false);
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
                    <div className="px-2.5 pt-1 pb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">Export files</div>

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
                                        <span className="block text-[11px] text-slate-500">SVG · Cut, crease, bleed & safe</span>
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
                                        <span className="block text-[11px] text-slate-500">DXF · Millimetres CUT & FOLD</span>
                                    </span>
                                </button>
                            </>
                        )}

                        {result && !isPhotoMockup && (
                            <div className="mt-1 border-t border-slate-100 pt-2">
                                <div className="mb-1.5 flex items-center justify-between px-2.5">
                                    <span className="text-[11px] font-medium text-slate-500">PDF scale</span>
                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setPdfScale('a4')}
                                            className={cn(
                                                'rounded-md px-2 py-0.5 transition',
                                                pdfScale === 'a4' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700',
                                            )}
                                        >
                                            Fit A4
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPdfScale('actual')}
                                            className={cn(
                                                'rounded-md px-2 py-0.5 transition',
                                                pdfScale === 'actual' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700',
                                            )}
                                        >
                                            1:1 Print
                                        </button>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="menuitem"
                                    disabled={pdfBusy}
                                    onClick={() => void downloadPdf()}
                                    className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50 disabled:opacity-60"
                                >
                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                                        {pdfBusy ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-xs font-semibold text-slate-900">
                                            {pdfBusy ? 'Preparing PDF…' : 'Print-Ready PDF'}
                                        </span>
                                        <span className="block text-[11px] text-slate-500">
                                            {pdfScale === 'a4' ? 'Scaled to A4 · CutContour & Crease' : '1:1 true size · 300 DPI · marks'}
                                        </span>
                                    </span>
                                </button>
                                {pdfError && (
                                    <div className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                                        <span className="truncate">{pdfError}</span>
                                        <button
                                            type="button"
                                            onClick={() => void downloadPdf()}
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
