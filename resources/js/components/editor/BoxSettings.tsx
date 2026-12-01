import { fromMm, generateDieline, isStyleSupported, LIMITS, optionDefaults, panelLetters, round, styleOptions, toMm } from '@/lib/dieline';
import { parseUploadedDielineFile, scaleUploadedDieline } from '@/lib/dieline/upload';
import { uploadAndActivateGlb, uploadAndActivatePhotoMockup } from '@/lib/three/customBoxUpload';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxOptions, BoxParams, DielineResult } from '@/types/design';
import { chatDieline, type AiChatMessage } from '@/lib/api';
import { Box, Clock3, Image as ImageIcon, Loader2, Plus, Scissors, Sparkles, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import MaterialPicker from './MaterialPicker';
import { matchProduct } from './products';
import type { ProductItem } from './types';

type Props = {
    products: ProductItem[];
    params: BoxParams | null;
    errors: string[];
    onPickProduct: (product: ProductItem) => void;
};

/** The AI assistant thread survives a reload (browser storage: per browser, not per design). */
const AI_CHAT_STORAGE_KEY = 'dieline-editor:ai-chat';
/** Keeps the stored thread bounded; a request only ever sends the last 20 messages anyway. */
const AI_CHAT_STORAGE_LIMIT = 60;

function loadStoredChat(): AiChatMessage[] {
    try {
        const raw = localStorage.getItem(AI_CHAT_STORAGE_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((m): m is AiChatMessage => {
            const msg = m as Partial<AiChatMessage> | null;
            return !!msg && typeof msg === 'object' && (msg.role === 'user' || msg.role === 'assistant') && typeof msg.text === 'string';
        });
    } catch {
        return [];
    }
}

function storeChat(chat: AiChatMessage[]): void {
    try {
        if (!chat.length) localStorage.removeItem(AI_CHAT_STORAGE_KEY);
        else localStorage.setItem(AI_CHAT_STORAGE_KEY, JSON.stringify(chat.slice(-AI_CHAT_STORAGE_LIMIT)));
    } catch {
        // Private mode / storage disabled: the chat simply does not persist.
    }
}

type DimKey = 'length' | 'width' | 'depth' | 'thickness';

type RigidKey = 'boardThickness' | 'turnIn' | 'lidDepth' | 'lidClearance';
const RIGID_FIELDS: { key: RigidKey; label: string; minMm: number; stepMm: number; stepIn: number; fallback: (p: BoxParams) => number }[] = [
    { key: 'boardThickness', label: 'Chipboard', minMm: LIMITS.thickness.min, stepMm: 0.1, stepIn: 0.01, fallback: (p) => p.thickness },
    { key: 'turnIn', label: 'Turn-in', minMm: 5, stepMm: 1, stepIn: 0.1, fallback: () => 18 },
    { key: 'lidDepth', label: 'Lid depth', minMm: 5, stepMm: 1, stepIn: 0.1, fallback: (p) => Math.round(p.depth / 2) },
    { key: 'lidClearance', label: 'Clearance', minMm: 0, stepMm: 0.1, stepIn: 0.01, fallback: () => 1.5 },
];

const FIELDS: { key: DimKey; label: string; short: string; minMm: number; stepMm: number; stepIn: number }[] = [
    { key: 'length', label: 'Length', short: 'L', minMm: LIMITS.dimension.min, stepMm: 1, stepIn: 0.1 },
    { key: 'width', label: 'Width', short: 'W', minMm: LIMITS.dimension.min, stepMm: 1, stepIn: 0.1 },
    { key: 'depth', label: 'Depth', short: 'D', minMm: LIMITS.dimension.min, stepMm: 1, stepIn: 0.1 },
    { key: 'thickness', label: 'Thickness', short: 'T', minMm: LIMITS.thickness.min, stepMm: 0.1, stepIn: 0.01 },
];

const minForUnit = (minMm: number, unit: 'mm' | 'in') => (minMm <= 0 ? 0 : round(fromMm(minMm, unit), unit === 'in' ? 3 : 1));

function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
    return (
        <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-[11px] font-bold tracking-[0.08em] text-slate-400 uppercase">{children}</h3>
            {aside}
        </div>
    );
}

/** A number input that only commits on blur / Enter, so typing does not flood the undo history. */
function DimensionInput({
    label,
    short,
    value,
    unit,
    min = 0,
    step = 'any',
    onCommit,
}: {
    label: string;
    short?: string;
    value: number;
    unit: string;
    min?: number;
    step?: number | 'any';
    onCommit: (v: number) => void;
}) {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);

    const commit = () => {
        const n = Number(text);
        if (!Number.isFinite(n) || n < 0 || (min > 0 && n <= 0)) {
            setText(String(value));
            return;
        }
        if (n !== value) onCommit(n);
        else setText(String(value));
    };

    return (
        <label className="group flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-slate-500">{label}</span>
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 transition focus-within:border-violet-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-100 hover:border-slate-300">
                {short && <span className="text-[10px] font-bold text-violet-500">{short}</span>}
                <input
                    type="number"
                    inputMode="decimal"
                    min={min}
                    step={step}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onBlur={commit}
                    onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    className="w-full min-w-0 bg-transparent py-2 text-sm font-semibold text-slate-900 tabular-nums outline-none"
                />
                <span className="text-[11px] text-slate-400">{unit}</span>
            </div>
        </label>
    );
}

