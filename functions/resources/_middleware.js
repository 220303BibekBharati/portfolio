/**
 * Resources area — Cloudflare Pages Function for /resources and /resources/*.
 *
 * Everyone:   /resources/ shows the library; GET /api/list and /view/<topic>/<doc> are public.
 * Owner:      after password login, the same /resources/ page also shows the upload panel and
 *             delete buttons. For visitors the server strips those parts out of the HTML, and
 *             POST /api/upload + /api/delete always require the owner session.
 *
 *   RESOURCES_PASSWORD   (secret)  owner password
 *   SESSION_SECRET       (secret, optional) extra random string to sign the login cookie
 *   RESOURCES_KV         (binding) KV namespace for documents + login throttling
 */

const COOKIE = '__Host-res_owner';
const SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 days
const DOC_PREFIX = 'doc:';
const MAX_DOC_BYTES = 25 * 1024 * 1024; // Cloudflare KV value limit

// Brute-force protection
const IP_FREE_ATTEMPTS = 5;            // failures allowed before an IP is locked
const IP_BASE_LOCK_SECONDS = 15 * 60;  // first lock 15 min, doubling each further failure (max 16 h)
const GLOBAL_MAX_FAILURES = 50;        // failures per hour across all IPs before login pauses
const GLOBAL_WINDOW_SECONDS = 60 * 60;

const encoder = new TextEncoder();

const BASE_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
};

const PRIVATE_HEADERS = {
    ...BASE_HEADERS,
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
};

const PUBLIC_HEADERS = {
    ...BASE_HEADERS,
    'Cache-Control': 'no-cache',
    'X-Frame-Options': 'SAMEORIGIN',
};

// Uploaded pages run sandboxed: scripts work, but they get an opaque origin, so they can never
// read the owner's session or call the upload/delete API, even if a document contains bad code.
const OWNER_BLOCK = /<!--OWNER-->[\s\S]*?<!--\/OWNER-->/g;
const VISITOR_BLOCK = /<!--VISITOR-->[\s\S]*?<!--\/VISITOR-->/g;

const VIEW_CSP = "sandbox allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads; frame-ancestors 'self'";

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/resources/, '') || '/';

    try {
        if (request.method === 'POST' && !sameOrigin(request, url)) {
            return json({ error: 'Cross-origin request blocked.' }, 403);
        }

        /* ---------- public ---------- */

        if (path === '/api/list') {
            if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
            if (!env.RESOURCES_KV) return json({ error: 'Storage is not connected yet.' }, 503, PUBLIC_HEADERS);
            return listDocs(env);
        }

        if (path.startsWith('/view/')) {
            return viewDoc(path.slice('/view/'.length), env, url.searchParams.get('embed') === '1');
        }

        if (path.startsWith('/read/')) {
            return readerPage(context, path.slice('/read/'.length));
        }

        if (path === '/api/login') {
            if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
            return login(request, env);
        }

        if (path === '/api/logout') {
            if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
            return new Response(null, {
                status: 303,
                headers: { Location: '/resources/', 'Set-Cookie': clearCookie(), ...PRIVATE_HEADERS },
            });
        }

        if (path === '/api/session') {
            return json({ owner: await isOwner(request, env) });
        }

        /* ---------- owner only ---------- */

        if (path === '/api/upload' || path === '/api/delete') {
            const problem = configProblem(env);
            if (problem) return json({ error: problem }, 503);
            if (!(await isOwner(request, env))) return json({ error: 'Owner login required' }, 401);
            if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
            return path === '/api/upload' ? upload(request, env) : remove(request, env);
        }

        // Owner login entry point: shows the password screen, or goes back to the library.
        if (path === '/admin' || path.startsWith('/admin/')) {
            const problem = configProblem(env);
            if (!problem && await isOwner(request, env)) {
                return new Response(null, { status: 303, headers: { Location: '/resources/', ...PRIVATE_HEADERS } });
            }
            return lockedPage(context, problem ? 503 : 401);
        }

        if (path.startsWith('/api/')) return json({ error: 'Not found' }, 404);

        // The library page: same URL for everyone, owner controls only sent to the owner.
        if (path === '/' || path === '/index.html') {
            const res = await context.next();
            if (!res.ok || !(res.headers.get('Content-Type') || '').includes('text/html')) {
                return withHeaders(res, PUBLIC_HEADERS);
            }
            const owner = !configProblem(env) && await isOwner(request, env);
            let html = await res.text();
            if (owner) {
                html = html.replace(VISITOR_BLOCK, '').replace('data-mode="public"', 'data-mode="admin"');
            } else {
                html = html.replace(OWNER_BLOCK, '');
            }
            return new Response(html, {
                status: 200,
                headers: { 'Content-Type': 'text/html; charset=utf-8', ...PUBLIC_HEADERS, 'Cache-Control': 'private, no-store' },
            });
        }

        // Other static files (app.js etc.)
        const res = await context.next();
        return withHeaders(res, PUBLIC_HEADERS);
    } catch (err) {
        return json({ error: 'Server error' }, 500);
    }
}

