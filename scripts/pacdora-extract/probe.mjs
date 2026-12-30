#!/usr/bin/env node
// Export is blocked on this account (quota 0), so probe for a NON-export endpoint that
// still returns real geometry — if one exists, the whole capture stays headless (no
// browser). Read-only: fetches public/demo geometry URLs only, creates nothing.
//
//   export PACDORA_COOKIE='...'   # already set in this shell
//   node scripts/pacdora-extract/probe.mjs [nameKey]

import { getModelDetails, getDemoProject } from './pacdora-api.mjs';

const nameKey = process.argv[2] || 'custom-dimensions-inserts-dividers-monolithic-dieline-310330';

const sizeOf = (j) => {
  if (!j || typeof j !== 'object') return null;
  if (j.totalX || j.totalY) return `totalX/Y ${j.totalX} x ${j.totalY}`;
  if (j.scene) return 'has .scene';
  return `keys: ${Object.keys(j).slice(0, 12).join(',')}`;
};

const m = await getModelDetails(nameKey);
console.log(`model ${m.name} (num ${m.num}, id ${m.id})`);
console.log(`demoProjectDataUrl: ${m.demoProjectDataUrl || '(none)'}`);

// 1) public baked geometry by num
try {
  const demo = await getDemoProject(m.num);
  console.log(`demoProject/${m.num}.json: ${demo ? sizeOf(demo) : '404 / none'}`);
} catch (e) { console.log(`demoProject/${m.num}.json: ${e.message}`); }

// 2) whatever demoProjectDataUrl points at
if (m.demoProjectDataUrl) {
  try {
    const url = m.demoProjectDataUrl.startsWith('//') ? 'https:' + m.demoProjectDataUrl : m.demoProjectDataUrl;
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    const j = await r.json().catch(() => null);
    console.log(`demoProjectDataUrl -> HTTP ${r.status}: ${j ? sizeOf(j) : 'non-json'}`);
    if (j && j.scene) console.log('  -> scene present: default geometry is fetchable headlessly for THIS box');
  } catch (e) { console.log(`demoProjectDataUrl fetch failed: ${e.message}`); }
}

console.log('\nNote: demo geometry (if any) is the DEFAULT size only. Per-size/per-thickness');
console.log('geometry on parametric boxes is computed in the browser, so sweeping sizes still');
console.log('needs the live page unless export credits are available.');
