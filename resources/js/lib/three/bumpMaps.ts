import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import type { Design } from '../../types/design';
import { MATERIAL_COLORS } from './materials';

// Only the lazy 3D chunk imports this file (see the note at the top of materials.ts).

const bumpCache = new Map<string, Texture>();

/**
 * Generates a tileable procedural bump map for textured papers (linen, leatherette, kraft).
 * Returns null in non-DOM test environments.
 */
export function getMaterialBumpMap(material: Design['material']): Texture | null {
    if (typeof document === 'undefined') return null;
    // Built-in papers have their own grain; an admin material with a texture strength gets the
    // generic paper grain (the last branch below).
    if (!((MATERIAL_COLORS[material]?.bumpScale ?? 0) > 0)) {
        return null;
    }
    const cached = bumpCache.get(material);
    if (cached) return cached;

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    if (material === 'linen') {
        for (let y = 0; y < size; y += 4) {
            ctx.fillStyle = y % 8 === 0 ? '#a8a8a8' : '#646464';
            ctx.fillRect(0, y, size, 2);
        }
        for (let x = 0; x < size; x += 4) {
            ctx.fillStyle = x % 8 === 0 ? 'rgba(200,200,200,0.45)' : 'rgba(60,60,60,0.45)';
            ctx.fillRect(x, 0, 2, size);
        }
    } else if (material === 'leatherette') {
        for (let y = 0; y < size; y += 8) {
            for (let x = 0; x < size; x += 8) {
                const jitterX = ((x * 13 + y * 7) % 5) - 2;
                const jitterY = ((x * 3 + y * 11) % 5) - 2;
                ctx.fillStyle = '#c4c4c4';
                ctx.beginPath();
                ctx.arc(x + 4 + jitterX, y + 4 + jitterY, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    } else {
        for (let i = 0; i < 220; i++) {
            const x = (i * 53) % size;
            const y = (i * 97) % size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)';
            ctx.fillRect(x, y, 4, 1);
        }
    }

    const texture = new CanvasTexture(canvas);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(6, 6);
    bumpCache.set(material, texture);
    return texture;
}

/** One texture period along an exposed board edge (mm). */
export function corrugatedEdgeWavePitch(thicknessMm: number): number {
    return Math.max(2, thicknessMm * 2.2);
}

let fluteEdgeTexture: Texture | null = null;

/**
 * Generates a tileable corrugated edge texture (kraft liner + sinusoidal flute medium)
 * mapped across the thickness (V) and along the cut edge length (U).
 */
export function getCorrugatedEdgeTexture(): Texture | null {
    if (typeof document === 'undefined') return null;
    if (fluteEdgeTexture) return fluteEdgeTexture;

    const w = 128;
    const h = 64;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Dark hollow pocket core behind the flute wave.
    ctx.fillStyle = '#a58059';
    ctx.fillRect(0, 0, w, h);

    // Subtle top/bottom pocket shadows.
    const linerH = 9;
    ctx.fillStyle = '#c9a67d';
    ctx.fillRect(0, 0, w, linerH);
    ctx.fillRect(0, h - linerH, w, linerH);

    // Sinusoidal corrugated medium wave.
    ctx.strokeStyle = '#c49b70';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const mid = h / 2;
    const amp = h / 2 - linerH - 3;
    for (let x = 0; x <= w; x += 2) {
        const y = mid + Math.sin((x / w) * Math.PI * 2) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Inner highlight on wave crest for depth.
    ctx.strokeStyle = '#dfbe97';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
        const y = mid + Math.sin((x / w) * Math.PI * 2) * amp - 1;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const tex = new CanvasTexture(canvas);
    tex.wrapS = RepeatWrapping;
    // V ends at the two distinct liners; never blend through a repeated thickness.
    tex.wrapT = ClampToEdgeWrapping;
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    fluteEdgeTexture = tex;
    return tex;
}
