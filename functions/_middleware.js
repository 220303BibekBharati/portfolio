/**
 * CyberShield live attack detection — runs in front of every request to the site.
 *
 * It never changes what visitors get, and never slows them down:
 *   1. HTML pages without a Content-Security-Policy get a *report-only* policy. It blocks nothing; the
 *      browser only reports scripts, frames or form targets that are not allowed (injected code).
 *   2. Failed or suspicious requests (4xx/5xx, failed owner logins, probes for the private login link,
 *      scanners looking for /wp-admin, .env …) are sent to CyberShield in the background, which
 *      classifies them and alerts on brute force, injection attempts and scans.
 *
 * Needs the secret CYBERSHIELD_SECRET (Pages → Settings → Variables and secrets). Without it, only
 * the report-only policy is added. Any error here is swallowed: monitoring can never break the site.
 */

import { CSP_REPORT_ONLY, CYBERSHIELD_EVENTS_URL } from '../lib/cybershield.js';

const LOGIN_API = '/resources/api/login';

export async function onRequest(context) {
    const response = await context.next();
    try {
        report(context, response);
        return withReportOnlyCsp(response);
    } catch {
        return response;
    }
}

function withReportOnlyCsp(response) {
    const type = response.headers.get('Content-Type') || '';
    if (!type.includes('text/html')) return response;
    if (response.headers.has('Content-Security-Policy') || response.headers.has('Content-Security-Policy-Report-Only')) return response;
    const copy = new Response(response.body, response); // headers of fetched responses are read-only
    copy.headers.set('Content-Security-Policy-Report-Only', CSP_REPORT_ONLY);
    return copy;
}

/** The private login link contains the ADMIN_PATH secret: never send it anywhere. */
function redact(path) {
    return path.replace(/^(\/resources\/(?:login|admin)\/)[^/]+/i, '$1[hidden]');
}

function report(context, response) {
    const { request, env } = context;
    if (!env.CYBERSHIELD_SECRET) return;
    const url = new URL(request.url);
    const status = response.status;
    const suspicious = url.pathname.length + url.search.length > 200;
    if (status < 400 && !suspicious) return; // ordinary requests are not sent

    const base = {
        ip: request.headers.get('CF-Connecting-IP') || undefined,
        method: request.method,
        path: redact(url.pathname).slice(0, 500),
        query: url.search ? url.search.slice(1, 1000) : undefined,
        status,
        userAgent: (request.headers.get('User-Agent') || '').slice(0, 300) || undefined,
        time: new Date().toISOString(),
    };
    // A wrong owner password (the login API answers 401 only when the private key was right).
    const event = request.method === 'POST' && url.pathname === LOGIN_API && status === 401
        ? { ...base, type: 'auth_failure', username: 'owner' }
        : { ...base, type: 'request' };

    context.waitUntil(
        fetch(CYBERSHIELD_EVENTS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.CYBERSHIELD_SECRET}` },
            body: JSON.stringify({ events: [event] }),
            signal: AbortSignal.timeout(3000),
        }).catch(() => {}),
    );
}
