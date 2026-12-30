# 阅读、代码与归档

下列功能默认开启。将需要关闭的项目写进站点配置的 `params.features`。例如，下面的配置关闭了阅读历史和阅读位置记忆，其他功能仍然生效。

```yaml
params:
  staleDays: 730
  features:
    history: false
    readingPosition: false
```

| 配置键 | 用法 |
| --- | --- |
| `readingPosition` | 再次打开长文时恢复到上次的章节和偏移位置。点提示里的“回到开头”即可重置。带锚点的链接优先。 |
| `anchors` | 点击标题旁的井号复制章节链接。 |
| `zoom` | 点击无外链的正文图片查看原图。滚轮、双指或加减键缩放，拖动或用方向键移动。双击在放大与复位间切换，按 0 复位。 |
| `bookmarks` | 在文章信息旁的“…”菜单收藏，在归档的“我的收藏”中管理，最多 500 篇。 |
| `history` | 归档展示最近访问的 100 篇文章，可以逐条删除或清空。 |
| `stale` | 按构建时间与最后修改时间判断时效。可用 `staleDays` 覆盖站点阈值，设为 0 关闭提示。 |
| `export` | “…”菜单可下载 Markdown 正文，或通过浏览器打印、另存为 PDF。 |
| `fold` | 超过 30 行的代码块先显示 20 行。复制和打印保留全部代码。 |
| `fullscreen` | 代码块可全屏阅读，按 Esc 退出。 |
| `highlight` | 突出显示行链接指向的代码。作者指定的 `hl_lines` 由 Hugo 在构建时渲染。 |
| `lineLinks` | 选中多行后点链接图标，或点图标展开行号，先点一行，再按住 Shift 点末行。链接形如 `#code-2-L3-L6`。 |
| `diff` | 用 `diff` 或 `patch` 代码围栏区分增加与删除的行。 |
| `tabs` | 用 `code-tabs` 包住多个 `code-tab`，可用左右键切换。 |
| `mermaid` | 用 `mermaid` 围栏画图。仅含图页面从 jsDelivr 加载固定版本并校验完整性，离线或解析失败时保留原文。 |
| `excalidraw` | 从文章底部展开图稿，查看或下载可编辑的源文件。 |
| `github` | 识别正文和 `sources` 中的 GitHub 文件链接，列出仓库、版本、路径和行号。 |
| `versions` | 在文章信息处显示作者声明的技术版本。 |
| `filters` | 搜索可叠加分类、标签和年份，允许只筛选而不输入关键词。 |
| `segmentation` | 用浏览器的 `Intl.Segmenter` 切分中文查询。不支持时按双字切分。 |
| `backlinks` | 在文末列出正文实际链接到本文的其他文章。 |
| `graph` | 在归档按标题或标签选定中心文章，分别查看引用、反向引用、同系列和共同标签。 |
| `popular` | 归档按本站提供的阅读次数排序。缺少站点数据时显示本浏览器打开次数最多的 10 篇文章。 |
| `recent` | 归档展示最多 10 篇在发布日期之后更新的文章，按 `lastmod` 倒序。 |
| `learning` | 在归档按先修知识和阶段组织学习路线。没有提供数据时沿用系列阅读顺序。 |

文章目录的开关仍为 `showToc`。展开时定位到当前章节。用 ↑、↓、Home、End 移动，Enter 跳转，Esc 关闭。

## 数据与发布

阅读位置、收藏、历史和个人阅读次数保存在当前浏览器的 localStorage 中。清空历史也会删除相应的阅读位置和本机次数。全站排行可在构建前提供 `data/popular.json`，例如 `{"/post/go/scheduler/": 128}`。键使用站点生成的相对链接，包含部署路径前缀。主题不上传访客记录。

Markdown 导出会把文章的 `.RawContent` 发布到 `downloads/`，保留短代码和原始图片路径，省略文章头部元数据。原文中若有不应公开的注释，请在构建前移除或关闭 `export`。发布到子路径时，站内链接应使用对应的站点地址。预览时可在 `params.canonicalHosts` 列出生产域名，以识别指向生产站的引用。

以下字段可按需加入文章头部，完整的代码围栏与多标签写法见[代码示例](exampleSite/content/post/code-tools.md)。

```yaml
versions: ["Go 1.23.0"]
sources:
  - "https://github.com/golang/go/blob/go1.23.0/src/runtime/proc.go"
staleDays: 365
```

将可公开的图稿放在 `excalidraw/`，和正文图片同名，例如 `/images/gmp.png` 对应 `excalidraw/gmp.excalidraw`。在站点现有的 `module.mounts` 中追加下面这一项，保留原有的资源挂载。主题只生成文章引用的图稿，并去除标记为已删除的元素。

```yaml
- source: excalidraw
  target: assets/excalidraw
```

在 `data/learning.yaml` 中按阅读顺序列出学习阶段和文章路径。请使用站点 `content` 目录下的实际文档路径。

```yaml
- title: Go 运行时
  level: 进阶
  prerequisites: 了解 goroutine 和 channel
  stages:
    - title: 调度与内存
      posts:
        - /post/go/gmp_code
        - /post/go/go_memory_code
```

归档页面的创建方法见[安装说明](README.zh-CN.md#导航和归档)。交互测试见[浏览器测试](tests/README.md)。