/* =========================================================
   Login
   ========================================================= */

function configProblem(env) {
    if (!env.RESOURCES_PASSWORD) return 'Owner password is not set (RESOURCES_PASSWORD).';
    if (!env.RESOURCES_KV) return 'Storage is not connected (RESOURCES_KV).';
    return null;
}

async function login(request, env) {
    const problem = configProblem(env);
    if (problem) return json({ error: problem }, 503);

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const now = Math.floor(Date.now() / 1000);

    const blocked = await checkThrottle(env, ip, now);
    if (blocked) {
        return json({ error: `Too many failed attempts. Try again in ${formatWait(blocked)}.` }, 429, { 'Retry-After': String(blocked) });
    }

    let password = '';
    try {
        const body = await request.json();
        password = typeof body.password === 'string' ? body.password : '';
    } catch {
        return json({ error: 'Bad request' }, 400);
    }

    const ok = await safeEqual(password, env.RESOURCES_PASSWORD, env);

    if (!ok) {
        await recordFailure(env, ip, now);
        await new Promise(r => setTimeout(r, 700 + Math.random() * 600));
        return json({ error: 'Incorrect password.' }, 401);
    }

    await env.RESOURCES_KV.delete(`auth:ip:${ip}`);

    const expires = now + SESSION_SECONDS;
    const nonce = base64url(crypto.getRandomValues(new Uint8Array(16)));
    const payload = `${expires}.${nonce}`;
    const token = `${payload}.${await sign(payload, env)}`;
    return json({ ok: true }, 200, {
        'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`,
    });
}

async function checkThrottle(env, ip, now) {
    const [ipRec, globalRec] = await Promise.all([
        env.RESOURCES_KV.get(`auth:ip:${ip}`, 'json'),
        env.RESOURCES_KV.get('auth:global', 'json'),
    ]);
    if (ipRec && ipRec.until > now) return ipRec.until - now;
    if (globalRec && globalRec.start + GLOBAL_WINDOW_SECONDS > now && globalRec.n >= GLOBAL_MAX_FAILURES) {
        return globalRec.start + GLOBAL_WINDOW_SECONDS - now;
    }
    return 0;
}

async function recordFailure(env, ip, now) {
    const ipKey = `auth:ip:${ip}`;
    const [ipRec, globalRec] = await Promise.all([
        env.RESOURCES_KV.get(ipKey, 'json'),
        env.RESOURCES_KV.get('auth:global', 'json'),
    ]);

    const n = (ipRec ? ipRec.n : 0) + 1;
    let until = 0;
    if (n >= IP_FREE_ATTEMPTS) {
        const doublings = Math.min(n - IP_FREE_ATTEMPTS, 6);
        until = now + IP_BASE_LOCK_SECONDS * 2 ** doublings;
    }
    const ipTtl = Math.max(until - now, 0) + 24 * 3600;

    const g = globalRec && globalRec.start + GLOBAL_WINDOW_SECONDS > now
        ? { start: globalRec.start, n: globalRec.n + 1 }
        : { start: now, n: 1 };

    await Promise.all([
        env.RESOURCES_KV.put(ipKey, JSON.stringify({ n, until }), { expirationTtl: ipTtl }),
        env.RESOURCES_KV.put('auth:global', JSON.stringify(g), { expirationTtl: GLOBAL_WINDOW_SECONDS + 60 }),
    ]);
}

function formatWait(seconds) {
    const m = Math.ceil(seconds / 60);
    if (m < 60) return `${m} minute${m === 1 ? '' : 's'}`;
    const h = Math.ceil(m / 60);
    return `${h} hour${h === 1 ? '' : 's'}`;
}

/* ---------- sessions ---------- */

async function isOwner(request, env) {
    if (configProblem(env)) return false;
    const token = readCookie(request, COOKIE);
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [expires, nonce, sig] = parts;
    if (!/^\d+$/.test(expires) || Number(expires) < Math.floor(Date.now() / 1000)) return false;
    const expected = await sign(`${expires}.${nonce}`, env);
    return constantTimeEqual(sig, expected);
}

// Signing key depends on the password (and SESSION_SECRET if set): changing either
// instantly signs out every device.
async function hmacKey(env) {
    const material = `${env.SESSION_SECRET || 'resources-session-v2'}|${env.RESOURCES_PASSWORD}`;
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(material));
    return crypto.subtle.importKey('raw', digest, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

async function sign(value, env) {
    const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), encoder.encode(value));
    return base64url(new Uint8Array(sig));
}

