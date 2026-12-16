#!/usr/bin/env node
// Local stand-in for Vercel, for verification only. Zero dependencies.
// Applies vercel.json the way production does: redirects, then the filesystem,
// then rewrites, with the configured headers (including the CSP) on every response.
// .vercelignore'd paths 404, as they are never deployed.
// Usage: node serve.mjs --run-dir <dir> [--port 0]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
    return acc;
}, []));
const runDir = args['run-dir'];
if (!runDir) { console.error('serve.mjs: --run-dir is required'); process.exit(2); }

const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const ignored = fs.existsSync(path.join(root, '.vercelignore'))
    ? fs.readFileSync(path.join(root, '.vercelignore'), 'utf8').split('\n').map(s => s.trim().replace(/^\/|\/$/g, '')).filter(Boolean)
    : [];

// Vercel source patterns: path-to-regexp params (:name, :name*) plus raw regex groups.
function compile(source) {
    const re = source
        .replace(/:(\w+)\*/g, '(?<$1>.*)')
        .replace(/:(\w+)/g, '(?<$1>[^/]+)');
    return new RegExp(`^${re}$`);
}
const rules = kind => (config[kind] || []).map(r => ({ ...r, re: compile(r.source) }));
const redirects = rules('redirects');
const rewrites = rules('rewrites');
const headerRules = rules('headers');
const fill = (dest, groups = {}) => dest.replace(/:(\w+)\*?/g, (m, k) => groups[k] ?? m);

const types = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
    '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
    '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm', '.webmanifest': 'application/manifest+json',
};

function resolveFile(urlPath) {
    const rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
    const segs = rel.split('/');
    if (segs.some(s => s === '..' || s.startsWith('.'))) return null;
    if (ignored.some(ig => rel === ig || rel.startsWith(ig + '/'))) return null;
    let file = path.join(root, rel);
    if (!file.startsWith(root)) return null;
    try {
        if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        // A directory's index.html is ignored if its own path is (it is never deployed).
        const relFile = path.relative(root, file).split(path.sep).join('/');
        if (ignored.some(ig => relFile === ig || relFile.startsWith(ig + '/'))) return null;
        return fs.statSync(file).isFile() ? file : null;
    } catch { return null; }
}

function sendFile(res, file, status = 200) {
    res.writeHead(status, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local');
    let p = url.pathname;
    res.setHeader('X-Verify-Root', root);
    res.setHeader('X-Verify-Pid', String(process.pid));
    for (const h of headerRules) if (h.re.test(p)) for (const { key, value } of h.headers) res.setHeader(key, value);

    try {
        if (config.trailingSlash === false && p.length > 1 && p.endsWith('/')) {
            res.writeHead(308, { Location: p.replace(/\/+$/, '') + url.search }); return res.end();
        }
        for (const r of redirects) {
            const m = p.match(r.re);
            if (m) { res.writeHead(r.permanent ? 308 : 307, { Location: fill(r.destination, m.groups) }); return res.end(); }
        }
        let file = resolveFile(p);
        if (!file) {
            for (const r of rewrites) {
                const m = p.match(r.re);
                if (!m) continue;
                const dest = fill(r.destination, m.groups);
                if (/^https?:/.test(dest)) {
                    // Another repo's deployment. Not served locally; verify it on its own project.
                    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Verify-External': dest });
                    return res.end(`verify-tosti-hero: ${p} is an external rewrite to ${dest}; it is not served locally.\n`);
                }
                file = resolveFile(dest);
                break;
            }
        }
        if (file) return sendFile(res, file);
        const notFound = resolveFile('/404.html');
        if (notFound) return sendFile(res, notFound, 404);
        res.writeHead(404); res.end('Not found');
    } catch (err) {
        console.error(err);
        if (!res.headersSent) res.writeHead(500);
        res.end('verify-tosti-hero serve error');
    }
});

server.listen(Number(args.port || 0), '127.0.0.1', () => {
    const { port } = server.address();
    const state = { pid: process.pid, port, url: `http://127.0.0.1:${port}`, root, startedAt: new Date().toISOString() };
    fs.writeFileSync(path.join(runDir, 'server.json'), JSON.stringify(state, null, 2));
    console.log(`READY ${state.url}`);
});
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
