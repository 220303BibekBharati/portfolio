import { MONITOR_SCRIPT } from './cybershield.js';
/**
 * Homepage content — shared by functions/index.js (serves "/") and the owner Studio API.
 *
 * The Studio saves one JSON document in RESOURCES_KV under "site:content". When it exists the
 * homepage is rendered from it with renderHome(); when it doesn't, the static index.html is served.
 * Everything coming from the Studio goes through sanitizeSite() first: text is length-limited and
 * always HTML-escaped when rendered, links must be http(s)/mailto/tel or site-relative, icons and
 * colours must match strict patterns. So the Studio can never inject markup or scripts into the site.
 */

import { escapeHtml as e } from './blog-render.js';

export const SITE_KEY = 'site:content';
export const HISTORY_KEY = 'site:history';
export const HISTORY_KEEP = 15;
export const SITE_ASSET_VERSION = '20261226';

/* =========================================================
   Defaults = the content of the original static homepage
   ========================================================= */

export const DEFAULT_SITE = {
    v: 1,
    theme: { accent: '#c6f36b' },
    meta: {
        title: 'Bibek Bharati | Cybersecurity Professional',
        description: 'Cybersecurity professional focused on SOC operations, incident response, cloud security, and secure system design.',
        ogDescription: 'SOC • Incident Response • Cloud Security • IoT Security',
    },
    profile: {
        name: 'Bibek Bharati',
        brand: 'BIBEK.B',
        mark: 'B',
        role: 'Cybersecurity Professional',
        photo: '',
        cvUrl: '/Bibek-Bharati-CV.txt',
        githubUrl: 'https://github.com/bharatibibek/bharatibibek',
    },
    announcement: { show: false, text: '', linkText: '', linkUrl: '' },
    hero: {
        eyebrow: 'Cybersecurity Professional',
        line1: 'Securing systems.',
        line2: 'Understanding threats.',
        subtitle: 'Cybersecurity Professional | SOC • Incident Response • Cloud Security • IoT Security',
        intro: 'I focus on resilient digital environments, proactive defense strategy, and secure system design—bringing clarity, precision, and technical depth to modern security operations.',
        badgeOrg: 'SECURITY ACCESS',
        badgeFocus: 'SOC · Cloud · IoT',
        badgeBase: 'Kathmandu, NP',
        badgeId: 'ID-2026-BB',
    },
    ticker: ['SOC Operations', 'Incident Response', 'Cloud Security', 'IoT Security', 'Secure Architecture', 'Threat Detection'],
    monitor: {
        user: 'bibek',
        phrases: ['soc.analysis --mode active', 'incident.response --status ready', 'cloud.audit --review critical', 'iot.security --scan stable'],
        lines: [
            { text: '[2026-09-22] posture: elevated', accent: false },
            { text: '[cloud] misconfig key review: 02 findings', accent: false },
            { text: '[iot] device telemetry: nominal', accent: false },
            { text: '[incident-response] containment ready', accent: true },
        ],
        stats: [
            { kicker: 'Threat Scan', value: '94%', sub: 'Protected', meter: 94 },
            { kicker: 'Uptime', value: '99.9', sub: 'Stable', meter: 99.9 },
            { kicker: 'Focus', value: 'Secured', sub: 'Design-First', meter: 100 },
        ],
    },
    about: {
        heading: 'Security-first thinking for modern systems.',
        lead: 'I am a cybersecurity-focused professional with a strong interest in defending systems, analyzing threats, and building secure digital experiences that are both resilient and practical.',
        body: 'My background combines cybersecurity fundamentals, ethical hacking, and modern web development, allowing me to approach security with a balance of technical depth and product clarity.',
        cards: [
            { icon: 'fas fa-graduation-cap', label: 'EDUCATION', title: 'MSc Cyber Security Management' },
            { icon: 'fas fa-user-shield', label: 'BACKGROUND', title: 'Cyber Security & Ethical Hacking' },
            { icon: 'fas fa-crosshairs', label: 'FOCUS', title: 'SOC • Cloud Security • IoT Security • Secure Architecture' },
        ],
    },
    labs: {
        heading: 'Focused practice across real-world attack surfaces.',
        items: [
            { icon: 'fas fa-network-wired', title: 'Threat Detection', text: 'Monitoring, triage, and analysis of suspicious activity with a focus on operational clarity.' },
            { icon: 'fas fa-cloud', title: 'Cloud Security', text: 'Reviewing misconfigurations, identity protection, and cloud exposure patterns.' },
            { icon: 'fas fa-microchip', title: 'IoT Security', text: 'Assessing connected-device behavior, weak access paths, and secure communication design.' },
        ],
    },
    projects: {
        heading: 'Selected work across security and digital product delivery.',
        items: [
            {
                title: 'CyberShield AI – Security Monitoring Platform', tag: 'SECURITY PLATFORM', status: 'PRIVATE',
                description: 'A serverless cybersecurity platform I designed and built end to end on Cloudflare. It assesses websites for real-world weaknesses (TLS, headers, DNS and e‑mail security, exposed files and services), checks verified sites every 10 seconds for outages, hijacks and defacement, and detects live attacks such as brute force, injection attempts, scanners and injected scripts. Risks are priced with machine learning and real market costs, and an AI consultant explains every fix. Private: sign‑in is by invitation only.',
                tech: ['Cloudflare Workers', 'Durable Objects', 'D1', 'Workers AI', 'TypeScript', 'React'], url: 'https://cybershield-ai.bharatibibek66.workers.dev/', linkText: 'Owner sign-in', codeUrl: '',
                icon: 'fas fa-user-shield', style: 'three', image: '', hidden: false, featured: true,
            },
            {
                title: 'Personal Brand Interface', tag: 'PORTFOLIO', status: 'LIVE',
                description: 'Premium portfolio experience presenting technical depth and disciplined product thinking.',
                tech: ['HTML', 'CSS', 'JavaScript'], url: 'https://bibekbharati.com.np/', linkText: 'Open Project', codeUrl: '',
                icon: 'fas fa-laptop-code', style: 'one', image: '', hidden: false,
            },
            {
                title: 'ShopNest – Full-Stack Store', tag: 'ECOMMERCE', status: 'LIVE',
                description: 'Working online store with accounts, a saved bag, checkout, order tracking and an admin dashboard. Try it instantly with the one-click demo.',
                tech: ['Cloudflare D1', 'Serverless API', 'JavaScript'], url: 'https://shopnest-b47.pages.dev/', linkText: 'Open Project', codeUrl: '',
                icon: 'fas fa-shopping-cart', style: 'two', image: '', hidden: false,
            },
            {
                title: 'Cyber Analysis Platform', tag: 'SECURITY', status: 'TOOLS',
                description: 'Security-aware web toolset focused on safer user decisions and practical threat visibility.',
                tech: ['Python', 'Security', 'Web App'], url: 'https://bibekbharati4121.pythonanywhere.com/', linkText: 'Open Project', codeUrl: '',
                icon: 'fas fa-shield-alt', style: 'three', image: '', hidden: false,
            },
        ],
    },
    education: {
        heading: 'Academic foundation with a practical security lens.',
        items: [
            { dates: '2026 — 2027', title: 'MSc Cyber Security Management', institute: 'Coventry University', badge: 'Current programme', current: true },
            { dates: '2022 — 2025', title: 'BSc Cyber Security & Ethical Hacking', institute: 'Softwarica College of IT & E-Commerce / Coventry University', badge: '', current: false },
        ],
    },
    certifications: {
        heading: 'Professional recognition in cybersecurity practice.',
        items: [
            { issuer: 'Cisco Networking Academy', title: 'Ethical Hacker', issued: 'Apr 04, 2025', hours: '70 total hours', status: 'Completed', url: '' },
        ],
    },
    contact: {
        heading: 'Let’s build secure systems that people can trust.',
        text: 'Open to collaborations, security-focused product work, and meaningful opportunities where thoughtful design and technical rigor matter.',
        email: 'bharatibibek66@gmail.com',
        phone: '(+977) 9866525821',
        location: 'Kathmandu, Nepal',
        links: [
            { type: 'linkedin', url: 'https://www.linkedin.com/' },
            { type: 'github', url: 'https://github.com/bharatibibek/bharatibibek' },
            { type: 'website', url: 'https://bibekbharati.com.np/' },
        ],
    },
    sections: { ticker: true, monitor: true, about: true, labs: true, projects: true, education: true, certifications: true, contact: true },
};

