#!/usr/bin/env node
// Drive Tosti Hero in a fresh headless Chrome over the DevTools protocol. Zero dependencies (Node >= 22).
// Clicks and keys are real input events at the element's position, not element.click().
// Usage: node drive.mjs --run <RUN> --steps <journey.json> [--label <name>]
//        node drive.mjs --which-chrome   (print the Chrome it would use, exit 2 if none; doctor.sh calls this)
// Writes <repo>/.verify/evidence/<RUN>/<label>/{log.json, NN-<shot>.png}. Exit 0 = every expect passed,
// no uncaught page exception, no CSP violation. Exit 1 otherwise. Exit 2 = harness problem.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
    return acc;
}, []));
const die = msg => { console.error(`drive.mjs: ${msg}`); process.exit(2); };
// $CHROME wins. Otherwise the first that exists: macOS Chrome, then Linux Chrome and Chromium, then Playwright's.
const CHROME_PATHS = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/opt/pw-browsers/chromium',   // Playwright's Chromium in Claude Code cloud containers
];
const chromeBin = process.env.CHROME || CHROME_PATHS.find(p => fs.existsSync(p));
if (process.argv.includes('--which-chrome')) {
    if (!chromeBin || !fs.existsSync(chromeBin)) die(`no Chrome found (tried ${process.env.CHROME ? '$CHROME' : CHROME_PATHS.join(', ')}); set CHROME`);
    console.log(chromeBin); process.exit(0);
}
if (!args.run || !args.steps) die('usage: node drive.mjs --run <RUN> --steps <journey.json> [--label <name>]');

const runDir = path.join(root, '.verify/runs', args.run);
const serverFile = path.join(runDir, 'server.json');
if (!fs.existsSync(serverFile)) die(`no server for run ${args.run}; run launch.sh first`);
const { url: base } = JSON.parse(fs.readFileSync(serverFile, 'utf8'));
const journey = JSON.parse(fs.readFileSync(args.steps, 'utf8'));
const steps = Array.isArray(journey) ? journey : journey.steps;
const label = args.label || path.basename(args.steps, '.json');
const outDir = path.join(root, '.verify/evidence', args.run, label);
fs.mkdirSync(outDir, { recursive: true });

if (!chromeBin || !fs.existsSync(chromeBin)) die(`Chrome not found (tried ${process.env.CHROME || CHROME_PATHS.join(', ')}); set CHROME`);
const profile = fs.mkdtempSync(path.join(runDir, 'chrome-'));
const chrome = spawn(chromeBin, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio',
    ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),   // Chrome refuses to start as root with its sandbox on (cloud containers run as root)
    'about:blank',
], { stdio: 'ignore' });
fs.appendFileSync(path.join(runDir, 'chrome.pids'), `${chrome.pid} ${profile}\n`);

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function devtoolsPort() {
    const f = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100; i++) {
        if (fs.existsSync(f)) { const [port, wsPath] = fs.readFileSync(f, 'utf8').split('\n'); if (wsPath) return `ws://127.0.0.1:${port}${wsPath}`; }
        await sleep(100);
    }
    throw new Error('Chrome did not open a DevTools port within 10s');
}

