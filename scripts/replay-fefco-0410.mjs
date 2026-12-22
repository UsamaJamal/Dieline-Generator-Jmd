#!/usr/bin/env node
// From the patched project root: node --experimental-transform-types scripts/replay-fefco-0410.mjs /absolute/private/native-dir
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = process.cwd();
const filename = join(root, 'resources/js/lib/dieline/index.ts');
assert(existsSync(filename), 'Run from the project root with dependencies available.');
assert(process.argv[2], 'Supply the folder with the four original authorized 151011 DXFs.');
const dir = resolve(process.argv[2]);
registerHooks({
    resolve(s, ctx, next) {
        if (s.startsWith('@/')) s = pathToFileURL(join(root, 'resources/js', s.slice(2))).href;
        if ((s.startsWith('./') || s.startsWith('../') || s.startsWith('file:')) && ctx.parentURL) {
            const q = fileURLToPath(new URL(s, ctx.parentURL));
            for (const file of [q + '.ts', q + '/index.ts']) {
                if (existsSync(file)) return next(pathToFileURL(file).href, ctx);
            }
        }
        return next(s, ctx);
    },
    load(url, ctx, next) {
        if (url.startsWith('file:') && url.endsWith('.json') && url.includes('/resources/')) {
            return { shortCircuit: true, format: 'module', source: 'export default ' + readFileSync(new URL(url), 'utf8') };
        }
        return next(url, ctx);
    },
});
const load = rel => import(pathToFileURL(join(root, rel)));
const { generateDieline } = await load('resources/js/lib/dieline/index.ts');
const { dielineToDxf } = await load('resources/js/lib/export/dxf.ts');
const { useEditorStore } = await load('resources/js/store/useEditorStore.ts');
const { compareDielineDxf } = await load('scripts/compare-dieline-dxf.mjs');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const cases = [
    ['corrugated-e', 1.5, 527.25, undefined, 'af88fc71fa324be67edd39300f36536309cff7b0e00a2ab34a9b7e42c54d9f40'],
    ['corrugated-b', 3, 529.5, '151011-manufacture-b3', '937d6e11b653069697d2b071a6422b7b149aa6290152c9ab77f28f5d46665d56'],
    ['white-350g', 0.5, 525.75, '151011-manufacture-white350', '2a81be547fe0254709c1be33bbdae7e46e54447e9b949e56546e59fb33457001'],
    ['kraft-350g', 0.46, 525.69, '151011-manufacture-kraft350', 'a7917a3077fa6760842c1e90a02da494b66058a63c44a5b5a4ab0933d0a38feb'],
];
const sources = new Map(readdirSync(dir).filter(f => f.endsWith('.dxf'))
    .map(file => [file, readFileSync(join(dir, file))]).map(([file, bytes]) => [sha(bytes), { file, bytes }]));
const max = layer => Math.max(layer.referenceToCandidate?.maxMm ?? Infinity, layer.candidateToReference?.maxMm ?? Infinity);
const stockParams = (material, thickness, proof) => {
    const store = useEditorStore.getState();
    // Establish a trusted historical reference and its stock in one snapshot. The normal editor
    // does not certify Manufacture mode or add a proof from a picker selection.
    store.loadDesign({ ...store.design, material, source: { kind: 'parametric', params: {
        style:'five-panel-folder', length:300, width:200, depth:50, unit:'mm',
        construction:'corrugated', thickness, ...(proof ? { options:{fivePanelProfile:proof} } : {})
    } } });
    useEditorStore.getState().setMaterial(material, thickness);
    const current = useEditorStore.getState().design;
    assert.equal(current.material, material);
    assert.equal(current.source.kind, 'parametric');
    assert.equal(current.source.params.thickness, thickness);
    assert.equal(current.source.params.options?.fivePanelProfile, proof);
    return current.source.params;
};
const exportDxf = params => dielineToDxf(generateDieline(params));
let initial;
for (const [material, thickness, height, proof, digest] of cases) {
    const source = sources.get(digest);
    assert(source, 'Missing original authorized reference for ' + material + ': ' + digest);
    const params = stockParams(material, thickness, proof);
    const ordinary = { ...params, options: undefined };
    assert.deepEqual(generateDieline(params).panels, generateDieline(ordinary).panels);
    const candidate = exportDxf(params);
    if (!initial) initial = candidate;
    if (proof) assert.notEqual(candidate, exportDxf(ordinary), 'The exact proof must change otherwise-different 2D output');
    const result = compareDielineDxf(source.bytes.toString('utf8'), candidate);
    assert.deepEqual(result.referenceOverallMm, { width: 400, height });
    assert.deepEqual(result.candidateOverallMm, { width: 400, height });
    assert.equal(result.unsupportedReference.length+result.unsupportedCandidate.length, 0);
    const layerMaxMm = Object.fromEntries(['cut','crease','bleed'].map(key => {
        const layer = result.layers[key]; assert.equal(layer.status, 'sampled match', material+' '+key);
        return [key,max(layer)];
    }));
    if (proof) {
        const wrongProof = cases.find(row => row[3] && row[3] !== proof)[3];
        const negatives = [
            { ...params, length: 301 }, { ...params, width: 201 }, { ...params, depth: 51 },
            { ...params, thickness: 1.1 }, { ...params, construction: 'folding' },
            { ...params, flapSizes: { slotRadius: 1.5 } }, { ...params, options: { fivePanelProfile: wrongProof } },
        ];
        for (const q of negatives) assert.equal(exportDxf(q),exportDxf({ ...q, options:undefined }));
    }
    console.log(JSON.stringify({material, proof, sourceSha256:digest, sheetMm:[400,height],layerMaxMm}));
}
assert.equal(exportDxf(stockParams('corrugated-e',1.5,undefined)),initial);
console.log('PASS: Four exact Manufacture controls only. Source hashes, all three layers, controls, and preserved panels verified. No automatic proof selection, other modes, or 3D sign-off.');

