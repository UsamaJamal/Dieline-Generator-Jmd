import fs from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const dir = fileURLToPath(new URL('./results/', import.meta.url));
const read = (path, fallback) => fs.existsSync(path) ? JSON.parse(fs.readFileSync(path,'utf8')) : fallback;
const files = path => fs.existsSync(path) ? fs.readdirSync(path).filter(n=>n.endsWith('.json')).map(n=>path+'/'+n) : [];
export function modelNumber(text) {
    const u = new URL(text.trim());
    if (u.protocol !== 'https:' || !['pacdora.com','www.pacdora.com'].includes(u.host) || u.username || u.password)
        throw Error('Use an HTTPS Pacdora dieline link.');
    const m = u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?dielines-detail\/(?:[a-z0-9-]+-)?(\d{6,9})\/?$/i);
    if (!m) throw Error('Expected a dielines-detail URL ending in a model number.');
    return m[1];
}
function save(path, value) {
    const tmp = path+'.'+randomUUID();
    fs.writeFileSync(tmp,JSON.stringify(value,null,2),{mode:0o600});
    fs.renameSync(tmp,path);
}
async function api(endpoint, args, rid) {
    const {PACDORA_APP_ID:id,PACDORA_APP_KEY:key}=process.env;
    if (!id || !key) throw Error('Live lookup requires local Dieline API credentials.');
    const headers={'x-pacdora-appid':id,'x-pacdora-appkey':key};
    if (rid) headers['x-pacdora-request-id']=rid;
    const res=await fetch('https://api.pacdora.com/api/v2/open/v2/'+endpoint+'?'+new URLSearchParams(args),
        {headers,redirect:'error',signal:AbortSignal.timeout(45000)});
    if (!res.ok) throw Error('API HTTP '+res.status);
    const body=await res.json();
    if (body.code!==200 || !body.data) throw Error('API error '+body.code);
    return body.data;
}
const signature = input=>JSON.stringify({...input,modelId:String(input.modelId)}, Object.keys(input).sort());
export async function extract(url, live=false) {
    const id=modelNumber(url), base=dir+'custom-25/', cache=dir+'links/';
    fs.mkdirSync(cache,{recursive:true,mode:0o700});
    const modelPath=cache+id+'.model.json';
    let model=read(modelPath,null) ?? read(dir+'models.json',[]).find(m=>String(m.modelId)===id);
    if (!model && process.env.PACDORA_APP_ID && process.env.PACDORA_APP_KEY) {
        const models=await api('models',{keyword:id,current:1,pageSize:60});
        model=models.find(m=>String(m.modelId)===id);
        if (model) save(modelPath,model);
    }
    const readings=[];
    for (const file of [...files(base),...files(base+'probes'),...files(dir).filter(f=>f.includes('/check-')),...files(cache).filter(f=>f.endsWith('.response.json'))]) {
        if (!file.includes(id)) continue;
        const r=read(file,{});
        if (String(r.input?.modelId)!==id || !r.response) continue;
        const operation=r.response.cutline ? 'svgs' : r.response.totalX!=null ? 'sizes' : null;
        if (operation) readings.push({operation,...r});
    }
    let calls=0;
    if (live) {
        if(!model || model.unit!=='mm') throw Error('No exact mm catalogue entry. No paid operation sent.');
        const {length,width,height}=model;
        const thickness=Number(process.env.BOARD_MM || model.minimumThickness);
        if (![length,width,height,thickness].every(n=>Number.isFinite(n)&&n>0)) throw Error('Missing dimensions or thickness.');
        const input={modelId:id,length,width,height,thickness,sizeType:'die-cut',bleed:3};
        const sig=signature(input);
        if (!readings.some(r=>r.operation==='svgs'&&signature(r.input)===sig)) {
            const usage=await api('die-line/usage',{});
            if (!usage.billing?.available || !(usage.availableCredits>=1)) throw Error('No credit available.');
            const file=cache+id+'-'+createHash('sha256').update(sig).digest('hex')+'.response.json';
            if (!fs.existsSync(file)) fs.writeFileSync(file,JSON.stringify({input,rid:randomUUID()}),{flag:'wx',mode:0o600});
            const job=read(file);
            if (!job.response) {
                job.response=await api('die-line/svgs',input,job.rid);
                job.time=new Date().toISOString();
                save(file,job);
                calls++;
            }
            readings.push({operation:'svgs',...job});
        }
    }
    const capture=read(dir+id+'/capture.json',{});
    if(!model&&!readings.length&&!capture.rows?.length) throw Error('No saved readings for '+id+'. Configure local API credentials for a catalogue lookup.');
    const materials=read(base+'after.json',[]).filter(r=>String(r.modelId)===id).map(r=>{
        const match=readings.find(x=>x.operation==='sizes'&&signature(x.input)===signature({
            modelId:id,length:r.length,width:r.width,height:r.height,thickness:r.thickness,sizeType:'die-cut',bleed:r.bleed
        }));
        return {localStock:r.stock,requestedMm:r.thickness,appliedMm:match?.response.applied?.thickness??null,
            sizeMm:[r.length,r.width,r.height],sheetMm:match?[match.response.totalX,match.response.totalY]:null};
    });
    const output=cache+id+'.json';
    save(output,{id,scope:'Model only. Link query parameters and private design state are excluded. Stock names come from the local picker.',model,materials,readings,savedEditorRows:capture.rows??[]});
    return {id,output,calls,materials:materials.length,svg:readings.filter(r=>r.operation==='svgs').length,sizes:readings.filter(r=>r.operation==='sizes').length,editorRows:capture.rows?.length??0};
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
    extract(process.argv[2]||'',process.argv.includes('--one-svg')).then(console.log).catch(e=>{console.error(e.message);process.exitCode=1});
}
