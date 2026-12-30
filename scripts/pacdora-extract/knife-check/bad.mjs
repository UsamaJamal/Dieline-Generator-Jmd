import fs from 'node:fs'; const [f,n=30]=process.argv.slice(2); const r=JSON.parse(fs.readFileSync('scan/'+f+'.res.json'));
r.map((o,i)=>[i,o]).filter(([,o])=>!(o.cut<=.06&&o.crease<=.06)).slice(0,+n).forEach(([i,o])=>console.log(i,o.t,(o.got||[]).join('x'),o.refused||o.error||'',o.cut,o.crease,JSON.stringify(o.parts),o.count,o.changed||''));
