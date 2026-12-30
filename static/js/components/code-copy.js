(() => {
    const body = document.querySelector('.post-body');
    if (!body) return;
    const disabled = new Set((document.body.dataset.disabledFeatures || '').split(' '));
    const zh = document.documentElement.lang.startsWith('zh');
    const labels = zh ? {
        copy: '复制代码', copied: '已复制', error: '复制失败，请手动复制', full: '全屏查看', exit: '退出全屏',
        link: '复制选中行的链接，或切换行号', line: '复制此行链接，按 Shift 点击可选多行', tabs: '代码示例',
        expand: '展开全部代码', collapse: '收起代码'
    } : {
        copy: 'Copy code', copied: 'Copied', error: 'Copy failed. Copy manually', full: 'Full screen', exit: 'Exit full screen',
        link: 'Copy link to selection or toggle line numbers', line: 'Copy line link. Shift-click for a range', tabs: 'Code examples',
        expand: 'Expand code', collapse: 'Collapse code'
    };
    const icons = {
        copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        copied: '<polyline points="20 6 9 17 4 12"/>',
        link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
        full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
        exit: '<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>'
    };

    function button(parent, className, text) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = className;
        el.textContent = text;
        parent.append(el);
        return el;
    }

    function icon(el, key) {
        el.title = labels[key];
        el.setAttribute('aria-label', labels[key]);
        el.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[key] + '</svg>';
    }

    async function copy(text, parent) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            const input = document.createElement('textarea');
            input.value = text;
            input.style.cssText = 'position:fixed;opacity:0';
            const active = document.activeElement;
            parent.append(input);
            input.select();
            try { return document.execCommand('copy'); }
            catch { return false; }
            finally { input.remove(); active?.focus({preventScroll: true}); }
        }
    }

    function initTabs(group, id) {
        const panels = [...group.querySelectorAll(':scope > .code-panel')];
        if (!panels.length) return;
        const bar = document.createElement('div');
        bar.className = 'code-tab-bar';
        bar.setAttribute('role', 'tablist');
        bar.setAttribute('aria-label', group.dataset.label || labels.tabs);
        group.prepend(bar);
        const tabs = panels.map((panel, i) => {
            const tab = button(bar, 'code-tab', panel.querySelector('.code-tab-title').textContent);
            tab.id = 'code-tab-' + id + '-' + i;
            panel.id = tab.id + '-panel';
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-controls', panel.id);
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', tab.id);
            tab.addEventListener('click', () => activate(i));
            tab.addEventListener('keydown', event => {
                const n = tabs.length;
                const target = {ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n, Home: 0, End: n - 1}[event.key];
                if (target == null) return;
                event.preventDefault();
                activate(target);
                tabs[target].focus();
            });
            return tab;
        });
        function activate(index) {
            tabs.forEach((tab, i) => {
                panels[i].hidden = i !== index;
                tab.tabIndex = i === index ? 0 : -1;
                tab.setAttribute('aria-selected', String(i === index));
            });
        }
        activate(0);
    }
    if (!disabled.has('tabs')) body.querySelectorAll('.code-tabs').forEach(initTabs);

    // Reuse Chroma's line wrappers. Plain fences contain a single text node;
    // keep newlines in each row so selecting or copying preserves the source.
    function prepareLines(code) {
        if (!code.children.length) {
            const raw = code.textContent.match(/[^\n]*\n|[^\n]+$/g) || [];
            const lines = document.createDocumentFragment();
            for (const text of raw) {
                const row = document.createElement('span');
                const content = document.createElement('span');
                content.textContent = text;
                row.append(content);
                row.className = 'plain-line';
                lines.append(row);
            }
            code.replaceChildren(lines);
        }
        const rows = [...code.children];
        if (!rows.every(el => el.matches('.line, .plain-line') || el.style.display === 'flex')) return [];
        const diff = !disabled.has('diff') && code.matches('.language-diff, .language-patch');
        rows.forEach(row => {
            row.classList.add('code-line');
            if (diff) {
                if (row.textContent.startsWith('+')) row.classList.add('diff-add');
                if (row.textContent.startsWith('-')) row.classList.add('diff-remove');
            }
        });
        return rows;
    }

    function initBlock(pre, index) {
        const code = pre.querySelector('code');
        if (!code || pre.closest('.mermaid, .lntd:first-child') || code.matches('.language-mermaid, .mermaid')) return;
        const rows = prepareLines(code);
        const frame = document.createElement('div');
        frame.className = 'code-frame';
        pre.replaceWith(frame);
        frame.append(pre);
        const tools = document.createElement('div');
        tools.className = 'code-actions';
        frame.append(tools);
        const status = document.createElement('span');
        status.className = 'code-feedback';
        status.setAttribute('role', 'status');
        tools.append(status);
        let timer, reset;
        async function copyValue(text, control, key) {
            const ok = await copy(text, tools);
            clearTimeout(timer);
            reset?.();
            if (ok) {
                icon(control, 'copied');
                control.classList.add('copied');
            }
            status.classList.toggle('success', ok);
            status.textContent = ok ? labels.copied : labels.error;
            reset = () => {
                status.textContent = '';
                icon(control, key);
                control.classList.remove('copied');
            };
            timer = setTimeout(reset, 2000);
        }
        const copyButton = button(tools, 'code-copy-btn');
        icon(copyButton, 'copy');
        copyButton.addEventListener('click', () => {
            const source = code.cloneNode(true);
            source.querySelectorAll('.ln, .lnt, .code-number, [style*="user-select"]').forEach(el => el.remove());
            copyValue(source.textContent, copyButton, 'copy');
        });

        if (!disabled.has('fullscreen') && window.HTMLDialogElement?.prototype.showModal) {
            const full = button(tools, 'code-fullscreen');
            icon(full, 'full');
            full.addEventListener('click', () => {
                const current = full.closest('.code-screen');
                if (current) return current.close();
                const dialog = document.createElement('dialog');
                dialog.className = 'code-screen';
                dialog.setAttribute('aria-label', labels.full);
                frame.style.minHeight = frame.offsetHeight + 'px';
                frame.append(dialog);
                dialog.append(pre, tools);
                icon(full, 'exit');
                dialog.addEventListener('close', () => {
                    frame.prepend(pre, tools);
                    dialog.remove();
                    frame.style.minHeight = '';
                    icon(full, 'full');
                    full.focus({preventScroll: true});
                });
                dialog.showModal();
                full.focus();
            });
        }

        let expand;
        if (rows.length > 30 && !disabled.has('fold')) {
            const fold = button(frame, 'code-fold');
            expand = open => {
                pre.classList.toggle('code-folded', !open);
                fold.textContent = open ? labels.collapse : labels.expand + ' (' + rows.length + ')';
                fold.setAttribute('aria-expanded', String(open));
            };
            expand(false);
            fold.addEventListener('click', () => {
                const open = pre.classList.contains('code-folded');
                expand(open);
                if (!open && fold.getBoundingClientRect().top < 0) fold.scrollIntoView({block: 'center'});
            });
        }

        if (!rows.length || disabled.has('linelinks')) return;
        const toggle = button(tools, 'code-link');
        icon(toggle, 'link');
        toggle.setAttribute('aria-pressed', 'false');
        let pivot;
        function numberLines(show) {
            toggle.setAttribute('aria-pressed', String(show));
            if (show && !code.querySelector('.code-number')) {
                rows.forEach((row, i) => {
                    const number = button(row, 'code-number');
                    number.dataset.number = i + 1;
                    number.title = labels.line;
                    number.setAttribute('aria-label', (i + 1) + ' · ' + labels.line);
                    number.tabIndex = i === 0 ? 0 : -1;
                    row.prepend(number);
                    number.addEventListener('click', event => {
                        if (!event.shiftKey || pivot == null) pivot = i;
                        share(Math.min(pivot, i), Math.max(pivot, i));
                    });
                    number.addEventListener('keydown', event => {
                        if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
                        event.preventDefault();
                        const next = rows[i + (event.key === 'ArrowDown' ? 1 : -1)];
                        if (!next || !next.offsetHeight) return;
                        number.tabIndex = -1;
                        next.firstElementChild.tabIndex = 0;
                        next.firstElementChild.focus();
                    });
                });
            }
            code.classList.toggle('numbered', show);
        }

        function mark(start, end) {
            body.querySelectorAll('.code-marked').forEach(row => row.classList.remove('code-marked'));
            if (!disabled.has('highlight')) rows.slice(start, end + 1).forEach(row => row.classList.add('code-marked'));
        }
        function share(start, end) {
            const url = new URL(location.href);
            url.hash = 'code-' + (index + 1) + '-L' + (start + 1) + (start === end ? '' : '-L' + (end + 1));
            history.replaceState(history.state, '', url);
            mark(start, end);
            copyValue(url.href, toggle, 'link');
        }
        toggle.addEventListener('mousedown', event => event.preventDefault());
        toggle.addEventListener('click', () => {
            const selection = getSelection();
            if (!selection.isCollapsed && code.contains(selection.anchorNode) && code.contains(selection.focusNode)) {
                const range = selection.getRangeAt(0);
                const selected = rows.filter(row => range.intersectsNode(row));
                if (selected.length) return share(rows.indexOf(selected[0]), rows.indexOf(selected.at(-1)));
            }
            const show = !code.classList.contains('numbered');
            numberLines(show);
            if (show) code.querySelector('.code-number[tabindex="0"]').focus({preventScroll: true});
        });

        return (start, end) => {
            if (!rows[start] || !rows[end] || end < start) return;
            const panel = pre.closest('[role="tabpanel"]');
            if (panel?.hidden) document.getElementById(panel.getAttribute('aria-labelledby')).click();
            expand?.(true);
            numberLines(true);
            mark(start, end);
            rows[start].scrollIntoView({block: 'center'});
        };
    }

    const blocks = [...body.querySelectorAll('pre')].map(initBlock);
    function followLink() {
        const match = /^#code-(\d+)-L(\d+)(?:-L(\d+))?$/.exec(location.hash);
        if (match) blocks[match[1] - 1]?.(match[2] - 1, (match[3] || match[2]) - 1);
    }
    window.addEventListener('hashchange', followLink);
    followLink();
})();
