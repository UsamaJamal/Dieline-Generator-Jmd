import { sizeText } from '@/lib/dieline/size';
import type { Design } from '@/types/design';

export const DESIGN_HISTORY_KEY = 'dieline-editor:design-history';
export const DESIGN_HISTORY_LIMIT = 20;

export type DesignHistoryEntry = {
    id: string;
    name: string;
    design: Design;
    designId: number | null;
    savedAt: string;
};

export function createDesignHistoryId(): string {
    return `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Keep the newest copy of an identical design; distinct artwork or materials stay separate. */
function uniqueDesigns(entries: DesignHistoryEntry[]): DesignHistoryEntry[] {
    const seen = new Set<string>();
    return entries.filter((entry) => {
        const key = JSON.stringify([entry.name, entry.design]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

export function readDesignHistory(): DesignHistoryEntry[] {
    try {
        const raw = localStorage.getItem(DESIGN_HISTORY_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const entries = parsed
            .filter((item): item is DesignHistoryEntry => {
                const entry = item as Partial<DesignHistoryEntry> | null;
                return (
                    !!entry &&
                    typeof entry === 'object' &&
                    typeof entry.id === 'string' &&
                    typeof entry.name === 'string' &&
                    typeof entry.savedAt === 'string' &&
                    !!entry.design?.source
                );
            })
            .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
        return uniqueDesigns(entries).slice(0, DESIGN_HISTORY_LIMIT);
    } catch {
        return [];
    }
}

function writeDesignHistory(entries: DesignHistoryEntry[]): void {
    let list = entries.slice(0, DESIGN_HISTORY_LIMIT);
    while (list.length >= 0) {
        try {
            if (list.length === 0) {
                localStorage.removeItem(DESIGN_HISTORY_KEY);
            } else {
                localStorage.setItem(DESIGN_HISTORY_KEY, JSON.stringify(list));
            }
            return;
        } catch {
            // If storage quota is tight, drop the oldest entry and retry.
            if (list.length <= 1) return;
            list = list.slice(0, -1);
        }
    }
}

export function upsertDesignHistory(entry: DesignHistoryEntry): DesignHistoryEntry[] {
    const existing = readDesignHistory().filter((item) => item.id !== entry.id);
    const updated = uniqueDesigns([entry, ...existing].sort((a, b) => b.savedAt.localeCompare(a.savedAt))).slice(0, DESIGN_HISTORY_LIMIT);
    writeDesignHistory(updated);
    return updated;
}

export function deleteDesignHistoryEntry(id: string): DesignHistoryEntry[] {
    const updated = readDesignHistory().filter((item) => item.id !== id);
    writeDesignHistory(updated);
    return updated;
}

export function clearDesignHistory(): void {
    try {
        localStorage.removeItem(DESIGN_HISTORY_KEY);
    } catch {
        // Ignore storage errors in private mode.
    }
}

export function formatDesignSummary(design: Design): string {
    if (design.source.kind === 'parametric') {
        const { params } = design.source;
        return `${params.style} · ${sizeText(params, '×')}`;
    }
    if (design.source.kind === 'uploaded-dieline') return 'Custom dieline';
    if (design.source.kind === 'uploaded-model') return 'Custom 3D model';
    return 'Photo mockup';
}
