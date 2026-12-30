/**
 * Export dimensions on/off (Pacdora download option, Drawer 128020
 * checklist 2026-12-28). Separate from overallDimensions, which only
 * hides the combined-sheet arrows for loose-piece boxes (Flip Top
 * Magnetic) and keeps piece names / box label. dimensions:false hides
 * the whole Dimensions content (arrows, piece labels, box label);
 * undefined = on, so every existing caller exports byte-identically
 * until ExportMenu wiring is proven against Pacdora's FREE dialog.
 */
export type ExportDimensionsOptions = { dimensions?: boolean };

export function resolveDimensions(options?: ExportDimensionsOptions): boolean {
    return options?.dimensions !== false;
}
