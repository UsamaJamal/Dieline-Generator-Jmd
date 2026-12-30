import fs from 'node:fs'; import * as O from './ours.mjs';
export const products=Object.fromEntries(JSON.parse(fs.readFileSync('./scan/products.json')).map(p=>[p.slug,p]));
export const st=()=>O.useEditorStore.getState();
export function open(slug){ const p=products[slug]; const preset=O.editorCatalogueMeasurement(p.default_params,slug); const drawer=O.freshDrawerBoxFactoryParams(p.default_params,slug,slug,true);
 const fresh=O.freshEditorProductSource(O.newBoxParams(preset?.params??drawer??p.default_params),slug,slug); st().setSource(O.withFreshManufactureProduct(fresh,slug,p,true)); if(preset) st().setMaterial(preset.material,preset.params.thickness); return st().design; }