const log = { run: args.run, label, base, startedAt: new Date().toISOString(), steps: [], console: [], exceptions: [], csp: [], badResponses: [] };
let ws, nextId = 1, sessionId;
const pending = new Map();
const listeners = [];
function send(method, params = {}, toSession = true) {
    const id = nextId++;
    ws.send(JSON.stringify({ id, method, params, ...(toSession && sessionId ? { sessionId } : {}) }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject, method }));
}
const once = (method, timeout = 15000) => new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timed out waiting for ${method}`)), timeout);
    listeners.push({ method, fn: p => { clearTimeout(t); resolve(p); }, once: true });
});

async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
}
async function centerOf(selector) {
    // Wait until the element stops moving (open transitions, smooth scroll) so the click lands where it looks.
    const measure = () => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; })()`);
    let box = await measure();
    for (let i = 0; box && i < 40; i++) {
        await sleep(50);
        const next = await measure();
        const still = next && ['x', 'y', 'w', 'h'].every(k => Math.abs(next[k] - box[k]) < 0.5);
        box = next;
        if (still) break;
    }
    if (!box) throw new Error(`no element matches ${selector}`);
    if (!box.w || !box.h) throw new Error(`${selector} is not visible (zero size)`);
    return box;
}
const KEYS = { Escape: 27, Enter: 13, Tab: 9, ' ': 32, Shift: 16, ArrowLeft: 37, ArrowRight: 39, ArrowUp: 38, ArrowDown: 40 };
const CODES = { ' ': 'Space', Shift: 'ShiftLeft' };
function keyEvent(combo) {
    // "Control+z", "Shift+Meta+z": modifiers before the last +, the key after it.
    const parts = combo.length > 1 ? combo.split('+') : [combo], key = parts.pop() || '+';
    const modifiers = parts.reduce((m, p) => m | ({ Alt: 1, Control: 2, Meta: 4, Shift: 8 }[p] || 0), 0);
    const printable = key.length === 1;
    const code = CODES[key] ?? (printable ? (/[a-z]/i.test(key) ? `Key${key.toUpperCase()}` : undefined) : key);
    const vk = KEYS[key] ?? (printable ? key.toUpperCase().charCodeAt(0) : undefined);
    const text = modifiers & 6 ? undefined : printable ? key : key === 'Enter' ? '\r' : undefined;   // Enter needs '\r' to activate a focused button
    return { text, base: { modifiers, key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk } };
}
const keyDown = combo => { const { text, base } = keyEvent(combo); return send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) }); };
const keyUp = combo => send('Input.dispatchKeyEvent', { type: 'keyUp', ...keyEvent(combo).base });
async function press(combo) { await keyDown(combo); await keyUp(combo); }

// A real left click. `hold` (ms) keeps the button down between press and release, for press-and-hold controls.
async function mouseClick(x, y, hold = 0) {
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        if (type === 'mouseReleased' && hold) await sleep(hold);
        await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
    }
}

