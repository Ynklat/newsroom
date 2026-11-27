# 我的博客（GitHub Pages 免费托管）

这是一个**零依赖**的静态博客：文章用 Markdown 写，用一条 Python 命令生成网页，然后交给 GitHub Pages 免费托管。
不需要买域名、不需要服务器、不需要 Node/npm、不需要数据库。

## 站点已经上线

- 网址：**https://ynklat.github.io/my-blog/**
- 仓库：https://github.com/Ynklat/my-blog （Public）
- 以后只改内容，不用再动 GitHub 设置。

---

## 目录结构

```
.
├── config.json          站点信息（标题、作者、网址）——先改这里
├── site.py              生成器（新建文章 / 生成网页 / 本地预览）
├── index.html           首页（自动生成，不用手改）
├── about.html           关于页（手写，随便改）
├── 404.html             找不到页面时的提示页
├── feed.xml             RSS 订阅（自动生成）
├── assets/
│   ├── style.css        全部样式（配色、卡片、深浅色）
│   ├── app.js           首页交互：搜索、标签筛选、主题切换
│   └── favicon.svg      站点小图标
└── posts/
    └── 2026-11-27-hello-world.md   文章的 Markdown 源文件
```

> 根目录里 `2026-11-27-post.html` 这类文件是自动生成的，**不要手改**，下次生成会被覆盖。

---

## 第 1 步：填写你的信息

编辑 `config.json`：

```json
{
  "title": "Ynklat 的博客",
  "author": "Ynklat",
  "description": "记录学习、生活与一些想法。",
  "lang": "zh-CN",
  "baseUrl": "https://ynklat.github.io/my-blog",
  "github": "https://github.com/Ynklat",
  "avatar": ""
}
```

- `title` / `author` / `description`：显示在网页上的文字。
- `baseUrl`：写你最终的真实网址（只影响 RSS 订阅里的链接，但最好填对）。
- `github`：页头 GitHub 图标的链接，不想显示就留空 `""`。
- `avatar`：头像图片，例如 `assets/avatar.jpg`；会同时用于首页个人卡片和左上角标志，留空则显示名字首字母的渐变色块。
- 仓库名是 `你的用户名.github.io` 时，`baseUrl` 填 `https://你的用户名.github.io`。

也可以运行交互式设置：

```bash
python3 site.py setup
```

顺手把 `about.html` 里的名字、GitHub 链接、邮箱改成你自己的。

改完重新生成一次：

```bash
python3 site.py build
```

---

## 首页有什么

首页不只是一列文字链接，现在包含：

- **Hero 区**：头像（或名字首字母）、简介、「开始阅读」按钮
- **数据统计**：文章数、总字数、最近更新时间，显示在页脚
- **文章卡片**：第一篇通栏精选，其余双列；没有封面图时按标题自动生成渐变色封面
- **标签筛选 + 搜索**：点标签或输入关键词，即时过滤文章
- **深浅色切换**：右上角月亮/太阳图标，会记住你的选择
- **阅读进度条**：文章页顶部显示阅读进度

想换主色，改 `assets/style.css` 最上面的 `--accent` 和 `--accent-2` 两个变量即可（浅色、深色各有一份）。

---

## 第 2 步：本地预览

```bash
python3 site.py serve
```

然后浏览器打开 <http://localhost:8000/>，改完文章重新运行就会更新（也可以直接双击 `index.html` 看，只是链接偶尔不灵）。

---

## 第 3 步：写文章

```bash
python3 site.py new "我的第一篇文章" --tags 生活 随笔 --slug my-first-post
```
会在 `posts/` 下生成 `2026-11-27-my-first-post.md`，用任何文本编辑器打开写就行：

```markdown
---
title: 我的第一篇文章
date: 2026-11-27
tags: 生活, 随笔
summary: 一句话摘要，不填会自动截取正文开头
cover: assets/example.jpg
draft: false
---

正文从这里开始。

## 小标题

支持 **加粗**、*斜体*、`行内代码`、[链接](https://example.com)、列表、引用、代码块。

![图片说明](assets/example.jpg)
```

几个要点：

- `--slug` 决定网址里的文件名，用英文/数字最好看；不写的话中文标题会变成 `post`。
- `draft: true` 的文章不会被生成（适合先放着）。
- `cover` 可选：填一张封面图路径（如 `assets/example.jpg`），不填就自动生成渐变色封面。
- 图片放进 `assets/` 文件夹，正文里写 `assets/图片名.jpg` 就能显示。
- 写完运行 `python3 site.py build`，首页、文章页、RSS 一起更新。
- `python3 site.py list` 可以列出所有文章。

---

## 第 3.5 步：从 Notion 导入文章

**导出**：在 Notion 打开要发布的页面 → 右上角 `···` → `Export` → 格式选 **Markdown & CSV** → `Export` → 浏览器下载一个 zip（不用解压）。

**导入**：

```bash
python3 site.py import ~/Downloads/Export-xxxx.zip --tags 随笔
```

也可以直接指定单个 `.md` 文件，顺便定好网址和日期：

```bash
python3 site.py import ~/Downloads/我的文章.md --slug my-post --date 2026-11-27 --tags 读书 笔记
```

导入器会自动完成这些事：

- 把文章第一行的 `# 标题` 变成文章标题
- 把图片复制到 `assets/posts/文章名/`，并改写图片链接
- Notion 的 callout 提示框变成引用块，彩色文字去掉颜色，表格和折叠块原样保留
- 在 `posts/` 下生成 Markdown 源文件，并自动 `build` 一次

