(function () {
    const $ = (sel) => document.querySelector(sel);
    const isOwnerPage = document.body.dataset.mode === 'admin';
    const library = $('#library');
    const search = $('#search');
    const countEl = $('#doc-count');
    const topicInput = $('#topic');
    const topicList = $('#topic-list');
    const form = $('#upload-form');
    const fileInput = $('#file-input');
    const dropZone = $('#drop-zone');
    const queue = $('#file-queue');
    const uploadBtn = $('#upload-btn');
    const statusEl = $('#upload-status');
    const toast = $('#toast');

    let docs = [];
    let selected = [];

    /* ---------- helpers ---------- */

    function esc(s) {
        return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function formatSize(bytes) {
        if (!bytes) return '';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    }

    function formatDate(iso) {
        if (!iso) return '';
        const d = new Date(iso);
        return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    }

    function showToast(msg, isError) {
        toast.textContent = msg;
        toast.classList.toggle('error', !!isError);
        toast.classList.add('show');
        clearTimeout(showToast.t);
        showToast.t = setTimeout(() => toast.classList.remove('show'), 2800);
    }

    async function api(path, options = {}) {
        const res = await fetch(`/resources/api/${path}`, { credentials: 'same-origin', ...options });
        if (res.status === 401 && isOwnerPage) {
            location.reload(); // session expired -> owner login screen
            throw new Error('Session expired');
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
    }

    /* ---------- library ---------- */

    async function load() {
        try {
            const data = await api('list');
            docs = data.docs || [];
            render();
        } catch (err) {
            library.innerHTML = `<div class="empty-state panel-surface error"><i class="fas fa-triangle-exclamation"></i> ${esc(err.message)}</div>`;
        }
    }

    function render() {
        const q = search.value.trim().toLowerCase();
        const filtered = q
            ? docs.filter((d) => d.title.toLowerCase().includes(q) || d.topic.toLowerCase().includes(q))
            : docs;

        // topic suggestions for the upload form (owner page only)
        if (topicList) {
            const topics = [...new Map(docs.map((d) => [d.topicSlug, d.topic])).values()].sort((a, b) => a.localeCompare(b));
            topicList.innerHTML = topics.map((t) => `<option value="${esc(t)}"></option>`).join('');
        }
        countEl.textContent = docs.length ? `${docs.length}` : '';

        if (!docs.length) {
            library.innerHTML = `<div class="empty-state panel-surface"><i class="fas fa-folder-open"></i><strong>No resources yet</strong><span>${isOwnerPage ? 'Upload your first HTML file to start a topic.' : 'New research will appear here soon.'}</span></div>`;
            return;
        }
        if (!filtered.length) {
            library.innerHTML = `<div class="empty-state panel-surface"><i class="fas fa-magnifying-glass"></i> Nothing matches “${esc(q)}”.</div>`;
            return;
        }

        const groups = new Map();
        for (const d of filtered) {
            if (!groups.has(d.topicSlug)) groups.set(d.topicSlug, { name: d.topic, items: [] });
            groups.get(d.topicSlug).items.push(d);
        }

        library.innerHTML = [...groups.values()]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((g) => `
                <article class="topic-card panel-surface">
                    <header class="topic-head">
                        <h3><i class="fas fa-folder"></i> ${esc(g.name)}</h3>
                        <span class="topic-count">${g.items.length} ${g.items.length === 1 ? 'file' : 'files'}</span>
                    </header>
                    <ul class="doc-list">
                        ${g.items.map((d) => `
                            <li class="doc-row">
                                <a class="doc-main" href="${esc(d.url)}" target="_blank" rel="noopener">
                                    <i class="fas fa-file-lines"></i>
                                    <span class="doc-text">
                                        <span class="doc-title">${esc(d.title)}</span>
                                        <span class="doc-meta">${esc(formatDate(d.uploaded))}${d.size ? ' · ' + esc(formatSize(d.size)) : ''}</span>
                                    </span>
                                </a>
                                <div class="doc-actions">
                                    <button type="button" class="icon-btn" data-copy="${esc(d.url)}" aria-label="Copy link to ${esc(d.title)}" title="Copy link"><i class="fas fa-link"></i></button>
                                    ${isOwnerPage ? `<button type="button" class="icon-btn danger" data-delete="${esc(d.id)}" data-title="${esc(d.title)}" aria-label="Delete ${esc(d.title)}" title="Delete"><i class="fas fa-trash"></i></button>` : ''}
                                </div>
                            </li>`).join('')}
                    </ul>
                </article>`)
            .join('');
    }

    library.addEventListener('click', async (e) => {
        const copyBtn = e.target.closest('[data-copy]');
        if (copyBtn) {
            const link = new URL(copyBtn.dataset.copy, location.origin).href;
            try {
                await navigator.clipboard.writeText(link);
                showToast('Link copied.');
            } catch {
                prompt('Copy this link:', link);
            }
            return;
        }

        const delBtn = e.target.closest('[data-delete]');
        if (delBtn) {
            if (!confirm(`Delete “${delBtn.dataset.title}”? This can't be undone.`)) return;
            delBtn.disabled = true;
            try {
                await api('delete', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: delBtn.dataset.delete }),
                });
                docs = docs.filter((d) => d.id !== delBtn.dataset.delete);
                render();
                showToast('Deleted.');
            } catch (err) {
                delBtn.disabled = false;
                showToast(err.message, true);
            }
        }
    });

    search.addEventListener('input', render);

    /* ---------- public page: show "Manage" when the owner is signed in ---------- */

    const ownerLink = $('#owner-link');
    if (ownerLink) {
        fetch('/resources/api/session', { credentials: 'same-origin' })
            .then((r) => r.json())
            .then((d) => {
                if (d.owner) {
                    ownerLink.innerHTML = '<i class="fas fa-pen-to-square"></i><span>Manage</span>';
                    ownerLink.classList.add('is-owner');
                }
            })
            .catch(() => {});
    }

    if (isOwnerPage && form) {
        initUpload();
    }

    function initUpload() {

        function setFiles(list) {
            selected = [...list].filter((f) => /\.html?$/i.test(f.name));
            const skipped = list.length - selected.length;
            queue.innerHTML = selected
                .map((f) => `<li><i class="fas fa-file-code"></i><span>${esc(f.name)}</span><small>${esc(formatSize(f.size))}</small></li>`)
                .join('');
            statusEl.textContent = skipped ? `${skipped} non-HTML file(s) ignored.` : '';
            statusEl.className = 'form-status';
            dropZone.classList.toggle('has-files', selected.length > 0);
        }

        fileInput.addEventListener('change', () => setFiles(fileInput.files));

        ['dragenter', 'dragover'].forEach((ev) => dropZone.addEventListener(ev, (e) => {
            e.preventDefault();
            dropZone.classList.add('dragging');
        }));
        ['dragleave', 'drop'].forEach((ev) => dropZone.addEventListener(ev, (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragging');
        }));
        dropZone.addEventListener('drop', (e) => setFiles(e.dataTransfer.files));

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!topicInput.value.trim()) {
                topicInput.focus();
                return;
            }
            if (!selected.length) {
                statusEl.textContent = 'Choose at least one .html file.';
                statusEl.className = 'form-status error';
                return;
            }

            const body = new FormData();
            body.append('topic', topicInput.value.trim());
            selected.forEach((f) => body.append('file', f, f.name));

            uploadBtn.disabled = true;
            uploadBtn.querySelector('span').textContent = 'Uploading…';
            statusEl.textContent = '';

            try {
                const data = await api('upload', { method: 'POST', body });
                const ok = (data.saved || []).length;
                const bad = (data.rejected || []).map((r) => `${r.name}: ${r.reason}`);
                fileInput.value = '';
                setFiles([]);
                statusEl.textContent = `Uploaded ${ok} file${ok === 1 ? '' : 's'}.` + (bad.length ? ` Skipped — ${bad.join('; ')}` : '');
                statusEl.className = 'form-status ' + (bad.length ? 'warn' : 'success');
                await load();
            } catch (err) {
                statusEl.textContent = err.message;
                statusEl.className = 'form-status error';
            } finally {
                uploadBtn.disabled = false;
                uploadBtn.querySelector('span').textContent = 'Upload';
            }
        });
    }

    load();
})();