let shotN = 0, failed = false, lastStatus = null;
async function runStep(step) {
    if ('goto' in step) {
        lastStatus = null;
        const loaded = once('Page.loadEventFired');
        await send('Page.navigate', { url: new URL(step.goto, base).href });
        await loaded;
        return { status: lastStatus };
    }
    if ('viewport' in step) {
        const [width, height] = step.viewport.split('x').map(Number);
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!step.mobile });
        await send('Emulation.setTouchEmulationEnabled', { enabled: !!step.mobile });
        return { width, height, mobile: !!step.mobile };
    }
    if ('media' in step) {
        await send('Emulation.setEmulatedMedia', { features: Object.entries(step.media).map(([name, value]) => ({ name, value })) });
        return step.media;
    }
    // Runs in every document loaded after this step, before the page's own scripts: for events a page fires before
    // an `eval` could listen, such as pagereveal on the far side of a cross-document view transition.
    if ('init' in step) { await send('Page.addScriptToEvaluateOnNewDocument', { source: step.init }); return { init: step.init.length }; }
    // "javascript": false loads later pages with their scripts off; expect and eval still run.
    if ('javascript' in step) { await send('Emulation.setScriptExecutionDisabled', { value: !step.javascript }); return { javascript: step.javascript }; }
    if ('click' in step) {
        // A real pointer hits whatever is on top. Refuse to click if that is not the target (e.g. a fading overlay).
        let x, y, blocker;
        for (const until = Date.now() + 2000; ;) {
            ({ x, y } = await centerOf(step.click));
            blocker = await evaluate(`(() => { const t = document.querySelector(${JSON.stringify(step.click)}), h = document.elementFromPoint(${x}, ${y});
                return !h || t === h || t.contains(h) ? null : h.outerHTML.slice(0, 120); })()`);
            if (!blocker || Date.now() > until) break;
            await sleep(100);
        }
        if (blocker) throw new Error(`${step.click} is covered at (${Math.round(x)}, ${Math.round(y)}) by ${blocker}`);
        await mouseClick(x, y, step.hold);
        return { x: Math.round(x), y: Math.round(y), ...(step.hold ? { held: step.hold } : {}) };
    }
    if ('clickAt' in step) {
        // For canvas apps: a real click (or tap, with "touch": true) at a point the page computes, e.g. the game's
        // own world-to-screen helper. Refuses if the element on top there is not `hit` (default: any canvas).
        const pt = await evaluate(step.clickAt);
        if (!Array.isArray(pt) || pt.length < 2 || !pt.every(Number.isFinite)) throw new Error(`clickAt must return [x, y], got ${JSON.stringify(pt)}`);
        const [x, y] = pt, hit = step.hit || 'canvas';
        const top = await evaluate(`(() => { const h = document.elementFromPoint(${x}, ${y}); return h && h.matches(${JSON.stringify(hit)}) ? null : (h ? h.outerHTML.slice(0, 120) : 'nothing (off screen)'); })()`);
        if (top) throw new Error(`clickAt (${Math.round(x)}, ${Math.round(y)}) lands on ${top}, not ${hit}`);
        if (step.touch) {
            await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else await mouseClick(x, y, step.hold);
        return { x: Math.round(x), y: Math.round(y), touch: !!step.touch, ...(step.hold ? { held: step.hold } : {}) };
    }
    if ('hover' in step) {
        const [x, y] = await evaluate(step.hover);
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
        return { x: Math.round(x), y: Math.round(y) };
    }
    if ('key' in step) { await press(step.key); return { key: step.key }; }
    if ('keyDown' in step) { await keyDown(step.keyDown); return { held: step.keyDown }; }
    if ('keyUp' in step) { await keyUp(step.keyUp); return { released: step.keyUp }; }
    if ('drag' in step) {
        // A real press at [x1, y1], eight moves, and a release at [x2, y2], for controls that read a held pointer.
        const pts = await evaluate(step.drag);
        if (!Array.isArray(pts) || pts.length < 4 || !pts.every(Number.isFinite)) throw new Error(`drag must return [x1, y1, x2, y2], got ${JSON.stringify(pts)}`);
        const [x1, y1, x2, y2] = pts, hit = step.hit || 'canvas';
        const top = await evaluate(`(() => { const h = document.elementFromPoint(${x1}, ${y1}); return h && h.matches(${JSON.stringify(hit)}) ? null : (h ? h.outerHTML.slice(0, 120) : 'nothing (off screen)'); })()`);
        if (top) throw new Error(`drag starts at (${Math.round(x1)}, ${Math.round(y1)}) on ${top}, not ${hit}`);
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1, button: 'none' });
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', buttons: 1, clickCount: 1 });
        for (let i = 1; i <= 8; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + (x2 - x1) * i / 8, y: y1 + (y2 - y1) * i / 8, button: 'left', buttons: 1 }); await sleep(30); }
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', buttons: 0, clickCount: 1 });
        return { from: [Math.round(x1), Math.round(y1)], to: [Math.round(x2), Math.round(y2)] };
    }
    if ('wheel' in step) {
        // A real wheel turn at [x, y] by deltaY pixels. "ctrl": true holds Control, which is how a trackpad pinch arrives.
        const pts = await evaluate(step.wheel);
        if (!Array.isArray(pts) || pts.length < 3 || !pts.every(Number.isFinite)) throw new Error(`wheel must return [x, y, deltaY], got ${JSON.stringify(pts)}`);
        const [x, y, deltaY] = pts, hit = step.hit || 'canvas';
        const top = await evaluate(`(() => { const h = document.elementFromPoint(${x}, ${y}); return h && h.matches(${JSON.stringify(hit)}) ? null : (h ? h.outerHTML.slice(0, 120) : 'nothing (off screen)'); })()`);
        if (top) throw new Error(`wheel at (${Math.round(x)}, ${Math.round(y)}) is on ${top}, not ${hit}`);
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
        await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY, modifiers: step.ctrl ? 2 : 0 });
        return { at: [Math.round(x), Math.round(y)], deltaY, ctrl: !!step.ctrl };
    }
    if ('type' in step) { await send('Input.insertText', { text: step.type }); return { typed: step.type.length }; }
    if ('scroll' in step) { await centerOf(step.scroll); return { scrolled: step.scroll }; }
    if ('sleep' in step) { await sleep(step.sleep); return { slept: step.sleep }; }
    if ('waitFor' in step) {
        const until = Date.now() + (step.timeout ?? 5000);
        while (Date.now() < until) { if (await evaluate(step.waitFor).catch(() => false)) return { met: true }; await sleep(100); }
        throw new Error(`waitFor timed out: ${step.waitFor}`);
    }
    if ('expectStatus' in step) {
        if (lastStatus !== step.expectStatus) throw new Error(`expected HTTP ${step.expectStatus} for the last goto, got ${lastStatus}`);
        return { status: lastStatus };
    }
    if ('eval' in step) return { value: await evaluate(step.eval) };
    if ('expect' in step) {
        const value = await evaluate(step.expect);
        if (!value) throw new Error(`expected truthy: ${step.expect} (got ${JSON.stringify(value)})`);
        return { value };
    }
    if ('shot' in step) {
        // Let finite transitions/animations finish so the picture shows the settled state (infinite loops are ignored).
        const settled = `document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity)`;
        for (const until = Date.now() + 3000; Date.now() < until && !(await evaluate(settled)); ) await sleep(100);
        const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!step.fullPage });
        const file = path.join(outDir, `${String(++shotN).padStart(2, '0')}-${step.shot}.png`);
        fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
        return { file: path.relative(root, file) };
    }
    throw new Error(`unknown step ${JSON.stringify(step)}`);
}

