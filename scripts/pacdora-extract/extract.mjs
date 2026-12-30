#!/usr/bin/env node
// Pacdora bulk dieline extractor.
//
// Drives the user's own authorised Pacdora account via its JSON API (reverse-
// engineered 2026-12-29, see docs/pacdora-reverse-engineering/pacdora-api-pipeline.md)
// to fetch EXACT DXFs at any dimensions/material, with no manual browsing.
//
// Pipeline per (box, dims, material):
//   models/details -> createProject -> updateProject(dims) -> requestDxfExport
//   -> waitForExport -> downloadDxf -> parse overall WxH
//
// AUTH: set PACDORA_COOKIE in your shell (never committed). See pacdora-api.mjs.
//
// USAGE:
//   export PACDORA_COOKIE='...'
//   node scripts/pacdora-extract/extract.mjs <targets.json> [--out DIR] [--delay MS] [--dry]
//
// targets.json shape:
//   {
//     "out": "resources/js/fixtures/dielines/pacdora",   // optional default out dir
//     "targets": [
//       {
//         "nameKey": "square-box-with-lid-dieline-188260", // Pacdora detail slug
//         "slug": "square-box-with-lid",                    // optional label for filenames
//         "dims": [[120,120,161],[200,120,161],[120,200,161],[120,120,250]],
//         "sizeType": "dm"                                  // dm=Manufacture (default)
//         // "materials": [{ "scienceId": 103, "thickness": 0.5, "label": "white-350g-0.5" }]
//       }
//     ]
//   }
//
// If "materials" is omitted, the box's DEFAULT material/thickness is used (one DXF
// per dims). Provide "materials" to sweep grades/calipers (science ids come from the
// create response's supportSciences; resolve names via the api-pipeline doc).

import fs from 'node:fs';
import path from 'node:path';
import {
  getModelDetails, createProject, updateProject,
  requestDxfExport, waitForExport, downloadDxf, sleep,
} from './pacdora-api.mjs';
import { dxfBBox } from './dxf-bbox.mjs';

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--out') a.out = argv[++i];
    else if (t === '--delay') a.delay = +argv[++i];
    else if (t === '--dry') a.dry = true;
    else a._.push(t);
  }
  return a;
}

function sanitize(s) {
  return String(s).replace(/[^a-z0-9.-]+/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const targetsPath = args._[0];
  if (!targetsPath) {
    console.error('usage: node extract.mjs <targets.json> [--out DIR] [--delay MS] [--dry]');
    process.exit(2);
  }
  const cfg = JSON.parse(fs.readFileSync(targetsPath, 'utf8'));
  const outDir = path.resolve(args.out || cfg.out || 'pacdora-dxf-out');
  const delay = args.delay ?? 900; // throttle between exports (ms)
  if (!args.dry) fs.mkdirSync(outDir, { recursive: true });

  const results = [];
  for (const target of cfg.targets) {
    const { nameKey, dims, sizeType } = target;
    if (!nameKey || !Array.isArray(dims)) {
      console.warn(`skip: target needs nameKey and dims[] -> ${JSON.stringify(target)}`);
      continue;
    }
    if (args.dry) {
      const mats = target.materials || [{ label: 'default-material' }];
      console.log(`\n=== ${target.slug || nameKey} (nameKey ${nameKey}) ===`);
      for (const [L, W, H] of dims)
        for (const mat of mats)
          console.log(`    [dry] would export ${L}x${W}x${H}  ${mat.label || 'science' + mat.scienceId}`);
      continue;
    }

    let model;
    try {
      model = await getModelDetails(nameKey);
    } catch (e) {
      console.error(`[${nameKey}] details failed: ${e.message}`);
      continue;
    }
    const num = model.num;
    const label = target.slug || sanitize(model.name || nameKey);
    console.log(`\n=== ${label} (num ${num}, nameKey ${nameKey}) ===`);
    console.log(`    default ${model.length}x${model.width}x${model.height}  science ${model.science && model.science.id}`);

    let base;
    try {
      base = await createProject(model.id, `extract ${label}`);
    } catch (e) {
      console.error(`[${label}] createProject failed: ${e.message}`);
      continue;
    }

    const materials = target.materials || [{ scienceId: base.science_id, thickness: base.thickness, label: `science${base.science_id}` }];

    for (const [L, W, H] of dims) {
      for (const mat of materials) {
        const tag = `${L}x${W}x${H}_${mat.label || 'science' + mat.scienceId}`;
        const file = path.join(outDir, `${label}-${num}-${tag}.dxf`);
        if (fs.existsSync(file)) { console.log(`    skip (exists) ${tag}`); continue; }
        try {
          await updateProject(base, {
            length: L, width: W, height: H,
            thickness: mat.thickness, scienceId: mat.scienceId, sizeType,
          });
          const task = await requestDxfExport(base.id);
          const fin = await waitForExport(task.id);
          const dxf = await downloadDxf(fin.file_path);
          fs.writeFileSync(file, dxf);
          const bb = dxfBBox(dxf);
          const overall = bb ? `${bb.width} x ${bb.height}` : '??';
          console.log(`    ok ${tag}  overall ${overall} mm  (${(dxf.length / 1024).toFixed(1)} KB)`);
          results.push({ slug: label, num, nameKey, L, W, H,
            science_id: mat.scienceId, thickness: mat.thickness,
            overall_w: bb && bb.width, overall_h: bb && bb.height, file: path.relative(process.cwd(), file) });
        } catch (e) {
          console.error(`    FAIL ${tag}: ${e.message}`);
          results.push({ slug: label, num, nameKey, L, W, H, science_id: mat.scienceId, error: e.message });
        }
        await sleep(delay);
      }
    }
  }

  // results CSV next to the DXFs
  if (!args.dry && results.length) {
    const cols = ['slug', 'num', 'nameKey', 'L', 'W', 'H', 'science_id', 'thickness', 'overall_w', 'overall_h', 'file', 'error'];
    const csv = [cols.join(',')]
      .concat(results.map((r) => cols.map((c) => (r[c] == null ? '' : String(r[c]).includes(',') ? `"${r[c]}"` : r[c])).join(',')))
      .join('\n');
    const csvPath = path.join(outDir, 'results.csv');
    fs.writeFileSync(csvPath, csv + '\n');
    console.log(`\nwrote ${results.length} rows -> ${path.relative(process.cwd(), csvPath)}`);
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
