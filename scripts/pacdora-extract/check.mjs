#!/usr/bin/env node
// Pre-flight for the Pacdora extractor: confirms the cookie works and shows the
// export allowance, WITHOUT spending an export. Run this before extract.mjs.
//
//   export PACDORA_COOKIE='...'          # in YOUR shell; never pasted into chat
//   node scripts/pacdora-extract/check.mjs [nameKey]
//
// Prints: export quota (limit/count) and the default geometry of one model, so you
// can tell at a glance whether the DXF pipeline is usable on this account right now.

import { getExportQuota, getModelDetails } from './pacdora-api.mjs';

const nameKey = process.argv[2] || 'custom-dimensions-inserts-dividers-monolithic-dieline-310330';

try {
  const q = await getExportQuota();
  // limit 0 means "no cap" (Pro/unlimited), NOT zero — confirmed: exports succeed with limit 0.
  const unlimited = !q.limit || q.limit <= 0;
  const left = unlimited ? Infinity : q.limit - (q.count ?? 0);
  console.log(`export quota: used ${q.count}, limit ${q.limit}  ->  ${unlimited ? 'unlimited ✓' : left > 0 ? left + ' left ✓' : 'NONE LEFT ✗'}`);

  const m = await getModelDetails(nameKey);
  console.log(`model ok: ${m.name} (num ${m.num}, internal id ${m.id})`);
  console.log(`  default ${m.length}x${m.width}x${m.height} mm, science ${m.science && m.science.id} (${m.science && m.science.name})`);
  console.log(left > 0
    ? '\nReady. Run:  node scripts/pacdora-extract/extract.mjs scripts/pacdora-extract/targets.310330.json'
    : '\nExport is at 0 on this account, so the DXF route is blocked. Tell me and I will capture the exact geometry from the live page instead.');
} catch (e) {
  console.error('FAILED:', e.message);
  console.error('\nIf this says auth/401/login, the cookie is missing or expired — set a fresh PACDORA_COOKIE in this shell and retry.');
  process.exit(1);
}