try {
    ws = new WebSocket(await devtoolsPort());
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('DevTools socket failed')); });
    ws.onmessage = ({ data }) => {
        const msg = JSON.parse(data);
        if (msg.id && pending.has(msg.id)) {
            const { resolve, reject, method } = pending.get(msg.id); pending.delete(msg.id);
            return msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result);
        }
        const p = msg.params || {};
        if (msg.method === 'Network.responseReceived') {
            if (p.type === 'Document' && lastStatus === null) lastStatus = p.response.status;
            if (p.response.status >= 400) log.badResponses.push({ status: p.response.status, url: p.response.url.replace(base, '') });
        }
        if (msg.method === 'Runtime.exceptionThrown') log.exceptions.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
        if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type))
            log.console.push({ type: p.type, text: p.args.map(a => a.value ?? a.description).join(' ') });
        if (msg.method === 'Log.entryAdded') {
            const e = p.entry;
            if (/Content Security Policy/i.test(e.text)) log.csp.push(e.text);
            else if (e.level === 'error') log.console.push({ type: `log:${e.source}`, text: e.text, url: e.url?.replace(base, '') });
        }
        for (let i = listeners.length - 1; i >= 0; i--) if (listeners[i].method === msg.method) { listeners[i].fn(p); if (listeners[i].once) listeners.splice(i, 1); }
    };
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, false);
    ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }, false));
    await send('Browser.grantPermissions', { origin: base, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }, false);
    for (const d of ['Page', 'Runtime', 'Log', 'Network']) await send(`${d}.enable`);
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });

    for (const [i, step] of steps.entries()) {
        const t0 = Date.now();
        const entry = { n: i + 1, step };
        try { Object.assign(entry, { ok: true }, await runStep(step)); }
        catch (err) { Object.assign(entry, { ok: false, error: err.message }); failed = true; }
        entry.ms = Date.now() - t0;
        log.steps.push(entry);
        console.log(`${entry.ok ? 'ok  ' : 'FAIL'} ${String(i + 1).padStart(2)} ${step.label || Object.keys(step)[0]}${entry.error ? ` — ${entry.error}` : ''}`);
    }
} catch (err) {
    log.harnessError = err.message; console.error(`drive.mjs: ${err.message}`);
} finally {
    if (log.exceptions.length) { failed = true; console.log(`FAIL page exceptions: ${log.exceptions.length}`); }
    if (log.csp.length) { failed = true; console.log(`FAIL CSP violations: ${log.csp.length}`); }
    log.passed = !failed && !log.harnessError;
    log.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(log, null, 2));
    try { await send('Browser.close', {}, false); } catch {}
    await sleep(300);
    try { process.kill(chrome.pid); } catch {}
    const pidsFile = path.join(runDir, 'chrome.pids');
    if (fs.existsSync(pidsFile)) fs.writeFileSync(pidsFile, fs.readFileSync(pidsFile, 'utf8').split('\n').filter(l => l && !l.startsWith(`${chrome.pid} `)).map(l => l + '\n').join(''));
    fs.rmSync(profile, { recursive: true, force: true });
    console.log(`${log.passed ? 'PASSED' : 'FAILED'} evidence: ${path.relative(root, outDir)}`);
    process.exit(log.harnessError ? 2 : failed ? 1 : 0);
}
