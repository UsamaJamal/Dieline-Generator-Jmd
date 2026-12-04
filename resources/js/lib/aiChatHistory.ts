import type { AiChatMessage } from '@/lib/api';
import type { BoxSource, Design } from '@/types/design';

export const AI_CHAT_THREADS_KEY = 'dieline-editor:ai-chat-threads';
export const AI_CHAT_ACTIVE_ID_KEY = 'dieline-editor:ai-chat-active';
export const LEGACY_AI_CHAT_KEY = 'dieline-editor:ai-chat';

export const AI_CHAT_THREAD_LIMIT = 30;
export const AI_CHAT_MESSAGE_LIMIT = 60;

export type AiChatSnapshot = {
    source: BoxSource;
    faceColors?: Design['faceColors'];
};

export type AiChatThread = {
    id: string;
    title: string;
    messages: AiChatMessage[];
    updatedAt: string;
    snapshot?: AiChatSnapshot;
};

export function createAiThreadId(): string {
    return `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function threadTitleFromMessages(messages: AiChatMessage[]): string {
    const firstUser = messages.find((m) => m.role === 'user')?.text.trim() ?? '';
    if (!firstUser) return 'Box design chat';
    return firstUser.length > 44 ? `${firstUser.slice(0, 44).trimEnd()}…` : firstUser;
}

function isValidMessages(raw: unknown): AiChatMessage[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter((m): m is AiChatMessage => {
        const msg = m as Partial<AiChatMessage> | null;
        return !!msg && typeof msg === 'object' && (msg.role === 'user' || msg.role === 'assistant') && typeof msg.text === 'string';
    });
}

function isValidThread(raw: unknown): raw is AiChatThread {
    if (!raw || typeof raw !== 'object') return false;
    const t = raw as Partial<AiChatThread>;
    return (
        typeof t.id === 'string' &&
        t.id.length > 0 &&
        typeof t.title === 'string' &&
        typeof t.updatedAt === 'string' &&
        Array.isArray(t.messages) &&
        isValidMessages(t.messages).length > 0
    );
}

export function loadAiChatState(): { threads: AiChatThread[]; activeId: string | null } {
    try {
        const rawThreads = localStorage.getItem(AI_CHAT_THREADS_KEY);
        let threads: AiChatThread[] = [];
        if (rawThreads) {
            const parsed: unknown = JSON.parse(rawThreads);
            if (Array.isArray(parsed)) {
                threads = parsed
                    .filter(isValidThread)
                    .map((t) => ({ ...t, messages: isValidMessages(t.messages).slice(-AI_CHAT_MESSAGE_LIMIT) }))
                    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                    .slice(0, AI_CHAT_THREAD_LIMIT);
            }
        } else {
            // Migrate legacy single-thread storage if present.
            const legacyRaw = localStorage.getItem(LEGACY_AI_CHAT_KEY);
            if (legacyRaw) {
                const legacyMessages = isValidMessages(JSON.parse(legacyRaw)).slice(-AI_CHAT_MESSAGE_LIMIT);
                if (legacyMessages.length > 0) {
                    const migrated: AiChatThread = {
                        id: createAiThreadId(),
                        title: threadTitleFromMessages(legacyMessages),
                        messages: legacyMessages,
                        updatedAt: new Date().toISOString(),
                    };
                    threads = [migrated];
                    saveAiChatThreads(threads);
                    saveActiveAiChatId(migrated.id);
                }
                localStorage.removeItem(LEGACY_AI_CHAT_KEY);
            }
        }

        const storedActive = localStorage.getItem(AI_CHAT_ACTIVE_ID_KEY);
        const activeId = storedActive && threads.some((t) => t.id === storedActive) ? storedActive : (threads[0]?.id ?? null);
        return { threads, activeId };
    } catch {
        return { threads: [], activeId: null };
    }
}

export function saveAiChatThreads(threads: AiChatThread[]): void {
    try {
        if (!threads.length) {
            localStorage.removeItem(AI_CHAT_THREADS_KEY);
            return;
        }
        const trimmed = threads
            .slice(0, AI_CHAT_THREAD_LIMIT)
            .map((t) => ({ ...t, messages: t.messages.slice(-AI_CHAT_MESSAGE_LIMIT) }));
        localStorage.setItem(AI_CHAT_THREADS_KEY, JSON.stringify(trimmed));
    } catch {
        // Private mode / quota exceeded: best effort.
    }
}

export function saveActiveAiChatId(id: string | null): void {
    try {
        if (!id) localStorage.removeItem(AI_CHAT_ACTIVE_ID_KEY);
        else localStorage.setItem(AI_CHAT_ACTIVE_ID_KEY, id);
    } catch {
        // Private mode / storage disabled.
    }
}

export function upsertAiChatThread(threads: AiChatThread[], nextThread: AiChatThread): AiChatThread[] {
    const normalized: AiChatThread = {
        ...nextThread,
        title: nextThread.title || threadTitleFromMessages(nextThread.messages),
        messages: nextThread.messages.slice(-AI_CHAT_MESSAGE_LIMIT),
    };
    const filtered = threads.filter((t) => t.id !== normalized.id);
    const updated = [normalized, ...filtered]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, AI_CHAT_THREAD_LIMIT);
    saveAiChatThreads(updated);
    return updated;
}

export function deleteAiChatThread(threads: AiChatThread[], id: string): AiChatThread[] {
    const updated = threads.filter((t) => t.id !== id);
    saveAiChatThreads(updated);
    return updated;
}

export function clearAiChatThreads(): void {
    saveAiChatThreads([]);
    saveActiveAiChatId(null);
}
