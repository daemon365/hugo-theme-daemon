// Hugo Theme Daemon - entry point.
// Components (search, toc, scroll-effects, code-copy, lazy-loading, image-preview, back-to-top)
// are loaded as separate scripts in baseof.html and self-initialise.

// The arrows already link to adjacent pages. Omit their duplicate numbers
// when the full set of pagination links would overflow a narrow screen.
(() => {
    const numbers = document.querySelector('.pagination-numbers');
    if (!numbers || numbers.querySelectorAll('.pagination-ellipsis').length < 2) return;
    const all = Array.from(numbers.children);
    const arrows = Array.from(numbers.parentElement.querySelectorAll('.pagination-nav'));
    const compact = all.filter(item => !arrows.some(arrow => arrow.href === item.href));
    const narrow = matchMedia('(max-width: 359px)');
    const update = () => numbers.replaceChildren(...(narrow.matches ? compact : all));
    narrow.addEventListener('change', update);
    update();
})();
