import type { SheetTextures } from '@/hooks/use-sheet-textures';
import { renderPerspectiveMockup } from '@/lib/three/perspective';
import { cn } from '@/lib/utils';
import type { Pt } from '@/types/design';
import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

type Props = {
    photoUrl: string;
    quad: [Pt, Pt, Pt, Pt];
    textures?: SheetTextures | null;
    onChangeQuad: (quad: [Pt, Pt, Pt, Pt]) => void;
    onResetQuad: () => void;
    onRegisterCapture?: (capture: (() => string | null) | null) => void;
};

const CORNER_LABELS = ['TL', 'TR', 'BR', 'BL'] as const;
const PREVIEW_CANVAS_SIZE = 720;
const EXPORT_MAX_PX = 1600;

export default function PhotoMockupViewer({ photoUrl, quad, textures, onChangeQuad, onResetQuad, onRegisterCapture }: Props) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
    const [showGuides, setShowGuides] = useState(true);
    const [blendMode, setBlendMode] = useState<'multiply' | 'source-over'>('multiply');

    const designCanvas = textures?.surfaces?.main?.outside ?? Object.values(textures?.surfaces ?? {})[0]?.outside ?? null;
    const textureVersion = textures?.version ?? 0;

    // Load the photo image whenever photoUrl changes.
    useEffect(() => {
        let cancelled = false;
        setPhotoError(null);
        const img = new Image();
        if (/^https?:\/\//i.test(photoUrl)) img.crossOrigin = 'anonymous';
        img.onload = () => {
            if (!cancelled) setPhoto(img);
        };
        img.onerror = () => {
            if (!cancelled) setPhotoError('Could not load the mockup photo.');
        };
        img.src = photoUrl;
        return () => {
            cancelled = true;
        };
    }, [photoUrl]);

    // Redraw the perspective composite whenever photo, texture, quad, or blend mode updates.
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !photo) return;
        const aspect = photo.naturalWidth && photo.naturalHeight ? photo.naturalWidth / photo.naturalHeight : 1;
        const w = aspect >= 1 ? PREVIEW_CANVAS_SIZE : Math.round(PREVIEW_CANVAS_SIZE * aspect);
        const h = aspect >= 1 ? Math.round(PREVIEW_CANVAS_SIZE / aspect) : PREVIEW_CANVAS_SIZE;
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        renderPerspectiveMockup(ctx, w, h, photo, designCanvas, quad, {
            blendMode,
            subdivisions: 14,
        });
    }, [photo, designCanvas, textureVersion, quad, blendMode]);

    // Register high-res clean PNG export (without corner handles).
    const capturePng = useCallback((): string | null => {
        if (!photo) return null;
        const nw = photo.naturalWidth || PREVIEW_CANVAS_SIZE;
        const nh = photo.naturalHeight || PREVIEW_CANVAS_SIZE;
        const scale = Math.min(1, EXPORT_MAX_PX / Math.max(nw, nh));
        const w = Math.max(1, Math.round(nw * scale));
        const h = Math.max(1, Math.round(nh * scale));
        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const ctx = out.getContext('2d');
        if (!ctx) return null;
        renderPerspectiveMockup(ctx, w, h, photo, designCanvas, quad, {
            blendMode,
            subdivisions: 20,
        });
        return out.toDataURL('image/png');
    }, [photo, designCanvas, quad, blendMode]);

    useEffect(() => {
        onRegisterCapture?.(capturePng);
        return () => onRegisterCapture?.(null);
    }, [capturePng, onRegisterCapture]);

    // Pointer dragging for the 4 corners.
    const updateCornerFromPointer = (clientX: number, clientY: number, idx: number) => {
        const el = stageRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.min(0.99, Math.max(0.01, (clientX - rect.left) / rect.width));
        const y = Math.min(0.99, Math.max(0.01, (clientY - rect.top) / rect.height));
        const next = quad.map((pt, i) => (i === idx ? { x, y } : pt)) as [Pt, Pt, Pt, Pt];
        onChangeQuad(next);
    };

    const aspect = photo && photo.naturalWidth && photo.naturalHeight ? photo.naturalWidth / photo.naturalHeight : 1;

    return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-slate-950 p-4 pt-12 pb-14">
            {photoError ? (
                <div className="text-center text-xs text-rose-300">{photoError}</div>
            ) : !photo ? (
                <div className="text-center text-xs text-white/60">Loading mockup photo…</div>
            ) : (
                <div
                    ref={stageRef}
                    className="relative max-h-full max-w-full select-none"
                    style={{
                        aspectRatio: `${aspect}`,
                        width: aspect >= 1 ? '100%' : 'auto',
                        height: aspect < 1 ? '100%' : 'auto',
                    }}
                    onPointerMove={(e) => {
                        if (draggingIdx === null) return;
                        updateCornerFromPointer(e.clientX, e.clientY, draggingIdx);
                    }}
                    onPointerUp={() => setDraggingIdx(null)}
                    onPointerCancel={() => setDraggingIdx(null)}
                >
                    <canvas ref={canvasRef} className="h-full w-full rounded-xl shadow-lg" />

                    {/* Interactive quad outline & 4 draggable corner handles */}
                    {showGuides && (
                        <>
                            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                <polygon
                                    points={quad.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                                    fill="none"
                                    stroke="#48b0a1"
                                    strokeWidth="0.6"
                                    strokeDasharray="2 1.5"
                                />
                            </svg>
                            {quad.map((pt, idx) => (
                                <button
                                    key={CORNER_LABELS[idx]}
                                    type="button"
                                    aria-label={`Drag corner ${CORNER_LABELS[idx]}`}
                                    onPointerDown={(e) => {
                                        e.stopPropagation();
                                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                                        setDraggingIdx(idx);
                                    }}
                                    style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                                    className={cn(
                                        'absolute flex size-5 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 border-white text-[8px] font-bold text-white shadow-md transition active:scale-110 active:cursor-grabbing',
                                        draggingIdx === idx ? 'bg-brand-500 ring-brand-400/40 ring-4' : 'hover:bg-brand-600 bg-slate-900/90',
                                    )}
                                >
                                    {idx + 1}
                                </button>
                            ))}
                        </>
                    )}
                </div>
            )}

            {/* Bottom toolbar for Mockup controls */}
            <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-center gap-1.5">
                <div className="flex items-center gap-1 rounded-2xl bg-black/45 p-1 ring-1 ring-white/10 backdrop-blur-md">
                    <button
                        type="button"
                        onClick={() => setBlendMode((m) => (m === 'multiply' ? 'source-over' : 'multiply'))}
                        className={cn(
                            'rounded-xl px-2.5 py-1 text-[11px] font-semibold transition',
                            blendMode === 'multiply' ? 'bg-white text-slate-900 shadow' : 'text-white/75 hover:bg-white/10',
                        )}
                        title="Multiply blends print with box shadows; Normal is opaque"
                    >
                        {blendMode === 'multiply' ? 'Multiply' : 'Normal'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowGuides((s) => !s)}
                        className="flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold text-white/80 transition hover:bg-white/10"
                    >
                        {showGuides ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                        {showGuides ? 'Hide corners' : 'Show corners'}
                    </button>
                    <button
                        type="button"
                        onClick={onResetQuad}
                        className="flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold text-white/80 transition hover:bg-white/10"
                        title="Reset 4 corners"
                    >
                        <RotateCcw className="size-3" />
                        Reset
                    </button>
                </div>
            </div>
        </div>
    );
}
