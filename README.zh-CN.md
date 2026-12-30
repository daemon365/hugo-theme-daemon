# Daemon

简体中文 · [English](README.md)

Daemon 是面向技术博客的 [Hugo](https://gohugo.io/) 主题，支持按阅读顺序组织系列文章、推荐相关文章和浏览器端全文搜索。界面提供简体中文和英文两种语言。

已使用 **Hugo Extended 0.154.5** 验证构建，无需安装 Node.js。

[阅读、代码与归档的 24 个开关](FEATURES.zh-CN.md) · [代码与图表示例](exampleSite/content/post/code-tools.md) · [浏览器测试](tests/README.md)

## 预览示例站

在主题仓库根目录运行以下命令。

```sh
cd exampleSite
hugo server --themesDir ../.. -D
```

打开 [localhost:1313](http://localhost:1313/) 即可预览。示例站使用 [exampleSite/config.yaml](exampleSite/config.yaml)。

## 安装到 Hugo 站点

如果站点由 Git 管理，可以在站点根目录将主题添加为子模块。

```sh
git submodule add https://github.com/daemon365/hugo-theme-daemon.git themes/hugo-theme-daemon
```

如果站点已经记录了这个子模块，运行 `git submodule update --init themes/hugo-theme-daemon` 即可。也可以直接将主题仓库克隆到 `themes/hugo-theme-daemon`。

### 站点配置

将以下示例保存为 `hugo.yaml`，或把需要的字段合并到现有配置。发布前请替换站点网址和作者信息。

```yaml
baseURL: "https://example.org/"
title: "开发笔记"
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
  description: "记录源码阅读、架构设计与工程实践。"
  rss:
    fullContent: true
```

示例默认使用简体中文。英文站点可以将 `defaultContentLanguage` 和 `languageCode` 都设为 `en`，并移除 `hasCJKLanguage`。使用 `params.description` 设置页面元数据和 RSS 订阅源中的站点简介。

### 写文章

将文章保存在 `content/post/` 下，例如 `content/post/go/scheduler.md`。

```markdown
---
title: "Go 如何调度 goroutine"
date: 2024-12-07T14:23:31+08:00
description: "沿着调度器的运行队列，跟踪一个 goroutine 的执行过程。"
categories: ["go"]
tags: ["go", "runtime"]
series: ["Go 运行时"]
seriesOrder: 1
---

## 运行队列

每个 P 都有一个本地运行队列。
```

- **系列与推荐**　同一系列使用相同的名称，按阅读顺序为每篇文章设置不同的数字 `seriesOrder`。独立文章可以省略这两个字段。示例按系列、标签和分类设置由高到低的推荐权重，也允许推荐更新的文章。
- **文章目录**　主题默认显示目录，示例配置收录二至四级标题。在电脑和手机上，点击悬浮的目录按钮即可展开目录，选择标题可跳转到对应章节。给单篇文章设置 `showToc: false` 可以隐藏目录。
- **文章信息**　更新正文时可填写 `lastmod`。用 `image` 指定分享图片，或在站点配置中用 `params.defaultImage` 设置默认图片。主题会输出规范网址、Open Graph、Twitter Card 和 JSON-LD 元数据。可用 `noindex: true` 告知搜索引擎无需索引该页面。

### 导航和归档

页头依次显示首页、关于、归档、分类、标签和搜索。从归档页可以进入系列索引 `/series/`。创建 `content/about.md` 可添加关于页。要按年份展示文章，请创建 `content/archives.md` 并写入以下内容。

```yaml
---
title: "归档"
layout: "archives"
---
```

在站点根目录运行 `hugo server -D` 预览草稿。运行 `hugo --minify` 后，可发布的站点会生成到 `public/` 目录。

## 图片

将图片放在 `static/images/` 下，用 Markdown 引用，例如 `![本地运行队列和全局运行队列](/images/queues.png)`。主题为 Markdown 图片启用懒加载。要在构建时生成适配不同屏幕的图片，请将以下挂载配置合并到站点配置，同时保留原有的资源挂载。

```yaml
module:
  mounts:
    - source: assets
      target: assets
    - source: static/images
      target: assets/images
```

第二条挂载让 Hugo 能处理图片，同时保留原图网址。对于宽度超过 1200 像素的 JPEG、PNG 和 WebP，主题会生成 800 像素宽的 WebP。原图宽度超过 1600 像素时，还会生成 1600 像素宽的版本。浏览器根据 `srcset` 选择图片，读者可点击查看原图。GIF 保留原格式。

## 阅读与搜索

- 在代码块的起始行标明语言即可启用语法高亮。示例使用 Hugo 的 `monokailight` 配色，保留默认的行内样式。
- 在 `outputs.home` 中保留 `JSON`，让 Hugo 生成搜索索引 `/index.json`。按 **Ctrl+K** 或 **⌘K** 打开搜索，至少输入两个字符。搜索优先匹配标题，其次是标签和分类，最后是正文。用上下方向键选择结果，按 **Enter** 打开，按 **Esc** 关闭搜索。
- 在 `outputs.home` 中保留 `RSS`，生成全站订阅源 `/index.xml`。示例配置将每个订阅源限制为 20 条。将 `params.rss.fullContent` 设为 `false` 可只输出摘要。标签和分类也有独立订阅源，例如 `/tags/go/index.xml` 和 `/categories/go/index.xml`。
- 在支持 Service Worker 的浏览器中，站点优先访问网络，缓存静态资源。离线时若无法打开页面，浏览器会显示离线提示页。文章正文不会整站缓存。

## 可选功能

在单篇文章中设置 `math: true`，或在站点配置中设置 `params.math: true`，可启用 [KaTeX](https://katex.org/)。行内公式和块级公式的写法见[公式示例](exampleSite/content/post/math-example.md)。

若希望通过 GitHub Issues 收集评论，请为目标仓库安装 [Utterances](https://utteranc.es/)，再将以下字段合并到已有的 `params` 中并替换仓库名。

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

## 自定义与贡献

要调整字体或配色，请将 [variables.css](static/css/components/variables.css) 复制到站点同名路径，再修改其中的 CSS 变量。要覆盖某个模板，也可将它复制到站点 `layouts/` 下相同的相对路径。

可通过 [GitHub Issues](https://github.com/daemon365/hugo-theme-daemon/issues) 反馈问题。提交拉取请求前，请在电脑和手机上检查示例站。

[MIT 许可证](LICENSE) · 图标基于 [Feather](https://feathericons.com/)。
