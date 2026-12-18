import type { BufferGeometry } from 'three';
import { outlineMaterial, updateOutlineResolution } from './outline';

type Props = { geometry: BufferGeometry; thickness: number; position?: [number, number, number]; rotation?: [number, number, number] };

/** Draws a panel's outline (see outline.ts). It takes no clicks: those are for the panel under it. */
export default function PanelOutline({ geometry, thickness, ...place }: Props) {
    return (
        <mesh geometry={geometry} material={outlineMaterial(thickness)} onBeforeRender={updateOutlineResolution} raycast={() => null} {...place} />
    );
}
