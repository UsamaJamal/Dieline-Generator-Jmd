// Pacdora API client for the bulk dieline extractor.
//
// AUTH: all calls are authenticated with the user's own Pacdora session cookie,
// read from the PACDORA_COOKIE environment variable at runtime. The cookie is a
// credential and is NEVER written to the repo, logged, or printed. Set it in your
// shell for the current session only, e.g.:
//
//   export PACDORA_COOKIE='<paste the Cookie header from a logged-in pacdora.com request>'
//
// Everything here mirrors the exact calls the pacdora.com web app makes; it drives
// the user's own authorised account. Be a good citizen: keep concurrency low and
// throttle (see extract.mjs). Nothing here bypasses auth, captchas, or payment.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load PACDORA_COOKIE from a local, git-ignored .env file (scripts/pacdora-extract/.env)
// when it is not already set in the shell. The .env holds the user's own session cookie
// (the same credential as before, just stored once instead of re-pasted each run); it is
// listed in .gitignore and is read only here, at runtime. Nothing prints or logs its value.
(function loadLocalEnv() {
  if (process.env.PACDORA_COOKIE) return;
  try {
    const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env');
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (!(m[1] in process.env)) process.env[m[1]] = v;
    }
  } catch { /* no .env file: fall back to the shell environment */ }
})();

const BASE = 'https://www.pacdora.com';

function requireCookie() {
  const c = process.env.PACDORA_COOKIE;
  if (!c || c.trim().length < 20) {
    throw new Error(
      'PACDORA_COOKIE is missing or too short. Copy the Cookie header from a ' +
      'logged-in request on pacdora.com, then EITHER set it for one run:\n' +
      "  export PACDORA_COOKIE='...'\n" +
      'OR put it once in scripts/pacdora-extract/.env (git-ignored) as:\n' +
      "  PACDORA_COOKIE='...'\n" +
      'If you still get 401, the cookie has expired or you are logged out: ' +
      're-copy it from a fresh logged-in request.\n');
  }
  return c.trim();
}

function headers(extra = {}) {
  return {
    'accept': 'application/json',
    'content-type': 'application/json',
    'origin': BASE,
    'referer': BASE + '/',
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0 Safari/537.36',
    'cookie': requireCookie(),
    ...extra,
  };
}

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: headers(),
    body: body == null ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${method} ${path}: ${text.slice(0, 200)}`);
  }
  if (json && json.code && json.code !== 200) {
    throw new Error(`API code ${json.code} (${json.msg}) on ${method} ${path}`);
  }
  return json ? json.data : text;
}

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// --- pipeline steps (each = one captured pacdora.com endpoint) -------------

// GET /api/v2/models/details?nameKey=<slug>  -> model metadata
export async function getModelDetails(nameKey) {
  return api(`/api/v2/models/details?nameKey=${encodeURIComponent(nameKey)}`);
}

// cloud.pacdora.com/demoProject/<num>.json  -> baked default geometry (not all models)
export async function getDemoProject(num) {
  const res = await fetch(`https://cloud.pacdora.com/demoProject/${num}.json`, {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) return null;
  return res.json();
}

// POST /api/v2/projects  -> creates a working project bound to the model, returns its state
export async function createProject(modelInternalId, projectName) {
  return api('/api/v2/projects', {
    method: 'POST',
    body: {
      model_id: modelInternalId, // NOTE: model's internal `id`, NOT its public num
      project_type: 4,
      type: 'dieline',
      project_name: projectName || 'extract',
      operationId: uuid(),
      operationRetry: false,
    },
  });
}

// PUT /api/v2/projects  -> sets dims / thickness / material (science_id) / size mode
// `base` is the object returned by createProject (carries layer, inless, outless...).
export async function updateProject(base, { length, width, height, thickness, scienceId, sizeType }) {
  const id = base.id;
  const t = thickness == null ? base.thickness : thickness;
  const sid = scienceId == null ? base.science_id : scienceId;
  const layer = JSON.parse(JSON.stringify(base.layer || {}));
  if (layer.traditional) {
    layer.traditional.thickness = t;
    layer.traditional.science_id = sid;
  }
  const body = {
    ...base,              // carry every field the app round-trips
    id,
    project_id: id,
    length, width, height,
    thickness: t,
    science_id: sid,
    size_type: sizeType || base.size_type || 'dm',
    bleed: base.bleedline != null ? base.bleedline : base.bleed,
    inless: base.inless,
    layer,
  };
  return api('/api/v2/projects', { method: 'PUT', body });
}

// GET /api/v2/box/export/task/count  -> { limit, count }  (export allowance; no export used)
export async function getExportQuota() {
  return api('/api/v2/box/export/task/count');
}

// POST /api/v2/box/export/dxf {id}  -> { id: taskId }
export async function requestDxfExport(projectId) {
  return api('/api/v2/box/export/dxf', { method: 'POST', body: { id: projectId } });
}

// GET /api/v2/box/export/task/record  -> { running:[], finished:[{id,file_path,status,...}] }
export async function getExportTasks() {
  return api('/api/v2/box/export/task/record');
}

// Poll task/record until the given taskId is finished (status 2), return its file_path.
export async function waitForExport(taskId, { tries = 20, intervalMs = 1500 } = {}) {
  for (let i = 0; i < tries; i++) {
    await sleep(intervalMs);
    const d = await getExportTasks();
    const all = [...(d.finished || []), ...(d.running || [])];
    const t = all.find((x) => x.id === taskId);
    if (t && t.status === 2 && t.file_path) return t;
  }
  throw new Error(`export task ${taskId} did not finish in time`);
}

// Download the DXF bytes from the CDN file_path returned by task/record.
export async function downloadDxf(filePath) {
  const url = filePath.startsWith('//') ? 'https:' + filePath : filePath;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`DXF download HTTP ${res.status}`);
  return res.text();
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// GET /api/v2/project/knife  -> the drawing the editor shows for a project (uses no export):
// ccalMap.traditional = the thickest board Pacdora draws at this size, openParams = every Details field with its
// value, min and max, size / knifeSize / outSize = the inside, manufacture and outside sizes.
export async function getProjectKnife(projectId, bleed = 5) {
  return api(`/api/v2/project/knife?id=${encodeURIComponent(projectId)}&bleed=${bleed}&export_type=project`);
}
