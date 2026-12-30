# Browser smoke tests

Run these checks from the theme directory named `hugo-theme-daemon`. Use the bundled `exampleSite` and its default settings because the tests interact with specific sample posts.

The test needs Node.js, Playwright and Chromium. If you already have `playwright` or `playwright-core` available to Node and a Chromium executable, skip installation.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
```

Build the example and pass its output directory to the test.

```sh
output=$(mktemp -d)
hugo --source exampleSite --themesDir ../.. --minify --destination "$output"
node tests/browser.cjs "$output"
```

To use an existing Chromium executable, pass its path as the second argument.

```sh
node tests/browser.cjs "$output" /usr/bin/chromium
```

Playwright serves the generated files from disk. It blocks service workers and external requests, substitutes a bundled image for remote illustrations and uses an in-memory clipboard. The test runs offline without a Hugo server. It checks the Mermaid source fallback when the CDN is unavailable.

Each run checks desktop and mobile widths in separate browser contexts.

- Search covers retry, input during loading, Chinese segmentation with and without `Intl.Segmenter`, filters and keyboard navigation.
- Articles cover table of contents navigation, code folding, wheel and pinch zoom, reset and focus restoration.
- Code samples cover tabs, copying, full screen, multi-line links across reloads and diff highlighting.
- The archive covers bookmarks, reading history, local popularity and knowledge graph navigation.

A failed assertion, a missing control or an uncaught page error sets a nonzero exit status.
