import {
    clearAiChatThreads,
    createAiThreadId,
    deleteAiChatThread,
    loadAiChatState,
    saveActiveAiChatId,
    threadTitleFromMessages,
    upsertAiChatThread,
    type AiChatThread,
} from '@/lib/aiChatHistory';
import { chatDieline, type AiChatMessage } from '@/lib/api';
import { convertFlaps, generateDieline, newBoxParams, panelLetters } from '@/lib/dieline/carry-handle-v3';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { ArrowLeft, Bot, ChevronDown, History, Lightbulb, Loader2, MessageSquare, SendHorizontal, Sparkles, SquarePen, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

/** Id of the assistant's text box, so other parts of the editor can focus it ("Try AI Design Assistant"). */
export const AI_INPUT_ID = 'ai-assistant-input';

/** Example requests shown in an empty conversation; clicking one fills the text box (it is not sent). */
const SUGGESTIONS = [
    'Design a 250 × 180 × 80 mm mailer box with a hinged tuck-in lid, white exterior, forest-green interior, and space for my logo.',
];

function BoxWelcomeIllustration() {
    return (
        <svg viewBox="0 0 240 240" role="img" aria-label="Premium packaging box with sparkles" className="block h-auto w-full overflow-visible">
            <defs>
                <linearGradient id="ai-box-top" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
                <linearGradient id="ai-box-left" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#a7f3d0" />
                    <stop offset="100%" stopColor="#6ee7b7" />
                </linearGradient>
                <linearGradient id="ai-box-right" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#6ee7b7" />
                    <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
                <filter id="box-shadow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="4"/>
                    <feOffset dx="0" dy="8" result="offsetblur"/>
                    <feComponentTransfer>
                        <feFuncA type="linear" slope="0.2"/>
                    </feComponentTransfer>
                    <feMerge>
                        <feMergeNode/>
                        <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                </filter>
                <linearGradient id="ribbon-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="50%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
            </defs>
            
            {/* Soft background glow */}
            <circle cx="120" cy="120" r="85" fill="#d1fae5" opacity="0.25" />
            
            {/* Ground shadow */}
            <ellipse cx="120" cy="200" rx="55" ry="10" fill="#047857" opacity="0.15" />
            
            {/* Premium 3D Box with shadow filter */}
            <g filter="url(#box-shadow)">
                {/* Left face */}
                <path d="M60 100 L60 165 L120 190 L120 125 Z" 
                      fill="url(#ai-box-left)" 
                      stroke="#059669" 
                      strokeWidth="2" 
                      strokeLinejoin="round"/>
                
                {/* Right face */}
                <path d="M120 125 L120 190 L180 165 L180 100 Z" 
                      fill="url(#ai-box-right)" 
                      stroke="#047857" 
                      strokeWidth="2" 
                      strokeLinejoin="round"/>
                
                {/* Top face */}
                <path d="M120 60 L180 85 L120 110 L60 85 Z" 
                      fill="url(#ai-box-top)" 
                      stroke="#059669" 
                      strokeWidth="2" 
                      strokeLinejoin="round"/>
                
                {/* Ribbon/band across box */}
                <path d="M60 100 L120 125 L180 100 L180 110 L120 135 L60 110 Z" 
                      fill="url(#ribbon-grad)" 
                      opacity="0.6"/>
                
                {/* Vertical ribbon */}
                <path d="M120 60 L120 190" 
                      stroke="#10b981" 
                      strokeWidth="4" 
                      opacity="0.5"/>
            </g>
            
            {/* Highlight accents */}
            <path d="M120 60 L120 110" stroke="#d1fae5" strokeWidth="1.5" opacity="0.8"/>
            <path d="M120 60 L180 85" stroke="#d1fae5" strokeWidth="1.5" opacity="0.5"/>
            <path d="M65 103 L65 158" stroke="#d1fae5" strokeWidth="1.5" opacity="0.6"/>
            
            {/* Premium sparkles */}
            <g fill="#10b981">
                {/* Large 4-point sparkle - top left */}
                <path d="M40 60 L43 70 L53 73 L43 76 L40 86 L37 76 L27 73 L37 70 Z" opacity="0.9"/>
                
                {/* Large sparkle - upper right */}
                <path d="M210 110 L213 120 L223 123 L213 126 L210 136 L207 126 L197 123 L207 120 Z" opacity="0.8"/>

                {/* Small left-side accents */}
                <path d="M20 124 L22.5 131.5 L30 134 L22.5 136.5 L20 144 L17.5 136.5 L10 134 L17.5 131.5 Z" opacity="0.7" fill="#34d399"/>
                <path d="M42 147 L44 152 L49 154 L44 156 L42 161 L40 156 L35 154 L40 152 Z" opacity="0.65" fill="#34d399"/>
                
                {/* Small accent sparkle - top */}
                <path d="M120 31 L122 37 L128 39 L122 41 L120 47 L118 41 L112 39 L118 37 Z" opacity="0.8" fill="#34d399"/>
            </g>
        </svg>
    );
}

function AiDesignerWelcome({ onUseExample }: { onUseExample: (prompt: string) => void }) {
    return (
        <div className="my-auto w-full py-3">
            <h3 className="text-[16px] font-bold leading-tight tracking-tight text-slate-900 text-center mb-3">
                What Would You Like to Create?
            </h3>
            <div className="flex items-center gap-3">
                <div className="flex w-28 shrink-0 items-center justify-center self-center" aria-hidden="true">
                    <BoxWelcomeIllustration />
                </div>
                <p className="flex-1 self-center text-[13px] leading-relaxed text-slate-600">
                    Describe your packaging idea, select your box style and dimensions, and let AI generate your box.
                </p>
            </div>
            <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50/70 p-3 text-left">
                <p className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-brand-800">
                    <Lightbulb className="size-4 text-brand-600" /> Try an example:
                </p>
                {SUGGESTIONS.map((suggestion) => (
                    <button
                        key={suggestion}
                        type="button"
                        onClick={() => onUseExample(suggestion)}
                        className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 text-left text-[13px] leading-relaxed text-slate-700 shadow-xs transition hover:border-brand-400 hover:text-brand-900 hover:shadow-sm"
                    >
                        {suggestion}
                    </button>
                ))}
            </div>
        </div>
    );
}

function formatThreadTime(iso: string): string {
    try {
        const d = new Date(iso);
        const now = new Date();
        const sameDay = d.toDateString() === now.toDateString();
        return sameDay
            ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
        return '';
    }
}

/**
 * AI assistant docked at the bottom of the tool panel: the customer describes or refines the box
 * and the reply's size / style and panel colours are applied to the design.
 */
export default function AiAssistant({ params, embedded = false }: { params: BoxParams | null; embedded?: boolean }) {
    const source = useEditorStore((s) => s.design.source);
    const setSource = useEditorStore((s) => s.setSource);
    const setFaceColor = useEditorStore((s) => s.setFaceColor);
    const [{ threads: initialThreads, activeId: initialActiveId }] = useState(() => loadAiChatState());
    const [threads, setThreads] = useState<AiChatThread[]>(initialThreads);
    const [activeThreadId, setActiveThreadId] = useState<string | null>(initialActiveId);
    const [chat, setChat] = useState<AiChatMessage[]>(() => {
        if (!initialActiveId) return [];
        return initialThreads.find((t) => t.id === initialActiveId)?.messages ?? [];
    });
    const [showHistory, setShowHistory] = useState(false);
    const [prompt, setPrompt] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    /** Collapsed: a single input card. Open: the conversation slides up above the input. */
    const [open, setOpen] = useState(false);
    const chatEndRef = useRef<HTMLDivElement>(null);

    const openAssistant = () => {
        setOpen(true);
        document.getElementById(AI_INPUT_ID)?.focus();
    };

    // Current dieline panels, so the AI can target them by name and we can colour them.
    const currentPanels = useMemo(() => {
        if (source.kind !== 'parametric') return [];
        try {
            return generateDieline(source.params).panels;
        } catch {
            return [];
        }
    }, [source]);

    useEffect(() => {
        if (open && !showHistory) chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [chat, busy, open, showHistory]);

    useEffect(() => {
        saveActiveAiChatId(activeThreadId);
    }, [activeThreadId]);

    const persistThread = (threadId: string, messages: AiChatMessage[], withSnapshot = false) => {
        if (!messages.length) return;
        const latestDesign = useEditorStore.getState().design;
        const existing = threads.find((t) => t.id === threadId);
        const nextThread: AiChatThread = {
            id: threadId,
            title: existing?.title || threadTitleFromMessages(messages),
            messages,
            updatedAt: new Date().toISOString(),
            snapshot: withSnapshot ? { source: latestDesign.source, faceColors: latestDesign.faceColors } : existing?.snapshot,
        };
        setThreads((prev) => upsertAiChatThread(prev, nextThread));
    };

    const send = async () => {
        const text = prompt.trim();
        if (text.length < 2 || busy) return;
        const threadId = activeThreadId ?? createAiThreadId();
        if (!activeThreadId) setActiveThreadId(threadId);
        const next: AiChatMessage[] = [...chat, { role: 'user', text }];
        setChat(next);
        setShowHistory(false);
        setPrompt('');
        setBusy(true);
        setError(null);
        setOpen(true);
        persistThread(threadId, next);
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
            const fullThread: AiChatMessage[] = [...next, { role: 'assistant', text: reply }];
            setChat(fullThread);
            if (aiParams) {
                // The same box with another size keeps the flaps the customer set (the AI answers in mm).
                const flaps = params?.style === aiParams.style && params.flapSizes ? convertFlaps(params.flapSizes, params.unit, aiParams.unit) : undefined;
                setSource({ kind: 'parametric', params: params?.style === aiParams.style ? { ...aiParams, ...(flaps ? { flapSizes: flaps } : {}) } : newBoxParams(aiParams) });
            }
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
            persistThread(threadId, fullThread, true);
        } catch (e) {
            setError((e as Error).message || 'Could not reach the AI assistant.');
        } finally {
            setBusy(false);
        }
    };

    /** Starts a fresh conversation while keeping previous chats in cached history. */
    const newChat = () => {
        setActiveThreadId(null);
        setChat([]);
        setShowHistory(false);
        setPrompt('');
        setError(null);
    };

    const openThread = (thread: AiChatThread) => {
        setActiveThreadId(thread.id);
        setChat(thread.messages);
        setShowHistory(false);
        setError(null);
        if (thread.snapshot) {
            useEditorStore.setState((state) => ({
                design: {
                    ...state.design,
                    source: thread.snapshot!.source,
                    faceColors: thread.snapshot!.faceColors ?? {},
                },
            }));
        }
    };

    const removeThread = (id: string) => {
        setThreads((prev) => deleteAiChatThread(prev, id));
        if (activeThreadId === id) {
            setActiveThreadId(null);
            setChat([]);
        }
    };

    const clearHistory = () => {
        clearAiChatThreads();
        setThreads([]);
        setActiveThreadId(null);
        setChat([]);
        setShowHistory(false);
    };

    const hasThread = chat.length > 0 || busy;

    const historyView = () => (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5">
            <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Saved chats ({threads.length})</span>
                {threads.length > 0 && (
                    <button
                        type="button"
                        onClick={clearHistory}
                        className="text-xs font-medium text-rose-600 transition hover:text-rose-700"
                    >
                        Clear all
                    </button>
                )}
            </div>
            {threads.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center text-center text-slate-400">
                    <History className="mb-2 size-6 opacity-50" />
                    <p className="text-xs font-medium text-slate-600">No chat history yet</p>
                </div>
            ) : (
                threads.map((t) => {
                    const active = t.id === activeThreadId;
                    return (
                        <div
                            key={t.id}
                            className={cn(
                                'group flex items-center gap-2 rounded-xl border px-2.5 py-2 transition',
                                active
                                    ? 'border-brand-300 bg-brand-50/70'
                                    : 'border-slate-200/80 bg-white hover:border-brand-200 hover:bg-brand-50/30',
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => openThread(t)}
                                className="flex min-w-0 flex-1 items-start gap-2 text-left"
                            >
                                <MessageSquare className={cn('mt-0.5 size-3.5 shrink-0', active ? 'text-brand-700' : 'text-slate-400')} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-xs font-medium text-slate-800">{t.title}</span>
                                    <span className="block text-[11px] text-slate-400">
                                        {t.messages.length} msg{t.messages.length === 1 ? '' : 's'} · {formatThreadTime(t.updatedAt)}
                                    </span>
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => removeThread(t.id)}
                                aria-label={`Delete ${t.title}`}
                                title="Delete chat"
                                className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-70 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                            >
                                <Trash2 className="size-3.5" />
                            </button>
                        </div>
                    );
                })
            )}
        </div>
    );

    if (embedded) {
        return (
            <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-b from-brand-50/35 to-white">
                <div className="flex items-center justify-between gap-1.5 border-b border-slate-100 px-3 py-2">
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[13px] font-bold whitespace-nowrap text-brand-700 ring-1 ring-brand-200/70">
                        <Sparkles className="size-3.5 shrink-0" />
                        AI Studio · Beta
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                        <button
                            type="button"
                            onClick={() => setShowHistory((v) => !v)}
                            aria-pressed={showHistory}
                            aria-label="Chat history"
                            title="Chat history"
                            className={cn(
                                'inline-flex shrink-0 items-center justify-center rounded-lg px-2 py-1 transition',
                                showHistory ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:bg-slate-100 hover:text-brand-700',
                            )}
                        >
                            <History className="size-4 shrink-0" />
                        </button>
                        <button
                            type="button"
                            onClick={newChat}
                            disabled={busy || (!chat.length && !showHistory)}
                            aria-label="New chat"
                            title="New chat"
                            className="inline-flex shrink-0 items-center justify-center rounded-lg px-2 py-1 text-slate-500 transition hover:bg-slate-100 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                            <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                        </button>
                    </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-3 [scrollbar-width:thin]">
                    {showHistory ? (
                        historyView()
                    ) : (
                        <>
                            {!hasThread && (
                        <AiDesignerWelcome
                            onUseExample={(example) => {
                                setPrompt(example);
                                document.getElementById(AI_INPUT_ID)?.focus();
                            }}
                        />
                    )}
                    {chat.map((m, i) => (
                        <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                            <div
                                className={cn(
                                    'max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed',
                                    m.role === 'user'
                                        ? 'bg-brand-700 text-white shadow-sm'
                                        : 'bg-white text-slate-700 shadow-sm ring-1 ring-slate-200/70',
                                )}
                            >
                                {m.text}
                            </div>
                        </div>
                    ))}
                    {busy && (
                        <div className="flex justify-start">
                            <div className="flex items-center gap-1.5 rounded-2xl bg-white px-3 py-2 text-xs text-slate-400 shadow-sm ring-1 ring-slate-200/70">
                                <Loader2 className="size-3.5 animate-spin" /> Thinking…
                            </div>
                        </div>
                    )}
                    <div ref={chatEndRef} />
                        </>
                    )}
                </div>

                <div className="border-t border-slate-100 bg-white p-3">
                    {error && <p className="mb-2 px-1 text-xs text-red-500">{error}</p>}
                    <div className="flex items-end gap-2 rounded-2xl border border-brand-200/80 bg-brand-50/30 p-2 focus-within:border-brand-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-100">
                        <textarea
                            id={AI_INPUT_ID}
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    void send();
                                }
                            }}
                            rows={1}
                            placeholder={chat.length ? 'Refine it… (e.g. taller)' : 'Describe your box…'}
                            className="block [field-sizing:content] max-h-24 min-h-8 w-full resize-none overflow-y-auto bg-transparent px-1.5 py-1 text-xs leading-5 text-slate-700 outline-none [scrollbar-width:none] placeholder:text-slate-400"
                        />
                        <button
                            type="button"
                            onClick={() => void send()}
                            disabled={busy || prompt.trim().length < 2}
                            aria-label="Send to AI assistant"
                            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-sm shadow-brand-700/25 transition hover:from-brand-700 hover:to-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:bg-none disabled:text-slate-400 disabled:shadow-none"
                        >
                            {busy ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div
            className="mx-3 mt-2 mb-4 shrink-0"
            onKeyDown={(e) => {
                if (e.key === 'Escape' && open) {
                    e.stopPropagation();
                    setOpen(false);
                }
            }}
        >
            <div
                className={cn(
                    'overflow-hidden rounded-2xl border border-brand-100 shadow-xl shadow-brand-900/[0.08] transition-[border-color,box-shadow] focus-within:border-brand-300 focus-within:ring-4 focus-within:ring-brand-100',
                    open ? 'bg-white' : 'bg-gradient-to-br from-white to-brand-50/70',
                )}
            >
                {/* Conversation: slides up above the input when the assistant is opened. */}
                <div className={cn('grid transition-[grid-template-rows] duration-300 ease-out', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                    <div className="min-h-0 overflow-hidden" inert={!open}>
                        <div className="flex items-center gap-2.5 border-b border-brand-100 bg-gradient-to-br from-brand-50 via-white to-brand-50/70 py-2.5 pr-2 pl-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-md shadow-brand-700/25">
                                <Bot className="size-5" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5 text-sm font-bold whitespace-nowrap text-slate-900">
                                    AI Designer
                                    <span className="rounded-full bg-brand-100 px-1.5 py-px text-[10px] font-semibold text-brand-700">Beta</span>
                                </span>
                                <span className="block truncate text-xs text-slate-600">Describe a box and refine it with AI</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => setShowHistory((v) => !v)}
                                aria-pressed={showHistory}
                                aria-label="Chat history"
                                title="Chat history"
                                className={cn(
                                    'inline-flex size-8 shrink-0 items-center justify-center rounded-lg transition',
                                    showHistory
                                        ? 'bg-white text-brand-700 shadow-sm'
                                        : 'text-slate-500 hover:bg-white hover:text-brand-700 hover:shadow-sm',
                                )}
                            >
                                {showHistory ? <ArrowLeft className="size-4" /> : <History className="size-4" />}
                            </button>
                            <button
                                type="button"
                                onClick={newChat}
                                disabled={busy || (!chat.length && !showHistory)}
                                aria-label="New chat"
                                title="New chat"
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-brand-700 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:shadow-none"
                            >
                                <SquarePen className="size-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Minimise AI assistant"
                                title="Minimise"
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-brand-700 hover:shadow-sm"
                            >
                                <ChevronDown className="size-4" />
                            </button>
                        </div>
                        <div className="flex h-64 flex-col gap-2 overflow-y-auto bg-gradient-to-b from-brand-50/40 to-white px-3 py-3">
                            {showHistory ? (
                                historyView()
                            ) : (
                                <>
                                    {!hasThread && (
                                <AiDesignerWelcome
                                    onUseExample={(example) => {
                                        setPrompt(example);
                                        document.getElementById(AI_INPUT_ID)?.focus();
                                    }}
                                />
                            )}
                            {chat.map((m, i) => (
                                <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                                    <div
                                        className={cn(
                                            'max-w-[85%] rounded-2xl px-3 py-1.5 text-xs leading-snug',
                                            m.role === 'user'
                                                ? 'bg-brand-700 text-white'
                                                : 'bg-white text-slate-700 shadow-sm ring-1 ring-slate-100',
                                        )}
                                    >
                                        {m.text}
                                    </div>
                                </div>
                            ))}
                            {busy && (
                                <div className="flex justify-start">
                                    <div className="flex items-center gap-1.5 rounded-2xl bg-white px-3 py-1.5 text-xs text-slate-400 shadow-sm ring-1 ring-slate-100">
                                        <Loader2 className="size-3.5 animate-spin" /> Thinking…
                                    </div>
                                </div>
                            )}
                            <div ref={chatEndRef} />
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Input row: clicking anywhere on the collapsed card opens the assistant. */}
                <div
                    className={cn('flex items-end gap-2.5 p-3', open ? 'border-t border-brand-100' : 'cursor-text')}
                    onClick={() => !open && openAssistant()}
                >
                    {!open && (
                        <span className="flex size-11 shrink-0 items-center justify-center self-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-md shadow-brand-700/25">
                            <Bot className="size-6" />
                        </span>
                    )}
                    <div className="min-w-0 flex-1">
                        <label htmlFor={AI_INPUT_ID} className={cn('flex items-center gap-1.5 text-sm font-bold text-slate-900', open && 'sr-only')}>
                            AI Designer
                            <span className="rounded-full bg-brand-100 px-1.5 py-px text-[10px] font-semibold text-brand-700">Beta</span>
                        </label>
                        <textarea
                            id={AI_INPUT_ID}
                            value={prompt}
                            onFocus={() => setOpen(true)}
                            onChange={(e) => setPrompt(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    void send();
                                }
                            }}
                            rows={1}
                            placeholder={chat.length ? 'Refine it… (e.g. taller)' : open ? 'Describe your box…' : 'Design your box with AI…'}
                            className={cn(
                                'block [field-sizing:content] max-h-24 w-full resize-none overflow-y-auto bg-transparent text-xs leading-5 text-slate-700 outline-none [scrollbar-width:none] placeholder:text-slate-500',
                                open ? 'min-h-10 py-2.5' : 'min-h-[20px]',
                            )}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => void send()}
                        disabled={busy || prompt.trim().length < 2}
                        aria-label="Send to AI assistant"
                        className="inline-flex size-10 shrink-0 items-center justify-center self-center rounded-full bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-md shadow-brand-700/30 transition hover:scale-105 hover:from-brand-700 hover:to-brand-800 disabled:scale-100 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:bg-none disabled:text-slate-400 disabled:shadow-none"
                    >
                        {busy ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
                    </button>
                </div>
            </div>
            {error && <p className="mt-1.5 px-1 text-xs text-red-500">{error}</p>}
        </div>
    );
}