/* =========================================================
   Allowed values
   ========================================================= */

export const SOCIAL_TYPES = {
    linkedin: ['LinkedIn', 'fab fa-linkedin-in'],
    github: ['GitHub', 'fab fa-github'],
    website: ['Website', 'fas fa-globe'],
    x: ['X (Twitter)', 'fab fa-x-twitter'],
    instagram: ['Instagram', 'fab fa-instagram'],
    facebook: ['Facebook', 'fab fa-facebook-f'],
    youtube: ['YouTube', 'fab fa-youtube'],
    medium: ['Medium', 'fab fa-medium'],
    tryhackme: ['TryHackMe', 'fas fa-flag'],
    hackthebox: ['Hack The Box', 'fas fa-cube'],
    credly: ['Credly', 'fas fa-award'],
    other: ['Link', 'fas fa-link'],
};
export const PROJECT_STYLES = ['one', 'two', 'three'];
export const SECTION_KEYS = Object.keys(DEFAULT_SITE.sections);

const ICON_RE = /^(fas|far|fab|fa-solid|fa-regular|fa-brands) fa-[a-z0-9-]{1,40}$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;
const MEDIA_IMG_RE = /^\/(blog\/media\/[a-z0-9]{16,64}\.(webp|jpg|png)|assets\/[A-Za-z0-9._-]{1,80})$/;

