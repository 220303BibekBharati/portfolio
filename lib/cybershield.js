/**
 * CyberShield (security monitoring) settings, shared by functions/_middleware.js and the page templates.
 * The key below is public by design (it only lets browsers send reports). The server secret is NOT
 * here: it is the CYBERSHIELD_SECRET secret in the Pages project settings.
 */

export const CYBERSHIELD_ORIGIN = 'https://cybershield-ai.bharatibibek66.workers.dev';
export const CYBERSHIELD_KEY = '6a54456455f6c03505f3e1816fe00e83';
export const CYBERSHIELD_EVENTS_URL = `${CYBERSHIELD_ORIGIN}/api/ingest/events`;
export const CSP_REPORT_URI = `${CYBERSHIELD_ORIGIN}/api/ingest/csp/${CYBERSHIELD_KEY}`;

/** Page script: reports which hosts load scripts on the page (detects injected scripts and skimmers). */
export const MONITOR_SCRIPT = `<script src="${CYBERSHIELD_ORIGIN}/cs-monitor.js" data-key="${CYBERSHIELD_KEY}" async></script>`;

// What the public pages legitimately use. Anything else is reported (never blocked).
// The sha256 is the one inline script on the pages: document.documentElement.classList.add('js');
// If you add another inline <script>, add its hash here (the CSP report in CyberShield shows it).
export const CSP_REPORT_ONLY = [
    "default-src 'self'",
    `script-src 'self' 'sha256-/x7W7R75k8Roq0WaVRQX9blP4OufE5xbAdzklGxsgpw=' ${CYBERSHIELD_ORIGIN}`,
    "script-src-attr 'unsafe-inline'", // onclick="window.print()" on the CV page
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
    "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${CYBERSHIELD_ORIGIN}`,
    "frame-src 'self'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `report-uri ${CSP_REPORT_URI}`,
].join('; ');
