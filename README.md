# Daemon

[简体中文](README.zh-CN.md) · English

Daemon is a [Hugo](https://gohugo.io/) theme for technical blogs. You can group posts into ordered series, recommend related articles and search the full text in the browser. The interface includes Simplified Chinese and English translations.

Tested with **Hugo Extended 0.154.5**. No Node.js build step is needed.

## Try the example

Run these commands from the root of the theme repository.

```sh
cd exampleSite
hugo server --themesDir ../.. -D
```

Open [localhost:1313](http://localhost:1313/). The example uses [exampleSite/config.yaml](exampleSite/config.yaml).

## Install in a Hugo site

From the root of a site tracked in Git, add the theme as a submodule.

```sh
git submodule add https://github.com/daemon365/hugo-theme-daemon.git themes/hugo-theme-daemon
```

For a site that already tracks the theme, run `git submodule update --init themes/hugo-theme-daemon`. You can also clone the theme directly into `themes/hugo-theme-daemon`.

### Site configuration

Use this example as your `hugo.yaml` or merge the settings into your existing configuration. Replace the URL and site information before publishing.

```yaml
baseURL: "https://example.org/"
title: "Field Notes"
theme: "hugo-theme-daemon"
defaultContentLanguage: "zh-cn"
languageCode: "zh-cn"
hasCJKLanguage: true

pagination:
  pagerSize: 10

markup:
  highlight:
    style: "monokailight"
    tabWidth: 4
  tableOfContents:
    startLevel: 2
    endLevel: 4
    ordered: false

outputs:
  home: [HTML, RSS, JSON]

services:
  rss:
    limit: 20

taxonomies:
  tag: "tags"
  category: "categories"
  series: "series"

related:
  includeNewer: true
  threshold: 30
  toLower: true
  indices:
    - name: series
      weight: 140
    - name: tags
      weight: 100
    - name: categories
      weight: 45

params:
  author: "Lin"
  description: "Notes on reading source code and running distributed systems."
  rss:
    fullContent: true
```

The example defaults to Simplified Chinese. For a site written in English, set `defaultContentLanguage` and `languageCode` to `en` and remove `hasCJKLanguage`. Use `params.description` for the site description in page metadata and RSS feeds.

### Write a post

Save an article under `content/post/`, for example `content/post/go/scheduler.md`.

```markdown
---
title: "How Go schedules goroutines"
date: 2024-12-07T14:23:31+08:00
description: "Follow a goroutine through the scheduler's run queues."
categories: ["go"]
tags: ["go", "runtime"]
series: ["Go 运行时"]
seriesOrder: 1
---

## Run queues

Each P has a local run queue.
```

- **Series** — Give each entry the same series name and a distinct numeric `seriesOrder` in reading order. Omit both fields for standalone posts. The example ranks related posts by shared series, tags and categories, in that order. It can also recommend newer articles.
- **Table of contents** — The theme uses headings at levels 2–4 with these settings. On both desktop and mobile, use the floating contents button to open the panel and jump to a section. Set `showToc: false` on a page to hide it.
- **Post metadata** — Add `lastmod` when the article changes. Set `image` to the path of a sharing image, or set `params.defaultImage` for the whole site. The theme generates canonical links, Open Graph and Twitter Card tags, and JSON-LD. Use `noindex: true` to request that search engines skip a page.

### Navigation and archives

The header provides Home, About, Archives, Categories, Tags and Search. Open Archives to find the series index at `/series/`. To add an about page, create `content/about.md`. To list posts by year, create `content/archives.md` with this front matter.

```yaml
---
title: "Archives"
layout: "archives"
---
```

Run `hugo server -D` from the site root to preview drafts. Run `hugo --minify` to build the published site in `public/`.

## Images

Place images in `static/images/` and reference them with Markdown, such as `![Local and global run queues](/images/queues.png)`. The theme adds lazy loading to Markdown images. To generate responsive versions during the build, merge these mounts into your site configuration. Keep any existing asset mounts.

```yaml
module:
  mounts:
    - source: assets
      target: assets
    - source: static/images
      target: assets/images
```

The second mount lets Hugo process images while the original files remain at their public URLs. For JPEG, PNG and WebP images wider than 1200 px, the theme generates 800 px and, for originals wider than 1600 px, 1600 px WebP variants. The browser selects a size using `srcset`. Open an image to view the original. GIFs keep their original format.

## Reading and search

- Specify the language on fenced code blocks to enable syntax highlighting. The example uses Hugo’s `monokailight` style with inline colors.
- Keep `JSON` in `outputs.home` to generate `/index.json`. Open search with **Ctrl+K** or **⌘K** and enter at least two characters. Titles rank first, followed by tags and categories, then body text. Use the arrow keys to select a result, **Enter** to open it and **Esc** to close search.
- Keep `RSS` in `outputs.home` for `/index.xml`. The configuration above limits feeds to 20 entries. Set `params.rss.fullContent: false` for summaries. Tag and category feeds are available at paths such as `/tags/go/index.xml` and `/categories/go/index.xml`.
- On supported browsers the service worker tries the network first, caches static assets and serves an offline notice if navigation fails. It does not store the entire blog for offline reading.

### Article tools and discovery

The article menu supports bookmarks, Markdown export and printing to PDF. Markdown downloads publish the original body, including comments and shortcodes. Review the source before publishing. Browser storage holds bookmarks, history, reading positions and local read counts. The archive uses site-wide counts when supplied in `data/popular.json`, keyed by relative permalink.

Use [code tabs, line highlights, diffs and Mermaid](exampleSite/content/post/code-tools.md) in Markdown. Only articles containing Mermaid diagrams load the pinned script from jsDelivr. Add a `versions` list and GitHub file links under `sources` in post front matter. For editable diagrams, mount `excalidraw/` at `assets/excalidraw` and match each source filename to an image in `/images/`.

The archive groups backlinks and related topics in an interactive graph. It also lists recently edited posts and learning paths. Use `data/learning.yaml` for custom paths, or rely on ordered series.

Each feature defaults to enabled. Set individual keys to `false` under `params.features`. See the [complete configuration reference in Chinese](FEATURES.zh-CN.md) and [browser tests](tests/README.md).

## Optional features

Enable [KaTeX](https://katex.org/) with `math: true` on a post or `params.math: true` site-wide. See the [math example](exampleSite/content/post/math-example.md) for inline and block formulas.

For GitHub Issues comments, install [Utterances](https://utteranc.es/) on your chosen repository. Merge these keys into the existing `params` block and replace the repository name.

```yaml
params:
  comments:
    enable: true
    active: "utterances"
  utterances:
    repo: "owner/repository"
    issueTerm: "pathname"
    label: "comments"
    theme: "preferred-color-scheme"
```

## Customization and contributions

To customize the fonts or palette, copy [variables.css](static/css/components/variables.css) to the same path in your site and edit the CSS variables there. You can override a theme template by copying its relative path under `layouts/` into your site.

Report problems through [GitHub Issues](https://github.com/daemon365/hugo-theme-daemon/issues). For changes, test the example site on desktop and mobile and open a pull request.

[MIT license](LICENSE) · Icons based on [Feather](https://feathericons.com/).
