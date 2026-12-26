import { MONITOR_SCRIPT } from './cybershield.js';
/**
 * Blog renderer shared by the public blog (functions/blog) and the owner studio (functions/resources).
 *
 * Posts are written in Markdown. Raw HTML in a post is never trusted: everything is escaped,
 * then a small Markdown subset is turned into the site's blog styling:
 *
 *   # Title                      → page title (first line, optional)
 *   *9 December 2026 | A, B*     → date and tags (line after the title, optional)
 *   first paragraph              → large lead paragraph
 *   ## Heading                   → numbered section + contents entry
 *   ## References                → reference-list styling (not numbered)
 *   > short quote                → pull quote
 *   > [!KEY] Key takeaways       → highlighted callout box (also NOTE, TIP, IMPORTANT, WARNING)
 *   - **Label:** text            → card grid (when every bullet starts with a bold label)
 *   ![alt](https://… "caption")  → figure with caption
 *   | tables |, `code`, ```blocks```, **bold**, *italic*, ~~strike~~, [links](https://…), ---
 */

export const SITE = 'https://bibekbharati.com.np';
export const ASSET_VERSION = '20261214';

/* ---------------- helpers ---------------- */

export function escapeHtml(s) {
    return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function slugify(s) {
    return String(s ?? '')
        .normalize('NFKD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        .slice(0, 80).replace(/-+$/, '');
}

export function formatDate(iso) {
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function formatShortDate(iso) {
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function safeUrl(raw) {
    const url = String(raw).trim().replace(/^<|>$/g, '');
    if (/^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(url)) return url;
    return null;
}

/* ---------------- front matter: title / date / tags from the top of the text ---------------- */

/**
 * Reads an optional "# Title" first line and an optional "*date | tags*" line after it.
 * Returns the remaining Markdown body plus whatever it found.
 */
export function extractHeader(markdown) {
    const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
    let i = 0;
    while (i < lines.length && !lines[i].trim()) i++;

    const out = { title: '', date: '', tags: [], byline: false, body: '' };
    // The title line may arrive wrapped in bold/italic markers or invisible characters when pasted.
    const first = lines[i] ? unwrapLine(lines[i]) : '';
    const h1 = first.match(/^#\s+(.+?)\s*#*\s*$/);
    if (h1) {
        out.title = stripInline(h1[1]);
        i++;
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        const meta = lines[j] ? parseMetaLine(lines[j]) : null;
        if (meta) {
            out.date = meta.date;
            out.tags = meta.tags;
            out.byline = true;
            i = j + 1;
        }
    }
    out.body = lines.slice(i).join('\n').replace(/^\s+/, '');
    return out;
}

function unwrapLine(line) {
    return String(line)
        .replace(/[\u200b\ufeff\u00a0]/g, ' ')
        .trim()
        .replace(/^[*_\s]+(?=#)/, '')
        .replace(/(\S)[*_\s]+$/, (m, c) => (/[*_]/.test(c) ? m : c))
        .trim();
}

/**
 * A line like "*9 December 2026 | Tag, Tag*" or "*By Bibek Bharati | Awareness | December 2026*":
 * italic, split by "|", containing a date or a "By …" byline. Returns { date, tags } or null.
 */
function parseMetaLine(line) {
    const t = String(line).replace(/[\u200b\ufeff]/g, '').trim();
    const m = t.match(/^[*_]{1,3}(.+?)[*_]{1,3}$/);
    if (!m || !m[1].includes('|')) return null;
    const parts = m[1].split('|').map(p => p.trim()).filter(Boolean);
    let date = '';
    let byline = false;
    const tags = [];
    for (const part of parts) {
        if (/^by\s+/i.test(part)) { byline = true; continue; }
        const d = !date && parseLooseDate(part);
        if (d) { date = d; continue; }
        tags.push(...splitTags(part));
    }
    if (!date && !byline) return null;
    return { date, tags: tags.slice(0, 6) };
}

export function splitTags(s) {
    return String(s ?? '')
        .split(/,|\s+and\s+|\s*&\s*/i)
        .map(t => t.trim())
        .filter(Boolean)
        .slice(0, 6);
}

function parseLooseDate(s) {
    const t = String(s).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    const d = new Date(`${t} UTC`);
    if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1990) return '';
    return d.toISOString().slice(0, 10);
}

function stripInline(s) {
    return String(s).replace(/[*_`~]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
}

/* ---------------- inline Markdown ---------------- */

function inline(text) {
    const codes = [];
    let s = escapeHtml(text);

    // code spans first, so nothing inside them is formatted
    s = s.replace(/`([^`]+)`/g, (_, c) => {
        codes.push(`<code>${c}</code>`);
        return `\u0000${codes.length - 1}\u0000`;
    });

    // images
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (m, alt, src) => {
        const url = safeUrl(src.replace(/&amp;/g, '&'));
        return url ? `<img src="${escapeHtml(url)}" alt="${alt}" loading="lazy">` : alt;
    });

    // links
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
        const url = safeUrl(href.replace(/&amp;/g, '&'));
        if (!url) return label;
        const external = /^https?:/i.test(url);
        return `<a href="${escapeHtml(url)}"${external ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
    });

    // <https://autolinks>
    s = s.replace(/&lt;(https?:\/\/[^\s&]+(?:&amp;[^\s&]+)*)&gt;/g, (m, href) => {
        const url = href.replace(/&amp;/g, '&');
        return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${href}</a>`;
    });

    s = s
        .replace(/\*{4,}|_{4,}/g, '')
        .replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>')
        .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
        .replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>')
        .replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?![*\w])/g, '$1<em>$2</em>')
        .replace(/(^|[^_\w])_(?=\S)([^_]*?\S)_(?![_\w])/g, '$1<em>$2</em>')
        .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');

    return s.replace(/\u0000(\d+)\u0000/g, (_, n) => codes[Number(n)]);
}

/* ---------------- block Markdown ---------------- */

const LIST_RE = /^\s{0,6}([-*+]|\d{1,3}[.)])\s+(.*)$/;
const CALLOUT_RE = /^\[!(KEY|NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i;

function parseBlocks(md) {
    const lines = md.split('\n');
    const blocks = [];
    let i = 0;

    const isBlank = (l) => !l || !l.trim();
    const startsBlock = (l) =>
        /^#{1,6}\s/.test(l) || /^\s*>/.test(l) || /^```/.test(l.trim()) || LIST_RE.test(l) ||
        /^\s*([-*_])(\s*\1){2,}\s*$/.test(l) || /^\s*\|/.test(l);

    while (i < lines.length) {
        const line = lines[i];
        if (isBlank(line)) { i++; continue; }

        // fenced code
        const fence = line.trim().match(/^```\s*([\w-]*)/);
        if (fence) {
            const body = [];
            i++;
            while (i < lines.length && !/^```/.test(lines[i].trim())) body.push(lines[i++]);
            i++;
            blocks.push({ type: 'code', lang: fence[1], text: body.join('\n') });
            continue;
        }

        const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
        if (heading) {
            blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
            i++;
            continue;
        }

        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
            blocks.push({ type: 'hr' });
            i++;
            continue;
        }

        if (/^\s*>/.test(line)) {
            const body = [];
            while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
            blocks.push({ type: 'quote', text: body.join('\n') });
            continue;
        }

        if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
            const rows = [];
            while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
            const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
            blocks.push({ type: 'table', head: cells(rows[0]), rows: rows.slice(2).map(cells) });
            continue;
        }

        const li = line.match(LIST_RE);
        if (li) {
            const ordered = /\d/.test(li[1]);
            const items = [];
            const sameKind = (l) => { const m = l.match(LIST_RE); return m && /\d/.test(m[1]) === ordered ? m : null; };
            while (i < lines.length) {
                const m = sameKind(lines[i]);
                if (m) { items.push(m[2]); i++; continue; }
                if (!isBlank(lines[i]) && /^\s{2,}\S/.test(lines[i]) && items.length) {
                    items[items.length - 1] += ' ' + lines[i].trim();
                    i++;
                    continue;
                }
                // allow one blank line between items of the same list
                if (isBlank(lines[i]) && i + 1 < lines.length && sameKind(lines[i + 1])) { i++; continue; }
                break;
            }
            blocks.push({ type: 'list', ordered, items });
            continue;
        }

        const para = [];
        while (i < lines.length && !isBlank(lines[i]) && !(para.length && startsBlock(lines[i]))) para.push(lines[i++]);
        const img = para.length === 1 && para[0].trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
        if (img) blocks.push({ type: 'figure', alt: img[1], src: img[2], caption: img[3] || '' });
        else blocks.push({ type: 'para', text: para.join('\n') });
    }
    return blocks;
}

const SECTOR_ICONS = [
    [/bank|financ|payment/i, 'fas fa-building-columns'],
    [/health|medic|hospital/i, 'fas fa-heart-pulse'],
    [/govern|defen[cs]e|military|public sector/i, 'fas fa-shield-halved'],
    [/crypto|blockchain|bitcoin|wallet/i, 'fab fa-bitcoin'],
    [/cloud/i, 'fas fa-cloud'],
    [/infrastructure|energy|utility|power/i, 'fas fa-bolt'],
    [/iot|device|sensor/i, 'fas fa-microchip'],
    [/network|telecom/i, 'fas fa-network-wired'],
    [/identity|auth|password|access/i, 'fas fa-key'],
    [/data|database|storage/i, 'fas fa-database'],
    [/education|universit|school|research/i, 'fas fa-graduation-cap'],
    [/ai\b|artificial|machine learning/i, 'fas fa-brain'],
    [/email|phish/i, 'fas fa-envelope-open-text'],
    [/mobile|phone|app/i, 'fas fa-mobile-screen'],
    [/software|code|develop/i, 'fas fa-code'],
    [/threat|attack|malware|ransom/i, 'fas fa-bug'],
];

function iconFor(label) {
    for (const [re, icon] of SECTOR_ICONS) if (re.test(label)) return icon;
    return 'fas fa-circle-nodes';
}

const LABELLED_ITEM = /^\*\*([^*]{1,60}?)\s*[:：]?\*\*\s*[:—–-]?\s*(.+)$/;

const CALLOUT_TITLES = { KEY: 'Key takeaways', NOTE: 'Note', TIP: 'Tip', IMPORTANT: 'Important', WARNING: 'Warning', CAUTION: 'Caution' };
const CALLOUT_ICONS = { KEY: 'fas fa-bolt', NOTE: 'fas fa-circle-info', TIP: 'fas fa-lightbulb', IMPORTANT: 'fas fa-star', WARNING: 'fas fa-triangle-exclamation', CAUTION: 'fas fa-triangle-exclamation' };

function renderBlocks(blocks, ctx) {
    let html = '';
    for (const b of blocks) {
        switch (b.type) {
            case 'heading': {
                if (b.level <= 2) {
                    const text = stripInline(b.text);
                    let id = slugify(text) || `section-${ctx.toc.length + 1}`;
                    while (ctx.ids.has(id)) id += '-x';
                    ctx.ids.add(id);
                    if (ctx.inRefs) { html += '</section>'; ctx.inRefs = false; }
                    if (/^(references|further reading|sources|bibliography|references and further reading)\b/i.test(text)) {
                        html += `<section class="references" aria-labelledby="${id}"><h2 id="${id}">${inline(b.text)}</h2>`;
                        ctx.inRefs = true;
                    } else {
                        ctx.toc.push({ id, text });
                        const num = String(ctx.toc.length).padStart(2, '0');
                        html += `<h2 id="${id}"><span class="num">${num}</span>${inline(b.text)}</h2>`;
                    }
                } else {
                    const level = Math.min(b.level, 4);
                    html += `<h${level}>${inline(b.text)}</h${level}>`;
                }
                break;
            }
            case 'para': {
                const body = inline(b.text).replace(/ {2,}\n/g, '<br>').replace(/\n/g, ' ');
                if (!ctx.leadDone && !ctx.inRefs) {
                    ctx.leadDone = true;
                    html += `<p class="lead">${body}</p>`;
                } else {
                    html += `<p>${body}</p>`;
                }
                break;
            }
            case 'figure': {
                const url = safeUrl(b.src);
                if (!url) break;
                html += `<figure class="post-figure"><img src="${escapeHtml(url)}" alt="${escapeHtml(b.alt)}" loading="lazy">` +
                    (b.caption || b.alt ? `<figcaption>${inline(b.caption || b.alt)}</figcaption>` : '') + '</figure>';
                break;
            }
            case 'quote': {
                const lines = b.text.split('\n');
                const callout = lines[0].trim().match(CALLOUT_RE);
                if (callout) {
                    const kind = callout[1].toUpperCase();
                    const title = callout[2] ? inline(callout[2]) : CALLOUT_TITLES[kind];
                    const inner = renderBlocks(parseBlocks(lines.slice(1).join('\n')), { ...ctx, leadDone: true, inRefs: false, nested: true });
                    const cls = kind === 'WARNING' || kind === 'CAUTION' ? 'callout is-note' : 'callout';
                    html += `<div class="${cls}"><h3><i class="${CALLOUT_ICONS[kind]}" aria-hidden="true"></i> ${title}</h3>${inner}</div>`;
                } else if (b.text.length <= 320 && !/\n\s*\n/.test(b.text)) {
                    html += `<blockquote class="pull-quote">${inline(b.text).replace(/\n/g, ' ')}</blockquote>`;
                } else {
                    const inner = renderBlocks(parseBlocks(b.text), { ...ctx, leadDone: true, inRefs: false, nested: true });
                    html += `<blockquote class="block-quote">${inner}</blockquote>`;
                }
                break;
            }
            case 'list': {
                const labelled = b.items.map(it => it.match(LABELLED_ITEM));
                if (!b.ordered && !ctx.inRefs && !ctx.nested && b.items.length >= 2 && labelled.every(Boolean)) {
                    html += '<div class="sector-grid">' + labelled.map(m =>
                        `<div class="sector"><i class="${iconFor(m[1])}" aria-hidden="true"></i><strong>${inline(m[1])}</strong><span>${inline(m[2])}</span></div>`
                    ).join('') + '</div>';
                } else {
                    const tag = b.ordered ? 'ol' : 'ul';
                    html += `<${tag}>` + b.items.map(it => `<li>${inline(it)}</li>`).join('') + `</${tag}>`;
                }
                break;
            }
            case 'table': {
                html += '<div class="table-wrap"><table><thead><tr>' + b.head.map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
                    b.rows.map(r => '<tr>' + b.head.map((_, k) => `<td>${inline(r[k] || '')}</td>`).join('') + '</tr>').join('') +
                    '</tbody></table></div>';
                break;
            }
            case 'code':
                html += `<pre><code>${escapeHtml(b.text)}</code></pre>`;
                break;
            case 'hr':
                html += '<hr>';
                break;
        }
    }
    return html;
}

/** Markdown body → { html, toc, words } */
export function renderBody(markdown) {
    const md = String(markdown ?? '').replace(/\r\n?/g, '\n');
    const ctx = { toc: [], ids: new Set(['article', 'header', 'refs-end']), leadDone: false, inRefs: false };
    let html = renderBlocks(parseBlocks(md), ctx);
    if (ctx.inRefs) html += '</section>';
    const words = md.replace(/[#>*_`|\-[\]()!]/g, ' ').split(/\s+/).filter(Boolean).length;
    return { html, toc: ctx.toc, words };
}

export function readMinutes(words) {
    return Math.max(1, Math.round(words / 220));
}

/** Plain-text summary from the start of the body, for cards and meta descriptions. */
export function autoSummary(markdown, max = 220) {
    for (const b of parseBlocks(String(markdown ?? '').replace(/\r\n?/g, '\n'))) {
        if (b.type === 'para') {
            const t = stripInline(b.text).replace(/\s+/g, ' ').trim();
            return t.length > max ? t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : t;
        }
    }
    return '';
}

/* ---------------- cover images ---------------- */

export const MEDIA_RE = /^\/blog\/media\/[a-z0-9]{16,64}\.(webp|jpg|png)$/;

/** Only images uploaded through the studio, or https links, may be used as covers. */
export function safeCover(url) {
    const u = String(url || '').trim();
    if (MEDIA_RE.test(u)) return u;
    if (/^https:\/\/[^\s"'<>]+$/i.test(u) && u.length <= 500) return u;
    return '';
}

/* ---------------- page templates ---------------- */

function headCommon({ title, description, canonical, ogType = 'website', extra = '', image = '' }) {
    const ogImage = image ? (image.startsWith('/') ? SITE + image : image) : `${SITE}/assets/bibek-bharati.jpg`;
    return `<meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="theme-color" content="#08090b">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${escapeHtml(canonical)}">
    <meta property="og:type" content="${ogType}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${escapeHtml(canonical)}">
    <meta property="og:image" content="${escapeHtml(ogImage)}">
    <meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
    ${extra}
    <script>document.documentElement.classList.add('js');</script>
    ${MONITOR_SCRIPT}
    <link rel="icon" type="image/svg+xml" href="/b-icon.svg">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/style.css?v=${ASSET_VERSION}">
    <link rel="stylesheet" href="/blog/blog.css?v=${ASSET_VERSION}">`;
}

const SITE_HEADER = `<header id="header">
        <div class="container">
            <nav class="main-nav" aria-label="Primary">
                <a href="/" class="brand" aria-label="Bibek Bharati home">
                    <span class="brand-mark">B</span>
                    <span class="brand-name">BIBEK.B</span>
                </a>
                <div class="nav-links" id="primary-nav">
                    <a href="/#about">ABOUT</a>
                    <a href="/#projects">PROJECTS</a>
                    <a href="/#education">EDUCATION</a>
                    <a href="/blog/" class="active" aria-current="page">BLOG</a>
                    <a href="/#contact" class="nav-contact">CONTACT</a>
                    <a href="/resources/" class="nav-resources"><i class="fas fa-book-open" aria-hidden="true"></i> RESOURCES</a>
                </div>
                <a href="/#contact" class="nav-button">CONTACT <i class="fas fa-arrow-right" aria-hidden="true"></i></a>
                <button class="hamburger" aria-label="Open navigation" aria-expanded="false" aria-controls="primary-nav" type="button">
                    <span></span><span></span><span></span>
                </button>
            </nav>
        </div>
    </header>`;

const SITE_FOOTER = `<footer class="footer">
        <div class="container footer-content">
            <span class="footer-brand"><span class="brand-mark">B</span> Bibek Bharati</span>
            <p>&copy; <span id="year"></span> Bibek Bharati. All rights reserved.</p>
            <a href="#header" class="to-top" aria-label="Back to top"><i class="fas fa-arrow-up"></i></a>
        </div>
    </footer>`;

function chips(tags) {
    return (tags || []).map((t, i) => `<span class="blog-chip${i === 0 ? ' is-accent' : ''}">${escapeHtml(t)}</span>`).join('\n                    ');
}

/** Turns "Quantum computing is changing security. Are we ready?" into the same with the last phrase highlighted. */
function titleHtml(title) {
    const t = String(title).trim();
    const m = t.match(/^([\s\S]*?\s)((?:the\s+)?\S+\s+\S+[?!.]?)$/i);
    if (!m || t.split(/\s+/).length < 5) return escapeHtml(t);
    return `${escapeHtml(m[1])}<em>${escapeHtml(m[2])}</em>`;
}

/**
 * Full HTML page for a post.
 * post: { slug, title, summary, tags[], date, body (markdown), status }
 */
export function renderPostPage(post, { preview = false } = {}) {
    // Leftover "# Title" / "*By … | date*" lines from pasted text are never shown twice.
    const cleaned = extractHeader(post.body);
    const bodyMd = cleaned.title ? cleaned.body : post.body;
    const cover = safeCover(post.cover);
    const { html, toc, words } = renderBody(bodyMd);
    const mins = readMinutes(words);
    const url = `${SITE}/blog/${post.slug}/`;
    const summary = post.summary || autoSummary(bodyMd);
    const dateText = formatDate(post.date);
    const ld = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: summary,
        datePublished: post.date,
        dateModified: (post.updated || post.date || '').slice(0, 10),
        author: { '@type': 'Person', name: 'Bibek Bharati', url: `${SITE}/` },
        image: cover ? (cover.startsWith('/') ? SITE + cover : cover) : `${SITE}/assets/bibek-bharati.jpg`,
        mainEntityOfPage: url,
    }).replace(/</g, '\\u003c');

    const tocHtml = toc.length >= 2 ? `<nav class="toc" aria-label="Contents">
                        <h2>Contents</h2>
                        <ol>
                            ${toc.map(t => `<li><a href="#${t.id}">${escapeHtml(t.text)}</a></li>`).join('\n                            ')}
                        </ol>
                    </nav>` : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
    ${headCommon({
        title: `${post.title} | Bibek Bharati`,
        description: summary,
        canonical: url,
        ogType: 'article',
        image: cover,
        extra: `<meta name="author" content="Bibek Bharati">
    <meta property="article:published_time" content="${escapeHtml(post.date)}">
    ${preview || post.status !== 'published' ? '<meta name="robots" content="noindex">' : ''}
    <script type="application/ld+json">${ld}</script>`,
    })}
</head>
<body>
    <div class="blog-progress" aria-hidden="true"></div>
    <a class="skip-link" href="#article">Skip to article</a>
    ${preview ? '<div class="preview-banner">Preview — not published yet</div>' : ''}
    ${SITE_HEADER}

    <main class="blog-shell">
        <div class="container">
            <div class="post-header">
                <a href="/blog/" class="post-back"><i class="fas fa-arrow-left" aria-hidden="true"></i> ALL POSTS</a>
                ${post.tags && post.tags.length ? `<div class="blog-meta-row">
                    ${chips(post.tags)}
                </div>` : ''}
                <h1>${titleHtml(post.title)}</h1>
                ${post.summary ? `<p class="post-dek">${escapeHtml(post.summary)}</p>` : ''}
                <div class="post-byline">
                    <div class="post-author">
                        <img src="/assets/bibek-bharati.webp" alt="Bibek Bharati" width="46" height="46">
                        <div>
                            <strong>Bibek Bharati</strong>
                            <span>MSc Cyber Security Management · Coventry University</span>
                        </div>
                    </div>
                    <div class="post-facts">
                        ${dateText ? `<span><i class="far fa-calendar" aria-hidden="true"></i><time datetime="${escapeHtml(post.date)}">${dateText}</time></span>` : ''}
                        <span><i class="far fa-clock" aria-hidden="true"></i>${mins} min read</span>
                    </div>
                </div>
            </div>

            ${cover ? `<figure class="post-cover"><img src="${escapeHtml(cover)}" alt="" fetchpriority="high"></figure>` : ''}

            <div class="post-layout">
                <article class="prose" id="article">
                    ${html}

                    <div class="post-end">
                        <p>Thanks for reading. More writing on security, research and emerging technology on the blog.</p>
                        <a href="/blog/" class="btn btn-primary">All posts <i class="fas fa-arrow-right" aria-hidden="true"></i></a>
                    </div>
                </article>

                <aside class="post-aside" aria-label="Article tools">
                    ${tocHtml}
                    <div class="share-box">
                        <h2>Share</h2>
                        <div class="share-buttons">
                            <button type="button" data-copy aria-label="Copy link"><i class="fas fa-link" aria-hidden="true"></i></button>
                            <a data-share="linkedin" href="#" target="_blank" rel="noopener" aria-label="Share on LinkedIn"><i class="fab fa-linkedin-in" aria-hidden="true"></i></a>
                            <a data-share="x" href="#" target="_blank" rel="noopener" aria-label="Share on X"><i class="fab fa-x-twitter" aria-hidden="true"></i></a>
                            <a data-share="email" href="#" aria-label="Share by email"><i class="fas fa-envelope" aria-hidden="true"></i></a>
                        </div>
                        <p class="share-status" role="status"></p>
                    </div>
                </aside>
            </div>
        </div>
    </main>

    ${SITE_FOOTER}

    <script src="/script.js?v=${ASSET_VERSION}"></script>
    <script src="/blog/blog.js?v=${ASSET_VERSION}"></script>
</body>
</html>`;
}

/* ---------------- blog index cards ---------------- */

function hash(s) {
    let h = 2166136261;
    for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

/** Decorative cover art, different for every post but always in the site palette. */
export function coverArt(seed, label) {
    const h = hash(seed);
    const r = (n, min, max) => min + ((h >>> n) % (max - min + 1));
    const style = h % 3;
    let shapes = '';
    if (style === 0) {
        for (let k = 0; k < 4; k++) shapes += `<circle cx="300" cy="180" r="${40 + k * r(k, 30, 42)}" fill="none" stroke="url(#g)" stroke-opacity="${0.9 - k * 0.18}" stroke-width="1.4"/>`;
        shapes += `<circle cx="300" cy="180" r="14" fill="#c6f36b"/>`;
    } else if (style === 1) {
        const pts = [];
        for (let k = 0; k < 9; k++) pts.push([60 + ((h >>> (k * 3)) % 480), 40 + ((h >>> (k * 2 + 5)) % 280)]);
        for (let k = 0; k < pts.length - 1; k++) shapes += `<line x1="${pts[k][0]}" y1="${pts[k][1]}" x2="${pts[k + 1][0]}" y2="${pts[k + 1][1]}" stroke="url(#g)" stroke-opacity="0.7" stroke-width="1.3"/>`;
        shapes += pts.map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${k % 3 === 0 ? 7 : 4}" fill="${k % 2 ? '#8fb2ff' : '#c6f36b'}"/>`).join('');
    } else {
        for (let k = 0; k < 6; k++) {
            const y = 70 + k * 42;
            shapes += `<path d="M0 ${y} C 150 ${y - r(k, 20, 70)}, 300 ${y + r(k + 4, 20, 70)}, 600 ${y - 10}" fill="none" stroke="url(#g)" stroke-opacity="${0.25 + k * 0.12}" stroke-width="1.4"/>`;
        }
    }
    return `<svg viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice">
                            <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c6f36b"/><stop offset="1" stop-color="#8fb2ff"/></linearGradient></defs>
                            ${shapes}
                            <text x="40" y="330" font-family="JetBrains Mono, monospace" font-size="15" fill="#c6f36b" opacity="0.75">${escapeHtml(String(label || '').toUpperCase().slice(0, 32))}</text>
                        </svg>`;
}

/** Card for the /blog/ list. meta: { slug, title, summary, tags, date, readMins } */
export function renderCard(meta, { latest = false } = {}) {
    const tags = (meta.tags || []).slice(0, 2);
    return `<article class="post-card reveal">
                    ${latest ? '<span class="featured-tag">Latest</span>' : ''}
                    <div class="post-card-art${safeCover(meta.cover) ? ' has-image' : ''}" aria-hidden="true">
                        ${safeCover(meta.cover)
                            ? `<img src="${escapeHtml(safeCover(meta.cover))}" alt="" loading="lazy">`
                            : coverArt(meta.slug, (meta.tags || [])[0] || 'Blog')}
                    </div>
                    <div class="post-card-body">
                        ${tags.length ? `<div class="blog-meta-row" style="margin:0">${chips(tags)}</div>` : ''}
                        <h2><a href="/blog/${escapeHtml(meta.slug)}/">${escapeHtml(meta.title)}</a></h2>
                        ${meta.summary ? `<p>${escapeHtml(meta.summary)}</p>` : ''}
                        <div class="post-card-foot">
                            <span><time datetime="${escapeHtml(meta.date)}">${formatShortDate(meta.date)}</time> · ${Number(meta.readMins) || 1} min read</span>
                            <span class="read">Read article <i class="fas fa-arrow-right" aria-hidden="true"></i></span>
                        </div>
                    </div>
                </article>`;
}
