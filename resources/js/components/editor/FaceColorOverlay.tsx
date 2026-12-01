import { faceColorFor } from '@/lib/faceColors';
import { materialColor } from '@/lib/three/materials';
import { useEditorStore, type BoxSide } from '@/store/useEditorStore';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { hexToHsv, hsvToHex, isHex, useDrag, type Hsv } from './ColorPicker';
import type { PanelAnchor } from './DielineCanvas';

/**
 * Floating "Face color" pill anchored to whichever dieline panel the user clicked, opening a
 * Transparent + HSV color popover that colours that individual panel live (2D + 3D + PDF).
 */
export default function FaceColorOverlay({ anchor, readOnly }: { anchor: PanelAnchor | null; readOnly: boolean }) {
    const activeSide = useEditorStore((s) => s.activeSide);
    const material = useEditorStore((s) => s.design.material);
    const faceColors = useEditorStore((s) => s.design.faceColors);
    const setFaceColor = useEditorStore((s) => s.setFaceColor);
    const selectedObjectIds = useEditorStore((s) => s.selectedObjectIds);
    const lineTaggingMode = useEditorStore((s) => s.lineTaggingMode);

    const visible = !!anchor && !readOnly && !lineTaggingMode && selectedObjectIds.length === 0;
    const panelId = anchor?.panelId ?? null;
    const savedColor = panelId ? faceColorFor(faceColors, activeSide, panelId) : undefined;
    const isTransparent = !savedColor;
    const fallbackHex = (() => {
        const c = materialColor(material, activeSide);
        return isHex(c) ? c : '#63639d';
    })();

    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
    const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(savedColor ?? fallbackHex));
    const [hexText, setHexText] = useState((savedColor ?? fallbackHex).toUpperCase());

    const buttonRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const openSessionRef = useRef<{ panelId: string; side: BoxSide; original: string | null; latest: string | null } | null>(null);

    const close = useCallback(() => {
        const session = openSessionRef.current;
        openSessionRef.current = null;
        setOpen(false);
        if (!session) return;
        const temporal = useEditorStore.temporal.getState();
        if ((session.latest ?? '') !== (session.original ?? '')) {
            // Record the whole drag as a single undo step.
            setFaceColor(session.panelId, session.original, session.side);
            temporal.resume();
            setFaceColor(session.panelId, session.latest, session.side);
        } else {
            temporal.resume();
        }
    }, [setFaceColor]);

    // If the user switches to a different panel or hides the button, finish any open picker cleanly.
    useEffect(() => {
        const session = openSessionRef.current;
        if (!session) return;
        if (!visible || session.panelId !== panelId) {
            close();
        }
    }, [visible, panelId, close]);

    useEffect(() => () => void (openSessionRef.current && useEditorStore.temporal.getState().resume()), []);

    const openPicker = () => {
        if (!panelId) return;
        const current = faceColorFor(faceColors, activeSide, panelId) ?? null;
        const startHex = current && isHex(current) ? current : fallbackHex;
        setHsv(hexToHsv(startHex));
        setHexText(startHex.toUpperCase());
        openSessionRef.current = { panelId, side: activeSide, original: current, latest: current };
        useEditorStore.temporal.getState().pause();
        setOpen(true);
    };

    const applyHex = (nextHsv: Hsv) => {
        if (!panelId) return;
        const hex = hsvToHex(nextHsv);
        setHsv(nextHsv);
        setHexText(hex.toUpperCase());
        if (openSessionRef.current) openSessionRef.current.latest = hex;
        setFaceColor(panelId, hex, openSessionRef.current?.side ?? activeSide);
    };

    const toggleTransparent = () => {
        if (!panelId) return;
        const side = openSessionRef.current?.side ?? activeSide;
        if (isTransparent) {
            const hex = isHex(hexText) ? hexText : hsvToHex(hsv);
            if (openSessionRef.current) openSessionRef.current.latest = hex;
            setFaceColor(panelId, hex, side);
        } else {
            if (openSessionRef.current) openSessionRef.current.latest = null;
            setFaceColor(panelId, null, side);
        }
    };

    useLayoutEffect(() => {
        if (!open || !buttonRef.current) return;
        const update = () => {
            const b = buttonRef.current?.getBoundingClientRect();
            if (!b) return;
            const popW = 256;
            const popH = 315;
            const left = Math.max(8, Math.min(window.innerWidth - popW - 8, b.left + b.width / 2 - popW / 2));
            const spaceBelow = window.innerHeight - b.bottom - 10;
            const top = spaceBelow >= popH ? b.bottom + 8 : Math.max(8, b.top - popH - 8);
            setPos({ left, top });
        };
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, [open, anchor]);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: PointerEvent) => {
            const t = e.target as Node;
            if (!popoverRef.current?.contains(t) && !buttonRef.current?.contains(t)) close();
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close();
        };
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open, close]);

    const sv = useDrag((x, y) => applyHex({ ...hsv, s: x, v: 1 - y }));
    const hue = useDrag((x) => applyHex({ ...hsv, h: x * 360 }));

    if (!visible || !anchor) return null;

    const previewColor = isTransparent ? fallbackHex : savedColor;

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                aria-expanded={open}
                onClick={() => (open ? close() : openPicker())}
                style={{ left: anchor.x, top: anchor.y }}
                className="pointer-events-auto absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 shadow-lg shadow-slate-900/15 transition hover:border-slate-300 hover:shadow-xl"
            >
                <span
                    aria-hidden
                    className="flex size-4 shrink-0 items-center justify-center rounded-full"
                    style={{ background: 'conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)' }}
                >
                    <span className="size-2 rounded-full bg-white" />
                </span>
                <span>Face color</span>
            </button>

            {open &&
                pos &&
                createPortal(
                    <div
                        ref={popoverRef}
                        role="dialog"
                        aria-label="Face color picker"
                        style={{ left: pos.left, top: pos.top }}
                        className="fixed z-[110] w-64 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xl shadow-slate-900/20"
                    >
                        <label className="mb-3 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                            <input
                                type="checkbox"
                                checked={isTransparent}
                                onChange={toggleTransparent}
                                className="size-4 rounded border-slate-300 accent-blue-600"
                            />
                            <span>Transparent</span>
                        </label>

                        <div className="mb-2 text-sm font-medium text-slate-700">Color</div>

                        <div
                            ref={sv.ref}
                            onPointerDown={sv.onPointerDown}
                            className="relative h-40 cursor-crosshair touch-none rounded-lg"
                            style={{
                                backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                                backgroundImage: 'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
                            }}
                        >
                            <span
                                className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ring-1 ring-black/30"
                                style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
                            />
                        </div>

                        <div
                            ref={hue.ref}
                            onPointerDown={hue.onPointerDown}
                            className="relative mt-3 h-3 cursor-pointer touch-none rounded-full"
                            style={{ background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }}
                        >
                            <span
                                className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ring-1 ring-black/30"
                                style={{ left: `${(hsv.h / 360) * 100}%` }}
                            />
                        </div>

                        <div className="mt-3.5 flex items-center gap-2.5">
                            <span
                                className="size-9 shrink-0 rounded-full border-2 border-slate-200 shadow-inner"
                                style={
                                    isTransparent
                                        ? {
                                              backgroundImage: 'repeating-conic-gradient(#e2e8f0 0% 25%, #fff 0% 50%)',
                                              backgroundSize: '8px 8px',
                                          }
                                        : { backgroundColor: previewColor }
                                }
                            />
                            <input
                                aria-label="Face hex colour"
                                value={hexText}
                                onChange={(e) => {
                                    const v = e.target.value.trim();
                                    setHexText(v);
                                    const hex = v.startsWith('#') ? v : `#${v}`;
                                    if (isHex(hex)) applyHex(hexToHsv(hex));
                                }}
                                className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm uppercase outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>,
                    document.body,
                )}
        </>
    );
}
