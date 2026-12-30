(() => {
    const sources = document.querySelectorAll('.post-body pre.mermaid-source');
    if (!sources.length) return;
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/mermaid@11.17.2/dist/mermaid.min.js';
    script.integrity = 'sha384-EOXBFmc3gx5mb+vn0vPvvGqACToJD24hhacX5Yx+8NUUQrHIle/Qi5Bg9o3zKwW2';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    script.onload = async () => {
        const mermaid = window.mermaid;
        mermaid.initialize({
            startOnLoad: false,
            securityLevel: 'strict',
            htmlLabels: false,
            theme: 'neutral',
            fontFamily: getComputedStyle(document.body).fontFamily
        });
        for (const [index, source] of sources.entries()) {
            // Measure in a temporary container, away from the readable fallback.
            const staging = document.createElement('div');
            staging.className = 'mermaid-staging';
            document.body.append(staging);
            try {
                const {svg} = await mermaid.render('mermaid-' + index, source.textContent, staging);
                const diagram = document.createElement('div');
                diagram.className = 'mermaid-diagram';
                diagram.innerHTML = svg;
                source.replaceWith(diagram);
            } catch {
                // Keep the original fence if a diagram fails and try the next one.
            } finally {
                staging.remove();
            }
        }
    };
    document.head.append(script);
})();
