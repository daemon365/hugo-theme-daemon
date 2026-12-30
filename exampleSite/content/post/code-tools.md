---
title: "代码示例与版本对比"
date: 2024-12-28T12:00:00+08:00
tags: ["go", "yaml"]
categories: ["go"]
---

## 同一个服务的启动方式

选择标签查看不同写法。可以用左右方向键切换，也可以选中一段代码后点击链接按钮，分享选中的行。

{{< code-tabs label="启动方式" >}}
{{< code-tab title="Go" >}}
```go {hl_lines=[3, "5-6"]}
package main

import "net/http"

func main() {
    http.ListenAndServe(":8080", nil)
}
```
{{< /code-tab >}}
{{< code-tab title="YAML" >}}
```yaml
services:
  demo:
    build: .
    ports:
      - "8080:8080"
```
{{< /code-tab >}}
{{< code-tab title="Shell" >}}
```sh
go run main.go
```
{{< /code-tab >}}
{{< /code-tabs >}}

## 版本对比

```diff
--- a/main.go
+++ b/main.go
@@ -6 +6 @@
-    http.ListenAndServe(":8080", nil)
+    http.ListenAndServe(":9090", nil)
```

## 请求路径

```mermaid
flowchart LR
    accTitle: 服务请求路径
    client[浏览器] --> proxy[反向代理] --> server[Go 服务]
```
