import { reliefObjects, renderSheetRelief, renderSheetTexture } from '@/components/editor/textureCanvas';
import { materialColor, useMaterialsVersion } from '@/lib/three/materials';
import type { CanvasObject, DielineResult } from '@/types/design';
import { useEffect, useRef, useState } from 'react';

/**
 * A printed sheet the 3D view textures: the whole folding box ('main'), or one part of a
 * rigid box ('lid', 'base', 'liner'). `result` is that sheet's own dieline.
 */
export type SheetSurface = { key: string; result: DielineResult; outside: CanvasObject[]; inside: CanvasObject[] };

/** `relief`: the outside height map (emboss / deboss), only while the surface has such objects. */
export type SurfaceCanvases = { outside: HTMLCanvasElement | null; inside: HTMLCanvasElement | null; relief?: HTMLCanvasElement | null };
export type SheetTextures = { surfaces: Record<string, SurfaceCanvases>; version: number };

/** Redraws the texture canvases a moment after the design stops changing. */
const DEBOUNCE_MS = 80;

export function useSheetTextures(surfaces: SheetSurface[], faceColors: Record<string, string>, material: string): SheetTextures {
    // Canvases are kept per surface key so the 3D textures can stay bound to them while the
    // design is edited. Each set remembers the dieline it was drawn for: a different dieline
    // (new style, new size) gets a fresh set, so geometry of one box is never textured with
    // another box's pixels — the texture object changes with the canvas and is re-uploaded.
    const canvases = useRef(
        new Map<string, { result: DielineResult; outside: HTMLCanvasElement; inside: HTMLCanvasElement; relief: HTMLCanvasElement }>(),
    );
    const [withRelief, setWithRelief] = useState<string[]>([]);
    const [version, setVersion] = useState(0);
    const [ready, setReady] = useState<string[]>([]);
    const run = useRef(0);
    const materialsVersion = useMaterialsVersion();

    useEffect(() => {
        if (!surfaces.length) return;
        const id = ++run.current;
        const isCurrent = () => id === run.current;
        const timer = window.setTimeout(async () => {
            try {
                await Promise.all(
                    surfaces.flatMap((s) => {
                        let target = canvases.current.get(s.key);
                        if (!target || target.result !== s.result) {
                            target = {
                                result: s.result,
                                outside: document.createElement('canvas'),
                                inside: document.createElement('canvas'),
                                relief: document.createElement('canvas'),
                            };
                            canvases.current.set(s.key, target);
                        }
                        const common = { result: s.result, faceColors, isCurrent };
                        const relief = reliefObjects(s.outside).length
                            ? [renderSheetRelief(target.relief, { result: s.result, objects: s.outside, isCurrent })]
                            : [];
                        return [
                            ...relief,
                            renderSheetTexture(target.outside, {
                                ...common,
                                objects: s.outside,
                                baseColor: materialColor(material, 'outside'),
                                side: 'outside',
                            }),
                            renderSheetTexture(target.inside, {
                                ...common,
                                objects: s.inside,
                                baseColor: materialColor(material, 'inside'),
                                side: 'inside',
                            }),
                        ];
                    }),
                );
                if (isCurrent()) {
                    setReady(surfaces.map((s) => s.key));
                    setWithRelief(surfaces.filter((s) => reliefObjects(s.outside).length).map((s) => s.key));
                    setVersion((v) => v + 1);
                }
            } catch (error) {
                console.error('Texture render failed', error);
            }
        }, DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [surfaces, faceColors, material, materialsVersion]);

    const out: Record<string, SurfaceCanvases> = {};
    for (const s of surfaces) {
        if (!ready.includes(s.key)) continue;
        const c = canvases.current.get(s.key);
        // A canvas drawn for a previous dieline is never offered to the new one (the 3D view
        // falls back to its flat material colours until the fresh set is drawn).
        if (c && c.result === s.result) out[s.key] = { outside: c.outside, inside: c.inside, relief: withRelief.includes(s.key) ? c.relief : null };
    }
    return { surfaces: out, version };
}
