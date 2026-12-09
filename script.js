const header = document.getElementById('header');
const navLinks = document.querySelectorAll('.nav-links a[href^="#"]');

function handleScroll() {
    if (header) header.classList.toggle('scrolled', window.scrollY > 12);
}

function initNavBehaviour() {
    const nav = document.querySelector('.nav-links');
    const menuBtn = document.querySelector('.hamburger');
    if (!nav) return;

    const setOpen = (open) => {
        nav.classList.toggle('active', open);
        if (menuBtn) {
            menuBtn.classList.toggle('open', open);
            menuBtn.setAttribute('aria-expanded', String(open));
            menuBtn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        }
    };

    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));

    if (menuBtn) {
        menuBtn.addEventListener('click', (event) => {
            event.stopPropagation();
            setOpen(!nav.classList.contains('active'));
        });
    }

    document.addEventListener('click', (event) => {
        if (nav.classList.contains('active') && !nav.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setOpen(false);
    });

    const desktop = window.matchMedia('(min-width: 1101px)');
    const onDesktop = (event) => { if (event.matches) setOpen(false); };
    if (desktop.addEventListener) desktop.addEventListener('change', onDesktop);
    else if (desktop.addListener) desktop.addListener(onDesktop);
}

function setActiveLink() {
    const sections = document.querySelectorAll('main section[id]');
    let currentId = '';
    sections.forEach((section) => {
        if (window.scrollY >= section.offsetTop - 160) currentId = section.id;
    });
    navLinks.forEach((link) => link.classList.toggle('active', link.getAttribute('href') === `#${currentId}`));
}

function initRevealAnimations() {
    const items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    items.forEach((item) => {
        const siblings = [...item.parentElement.children].filter((el) => el.classList.contains('reveal'));
        const index = siblings.indexOf(item);
        if (index > 0) item.style.transitionDelay = `${Math.min(index, 4) * 70}ms`;
    });

    if (!('IntersectionObserver' in window)) {
        items.forEach((item) => item.classList.add('visible'));
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    items.forEach((item) => observer.observe(item));
}

// Latest research papers from the Resources library.
async function initResearch() {
    const list = document.getElementById('research-list');
    if (!list || !window.fetch) return;

    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

    try {
        const res = await fetch('/resources/api/list', { headers: { Accept: 'application/json' } });
        if (!res.ok) return;
        const docs = ((await res.json()).docs || []).slice(0, 2);
        if (!docs.length) return;

        const cards = docs.map((d, i) => `
            <a class="card research-card${i === 0 ? ' featured' : ''}" href="${esc(d.readUrl || d.url)}">
                <span class="research-topic">${esc(d.topic)}</span>
                <h3>${esc(d.title)}</h3>
                <span class="research-meta"><span>${esc(fmt(d.uploaded))}</span><span>Read paper <i class="fas fa-arrow-right"></i></span></span>
            </a>`);

        if (docs.length === 1) {
            cards.push(`
            <a class="card research-card" href="/resources/">
                <span class="research-topic">Library</span>
                <h3>Browse all research papers and notes</h3>
                <span class="research-meta"><span>Resources</span><span>Open <i class="fas fa-arrow-right"></i></span></span>
            </a>`);
        }

        list.innerHTML = cards.join('');
    } catch {
        /* keep the static fallback card */
    }
}

function initYear() {
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
}

window.addEventListener('scroll', () => {
    handleScroll();
    setActiveLink();
}, { passive: true });

initNavBehaviour();
initRevealAnimations();
initYear();
initResearch();
handleScroll();
setActiveLink();
