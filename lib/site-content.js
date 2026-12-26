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
export const SITE_ASSET_VERSION = '20261215';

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
    const S = site.sections, P = site.profile, H = site.hero;
    const v = SITE_ASSET_VERSION;
    const visibleProjects = site.projects.items.filter(p => !p.hidden);

    // Section numbers (01, 02 …) follow whatever is switched on.
    const order = ['about', 'labs', 'projects', 'education', 'certifications', 'contact'].filter(k => S[k]);
    const num = (k) => String(order.indexOf(k) + 1).padStart(2, '0');
    const head = (k, label, heading) => `<div class="section-heading reveal">
                    <span class="kicker"><b>${num(k)}</b> ${e(label)}</span>
                    <h2>${e(heading)}</h2>
                </div>`;

    const nav = [
        S.about && '<a href="#about">ABOUT</a>',
        S.about && site.about.cards.length && '<a href="#focus">FOCUS</a>',
        S.projects && visibleProjects.length && '<a href="#projects">PROJECTS</a>',
        S.labs && site.labs.items.length && '<a href="#labs">LABS</a>',
        (S.education || S.certifications) && `<a href="#${S.education ? 'education' : 'certifications'}">EDUCATION</a>`,
        '<a href="/blog/">BLOG</a>',
        S.contact && '<a href="#contact" class="nav-contact">CONTACT</a>',
        '<a href="/resources/" class="nav-resources"><i class="fas fa-book-open" aria-hidden="true"></i> RESOURCES</a>',
    ].filter(Boolean).join('\n                    ');

    const photo = P.photo
        ? `<img src="${e(P.photo)}" alt="Portrait of ${e(P.name)}" width="413" height="531" fetchpriority="high">`
        : `<picture>
                                <source srcset="/assets/bibek-bharati.webp" type="image/webp">
                                <img src="/assets/bibek-bharati.jpg" alt="Portrait of ${e(P.name)}" width="413" height="531" fetchpriority="high">
                            </picture>`;
    const ogImage = P.photo ? (P.photo.startsWith('/') ? 'https://bibekbharati.com.np' + P.photo : P.photo) : 'https://bibekbharati.com.np/assets/bibek-bharati.jpg';

    const A = site.announcement;
    const announce = A.show && A.text ? `<p class="announce"><span class="pulse" aria-hidden="true"></span> <span>${e(A.text)}</span>${A.linkUrl ? ` <a href="${e(A.linkUrl)}"${ext(A.linkUrl)}>${e(A.linkText || 'Learn more')} <i class="fas fa-arrow-right" aria-hidden="true"></i></a>` : ''}</p>` : '';

    const actions = [
        S.projects && visibleProjects.length && '<a href="#projects" class="btn btn-primary">View Projects <i class="fas fa-arrow-right" aria-hidden="true"></i></a>',
        P.cvUrl && `<a href="${e(P.cvUrl)}" class="btn btn-secondary"${P.cvUrl.startsWith('/') ? ' download' : ext(P.cvUrl)}><i class="fas fa-download" aria-hidden="true"></i> Download CV</a>`,
        P.githubUrl && `<a href="${e(P.githubUrl)}"${ext(P.githubUrl)} class="btn btn-ghost"><i class="fab fa-github" aria-hidden="true"></i> GitHub</a>`,
    ].filter(Boolean).join('\n                        ');

    const tickerRun = site.ticker.map(t => `<span>${e(t)}</span><i>✦</i>`).join('');
    const ticker = S.ticker && site.ticker.length ? `
        <div class="ticker" aria-hidden="true">
            <div class="ticker-track">
                ${tickerRun}
                ${tickerRun}
            </div>
        </div>` : '';

    const M = site.monitor;
    const monitor = S.monitor ? `
        <section class="monitor" aria-labelledby="monitor-title">
            <div class="container">
                <div class="monitor-panel panel-surface reveal">
                    <div class="monitor-head">
                        <div>
                            <span class="panel-label">System Status</span>
                            <h2 id="monitor-title">Threat Monitor</h2>
                        </div>
                        <span class="status-pill"><span class="pulse"></span> Active</span>
                    </div>
                    <div class="monitor-body">
                        <div class="terminal-window">
                            <div class="terminal-toolbar">
                                <span class="dot dot-red"></span>
                                <span class="dot dot-yellow"></span>
                                <span class="dot dot-green"></span>
                                <span class="terminal-title">${e(M.user)}@soc:~</span>
                            </div>
                            <div class="terminal-body">
                                <div class="terminal-line">
                                    <span class="prompt">$</span>
                                    <span class="typed-text" data-phrases="${e(JSON.stringify(M.phrases))}">${preview ? e(M.phrases[0] || '') : ''}</span><span class="caret" aria-hidden="true"></span>
                                </div>
                                ${M.lines.map(l => `<div class="terminal-line small${l.accent ? ' accent' : ''}">${e(l.text)}</div>`).join('\n                                ')}
                            </div>
                        </div>
                        <div class="signal-grid">
                            ${M.stats.map(s => `<div class="signal-card">
                                <span class="signal-kicker">${e(s.kicker)}</span>
                                <strong>${e(s.value)}</strong>
                                <small>${e(s.sub)}</small>
                                <span class="meter" style="--v: ${s.meter}%"></span>
                            </div>`).join('\n                            ')}
                        </div>
                    </div>
                </div>
            </div>
        </section>` : '';

    const about = S.about ? `
        <section class="section about-section" id="about">
            <div class="container">
                ${head('about', 'ABOUT', site.about.heading)}
                <div class="about-layout">
                    <div class="about-intro reveal">
                        ${site.about.lead ? `<p class="lead">${paras(site.about.lead).join('<br><br>')}</p>` : ''}
                        ${paras(site.about.body).map(p => `<p>${p}</p>`).join('\n                        ')}
                    </div>
                    <div class="about-stack">
                        ${site.about.cards.map((c, i, all) => `<article class="info-card panel-surface reveal"${i === all.length - 1 ? ' id="focus"' : ''}>
                            <span class="info-icon"><i class="${e(c.icon)}"></i></span>
                            <div>
                                <span class="meta-label">${e(c.label)}</span>
                                <h3>${e(c.title)}</h3>
                            </div>
                        </article>`).join('\n                        ')}
                    </div>
                </div>
            </div>
        </section>` : '';

    const labs = S.labs && site.labs.items.length ? `
        <section class="section labs-section" id="labs">
            <div class="container">
                ${head('labs', 'LABS', site.labs.heading)}
                <div class="lab-grid">
                    ${site.labs.items.map((l, i) => `<article class="lab-card panel-surface reveal">
                        <span class="lab-num">/${String(i + 1).padStart(2, '0')}</span>
                        <div class="lab-icon"><i class="${e(l.icon)}"></i></div>
                        <h3>${e(l.title)}</h3>
                        <p>${e(l.text)}</p>
                    </article>`).join('\n                    ')}
                </div>
            </div>
        </section>` : '';

    const projects = S.projects && visibleProjects.length ? `
        <section class="section projects-section" id="projects">
            <div class="container">
                ${head('projects', 'PROJECTS', site.projects.heading)}
                <div class="projects-grid">
                    ${visibleProjects.map(p => `<article class="project-card${p.featured ? ' project-featured' : ''} panel-surface reveal">
                        <div class="project-visual visual-${p.style}${p.image ? ' has-image' : ''}">${p.image ? `<img src="${e(p.image)}" alt="" loading="lazy">` : `<i class="${e(p.icon)}"></i>`}</div>
                        <div class="project-body">
                            <div class="project-topline">
                                <span class="project-tag">${e(p.tag)}</span>
                                ${p.status ? `<span class="project-live">${e(p.status)}</span>` : ''}
                            </div>
                            <h3>${e(p.title)}</h3>
                            <p>${e(p.description)}</p>
                            ${p.tech.length ? `<div class="project-tech">${p.tech.map(t => `<span>${e(t)}</span>`).join('')}</div>` : ''}
                            ${p.url || p.codeUrl ? `<div class="project-links">${p.url ? `<a href="${e(p.url)}"${ext(p.url)} class="project-link">${e(p.linkText)} <i class="fas fa-arrow-right"></i></a>` : ''}${p.codeUrl ? `<a href="${e(p.codeUrl)}"${ext(p.codeUrl)} class="project-link project-code"><i class="fab fa-github"></i> Code</a>` : ''}</div>` : ''}
                        </div>
                    </article>`).join('\n                    ')}
                </div>
            </div>
        </section>` : '';

    const education = S.education && site.education.items.length ? `
        <section class="section education-section" id="education">
            <div class="container">
                ${head('education', 'EDUCATION', site.education.heading)}
                <div class="timeline">
                    ${site.education.items.map(x => `<article class="timeline-item ${x.current ? 'current' : 'completed'} reveal">
                        <span class="timeline-date">${e(x.dates)}</span>
                        <div class="timeline-card panel-surface">
                            ${x.badge ? `<span class="timeline-badge">${e(x.badge)}</span>` : ''}
                            <h3>${e(x.title)}</h3>
                            <p class="timeline-institute">${e(x.institute)}</p>
                        </div>
                    </article>`).join('\n                    ')}
                </div>
            </div>
        </section>` : '';

    const certifications = S.certifications && site.certifications.items.length ? `
        <section class="section certification-section" id="certifications">
            <div class="container">
                ${head('certifications', 'CERTIFICATION', site.certifications.heading)}
                ${site.certifications.items.map(c => `<div class="cert-card panel-surface reveal">
                    <div class="cert-icon"><i class="fas fa-certificate"></i></div>
                    <div class="cert-body">
                        <div>
                            <p class="cert-label">${e(c.issuer)}</p>
                            <h3>${c.url ? `<a href="${e(c.url)}"${ext(c.url)}>${e(c.title)}</a>` : e(c.title)}</h3>
                        </div>
                        <div class="cert-meta">
                            ${c.issued ? `<span><i class="far fa-calendar"></i> Issued: ${e(c.issued)}</span>` : ''}
                            ${c.hours ? `<span><i class="far fa-clock"></i> ${e(c.hours)}</span>` : ''}
                            ${c.status ? `<span class="complete"><i class="fas fa-circle-check"></i> ${e(c.status)}</span>` : ''}
                        </div>
                    </div>
                </div>`).join('\n                ')}
            </div>
        </section>` : '';

    const C = site.contact;
    const contact = S.contact ? `
        <section class="section contact-section" id="contact">
            <div class="container contact-layout">
                <div class="contact-copy reveal">
                    <span class="kicker"><b>${num('contact')}</b> CONTACT</span>
                    <h2>${e(C.heading)}</h2>
                    ${paras(C.text).map(p => `<p>${p}</p>`).join('')}
                    ${C.links.length ? `<div class="social-links">
                        ${C.links.map(l => `<a href="${e(l.url)}"${ext(l.url)} aria-label="${e(SOCIAL_TYPES[l.type][0])}"><i class="${SOCIAL_TYPES[l.type][1]}"></i></a>`).join('\n                        ')}
                    </div>` : ''}
                </div>
                <div class="contact-list">
                    ${C.email ? `<a class="contact-item panel-surface reveal" href="mailto:${e(C.email)}">
                        <i class="fas fa-envelope"></i>
                        <div><span class="contact-label">Email</span><span class="contact-value">${e(C.email)}</span></div>
                        <i class="fas fa-arrow-up-right-from-square contact-go" aria-hidden="true"></i>
                    </a>` : ''}
                    ${C.phone ? `<a class="contact-item panel-surface reveal" href="${e(telHref(C.phone))}">
                        <i class="fas fa-phone"></i>
                        <div><span class="contact-label">Phone</span><span class="contact-value">${e(C.phone)}</span></div>
                        <i class="fas fa-arrow-up-right-from-square contact-go" aria-hidden="true"></i>
                    </a>` : ''}
                    ${C.location ? `<div class="contact-item panel-surface reveal">
                        <i class="fas fa-map-marker-alt"></i>
                        <div><span class="contact-label">Location</span><span class="contact-value">${e(C.location)}</span></div>
                    </div>` : ''}
                </div>
            </div>
        </section>` : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="theme-color" content="#08090b">
    <meta name="description" content="${e(site.meta.description)}">
    <meta property="og:title" content="${e(site.meta.title)}">
    <meta property="og:description" content="${e(site.meta.ogDescription)}">
    <meta property="og:image" content="${e(ogImage)}">
    <title>${e(site.meta.title)}</title>
    ${preview ? '' : `<script>document.documentElement.classList.add('js');</script>`}
    ${preview ? '' : MONITOR_SCRIPT}
    <link rel="icon" type="image/svg+xml" href="/b-icon.svg">
    ${P.photo ? `<link rel="preload" as="image" href="${e(P.photo)}">` : '<link rel="preload" as="image" href="/assets/bibek-bharati.webp" type="image/webp">'}
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/style.css?v=${v}">
    ${themeCss(site.theme.accent)}
