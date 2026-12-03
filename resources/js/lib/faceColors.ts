/**
 * Per-side panel colours.
 *
 * Each face colour is stored keyed by side AND panel so the outside and inside of the same
 * panel are independent (a red lid outside can stay white inside). The key is `${side}:${panelId}`.
 *
 * Backward compatibility: designs saved before per-side colours used a bare `panelId` key.
 * A bare key is read as the OUTSIDE colour, so old designs keep looking the same.
 */
export type FaceSide = 'outside' | 'inside';

/** The face a panel's colour, letter and selection belong to: its own, or the panel it is a piece of. */
export function faceIdOf(panel: { id: string; faceOf?: string }): string {
    return panel.faceOf ?? panel.id;
}

/** Storage key for one panel's colour on one side. */
export function faceColorKey(side: FaceSide, panelId: string): string {
    return `${side}:${panelId}`;
}

/**
 * Resolves a panel's colour for one side, falling back to the legacy bare `panelId` key
 * (treated as the outside colour) so older saved designs still render.
 */
export function faceColorFor(faceColors: Record<string, string>, side: FaceSide, panelId: string): string | undefined {
    return faceColors[faceColorKey(side, panelId)] ?? (side === 'outside' ? faceColors[panelId] : undefined);
}