/* =========================================================
   Sanitizing
   ========================================================= */

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
// one line of text
const line = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
// paragraph text: keeps line breaks, collapses other whitespace
const para = (v, max) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const bool = (v, d) => typeof v === 'boolean' ? v : d;
const icon = (v, d) => ICON_RE.test(String(v || '').trim()) ? String(v).trim() : d;

export function safeUrl(v) {
    const s = String(v == null ? '' : v).trim().slice(0, 600);
    if (!s) return '';
    if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) {
        try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
    }
    if (/^mailto:[^\s"'<>]+$/i.test(s) || /^tel:[+0-9()\s.-]+$/i.test(s)) return s;
    if (/^\/(?!\/)[^\s"'<>\\]*$/.test(s) || /^#[A-Za-z0-9_-]*$/.test(s)) return s;
    return '';
}

export function safeImage(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (MEDIA_IMG_RE.test(s)) return s;
    const u = safeUrl(s);
    return /^https:\/\//i.test(u) ? u : '';
}

function list(v, d, max, fn) {
    const src = Array.isArray(v) ? v : d;
    return src.slice(0, max).map((item, i) => fn(isObj(item) ? item : {}, i, item)).filter(Boolean);
}

export function sanitizeSite(input) {
    const s = isObj(input) ? input : {};
    const D = DEFAULT_SITE;
    const g = (k) => isObj(s[k]) ? s[k] : {};

    const theme = g('theme'), meta = g('meta'), profile = g('profile'), ann = g('announcement'), hero = g('hero');
    const monitor = g('monitor'), about = g('about'), labs = g('labs'), projects = g('projects'), education = g('education');
    const certs = g('certifications'), contact = g('contact'), sections = g('sections');
    const pick = (o, k, d, max, f = line) => (k in o ? f(o[k], max) : d);

    const out = {
        v: 1,
        theme: { accent: HEX_RE.test(String(theme.accent || '')) ? String(theme.accent).toLowerCase() : D.theme.accent },
        meta: {
            title: pick(meta, 'title', D.meta.title, 120) || D.meta.title,
            description: pick(meta, 'description', D.meta.description, 300),
            ogDescription: pick(meta, 'ogDescription', D.meta.ogDescription, 200),
        },
        profile: {
            name: pick(profile, 'name', D.profile.name, 80) || D.profile.name,
            brand: pick(profile, 'brand', D.profile.brand, 24),
            mark: pick(profile, 'mark', D.profile.mark, 2) || 'B',
            role: pick(profile, 'role', D.profile.role, 80),
            photo: 'photo' in profile ? safeImage(profile.photo) : D.profile.photo,
            cvUrl: 'cvUrl' in profile ? safeUrl(profile.cvUrl) : D.profile.cvUrl,
            githubUrl: 'githubUrl' in profile ? safeUrl(profile.githubUrl) : D.profile.githubUrl,
        },
        announcement: {
            show: bool(ann.show, D.announcement.show),
            text: pick(ann, 'text', '', 200),
            linkText: pick(ann, 'linkText', '', 40),
            linkUrl: 'linkUrl' in ann ? safeUrl(ann.linkUrl) : '',
        },
        hero: {},
        ticker: list(s.ticker, D.ticker, 16, (_, i, raw) => line(raw, 40) || null),
        monitor: {
            user: ('user' in monitor ? line(monitor.user, 20).toLowerCase().replace(/[^a-z0-9._-]/g, '') : D.monitor.user) || 'user',
            phrases: list(monitor.phrases, D.monitor.phrases, 8, (_, i, raw) => line(raw, 60) || null),
            lines: list(monitor.lines, D.monitor.lines, 8, o => { const t = line(o.text, 90); return t ? { text: t, accent: bool(o.accent, false) } : null; }),
            stats: list(monitor.stats, D.monitor.stats, 3, o => ({
                kicker: line(o.kicker, 24), value: line(o.value, 12), sub: line(o.sub, 24),
                meter: Math.max(0, Math.min(100, Number(o.meter) || 0)),
            })),
        },
        about: {
            heading: pick(about, 'heading', D.about.heading, 140),
            lead: pick(about, 'lead', D.about.lead, 600, para),
            body: pick(about, 'body', D.about.body, 3000, para),
            cards: list(about.cards, D.about.cards, 6, o => (line(o.title, 120) ? {
                icon: icon(o.icon, 'fas fa-circle'), label: line(o.label, 30), title: line(o.title, 120),
            } : null)),
        },
        labs: {
            heading: pick(labs, 'heading', D.labs.heading, 140),
            items: list(labs.items, D.labs.items, 12, o => (line(o.title, 80) ? {
                icon: icon(o.icon, 'fas fa-flask'), title: line(o.title, 80), text: para(o.text, 400),
            } : null)),
        },
        projects: {
            heading: pick(projects, 'heading', D.projects.heading, 140),
            items: list(projects.items, D.projects.items, 40, o => (line(o.title, 100) ? {
                title: line(o.title, 100), tag: line(o.tag, 24), status: line(o.status, 16),
                description: para(o.description, 600),
                tech: (Array.isArray(o.tech) ? o.tech : String(o.tech || '').split(',')).map(t => line(t, 30)).filter(Boolean).slice(0, 10),
                url: safeUrl(o.url), linkText: line(o.linkText, 30) || 'Open Project', codeUrl: safeUrl(o.codeUrl),
                icon: icon(o.icon, 'fas fa-code'), style: PROJECT_STYLES.includes(o.style) ? o.style : 'one',
                image: safeImage(o.image), hidden: bool(o.hidden, false), featured: bool(o.featured, false),
            } : null)),
        },
        education: {
            heading: pick(education, 'heading', D.education.heading, 140),
            items: list(education.items, D.education.items, 12, o => (line(o.title, 120) ? {
                dates: line(o.dates, 40), title: line(o.title, 120), institute: line(o.institute, 160),
                badge: line(o.badge, 40), current: bool(o.current, false),
            } : null)),
        },
        certifications: {
            heading: pick(certs, 'heading', D.certifications.heading, 140),
            items: list(certs.items, D.certifications.items, 20, o => (line(o.title, 120) ? {
                issuer: line(o.issuer, 100), title: line(o.title, 120), issued: line(o.issued, 40),
                hours: line(o.hours, 40), status: line(o.status, 30), url: safeUrl(o.url),
            } : null)),
        },
        contact: {
            heading: pick(contact, 'heading', D.contact.heading, 140),
            text: pick(contact, 'text', D.contact.text, 600, para),
            email: 'email' in contact ? (/^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}$/.test(line(contact.email, 254)) ? line(contact.email, 254) : '') : D.contact.email,
            phone: 'phone' in contact ? line(contact.phone, 30).replace(/[^+0-9()\s.-]/g, '') : D.contact.phone,
            location: pick(contact, 'location', D.contact.location, 80),
            links: list(contact.links, D.contact.links, 12, o => {
                const url = safeUrl(o.url);
                return url ? { type: Object.prototype.hasOwnProperty.call(SOCIAL_TYPES, o.type) ? o.type : 'other', url } : null;
            }),
        },
        sections: {},
        updated: line(s.updated, 40),
    };
    for (const k of Object.keys(D.hero)) out.hero[k] = pick(hero, k, D.hero[k], k === 'intro' ? 600 : 160, k === 'intro' ? para : line);
    for (const k of SECTION_KEYS) out.sections[k] = bool(sections[k], D.sections[k]);
    return out;
}

/* =========================================================
   Rendering
   ========================================================= */

function themeCss(hex) {
    if (!HEX_RE.test(hex) || hex.toLowerCase() === DEFAULT_SITE.theme.accent) return '';
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const dark = (c) => Math.round(c * 0.86).toString(16).padStart(2, '0');
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return `<style id="site-theme">:root{--primary:${hex};--accent:${hex};--primary-strong:#${dark(r)}${dark(g)}${dark(b)};--primary-rgb:${r}, ${g}, ${b};--primary-ink:${lum > 0.55 ? '#0b1300' : '#ffffff'}}</style>`;
}

const paras = (text) => String(text || '').split(/\n{2,}/).map(p => e(p).replace(/\n/g, '<br>'));
const ext = (url) => /^https?:/i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
const telHref = (p) => 'tel:' + String(p).replace(/[^+0-9]/g, '');

export function renderHome(site, { preview = false } = {}) {
    const S = site.sections, P = site.profile, H = site.hero, C = site.contact;
    const v = SITE_ASSET_VERSION;
    const visibleProjects = site.projects.items.filter(p => !p.hidden);
    const first = P.name.split(' ')[0] || P.name;

    // Links that point nowhere useful (a bare https://www.linkedin.com/, or this site itself) are left out.
    const usefulLinks = C.links.filter(l => {
        try {
            const u = new URL(l.url);
            if (/(^|\.)bibekbharati\.com\.np$/i.test(u.hostname)) return false;
            return l.type === 'other' || u.pathname.replace(/\/+$/, '') !== '';
        } catch { return false; }
    });
    const linkLabel = (l) => SOCIAL_TYPES[l.type][0];

    const nav = [
        S.projects && visibleProjects.length && '<a href="#projects">Projects</a>',
        '<a href="/blog/">Writing</a>',
        '<a href="/resources/">Resources</a>',
        P.cvUrl && `<a href="${e(P.cvUrl)}"${P.cvUrl.startsWith('/') ? '' : ext(P.cvUrl)}>CV</a>`,
        S.contact && '<a href="#contact">Contact</a>',
    ].filter(Boolean).join('\n                ');

    const photo = P.photo
        ? `<img class="portrait" src="${e(P.photo)}" alt="${e(P.name)}" width="180" height="231">`
        : `<picture>
                    <source srcset="/assets/bibek-bharati.webp" type="image/webp">
                    <img class="portrait" src="/assets/bibek-bharati.jpg" alt="${e(P.name)}" width="180" height="231">
                </picture>`;
    const ogImage = P.photo ? (P.photo.startsWith('/') ? 'https://bibekbharati.com.np' + P.photo : P.photo) : 'https://bibekbharati.com.np/assets/bibek-bharati.jpg';

    const A = site.announcement;
    const announce = A.show && A.text
        ? `<p class="note">${e(A.text)}${A.linkUrl ? ` <a href="${e(A.linkUrl)}"${ext(A.linkUrl)}>${e(A.linkText || 'More')}</a>` : ''}</p>` : '';

    const introLinks = [
        P.cvUrl && `<a href="${e(P.cvUrl)}"${P.cvUrl.startsWith('/') ? ' download' : ext(P.cvUrl)}>CV</a>`,
        P.githubUrl && `<a href="${e(P.githubUrl)}"${ext(P.githubUrl)}>GitHub</a>`,
        C.email && `<a href="mailto:${e(C.email)}">Email</a>`,
    ].filter(Boolean);

    const section = (id, title, body) => `
        <section id="${id}">
            <h2>${e(title)}</h2>
            ${body}
        </section>`;

    const about = S.about && (site.about.lead || site.about.body) ? section('about', site.about.heading || 'About',
        [site.about.lead, site.about.body].filter(Boolean).flatMap(paras).map(p => `<p>${p}</p>`).join('\n            ')) : '';

    const projects = S.projects && visibleProjects.length ? section('projects', site.projects.heading || 'Projects', `<ul class="work">
                ${visibleProjects.map(p => `<li>
                    <div class="work-head">
                        <h3>${p.url ? `<a href="${e(p.url)}"${ext(p.url)}>${e(p.title)}</a>` : e(p.title)}</h3>
                        ${p.status ? `<span class="status">${e(p.status.toLowerCase())}</span>` : ''}
                    </div>
                    ${paras(p.description).map(x => `<p>${x}</p>`).join('')}
                    ${p.tech.length || p.codeUrl ? `<p class="small">${e(p.tech.join(', '))}${p.codeUrl ? `${p.tech.length ? ' · ' : ''}<a href="${e(p.codeUrl)}"${ext(p.codeUrl)}>source</a>` : ''}</p>` : ''}
                </li>`).join('\n                ')}
            </ul>`) : '';

    const labs = S.labs && site.labs.items.length ? section('focus', site.labs.heading || 'What I’m focusing on', `<dl class="focus">
                ${site.labs.items.map(l => `<div><dt>${e(l.title)}</dt><dd>${e(l.text)}</dd></div>`).join('\n                ')}
            </dl>`) : '';

    const education = S.education && site.education.items.length ? section('education', site.education.heading || 'Education', `<ul class="rows">
                ${site.education.items.map(x => `<li>
                    <span class="when">${e(x.dates.replace(/\s*[—–-]\s*/, '–'))}</span>
                    <span><strong>${e(x.title)}</strong><br><span class="muted">${e(x.institute)}${x.current ? ' · in progress' : ''}</span></span>
                </li>`).join('\n                ')}
            </ul>`) : '';

    const certifications = S.certifications && site.certifications.items.length ? section('certifications', site.certifications.heading || 'Certifications', `<ul class="rows">
                ${site.certifications.items.map(c => `<li>
                    <span class="when">${e(c.issued.replace(/^([A-Za-z]{3})\w*\s+\d{1,2},\s*(\d{4})$/, '$1 $2'))}</span>
                    <span><strong>${c.url ? `<a href="${e(c.url)}"${ext(c.url)}>${e(c.title)}</a>` : e(c.title)}</strong><br><span class="muted">${e([c.issuer, c.hours].filter(Boolean).join(' · '))}</span></span>
                </li>`).join('\n                ')}
            </ul>`) : '';

    const contact = S.contact ? section('contact', C.heading || 'Contact', `${paras(C.text).map(p => `<p>${p}</p>`).join('')}
            <p class="contact-lines">
                ${C.email ? `<a href="mailto:${e(C.email)}">${e(C.email)}</a><br>` : ''}
                ${C.phone ? `<a href="${e(telHref(C.phone))}">${e(C.phone)}</a><br>` : ''}
                ${usefulLinks.map(l => `<a href="${e(l.url)}"${ext(l.url)}>${e(linkLabel(l))}</a>`).join(' · ')}
            </p>`) : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#161615">
    <meta name="description" content="${e(site.meta.description)}">
    <meta property="og:title" content="${e(site.meta.title)}">
    <meta property="og:description" content="${e(site.meta.ogDescription)}">
    <meta property="og:image" content="${e(ogImage)}">
    <title>${e(site.meta.title)}</title>
    ${preview ? '' : MONITOR_SCRIPT}
    <link rel="icon" type="image/svg+xml" href="/b-icon.svg">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Inter:wght@400;500&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/home.css?v=${v}">
</head>
<body>
    <header class="top">
        <a href="/" class="name">${e(P.name)}</a>
        <nav aria-label="Main">
                ${nav}
        </nav>
    </header>

    <main>
        <section class="intro">
            <div>
                ${announce}
                <h1>${e(H.line1)}</h1>
                ${paras(H.intro).map(p => `<p>${p}</p>`).join('\n                ')}
                ${introLinks.length ? `<p class="links">${introLinks.join(' · ')}</p>` : ''}
            </div>
            ${photo}
        </section>
${about}${projects}${labs}${education}${certifications}${contact}
    </main>

    <footer>
        <p>${e(P.name)}${C.location ? `, ${e(C.location)}` : ''} · ${new Date().getFullYear()}</p>
    </footer>
</body>
</html>
`;
}
