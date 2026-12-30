// Usage: node tests/browser.cjs <exampleSite output> [chromium executable]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const [output, executablePath] = process.argv.slice(2);
assert(output, 'Pass the path to the built exampleSite as the first argument');
const root = fs.realpathSync(output);
assert(fs.existsSync(path.join(root, 'post/code-tools/index.html')), 'Build exampleSite before running this test');
let playwright;
try { playwright = require.resolve('playwright'); }
catch { playwright = require.resolve('playwright-core'); }
const {chromium} = require(playwright);

const baseURL = 'http://localhost:1313';
const codePage = '/post/code-tools/';

// Route everything to the build directory, with no server or external requests.
async function serve(route) {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
        // The Go map article normally links to externally hosted illustrations.
        if (url.href.startsWith('https://daemon365.dev/images/go-map-')) {
            return route.fulfill({path: path.join(root, 'imgs/daemon365.png')});
        }
        return route.abort();
    }
    let file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(root + path.sep) && file !== root) return route.abort();
    if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
    return fs.existsSync(file) ? route.fulfill({path: file}) : route.fulfill({status: 404});
}

async function fits(element) {
    assert(await element.evaluate(el => el.scrollWidth <= el.clientWidth), 'Horizontal overflow in ' + element);
}

async function search(page) {
    await page.goto('/');
    // First index request fails. Type while the retry is still pending.
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/index.json', async route => {
        await pending;
        return serve(route);
    });
    await page.route('**/index.json', route => route.fulfill({status: 503}), {times: 1});
    await page.keyboard.press('Control+k');
    await page.locator('.search-retry').click();
    const input = page.locator('#searchInput');
    await input.fill('回收垃圾');
    release();
    const titles = page.locator('.search-result-title a');
    await titles.filter({hasText: 'Go 垃圾回收原理'}).waitFor();
    await input.fill('');
    await page.locator('.search-filter-toggle').click();
    const filters = page.locator('#searchFilters');
    await filters.locator('[name=categories]').selectOption('go');
    await filters.locator('[name=tags]').selectOption('channel');
    await filters.locator('[name=year]').selectOption('2024');
    assert.deepEqual(await titles.allTextContents(), ['Go Channel 原理']);
    await fits(filters);
    await fits(page.locator('#searchResults'));
    await filters.locator('[name=year]').selectOption('2021');
    assert.equal(await titles.count(), 0);
    await filters.locator('.search-filter-clear').click();
    await input.fill('回收 垃圾');
    await input.press('ArrowDown');
    assert(await titles.first().evaluate(el => document.activeElement === el));
    await page.keyboard.press('Escape');
    await page.locator('#searchModal').waitFor({state: 'hidden'});
}

async function article(page, mobile) {
    await page.goto('/post/go/go_map/');
    await fits(page.locator('html'));
    await page.locator('#tocButton').click();
    await page.locator('#tocPanel a[aria-current=location]:focus').waitFor();
    await fits(page.locator('.toc-panel-nav'));
    const panel = await page.locator('#tocPanel').boundingBox();
    const trigger = await page.locator('#tocButton').boundingBox();
    assert(panel.width >= (mobile ? 320 : 395) && panel.y + panel.height <= trigger.y);
    await page.keyboard.press('End');
    const links = page.locator('#tocPanel a');
    assert(await links.last().evaluate(el => document.activeElement === el));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#tocButton').getAttribute('aria-expanded'), 'false');

    const fold = page.locator('.code-fold').first();
    assert.equal(await fold.getAttribute('aria-expanded'), 'false');
    await fold.click();
    assert.equal(await fold.getAttribute('aria-expanded'), 'true');
    const source = page.locator('.post-body img').first();
    await source.evaluate(el => el.scrollIntoView({behavior: 'instant', block: 'center'}));
    await source.click();
    const preview = page.locator('.image-preview-overlay img');
    await page.waitForFunction(() => document.querySelector('.image-preview-overlay img')?.naturalWidth);
    assert.equal(await preview.getAttribute('src'), await source.getAttribute('src'));
    const {width, height} = page.viewportSize();
    if (mobile) {
        const client = await page.context().newCDPSession(page);
        const touch = (type, offsets) => client.send('Input.dispatchTouchEvent', {
            type, touchPoints: offsets.map(dx => ({x: width / 2 + dx, y: height / 2}))
        });
        await touch('touchStart', [-30, 30]);
        await touch('touchMove', [-60, 60]);
        await touch('touchEnd', []);
    } else {
        await page.mouse.move(width / 2, height / 2);
        await page.mouse.wheel(0, -180);
    }
    await page.locator('.image-preview-overlay.zoomed').waitFor();
    await preview.dblclick();
    assert.equal(await preview.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a), 1);
    await page.keyboard.press('Escape');
    await preview.waitFor({state: 'detached'});
    assert(await source.evaluate(el => document.activeElement === el && document.body.style.overflow !== 'hidden'));
}