async function safeEqual(given, actual, env) {
    const [a, b] = await Promise.all([sign(`pw:${given}`, env), sign(`pw:${actual}`, env)]);
    return constantTimeEqual(a, b);
}

function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

/* ---------- cookies & origin ---------- */

function readCookie(request, name) {
    const header = request.headers.get('Cookie') || '';
    for (const part of header.split(';')) {
        const [k, ...v] = part.trim().split('=');
        if (k === name) return v.join('=');
    }
    return null;
}

function clearCookie() {
    return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

function sameOrigin(request, url) {
    const origin = request.headers.get('Origin');
    if (origin) return origin === url.origin;
    const fetchSite = request.headers.get('Sec-Fetch-Site');
    return !fetchSite || fetchSite === 'same-origin' || fetchSite === 'none';
}

/* =========================================================
   Documents
   ========================================================= */

async function listDocs(env) {
    const docs = [];
    let cursor;
    do {
        const page = await env.RESOURCES_KV.list({ prefix: DOC_PREFIX, cursor });
        for (const k of page.keys) {
            const id = k.name.slice(DOC_PREFIX.length);
            const [topicSlug] = id.split('/');
            const m = k.metadata || {};
            docs.push({
                id,
                url: `/resources/view/${id}`,
                readUrl: `/resources/read/${id}`,
                title: m.title || id.split('/')[1],
                topic: m.topic || topicSlug,
                topicSlug,
                size: m.size || 0,
                uploaded: m.uploaded || null,
            });
        }
        cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);

    docs.sort((a, b) => String(b.uploaded).localeCompare(String(a.uploaded)));
    return json({ docs }, 200, PUBLIC_HEADERS);
}

async function upload(request, env) {
    let form;
    try {
        form = await request.formData();
    } catch {
        return json({ error: 'Expected a multipart form upload.' }, 400);
    }

    const topic = String(form.get('topic') || '').trim().slice(0, 80);
    const topicSlug = slugify(topic);
    if (!topicSlug) return json({ error: 'Please enter a topic.' }, 400);

    const files = form.getAll('file').filter(f => f && typeof f === 'object' && 'arrayBuffer' in f);
    if (!files.length) return json({ error: 'Choose at least one .html file.' }, 400);

    const saved = [];
    const rejected = [];

    for (const file of files) {
        const name = file.name || 'document.html';
        if (!/\.html?$/i.test(name)) {
            rejected.push({ name, reason: 'Only .html / .htm files are allowed' });
            continue;
        }
        if (file.size > MAX_DOC_BYTES) {
            rejected.push({ name, reason: 'Larger than 25 MB' });
            continue;
        }

        const html = await file.text();
        const docSlug = slugify(name.replace(/\.html?$/i, '')) || 'document';
        const id = `${topicSlug}/${docSlug}`;
        const title = (extractTitle(html) || name.replace(/\.html?$/i, '')).slice(0, 200);

        await env.RESOURCES_KV.put(DOC_PREFIX + id, html, {
            metadata: { title, topic, size: file.size, uploaded: new Date().toISOString() },
        });
        saved.push({ id, title, url: `/resources/view/${id}` });
    }

    if (!saved.length) {
        return json({ saved, rejected, error: rejected.map(r => `${r.name}: ${r.reason}`).join('; ') }, 400);
    }
    return json({ saved, rejected });
}

async function remove(request, env) {
    let id = '';
    try {
        id = String((await request.json()).id || '');
    } catch {
        return json({ error: 'Bad request' }, 400);
    }
    if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(id)) return json({ error: 'Invalid document id' }, 400);
    await env.RESOURCES_KV.delete(DOC_PREFIX + id);
    return json({ ok: true });
}

function parseDocId(raw) {
    let decoded = '';
    try {
        decoded = decodeURIComponent(raw).replace(/\/+$/, '');
    } catch {
        return null;
    }
    return /^[a-z0-9-]+\/[a-z0-9-]+$/.test(decoded) ? decoded : null;
}

