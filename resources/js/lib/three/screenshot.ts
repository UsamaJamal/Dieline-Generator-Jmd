/**
 * Composites a WebGL (or 2D) canvas onto a studio background gradient (so transparent WebGL
 * captures don't lose their light studio backdrop) and returns a PNG data URL.
 */
export function compositeStudioPng(source: HTMLCanvasElement, includeStudioBg = true): string | null {
    if (!source || source.width === 0 || source.height === 0) return null;

    if (!includeStudioBg) {
        return source.toDataURL('image/png');
    }

    const out = document.createElement('canvas');
    out.width = source.width;
    out.height = source.height;
    const ctx = out.getContext('2d');
    if (!ctx) return source.toDataURL('image/png');

    // Match the .editor-studio radial gradient backdrop behind the 3D canvas.
    const grad = ctx.createRadialGradient(out.width * 0.5, out.height * 0.35, out.width * 0.05, out.width * 0.5, out.height * 0.5, out.width * 0.75);
    grad.addColorStop(0, '#e6f3f2');
    grad.addColorStop(1, '#a3d0ce');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.drawImage(source, 0, 0);
    return out.toDataURL('image/png');
}

/** Triggers a browser download for a PNG data URL. */
export function downloadDataUrl(filename: string, dataUrl: string): void {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
}
