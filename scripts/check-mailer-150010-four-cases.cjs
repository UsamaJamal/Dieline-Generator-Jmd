const {createHash}=require('node:crypto');
const {build}=require('esbuild'),{execFileSync}=require('node:child_process'),{readFileSync}=require('node:fs'),ts=require('typescript');
(async()=>{
const basePath='resources/js/lib/dieline/mailer150010B3Manufacture.ts';
const code=readFileSync(process.cwd()+'/'+basePath,'utf8');
const {compareDielineDxf}=await import(process.cwd()+'/scripts/compare-dieline-dxf.mjs');
const controls=`
const {dielineToDxf}=require('./resources/js/lib/export/dxf');
const base={templateId:'150010',sizeMode:'manufacture',material:'corrugated-b',unit:'mm',length:315,width:202,depth:62,thickness:3};
const asDxf = out => dielineToDxf({...out,panels:[],safePath:''});
`;
const newAssert=`
const i={...base,sizeMode:'inside'};
const m=standardMailer150010B3Manufacture(base), inside=standardMailer150010B3Inside(i);
if (!m || !inside || standardMailer150010B3Manufacture(i)||standardMailer150010B3Inside(base)) throw Error('selectors missing or leaked');
if (!standardMailer150010B3Inside({...i,flapOverrides:{bleed:5}})) throw Error('explicit measured bleed should match');
const negatives=[{templateId:'15001006'},{templateId:''},{sizeMode:'outside'},{sizeMode:'manufacture'},{material:'corrugated-custom'},{material:'corrugated-e'},{unit:'in'},{length:315.01},{width:202.01},{depth:61.99},{thickness:2.99},{thickness:NaN},{flapOverrides:{bleed:0}},{flapOverrides:{glue:15}}];
for(const patch of negatives) if(standardMailer150010B3Inside({...i,...patch})) throw Error('unexpected profile '+JSON.stringify(patch));
const e={...base, material:'corrugated-e',thickness:1.5};
const eOut=standardMailer150010E15Manufacture(e);
if(!eOut || !standardMailer150010E15Manufacture({...e,flapOverrides:{bleed:5}})) throw Error('missing exact E profile');
for(const p of [...negatives, {material:'corrugated-b'}, {sizeMode:'inside'}, {thickness:1.51}]) {
  if(p.sizeMode==='manufacture'||p.material==='corrugated-e') continue;
  if(standardMailer150010E15Manufacture({...e,...p})) throw Error('unexpected E profile '+JSON.stringify(p));
}
const w={...base, material:'white-350g',thickness:.5};
const whiteOut=standardMailer150010White50Manufacture(w);
if (!whiteOut || !standardMailer150010White50Manufacture({...w,flapOverrides:{bleed:5}})) throw Error('missing white profile');
for(const p of [...negatives,{material:'kraft-250g'},{material:'white-custom'}, {thickness:.55},{sizeMode:'inside'}]) {
  if(p.sizeMode==='manufacture') continue;
  if(standardMailer150010White50Manufacture({...w,...p})) throw Error('unexpected white profile '+JSON.stringify(p));
}
console.log(JSON.stringify([asDxf(m),asDxf(inside),asDxf(eOut),asDxf(whiteOut)]));
`;
async function run(source, assertions){
const {outputFiles}=await build({stdin:{contents:source+controls+assertions,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'cjs',write:false,platform:'node'});
return execFileSync(process.execPath,['-'],{input:outputFiles[0].text,encoding:'utf8',maxBuffer:3000000});
}
const options={strict:true,noEmit:true,target:ts.ScriptTarget.ES2022,types:[],skipLibCheck:true};
const host=ts.createCompilerHost(options), old=host.getSourceFile.bind(host); host.getSourceFile=(name,...args)=>name==='candidate.ts'?ts.createSourceFile(name,code,ts.ScriptTarget.ES2022,true):old(name,...args);
const diagn=ts.getPreEmitDiagnostics(ts.createProgram(['candidate.ts'],options,host));if(diagn.length) throw Error(diagn.map(x=>ts.flattenDiagnosticMessageText(x.messageText,' ')).join('; '));
const [mfg, inside, e, white]=JSON.parse(await run(code,newAssert));
if(createHash('sha256').update(mfg).digest('hex')!=='77eb793af2c2289812fba14d9221c530c0dba344c533a82d46f24315871afbaa') throw Error('Manufacture DXF changed');
if(createHash('sha256').update(inside).digest('hex')!=='a508ac34a6c31be71f0a188be4ebe5fa02ff5110f317ee6452e860cc1e706c1f') throw Error('B Inside changed');
if(createHash('sha256').update(e).digest('hex')!=='e909f6d1df9d4074c5fbdfb165eeac2843904d22fd2a2ce83e4af3d02ccd1c2f') throw Error('E Manufacture changed');
const cases=[
['White manufacture','',white,'a592402072b708e01c4b214a8ad5ce9f13aa7793540ba7117d361ab736fd3557',566,590],
['E manufacture','(1)',e,'e5b8de8960035b7ffaa43610058a1dffa87736b2a250ba66402fdad2b766089d',576,590],
['manufacture','(3)',mfg,'aba4dd1d4b6e8f80426ae827d39df281ce9aac6e99181fd4785b4bdfca2c8288',585,590],
['inside','(2)',inside,'5264f8033910c82d30450507a7c2bed46abe9dc9fec50a1a58d031e1b0a39eb0',629,610]];
for(const [mode,suffix,dxf,hash,w,h] of cases){
const idx={'':2,'(1)':3,'(3)':4,'(2)':5}[suffix]; const p=process.argv[idx]; if(!p) throw Error('Pass four private source DXFs: White no suffix, E (1), B Manufacture (3), B Inside (2)');
const buf=readFileSync(p); if(createHash('sha256').update(buf).digest('hex')!==hash) throw Error('incorrect source');
const res=compareDielineDxf(buf.toString('utf8'),dxf,0.02);
console.log(JSON.stringify({mode,strictTypeCheck:true,rejectedWrongInsideParameters:14,manufactureByteIdentical:true,dxfSha:createHash('sha256').update(dxf).digest('hex'),result:res},null,2));
if(Object.values(res.layers).some(x=>x.status!=='sampled match')||res.unsupportedReference.length||res.unsupportedCandidate.length||res.candidateOverallMm.width!==w||res.candidateOverallMm.height!==h) process.exitCode=1;
}
})()
