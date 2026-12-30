(function() {
    const button = document.getElementById('tocButton');
    const panel = document.getElementById('tocPanel');
    if (!button || !panel) return;

    const nav = panel.querySelector('.toc-panel-nav');
    const links = [...nav.querySelectorAll('a[href^="#"]')];
    const sections = links.map(link => ({
        link,
        heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
    })).filter(section => section.heading);
    if (!sections.length) return;

    const position = panel.querySelector('.toc-position');
    const header = document.querySelector('.site-header');
    let current;
    let offset;
    let frame;

    // Scroll the navigation alone. Calling scrollIntoView on a fixed panel
    // can also scroll the document and disturb the reader's current position.
    function revealCurrent() {
        if (!current || !panel.offsetHeight) return;
        const item = current.getBoundingClientRect();
        const bounds = nav.getBoundingClientRect();
        if (item.top < bounds.top) nav.scrollTop += item.top - bounds.top;
        else if (item.bottom > bounds.bottom) nav.scrollTop += item.bottom - bounds.bottom;
    }

    function setOpen(open) {
        panel.classList.toggle('active', open);
        button.classList.toggle('active', open);
        button.setAttribute('aria-expanded', String(open));
        panel.inert = !open;
        if (open) {
            revealCurrent();
            current.focus({preventScroll: true});
        }
    }

    button.classList.add('visible');
    button.addEventListener('click', () => setOpen(!panel.classList.contains('active')));
    function closePanel() {
        setOpen(false);
        button.focus({preventScroll: true});
    }
    panel.querySelector('#tocClose').addEventListener('click', closePanel);
    button.addEventListener('keydown', event => {
        if (event.key === 'Escape') closePanel();
    });
    panel.addEventListener('keydown', event => {
        if (event.key === 'Escape') closePanel();
        const index = links.indexOf(event.target);
        if (index < 0 || event.metaKey || event.ctrlKey || event.altKey) return;
        const targets = {ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: links.length - 1};
        if (Object.hasOwn(targets, event.key)) {
            event.preventDefault();
            links[targets[event.key]]?.focus();
        }
    });
    nav.addEventListener('click', event => {
        // Preserve native fragment links, including history and the URL hash.
        if (event.target.closest('a')) setOpen(false);
    });
    function closeOutside(event) {
        if (panel.classList.contains('active') && !panel.contains(event.target) && !button.contains(event.target)) {
            setOpen(false);
        }
    }
    document.addEventListener('click', closeOutside);
    document.addEventListener('focusin', closeOutside);

    function updateCurrent() {
        frame = null;
        // Find the last heading above the reading line in either direction.
        let start = 0;
        let end = sections.length;
        while (start < end) {
            const middle = Math.floor((start + end) / 2);
            if (sections[middle].heading.getBoundingClientRect().top <= offset) start = middle + 1;
            else end = middle;
        }
        const index = Math.max(0, start - 1);
        const next = sections[index].link;
        if (current === next) return;
        current?.classList.remove('active');
        current?.removeAttribute('aria-current');
        current = next;
        position.textContent = (index + 1) + ' / ' + sections.length;
        current.classList.add('active');
        current.setAttribute('aria-current', 'location');
        if (panel.classList.contains('active') && !nav.querySelector(':focus-visible')) revealCurrent();
    }

    function measure() {
        const fixed = header && ['fixed', 'sticky'].includes(getComputedStyle(header).position);
        const margin = (fixed ? header.offsetHeight : 0) + 20;
        offset = margin + 2;
        sections.forEach(({heading}) => {
            heading.style.scrollMarginTop = margin + 'px';
        });
        updateCurrent();
    }
    window.addEventListener('scroll', () => {
        if (!frame) frame = requestAnimationFrame(updateCurrent);
    }, {passive: true});
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    measure();
})();
