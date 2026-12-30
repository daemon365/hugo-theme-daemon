// ===== Reading Progress Bar =====
(function() {
    const progressBar = document.querySelector('.reading-progress-bar');
    if (progressBar) {
        window.addEventListener('scroll', () => {
            const windowHeight = window.innerHeight;
            const documentHeight = document.documentElement.scrollHeight - windowHeight;
            const scrolled = window.scrollY;
            const progress = documentHeight > 0 ? (scrolled / documentHeight) * 100 : 0;
            progressBar.style.width = progress + '%';
        });
    }
})();

// ===== Header Scroll Effect =====
(function() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    
    window.addEventListener('scroll', () => {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        
        // Add shadow on scroll
        header.style.boxShadow = scrollTop > 10 ? '0 2px 8px rgba(0, 0, 0, 0.06)' : 'none';
    });
})();
