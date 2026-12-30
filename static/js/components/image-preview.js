// ===== Image Preview =====
(function() {
    const postBody = document.querySelector('.post-body');
    if (!postBody) return;

    const zoom = !(document.body.dataset.disabledFeatures || '').split(' ').includes('zoom');
    const zh = document.documentElement.lang.startsWith('zh');
    const previewLabel = zh ? '图片预览' : 'Image preview';

    for (const image of postBody.querySelectorAll('img')) {
        if (image.closest('a, button, [role="button"], .image-preview-wrapper, .mermaid, .excalidraw-source')) continue;
        image.style.cursor = 'zoom-in';
        image.tabIndex = 0;
        image.setAttribute('role', 'button');
        image.setAttribute('aria-haspopup', 'dialog');
        if (!image.alt) image.setAttribute('aria-label', previewLabel);

        image.addEventListener('click', () => openPreview(image));
        image.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) openPreview(image);
        });
    }

    function openPreview(source) {
        // Hugo's src points at the original, currentSrc can be a small srcset variant.
        const original = source.dataset.src || source.getAttribute('src') || source.currentSrc;
        if (!original || document.querySelector('.image-preview-overlay')) return;

        const overlay = document.createElement('div');
        overlay.className = 'image-preview-overlay';
        overlay.tabIndex = -1;
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', previewLabel);
        overlay.innerHTML = `
            <div class="image-preview-content">
                <img draggable="false">
                <button type="button" class="image-preview-close">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>
        `;

        const image = overlay.querySelector('img');
        const closeButton = overlay.querySelector('button');
        closeButton.setAttribute('aria-label', zh ? '关闭' : 'Close');
        image.alt = source.alt;
        image.src = original;
        const previousOverflow = document.body.style.overflow;
        document.body.append(overlay);
        document.body.style.overflow = 'hidden';
        closeButton.focus({preventScroll: true});
        const fadeIn = requestAnimationFrame(() => overlay.classList.add('active'));
        const reset = zoom && enableZoom(overlay, image);
        if (reset) window.addEventListener('resize', reset);

        function close() {
            cancelAnimationFrame(fadeIn);
            if (reset) window.removeEventListener('resize', reset);
            overlay.classList.remove('active');
            overlay.inert = true;
            document.body.style.overflow = previousOverflow;
            source.focus({preventScroll: true});
            setTimeout(() => overlay.remove(), 300);
        }

        closeButton.addEventListener('click', close);
        overlay.addEventListener('click', event => {
            if (event.target === overlay) close();
        });
        overlay.addEventListener('keydown', event => {
            // Keep shortcuts and focus inside the dialog, including during zoom.
            event.stopPropagation();
            if (event.key === 'Escape') close();
            if (event.key === 'Tab') {
                event.preventDefault();
                closeButton.focus({preventScroll: true});
            }
        });
    }

    function enableZoom(overlay, image) {
        overlay.classList.add('zoom-enabled');
        let scale = 1, x = 0, y = 0;
        const pointers = new Map();
        const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

        // Coordinates are relative to the centre of the unscaled image. Keep
        // the point below the cursor or between two fingers fixed while zooming.
        function point(event) {
            return {x: event.clientX - overlay.clientWidth / 2, y: event.clientY - overlay.clientHeight / 2};
        }

        function transform(next, from = {x: 0, y: 0}, to = from) {
            next = Math.max(1, Math.min(8, next));
            x = clamp(to.x + (x - from.x) * next / scale, image.clientWidth * (next - 1) / 2);
            y = clamp(to.y + (y - from.y) * next / scale, image.clientHeight * (next - 1) / 2);
            scale = next;
            image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
            overlay.classList.toggle('zoomed', scale > 1);
        }

        overlay.addEventListener('wheel', event => {
            event.preventDefault();
            const delta = event.deltaY * (event.deltaMode ? 24 : 1);
            transform(scale * Math.exp(-delta / 400), point(event));
        }, {passive: false});
        image.addEventListener('dblclick', event => transform(scale > 1 ? 1 : 2, point(event)));

        function gesture() {
            const [a, b = a] = pointers.values();
            return {
                x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
                distance: Math.hypot(a.x - b.x, a.y - b.y)
            };
        }

        image.addEventListener('pointerdown', event => {
            if (event.button !== 0 || pointers.size >= 2) return;
            pointers.set(event.pointerId, point(event));
            image.setPointerCapture(event.pointerId);
        });
        image.addEventListener('pointermove', event => {
            if (!pointers.has(event.pointerId)) return;
            const before = gesture();
            pointers.set(event.pointerId, point(event));
            const after = gesture();
            transform(before.distance ? scale * after.distance / before.distance : scale, before, after);
        });
        image.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));

        overlay.addEventListener('keydown', event => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            switch (event.key) {
                case '=': case '+': transform(scale * 1.25); break;
                case '-': transform(scale / 1.25); break;
                case '0': transform(1); break;
                case 'ArrowLeft': transform(scale, undefined, {x: 40, y: 0}); break;
                case 'ArrowRight': transform(scale, undefined, {x: -40, y: 0}); break;
                case 'ArrowUp': transform(scale, undefined, {x: 0, y: 40}); break;
                case 'ArrowDown': transform(scale, undefined, {x: 0, y: -40}); break;
                default: return;
            }
            event.preventDefault();
        });
        return () => transform(1);
    }
})();