const { materialGroupsFor, registerMaterials, clampThickness, thicknessRange } = await load('resources/js/lib/three/materials.ts');
const mkStock=(slug,group,thicknessMm)=>({slug,label:slug,group,thicknessMm,customizable:thicknessMm===null,outside:'#fff',inside:'#fff',roughness:.8,bumpScale:0});
registerMaterials([
    mkStock('corrugated-b','Corrugated Board',3), mkStock('corrugated-custom','Corrugated Board',null),
    mkStock('white-350g','White Paperboard',.5), mkStock('white-custom','White Paperboard',null),
]);
const state=()=>useEditorStore.getState(), current=()=>state().design.source.params;
const pick=slug=>{
    const currentParams=current();
    const entry=materialGroupsFor(currentParams).flatMap(g=>g.items).find(x=>x.value===slug);
    assert.ok(entry&&!entry.disabled,slug+' must be a selectable picker row');
    state().setMaterial(entry.value,entry.thicknessMm??clampThickness(currentParams.thickness,thicknessRange(currentParams,entry.value),entry.value));
};
for(const [named,custom,t,proof] of [
    ['white-350g','white-custom',.5,'151011-manufacture-white350'],
    ['corrugated-b','corrugated-custom',3,'151011-manufacture-b3'],
]){
    const exact=stockParams(named,t,proof);
    const proofDxf=exportDxf(exact);
    const oldDxf=exportDxf({...exact,options:undefined});
    assert.notEqual(proofDxf,oldDxf);
    assert.equal(current().options.fivePanelProfile,proof);
    const history=useEditorStore.temporal.getState();
    history.clear();
    pick(custom);
    assert.equal(current().thickness,t);
    assert.equal(state().design.material,custom);
    assert.equal(current().options?.fivePanelProfile,undefined);
    assert.equal(exportDxf(current()),oldDxf);
    assert.equal(useEditorStore.temporal.getState().pastStates.length,1);
    useEditorStore.temporal.getState().undo();
    assert.equal(state().design.material,named);
    assert.equal(current().options.fivePanelProfile,proof);
    assert.equal(exportDxf(current()),proofDxf);
    useEditorStore.temporal.getState().redo();
    assert.equal(current().options?.fivePanelProfile,undefined);
    pick(named);
    assert.equal(current().options?.fivePanelProfile,undefined);
    assert.equal(exportDxf(current()),oldDxf);
    stockParams(named,t,proof);
    state().updateParams({length:301}); state().updateParams({length:300});
    assert.equal(current().options?.fivePanelProfile,undefined);
    assert.equal(exportDxf(current()),oldDxf);
    stockParams(named,t,proof);
    state().setFlapSize('slotRadius',1.5); state().resetFlapSizes();
    assert.equal(current().options?.fivePanelProfile,undefined);
    assert.equal(exportDxf(current()),oldDxf);
    stockParams(named,t,undefined);
    pick(named); assert.equal(current().options?.fivePanelProfile,undefined);
    assert.equal(exportDxf(current()),oldDxf);
    console.log('PASS named → same-thickness custom, undo/redo, no reactivation, resize, manual override and untagged for '+named);
}
