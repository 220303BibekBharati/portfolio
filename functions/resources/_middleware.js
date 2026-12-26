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
 *   RESOURCES_KV         (binding) KV namespace for documents, blog posts + login throttling
 *   ADMIN_PATH           (secret) private login key, 16+ letters/numbers. The password screen only
 *                        exists at /resources/login/<ADMIN_PATH>; every other login URL is a 404, and
 *                        the login API also requires the key. Not set = nobody can open a login page.
 *
 * Studio:     /resources/studio (owner only) is one page to write blog posts and upload resources.
 *             Blog posts are stored as Markdown under "post:<slug>" and rendered by lib/blog-render.js;
 *             functions/blog serves the published ones at /blog/<slug>/.
 */

import { CSP_REPORT_URI } from '../../lib/cybershield.js';
import {
    renderPostPage, extractHeader, splitTags, renderBody, readMinutes, autoSummary, safeCover,
    slugify as slugifyPost,
} from '../../lib/blog-render.js';
import {
    SITE_KEY, HISTORY_KEY, HISTORY_KEEP, DEFAULT_SITE, sanitizeSite, renderHome,
} from '../../lib/site-content.js';

const COOKIE = '__Host-res_owner';
const SESSION_SECONDS = 60 * 60 * 12;    // 12 hours, then sign in again
const MAX_PASSWORD_CHARS = 512;
const LOG_KEEP = 30;                       // sign-in / failed-attempt entries kept for the owner
const DOC_PREFIX = 'doc:';
const POST_PREFIX = 'post:';
const JSON_ONLY = new Set(['/api/login', '/api/delete', '/api/blog/save', '/api/blog/delete', '/api/blog/preview', '/api/security/logout-all',
    '/api/site/save', '/api/site/preview', '/api/site/restore', '/api/site/reset']);
const MAX_SITE_CHARS = 200000;
const MAX_POST_CHARS = 300000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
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
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

const PRIVATE_HEADERS = {
    ...BASE_HEADERS,
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
};

// Owner pages (studio, login) only run scripts carrying this response's random nonce, only talk to
// this site, and can't be framed — so injected or third-party code has nowhere to run or send data.
function ownerPageCsp(nonce) {
    return [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
        "font-src https://fonts.gstatic.com https://cdnjs.cloudflare.com",
        "img-src 'self' https: data: blob:",
        "connect-src 'self'",
        "frame-src 'self'",
        "form-action 'self'",
        "base-uri 'none'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        `report-uri ${CSP_REPORT_URI}`, // CyberShield: blocked scripts on owner pages
    ].join('; ');
}

