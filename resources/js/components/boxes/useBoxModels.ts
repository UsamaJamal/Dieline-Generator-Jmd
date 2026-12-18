import type { ThumbnailLook } from '@/components/preview3d/ThumbnailRenderer';
import { generateDieline, isStyleSupported, newBoxParams } from '@/lib/dieline/carry-handle-v3';
import type { BoxParams, BoxStyle, DielineResult } from '@/types/design';
import { useCallback, useMemo, useState } from 'react';
import type { CatalogueBox } from './types';

/** A box as the editor opens it, with its flat sheet; null when it cannot be drawn. */
export type BoxModel = { id: number; params: BoxParams; result: DielineResult; look: ThumbnailLook };

/** Brown corrugated; carton and rigid boxes blank white, shaded enough for their walls and flaps to stand out (as on Pacdora). */
export const LOOKS: Record<CatalogueBox['construction'], ThumbnailLook> = {
    folding: { outside: '#ffffff', inside: '#e4e6e9', light: 1.85 },
    corrugated: { outside: '#d9b48a', inside: '#cfa77a', light: 1.2 },
    rigid: { outside: '#ffffff', inside: '#e4e6e9', light: 1.85 },
};

/** How far shut a box is pictured, where a little open shows better what it is. The others are shut. */
const FOLDS: Partial<Record<BoxStyle, number>> = {
    mailer: 0.66,
    'flip-top-gift': 0.66,
    'square-mailer': 0.86, // its lid tips back before it shuts
    'flip-top-insert': 0.8, // half shut, over its insert
    'rigid-lid-base': 0.66,
    'rigid-magnetic': 0.66,
    'rigid-drawer': 0.66,
    'rigid-book': 0.66,
    'rigid-double-door-open': 0.6,
    'rigid-double-door': 0.6,
    'rigid-magnetic-gift': 0.8,
    polygon: 0.78,
    folder: 0.78,
    'reverse-tuck': 0.88,
    'straight-tuck': 0.88,
    macaron: 0.88,
    'rigid-shoulder': 0.88,
    'lid-base': 0.88,
    'hex-lid-base': 0.95,
    'roll-lid-base': 0.94,
    'lock-lid-base': 0.94,
    'flip-top': 0.88,
    'flip-top-easy': 0.88,
    'tuck-top-display': 0.8,
    cube: 0.95,
    drawer: 0.88,
    'gift-sleeve': 0.88,
    envelope: 0.88,
    'hinged-lid-tray': 0.88,
    burger: 0.94,
    rsc: 0.94,
    'full-overlap': 0.94,
    'seal-end': 0.94,
};

/** The boxes' 3D pictures, kept while the visitor moves between pages. */
const pictures = new Map<string, string>();
const keyOf = (box: CatalogueBox) => `${box.id}:${JSON.stringify(box.default_params)}`;

function build(box: CatalogueBox): BoxModel | null {
    if (!isStyleSupported(box.default_params.style)) return null;
    try {
        const params = newBoxParams(box.default_params);
        return { id: box.id, params, result: generateDieline(params), look: { ...LOOKS[box.construction], fold: FOLDS[params.style] ?? 1 } };
    } catch {
        return null;
    }
}

/** The flat sheets of all boxes, and their 3D pictures: rendered one by one, those in `shown` only. */
export function useBoxModels(boxes: CatalogueBox[], shown: CatalogueBox[]) {
    const models = useMemo(() => new Map(boxes.map((box) => [box.id, build(box)])), [boxes]);
    const [, setRendered] = useState(0);

    const next = shown.find((box) => !box.thumbnail && models.get(box.id) && !pictures.has(keyOf(box)));
    const onReady = useCallback(
        (id: number, image: string) => {
            const box = boxes.find((b) => b.id === id);
            if (box) pictures.set(keyOf(box), image);
            setRendered((n) => n + 1);
        },
        [boxes],
    );

    return {
        models,
        job: next ? models.get(next.id)! : null,
        onReady,
        pictureOf: (box: CatalogueBox) => box.thumbnail ?? pictures.get(keyOf(box)),
    };
}
