(() => {
    const tools = document.querySelector('.post-tools');
    if (tools) {
        function dismiss(event) {
            if (tools.open && !tools.contains(event.target)) tools.open = false;
        }
        document.addEventListener('click', dismiss);
        document.addEventListener('focusin', dismiss);
        tools.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                tools.open = false;
                tools.querySelector('summary').focus();
            }
        });
        tools.querySelector('.post-actions').addEventListener('click', event => {
            if (event.target.closest('button, a')) tools.open = false;
        });
    }

    const print = document.getElementById('printArticle');
    if (print) {
        const images = [...document.querySelectorAll('.post-body img')];
        const loadImages = () => images.forEach(image => { image.loading = 'eager'; });
        window.addEventListener('beforeprint', loadImages);
        print.addEventListener('click', async () => {
            print.disabled = true;
            loadImages();
            // Wait for images below the fold without blocking on an unavailable host.
            await Promise.race([
                Promise.allSettled(images.map(image => image.decode())),
                new Promise(resolve => setTimeout(resolve, 5000))
            ]);
            print.disabled = false;
            window.print();
        });
    }

    const dialog = document.getElementById('drawingDialog');
    if (!dialog) return;
    const zh = document.documentElement.lang.startsWith('zh');
    const output = dialog.querySelector('pre');
    let request;
    dialog.addEventListener('close', () => {
        request?.abort();
        output.textContent = '';
    });
    document.querySelectorAll('.excalidraw-source button').forEach(button => {
        button.addEventListener('click', async () => {
            document.getElementById('drawingTitle').textContent = button.previousElementSibling.textContent;
            output.textContent = zh ? '加载中…' : 'Loading…';
            dialog.showModal();
            request = new AbortController();
            try {
                const response = await fetch(button.dataset.source, {signal: request.signal, mode: 'same-origin'});
                if (!response.ok) throw new Error(response.status);
                output.textContent = JSON.stringify(await response.json(), null, 2);
                output.scrollTop = 0;
            } catch (error) {
                if (error.name !== 'AbortError') output.textContent = zh ? '无法读取源文件' : 'Unable to load the source file';
            }
        });
    });
})();
