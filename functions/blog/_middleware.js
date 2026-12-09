/**
 * Blog — Cloudflare Pages Function for /blog and /blog/*.
 *
 * Hand-built posts are static files (e.g. /blog/post-quantum-era/). Posts written in the owner
 * studio (/resources/studio) live in the RESOURCES_KV namespace under "post:<slug>" and are
 * rendered here with the same design. Drafts are never served publicly.
 */

import { renderPostPage, renderCard } from '../../lib/blog-render.js';

const POST_PREFIX = 'post:';

const HEADERS = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
};

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method !== 'GET' && request.method !== 'HEAD') return context.next();

    try {
        if (path === '/blog' || path === '/blog/' || path === '/blog/index.html') {
            return blogIndex(context);
        }

        const media = path.match(/^\/blog\/media\/([a-z0-9]{16,64}\.(webp|jpg|png))$/);
        if (media) return serveImage(env, media[1]);

        const m = path.match(/^\/blog\/([a-z0-9-]{1,80})\/?$/);
        if (m && env.RESOURCES_KV) {
            const raw = await env.RESOURCES_KV.get(POST_PREFIX + m[1]);
            if (raw) {
                const post = JSON.parse(raw);
                if (post.status === 'published') {
                    if (!path.endsWith('/')) {
                        return new Response(null, { status: 308, headers: { Location: `/blog/${m[1]}/` } });
                    }
                    return new Response(renderPostPage(post), { status: 200, headers: HEADERS });
                }
            }
        }
    } catch (err) {
        // fall through to the static site
    }
    return context.next();
}

const IMAGE_TYPES = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

async function serveImage(env, name) {
    const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    if (!env.RESOURCES_KV) return notFound();
    const { value, metadata } = await env.RESOURCES_KV.getWithMetadata(`img:${name}`, 'arrayBuffer');
    if (!value) return notFound();
    const ext = name.split('.').pop();
    return new Response(value, {
        status: 200,
        headers: {
            'Content-Type': IMAGE_TYPES[ext] || (metadata && metadata.type) || 'application/octet-stream',
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
            'Cross-Origin-Resource-Policy': 'same-site',
        },
    });
}

async function blogIndex(context) {
    const { env } = context;
    const res = await context.next();
    if (!res.ok || !(res.headers.get('Content-Type') || '').includes('text/html')) return res;
    let html = await res.text();

    const posts = env.RESOURCES_KV ? await publishedPosts(env) : [];
    if (posts.length) {
        const staticDate = (html.match(/data-static-date="([\d-]+)"/) || [])[1] || '';
        const newer = posts.filter(p => String(p.date) >= staticDate);
        const older = posts.filter(p => String(p.date) < staticDate);
        if (newer.length) html = html.replace('<span class="featured-tag">Latest</span>', '');
        html = html
            .replace('<!--POSTS:NEWER-->', () => newer.map((p, i) => renderCard(p, { latest: i === 0 })).join('\n                '))
            .replace('<!--POSTS:OLDER-->', () => older.map(p => renderCard(p)).join('\n                '));
    }
    return new Response(html, { status: 200, headers: HEADERS });
}

async function publishedPosts(env) {
    const out = [];
    let cursor;
    do {
        const page = await env.RESOURCES_KV.list({ prefix: POST_PREFIX, cursor });
        for (const k of page.keys) {
            const m = k.metadata || {};
            if (m.status !== 'published') continue;
            out.push({ slug: k.name.slice(POST_PREFIX.length), ...m });
        }
        cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    out.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.updated).localeCompare(String(a.updated)));
    return out;
}
