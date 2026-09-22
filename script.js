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

    navLinks.forEach(link => {
        link.addEventListener('click', () => nav.classList.remove('active'));
    });

    if (navButton) {
        navButton.addEventListener('click', () => nav.classList.remove('active'));
    }

    if (menuBtn) {
        menuBtn.addEventListener('click', () => {
            nav.classList.toggle('active');
        });
    }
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

    const phrases = [
        'soc.analysis --mode active',
        'incident.response --status ready',
        'cloud.audit --review critical',
        'iot.security --scan stable'
    ];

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
    if (!hero || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    hero.addEventListener('pointermove', (event) => {
        const rect = hero.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;

        const glowLeft = hero.querySelector('.hero-glow-left');
        const glowRight = hero.querySelector('.hero-glow-right');

        if (glowLeft) {
            glowLeft.style.transform = `translate(${(x - 0.5) * 26}px, ${(y - 0.5) * 18}px)`;
        }

        if (glowRight) {
            glowRight.style.transform = `translate(${(x - 0.5) * -22}px, ${(y - 0.5) * -14}px)`;
        }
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

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.18 });

        revealItems.forEach((item) => observer.observe(item));
        return;
    }

    revealItems.forEach((item) => item.classList.add('visible'));
}

window.addEventListener('load', () => {
    handleScroll();
    setActiveLink();
    initTyping();
    initParallax();
    initYear();
    initRevealAnimations();
});

initNavBehaviour();
