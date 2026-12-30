(() => {
    const post = document.querySelector('.post-content[data-post]');
    const library = document.querySelector('.reading-library');
    if (!post && !library) return;

    const disabled = new Set((document.body.dataset.disabledFeatures || '').split(' '));
    const enabled = key => !disabled.has(key);
    const zh = document.documentElement.lang.startsWith('zh');
    const t = (cn, en) => zh ? cn : en;
    const prefix = 'daemon:reading:' + (document.body.dataset.baseUrl || '/') + ':';
    const path = location.pathname.replace(/\/index\.html$/, '/');
    const unavailable = t('浏览器存储不可用', 'Browser storage is unavailable');
    let storageBlocked = false;

    function read(key) {
        try {
            const rows = JSON.parse(localStorage.getItem(prefix + key) || '[]');
            if (Array.isArray(rows)) return rows.slice(0, 500).filter(row => typeof row?.path === 'string');
        } catch (error) {
            if (!(error instanceof SyntaxError)) storageBlocked = true;
        }
        return [];
    }

    function write(key, rows) {
        try {
            if (rows.length) localStorage.setItem(prefix + key, JSON.stringify(rows.slice(0, 500)));
            else localStorage.removeItem(prefix + key);
            return true;
        } catch {
            storageBlocked = true;
            return false;
        }
    }

    function remember(key, row, limit) {
        const rows = read(key).filter(entry => entry.path !== path);
        if (row) rows.unshift({path, ...row});
        write(key, rows.slice(0, limit));
    }

    let notice;
    function notify(message, reset = false) {
        notice?.remove();
        const box = document.createElement('div');
        box.className = 'reading-notice';
        box.setAttribute('role', 'status');
        box.textContent = message;
        if (reset) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = t('回到开头', 'Start over');
            button.onclick = () => {
                remember('positions', null, 100);
                window.scrollTo({top: 0, behavior: 'instant'});
                box.remove();
            };
            box.append(button);
        }
        document.body.append(box);
        notice = box;
        setTimeout(() => box.remove(), reset ? 8000 : 2500);
    }

    function addAnchors(headings) {
        for (const heading of headings) {
            const button = document.createElement('button');
            button.className = 'section-link';
            button.type = 'button';
            button.title = t('复制章节链接', 'Copy section link');
            button.setAttribute('aria-label', button.title + ' ' + heading.textContent.trim());
            button.onclick = async () => {
                const url = location.origin + path + '#' + encodeURIComponent(heading.id);
                try {
                    await navigator.clipboard.writeText(url);
                    notify(t('章节链接已复制', 'Section link copied'));
                } catch {
                    window.prompt(button.title, url);
                }
            };
            heading.classList.add('linkable-heading');
            heading.append(button);
        }
    }

    function trackPosition(headings) {
        const body = post.querySelector('.post-body');
        const saved = read('positions').find(row => row.path === path);
        const navigation = performance.getEntriesByType('navigation')[0];
        if (saved && !location.hash && navigation?.type !== 'back_forward') {
            // Allow other components to finish laying out code and images first.
            requestAnimationFrame(() => {
                if (location.hash || window.scrollY || document.hidden) return;
                const heading = headings.find(h => h.id === saved.heading);
                const y = heading ? heading.getBoundingClientRect().top + saved.offset : saved.y;
                if (!Number.isFinite(y) || y <= 0 || y >= body.getBoundingClientRect().bottom) return;
                window.scrollTo({top: y, behavior: 'instant'});
                notify(t('已恢复上次阅读位置', 'Reading position restored'), true);
            });
        }

        let pending;
        function save() {
            clearTimeout(pending);
            pending = null;
            const y = window.scrollY;
            if (y < 180 || body.getBoundingClientRect().bottom <= window.innerHeight) {
                remember('positions', null, 100);
                return;
            }
            // Save the offset within a section so changes above it do not shift the reader.
            const heading = headings.findLast(h => h.getBoundingClientRect().top <= 0);
            const row = {y};
            if (heading) {
                row.heading = heading.id;
                row.offset = -heading.getBoundingClientRect().top;
            }
            remember('positions', row, 100);
        }
        window.addEventListener('scroll', () => {
            clearTimeout(pending);
            pending = setTimeout(save, 400);
        }, {passive: true});
        window.addEventListener('pagehide', () => { if (pending) save(); });
        document.addEventListener('visibilitychange', () => { if (document.hidden && pending) save(); });
    }

    function bookmarks() {
        const button = document.getElementById('bookmarkToggle');
        if (!button) return;
        function refresh() {
            const selected = read('bookmarks').some(row => row.path === path);
            button.setAttribute('aria-pressed', String(selected));
            const label = button.querySelector('span') || button;
            label.textContent = selected ? t('取消收藏', 'Remove bookmark') : t('收藏文章', 'Bookmark');
        }
        button.addEventListener('click', () => {
            const rows = read('bookmarks');
            const selected = rows.some(row => row.path === path);
            if (!selected && rows.length >= 500) {
                return notify(t('最多收藏 500 篇，请先移除部分收藏。', 'Remove a bookmark to make room. Limit 500.'));
            }
            const next = selected ? rows.filter(row => row.path !== path) : [{path}, ...rows];
            if (!write('bookmarks', next)) return notify(unavailable);
            refresh();
            notify(selected ? t('已取消收藏', 'Bookmark removed') : t('已收藏', 'Bookmarked'));
        });
        window.addEventListener('storage', refresh);
        window.addEventListener('pageshow', refresh);
        refresh();
    }

    function archive() {
        // Only create links to currently published posts. Never trust stored titles or URLs.
        const posts = new Map();
        document.querySelectorAll('.archives-container .archive-posts .archive-title a').forEach(link => {
            if (link.origin === location.origin) posts.set(link.pathname, link.textContent);
        });

        function remove(key, target) {
            const keys = key === 'history' ? ['history', 'positions', 'popular'] : [key];
            for (const name of keys) {
                const rows = target ? read(name).filter(row => row.path !== target) : [];
                if (!write(name, rows)) return notify(unavailable);
            }
            render();
        }

        function render() {
            for (const list of document.querySelectorAll('.reading-library .reading-list')) {
                const panel = list.closest('details');
                const key = panel.id;
                let rows = read(key).filter(row => posts.has(row.path));
                if (key === 'popular') {
                    rows = rows.filter(row => Number.isSafeInteger(row.count) && row.count > 0)
                        .sort((a, b) => b.count - a.count).slice(0, 10);
                }
                const clear = panel.querySelector(':scope > button');
                if (clear) {
                    clear.hidden = !rows.length;
                    clear.onclick = () => {
                        const question = key === 'history'
                            ? t('清空本机历史、阅读位置和阅读次数？', 'Clear local history, reading positions and read counts?')
                            : t('清空本机阅读次数？', 'Clear local read counts?');
                        if (window.confirm(question)) remove(key);
                    };
                }
                list.replaceChildren();
                if (!rows.length) {
                    const empty = document.createElement('li');
                    empty.textContent = storageBlocked ? unavailable : t('暂无记录', 'No entries yet');
                    list.append(empty);
                }
                for (const row of rows) {
                    const item = document.createElement('li');
                    const link = document.createElement('a');
                    link.href = location.origin + row.path;
                    link.textContent = posts.get(row.path);
                    item.append(link);
                    if (key === 'popular') {
                        const count = document.createElement('span');
                        count.textContent = row.count + t(' 次', ' reads');
                        item.append(count);
                    } else {
                        const button = document.createElement('button');
                        button.type = 'button';
                        button.textContent = key === 'bookmarks' ? t('取消收藏', 'Remove bookmark') : t('删除', 'Delete');
                        button.setAttribute('aria-label', button.textContent + ' ' + link.textContent);
                        button.onclick = () => {
                            remove(key, row.path);
                            panel.querySelector('summary').focus({preventScroll: true});
                        };
                        item.append(button);
                    }
                    list.append(item);
                }
            }
        }
        function reveal() {
            const panel = document.getElementById(location.hash.slice(1));
            if (panel?.matches('.reading-library details')) panel.open = true;
        }
        render();
        reveal();
        window.addEventListener('hashchange', reveal);
        window.addEventListener('storage', render);
        window.addEventListener('pageshow', event => { if (event.persisted) render(); });
    }

    if (post) {
        const headings = [...post.querySelectorAll('.post-body :is(h1,h2,h3,h4,h5,h6)[id]')];
        if (enabled('anchors')) addAnchors(headings);
        if (enabled('readingposition')) trackPosition(headings);
        if (enabled('bookmarks')) bookmarks();
        if (enabled('history')) remember('history', {}, 100);
        if (enabled('popular') && !document.body.hasAttribute('data-site-popular')) {
            const previous = read('popular').find(row => row.path === path)?.count;
            const count = Number.isSafeInteger(previous) && previous > 0 ? previous + 1 : 1;
            remember('popular', {count}, 500);
        }
    }
    if (library) archive();
})();
