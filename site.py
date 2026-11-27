#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""零依赖静态博客生成器（只需要 Python 3.8+，不用安装任何包）。

常用命令：
    python3 site.py new "文章标题"     新建一篇文章（在 posts/ 下生成 .md）
    python3 site.py build              把 posts/*.md 生成为网页
    python3 site.py serve              生成本地预览 http://localhost:8000
    python3 site.py list               列出所有文章
    python3 site.py setup              交互式填写 config.json

文章写在 posts/ 目录下的 Markdown 文件里，生成后的网页放在仓库根目录，
所以直接交给 GitHub Pages 托管、别人就能访问。
"""

import argparse
import functools
import html as htmllib
import http.server
import json
import re
import shutil
import sys
import tempfile
import unicodedata
import urllib.parse
import zipfile
from datetime import date, datetime
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parent
POSTS_DIR = ROOT / "posts"
CONFIG_FILE = ROOT / "config.json"

DEFAULT_CONFIG = {
    "title": "我的博客",
    "author": "你的名字",
    "description": "记录学习、生活与一些想法。",
    "lang": "zh-CN",
    "baseUrl": "https://YOURNAME.github.io/my-blog",
    "github": "",
    "avatar": "",
}

WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
          "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

FM_RE = re.compile(r"^---[ \t]*\n(.*?)\n---[ \t]*(?:\n|$)", re.S)


# --------------------------------------------------------------------------
# 小工具
# --------------------------------------------------------------------------
def esc(value):
    return htmllib.escape(str(value), quote=True)


def fmt_date(d):
    return "%d 年 %d 月 %d 日" % (d.year, d.month, d.day)


def join_lines(parts):
    """中文之间不加空格，英文/数字之间加一个空格。"""
    out = ""
    for part in parts:
        if not out:
            out = part
            continue
        if re.search(r"[\u4e00-\u9fff]$", out) and re.match(r"^[\u4e00-\u9fff]", part):
            out += part
        else:
            out += " " + part
    return out


def is_hr(line):
    s = line.strip()
    if len(s) < 3 or s[0] not in "-*_":
        return False
    return all(c == s[0] or c == " " for c in s) and s.count(s[0]) >= 3


# Notion 导出里会出现原生 HTML（表格、折叠块、图片说明等），这些块原样保留。
RAW_BLOCK_RE = re.compile(
    r"^ {0,3}</?(?:table|thead|tbody|tfoot|tr|td|th|figure|figcaption|details"
    r"|summary|div|video|iframe|picture|source|img|aside|br)\b",
    re.I)


def is_table_sep(line):
    s = line.strip()
    if "|" not in s:
        return False
    cells = [c.strip() for c in s.strip("|").split("|")]
    return bool(cells) and all(re.match(r"^:?-{2,}:?$", c) for c in cells)


def split_row(line):
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def starts_block(line):
    s = line.lstrip()
    return bool(
        re.match(r"^#{1,6}\s", s)
        or s.startswith("```")
        or s.startswith(">")
        or s.startswith("|")
        or re.match(r"^[-*+]\s", s)
        or re.match(r"^\d+[.)]\s", s)
        or is_hr(line)
    )


# --------------------------------------------------------------------------
# Markdown -> HTML（够用的子集：标题/列表/引用/代码/链接/图片/加粗斜体）
# --------------------------------------------------------------------------
def inline(text):
    tokens = []

    def stash(snippet):
        tokens.append(snippet)
        return "\x00%d\x00" % (len(tokens) - 1)

    text = re.sub(r"`([^`\n]+)`",
                  lambda m: stash("<code>%s</code>" % htmllib.escape(m.group(1))), text)
    text = htmllib.escape(text, quote=False)
    text = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)",
                  lambda m: stash('<img src="%s" alt="%s" loading="lazy">'
                                  % (m.group(2), m.group(1))), text)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)",
                  lambda m: stash('<a href="%s">%s</a>'
                                  % (m.group(2), m.group(1))), text)
    text = re.sub(r"\*\*([^*\n]+)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*([^*\n]+)\*(?![\w*])", r"<em>\1</em>", text)
    text = re.sub(r"~~([^~\n]+)~~", r"<del>\1</del>", text)
    for idx, snippet in enumerate(tokens):
        text = text.replace("\x00%d\x00" % idx, snippet)
    return text


def parse_list(lines, i):
    ordered = bool(re.match(r"^ {0,3}\d+[.)]\s+", lines[i]))
    pattern = (r"^ {0,3}\d+[.)]\s+(.*)$" if ordered
               else r"^ {0,3}[-*+]\s+(.*)$")
    items = []
    n = len(lines)
    while i < n:
        m = re.match(pattern, lines[i])
        if m:
            items.append(m.group(1).strip())
            i += 1
        elif lines[i].strip() and not starts_block(lines[i]) and items:
            items[-1] += " " + lines[i].strip()
            i += 1
        else:
            break
    tag = "ol" if ordered else "ul"
    body = "".join("<li>%s</li>" % inline(item) for item in items)
    return "<%s>%s</%s>" % (tag, body, tag), i


def render_markdown(text):
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out = []
    i, n = 0, len(lines)
    while i < n:
        line = lines[i]
        if not line.strip():
            i += 1
            continue

        # 围栏代码块
        m = re.match(r"^ {0,3}```\s*([\w.+#-]*)", line)
        if m:
            lang = m.group(1)
            buf = []
            i += 1
            while i < n and not re.match(r"^ {0,3}```", lines[i]):
                buf.append(lines[i])
                i += 1
            i += 1  # 跳过结束的 ```
            cls = ' class="language-%s"' % lang if lang else ""
            out.append("<pre><code%s>%s</code></pre>"
                       % (cls, htmllib.escape("\n".join(buf))))
            continue

        # 原生 HTML 块（Notion 的表格 / 折叠块 / 图片说明）
        if RAW_BLOCK_RE.match(line):
            buf = []
            while i < n and lines[i].strip():
                buf.append(lines[i])
                i += 1
            out.append("\n".join(buf))
            continue

        # 标题
        m = re.match(r"^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$", line)
        if m:
            level = len(m.group(1))
            out.append("<h%d>%s</h%d>" % (level, inline(m.group(2)), level))
            i += 1
            continue

        # 分隔线
        if is_hr(line):
            out.append("<hr>")
            i += 1
            continue

        # 引用
        if re.match(r"^ {0,3}>", line):
            buf = []
            while i < n and re.match(r"^ {0,3}>", lines[i]):
                buf.append(re.sub(r"^ {0,3}>\s?", "", lines[i]))
                i += 1
            out.append("<blockquote>%s</blockquote>"
                       % render_markdown("\n".join(buf)))
            continue

        # 列表
        if re.match(r"^ {0,3}([-*+]|\d+[.)])\s+", line):
            block, i = parse_list(lines, i)
            out.append(block)
            continue

        # 管道表格
        if line.strip().startswith("|") and i + 1 < n and is_table_sep(lines[i + 1]):
            header = split_row(line)
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            table = ["<table><thead><tr>"]
            table += ["<th>%s</th>" % inline(cell) for cell in header]
            table.append("</tr></thead><tbody>")
            for row in rows:
                table.append("<tr>")
                table += ["<td>%s</td>" % inline(cell) for cell in row]
                table.append("</tr>")
            table.append("</tbody></table>")
            out.append("".join(table))
            continue

        # 段落
        buf = [line.strip()]
        i += 1
        while i < n and lines[i].strip() and not starts_block(lines[i]):
            buf.append(lines[i].strip())
            i += 1
        out.append("<p>%s</p>" % inline(join_lines(buf)))

    return "\n".join(out)


# --------------------------------------------------------------------------
# 读取文章
# --------------------------------------------------------------------------
def parse_date(value, fallback):
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%Y.%m.%d"):
        try:
            return datetime.strptime(value, fmt).date()
        except (ValueError, TypeError):
            pass
    return fallback


BLOCK_TAGS = "p|h[1-6]|li|ul|ol|blockquote|pre|hr|div|section|table|tr|td|th"


def html_to_text(content):
    """把生成的 HTML 还原成纯文本，用于摘要和阅读时长。"""
    text = re.sub(r"</?(?:%s)[^>]*>" % BLOCK_TAGS, "\n", content)
    text = re.sub(r"<[^>]+>", "", text)
    text = htmllib.unescape(text)
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n")]
    return " ".join(ln for ln in lines if ln)


def word_count(plain):
    zh = len(re.findall(r"[\u4e00-\u9fff]", plain))
    words = len(re.findall(r"[A-Za-z0-9]+", plain))
    return zh + words


def reading_time(plain):
    zh = len(re.findall(r"[\u4e00-\u9fff]", plain))
    words = len(re.findall(r"[A-Za-z0-9]+", plain))
    return max(1, int(round(zh / 400.0 + words / 200.0)))


def summarize(plain, limit=110):
    text = re.sub(r"\s+", " ", plain).strip()
    if len(text) <= limit:
        return text
    return text[:limit].rstrip() + "…"

def parse_post(path):
    raw = path.read_text(encoding="utf-8")
    meta, body = {}, raw
    m = FM_RE.match(raw)
    if m:
        body = raw[m.end():]
        for line in m.group(1).splitlines():
            line = line.strip()
            if not line or line.startswith("#") or ":" not in line:
                continue
            key, value = line.split(":", 1)
            meta[key.strip().lower()] = value.strip().strip("\"'")

    mtime = datetime.fromtimestamp(path.stat().st_mtime)
    published = parse_date(meta.get("date", ""), mtime.date())
    content = render_markdown(body)
    plain = html_to_text(content)
    tags = [t.strip() for t in re.split(r"[,，、]", meta.get("tags", "")) if t.strip()]

    return {
        "source": path,
        "stem": path.stem,
        "url": path.stem + ".html",
        "title": meta.get("title") or path.stem,
        "date": published,
        "mtime": mtime,
        "tags": tags,
        "summary": meta.get("summary") or summarize(plain),
        "html": content,
        "reading": reading_time(plain),
        "words": word_count(plain),
        "cover": meta.get("cover", "").strip(),
        "draft": meta.get("draft", "").lower() in ("true", "yes", "1"),
    }


def collect_posts():
    if not POSTS_DIR.exists():
        POSTS_DIR.mkdir(parents=True)
    posts = []
    for path in sorted(POSTS_DIR.glob("*.md")):
        try:
            post = parse_post(path)
        except Exception as exc:  # 单篇文章出错不影响其他文章
            print("  ! 跳过 %s：%s" % (path.name, exc))
            continue
        if post["draft"]:
            print("  · 草稿未生成：%s" % path.name)
            continue
        posts.append(post)
    posts.sort(key=lambda p: (p["date"], p["mtime"]), reverse=True)
    return posts


# --------------------------------------------------------------------------
# 模板
# --------------------------------------------------------------------------
ICON_RSS = (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
    'stroke-width="2" stroke-linecap="round"><path d="M4 11a9 9 0 0 1 9 9"/>'
    '<path d="M4 4a16 16 0 0 1 16 16"/>'
    '<circle cx="5" cy="19" r="1.6" fill="currentColor" stroke="none"/></svg>')

ICON_GITHUB = (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 .5a11.5 '
    '11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.53-1.34'
    '-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.78 1.2 1.78 1.2 1.03 1.77 2.7 '
    '1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 '
    '1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.5 '
    '3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 '
    '5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>')

ICON_SUN = (
    '<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true" fill="none" '
    'stroke="currentColor" stroke-width="2" stroke-linecap="round">'
    '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2'
    'M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/></svg>')

ICON_MOON = (
    '<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true" fill="none" '
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" '
    'stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 '
    '10.5Z"/></svg>')

ICON_ARROW = (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M5 12h14M13 6l6 6-6 6"/></svg>')

ICON_BACK = (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M19 12H5M11 18l-6-6 6-6"/></svg>')

ICON_SEARCH = (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
    'stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/>'
    '<path d="m20 20-3.5-3.5"/></svg>')

HEAD = """<!DOCTYPE html>
<html lang="$lang">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$page_title</title>
<meta name="description" content="$description">
<meta property="og:type" content="$og_type">
<meta property="og:title" content="$page_title">
<meta property="og:description" content="$description">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#f7f5f0">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/style.css">
<link rel="alternate" type="application/rss+xml" title="$site_title" href="feed.xml">
<script>try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>
<body>
<a class="skip-link" href="#main">跳到正文</a>
<div class="progress" id="progress" aria-hidden="true"></div>
<header class="site-header" id="site-header">
  <div class="header-inner">
    <a class="brand" href="index.html" aria-label="$site_title">
      <span class="brand-mark" aria-hidden="true">$brand_mark</span>
      <span class="brand-text">$site_title</span>
    </a>
    <nav class="site-nav" aria-label="主导航">
      <a href="index.html"$nav_home>文章</a>
      <a href="about.html"$nav_about>关于</a>
      <a class="icon-btn" href="feed.xml" title="RSS 订阅" aria-label="RSS 订阅">$icon_rss</a>
      $github_link
      <button class="icon-btn" id="theme-toggle" type="button" aria-label="切换深浅色主题" title="切换深浅色主题">
        $icon_sun$icon_moon
      </button>
    </nav>
  </div>
</header>
"""

FOOT = """<footer class="site-footer">
  <div class="footer-inner">
    $footer_stats
    <p>© $year $author · 用 Markdown 写作 · 托管于 GitHub Pages</p>
    <nav class="footer-links" aria-label="页脚导航">
      <a href="index.html">文章</a>
      <a href="about.html">关于</a>
      <a href="feed.xml">RSS</a>
      <a href="#main">回到顶部 ↑</a>
    </nav>
  </div>
</footer>
<script src="assets/app.js" defer></script>
</body>
</html>
"""

INDEX_TMPL = Template(HEAD + """<main id="main" class="page">
  <section class="hero">
    <div class="hero-inner">
      <p class="eyebrow"><span class="pulse" aria-hidden="true"></span>Hi, I&rsquo;m $author</p>
      <h1>把日常<br>写成 <span class="grad-text">值得回看的故事</span></h1>
      <p class="hero-lead">$site_description</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#posts">开始阅读 $icon_arrow</a>
        <a class="btn btn-ghost" href="about.html">关于我</a>
      </div>
    </div>
    <div class="hero-visual" aria-hidden="true">
      <span class="blob blob-a"></span>
      <span class="blob blob-b"></span>
      <div class="hero-card">
        $hero_avatar
        <p class="hero-card-name">$author</p>
        <p class="hero-card-sub">$site_description</p>
        <div class="hero-card-tags">$hero_tags</div>
      </div>
      <span class="float-chip float-1">✍️ 写作</span>
      <span class="float-chip float-2">☕ 生活</span>
      <span class="float-chip float-3">🌱 成长</span>
    </div>
  </section>

  <section class="posts-section" id="posts">
    <div class="section-head">
      <div>
        <h2 class="section-title">最新文章</h2>
        <p class="section-sub" id="result-count">共 $post_count 篇文章</p>
      </div>
      <label class="search-box">
        $icon_search
        <input type="search" id="search-input" placeholder="搜索标题、摘要…" aria-label="搜索文章" autocomplete="off">
      </label>
    </div>
    <div class="tag-bar" role="group" aria-label="按标签筛选">
      <button class="chip is-active" type="button" data-tag="all">全部</button>
      $tag_chips
    </div>
    <ul class="post-grid" id="post-grid">
$posts
    </ul>
    <p class="empty-state" id="empty-state" hidden>没有找到匹配的文章，换个关键词或标签试试。</p>
  </section>
</main>
""" + FOOT)

POST_TMPL = Template(HEAD + """<main id="main" class="page post-page">
  <a class="back-link" href="index.html">$icon_back 全部文章</a>
  <article class="post">
    <header class="post-header">
      <p class="post-meta">
        <time datetime="$iso">$date_text</time>
        <span class="dot-sep" aria-hidden="true"></span>
        <span>约 $reading 分钟读完</span>
      </p>
      <h1>$title</h1>
      $tags
    </header>
    <div class="post-body">
$content
    </div>
    $post_nav
  </article>
</main>
""" + FOOT)


def count_tags(posts):
    counts = {}
    for post in posts:
        for tag in post["tags"]:
            counts[tag] = counts.get(tag, 0) + 1
    return counts


def cover_hues(title):
    """按标题生成稳定的渐变色相，没封面图的文章也有好看的色块。"""
    total = sum((i + 1) * ord(ch) for i, ch in enumerate(title or "文"))
    hue = total % 360
    return hue, (hue + 46) % 360


def post_card(post, index=0, featured=False):
    hue1, hue2 = cover_hues(post["title"])
    if post["cover"]:
        cover = '<img src="%s" alt="" loading="lazy">' % esc(post["cover"])
    else:
        cover = ('<span class="cover-glyph" aria-hidden="true">%s</span>'
                 % esc(post["title"][:1] or "文"))
    tags_plain = ",".join(post["tags"])
    search_text = " ".join([post["title"], post["summary"]] + post["tags"])
    tag_spans = "".join('<span class="tag">#%s</span>' % esc(t)
                        for t in post["tags"])
    return (
        '<li class="post-card%s" data-tags="%s" data-search="%s" '
        'style="--i:%d;--h1:%d;--h2:%d">\n'
        '  <a class="post-link" href="%s">\n'
        '    <div class="post-cover" aria-hidden="true">%s'
        '<span class="post-year">%d</span></div>\n'
        '    <div class="post-content">\n'
        '      <p class="post-meta"><time datetime="%s">%s</time>'
        '<span class="dot-sep" aria-hidden="true"></span>'
        '<span>%d 分钟阅读</span></p>\n'
        '      <h3 class="post-title">%s</h3>\n'
        '      <p class="post-summary">%s</p>\n'
        '      <div class="post-foot">\n'
        '        <div class="tags">%s</div>\n'
        '        <span class="read-more">阅读全文 %s</span>\n'
        '      </div>\n'
        '    </div>\n'
        '  </a>\n'
        '</li>'
    ) % (
        " featured" if featured else "", esc(tags_plain), esc(search_text),
        min(index, 8), hue1, hue2, post["url"], cover,
        post["date"].year, post["date"].isoformat(), fmt_date(post["date"]),
        post["reading"], esc(post["title"]), esc(post["summary"]),
        tag_spans, ICON_ARROW)


def base_context(cfg, active):
    author = cfg.get("author", "")
    mark = (author.strip() or cfg["title"]).strip()[:1].upper() or "Y"
    avatar = cfg.get("avatar", "").strip()
    if avatar:
        brand_mark = ('<img src="%s" alt="" aria-hidden="true">' % esc(avatar))
        hero_avatar = ('<span class="hero-avatar"><img src="%s" alt="%s"></span>'
                       % (esc(avatar), esc(author)))
    else:
        brand_mark = esc(mark)
        hero_avatar = ('<span class="hero-avatar" aria-hidden="true">%s</span>'
                       % esc(mark))
    github = cfg.get("github", "").strip()
    github_link = ""
    if github:
        github_link = (
            '<a class="icon-btn hide-sm" href="%s" target="_blank" rel="me noopener" '
            'title="GitHub" aria-label="GitHub">%s</a>' % (esc(github), ICON_GITHUB))
    return {
        "lang": cfg["lang"],
        "site_title": esc(cfg["title"]),
        "site_description": esc(cfg["description"]),
        "author": esc(author),
        "brand_mark": brand_mark,
        "hero_avatar": hero_avatar,
        "github_link": github_link,
        "icon_rss": ICON_RSS,
        "icon_sun": ICON_SUN,
        "icon_moon": ICON_MOON,
        "nav_home": ' class="is-active" aria-current="page"' if active == "home" else "",
        "nav_about": ' class="is-active" aria-current="page"' if active == "about" else "",
        "footer_stats": "",
        "year": date.today().year,
    }


def render_post_page(post, cfg, prev_post, next_post):
    tags = ""
    if post["tags"]:
        tags = '<p class="tags">%s</p>' % "".join(
            '<a class="tag" href="index.html?tag=%s">#%s</a>'
            % (urllib.parse.quote(t), esc(t)) for t in post["tags"])

    nav_items = []
    if prev_post:
        nav_items.append(
            '<a href="%s"><span class="post-nav-label">← 上一篇</span>'
            '<span class="post-nav-title">%s</span></a>'
            % (prev_post["url"], esc(prev_post["title"])))
    if next_post:
        nav_items.append(
            '<a class="next" href="%s"><span class="post-nav-label">下一篇 →</span>'
            '<span class="post-nav-title">%s</span></a>'
            % (next_post["url"], esc(next_post["title"])))
    post_nav = ""
    if nav_items:
        post_nav = ('<nav class="post-nav" aria-label="文章导航">\n    %s\n  </nav>'
                    % "\n    ".join(nav_items))

    ctx = base_context(cfg, "home")
    ctx.update({
        "page_title": "%s · %s" % (esc(post["title"]), esc(cfg["title"])),
        "description": esc(post["summary"]),
        "og_type": "article",
        "iso": post["date"].isoformat(),
        "date_text": fmt_date(post["date"]),
        "reading": post["reading"],
        "title": esc(post["title"]),
        "tags": tags,
        "content": post["html"],
        "post_nav": post_nav,
        "icon_back": ICON_BACK,
    })
    return POST_TMPL.substitute(ctx)


def render_index(posts, cfg):
    counts = count_tags(posts)
    latest = posts[0]["date"] if posts else None

    top_tags = [t for t, _ in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))][:2]
    if not top_tags:
        top_tags = ["随笔", "记录"]
    hero_tags = "".join("<span>#%s</span>" % esc(t) for t in top_tags)

    tag_chips = "".join(
        '<button class="chip" type="button" data-tag="%s">#%s'
        '<span class="chip-count">%d</span></button>'
        % (esc(t), esc(t), n)
        for t, n in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])))

    if posts:
        # 两篇时左右并排更均衡，其余情况让第一篇做通栏精选
        featured_first = len(posts) != 2
        body = "\n".join(
            post_card(p, i, featured=(i == 0 and featured_first))
            for i, p in enumerate(posts))
    else:
        body = (
            '<li class="post-card featured"><a class="post-link" href="about.html">\n'
            '  <div class="post-cover" aria-hidden="true">'
            '<span class="cover-glyph">文</span></div>\n'
            '  <div class="post-content"><p class="post-meta"><span>还没有文章</span></p>'
            '<h3 class="post-title">去写第一篇吧</h3>'
            '<p class="post-summary">运行 python3 site.py new "标题" 开始写作，'
            '再运行 python3 site.py build 生成网页。</p>'
            '<div class="post-foot"><div class="tags"><span class="tag">#开始</span></div>'
            '<span class="read-more">去写第一篇 %s</span></div></div></a></li>'
            % ICON_ARROW)

    total_words = "{:,}".format(sum(p["words"] for p in posts))
    latest_text = latest.strftime("%Y.%m.%d") if latest else "—"
    footer_stats = (
        '<dl class="footer-stats">'
        '<div><dt>文章</dt><dd>%d</dd></div>'
        '<div><dt>总字数</dt><dd>%s</dd></div>'
        '<div><dt>最近更新</dt><dd>%s</dd></div>'
        '</dl>' % (len(posts), total_words, latest_text))

    ctx = base_context(cfg, "home")
    ctx.update({
        "page_title": esc(cfg["title"]),
        "description": esc(cfg["description"]),
        "og_type": "website",
        "post_count": len(posts),
        "hero_tags": hero_tags,
        "tag_chips": tag_chips,
        "posts": body,
        "footer_stats": footer_stats,
        "icon_arrow": ICON_ARROW,
        "icon_search": ICON_SEARCH,
    })
    return INDEX_TMPL.substitute(ctx)


def render_feed(posts, cfg):
    base = cfg["baseUrl"].rstrip("/") + "/"
    items = []
    for post in posts[:20]:
        d = post["date"]
        pub = "%s, %02d %s %d 00:00:00 +0800" % (
            WEEKDAYS[d.weekday()], d.day, MONTHS[d.month - 1], d.year)
        items.append("""  <item>
    <title>%s</title>
    <link>%s</link>
    <guid>%s</guid>
    <pubDate>%s</pubDate>
    <description>%s</description>
  </item>""" % (esc(post["title"]), esc(base + post["url"]),
                esc(base + post["url"]), pub, esc(post["summary"])))
    return """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>%s</title>
  <link>%s</link>
  <description>%s</description>
  <language>%s</language>
%s
</channel>
</rss>
""" % (esc(cfg["title"]), esc(base), esc(cfg["description"]),
       esc(cfg["lang"].replace("-", "_")), "\n".join(items))


# --------------------------------------------------------------------------
# 命令
# --------------------------------------------------------------------------
def load_config():
    cfg = dict(DEFAULT_CONFIG)
    if CONFIG_FILE.exists():
        try:
            cfg.update(json.loads(CONFIG_FILE.read_text(encoding="utf-8")))
        except ValueError as exc:
            print("配置文件 config.json 格式有误：%s" % exc)
            sys.exit(1)
    return cfg


def save_config(cfg):
    CONFIG_FILE.write_text(
        json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def cmd_build(args):
    cfg = load_config()
    posts = collect_posts()

    for idx, post in enumerate(posts):
        prev_post = posts[idx - 1] if idx > 0 else None
        next_post = posts[idx + 1] if idx + 1 < len(posts) else None
        (ROOT / post["url"]).write_text(
            render_post_page(post, cfg, prev_post, next_post), encoding="utf-8")

    # 删除源文件已被删除的旧页面
    keep = {p["url"] for p in posts}
    for old in ROOT.glob("*.html"):
        if re.match(r"^\d{4}-\d{2}-\d{2}-", old.name) and old.name not in keep:
            old.unlink()

    (ROOT / "index.html").write_text(render_index(posts, cfg), encoding="utf-8")
    (ROOT / "feed.xml").write_text(render_feed(posts, cfg), encoding="utf-8")

    print("已生成 %d 篇文章 → index.html / feed.xml" % len(posts))
    if "YOURNAME" in cfg["baseUrl"]:
        print("提醒：请先改 config.json 里的 baseUrl（或运行 python3 site.py setup）")
    return 0


def slugify(title, published):
    base = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    base = re.sub(r"[^a-zA-Z0-9]+", "-", base).strip("-").lower()
    if not base:
        base = "post"
    stem = "%s-%s" % (published.isoformat(), base)
    candidate, n = stem, 2
    while (POSTS_DIR / (candidate + ".md")).exists():
        candidate = "%s-%d" % (stem, n)
        n += 1
    return candidate


NEW_POST_TMPL = Template("""---
title: $title
date: $date
tags: $tags
summary: $summary
draft: false
---

在这里开始写正文。下面是一些常用写法的示例，发布前可以删掉。

## 小标题

普通段落。可以**加粗**、*斜体*、写 `行内代码`，也可以放[链接](https://example.com)。

- 无序列表第一项
- 无序列表第二项

1. 有序列表第一项
2. 有序列表第二项

> 这是一段引用。

```python
print("hello, world")
```

图片放在 assets/ 目录下，像这样引用：`![图片说明](assets/example.jpg)`
""")


def cmd_new(args):
    if not POSTS_DIR.exists():
        POSTS_DIR.mkdir(parents=True)
    today = date.today()
    stem = args.slug or slugify(args.title, today)
    path = POSTS_DIR / (stem + ".md")
    if path.exists():
        print("同名文章已存在：%s" % path)
        return 1
    path.write_text(NEW_POST_TMPL.substitute(
        title=args.title,
        date=today.isoformat(),
        tags=", ".join(args.tags or []),
        summary=args.summary or "",
    ), encoding="utf-8")
    print("已新建：%s" % path.relative_to(ROOT))
    print("写完运行：python3 site.py build")
    return 0


def cmd_list(args):
    posts = collect_posts()
    if not posts:
        print("还没有文章。")
        return 0
    for post in posts:
        print("%s  %s  (%s)" % (post["date"].isoformat(), post["title"],
                                post["url"]))
    return 0


# --------------------------------------------------------------------------
# 从 Notion 导入
# --------------------------------------------------------------------------
NOTION_IMG_MD_RE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
NOTION_IMG_TAG_RE = re.compile(r"<img\b[^>]*?\bsrc=\"([^\"]+)\"", re.I)


def cleanup_notion(text):
    """把 Notion 导出里网站不认识的 HTML 换成普通 Markdown。"""
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"</?(?:span|u|mark|font)\b[^>]*>", "", text, flags=re.I)
    text = text.replace("&nbsp;", " ").replace("\u200b", "")

    def callout(match):
        inner = match.group(1).strip()
        return "\n".join("> " + part if part.strip() else ">"
                         for part in inner.split("\n"))

    text = re.sub(r"<aside[^>]*>(.*?)</aside>", callout, text, flags=re.S | re.I)
    return text


def safe_filename(name, used):
    base = re.sub(r"[^\w.\-]+", "-", name).strip("-") or "image"
    stem, dot, ext = base.rpartition(".")
    if not dot:
        stem, ext = base, ""
    candidate, index = base, 2
    while candidate.lower() in used:
        candidate = "%s-%d%s" % (stem, index, "." + ext if ext else "")
        index += 1
    used.add(candidate.lower())
    return candidate


def local_image(path_text, md_dir):
    """只处理导出包里的本地图片，远程图片和绝对路径原样保留。"""
    if re.match(r"^(?:[a-z][a-z0-9+.-]*:|//|/|#)", path_text, re.I):
        return None
    rel = urllib.parse.unquote(path_text.split("#")[0].split("?")[0])
    target = (md_dir / rel).resolve()
    return target if target.is_file() else None


def import_article(md_path, title_override=None, tags=None, published=None,
                   draft=False, slug=None):
    raw = md_path.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
    body = raw
    heading = ""
    m = re.match(r"^\s*#\s+(.+?)\s*#*\s*(?:\n|$)", body)
    if m:
        heading = m.group(1).strip()
        body = body[m.end():]

    title = title_override or heading or re.sub(
        r"^\d{4}[-_.]\d{2}[-_.]\d{2}[-_\s]*", "", md_path.stem)
    title = title.replace("**", "").strip() or md_path.stem

    published = published or date.today()
    stem = slug or slugify(title, published)
    body = cleanup_notion(body)

    dest_dir = ROOT / "assets" / "posts" / stem
    used = set()

    def copy_image(source):
        target = local_image(source, md_path.parent)
        if not target:
            return None
        dest_dir.mkdir(parents=True, exist_ok=True)
        name = safe_filename(target.name, used)
        shutil.copyfile(target, dest_dir / name)
        return "assets/posts/%s/%s" % (stem, name)

    def repl_markdown(match):
        new = copy_image(match.group(2))
        if not new:
            return match.group(0)
        return "![%s](%s)" % (match.group(1), new)

    def repl_tag(match):
        new = copy_image(match.group(1))
        if not new:
            return match.group(0)
        return match.group(0).replace(match.group(1), new, 1)

    body = NOTION_IMG_MD_RE.sub(repl_markdown, body)
    body = NOTION_IMG_TAG_RE.sub(repl_tag, body)

    front = ["---", "title: %s" % title, "date: %s" % published.isoformat()]
    if tags:
        front.append("tags: %s" % ", ".join(tags))
    front.append("summary: ")
    if draft:
        front.append("draft: true")
    front.append("---")

    POSTS_DIR.mkdir(parents=True, exist_ok=True)
    out = POSTS_DIR / (stem + ".md")
    out.write_text("\n".join(front) + "\n\n" + body.strip() + "\n",
                   encoding="utf-8")
    return out, title


def unzip_safely(src):
    tmp = Path(tempfile.mkdtemp(prefix="notion-export-"))
    with zipfile.ZipFile(src) as bundle:
        for info in bundle.infolist():
            name = info.filename
            if name.startswith("/") or ".." in Path(name).parts:
                continue
            bundle.extract(info, tmp)
    return tmp


def find_markdown_files(src):
    if src.is_file() and src.suffix.lower() == ".zip":
        root = unzip_safely(src)
        files = sorted(p for p in root.rglob("*.md")
                       if "__MACOSX" not in p.parts
                       and not p.name.startswith("."))
    elif src.is_dir():
        files = sorted(p for p in src.glob("*.md") if not p.name.startswith("."))
    else:
        files = [src]
    return [f for f in files if f.is_file() and f.stat().st_size > 0]


def cmd_import(args):
    src = Path(args.path).expanduser()
    if not src.exists():
        print("找不到文件或文件夹：%s" % src)
        return 1
    files = find_markdown_files(src)
    if not files:
        print("没有找到 .md 文件。直接从 Notion 导出的 .zip 也可以。")
        return 1
    if len(files) > 30:
        print("这个导出里有 %d 篇文章，看起来是整库导出。"
              "建议在 Notion 里只导出要发布的那一篇。" % len(files))
        return 1

    single = len(files) == 1
    published = parse_date(args.date, date.today()) if args.date else date.today()
    imported = []
    for md in files:
        try:
            out, title = import_article(
                md,
                title_override=args.title if single else None,
                tags=args.tags,
                published=published,
                draft=args.draft,
                slug=args.slug if single else None,
            )
        except Exception as exc:
            print("  ! 导入失败 %s：%s" % (md.name, exc))
            continue
        imported.append(out)
        print("  + %s  →  %s" % (title, out.relative_to(ROOT)))

    if not imported:
        return 1
    print("\n共导入 %d 篇，正在生成网页…\n" % len(imported))
    return cmd_build(args)


def cmd_serve(args):
    cmd_build(args)
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    print("\n本地预览：http://localhost:%d/  （Ctrl+C 停止）" % args.port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    return 0


def ask(label, current=""):
    hint = " [%s]" % current if current else ""
    value = input("%s%s: " % (label, hint)).strip()
    return value or current


def cmd_setup(args):
    cfg = load_config()
    print("直接回车表示保持括号里的当前值。\n")
    cfg["title"] = ask("站点标题", cfg["title"])
    cfg["author"] = ask("你的名字", cfg["author"])
    cfg["description"] = ask("一句话简介", cfg["description"])
    user = ask("GitHub 用户名", "")
    repo = ask("仓库名（想用 用户名.github.io 当网址就填 用户名.github.io）", "")

    if user and repo:
        if repo == "%s.github.io" % user:
            cfg["baseUrl"] = "https://%s.github.io" % user
        else:
            cfg["baseUrl"] = "https://%s.github.io/%s" % (user, repo)
    elif user:
        cfg["baseUrl"] = "https://%s.github.io" % user

    save_config(cfg)
    print("\n已保存 config.json，网站地址是：%s" % cfg["baseUrl"])
    print("接着运行：python3 site.py build")
    return 0


def main():
    parser = argparse.ArgumentParser(
        description="零依赖静态博客生成器（用于 GitHub Pages）")
    sub = parser.add_subparsers(dest="command")

    p_new = sub.add_parser("new", help="新建一篇文章")
    p_new.add_argument("title", help="文章标题")
    p_new.add_argument("--tags", nargs="*", help="标签，例如 --tags 生活 技术")
    p_new.add_argument("--summary", help="摘要（不填会从正文自动截取）")
    p_new.add_argument("--slug", help="网址文件名（默认由标题生成）")
    p_new.set_defaults(func=cmd_new)

    p_build = sub.add_parser("build", help="生成所有网页")
    p_build.set_defaults(func=cmd_build)

    p_serve = sub.add_parser("serve", help="本地预览")
    p_serve.add_argument("--port", type=int, default=8000)
    p_serve.set_defaults(func=cmd_serve)

    sub.add_parser("list", help="列出所有文章").set_defaults(func=cmd_list)

    p_import = sub.add_parser("import", help="从 Notion 导出的 .md / .zip 导入文章")
    p_import.add_argument("path", help="Notion 导出的 .md、.zip，或含 .md 的文件夹")
    p_import.add_argument("--title", help="覆盖标题")
    p_import.add_argument("--tags", nargs="*", help="标签，例如 --tags 随笔 读书")
    p_import.add_argument("--date", help="发布日期，例如 2026-11-27")
    p_import.add_argument("--slug", help="网址文件名，例如 my-post")
    p_import.add_argument("--draft", action="store_true", help="先作为草稿，不生成")
    p_import.set_defaults(func=cmd_import)

    sub.add_parser("setup", help="填写站点信息").set_defaults(func=cmd_setup)

    args = parser.parse_args()
    if not getattr(args, "func", None):
        parser.print_help()
        return 0
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
