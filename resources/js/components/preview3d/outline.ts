import { BufferAttribute, BufferGeometry, Color, DoubleSide, ShaderMaterial, Vector2, type Vector3, type WebGLRenderer } from 'three';

/**
 * Thin grey outlines round every panel: on blank board the walls, flaps and lid otherwise run
 * together. A line is a strip lying in the panel's own face, about a pixel wide at any distance,
 * and not a WebGL line: that one gets its depth from beside the pixel it fills, so on a tilted
 * face the lines of flaps hidden right behind the board showed through it.
 */

const COLOR = '#3f4a52';
const OPACITY = 0.42;
/** Width of the strip on one panel (CSS pixels); where two panels meet, both draw theirs. */
const WIDTH_PX = 0.85;
/** Furthest an outline is drawn in front of the face it lies on (mm); always less than the board. */
const MAX_BIAS_MM = 0.15;

/** The drawing buffer's size and pixel ratio, shared by all outline materials. */
const resolution = { value: new Vector2(1, 1) };
const pixelRatio = { value: 1 };
export function updateOutlineResolution(gl: WebGLRenderer) {
    gl.getDrawingBufferSize(resolution.value);
    pixelRatio.value = gl.getPixelRatio();
}

const materials = new Map<string, ShaderMaterial>();

export function outlineMaterial(thickness: number): ShaderMaterial {
    const bias = Math.max(0.01, Math.min(MAX_BIAS_MM, thickness * 0.4));
    const key = bias.toFixed(3);
    let material = materials.get(key);
    if (!material) {
        material = new ShaderMaterial({
            uniforms: { resolution, pixelRatio, bias: { value: bias }, color: { value: new Color(COLOR) }, opacity: { value: OPACITY } },
            vertexShader: /* glsl */ `
                uniform vec2 resolution;
                uniform float pixelRatio;
                uniform float bias;
                attribute vec3 inward;
                void main() {
                    vec4 at = modelViewMatrix * vec4(position, 1.0);
                    if (dot(inward, inward) > 0.0) {
                        // How many pixels one mm into the panel covers here, and one mm facing the camera.
                        vec4 clip = projectionMatrix * at;
                        vec4 next = projectionMatrix * (modelViewMatrix * vec4(position + inward, 1.0));
                        float seen = length((next.xy / next.w - clip.xy / clip.w) * resolution * 0.5);
                        float facing = projectionMatrix[1][1] * resolution.y * 0.5 / clip.w;
                        float width = ${WIDTH_PX} * pixelRatio / max(seen, facing * 0.2);
                        at = modelViewMatrix * vec4(position + inward * width, 1.0);
                    }
                    at.z += bias;
                    gl_Position = projectionMatrix * at;
                }`,
            fragmentShader: /* glsl */ `
                uniform vec3 color;
                uniform float opacity;
                void main() {
                    gl_FragColor = vec4(color, opacity);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
        });
        materials.set(key, material);
    }
    return material;
}

/** An outline of `count` line segments, placed with `setOutlineSegment`. */
export function createOutline(count: number): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 12), 3));
    geometry.setAttribute('inward', new BufferAttribute(new Float32Array(count * 12), 3));
    const index: number[] = [];
    for (let i = 0; i < count; i++) index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
    geometry.setIndex(index);
    return geometry;
}

/** Puts segment `i` from `a` to `b`; `inward` is the unit vector into the panel, in its face. */
export function setOutlineSegment(geometry: BufferGeometry, i: number, a: Vector3, b: Vector3, inward: Vector3) {
    const position = geometry.getAttribute('position') as BufferAttribute;
    const into = geometry.getAttribute('inward') as BufferAttribute;
    [a, b, b, a].forEach((p, k) => {
        position.setXYZ(4 * i + k, p.x, p.y, p.z);
        if (k < 2) into.setXYZ(4 * i + k, 0, 0, 0);
        else into.setXYZ(4 * i + k, inward.x, inward.y, inward.z);
    });
    position.needsUpdate = true;
    into.needsUpdate = true;
}