</head>
<body>
    <a class="skip-link" href="#${S.about ? 'about' : 'home'}">Skip to content</a>

    <header id="header">
        <div class="container">
            <nav class="main-nav" aria-label="Primary">
                <a href="#home" class="brand" aria-label="${e(P.name)} home">
                    <span class="brand-mark">${e(P.mark)}</span>
                    <span class="brand-name">${e(P.brand)}</span>
                </a>

                <div class="nav-links" id="primary-nav">
                    ${nav}
                </div>

                ${S.contact ? '<a href="#contact" class="nav-button">CONTACT <i class="fas fa-arrow-right" aria-hidden="true"></i></a>' : ''}
                <button class="hamburger" aria-label="Open navigation" aria-expanded="false" aria-controls="primary-nav" type="button">
                    <span></span>
                    <span></span>
                    <span></span>
                </button>
            </nav>
        </div>
    </header>

    <main>
        <section class="hero" id="home">
            <div class="hero-grid" aria-hidden="true"></div>
            <div class="hero-glow" aria-hidden="true"></div>

            <div class="container hero-inner">
                <div class="hero-copy">
                    ${announce}
                    <span class="eyebrow"><span class="pulse" aria-hidden="true"></span> ${e(H.eyebrow)}</span>
                    <h1>
                        <span class="line">${e(H.line1)}</span>
                        <span class="line line-accent">${e(H.line2)}</span>
                    </h1>
                    <p class="hero-subtitle">${e(H.subtitle)}</p>
                    <p class="hero-intro">${paras(H.intro).join('<br><br>')}</p>

                    <div class="hero-actions">
                        ${actions}
                    </div>
                </div>

                <div class="badge-wrap">
                    <div class="lanyard" aria-hidden="true"></div>
                    <figure class="id-badge">
                        <div class="badge-top">
                            <span class="badge-clip" aria-hidden="true"></span>
                            <span class="badge-org">${e(H.badgeOrg)}</span>
                            <span class="badge-level"><span class="pulse" aria-hidden="true"></span> Active</span>
                        </div>
                        <div class="badge-photo">
                            ${photo}
                            <span class="scan-line" aria-hidden="true"></span>
                        </div>
                        <figcaption class="badge-body">
                            <strong class="badge-name">${e(P.name)}</strong>
                            <span class="badge-role">${e(P.role)}</span>
                            <dl class="badge-fields">
                                <div><dt>Focus</dt><dd>${e(H.badgeFocus)}</dd></div>
                                <div><dt>Base</dt><dd>${e(H.badgeBase)}</dd></div>
                            </dl>
                            <div class="badge-code" aria-hidden="true">
                                <span class="barcode"></span>
                                <span class="badge-id">${e(H.badgeId)}</span>
                            </div>
                        </figcaption>
                    </figure>
                </div>
            </div>
        </section>
${ticker}${monitor}${about}${labs}${projects}${education}${certifications}${contact}
    </main>

    <footer class="footer">
        <div class="container footer-content">
            <span class="footer-brand"><span class="brand-mark">${e(P.mark)}</span> ${e(P.name)}</span>
            <p>&copy; <span id="year">${new Date().getFullYear()}</span> ${e(P.name)}. All rights reserved.</p>
            <a href="#home" class="to-top" aria-label="Back to top"><i class="fas fa-arrow-up"></i></a>
        </div>
    </footer>

    ${preview ? '' : `<script src="/script.js?v=${v}"></script>`}
</body>
</html>
`;
}
