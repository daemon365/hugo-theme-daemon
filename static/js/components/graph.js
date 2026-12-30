(() => {
    const panel = document.getElementById('graph');
    const graph = panel?.querySelector('.post-graph');
    if (!graph) return;

    const zh = document.documentElement.lang.startsWith('zh');
    const t = (cn, en) => zh ? cn : en;
    function node(tag, text, css) {
        const el = document.createElement(tag);
        if (text) el.textContent = text;
        if (css) el.className = css;
        return el;
    }

    function articleUrl(value) {
        if (typeof value !== 'string' || !value.startsWith('/')) return;
        try {
            const url = new URL(value, location.origin);
            if (url.origin === location.origin) return url.origin + url.pathname;
        } catch { /* Ignore malformed links. */ }
    }

    function articles() {
        const byUrl = new Map();
        let data;
        try {
            data = JSON.parse(document.getElementById('graphData').textContent);
        } catch { return []; }
        if (!Array.isArray(data)) return [];
        const strings = values => Array.isArray(values) ? values.filter(v => typeof v === 'string' && v) : [];
        for (const row of data) {
            const url = articleUrl(row?.url);
            if (!url || !row.title) continue;
            const tags = strings(row.tags);
            byUrl.set(url, {
                url, title: row.title, tags, series: strings(row.series),
                search: [row.title, ...tags].join(' ').toLowerCase(),
                links: strings(row.links), outgoing: new Set(), incoming: new Set()
            });
        }
        for (const post of byUrl.values()) {
            for (const link of post.links) {
                const target = byUrl.get(articleUrl(link));
                if (!target || target === post) continue;
                post.outgoing.add(target);
                target.incoming.add(post);
            }
        }
        return [...byUrl.values()];
    }

    function init() {
        if (!panel.open || graph.childElementCount) return;
        const posts = articles();
        if (!posts.length) {
            graph.append(node('p', t('暂无文章', 'No posts yet')));
            return;
        }
        const controls = node('div', '', 'graph-controls');
        const input = node('input');
        input.type = 'search';
        input.placeholder = t('按标题或标签搜索', 'Search titles or tags');
        input.setAttribute('aria-label', input.placeholder);
        const select = node('select');
        select.setAttribute('aria-label', t('选择中心文章', 'Select a central post'));
        controls.append(input, select);
        const status = node('p');
        status.setAttribute('role', 'status');
        const tree = node('div', '', 'graph-tree');
        graph.append(controls, status, tree);
        const byUrl = new Map(posts.map(post => [post.url, post]));
        const degree = p => p.outgoing.size + p.incoming.size;
        let current = posts.reduce((best, post) => degree(post) > degree(best) ? post : best);

        function branch(label, neighbors, shared) {
            const group = node('section', '', 'graph-branch');
            group.append(node('h3', label + ' (' + neighbors.length + ')'));
            const list = node('ul');
            group.append(list);
            const limit = 4;
            neighbors.forEach((post, i) => {
                const row = node('li');
                row.hidden = i >= limit;
                const button = node('button', post.title);
                button.type = 'button';
                button.title = t('设为中心文章', 'Set as central post');
                button.setAttribute('aria-label', button.title + ' · ' + post.title);
                if (shared) button.append(node('small', shared.get(post).join(' · ')));
                button.onclick = () => {
                    current = post;
                    input.value = '';
                    filter();
                    tree.querySelector('.graph-center a').focus();
                };
                const link = node('a', t('阅读', 'Read'));
                link.href = post.url;
                link.setAttribute('aria-label', link.textContent + ' · ' + post.title);
                row.append(button, link);
                list.append(row);
            });
            if (neighbors.length > limit) {
                const more = node('button');
                more.type = 'button';
                function expand(open) {
                    more.setAttribute('aria-expanded', String(open));
                    more.textContent = open ? t('收起', 'Collapse') : t('展开其余文章', 'Show remaining posts');
                    for (const row of [...list.children].slice(limit)) row.hidden = !open;
                }
                expand(false);
                more.onclick = () => expand(more.getAttribute('aria-expanded') !== 'true');
                group.append(more);
            }
            return group;
        }

        function render() {
            const center = node('div', t('中心文章 · ', 'Central post · '), 'graph-center');
            const link = node('a', current.title);
            link.href = current.url;
            center.append(link);
            tree.replaceChildren(center);

            const groups = node('div', '', 'graph-branches');
            if (current.outgoing.size) groups.append(branch(t('本文引用', 'Links to'), [...current.outgoing]));
            if (current.incoming.size) groups.append(branch(t('引用本文', 'Linked from'), [...current.incoming]));
            // References take priority. Series and tag matches are suggestions only.
            const used = new Set([current, ...current.outgoing, ...current.incoming]);
            for (const [key, label] of [['series', t('同系列', 'Same series')], ['tags', t('共同标签', 'Shared tags')]]) {
                const terms = new Set(current[key].map(value => value.toLowerCase()));
                const shared = new Map();
                for (const post of posts) {
                    if (used.has(post)) continue;
                    const values = post[key].filter(value => terms.has(value.toLowerCase()));
                    if (values.length) {
                        shared.set(post, values);
                        used.add(post);
                    }
                }
                if (!shared.size) continue;
                const matches = [...shared.keys()].sort((a, b) => shared.get(b).length - shared.get(a).length);
                groups.append(branch(label, matches, shared));
            }
            if (groups.childElementCount) tree.append(groups);
            else tree.append(node('p', t('暂无关联文章', 'No related posts')));
        }

        function filter() {
            const query = input.value.trim().toLowerCase();
            const results = posts.filter(p => p.search.includes(query));
            select.replaceChildren(...results.map(p => new Option(p.title, p.url)));
            select.disabled = !results.length;
            if (!results.length) {
                status.textContent = t('没有匹配的文章', 'No matching posts');
                tree.replaceChildren();
                return;
            }
            status.textContent = t('点击文章标题切换中心，点击「阅读」打开原文。', 'Select a title to explore its connections, or Read to open the article.');
            if (!results.includes(current)) current = results[0];
            select.value = current.url;
            render();
        }

        input.addEventListener('input', filter);
        select.addEventListener('change', () => {
            current = byUrl.get(select.value);
            render();
        });
        filter();
    }

    function reveal() {
        if (location.hash === '#graph') panel.open = true;
        init();
    }
    panel.addEventListener('toggle', init);
    window.addEventListener('hashchange', reveal);
    reveal();
})();