/** The style's real dieline (from the engine) as a tiny line drawing. */
function MiniDieline({ result, active }: { result: DielineResult; active: boolean }) {
    const { width: W, height: H } = result.overallSize;
    return (
        <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden>
            {result.panels.map((p) => (
                <polygon
                    key={p.id}
                    points={p.polygon.map((q) => `${q.x},${q.y}`).join(' ')}
                    className={active ? 'fill-violet-500/10' : 'fill-white'}
                />
            ))}
            {result.creasePaths.map((d, i) => (
                <path
                    key={i}
                    d={d}
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                    strokeWidth={0.8}
                    strokeDasharray="2 2"
                    className={active ? 'stroke-violet-400' : 'stroke-slate-300'}
                />
            ))}
            <path
                d={result.cutPath}
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeWidth={1.2}
                className={active ? 'stroke-violet-600' : 'stroke-slate-500'}
            />
        </svg>
    );
}

/**
 * Size of an uploaded dieline and the unit it was read in, with the parser's warnings. When the
 * unit was a guess (pixels, or no unit at all) the customer types the real width and the whole
 * drawing is rescaled (plan: "units se asli size; user ek dimension confirm kare").
 */
function UploadedSize() {
    const source = useEditorStore((s) => s.design.source);
    const setSource = useEditorStore((s) => s.setSource);
    const [draft, setDraft] = useState('');
    if (source.kind !== 'uploaded-dieline' || !source.widthMm || !source.heightMm) return null;
    const width = source.widthMm;
    const height = source.heightMm;

    // Once the customer has checked the size, the "check the size" warnings are done with.
    const sizeSettled = () => (source.warnings ?? []).filter((w) => !w.includes('Check the size below'));

    const confirm = (realWidth: number) => {
        if (!(realWidth > 0)) return;
        setSource({ ...scaleUploadedDieline(source, realWidth / width), scaleConfirmed: true, warnings: sizeSettled() });
        setDraft('');
    };

    return (
        <div
            className={cn(
                'mt-2.5 rounded-2xl border p-3 text-xs',
                source.scaleConfirmed ? 'border-slate-200 bg-slate-50/70' : 'border-amber-300 bg-amber-50',
            )}
        >
            <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Size</span>
                <span className="text-slate-600 tabular-nums">
                    {round(width, 1)} × {round(height, 1)} mm
                </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
                Read in {source.unit ?? 'mm'} · {source.panels.length} panel{source.panels.length === 1 ? '' : 's'}
                {source.foldMapped ? ' · folds mapped' : ''}
            </p>
            {(source.warnings ?? []).map((w) => (
                <p key={w} className="mt-1.5 text-[11px] text-amber-800">
                    {w}
                </p>
            ))}
            <form
                className="mt-2 flex items-center gap-1.5"
                onSubmit={(e) => {
                    e.preventDefault();
                    confirm(Number(draft));
                }}
            >
                <input
                    type="number"
                    min={1}
                    step="0.1"
                    inputMode="decimal"
                    aria-label="Real width in mm"
                    placeholder={`Real width (${round(width, 1)} mm)`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums"
                />
                <button
                    type="submit"
                    disabled={!(Number(draft) > 0)}
                    className="h-8 shrink-0 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white disabled:opacity-40"
                >
                    Rescale
                </button>
                {!source.scaleConfirmed && (
                    <button
                        type="button"
                        onClick={() => setSource({ ...source, scaleConfirmed: true, warnings: sizeSettled() })}
                        className="h-8 shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700"
                    >
                        Size is right
                    </button>
                )}
            </form>
        </div>
    );
}

export default function BoxSettings({ products, params, onPickProduct }: Omit<Props, 'errors'>) {
    const source = useEditorStore((s) => s.design.source);
    const setSource = useEditorStore((s) => s.setSource);
    const setFaceColor = useEditorStore((s) => s.setFaceColor);

    // Current dieline panels, so the AI can target them by name and we can colour them.
    const currentPanels = useMemo(() => {
        if (source.kind !== 'parametric') return [];
        try {
            return generateDieline(source.params).panels;
        } catch {
            return [];
        }
    }, [source]);
    const lineTaggingMode = useEditorStore((s) => s.lineTaggingMode);
    const setLineTaggingMode = useEditorStore((s) => s.setLineTaggingMode);
    const dielineInputRef = useRef<HTMLInputElement>(null);
    const glbInputRef = useRef<HTMLInputElement>(null);
    const photoInputRef = useRef<HTMLInputElement>(null);
    const [dielineError, setDielineError] = useState<string | null>(null);
    const [customBusy, setCustomBusy] = useState<'glb' | 'photo' | null>(null);
    const [chat, setChat] = useState<AiChatMessage[]>(loadStoredChat);
    const [aiPrompt, setAiPrompt] = useState('');
    const [aiBusy, setAiBusy] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [chat, aiBusy]);

    // Persist every change (and remove the entry when the thread is emptied by "New chat").
    useEffect(() => storeChat(chat), [chat]);

    const sendChat = async () => {
        const text = aiPrompt.trim();
        if (!text || aiBusy) return;
        const next: AiChatMessage[] = [...chat, { role: 'user', text }];
        setChat(next);
        setAiPrompt('');
        setAiBusy(true);
        setAiError(null);
        try {
            const letters = panelLetters(currentPanels);
            const context = {
                style: params?.style,
                length: params?.length,
                width: params?.width,
                depth: params?.depth,
                thickness: params?.thickness,
                panels: currentPanels.filter((p) => letters.has(p.id)).map((p) => `${letters.get(p.id)}: ${p.name}`),
            };
            const { reply, params: aiParams, colors } = await chatDieline(next.slice(-20), context);
            setChat((c) => [...c, { role: 'assistant', text: reply }]);
            if (aiParams) setSource({ kind: 'parametric', params: aiParams });
            // Apply panel colours: match the AI's "panel" (a letter or a name) to a real panel id.
            for (const { panel, color } of colors ?? []) {
                const q = panel.trim().toLowerCase();
                const letterToken = q.match(/\b([a-z]\d?)\b/)?.[1];
                const target = currentPanels.find((p) => {
                    const letter = (letters.get(p.id) ?? '').toLowerCase();
                    return p.name.toLowerCase() === q || letter === q || (letterToken && letter === letterToken) || q.includes(p.name.toLowerCase());
                });
                // The AI colours the printed outside, regardless of which side the editor is showing.
                if (target) setFaceColor(target.id, color === 'none' ? null : color, 'outside');
            }
        } catch (e) {
            setAiError((e as Error).message || 'Could not reach the AI assistant.');
        } finally {
            setAiBusy(false);
        }
    };

    /** Starts a fresh conversation: clears the thread (and its stored copy), the draft and any error. */
    const newChat = () => {
        setChat([]);
        setAiPrompt('');
        setAiError(null);
    };

    const onUploadDieline = async (file: File | undefined) => {
        if (!file) return;
        setDielineError(null);
        try {
            const parsed = await parseUploadedDielineFile(file);
            setSource({ kind: 'uploaded-dieline', ...parsed });
            setLineTaggingMode(true);
        } catch (e) {
            setDielineError((e as Error).message || 'Could not parse dieline file.');
        } finally {
            if (dielineInputRef.current) dielineInputRef.current.value = '';
        }
    };

    const onUploadGlb = async (file: File | undefined) => {
        if (!file) return;
        setDielineError(null);
        setCustomBusy('glb');
        try {
            await uploadAndActivateGlb(file);
        } catch (e) {
            setDielineError((e as Error).message || 'Could not load 3D GLB model.');
        } finally {
            setCustomBusy(null);
            if (glbInputRef.current) glbInputRef.current.value = '';
        }
    };

    const onUploadPhoto = async (file: File | undefined) => {
        if (!file) return;
        setDielineError(null);
        setCustomBusy('photo');
        try {
            await uploadAndActivatePhotoMockup(file);
        } catch (e) {
            setDielineError((e as Error).message || 'Could not upload mockup photo.');
        } finally {
            setCustomBusy(null);
            if (photoInputRef.current) photoInputRef.current.value = '';
        }
    };

    // Previews of every style from its default size (cheap: a few ms for all of them).
    const previews = useMemo(() => {
        const map = new Map<number, DielineResult>();
        for (const p of products) {
            if (!isStyleSupported(p.default_params.style)) continue;
            try {
                map.set(p.id, generateDieline(p.default_params));
            } catch {
                // An invalid seeded size just shows no preview.
            }
        }
        return map;
    }, [products]);
    const matched = matchProduct(products, params);

    return (
        <div className="flex flex-col gap-7">
            <section>
                <SectionTitle
                    aside={
                        <button
                            type="button"
                            onClick={newChat}
                            disabled={aiBusy || (chat.length === 0 && !aiPrompt)}
                            title="Start a new conversation"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-violet-300 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <Plus className="size-3" /> New chat
                        </button>
                    }
                >
                    <span className="flex items-center gap-1.5">
                        <Sparkles className="size-3.5 text-violet-500" /> AI assistant
                    </span>
                </SectionTitle>
                <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-2.5">
                    {chat.length > 0 && (
                        <div className="flex max-h-56 flex-col gap-2 overflow-y-auto pr-1">
                            {chat.map((m, i) => (
                                <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                                    <div
                                        className={cn(
                                            'max-w-[85%] rounded-2xl px-3 py-1.5 text-xs leading-snug',
                                            m.role === 'user' ? 'bg-violet-600 text-white' : 'bg-white text-slate-700 shadow-sm',
                                        )}
                                    >
                                        {m.text}
                                    </div>
                                </div>
                            ))}
                            {aiBusy && (
                                <div className="flex justify-start">
                                    <div className="flex items-center gap-1.5 rounded-2xl bg-white px-3 py-1.5 text-xs text-slate-400 shadow-sm">
                                        <Loader2 className="size-3.5 animate-spin" /> Thinking…
                                    </div>
                                </div>
                            )}
                            <div ref={chatEndRef} />
                        </div>
                    )}
                    {chat.length === 0 && (
                        <div className="flex flex-col items-center gap-1.5 px-1 py-3 text-center">
                            <span className="flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-violet-500 shadow-sm">
                                <Box className="size-5" />
                            </span>
                            <p className="text-xs font-semibold text-slate-700">Describe your box</p>
                        </div>
                    )}
                    <div className="flex items-end gap-1.5">
                        <textarea
                            value={aiPrompt}
                            onChange={(e) => setAiPrompt(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    void sendChat();
                                }
                            }}
                            rows={1}
                            placeholder={chat.length ? 'Refine it… (e.g. make it taller)' : 'Describe your box…'}
                            className="min-h-[38px] flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-sm outline-none placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-200"
                        />
                        <button
                            type="button"
                            onClick={() => void sendChat()}
                            disabled={aiBusy || aiPrompt.trim().length < 2}
                            className="inline-flex size-[38px] shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                            aria-label="Send"
                        >
                            {aiBusy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                        </button>
                    </div>
                    {aiError && <p className="px-1 text-[11px] text-red-500">{aiError}</p>}
                </div>
            </section>
            <section>
                <SectionTitle aside={<span className="text-[11px] text-slate-400">{previews.size} ready</span>}>Box style</SectionTitle>
                <div className="grid grid-cols-2 gap-2.5">
                    {products.map((product) => {
                        const active = source.kind === 'parametric' && matched?.id === product.id;
                        const preview = previews.get(product.id);
                        return (
                            <button
                                key={product.id}
                                type="button"
                                onClick={() => onPickProduct(product)}
                                className={cn(
                                    'group relative flex flex-col overflow-hidden rounded-2xl border text-left transition',
                                    active
                                        ? 'border-violet-500 bg-violet-50/60 shadow-[0_0_0_3px_rgba(139,92,246,0.15)]'
                                        : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md hover:shadow-slate-200/80',
                                )}
                            >
                                <div className={cn('flex h-[74px] items-center justify-center p-2', active ? 'bg-violet-100/50' : 'bg-slate-50')}>
                                    {preview ? (
                                        <MiniDieline result={preview} active={active} />
                                    ) : (
                                        <span className="flex flex-col items-center gap-1 text-slate-300">
                                            <Clock3 className="size-5" />
                                        </span>
                                    )}
                                </div>
                                <div className="px-2.5 py-2">
                                    <div className={cn('truncate text-xs font-semibold', active ? 'text-violet-900' : 'text-slate-800')}>
                                        {product.name}
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500 capitalize">
                                        {product.construction}
                                        {!preview && (
                                            <span className="rounded-full bg-slate-100 px-1.5 py-px text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                                Soon
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </section>

            <section>
                <SectionTitle>Custom upload (Dieline / 3D / Photo)</SectionTitle>
                <input
                    ref={dielineInputRef}
                    type="file"
                    accept=".svg,.dxf,image/svg+xml"
                    className="hidden"
                    onChange={(e) => void onUploadDieline(e.target.files?.[0])}
                />
                <input
                    ref={glbInputRef}
                    type="file"
                    accept=".glb,model/gltf-binary"
                    className="hidden"
                    onChange={(e) => void onUploadGlb(e.target.files?.[0])}
                />
                <input
                    ref={photoInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => void onUploadPhoto(e.target.files?.[0])}
                />
                <div className="flex flex-col gap-2">
                    <button
                        type="button"
                        onClick={() => dielineInputRef.current?.click()}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-violet-400 hover:bg-violet-50/50 hover:text-violet-700"
                    >
                        <Upload className="size-3.5" />
                        Upload custom dieline (SVG / DXF)
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            disabled={customBusy !== null}
                            onClick={() => glbInputRef.current?.click()}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition hover:border-violet-400 hover:bg-violet-50/50 hover:text-violet-700 disabled:opacity-60"
                        >
                            {customBusy === 'glb' ? <Loader2 className="size-3.5 animate-spin" /> : <Box className="size-3.5" />}
                            {customBusy === 'glb' ? 'Validating…' : '3D GLB'}
                        </button>
                        <button
                            type="button"
                            disabled={customBusy !== null}
                            onClick={() => photoInputRef.current?.click()}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition hover:border-violet-400 hover:bg-violet-50/50 hover:text-violet-700 disabled:opacity-60"
                        >
                            {customBusy === 'photo' ? <Loader2 className="size-3.5 animate-spin" /> : <ImageIcon className="size-3.5" />}
                            {customBusy === 'photo' ? 'Uploading…' : 'Photo mockup'}
                        </button>
                    </div>
                </div>
                {dielineError && <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">{dielineError}</p>}
                {source.kind === 'uploaded-dieline' && <UploadedSize />}
                {source.kind === 'uploaded-dieline' && (
                    <div className="mt-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">Line tagging</span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                                {(source.lines ?? []).filter((l) => l.tag === 'cut').length} cut ·{' '}
                                {(source.lines ?? []).filter((l) => l.tag === 'fold').length} fold
                            </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                            Enable tagging, then click any line on the canvas to switch it between Cut (solid) and Fold (dashed).
                        </p>
                        <button
                            type="button"
                            aria-pressed={lineTaggingMode}
                            onClick={() => setLineTaggingMode(!lineTaggingMode)}
                            className={cn(
                                'mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
                                lineTaggingMode
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                            )}
                        >
                            <Scissors className="size-3.5" />
                            {lineTaggingMode ? 'Tagging active (click lines)' : 'Tag cut / fold lines'}
                        </button>
                    </div>
                )}
            </section>
        </div>
    );
}

/** A row of buttons picking one value (same look as the mm / in switch). */
function Segmented<T extends string | number>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: T;
    options: { value: T; label: string }[];
    onChange: (v: T) => void;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-slate-500">{label}</span>
            <div className="flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold" role="radiogroup" aria-label={label}>
                {options.map((o) => (
                    <button
                        key={String(o.value)}
                        type="button"
                        role="radio"
                        aria-checked={value === o.value}
                        onClick={() => onChange(o.value)}
                        className={cn(
                            'flex-1 rounded-lg px-2 py-1.5 transition',
                            value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
                        )}
                    >
                        {o.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
            <span>
                <span className="block text-xs font-semibold text-slate-800">{label}</span>
                <span className="block text-[11px] text-slate-500">{hint}</span>
            </span>
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-violet-600" />
        </label>
    );
}

/** Variations the current style supports (lib/dieline STYLE_OPTIONS): bottom, window, hang tab, … */
function StyleOptions({ params }: { params: BoxParams }) {
    const updateParams = useEditorStore((s) => s.updateParams);
    const keys = styleOptions(params.style);
    if (!keys.length) return null;
    const defaults = optionDefaults(params.style);
    const o = params.options ?? {};
    const set = (patch: Partial<BoxOptions>) => updateParams({ options: { ...o, ...patch } });
    const holes = o.holes ?? defaults.holes;

    return (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="text-[11px] font-bold tracking-[0.08em] text-slate-400 uppercase">Style options</div>
            {keys.includes('bottom') && (
                <Segmented
                    label="Bottom"
                    value={o.bottom ?? defaults.bottom}
                    options={[
                        { value: 'tuck', label: 'Tuck' },
                        { value: 'snap-lock', label: 'Snap lock' },
                        { value: 'auto-lock', label: 'Auto lock' },
                    ]}
                    onChange={(bottom) => set({ bottom })}
                />
            )}
            {keys.includes('sides') && (
                <Segmented
                    label="Shape"
                    value={o.sides ?? defaults.sides}
                    options={[
                        { value: 6, label: 'Hexagon' },
                        { value: 8, label: 'Octagon' },
                    ]}
                    onChange={(sides) => set({ sides })}
                />
            )}
            {keys.includes('flaps') && (
                <Segmented
                    label="Flaps"
                    value={o.flaps ?? defaults.flaps}
                    options={[
                        { value: 'rsc', label: 'Meet (RSC)' },
                        { value: 'fol', label: 'Overlap' },
                        { value: 'hsc', label: 'Open top' },
                    ]}
                    onChange={(flaps) => set({ flaps })}
                />
            )}
            {keys.includes('holes') && (
                <>
                    <div className="grid grid-cols-2 gap-2.5">
                        <DimensionInput
                            label="Rows"
                            value={holes.rows}
                            unit=""
                            min={1}
                            step={1}
                            onCommit={(rows) => set({ holes: { ...holes, rows: Math.max(1, Math.min(12, Math.round(rows))) } })}
                        />
                        <DimensionInput
                            label="Columns"
                            value={holes.cols}
                            unit=""
                            min={1}
                            step={1}
                            onCommit={(cols) => set({ holes: { ...holes, cols: Math.max(1, Math.min(12, Math.round(cols))) } })}
                        />
                    </div>
                    <Segmented
                        label="Hole shape"
                        value={holes.shape}
                        options={[
                            { value: 'round', label: 'Round' },
                            { value: 'square', label: 'Square' },
                        ]}
                        onChange={(shape) => set({ holes: { ...holes, shape } })}
                    />
                </>
            )}
            {keys.includes('window') && (
                <Toggle label="Window" hint="Cut-out to show the product" checked={!!o.window} onChange={(window) => set({ window })} />
            )}
            {keys.includes('hangTab') && (
                <Toggle label="Hang tab" hint="Euro slot for retail pegs" checked={!!o.hangTab} onChange={(hangTab) => set({ hangTab })} />
            )}
        </div>
    );
}

/** Inside dimensions, units, board thickness and board material controls (Basics sidebar tab). */
export function BoxBasics({ params, errors }: Pick<Props, 'params' | 'errors'>) {
    const updateParams = useEditorStore((s) => s.updateParams);
    const source = useEditorStore((s) => s.design.source);

    const switchUnit = (unit: 'mm' | 'in') => {
        if (!params || params.unit === unit) return;
        const convert = (v: number) => round(fromMm(toMm(v, params.unit), unit), unit === 'in' ? 3 : 1);
        updateParams({
            unit,
            length: convert(params.length),
            width: convert(params.width),
            depth: convert(params.depth),
            thickness: convert(params.thickness),
        });
    };

    return (
        <div className="flex flex-col gap-7">
            {params ? (
                <section>
                    <SectionTitle
                        aside={
                            <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                                {(['mm', 'in'] as const).map((u) => (
                                    <button
                                        key={u}
                                        type="button"
                                        onClick={() => switchUnit(u)}
                                        className={cn(
                                            'rounded-md px-2.5 py-0.5 transition',
                                            params.unit === u ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
                                        )}
                                    >
                                        {u}
                                    </button>
                                ))}
                            </div>
                        }
                    >
                        Inside size
                    </SectionTitle>
                    <div className="grid grid-cols-2 gap-2.5">
                        {FIELDS.map((f) => (
                            <DimensionInput
                                key={f.key}
                                label={f.label}
                                short={f.short}
                                value={params[f.key]}
                                unit={params.unit}
                                min={minForUnit(f.minMm, params.unit)}
                                step={params.unit === 'in' ? f.stepIn : f.stepMm}
                                onCommit={(v) => updateParams({ [f.key]: v })}
                            />
                        ))}
                    </div>
                    {source.kind === 'parametric' && <StyleOptions params={params} />}
                    {params.construction === 'rigid' && (
                        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                            <div className="mb-2.5 text-[11px] font-bold tracking-[0.08em] text-slate-400 uppercase">Rigid construction</div>
                            <div className="grid grid-cols-2 gap-2.5">
                                {RIGID_FIELDS.map((f) => (
                                    <DimensionInput
                                        key={f.key}
                                        label={f.label}
                                        value={Number(params.rigid?.[f.key] ?? f.fallback(params))}
                                        unit={params.unit}
                                        min={minForUnit(f.minMm, params.unit)}
                                        step={params.unit === 'in' ? f.stepIn : f.stepMm}
                                        onCommit={(v) =>
                                            updateParams({
                                                rigid: { boardThickness: params.thickness, turnIn: 18, ...params.rigid, [f.key]: v },
                                            })
                                        }
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                    {errors.length > 0 && (
                        <ul className="mt-3 space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                            {errors.map((e) => (
                                <li key={e}>{e}</li>
                            ))}
                        </ul>
                    )}
                </section>
            ) : (
                source.kind === 'uploaded-dieline' && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
                        Custom uploaded dieline active. Scale its size in the <span className="font-semibold text-slate-800">Box</span> tab, or choose
                        its board material below.
                    </div>
                )
            )}

            <MaterialPicker params={params} />
        </div>
    );
}
