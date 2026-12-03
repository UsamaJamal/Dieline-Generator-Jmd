import { beforeEach, describe, expect, it } from 'vitest';
import {
    AI_CHAT_ACTIVE_ID_KEY,
    AI_CHAT_THREADS_KEY,
    LEGACY_AI_CHAT_KEY,
    clearAiChatThreads,
    deleteAiChatThread,
    loadAiChatState,
    threadTitleFromMessages,
    upsertAiChatThread,
} from './aiChatHistory';
import {
    DESIGN_HISTORY_KEY,
    clearDesignHistory,
    deleteDesignHistoryEntry,
    formatDesignSummary,
    readDesignHistory,
    upsertDesignHistory,
} from './designHistory';
import type { Design } from '@/types/design';

function createMemoryStorage(): Storage {
    const map = new Map<string, string>();
    return {
        get length() {
            return map.size;
        },
        clear: () => map.clear(),
        getItem: (k) => map.get(k) ?? null,
        key: (i) => Array.from(map.keys())[i] ?? null,
        removeItem: (k) => {
            map.delete(k);
        },
        setItem: (k, v) => {
            map.set(k, v);
        },
    };
}

const sampleDesign: Design = {
    source: {
        kind: 'parametric',
        params: {
            style: 'mailer',
            construction: 'folding',
            length: 250,
            width: 180,
            depth: 80,
            thickness: 1.5,
            unit: 'mm',
        },
    },
    material: 'kraft',
    outside: [],
    inside: [],
    faceColors: { front: '#123456' },
};

describe('cached AI chat history', () => {
    beforeEach(() => {
        Object.defineProperty(globalThis, 'localStorage', { value: createMemoryStorage(), configurable: true });
    });

    it('migrates legacy single-thread chat into threads list', () => {
        localStorage.setItem(
            LEGACY_AI_CHAT_KEY,
            JSON.stringify([
                { role: 'user', text: 'Mailer box 250 x 180 x 80 mm' },
                { role: 'assistant', text: 'Updated your box.' },
            ]),
        );

        const state = loadAiChatState();
        expect(state.threads).toHaveLength(1);
        expect(state.threads[0].title).toBe('Mailer box 250 x 180 x 80 mm');
        expect(state.activeId).toBe(state.threads[0].id);
        expect(localStorage.getItem(LEGACY_AI_CHAT_KEY)).toBeNull();
        expect(localStorage.getItem(AI_CHAT_THREADS_KEY)).not.toBeNull();
        expect(localStorage.getItem(AI_CHAT_ACTIVE_ID_KEY)).toBe(state.threads[0].id);
    });

    it('upserts, deletes, and clears AI chat threads', () => {
        const t1 = {
            id: 'ai-1',
            title: threadTitleFromMessages([{ role: 'user', text: 'Wine bottle box' }]),
            messages: [{ role: 'user' as const, text: 'Wine bottle box' }],
            updatedAt: '2026-12-02T10:00:00.000Z',
        };
        const t2 = {
            id: 'ai-2',
            title: 'Gift box',
            messages: [{ role: 'user' as const, text: 'Gift box' }],
            updatedAt: '2026-12-02T11:00:00.000Z',
        };

        let threads = upsertAiChatThread([], t1);
        threads = upsertAiChatThread(threads, t2);
        expect(threads.map((t) => t.id)).toEqual(['ai-2', 'ai-1']);

        threads = deleteAiChatThread(threads, 'ai-2');
        expect(threads.map((t) => t.id)).toEqual(['ai-1']);

        clearAiChatThreads();
        expect(loadAiChatState().threads).toHaveLength(0);
    });
});

describe('cached design history', () => {
    beforeEach(() => {
        Object.defineProperty(globalThis, 'localStorage', { value: createMemoryStorage(), configurable: true });
    });

    it('stores, updates, formats, deletes, and clears cached designs', () => {
        upsertDesignHistory({
            id: 'hist-1',
            name: 'Mailer box design',
            design: sampleDesign,
            designId: null,
            savedAt: '2026-12-02T10:00:00.000Z',
        });
        upsertDesignHistory({
            id: 'hist-2',
            name: 'Wine box design',
            design: sampleDesign,
            designId: null,
            savedAt: '2026-12-02T12:00:00.000Z',
        });

        const entries = readDesignHistory();
        expect(entries.map((e) => e.id)).toEqual(['hist-2', 'hist-1']);
        expect(formatDesignSummary(entries[0].design)).toBe('mailer · 250×180×80 mm');

        const afterDelete = deleteDesignHistoryEntry('hist-2');
        expect(afterDelete.map((e) => e.id)).toEqual(['hist-1']);

        clearDesignHistory();
        expect(localStorage.getItem(DESIGN_HISTORY_KEY)).toBeNull();
        expect(readDesignHistory()).toHaveLength(0);
    });
});
