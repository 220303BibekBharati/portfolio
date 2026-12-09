(function () {
    let doc;
    try {
        doc = JSON.parse(document.getElementById('doc-data').textContent);
    } catch {
        location.replace('/resources/');
        return;
    }

    const $ = (id) => document.getElementById(id);
    const frame = $('rd-frame');
    const scroll = $('rd-scroll');
    const loading = $('rd-loading');
    const pill = $('rd-pagepill');
    const toc = $('rd-toc');
    const tocList = $('toc-list');
    const side = $('rd-side');
    const backdrop = $('rd-backdrop');
    const infoBtn = $('info-btn');
    const zoomBtn = $('zoom-btn');
    const toast = $('toast');

    const shareUrl = new URL(doc.readUrl, location.origin).href;
    const uploaded = doc.uploaded ? new Date(doc.uploaded) : null;

    /* ---------- facts ---------- */

    if (uploaded) {
        $('fact-date').textContent = uploaded.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    if (doc.size) {
        $('fact-format').textContent = `HTML · ${doc.size < 1048576 ? Math.round(doc.size / 1024) + ' KB' : (doc.size / 1048576).toFixed(1) + ' MB'}`;
    }

    /* ---------- document ---------- */

    $('full-btn').href = doc.src;
    const ready = () => loading.classList.add('done');
    frame.addEventListener('load', ready);
    setTimeout(ready, 4000); // never leave the overlay up
    frame.src = doc.embedSrc || doc.src;

    const send = (msg) => frame.contentWindow && frame.contentWindow.postMessage({ __reader: 1, ...msg }, '*');

    let sections = [];
    let totalPages = 0;

    function parseLabel(label, index) {
        // "Page 3: Quantum fundamentals" -> { page: 3, text: "Quantum fundamentals" }
        const m = /^page\s+(\d+)\s*[:\-–—]\s*(.+)$/i.exec(label);
        if (m) return { page: Number(m[1]), text: m[2] };
        return { page: null, text: label || `Section ${index + 1}` };
    }

    window.addEventListener('message', (e) => {
        if (e.source !== frame.contentWindow || !e.data || !e.data.__reader) return;

        if (e.data.type === 'sections') {
            ready();
            sections = (e.data.items || []).map((s, i) => ({ id: s.id, ...parseLabel(s.label, i) }));
            totalPages = e.data.pages || sections.filter((s) => s.page).length || 0;
            if (totalPages) $('fact-pages').textContent = String(totalPages);

            if (sections.length) {
                tocList.innerHTML = '';
                sections.forEach((s, i) => {
                    const li = document.createElement('li');
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.dataset.id = s.id;
                    const num = document.createElement('span');
                    num.className = 'toc-num';
                    num.textContent = String(i + 1).padStart(2, '0');
                    const text = document.createElement('span');
                    text.className = 'toc-text';
                    text.textContent = s.text;
                    btn.append(num, text);
                    if (s.page) {
                        const pg = document.createElement('span');
                        pg.className = 'toc-page';
                        pg.textContent = `p. ${s.page}`;
                        btn.append(pg);
                    }
                    li.append(btn);
                    tocList.append(li);
                });
                toc.hidden = false;
                setActive(sections[0].id);
            }
        }

        if (e.data.type === 'active') setActive(e.data.id);
    });

    function setActive(id) {
        const index = sections.findIndex((s) => s.id === id);
        tocList.querySelectorAll('button').forEach((b) => {
            const on = b.dataset.id === id;
            b.classList.toggle('active', on);
            if (on) b.setAttribute('aria-current', 'true');
            else b.removeAttribute('aria-current');
        });
        if (index === -1) return;
        const s = sections[index];
        if (totalPages && s.page) {
            pill.innerHTML = `Page <b>${s.page}</b> of ${totalPages}<span>${escapeHtml(s.text)}</span>`;
            pill.hidden = false;
        }
    }

    tocList.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-id]');
        if (!btn) return;
        send({ type: 'goto', id: btn.dataset.id });
        setActive(btn.dataset.id);
        closeSheet();
    });

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    /* ---------- mobile sheet ---------- */

    function openSheet() {
        document.body.classList.add('sheet-open');
        backdrop.hidden = false;
        infoBtn.setAttribute('aria-expanded', 'true');
    }

    function closeSheet() {
        document.body.classList.remove('sheet-open');
        backdrop.hidden = true;
        infoBtn.setAttribute('aria-expanded', 'false');
    }

    infoBtn.addEventListener('click', () => (document.body.classList.contains('sheet-open') ? closeSheet() : openSheet()));
    backdrop.addEventListener('click', closeSheet);
    $('sheet-close').addEventListener('click', closeSheet);

    /* ---------- zoom (narrow screens) ---------- */

    zoomBtn.addEventListener('click', () => {
        const on = !document.body.classList.contains('zoomed');
        document.body.classList.toggle('zoomed', on);
        zoomBtn.setAttribute('aria-pressed', String(on));
        zoomBtn.querySelector('i').className = on ? 'fas fa-magnifying-glass-minus' : 'fas fa-magnifying-glass-plus';
        zoomBtn.querySelector('span').textContent = on ? 'Fit' : 'Zoom';
        if (on) scroll.scrollLeft = 0;
    });

    /* ---------- toast ---------- */

    function showToast(msg) {
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(showToast.t);
        showToast.t = setTimeout(() => toast.classList.remove('show'), 2400);
    }

    async function copy(text, done) {
        try {
            await navigator.clipboard.writeText(text);
            showToast(done);
        } catch {
            prompt('Copy:', text);
        }
    }

    /* ---------- actions ---------- */

    $('print-btn').addEventListener('click', () => {
        if (frame.contentWindow) send({ type: 'print' });
        else window.open(doc.src, '_blank', 'noopener');
    });

    $('share-btn').addEventListener('click', async () => {
        if (navigator.share) {
            try {
                await navigator.share({ title: doc.title, text: `${doc.title} — Bibek Bharati`, url: shareUrl });
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }
        copy(shareUrl, 'Link copied to clipboard.');
    });

    $('download-btn').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
            const res = await fetch(doc.src, { credentials: 'same-origin' });
            if (!res.ok) throw new Error();
            const url = URL.createObjectURL(await res.blob());
            const a = Object.assign(document.createElement('a'), { href: url, download: `${doc.id.split('/')[1]}.html` });
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
        } catch {
            showToast('Download failed — try “Open document on its own”.');
        } finally {
            btn.disabled = false;
        }
    });

    /* ---------- citation ---------- */

    const modal = $('cite-modal');
    const citeText = $('cite-text');
    const year = uploaded ? uploaded.getFullYear() : 'n.d.';
    const longDate = uploaded ? uploaded.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const apaDate = uploaded ? `${year}, ${uploaded.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : 'n.d.';
    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const key = `bharati${year}${(doc.title.match(/[A-Za-z]+/) || ['paper'])[0].toLowerCase()}`;

    const citations = {
        apa: `Bharati, B. (${apaDate}). ${doc.title}. Bibek Bharati Research. ${shareUrl}`,
        harvard: `Bharati, B. (${year}) ${doc.title}. Bibek Bharati Research. Available at: ${shareUrl} (Accessed: ${today}).`,
        bibtex: `@misc{${key},\n  author       = {Bharati, Bibek},\n  title        = {${doc.title}},\n  year         = {${year}},\n  howpublished = {\\url{${shareUrl}}},\n  note         = {${doc.topic}${longDate ? ', published ' + longDate : ''}}\n}`,
    };
    let style = 'apa';

    function renderCite() {
        citeText.textContent = citations[style];
        modal.querySelectorAll('[data-style]').forEach((b) => b.classList.toggle('active', b.dataset.style === style));
    }

    $('cite-btn').addEventListener('click', () => {
        renderCite();
        modal.hidden = false;
        $('cite-copy').focus();
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.closest('[data-close]')) modal.hidden = true;
        const tab = e.target.closest('[data-style]');
        if (tab) {
            style = tab.dataset.style;
            renderCite();
        }
    });

    $('cite-copy').addEventListener('click', () => copy(citations[style], 'Citation copied.'));

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            modal.hidden = true;
            closeSheet();
        }
    });
})();