function ownerPage(html, status) {
    const nonce = base64url(crypto.getRandomValues(new Uint8Array(18)));
    const body = html.replace(/<script>/g, `<script nonce="${nonce}">`);
    return new Response(body, {
        status,
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            ...PRIVATE_HEADERS,
            'Content-Security-Policy': ownerPageCsp(nonce),
        },
    });
}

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
        if (request.method === 'POST' && JSON_ONLY.has(path) &&
            !(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
            return json({ error: 'Unsupported request.' }, 415);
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

        if (path === '/api/security' || path === '/api/security/logout-all') {
            const problem = configProblem(env);
            if (problem) return json({ error: problem }, 503);
            if (!(await isOwner(request, env))) return json({ error: 'Owner login required' }, 401);
            if (path === '/api/security') {
                if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
                return securityInfo(request, env);
            }
            if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
            // New session epoch: every existing login cookie, on every device, stops working.
            await env.RESOURCES_KV.put('auth:epoch', base64url(crypto.getRandomValues(new Uint8Array(12))));
            await appendLog(env, 'auth:log', { at: new Date().toISOString(), event: 'Signed out all devices', ...clientInfo(request) });
            return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
        }

        if (path.startsWith('/api/blog/')) {
            const problem = configProblem(env);
            if (problem) return json({ error: problem }, 503);
            if (!(await isOwner(request, env))) return json({ error: 'Owner login required' }, 401);
            return blogApi(context, path.slice('/api/blog/'.length), url);
        }

        if (path.startsWith('/api/site/')) {
            const problem = configProblem(env);
            if (problem) return json({ error: problem }, 503);
            if (!(await isOwner(request, env))) return json({ error: 'Owner login required' }, 401);
            return siteApi(context, path.slice('/api/site/'.length));
        }

        // The raw login and studio files are never served directly: only through the routes above/below.
        if (/^\/lock(\.html)?\/?$/i.test(path)) return notFound();

        // Owner studio: blog editor + resource uploads. To anyone else it simply doesn't exist (404);
        // the only way in is the password screen at the private login link.
        if (path === '/studio' || path === '/studio/' || path === '/studio.html' || path.startsWith('/studio/')) {
            if (configProblem(env) || !(await isOwner(request, env))) return notFound();
            const res = await env.ASSETS.fetch(new URL('/resources/studio', request.url));
            if (!res.ok) return notFound();
            return ownerPage(await res.text(), 200);
        }

        // Private login link: /resources/login/<ADMIN_PATH>. Wrong or missing key = "page not found",
        // exactly like any URL that doesn't exist, so the login screen can't be discovered.
        if (path === '/login' || path.startsWith('/login/') || path === '/admin' || path.startsWith('/admin/')) {
            const owner = !configProblem(env) && await isOwner(request, env);
            if (owner) {
                return new Response(null, { status: 303, headers: { Location: '/resources/studio', ...PRIVATE_HEADERS } });
            }
            const key = path.startsWith('/login/') ? path.slice('/login/'.length).replace(/\/+$/, '') : '';
            if (configProblem(env) || !adminKeyMatches(key, env)) return notFound();
            return lockedPage(context, 401);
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
   Blog API (owner only)
   ========================================================= */

async function blogApi(context, action, url) {
    const { request, env } = context;
    const method = request.method;

    if (action === 'list' && method === 'GET') {
        const posts = [];
        let cursor;
        do {
            const page = await env.RESOURCES_KV.list({ prefix: POST_PREFIX, cursor });
            for (const k of page.keys) posts.push({ slug: k.name.slice(POST_PREFIX.length), ...(k.metadata || {}) });
            cursor = page.list_complete ? undefined : page.cursor;
        } while (cursor);
        posts.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
        return json({ posts });
    }

    if (action === 'get' && method === 'GET') {
        const slug = url.searchParams.get('slug') || '';
        if (!/^[a-z0-9-]{1,80}$/.test(slug)) return json({ error: 'Invalid post address' }, 400);
        const raw = await env.RESOURCES_KV.get(POST_PREFIX + slug);
        if (!raw) return json({ error: 'Post not found' }, 404);
        return json({ post: JSON.parse(raw) });
    }

    if (method !== 'POST') return json({ error: 'Not found' }, 404);

    if (action === 'image') return uploadImage(request, env);

    let data;
    try {
        data = await request.json();
    } catch {
        return json({ error: 'Bad request' }, 400);
    }

    if (action === 'delete') {
        const slug = String(data.slug || '');
        if (!/^[a-z0-9-]{1,80}$/.test(slug)) return json({ error: 'Invalid post address' }, 400);
        await env.RESOURCES_KV.delete(POST_PREFIX + slug);
        return json({ ok: true });
    }

    if (action !== 'save' && action !== 'preview') return json({ error: 'Not found' }, 404);

    const built = buildPost(data);
    if (built.error) return json({ error: built.error }, 400);
    const post = built.post;

    if (action === 'preview') {
        return new Response(renderPostPage(post, { preview: true }), {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8', ...PRIVATE_HEADERS },
        });
    }

    const original = /^[a-z0-9-]{1,80}$/.test(String(data.originalSlug || '')) ? data.originalSlug : '';
    const existingRaw = await env.RESOURCES_KV.get(POST_PREFIX + post.slug);
    if (existingRaw && post.slug !== original) {
        return json({ error: `A post at /blog/${post.slug}/ already exists. Change the address (slug) or edit that post.` }, 409);
    }
    if (await isStaticPost(context, post.slug)) {
        return json({ error: `/blog/${post.slug}/ is already used by a built-in page. Choose another address.` }, 409);
    }

    let created = post.updated;
    const previous = existingRaw || (original ? await env.RESOURCES_KV.get(POST_PREFIX + original) : null);
    if (previous) {
        try { created = JSON.parse(previous).created || created; } catch { /* keep new date */ }
    }
    post.created = created;

    await env.RESOURCES_KV.put(POST_PREFIX + post.slug, JSON.stringify(post), { metadata: postMetadata(post) });
    if (original && original !== post.slug) await env.RESOURCES_KV.delete(POST_PREFIX + original);

    return json({ ok: true, slug: post.slug, status: post.status, url: `/blog/${post.slug}/` });
}

function buildPost(data) {
    const rawBody = String(data.body || '');
    if (rawBody.length > MAX_POST_CHARS) return { error: 'The post is too long (300,000 characters max).' };

    const header = extractHeader(rawBody);
    const body = header.body.trim();
    if (!body) return { error: 'Write the post text first.' };

    const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
    const title = clean(data.title, 200) || header.title;
    if (!title) return { error: 'Add a title (or start the text with "# Your title").' };

    const slug = slugifyPost(data.slug || title);
    if (!slug) return { error: 'The post address (slug) can only use letters, numbers and dashes.' };

    let date = clean(data.date, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = header.date || new Date().toISOString().slice(0, 10);

    const tagSource = Array.isArray(data.tags) ? data.tags.join(', ') : String(data.tags || '');
    let tags = splitTags(tagSource).map(t => clean(t, 40)).filter(Boolean);
    if (!tags.length) tags = header.tags.map(t => clean(t, 40)).filter(Boolean);

    const status = data.status === 'published' ? 'published' : 'draft';
    const summary = clean(data.summary, 300);
    const cover = safeCover(data.cover);

    return {
        post: {
            slug, title, summary, tags: tags.slice(0, 6), date, status, body, cover,
            updated: new Date().toISOString(),
        },
    };
}

function postMetadata(post) {
    const words = renderBody(post.body).words;
    const meta = {
        title: post.title.slice(0, 200),
        summary: (post.summary || autoSummary(post.body, 220)).slice(0, 240),
        tags: post.tags.slice(0, 4),
        date: post.date,
        status: post.status,
        readMins: readMinutes(words),
        updated: post.updated,
        cover: post.cover || '',
    };
    // KV metadata must stay under 1024 bytes
    while (new TextEncoder().encode(JSON.stringify(meta)).length > 1000 && meta.summary.length > 20) {
        meta.summary = meta.summary.slice(0, meta.summary.length - 40).replace(/\s+\S*$/, '') + '…';
    }
    return meta;
}

// Images for blog posts. The browser already resizes them; here we only accept real JPEG, PNG or
// WebP files (checked by their first bytes, not the file name) and store them under a random name.
async function uploadImage(request, env) {
    let form;
    try {
        form = await request.formData();
    } catch {
        return json({ error: 'Expected an image upload.' }, 400);
    }
    const file = form.get('image');
    if (!file || typeof file !== 'object' || !('arrayBuffer' in file)) return json({ error: 'Choose an image.' }, 400);
    if (file.size > MAX_IMAGE_BYTES) return json({ error: 'Image is larger than 10 MB.' }, 400);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const head = (n) => Array.from(bytes.slice(0, n));
    let ext = '';
    let type = '';
    if (head(3).join() === '255,216,255') { ext = 'jpg'; type = 'image/jpeg'; }
    else if (head(8).join() === '137,80,78,71,13,10,26,10') { ext = 'png'; type = 'image/png'; }
    else if (String.fromCharCode(...head(4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') { ext = 'webp'; type = 'image/webp'; }
    if (!ext) return json({ error: 'Only JPEG, PNG or WebP images are allowed.' }, 400);

    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    const name = `${id}.${ext}`;
    await env.RESOURCES_KV.put(`img:${name}`, bytes, {
        metadata: { type, size: bytes.length, uploaded: new Date().toISOString() },
    });
    return json({ ok: true, url: `/blog/media/${name}` });
}

async function isStaticPost(context, slug) {
    try {
        const res = await context.env.ASSETS.fetch(new URL(`/blog/${slug}/`, context.request.url));
        if (!res.ok) return false;
        const text = await res.text();
        return text.includes(`href="https://bibekbharati.com.np/blog/${slug}/"`);
    } catch {
        return false;
    }
}

/* =========================================================
   Homepage content API (owner only) — used by the Studio "Website" tab
   ========================================================= */

async function siteApi(context, action) {
    const { request, env } = context;
    const kv = env.RESOURCES_KV;
    const method = request.method;
    const readHistory = async () => {
        const h = await kv.get(HISTORY_KEY, 'json');
        return Array.isArray(h) ? h : [];
    };
    const historySummary = (h) => h.map((x, i) => ({ index: i, at: x.updated || '', note: x.note || '' }));
    const pushHistory = async (h, entry, note) => {
        if (!entry) return h;
        const next = [{ ...entry, note }, ...h].slice(0, HISTORY_KEEP);
        await kv.put(HISTORY_KEY, JSON.stringify(next));
        return next;
    };

    if (action === 'get' && method === 'GET') {
        const [saved, history] = await Promise.all([kv.get(SITE_KEY, 'json'), readHistory()]);
        return json({
            content: sanitizeSite(saved || DEFAULT_SITE),
            saved: Boolean(saved),
            updated: saved ? saved.updated || '' : '',
            history: historySummary(history),
        });
    }

    if (method !== 'POST') return json({ error: 'Not found' }, 404);

    let data;
    try {
        const raw = await request.text();
        if (raw.length > MAX_SITE_CHARS) return json({ error: 'The website content is too large.' }, 413);
        data = JSON.parse(raw);
    } catch {
        return json({ error: 'Bad request' }, 400);
    }

    if (action === 'preview') {
        return new Response(renderHome(sanitizeSite(data.content), { preview: true }), {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8', ...PRIVATE_HEADERS },
        });
    }

    const current = await kv.get(SITE_KEY, 'json');
    let history = await readHistory();
    const store = async (content) => {
        const clean = sanitizeSite(content);
        clean.updated = new Date().toISOString();
        await kv.put(SITE_KEY, JSON.stringify(clean));
        return clean;
    };

    if (action === 'save') {
        // Optimistic lock: refuse to overwrite a newer save made on another device.
        // (An empty base means "nothing was saved when I opened the editor".)
        if (current && current.updated && String(data.base || '') !== current.updated && !data.force) {
            return json({ error: 'The website was changed on another device since you opened it.', conflict: true }, 409);
        }
        history = await pushHistory(history, current, 'Before save');
        const clean = await store(data.content);
        return json({ ok: true, content: clean, updated: clean.updated, history: historySummary(history) });
    }

    if (action === 'restore') {
        const i = Number(data.index);
        if (!Number.isInteger(i) || !history[i]) return json({ error: 'That version no longer exists.' }, 404);
        const chosen = history[i];
        history = await pushHistory(history, current, 'Before restore');
        const clean = await store(chosen);
        return json({ ok: true, content: clean, updated: clean.updated, history: historySummary(history) });
    }

    if (action === 'reset') {
        history = await pushHistory(history, current, 'Before reset to original');
        await kv.delete(SITE_KEY);
        return json({ ok: true, content: sanitizeSite(DEFAULT_SITE), updated: '', history: historySummary(history) });
    }

    return json({ error: 'Not found' }, 404);
}

/* =========================================================
   Security: session epoch, sign-in log
   ========================================================= */

// Any visible ASCII character that survives in a URL path: no space, # ? / % or backslash.
const ADMIN_KEY_RE = /^[\x21-\x7e]{16,128}$/;
const ADMIN_KEY_BAD = /[#?/%\\]/;
function validAdminKey(k) {
    return ADMIN_KEY_RE.test(k) && !ADMIN_KEY_BAD.test(k);
}

function storedAdminKey(env) {
    let k = String(env.ADMIN_PATH || '').trim();
    // tolerate a key pasted into Cloudflare with surrounding quotes
    if (k.length > 2 && /^(["'`]).*\1$/.test(k)) k = k.slice(1, -1).trim();
    return k;
}

function receivedAdminKey(given) {
    try { return decodeURIComponent(String(given || '')).trim(); } catch { return ''; }
}

// Compared without regard to capital/small letters (phones often change them); with 16+ characters
// that still leaves far more combinations than anyone could ever try.
function adminKeyMatches(given, env) {
    const actual = storedAdminKey(env);
    if (!validAdminKey(actual)) return false; // not set, too short or unusable in a link: no login at all
    const decoded = receivedAdminKey(given);
    if (decoded.length !== actual.length) return false;
    return constantTimeEqual(decoded.toLowerCase(), actual.toLowerCase());
}

async function sessionEpoch(env) {
    return (await env.RESOURCES_KV.get('auth:epoch')) || '0';
}

function clientInfo(request) {
    const cf = request.cf || {};
    return {
        ip: (request.headers.get('CF-Connecting-IP') || 'unknown').slice(0, 64),
        place: [cf.city, cf.country].filter(Boolean).join(', ').slice(0, 80),
        device: (request.headers.get('User-Agent') || '').slice(0, 180),
    };
}

async function appendLog(env, key, entry) {
    try {
        const list = (await env.RESOURCES_KV.get(key, 'json')) || [];
        list.unshift(entry);
        await env.RESOURCES_KV.put(key, JSON.stringify(list.slice(0, LOG_KEEP)), { expirationTtl: 90 * 24 * 3600 });
    } catch { /* logging must never block a login */ }
}

async function securityInfo(request, env) {
    const [log, fails] = await Promise.all([
        env.RESOURCES_KV.get('auth:log', 'json'),
        env.RESOURCES_KV.get('auth:fails', 'json'),
    ]);
    const token = readCookie(request, COOKIE) || '';
    const expires = Number(token.split('.')[0]) || 0;
    return json({
        signIns: log || [],
        failures: fails || [],
        sessionExpires: expires ? new Date(expires * 1000).toISOString() : null,
        sessionHours: SESSION_SECONDS / 3600,
        lockout: { freeAttempts: IP_FREE_ATTEMPTS, firstLockMinutes: IP_BASE_LOCK_SECONDS / 60, globalPerHour: GLOBAL_MAX_FAILURES },
        sessionSecretSet: Boolean(env.SESSION_SECRET),
        adminKeySet: validAdminKey(storedAdminKey(env)),
        passwordStrong: String(env.RESOURCES_PASSWORD || '').length >= 16,
    });
}

function notFound(hint = '') {
    const extra = hint ? `<p style="font-size:13px;color:#6f747c;max-width:340px;text-align:center">${escapeHtml(hint)}</p>` : '';
    return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found</title><body style="background:#08090b;color:#a9adb4;font-family:system-ui,sans-serif;display:grid;place-items:center;align-content:center;gap:8px;min-height:90vh;margin:0;padding:20px"><p>Page not found. <a href="/" style="color:#c6f36b">Go home</a></p>' + extra + '</body>', {
        status: 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8', ...PRIVATE_HEADERS },
    });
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
    let key = '';
    try {
        const raw = await request.text();
        if (raw.length > MAX_PASSWORD_CHARS + 64) return json({ error: 'Bad request' }, 400);
        const body = JSON.parse(raw);
        password = typeof body.password === 'string' ? body.password : '';
        key = typeof body.key === 'string' ? body.key : '';
    } catch {
        return json({ error: 'Bad request' }, 400);
    }
    // Without the private login key the login endpoint behaves as if it doesn't exist.
    if (!adminKeyMatches(key, env)) return notFound();

    const ok = password.length > 0 && password.length <= MAX_PASSWORD_CHARS &&
        await safeEqual(password, env.RESOURCES_PASSWORD, env);

    if (!ok) {
        await recordFailure(env, ip, now);
        await appendLog(env, 'auth:fails', { at: new Date().toISOString(), ...clientInfo(request) });
        await new Promise(r => setTimeout(r, 700 + Math.random() * 600));
        return json({ error: 'Incorrect password.' }, 401);
    }

    await env.RESOURCES_KV.delete(`auth:ip:${ip}`);

    const expires = now + SESSION_SECONDS;
    const nonce = base64url(crypto.getRandomValues(new Uint8Array(16)));
    const payload = `${expires}.${nonce}`;
    const token = `${payload}.${await sign(`${payload}.${await sessionEpoch(env)}`, env)}`;
    await appendLog(env, 'auth:log', { at: new Date().toISOString(), event: 'Signed in', ...clientInfo(request) });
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
    if (Number(expires) > Math.floor(Date.now() / 1000) + SESSION_SECONDS) return false;
    const expected = await sign(`${expires}.${nonce}.${await sessionEpoch(env)}`, env);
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
            const res = await env.ASSETS.fetch(new URL('/resources/lock', request.url));
            if (res.ok) body = await res.text();
        }
    } catch { /* fall through to inline page */ }

    if (!body) {
        body = '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Owner login</title><p style="font-family:sans-serif;padding:2rem">Owner area.</p>';
    }
    if (status === 503) {
        body = body.replace('data-state="locked"', 'data-state="unconfigured"');
    }
    return ownerPage(body, status);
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
