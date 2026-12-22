const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { build } = require('esbuild');

const test = String.raw`
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import MeasuredMailerProof from './resources/js/components/editor/MeasuredMailerProof';
import { freshEditorProductSource, measuredMailerProof } from './resources/js/lib/dieline/mailer150010Proof';
import { generateDieline, newBoxParams } from './resources/js/lib/dieline';
import { buildAssembly } from './resources/js/lib/three/assembly';
import { dielineToDxf } from './resources/js/lib/export/dxf';
import { useEditorStore } from './resources/js/store/useEditorStore';

async function run() {
    const seed = { style: 'mailer', construction: 'corrugated', length: 300, width: 200, depth: 60, thickness: 1.5, unit: 'mm' } as const;
    const tuple = { length: 315, width: 202, depth: 62 };
    const setup = (route: string | null, slug = 'mailer-box', params = seed) => {
        useEditorStore.getState().setSource(freshEditorProductSource(newBoxParams(params), route, slug));
        useEditorStore.getState().updateParams(tuple);
        useEditorStore.getState().setMaterial('corrugated-b', 3);
    };
    const design = () => useEditorStore.getState().design;
    const proof = () => measuredMailerProof(design().source, design().material);
    const oldSheet = () => {
        const state = design(), result = generateDieline(state.source.params);
        return { flat: result.overallSize, dxf: dielineToDxf(result),
            assembly: [0, 0.5, 1].map((fold) => buildAssembly('mailer', result, fold, 3)),
            outside: state.outside, inside: state.inside, finish: state.finish };
    };
    setup(null);
    assert.equal(proof(), undefined, 'unbound generic editor');
    const genericSaved = structuredClone(design());
    useEditorStore.getState().loadDesign(genericSaved, { id: 7 });
    assert.equal(proof(), undefined, 'saved generic editor');
    setup('mailer-box', 'alternate-mailer-box');
    assert.equal(proof(), undefined, 'different catalogue slug');
    setup('fefco-0427-roll-end-tray', 'fefco-0427-roll-end-tray');
    assert.equal(proof(), undefined, '15001006 must not be marked');
    setup('mailer-box', 'mailer-box', { ...seed, options: { fefco0427: true } });
    assert.equal(proof(), undefined, 'alternate manufacture options');
    setup('mailer-box');
    const expected = proof();
    assert(expected);
    assert.deepEqual(expected.overallSize, { width: 629, height: 610 });
    assert.deepEqual(expected.panels, []);
    const legacy = oldSheet();
    assert.deepEqual(legacy.flat, { width: 632.3, height: 613 });

    const freshSerialized = JSON.stringify(design());
    useEditorStore.getState().loadDesign(JSON.parse(freshSerialized), { id: 8 });
    assert.equal(proof(), undefined, 'persisting/reopening never serializes the mark');

    setup('mailer-box');
    for (const change of [
        { length: 315.01 }, { width: 201.99 }, { depth: 61.99 }, { thickness: 2.99 }, { unit: 'in' },
        { options: { fefco0427: true } }, { construction: 'folding' }, { flapSizes: { bleed: 0 } },
        { flapSizes: { mailerSlotLength: 19 } },
    ]) {
        useEditorStore.getState().updateParams(change);
        assert.equal(proof(), undefined, JSON.stringify(change));
        useEditorStore.temporal.getState().undo();
        assert.deepEqual(proof(), expected);
    }
    useEditorStore.getState().updateParams({ flapSizes: { bleed: 5 } });
    assert.deepEqual(proof(), expected, 'explicit measured bleed is equivalent');

    const dom = new JSDOM('<div id="root"></div>');
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    let capturedBlob, capturedName;
    globalThis.URL.createObjectURL = (blob) => { capturedBlob = blob; return 'blob:reference-proof'; };
    globalThis.URL.revokeObjectURL = () => {};
    dom.window.HTMLAnchorElement.prototype.click = function () { capturedName = this.download; };
    const root = createRoot(document.querySelector('#root'));
    await act(async () => { root.render(React.createElement(MeasuredMailerProof)); });
    const node = document.querySelector('svg');
    assert.equal(node.getAttribute('viewBox'), '-8 -8 645 626');
    assert.equal(node.querySelector('[data-layer=cut]').getAttribute('d'), expected.cutPath);
    assert.deepEqual([...node.querySelectorAll('[data-layer=crease]')].map((p) => p.getAttribute('d')), expected.creasePaths);
    assert.equal(node.querySelector('[data-layer=bleed]').getAttribute('d'), expected.bleedPath);
    await act(async () => { document.querySelector('button').click(); });
    assert.equal(capturedName, 'mailer-150010-inside-b3-measured-reference.dxf');
    const dxf = await capturedBlob.text();
    assert.equal(dxf, dielineToDxf(expected));
    await act(async () => { useEditorStore.getState().setMaterial('corrugated-custom', 3); });
    assert.equal(document.querySelector('details'), null, 'same 3 mm custom stock loses proof UI');
    await act(async () => { useEditorStore.temporal.getState().undo(); });
    assert(document.querySelector('details'));
    await act(async () => { useEditorStore.temporal.getState().redo(); });
    assert.equal(document.querySelector('details'), null);
    await act(async () => { useEditorStore.temporal.getState().undo(); });
    await act(async () => { useEditorStore.temporal.getState().undo(); });
    assert.deepEqual(oldSheet(), legacy, 'old export, assembly poses and artwork/finish untouched');
    await act(async () => { root.unmount(); });
    dom.window.close();
    process.stdout.write(JSON.stringify({ dxf, guards: 'route, saved/draft serialization, variant/slug/options, dims/unit, stock, flap and undo/redo' }), () => process.exit(0));
}
run().catch((error) => { console.error(error); process.exit(1); });
`;

async function main() {
    const source = readFileSync(process.argv[2]);
    assert.equal(createHash('sha256').update(source).digest('hex'), '5264f8033910c82d30450507a7c2bed46abe9dc9fec50a1a58d031e1b0a39eb0');
    const bundle = await build({ stdin: { contents: test, resolveDir: process.cwd(), loader: 'ts' }, bundle: true,
        jsx: 'automatic', format: 'cjs', platform: 'node', external: ['jsdom'], write: false });
    const { dxf, guards } = JSON.parse(execFileSync(process.execPath, ['-'], { input: bundle.outputFiles[0].text, encoding: 'utf8', maxBuffer: 2_000_000, timeout: 20_000 }));
    const { compareDielineDxf } = await import('./compare-dieline-dxf.mjs');
    const result = compareDielineDxf(source.toString('utf8'), dxf, 0.02);
    assert.deepEqual(result.unsupportedReference, []);
    assert.deepEqual(result.unsupportedCandidate, []);
    assert.deepEqual(result.candidateOverallMm, { width: 629, height: 610 });
    for (const layer of Object.values(result.layers)) assert.equal(layer.status, 'sampled match');
    console.log(JSON.stringify({ guards, ...result }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