导入后建议打开 `posts/xxx.md` 检查一下：顶部的 `summary`（首页摘要）、`tags`、`date` 都可以手动改。

> 一次导入一篇或一个页面最稳。整库导出会被拦下（超过 30 篇），因为那些大多不是要发布的文章。
> Notion 的「数据库」导出成 CSV，不会导入；需要的话先在 Notion 里把它转成普通页面再导出。

---

## 第 4 步：发布到 GitHub

> ✅ 仓库已经建好并上传完成：https://github.com/Ynklat/my-blog
> 下面是新建仓库的通用步骤，留作以后换站点时参考。

### 先在网页上建一个仓库

1. 打开 <https://github.com/new>
2. Repository name 填 `my-blog`（或你自己的名字，比如 `blog`）
3. 选 **Public**（免费账号的 Pages 只支持公开仓库）
4. **不要**勾选 "Add a README file" 之类的初始化选项
5. 点 **Create repository**

### 方式 A：GitHub Desktop（最省心，推荐给你）

1. 下载安装 <https://desktop.github.com>，用 GitHub 账号登录
2. 菜单 `File` → `Add local repository…`，选择**这个文件夹**
3. 左下角会出现 `Publish repository`，点它
4. **取消勾选** `Keep this code private`，然后 `Publish repository`
5. 以后每次改完，Desktop 里会显示改动 → 填一句说明 → `Commit to main` → `Push origin`

### 方式 B：网页上传（不装任何软件）

1. 打开你的仓库页面 → `Add file` → `Upload files`
2. 把这个文件夹里的所有内容拖进去（**保持 `assets/`、`posts/` 的文件夹结构**）
3. 底部 `Commit changes`

缺点：以后每改一篇文章，都要重新上传改过的文件。

### 方式 C：命令行（一次配置，以后最快）

先配置提交身份（只需一次）：

```bash
git config --global user.name "你的名字"
git config --global user.email "你的邮箱"
```

然后在这个文件夹里执行：

```bash
git add -A
git commit -m "发布网站"
git branch -M main
git remote add origin https://github.com/Ynklat/my-blog.git
git push -u origin main
```

推送时会要求输入账号密码。**密码要填 Personal Access Token，不是 GitHub 登录密码**：

1. GitHub 右上角头像 → `Settings` → 左侧最下面 `Developer settings`
2. `Personal access tokens` → `Tokens (classic)` → `Generate new token (classic)`
3. 勾选 `repo`，生成后复制那串字符
4. 回到终端，用户名填 GitHub 用户名，密码粘贴这串 token

macOS 会把它存进钥匙串，之后就不用再输了。

---

## 第 5 步：开启 GitHub Pages（只做一次）

> ✅ 已经帮你开好了：`main` 分支、`/ (root)` 目录，网址 https://ynklat.github.io/my-blog/

1. 打开仓库 → `Settings` → 左侧 `Pages`
2. `Source` 选 **Deploy from a branch**
3. `Branch` 选 **main**，目录选 **/ (root)**，点 `Save`
4. 等 1～2 分钟，刷新页面，顶部会出现网址：`https://你的用户名.github.io/my-blog/`

第一次打开如果 404，多半是还在部署，等一会儿再刷新。

---

## 以后更新文章

改完内容、跑完 `build` 之后，有三条路把变化送上去：

**A. 最省事：让 AI 帮你传**（就是这次用的方式）
把要发布的内容准备好，跟我说一声即可；我用你已经登录的浏览器上传改动的文件。

**B. GitHub Desktop**（推荐长期用）
安装后打开这个文件夹 → 看到改动 → 填一句说明 → `Commit to main` → `Push origin`。
（这台电脑的终端/命令行访问 `github.com` 不太稳定，Desktop 若卡在推送，就用方式 A。）

**C. 命令行**（需要先用 token 登录一次，见第 4 步方式 C）

```bash
python3 site.py new "新文章标题" --slug some-slug
# 写内容……
python3 site.py build
git add -A && git commit -m "新增文章：新文章标题" && git push
```

推送后大约 1 分钟内自动生效。

---

## 常见问题

**打开是 404？**
确认 `index.html` 在仓库**根目录**、仓库是 **Public**、Pages 里已经点了 Save，然后等 1～2 分钟。

**改了样式/文章但页面没变？**
浏览器缓存，按 `Cmd + Shift + R` 强制刷新；或等一分钟再看。

**国内访问 `github.io` 慢或者打不开？**
这是 GitHub 在国内网络下不稳定，和你的配置无关。备选方案：Cloudflare Pages、Vercel（同样免费），或者以后买个域名绑定到 Pages。网站内容本身不用改。

**能加评论吗？**
可以，用 [giscus](https://giscus.app/zh-CN)（基于 GitHub Discussions，免费、无广告），需要的话可以在 `site.py` 里加一段脚本。

**别人能看到我的源码吗？**
能，公开仓库所有人都能看到。所以**不要**放密码、手机号、身份证、公司内部资料等敏感内容。

**想用 `https://你的用户名.github.io/` 这种短网址？**
把仓库改名为 `你的用户名.github.io`，并把 `config.json` 的 `baseUrl` 改成 `https://你的用户名.github.io`，重新 build 再推送。

**中文文件名会让网址变成 `%E4%BD%A0...` 吗？**
会。所以新建文章时用 `--slug` 指定英文短名，例如 `--slug hello-world`。