async function code(page) {
    await page.goto(codePage);
    await fits(page.locator('html'));
    await page.locator('.post-tools summary').click();
    const file = await page.locator('.post-tools a[download]').getAttribute('href');
    const markdown = fs.readFileSync(path.join(root, file), 'utf8');
    assert(markdown.includes('## 同一个服务的启动方式') && !markdown.startsWith('---'));
    await page.locator('#bookmarkToggle').click();
    assert.equal(await page.locator('#bookmarkToggle').getAttribute('aria-pressed'), 'true');
    await page.locator('.section-link').first().press('Enter');
    assert.equal(await page.evaluate(() => window.copied),
        page.url() + '#' + encodeURIComponent(await page.locator('.linkable-heading').first().getAttribute('id')));
    await page.locator('.code-tab').first().press('ArrowRight');
    const panel = page.locator('.code-panel:visible');
    assert.match(await panel.innerText(), /services:/);
    await panel.locator('.code-copy-btn').click();
    await page.waitForFunction(() => window.copied?.startsWith('services:'));
    await panel.locator('.code-fullscreen').press('Enter');
    await page.locator('.code-screen[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.code-screen').waitFor({state: 'detached'});
    await panel.locator('.code-link').press('Enter');
    await panel.locator('.code-number').nth(1).click();
    await panel.locator('.code-number').nth(3).click({modifiers: ['Shift']});
    assert.match(page.url(), /#code-2-L2-L4$/);
    assert.equal(await page.evaluate(() => window.copied), page.url());
    await page.reload();
    assert.equal(await panel.locator('.code-marked').count(), 3);
    assert(await page.locator('.diff-add').count() > 0 && await page.locator('.diff-remove').count() > 0);
    await page.locator('pre.mermaid-source').waitFor(); // Offline fallback.
    await page.emulateMedia({media: 'print'});
    assert.equal(await page.locator('.code-panel:visible').count(), 3);
    assert.equal(await page.locator('.code-actions:visible, #tocButton:visible, .post-tools:visible').count(), 0);
    await page.emulateMedia({media: 'screen'});
}

async function library(page) {
    await page.goto('/archives/#bookmarks');
    await page.locator('#bookmarks[open] a').waitFor();
    for (const id of ['bookmarks', 'history', 'popular']) {
        const post = page.locator(`#${id} a[href$="${codePage}"]`);
        assert.equal(await post.count(), 1, 'Expected a single entry in ' + id);
    }
    await page.locator('#bookmarks li button').click();
    assert.equal(await page.locator('#bookmarks a').count(), 0);
    await page.locator('#history summary').click();
    await page.locator('#history li button').first().click();
    assert.equal(await page.locator('#history a').count(), 1);
    await page.locator('#graph summary').click();
    await page.locator('.graph-controls input').fill('channel');
    const center = page.locator('.graph-center a');
    assert.equal(await center.innerText(), 'Go Channel 原理');
    await page.locator('.graph-branch li button').first().click();
    assert.notEqual(await center.innerText(), 'Go Channel 原理');
    await fits(page.locator('html'));
}

async function run(browser, mobile) {
    const viewport = mobile ? {width: 360, height: 800} : {width: 1366, height: 800};
    const page = await browser.newPage({
        baseURL, viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
        reducedMotion: mobile ? 'reduce' : 'no-preference'
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', serve);
    await page.addInitScript(noSegmenter => {
        if (noSegmenter) delete Intl.Segmenter;
        Object.defineProperty(navigator, 'clipboard', {value: {async writeText(text) { window.copied = text; }}});
    }, mobile);
    for (const test of [search, article, code, library]) {
        await test(page, mobile);
        assert.deepEqual(errors, [], 'Uncaught browser errors');
        console.log(`OK ${viewport.width}px ${test.name}`);
    }
    await page.close();
}

(async () => {
    const browser = await chromium.launch({executablePath});
    try {
        await run(browser, false);
        await run(browser, true);
    } finally {
        await browser.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
