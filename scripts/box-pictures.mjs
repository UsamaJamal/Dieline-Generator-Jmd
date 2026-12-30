/**
 * Makes every box's 3D picture once, ahead, so the editor and the box library show them at once instead of
 * drawing them one by one in each visitor's browser: public/images/boxes/{slug}.webp. Run it again after a box's
 * shape or default size changes (a box without a file is still drawn in the browser, as before).
 *
 *   node scripts/box-pictures.mjs [site, default http://localhost:8080] [only these slugs...]
 *
 * Needs Edge or Chrome on this machine (BROWSER=path to pick one). It opens the box library with ?draw-pictures,
 * which leaves out the pictures made so far, waits until the page has drawn every box and keeps what it drew.
 */
/* global process, Buffer */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [site = 'http://localhost:8080', ...only] = process.argv.slice(2);
const out = path.join(path.dirname(decodeURIComponent(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1')), '..', 'public', 'images', 'boxes'); 
const browsers = [
    process.env.BROWSER,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
].filter(Boolean);
const browser = browsers.find((b) => fs.existsSync(b));
if (!browser) throw new Error('No Edge or Chrome found: set BROWSER to one.');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 500);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'box-pictures-'));
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1400,900', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], { stdio: 'ignore' });

try {
    let page;
    for (let i = 0; i < 50 && !page; i++) {
        await sleep(300);
        page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => undefined);
    }
    if (!page) throw new Error('The browser did not start.');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const waiting = new Map();
    ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (!m.id) return;
        waiting.get(m.id)?.(m);
        waiting.delete(m.id);
    };
    const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
    const run = async (code) => (await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true })).result.result?.value;

    await send('Page.enable');
    await send('Page.navigate', { url: `${site}/boxes?draw-pictures` });
    await sleep(4000);
    // The boxes, and the pictures drawn so far (the page keeps them in the browser's storage, by box).
    const boxes = await run(`JSON.parse(document.getElementById('app').dataset.page).props.products.map((p) => ({ id: p.id, slug: p.slug }))`);
    if (!boxes?.length) throw new Error(`No boxes on ${site}/boxes.`);
    const wanted = boxes.filter((b) => !only.length || only.includes(b.slug));
    const drawn = () =>
        run(`Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('box-picture:')).map((k) => [JSON.parse(k.slice(12))[1], localStorage.getItem(k)]).filter(([key]) => key.startsWith('2:')).map(([key, image]) => [key.split(':')[1], image]))`);
    let pictures = {};
    let last = 0;
    let still = 0;
    for (let i = 0; i < 600; i++) {
        await sleep(1000);
        // Cards may only draw when visible; walk the page so every wanted box is seen.
        await run(`window.scrollTo(0, document.body.scrollHeight * ${(i % 10) / 9})`).catch(() => undefined);
        pictures = (await drawn()) ?? {};
        const count = wanted.filter((b) => pictures[b.id]).length;
        if (count !== last) {
            process.stdout.write(`\r${count} of ${wanted.length} drawn`);
            [last, still] = [count, 0];
        }
        if (count === wanted.length || ++still > 30) break;
    }
    process.stdout.write('\n');
    fs.mkdirSync(out, { recursive: true });
    let kept = 0;
    for (const box of wanted) {
        const image = pictures[box.id];
        if (!image?.startsWith('data:image/webp;base64,')) {
            console.log(`not drawn: ${box.slug}`);
            continue;
        }
        fs.writeFileSync(path.join(out, `${box.slug}.webp`), Buffer.from(image.slice(23), 'base64'));
        kept++;
    }
    console.log(`${kept} pictures in ${path.relative(process.cwd(), out) || out}`);
    await Promise.race([send('Browser.close'), sleep(2000)]);
    ws.close();
} finally {
    proc.kill();
    await sleep(500);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Windows may still hold the temp profile; leaving it is harmless. */ }
}
