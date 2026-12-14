const header = document.getElementById('header');
const navLinks = document.querySelectorAll('.nav-links a');

function handleScroll() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 20);
}

function initNavBehaviour() {
    const nav = document.querySelector('.nav-links');
    const menuBtn = document.querySelector('.hamburger');
    const navButton = document.querySelector('.nav-button');

    if (!nav) return;

    const setOpen = (open) => {
        nav.classList.toggle('active', open);
        if (menuBtn) {
            menuBtn.classList.toggle('open', open);
            menuBtn.setAttribute('aria-expanded', String(open));
            menuBtn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        }
    };

    navLinks.forEach(link => {
        link.addEventListener('click', () => setOpen(false));
    });

    if (navButton) {
        navButton.addEventListener('click', () => setOpen(false));
    }

    if (menuBtn) {
        menuBtn.addEventListener('click', (event) => {
            event.stopPropagation();
            setOpen(!nav.classList.contains('active'));
        });
    }

    // Close the mobile menu when tapping outside it, pressing Escape, or resizing to desktop.
    document.addEventListener('click', (event) => {
        if (nav.classList.contains('active') && !nav.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setOpen(false);
    });

    const desktop = window.matchMedia('(min-width: 1101px)');
    const onDesktop = (event) => { if (event.matches) setOpen(false); };
    if (desktop.addEventListener) desktop.addEventListener('change', onDesktop);
    else if (desktop.addListener) desktop.addListener(onDesktop); // older Safari / iOS
}

function setActiveLink() {
    const sections = document.querySelectorAll('section[id]');
    let currentId = 'home';

    sections.forEach(section => {
        const top = section.offsetTop - 140;
        if (window.scrollY >= top) {
            currentId = section.getAttribute('id');
        }
    });

    navLinks.forEach(link => {
        const isActive = link.getAttribute('href') === `#${currentId}`;
        link.classList.toggle('active', isActive);
    });
}

function initTyping() {
    const typedText = document.querySelector('.typed-text');
    if (!typedText) return;

    let phrases = [
        'soc.analysis --mode active',
        'incident.response --status ready',
        'cloud.audit --review critical',
        'iot.security --scan stable'
    ];
    // Phrases set in the Studio arrive as a data attribute on the element.
    try {
        const custom = JSON.parse(typedText.dataset.phrases || 'null');
        if (Array.isArray(custom) && custom.length) phrases = custom.map(String);
    } catch (e) { /* keep defaults */ }

    let phraseIndex = 0;
    let charIndex = 0;
    let deleting = false;

    const tick = () => {
        const current = phrases[phraseIndex];

        if (!deleting) {
            charIndex += 1;
            typedText.textContent = current.slice(0, charIndex);
            if (charIndex >= current.length) {
                deleting = true;
                setTimeout(tick, 1300);
                return;
            }
        } else {
            charIndex -= 1;
            typedText.textContent = current.slice(0, charIndex);
            if (charIndex <= 0) {
                deleting = false;
                phraseIndex = (phraseIndex + 1) % phrases.length;
            }
        }

        const speed = deleting ? 32 : 90;
        setTimeout(tick, speed);
    };

    setTimeout(tick, 700);
}

function initParallax() {
    const hero = document.querySelector('.hero');
    if (!hero) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return;

    hero.addEventListener('pointermove', (event) => {
        const rect = hero.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        hero.style.setProperty('--mx', `${x * 40}px`);
        hero.style.setProperty('--my', `${y * 30}px`);
    });
}

function initYear() {
    const year = document.getElementById('year');
    if (year) {
        year.textContent = new Date().getFullYear();
    }
}

window.addEventListener('scroll', () => {
    handleScroll();
    setActiveLink();
});

function initRevealAnimations() {
    const revealItems = document.querySelectorAll('.reveal');
    if (!revealItems.length) return;

    // small stagger for items that share a parent (cards in a grid)
    revealItems.forEach((item) => {
        const siblings = [...item.parentElement.children].filter((el) => el.classList.contains('reveal'));
        const index = siblings.indexOf(item);
        if (index > 0) item.style.transitionDelay = `${Math.min(index, 4) * 80}ms`;
    });

    if (!('IntersectionObserver' in window)) {
        revealItems.forEach((item) => item.classList.add('visible'));
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealItems.forEach((item) => observer.observe(item));
}

window.addEventListener('load', () => {
    handleScroll();
    setActiveLink();
    initTyping();
    initParallax();
    initYear();
});

initRevealAnimations();

initNavBehaviour();