// Branded reader around a document: site header, title, actions, and the doc in a sandboxed frame.
async function readerPage(context, raw) {
    const { request, env } = context;
    const id = parseDocId(raw);
    let meta = null;
    if (id && env.RESOURCES_KV) {
        const found = await env.RESOURCES_KV.list({ prefix: DOC_PREFIX + id, limit: 10 });
        const key = found.keys.find(k => k.name === DOC_PREFIX + id);
        if (key) meta = key.metadata || {};
    }
    if (!meta) {
        return new Response(null, { status: 302, headers: { Location: '/resources/', ...PUBLIC_HEADERS } });
    }

    const tpl = await env.ASSETS.fetch(new URL('/resources/reader', request.url));
    if (!tpl.ok) return new Response('Reader unavailable', { status: 500, headers: PUBLIC_HEADERS });

    const data = {
        id,
        title: meta.title || id.split('/')[1],
        topic: meta.topic || id.split('/')[0],
        size: meta.size || 0,
        uploaded: meta.uploaded || null,
        src: `/resources/view/${id}`,
        embedSrc: `/resources/view/${id}?embed=1`,
        readUrl: `/resources/read/${id}`,
    };
    const html = (await tpl.text())
        .replaceAll('{{TITLE}}', () => escapeHtml(data.title))
        .replaceAll('{{TOPIC}}', () => escapeHtml(data.topic))
        .replace('{{DATA}}', () => JSON.stringify(data).replace(/</g, '\\u003c'));

    return new Response(html, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', ...PUBLIC_HEADERS },
    });
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Helper added only when a document is shown inside the reader (?embed=1). It hides a document's
// own top toolbar, reports its sections/pages to the reader, follows "go to section" and "print".
// The stored document itself is never modified.
const EMBED_HEAD = '<style id="reader-embed">body>header.toolbar{display:none!important}html{scroll-padding-top:16px!important}</style>';
const EMBED_SCRIPT = `<script id="reader-embed-js">(function(){
if(window.parent===window)return;
function post(m){m.__reader=1;try{parent.postMessage(m,"*")}catch(e){}}
function skip(n){return /^(INPUT|SELECT|BUTTON|A|OPTION|LABEL|SCRIPT|STYLE|SVG|IMAGE|PATH)$/i.test(n.tagName)||(n.closest&&n.closest("header.toolbar"))}
function sections(){
 var list=[].slice.call(document.querySelectorAll("[id][aria-label]")).filter(function(n){return !skip(n)});
 if(!list.length)list=[].slice.call(document.querySelectorAll("h1[id],h2[id]")).filter(function(n){return !skip(n)});
 return list.slice(0,200);
}
function init(){
 var nodes=sections();
 var pages=document.querySelectorAll(".page").length||0;
 post({type:"sections",pages:pages,items:nodes.map(function(n){return{id:n.id,label:(n.getAttribute("aria-label")||n.textContent||"").replace(/\\s+/g," ").trim().slice(0,140)}})});
 if("IntersectionObserver" in window&&nodes.length){
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)post({type:"active",id:e.target.id})})},{rootMargin:"-20% 0px -60% 0px",threshold:0});
  nodes.forEach(function(n){io.observe(n)});
 }
}
window.addEventListener("message",function(e){
 if(e.source!==window.parent||!e.data||!e.data.__reader)return;
 if(e.data.type==="goto"){var el=document.getElementById(e.data.id);if(el)el.scrollIntoView({behavior:"smooth",block:"start"})}
 if(e.data.type==="print")window.print();
});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();<\/script>`;

function injectEmbed(html) {
    const head = html.search(/<\/head>/i);
    if (head !== -1) html = html.slice(0, head) + EMBED_HEAD + html.slice(head);
    else html = EMBED_HEAD + html;
    const end = html.toLowerCase().lastIndexOf('</body>');
    return end !== -1 ? html.slice(0, end) + EMBED_SCRIPT + html.slice(end) : html + EMBED_SCRIPT;
}

async function viewDoc(id, env, embed = false) {
    const decoded = parseDocId(id);
    if (!decoded || !env.RESOURCES_KV) {
        return new Response('Not found', { status: 404, headers: PUBLIC_HEADERS });
    }
    let html = await env.RESOURCES_KV.get(DOC_PREFIX + decoded, 'text');
    if (html === null) {
        return new Response('Document not found', { status: 404, headers: PUBLIC_HEADERS });
    }
    if (embed) html = injectEmbed(html);
    return new Response(html, {
        headers: {
            ...BASE_HEADERS,
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': VIEW_CSP,
            'Cache-Control': 'no-cache',
        },
    });
}

/* =========================================================
   Helpers
   ========================================================= */

async function lockedPage(context, status) {
    const { request, env } = context;
    let body = null;
    try {
        if (env.ASSETS) {
            const res = await env.ASSETS.fetch(new URL('/locked', request.url));
            if (res.ok) body = await res.text();
        }
    } catch { /* fall through to inline page */ }

    if (!body) {
        body = '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Owner login</title><p style="font-family:sans-serif;padding:2rem">Owner area.</p>';
    }
    if (status === 503) {
        body = body.replace('data-state="locked"', 'data-state="unconfigured"');
    }
    return new Response(body, {
        status,
        headers: { 'Content-Type': 'text/html; charset=utf-8', ...PRIVATE_HEADERS },
    });
}

function extractTitle(html) {
    const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (!m) return '';
    return m[1]
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ').trim();
}

function slugify(s) {
    return String(s)
        .normalize('NFKD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        .slice(0, 60);
}

function base64url(bytes) {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function json(data, status = 200, extra = {}) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...PRIVATE_HEADERS, ...extra },
    });
}

function withHeaders(res, headers) {
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
    return out;
}
