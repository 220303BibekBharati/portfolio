/**
 * Homepage ("/") — Cloudflare Pages Function.
 *
 * If the owner has saved homepage content in the Studio (RESOURCES_KV "site:content"), the page is
 * rendered from it. Otherwise — or if anything goes wrong — the static index.html is served, so the
 * site can never go down because of the Studio.
 */

import { SITE_KEY, sanitizeSite, renderHome } from '../lib/site-content.js';

const HEADERS = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
};

export async function onRequestGet(context) {
    const { env } = context;
    try {
        if (env.RESOURCES_KV) {
            const saved = await env.RESOURCES_KV.get(SITE_KEY, 'json');
            if (saved) return new Response(renderHome(sanitizeSite(saved)), { status: 200, headers: HEADERS });
        }
    } catch (err) {
        // fall back to the static page
    }
    return context.next();
}
