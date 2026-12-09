/**
 * Private resources area — runs on Cloudflare Pages Functions for /resources and /resources/*.
 *
 * Everything under /resources is locked behind a password that lives ONLY in Cloudflare
 * (environment secret RESOURCES_PASSWORD). Uploaded HTML documents are stored in a
 * Cloudflare KV namespace bound as RESOURCES_KV — never in the public GitHub repo.
 *
 * Routes (all relative to /resources):
 *   POST /api/login           { password }            -> sets session cookie
 *   POST /api/logout                                  -> clears session cookie
 *   GET  /api/list                                    -> topics + documents
 *   POST /api/upload          multipart: topic, file[] -> stores HTML docs
 *   POST /api/delete          { key }                 -> removes a doc
 *   GET  /view/<topic>/<doc>                          -> serves an uploaded HTML doc
 *   anything else                                     -> static files in /resources (dashboard)
 */

const COOKIE = '__Host-res_session';
const SESSION_SECONDS = 60 * 60 * 24 * 14; // 14 days
const DOC_PREFIX = 'doc:';
const MAX_DOC_BYTES = 25 * 1024 * 1024; // Cloudflare KV value limit
const encoder = new TextEncoder();

const PRIVATE_HEADERS = {
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'same-origin',
};

// Uploaded pages run sandboxed: scripts work, but they get an opaque origin, so they can't
// touch the session or call this API even if a document contains third-party code.
const VIEW_CSP = 'sandbox allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads';

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/resources/, '') || '/';

    try {
        if (!env.RESOURCES_PASSWORD) {
            return lockedPage(context, 503);
        }

        if (request.method === 'POST' && !sameOrigin(request, url)) {
            return json({ error: 'Cross-origin request blocked.' }, 403);
        }

        if (path === '/api/login') {
            if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
            return login(request, env);
        }

        if (path === '/api/logout') {
            return new Response(null, {
                status: 303,
                headers: { Location: '/resources/', 'Set-Cookie': clearCookie(), ...PRIVATE_HEADERS },
            });
        }

        const authed = await isAuthenticated(request, env);
        if (!authed) {
            if (path.startsWith('/api/')) return json({ error: 'Locked' }, 401);
            return lockedPage(context, 401);
        }

        if (path.startsWith('/api/')) {
            if (!env.RESOURCES_KV) {
                return json({ error: 'Storage is not connected yet. Bind a KV namespace named RESOURCES_KV in Cloudflare Pages settings.' }, 503);
            }
            if (path === '/api/list' && request.method === 'GET') return listDocs(env);
            if (path === '/api/upload' && request.method === 'POST') return upload(request, env);
            if (path === '/api/delete' && request.method === 'POST') return remove(request, env);
            return json({ error: 'Not found' }, 404);
        }

        if (path.startsWith('/view/')) {
            return viewDoc(path.slice('/view/'.length), env);
        }

        // Authenticated: serve the static dashboard files, never cached by shared caches.
        const res = await context.next();
        return withHeaders(res, PRIVATE_HEADERS);
    } catch (err) {
        return json({ error: 'Server error', detail: String(err && err.message || err) }, 500);
    }
}

/* ---------------- auth ---------------- */

async function login(request, env) {
    let password = '';
    try {
        const body = await request.json();
        password = typeof body.password === 'string' ? body.password : '';
    } catch {
        return json({ error: 'Bad request' }, 400);
    }

    const ok = await safeEqual(password, env.RESOURCES_PASSWORD, env);
    if (!ok) {
        // Slow down guessing.
        await new Promise(r => setTimeout(r, 900));
        return json({ error: 'Incorrect password' }, 401);
    }

    const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
    const token = `${expires}.${await sign(String(expires), env)}`;
    return json({ ok: true }, 200, {
        'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`,
    });
}

async function isAuthenticated(request, env) {
    const token = readCookie(request, COOKIE);
    if (!token) return false;
    const [expires, sig] = token.split('.');
    if (!expires || !sig || !/^\d+$/.test(expires)) return false;
    if (Number(expires) < Math.floor(Date.now() / 1000)) return false;
    const expected = await sign(expires, env);
    return constantTimeEqual(sig, expected);
}

// Key changes whenever the password changes, so changing it logs out every session.
async function hmacKey(env) {
    const secret = `${env.RESOURCES_PASSWORD}|${env.SESSION_SECRET || 'resources-v1'}`;
    return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

async function sign(value, env) {
    const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), encoder.encode(value));
    return base64url(new Uint8Array(sig));
}

async function safeEqual(given, actual, env) {
    // Compare HMACs of both values so timing doesn't leak the password length or content.
    const [a, b] = await Promise.all([sign(`pw:${given}`, env), sign(`pw:${actual}`, env)]);
    return constantTimeEqual(a, b);
}

function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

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

/* ---------------- documents ---------------- */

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
    return json({ docs });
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

async function viewDoc(id, env) {
    id = decodeURIComponent(id).replace(/\/+$/, '');
    if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(id) || !env.RESOURCES_KV) {
        return new Response('Not found', { status: 404, headers: PRIVATE_HEADERS });
    }
    const html = await env.RESOURCES_KV.get(DOC_PREFIX + id, 'text');
    if (html === null) {
        return new Response('Document not found', { status: 404, headers: PRIVATE_HEADERS });
    }
    return new Response(html, {
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': VIEW_CSP,
            ...PRIVATE_HEADERS,
        },
    });
}

/* ---------------- helpers ---------------- */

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
        body = '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Locked</title><p style="font-family:sans-serif;padding:2rem">This area is private.</p>';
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
