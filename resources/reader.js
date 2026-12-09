(function () {
    let doc;
    try {
        doc = JSON.parse(document.getElementById('doc-data').textContent);
    } catch {
        location.replace('/resources/');
        return;
    }

    const frame = document.getElementById('reader-frame');
    const scroll = document.getElementById('reader-scroll');
    const loading = document.getElementById('reader-loading');
    const zoomBtn = document.getElementById('zoom-btn');
    const shareBtn = document.getElementById('share-btn');
    const downloadBtn = document.getElementById('download-btn');
    const fullBtn = document.getElementById('full-btn');
    const details = document.getElementById('reader-details');
    const toast = document.getElementById('toast');

    /* ---------- details line ---------- */

    const parts = [];
    if (doc.uploaded) {
        parts.push(new Date(doc.uploaded).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }));
    }
    if (doc.size) {
        parts.push(doc.size < 1024 * 1024 ? `${Math.round(doc.size / 1024)} KB` : `${(doc.size / 1024 / 1024).toFixed(1)} MB`);
    }
    details.textContent = parts.join(' · ');

    /* ---------- document ---------- */

    fullBtn.href = doc.src;
    frame.addEventListener('load', () => loading.classList.add('done'));
    frame.src = doc.src;

    /* ---------- zoom (phones / tablets): full-size pages with sideways scroll ---------- */

    function setZoom(on) {
        document.body.classList.toggle('zoomed', on);
        zoomBtn.setAttribute('aria-pressed', String(on));
        zoomBtn.querySelector('i').className = on ? 'fas fa-magnifying-glass-minus' : 'fas fa-magnifying-glass-plus';
        zoomBtn.querySelector('span').textContent = on ? 'Fit' : 'Zoom';
        zoomBtn.title = on ? 'Fit pages to screen' : 'Show pages at full size';
        if (on) {
            // start at the left edge of the page content
            scroll.scrollLeft = 0;
        }
    }

    zoomBtn.addEventListener('click', () => setZoom(!document.body.classList.contains('zoomed')));

    /* ---------- share ---------- */

    function showToast(msg) {
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(showToast.t);
        showToast.t = setTimeout(() => toast.classList.remove('show'), 2400);
    }

    shareBtn.addEventListener('click', async () => {
        const url = new URL(doc.readUrl, location.origin).href;
        if (navigator.share) {
            try {
                await navigator.share({ title: doc.title, text: `${doc.title} — Bibek Bharati`, url });
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }
        try {
            await navigator.clipboard.writeText(url);
            showToast('Link copied to clipboard.');
        } catch {
            prompt('Copy this link:', url);
        }
    });

    /* ---------- download ---------- */

    downloadBtn.addEventListener('click', async () => {
        downloadBtn.disabled = true;
        try {
            const res = await fetch(doc.src, { credentials: 'same-origin' });
            if (!res.ok) throw new Error();
            const blob = await res.blob();
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `${doc.id.split('/')[1]}.html`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        } catch {
            showToast('Download failed. Try “Full screen” and save from there.');
        } finally {
            downloadBtn.disabled = false;
        }
    });
})();
