(function() {
    const modal = document.getElementById('searchModal');
    if (!modal) return;

    const input = modal.querySelector('#searchInput');
    const results = modal.querySelector('#searchResults');
    const status = results.querySelector('.search-hint');
    const retry = results.querySelector('.search-retry');
    const list = results.querySelector('.search-list');
    const messages = results.dataset;
    let index;
    let loading = false;
    let composing = false;
    let debounce;
    let fuse;
    let previousFocus;
    let previousOverflow;

    function isOpen() {
        return modal.classList.contains('active');
    }

    function showStatus(message, canRetry = false) {
        list.replaceChildren();
        results.scrollTop = 0;
        status.hidden = false;
        status.textContent = message;
        retry.hidden = !canRetry;
    }

    async function loadIndex() {
        showStatus(messages.loading);
        if (loading) return;
        loading = true;
        try {
            const response = await fetch((document.body.dataset.baseUrl || '/') + 'index.json');
            if (!response.ok) throw new Error(response.statusText);
            const posts = await response.json();
            index = posts.map(post => ({
                ...post,
                content: post.content || '',
                titleKey: post.title.toLowerCase(),
                tagsKey: [...(post.tags || []), ...(post.categories || [])].join(' ').toLowerCase(),
                bodyKey: (post.content || '').toLowerCase()
            }));
        } catch (error) {
            console.error('Failed to load search index:', error);
            if (isOpen()) showStatus(messages.error, true);
        } finally {
            loading = false;
        }
        // The user may already have entered or edited a query during the fetch.
        if (isOpen() && index) search();
    }

    function rank(post, query) {
        if (post.titleKey === query) return 4;
        if (post.titleKey.includes(query)) return 3;
        if (post.tagsKey.includes(query)) return 2;
        return post.bodyKey.includes(query) ? 1 : 0;
    }

    function search() {
        clearTimeout(debounce);
        if (!index || !isOpen() || composing) return;
        const query = input.value.trim().toLowerCase();
        if (query.length < 2) return showStatus(messages.hint);

        let matches = index.map(post => ({post, score: rank(post, query)}))
            .filter(match => match.score)
            .sort((a, b) => b.score - a.score)
            .map(match => match.post);
        if (!matches.length && window.Fuse) {
            // Sites that load Fuse can also match misspellings.
            fuse ??= new window.Fuse(index, {
                keys: ['title', 'tags', 'categories', 'content'],
                threshold: 0.3
            });
            matches = fuse.search(query).map(match => match.item);
        }
        if (!matches.length) return showStatus(messages.noResults);
        showStatus('');
        status.hidden = true;
        list.setAttribute('aria-label', messages.count + ' · ' + matches.length);
        const pattern = new RegExp('(' + query.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&') + ')', 'gi');
        matches.forEach(post => renderResult(post, query, pattern));
    }

    function highlight(element, text, pattern) {
        text.split(pattern).forEach((part, i) => {
            if (i % 2 === 0) return element.append(part);
            const mark = document.createElement('mark');
            mark.textContent = part;
            element.append(mark);
        });
    }

    function renderResult(post, query, pattern) {
        const item = document.createElement('div');
        item.className = 'search-result-item';
        const title = document.createElement('h4');
        title.className = 'search-result-title';
        const link = document.createElement('a');
        link.href = post.permalink;
        highlight(link, post.title, pattern);
        title.append(link);

        const excerpt = document.createElement('p');
        excerpt.className = 'search-result-excerpt';
        const start = Math.max(0, post.bodyKey.indexOf(query) - 40);
        const end = start + Math.max(120, query.length + 40);
        const snippet = (start ? '…' : '') + post.content.slice(start, end) +
            (end < post.content.length ? '…' : '');
        highlight(excerpt, snippet, pattern);
        item.append(title, excerpt);
        list.append(item);
    }

    function openSearch() {
        if (!isOpen()) {
            previousFocus = document.activeElement;
            previousOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            modal.classList.add('active');
        }
        input.focus();
        if (index) search();
        else loadIndex();
    }

    function closeSearch() {
        modal.classList.remove('active');
        document.body.style.overflow = previousOverflow;
        clearTimeout(debounce);
        composing = false;
        input.value = '';
        showStatus(messages.hint);
        previousFocus?.focus({preventScroll: true});
    }

    document.querySelector('.search-trigger')?.addEventListener('click', openSearch);
    modal.querySelector('.search-close').addEventListener('click', closeSearch);
    modal.querySelector('.search-modal-backdrop').addEventListener('click', closeSearch);
    retry.addEventListener('click', openSearch);
    function scheduleSearch() {
        clearTimeout(debounce);
        if (composing || !index) return;
        debounce = setTimeout(search, 140);
    }
    input.addEventListener('input', scheduleSearch);
    input.addEventListener('compositionstart', () => { composing = true; });
    // Some IMEs send the final input event before compositionend.
    input.addEventListener('compositionend', () => {
        composing = false;
        scheduleSearch();
    });

    document.addEventListener('keydown', event => {
        if (composing || event.isComposing) return;
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            openSearch();
        }
    });

    modal.addEventListener('keydown', event => {
        if (composing || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
        const {key, target} = event;
        if (key === 'Escape') {
            event.preventDefault();
            closeSearch();
            return;
        }
        if (key === 'Tab') {
            const controls = modal.querySelectorAll('input, button:not([hidden]), a[href]');
            const last = controls[controls.length - 1];
            if (event.shiftKey ? target === input : target === last) {
                event.preventDefault();
                (event.shiftKey ? last : input).focus();
            }
            return;
        }
        if (target !== input && !list.contains(target)) return;
        if (key === 'Enter' && target === input) {
            event.preventDefault();
            search();
            list.querySelector('a')?.click();
        } else if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault();
            if (target === input) search();
            const items = [input, ...list.querySelectorAll('a')];
            const step = key === 'ArrowDown' ? 1 : -1;
            items[(items.indexOf(target) + step + items.length) % items.length].focus();
        }
    });
})();
