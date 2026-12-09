(function () {
    'use strict';

    // Reading progress bar
    var bar = document.querySelector('.blog-progress');
    var article = document.getElementById('article');
    if (bar && article) {
        var ticking = false;
        var update = function () {
            var rect = article.getBoundingClientRect();
            var total = article.offsetHeight - window.innerHeight;
            var done = total > 0 ? Math.min(Math.max(-rect.top / total, 0), 1) : 1;
            bar.style.transform = 'scaleX(' + done + ')';
            ticking = false;
        };
        window.addEventListener('scroll', function () {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        window.addEventListener('resize', update);
        update();
    }

    // Highlight the current section in the contents list
    var tocLinks = [].slice.call(document.querySelectorAll('.toc a[href^="#"]'));
    if (tocLinks.length && 'IntersectionObserver' in window) {
        var byId = {};
        tocLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
        var headings = Object.keys(byId).map(function (id) { return document.getElementById(id); }).filter(Boolean);
        var setActive = function (id) {
            tocLinks.forEach(function (a) { a.classList.toggle('active', a === byId[id]); });
        };
        var observer = new IntersectionObserver(function () {
            var current = headings[0];
            headings.forEach(function (h) {
                if (h.getBoundingClientRect().top < window.innerHeight * 0.35) current = h;
            });
            if (current) setActive(current.id);
        }, { rootMargin: '0px 0px -60% 0px', threshold: [0, 1] });
        headings.forEach(function (h) { observer.observe(h); });
    }

    // Share buttons
    var url = (document.querySelector('link[rel="canonical"]') || {}).href || location.href;
    var title = (document.querySelector('meta[property="og:title"]') || {}).content || document.title;
    var links = {
        linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url),
        x: 'https://x.com/intent/post?text=' + encodeURIComponent(title) + '&url=' + encodeURIComponent(url),
        email: 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(url)
    };
    [].forEach.call(document.querySelectorAll('[data-share]'), function (a) {
        var href = links[a.getAttribute('data-share')];
        if (href) a.href = href;
    });

    var status = document.querySelector('.share-status');
    var copyBtn = document.querySelector('[data-copy]');
    if (copyBtn) {
        copyBtn.addEventListener('click', function () {
            var done = function () { if (status) status.textContent = 'Link copied'; };
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(url).then(done, function () { if (status) status.textContent = url; });
            } else if (status) {
                status.textContent = url;
            }
        });
    }
})();
