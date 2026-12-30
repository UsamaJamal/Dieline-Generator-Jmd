import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = (p) => JSON.parse(readFileSync(p));
const cfg = read('188260.json');
const jobs = new Map();
for (const [stock, thickness] of read('chrome-live.json')) {
    for (const [length, width, height] of [...cfg.sizes, ...(cfg.extra[stock] ?? [])]) {
        const input = { modelId: cfg.id, length, width, height, thickness, sizeType: 'die-cut', bleed: stock.startsWith('corrugated-') ? 5 : 3 };
        const key = JSON.stringify(input);
        if (!jobs.has(key)) jobs.set(key, { input, stocks: [] });
        jobs.get(key).stocks.push(stock);
    }
}
console.log(jobs.size, 'unique inputs per operation. Shared thickness and bleed reuse the same response.');
if (process.argv.includes('--plan')) process.exit(0);
const id = process.env.PACDORA_APP_ID,
    secret = process.env.PACDORA_APP_KEY;
if (!/^dlv2_[a-f0-9]{20}$/.test(id) || !secret?.startsWith('dlv2_sk_')) throw Error('Set Dieline API credentials privately');
const base = 'https://api.pacdora.com/api/v2/open/v2/';
async function request(path, query = {}, requestId) {
    const headers = { 'x-pacdora-appid': id, 'x-pacdora-appkey': secret };
    if (requestId) headers['x-pacdora-request-id'] = requestId;
    const res = await fetch(base + path + '?' + new URLSearchParams(query), { headers, redirect: 'error', signal: AbortSignal.timeout(45000) });
    if (!res.ok) throw Error(path + ' HTTP ' + res.status);
    const body = await res.json();
    if (body.code !== 200 || !body.data) throw Error(path + ' code ' + Number(body.code));
    return body.data;
}
const info = await request('info');
const usage = await request('die-line/usage');
const models = await request('models', { keyword: cfg.id, current: 1, pageSize: 60 });
console.log('Available credits', usage.availableCredits);
if (!models.some((m) => String(m.modelId) === cfg.id)) throw Error('188260 not listed for this application');
console.log('188260 available');
const action = process.argv[2];
if (!action) process.exit(0);
const limit = Number(process.argv[3]);
if (!['sizes', 'svgs'].includes(action) || !Number.isSafeInteger(limit) || limit < 1) throw Error('Specify sizes or svgs and a positive credit cap');
if (!info.billing?.available || !usage.billing?.available || !Number.isFinite(usage.availableCredits) || usage.availableCredits < limit)
    throw Error('Check billing and available credits');
const folder = 'results/188260/api/';
mkdirSync(folder, { recursive: true });
let used = 0;
for (const [key, { input, stocks }] of jobs) {
    const file =
        folder +
        action +
        '-' +
        createHash('sha256')
            .update(id + key)
            .digest('hex') +
        '.json';
    const state = existsSync(file) ? read(file) : { input, stocks, requestId: randomUUID() };
    if (state.response) continue;
    if (used >= limit) break;
    const save = () => {
        writeFileSync(file + '.tmp', JSON.stringify(state));
        renameSync(file + '.tmp', file);
    };
    save();
    state.response = await request('die-line/' + action, input, state.requestId);
    state.time = new Date().toISOString();
    save();
    used++;
    console.log(used, action, stocks, input.length, input.width, input.height);
}
