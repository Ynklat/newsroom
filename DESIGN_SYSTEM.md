# Ynklat's Newsroom — 设计规范与内容填充指南

这份文档记录当前站点的视觉风格、CSS 变量、组件结构与日常内容填充方式，方便日后新增栏目、文章或图片时保持全站一致的**简洁、柔和、通透、无工业风**质感。

## 1. 设计气质与核心原则

* **整体氛围**：柔雾花瓣——极浅雾白底色叠浅粉、浅蓝、浅紫三色慢速动态柔雾，搭配清透无边框页头与半透明磨砂玻璃白卡。
* **克制原则（避免回退成工业风）**：
  * 不使用旋转彩色描边、颗粒噪点层、贯穿全宽的生硬分割线。
  * 不使用仪表盘式多栏数字看板、全大写英文 kicker、纯色几何占位块或超大序号装饰。
  * 依靠留白、轻磨砂层次和柔和阴影来区分区块。

## 2. 色彩规范（定义于 `assets/style.css`）

| 用途 | CSS 变量 | 色值 | 说明 |
| --- | --- | --- | --- |
| 页面底色 | `--bg` | `#fbf9fe` | 极浅雾白，保证画面通透 |
| 主文字 | `--ink` | `#35304a` | 柔和深紫灰，比纯黑更温润 |
| 次级文字 / 摘要 | `--muted` | `#766e8d` | 正文简介、卡片摘要 |
| 弱提示 / 日期 / 页尾 | `--subtle` | `#9890ae` | 日期、阅读时长、底部版权与统计 |
| 主强调色 | `--accent` | `#826cc2` | 链接、悬停高亮、当前导航 |
| 强调浅底 | `--accent-soft` | `rgba(130, 108, 194, .11)` | 顶栏与下拉菜单当前项胶囊背景 |
| 浅紫点缀 | `--lav` / `--lav-ink` | `rgba(226, 217, 252, .62)` / `#6d58a8` | 引用块、柔和胶囊底色 |
| 浅蓝点缀 | `--blue` / `--blue-ink` | `rgba(212, 234, 253, .65)` / `#5179a6` | 辅助色、背景柔雾 |
| 浅粉点缀 | `--pink` / `--pink-ink` | `rgba(248, 214, 231, .62)` / `#a66789` | 辅助色、背景柔雾 |
| 磨砂卡片底 / 悬停 | `--card` / `--card-hover` | `rgba(255,255,255,.74)` / `.92` | 配合 `backdrop-filter: blur(16px)` |
| 磨砂卡片描边 | `--card-border` | `rgba(255, 255, 255, .92)` | 极细亮白描边，营造通透玻璃感 |

* **动态背景**：`.bg` 固定全屏，由底层三色柔和斜向渐变 + `::before` / `::after` 两层大羽化径向光晕组成，分别以 10s / 13s 做 GPU `translate3d` 柔和漂移，并在 `prefers-reduced-motion: reduce` 下自动静止。

## 3. 字体、圆角与间距规范

* **衬线标题（`--font-serif`）**：`"Noto Serif SC", "Songti SC", "STSong", Georgia, serif`，已在 `assets/style.css` 顶部按需引入在线思源宋体（`wght@400;500;600&display=swap`），确保 iPhone、安卓、Windows 与 Mac 字体一致。
* **无衬线正文（`--font-sans`）**：系统原生苹方 / 冬青黑体 / 微软雅黑，正文 `15px`（文章页 `16px`），行高 `1.85–1.95`。
* **圆角体系**：
  * 桌面端磨砂卡片 / 文章容器：`24px`（`--radius`），移动端 `20px`
  * 下拉菜单容器：`16px`（内部菜单项 `11px`）
  * 导航项、圆形搜索按钮、展开搜索框：`999px` 全圆角胶囊
* **内容宽度**：列表页最大宽度 `880px`（`--pagew`），阅读页最大宽度 `800px`（`--readw`）。

## 4. 全站结构与导航规范

* **页头（`.top`）**：清透无边框、无底部分割线。左侧为 `32px` 圆形头像 + `Ynklat`（点击返回主页 `index.html`）；右侧为：
  1. **「全部 ▾」下拉菜单**（左对齐于按钮边缘、宽度紧凑贴合文字），顺序固定为：**主页**（`index.html`）→ **SRS**（`srs.html`）→ **摄影**（`photography.html`）→ **全部文章**（`posts.html`）。
  2. **关于**（`about.html`）
* **页尾（`.site-footer`）**：通过 `body` 的 `min-height: 100dvh` 弹性布局自动贴合设备底部安全区，全站统一只保留居中显示的 `© 2026 Ynklat`。
* **页面分工**：
  * **主页（`index.html`）**：极简扉页，只展示顶栏、主标题（带柔光下划线 `.hl`）、简介与贴底页尾。
  * **全部文章（`posts.html`）**：标题无下划线；标题右侧靠边为 `38px` 圆形磨砂搜索按钮（点击平滑展开输入框）；页面最下方页尾上方居中展示 `共 X 篇 · 共 Y 字`。
  * **专题栏目（`srs.html`、`photography.html`）**：带 `.hl` 柔光下划线标题、简介与磨砂卡片区，不放多余的「返回全部文章」按钮。

## 5. 快速填充内容模板

### 5.1 新增一篇磨砂文章卡片（用于 `posts.html` 或栏目页 `.grid` 内）

```html
<a class="card" href="文章文件名.html" data-tags="" data-search="文章标题 摘要关键词">
  <div class="card-meta-top"><span class="card-date">2026.11.28</span></div>
  <h3>文章标题</h3>
  <p>一两句简洁自然的摘要文字。</p>
  <div class="footline"><span>约 3 分钟阅读</span><span class="more">阅读 →</span></div>
</a>
```

> 首篇置顶通栏卡片把 `class="card"` 改为 `class="card featured"`，底部文字改为 `阅读全文 →` 即可。

### 5.2 新增一个新栏目页面

1. 复制 `srs.html` 重命名为 `新栏目.html`，修改 `<title>`、Hero 的 `<h1>` 与 `.lead` 简介，并将下拉菜单里对应项加上 `class="on" aria-current="page"`。
2. 在所有页面（`index.html`、`posts.html`、`srs.html`、`photography.html`、`about.html`、`404.html`）及 `site.py` 的 `.nav-menu` 中，按顺序把新栏目加在「全部文章」上方。

### 5.3 本地预览与发布清单

* **多设备局域网预览**（监听 `0.0.0.0:8081`，无缓存）：
  ```bash
  LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 /usr/bin/ruby -EUTF-8:UTF-8 preview-server.rb 8081
  ```
* **发布到 GitHub Pages 需要保留/上传的正式文件**：
  * `index.html`、`posts.html`、`srs.html`、`photography.html`、`about.html`、`404.html`、`2026-11-28-srs-qa.html`
  * `assets/style.css`、`assets/app.js`、`assets/stickmen-game.js`、`assets/avatar.jpg`、`assets/favicon.svg`、`assets/stickmen/`
  * `site.py`、`config.json`、`posts/`、`DESIGN_SYSTEM.md`
* **仅限本地预览、无需上传到线上的临时文件**：
  * `preview-server.rb`、`previews/`
