(function() {
    const modal = document.getElementById('searchModal');
    if (!modal) return;

    const input = modal.querySelector('#searchInput');
    const results = modal.querySelector('#searchResults');
    const status = results.querySelector('.search-hint');
    const retry = results.querySelector('.search-retry');
    const list = results.querySelector('.search-list');
    const messages = results.dataset;
    const disabled = new Set((document.body.dataset.disabledFeatures || '').split(' '));
    const filters = modal.querySelector('#searchFilters');
    const toggle = modal.querySelector('.search-filter-toggle');
    const selects = filters ? [...filters.querySelectorAll('select')] : [];
    let segmenter;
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
        list.removeAttribute('aria-label');
        results.scrollTop = 0;
        status.hidden = false;
        status.textContent = message;
        retry.hidden = !canRetry;
    }

    function resetFilters() {
        for (const select of selects) select.value = '';
        toggle?.classList.remove('active');
    }

    if (disabled.has('filters')) {
        filters?.remove();
        toggle?.remove();
    } else if (filters) {
        toggle.addEventListener('click', () => {
            filters.hidden = !filters.hidden;
            toggle.setAttribute('aria-expanded', String(!filters.hidden));
            if (!filters.hidden && !filters.disabled) selects[0].focus();
        });
        filters.addEventListener('change', search);
        filters.querySelector('.search-filter-clear').addEventListener('click', () => {
            resetFilters();
            search();
        });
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
                year: (post.date || '').slice(0, 4),
                content: post.content || '',
                titleKey: post.title.toLowerCase(),
                tagsKey: [...(post.tags || []), ...(post.categories || [])].join(' ').toLowerCase(),
                bodyKey: (post.content || '').toLowerCase()
            }));
            if (filters?.isConnected) {
                for (const select of selects) {
                    const values = new Set(index.flatMap(post => post[select.name] || []));
                    const sorted = [...values].filter(Boolean).sort((a, b) => a.localeCompare(b));
                    if (select.name === 'year') sorted.reverse();
                    for (const value of sorted) select.add(new Option(value, value));
                }
                filters.disabled = false;
            }
        } catch (error) {
            console.error('Failed to load search index:', error);
            if (isOpen()) showStatus(messages.error, true);
        } finally {
            loading = false;
        }
        // The user may already have entered or edited a query during the fetch.
        if (isOpen() && index) search();
    }

    // Segment just the query, never the complete article corpus. Preserve tech
    // names such as "net/http", "go.mod" and "C++" as literal search terms.
    function queryTerms(query) {
        if (!query || disabled.has('segmentation')) return query ? [query] : [];
        const words = [];
        for (const part of query.match(/[\u3400-\u9fff]+|[^\s\u3400-\u9fff]+/g)) {
            if (!/^[\u3400-\u9fff]/.test(part)) {
                words.push(part);
            } else if (typeof Intl.Segmenter === 'function') {
                segmenter ??= new Intl.Segmenter('zh', {granularity: 'word'});
                for (const word of segmenter.segment(part)) words.push(word.segment);
            } else {
                words.push(...part.match(/.{1,2}/g));
            }
        }
        const terms = [...new Set(words)].filter(word => !['的', '了', '和', '如何', '怎么'].includes(word));
        return terms.length ? terms : [query];
    }

    function rank(post, query, terms) {
        if (!query) return 1;
        if (post.titleKey === query) return 7;
        if (post.titleKey.includes(query)) return 6;
        if (post.tagsKey.includes(query)) return 4;
        let score = 0;
        for (const term of terms) {
            if (post.titleKey.includes(term)) score += 5;
            else if (post.tagsKey.includes(term)) score += 3;
            else if (post.bodyKey.includes(term)) score += 1;
            else return 0;
        }
        return score / terms.length + (post.bodyKey.includes(query) ? 0.5 : 0);
    }

    function search() {
        clearTimeout(debounce);
        if (!index || !isOpen() || composing) return;
        const query = input.value.trim().toLowerCase();
        const active = selects.filter(select => select.value);
        toggle?.classList.toggle('active', active.length > 0);
        if (!active.length && query.length < 2) return showStatus(messages.hint);
        const accepts = post => active.every(({name, value}) => post[name]?.includes(value));
        const terms = queryTerms(query);

        let matches = index.filter(accepts).map(post => ({post, score: rank(post, query, terms)}))
            .filter(match => match.score)
            .sort((a, b) => b.score - a.score)
            .map(match => match.post);
        if (!matches.length && query && window.Fuse) {
            // Sites that load Fuse can also match misspellings.
            fuse ??= new window.Fuse(index, {
                keys: ['title', 'tags', 'categories', 'content'],
                threshold: 0.3
            });
            matches = fuse.search(query).map(match => match.item).filter(accepts);
        }
        if (!matches.length) return showStatus(messages.noResults);
        showStatus('');
        status.hidden = true;
        list.setAttribute('aria-label', messages.count + ' · ' + matches.length);
        const escaped = terms.sort((a, b) => b.length - a.length)
            .map(term => term.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'));
        const pattern = escaped.length ? new RegExp('(' + escaped.join('|') + ')', 'gi') : null;
        matches.forEach(post => renderResult(post, query, pattern));
    }

    function highlight(element, text, pattern) {
        if (!pattern) return element.append(text);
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
        const exact = post.bodyKey.indexOf(query);
        const start = Math.max(0, (exact >= 0 ? exact : post.content.search(pattern)) - 40);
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
        resetFilters();
        if (filters) filters.hidden = true;
        toggle?.setAttribute('aria-expanded', 'false');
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
            const controls = modal.querySelectorAll('input, button:not([hidden]):enabled, select:enabled, a[href]');
            const last = [...controls].filter(control => !control.closest('[hidden]')).pop();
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
