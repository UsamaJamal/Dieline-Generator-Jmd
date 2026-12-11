import type { BoxKind } from '@/lib/dieline/boxKind';
import type { BoxParams, Design } from '@/types/design';

/**
 * Small fetch wrapper for the editor's JSON endpoints (routes/web.php, prefix /api).
 * They use the web session, so requests send cookies and Laravel's XSRF token.
 */

export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly errors: Record<string, string[]> = {},
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

function xsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

export async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    headers.set('X-Requested-With', 'XMLHttpRequest');
    const token = xsrfToken();
    if (token) headers.set('X-XSRF-TOKEN', token);
    if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');

    const response = await fetch(url, { credentials: 'same-origin', ...init, headers });
    if (response.status === 204) return undefined as T;
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new ApiError(body.message ?? `Request failed (${response.status})`, response.status, body.errors ?? {});
    }
    return body as T;
}

export type UploadedAsset = {
    id: number;
    url: string;
    thumbnail_url: string | null;
    type: string;
    name: string | null;
    mime: string | null;
    size: number | null;
    width: number | null;
    height: number | null;
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const UPLOAD_ACCEPT = 'image/png,image/jpeg,image/svg+xml,.svg';

export function listUploads(): Promise<{ data: UploadedAsset[] }> {
    return api('/api/uploads');
}

export function deleteUpload(id: number): Promise<void> {
    return api(`/api/uploads/${id}`, { method: 'DELETE' });
}

export type SavedDesign = { id: number; name: string; data: Design; updated_at: string };

/** Creates the design the first time (no id), updates it afterwards. */
export function saveDesign(id: number | null, name: string, data: Design): Promise<{ data: SavedDesign }> {
    return api(id ? `/api/designs/${id}` : '/api/designs', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({ name, data }),
    });
}

export type ShareContact = { customer_name: string; customer_email: string; customer_phone: string };
export type ShareLink = { token: string; url: string; expires_at: string };

/** Freezes a copy of the design behind an expiring read-only link (/s/{token}). */
export function createShare(design: Design, contact: ShareContact, turnstileToken?: string | null): Promise<{ data: ShareLink }> {
    return api('/api/share', { method: 'POST', body: JSON.stringify({ ...contact, design, turnstile_token: turnstileToken ?? undefined }) });
}

export type QuoteRequest = {
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    company_name?: string;
    length: number;
    width: number;
    depth: number;
    unit: 'mm' | 'in';
    quantity: number;
    construction?: 'folding' | 'corrugated' | 'rigid';
    board_thickness?: string;
    paper?: string;
    finishes?: string[];
    insert_type?: string;
    notes?: string;
    design_id?: number | null;
    outside_png?: string;
    inside_png?: string;
    /** Cloudflare Turnstile token, when the site has Turnstile on. */
    turnstile_token?: string;
};

/** "Submit & get a quote" (emails the customer and the admin). */
export function submitQuote(request: QuoteRequest): Promise<{ data: { id: number; status: string } }> {
    return api('/api/quotes', { method: 'POST', body: JSON.stringify(request) });
}

export function uploadImage(file: File): Promise<{ data: UploadedAsset }> {
    const form = new FormData();
    form.append('file', file);
    return api('/api/uploads', { method: 'POST', body: form });
}

/** An icon from the admin library. `svg` is sanitised markup; `src` is the same as a data: URI. */
export type LibraryIcon = { id: number; name: string; category: string | null; svg: string; src: string };

/** A repeating tile. `src` is the tile to repeat (an image URL, or the SVG as a data: URI). */
export type LibraryPattern = { id: number; name: string; category: string | null; svg: string | null; src: string };

/** Same fields as the editor's MATERIAL_COLORS entries (lib/three/materials.ts), plus who may use it. */
export type LibraryMaterial = {
    id: number;
    slug: string;
    name: string;
    category: 'board' | 'greyboard' | 'wrap' | null;
    group?: string | null;
    thicknessMm?: number | null;
    customizable?: boolean;
    sortOrder?: number;
    outside: string;
    inside: string;
    roughness: number;
    bumpScale: number;
    constructions: BoxKind[];
    image_url: string | null;
};

export type Library = { icons: LibraryIcon[]; patterns: LibraryPattern[]; materials: LibraryMaterial[] };

/** Active icons, patterns and materials, managed by admins in Filament (Library group). */
export function fetchLibrary(): Promise<{ data: Library }> {
    return api('/api/library', { cache: 'no-cache' });
}

export type CustomBoxUploadItem = {
    id: number;
    kind: 'dieline' | 'model' | 'photo';
    status: 'pending' | 'ready' | 'needs-review' | 'approved' | 'rejected';
    name: string;
    size: number;
    format: string;
    file_url: string | null;
    meta: Record<string, unknown> | null;
    error: string | null;
    created_at: string | null;
};

export function uploadCustomBox(file: File): Promise<{ data: CustomBoxUploadItem }> {
    const form = new FormData();
    form.append('file', file);
    return api('/api/custom-boxes', { method: 'POST', body: form });
}

export function getCustomBox(id: number): Promise<{ data: CustomBoxUploadItem }> {
    return api(`/api/custom-boxes/${id}`);
}

/** Polls `/api/custom-boxes/{id}` until background validation/conversion finishes. */
export async function pollCustomBoxReady(id: number, intervalMs = 800, maxAttempts = 25): Promise<CustomBoxUploadItem> {
    for (let i = 0; i < maxAttempts; i++) {
        const { data } = await getCustomBox(id);
        if (data.status !== 'pending') return data;
        await new Promise((r) => window.setTimeout(r, intervalMs));
    }
    const { data } = await getCustomBox(id);
    return data;
}

export type AiChatMessage = { role: 'user' | 'assistant'; text: string };
export type AiContext = {
    style?: string;
    length?: number;
    width?: number;
    depth?: number;
    thickness?: number;
    panels?: string[];
};
export type AiPanelColor = { panel: string; color: string };

/** Chat with the AI assistant: send the conversation + current design, get a reply, box params and panel colours. */
export function chatDieline(
    messages: AiChatMessage[],
    context?: AiContext,
): Promise<{ reply: string; params: BoxParams | null; colors: AiPanelColor[] }> {
    return api('/api/ai/dieline', { method: 'POST', body: JSON.stringify({ messages, context }) });
}
