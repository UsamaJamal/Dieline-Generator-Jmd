import { chatDieline, type AiChatMessage } from '@/lib/api';
import { generateDieline, panelLetters } from '@/lib/dieline';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { Bot, ChevronDown, Loader2, SendHorizontal, Sparkles, SquarePen } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

/** Id of the assistant's text box, so other parts of the editor can focus it ("Try AI Design Assistant"). */
export const AI_INPUT_ID = 'ai-assistant-input';

/** The AI assistant thread survives a reload (browser storage: per browser, not per design). */
const AI_CHAT_STORAGE_KEY = 'dieline-editor:ai-chat';
/** Keeps the stored thread bounded; a request only ever sends the last 20 messages anyway. */
const AI_CHAT_STORAGE_LIMIT = 60;

/** Example requests shown in an empty conversation; clicking one fills the text box (it is not sent). */
const SUGGESTIONS = [
    'Mailer box 250 × 180 × 80 mm',
    'Wine bottle box, 90 × 90 × 330 mm',
    'Make the lid navy blue',
];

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

/**
 * AI assistant docked at the bottom of the tool panel: the customer describes or refines the box
 * and the reply's size / style and panel colours are applied to the design.
 */
export default function AiAssistant({ params }: { params: BoxParams | null }) {
    const source = useEditorStore((s) => s.design.source);
    const setSource = useEditorStore((s) => s.setSource);
    const setFaceColor = useEditorStore((s) => s.setFaceColor);
    const [chat, setChat] = useState<AiChatMessage[]>(loadStoredChat);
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
        if (open) chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [chat, busy, open]);

    // Persist every change (and remove the entry when the thread is emptied by "New chat").
    useEffect(() => storeChat(chat), [chat]);

    const send = async () => {
        const text = prompt.trim();
        if (text.length < 2 || busy) return;
        const next: AiChatMessage[] = [...chat, { role: 'user', text }];
        setChat(next);
        setPrompt('');
        setBusy(true);
        setError(null);
        setOpen(true);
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
            setError((e as Error).message || 'Could not reach the AI assistant.');
        } finally {
            setBusy(false);
        }
    };

    /** Starts a fresh conversation: clears the thread (and its stored copy), the draft and any error. */
    const newChat = () => {
        setChat([]);
        setPrompt('');
        setError(null);
    };

    const hasThread = chat.length > 0 || busy;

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
                    'overflow-hidden rounded-2xl border border-violet-100 shadow-xl shadow-violet-900/[0.08] transition-[border-color,box-shadow] focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100',
                    open ? 'bg-white' : 'bg-gradient-to-br from-white to-violet-50/70',
                )}
            >
                {/* Conversation: slides up above the input when the assistant is opened. */}
                <div className={cn('grid transition-[grid-template-rows] duration-300 ease-out', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                    <div className="min-h-0 overflow-hidden" inert={!open}>
                        <div className="flex items-center gap-2.5 border-b border-violet-100 bg-gradient-to-br from-violet-50 via-white to-indigo-50/70 py-2.5 pr-2 pl-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-500/25">
                                <Bot className="size-5" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5 text-sm font-bold whitespace-nowrap text-slate-900">
                                    AI Assistant
                                    <span className="rounded-full bg-violet-100 px-1.5 py-px text-[10px] font-semibold text-violet-700">Beta</span>
                                </span>
                                <span className="block truncate text-[11px] text-slate-500">Design your box with AI</span>
                            </span>
                            <button
                                type="button"
                                onClick={newChat}
                                disabled={busy || !chat.length}
                                aria-label="New chat"
                                title="New chat"
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-violet-700 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:shadow-none"
                            >
                                <SquarePen className="size-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Minimise AI assistant"
                                title="Minimise"
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-violet-700 hover:shadow-sm"
                            >
                                <ChevronDown className="size-4" />
                            </button>
                        </div>
                        <div className="flex h-64 flex-col gap-2 overflow-y-auto bg-gradient-to-b from-violet-50/40 to-white px-3 py-3">
                            {!hasThread && (
                                <div className="m-auto flex max-w-[17rem] flex-col items-center text-center">
                                    <span className="mb-2 flex size-10 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                                        <Sparkles className="size-5" />
                                    </span>
                                    <p className="text-sm font-semibold text-slate-800">Design your box with AI</p>
                                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                                        Describe the box in your own words. The style, size and colours are applied to your design.
                                    </p>
                                    <div className="mt-3 flex flex-col gap-1.5 self-stretch">
                                        {SUGGESTIONS.map((s) => (
                                            <button
                                                key={s}
                                                type="button"
                                                onClick={() => {
                                                    setPrompt(s);
                                                    document.getElementById(AI_INPUT_ID)?.focus();
                                                }}
                                                className="rounded-xl border border-violet-100 bg-white px-3 py-1.5 text-left text-[11px] text-slate-600 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800"
                                            >
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {chat.map((m, i) => (
                                <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                                    <div
                                        className={cn(
                                            'max-w-[85%] rounded-2xl px-3 py-1.5 text-xs leading-snug',
                                            m.role === 'user'
                                                ? 'bg-violet-600 text-white'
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
                        </div>
                    </div>
                </div>

                {/* Input row: clicking anywhere on the collapsed card opens the assistant. */}
                <div
                    className={cn('flex items-end gap-2.5 p-3', open ? 'border-t border-violet-100' : 'cursor-text')}
                    onClick={() => !open && openAssistant()}
                >
                    {!open && (
                        <span className="flex size-11 shrink-0 items-center justify-center self-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-500/25">
                            <Bot className="size-6" />
                        </span>
                    )}
                    <div className="min-w-0 flex-1">
                        <label htmlFor={AI_INPUT_ID} className={cn('flex items-center gap-1.5 text-sm font-bold text-slate-900', open && 'sr-only')}>
                            AI Assistant
                            <span className="rounded-full bg-violet-100 px-1.5 py-px text-[10px] font-semibold text-violet-700">Beta</span>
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
                        className="inline-flex size-10 shrink-0 items-center justify-center self-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-500/30 transition hover:scale-105 hover:from-violet-600 hover:to-indigo-700 disabled:scale-100 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:bg-none disabled:text-slate-400 disabled:shadow-none"
                    >
                        {busy ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
                    </button>
                </div>
            </div>
            {error && <p className="mt-1.5 px-1 text-[11px] text-red-500">{error}</p>}
        </div>
    );
}
