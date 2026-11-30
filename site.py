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
    "baseUrl": "https://YOURNAME.github.io/newsroom",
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
<meta property="og:image" content="$share_image">
<meta property="og:image:width" content="512">
<meta property="og:image:height" content="512">
<meta name="twitter:card" content="summary">
<meta name="twitter:image" content="$share_image">
<meta name="theme-color" content="#f8f5fc">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Ynklat">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="assets/icons/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="assets/icons/favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="assets/icons/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png" sizes="180x180">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@700&display=swap">
<script>(function(){try{var s=matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light",t=localStorage.getItem("site-theme"),b=localStorage.getItem("site-theme-sys");if(t&&(t===s||b!==s)){localStorage.removeItem("site-theme");localStorage.removeItem("site-theme-sys");t=null;}if((t||s)==="dark"){document.documentElement.setAttribute("data-theme","dark");var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="#161322";}if(/(?:\/|\/index\.html)$/.test(location.pathname)){var r=JSON.parse(localStorage.getItem("site-last-route")||"null");if(r&&r.path&&r.sys&&r.sys!==s&&(Date.now()-r.ts)<30000&&r.path!==location.pathname+location.search+location.hash&&/\/[^/]+\.html(?:[?#]|$)/.test(r.path)&&!/\/index\.html(?:[?#]|$)/.test(r.path)){localStorage.removeItem("site-last-route");if(r.scrollY>0)try{sessionStorage.setItem("site-restore-scroll",String(r.scrollY));}catch(e){}location.replace(r.path);}}}catch(e){}})();</script>
<link rel="stylesheet" href="assets/css/base.css">
$page_css
<link rel="stylesheet" href="assets/css/theme-dark.css">
</head>
<body>
<div class="bg" aria-hidden="true"></div>
<a class="skip-link" href="#main">跳到正文</a>
<header class="top">
  <div class="wrap top-inner">
    <a class="brand" href="index.html" aria-label="$site_title">
      $brand_avatar
      <strong>Newsroom</strong>
    </a>
    <nav aria-label="主导航">
      <div class="nav-dropdown">
        <button type="button" class="nav-trigger$nav_all_on" aria-expanded="false" aria-haspopup="true"><span data-i18n="$nav_label_key">$nav_label_text</span><svg class="nav-caret" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg></button>
        <div class="nav-menu" role="menu">
          <a href="index.html"$nav_home role="menuitem" data-i18n="nav.home">主页</a>
          <a href="diary.html"$nav_diary role="menuitem" data-i18n="nav.diary">日记</a>
          <a href="srs.html"$nav_srs role="menuitem" data-i18n="nav.srs">SRS</a>
          <a href="posts.html"$nav_posts role="menuitem" data-i18n="nav.posts">全部文章</a>
          <a href="about.html"$nav_about role="menuitem" data-i18n="nav.about">关于</a>
        </div>
      </div>
      <div class="nav-dropdown nav-more">
        <button type="button" class="nav-trigger nav-more-trigger" aria-expanded="false" aria-haspopup="true" aria-label="更多">
          <svg class="nav-dots-svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="15.5" cy="10" r="1.5"/></svg>
        </button>
        <div class="nav-menu nav-menu-pill" role="menu">
          <a href="/" class="nav-orb nav-orb-home" id="hub-home" role="menuitem" aria-label="回到所有入口" title="回到所有入口"><svg class="nav-orb-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 9.6 10 4.2l6.5 5.4"/><path d="M5.5 8.2v7.2a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V8.2"/></svg></a>
          <button type="button" class="nav-orb" id="lang-toggle" role="menuitem" aria-label="Switch to English"><span class="nav-orb-lang">EN</span></button>
          <button type="button" class="nav-orb" id="theme-toggle" role="menuitem" aria-label="深色模式"><svg class="nav-orb-svg is-sun" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M15.2 4.8l-1.3 1.3M6.1 13.9l-1.3 1.3"/></svg><svg class="nav-orb-svg is-moon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.2 3.6a4.53 4.53 0 0 0 6.4 6.4 6.4 6.4 0 1 1-6.4-6.4Z"/></svg></button>
        </div>
      </div>
    </nav>
  </div>
</header>
"""

FOOT = """<footer class="site-footer">
  <div class="wrap">
    <div class="foot-row">
      <span>© $year $author</span>
    </div>
  </div>
</footer>
<script src="assets/js/core.js" defer></script>
<script src="assets/js/i18n.js" defer></script>$page_js
</body>
</html>
"""

INDEX_TMPL = Template(HEAD + """<main id="main" class="wrap">
  <section class="hero">
    <h1 class="hero-title">感受，<br>至关重要。</h1>
    <div class="hero-rotator" aria-live="polite">
      <span class="rotator-item is-active">永远不会放弃你</span>
      <span class="rotator-item">永远不会辜负你</span>
      <span class="rotator-item">永远不会抛弃你</span>
    </div>
    <p class="lead">$hero_lead</p>
  </section>
</main>
""" + FOOT)

POSTS_TMPL = Template(HEAD + """<main id="main" class="wrap">
  <section class="hero">
    <div class="hero-row">
      <h1>全部文章</h1>
      <div class="search-expand">
        <button type="button" class="search-icon-btn" aria-label="搜索文章" aria-expanded="false">
          $icon_search
        </button>
        <input type="search" id="search-input" placeholder="搜索文章…" aria-label="搜索文章" autocomplete="off">
      </div>
    </div>
    <p class="lead">按时间整理的所有记录，也可以点击右侧图标搜索。</p>
  </section>

  <section class="posts-section">
    <div class="grid" id="post-grid">
$posts
    </div>
    <p class="empty-state" id="empty-state" hidden>没有找到匹配的文章，换个关键词试试。</p>
  </section>

  <div class="posts-meta-bottom">
    <span id="result-count">共 $post_count 篇</span>
    <span class="posts-meta-sep" aria-hidden="true">·</span>
    <span id="word-count">共 $total_words 字</span>
  </div>
</main>
""" + FOOT)

POST_TMPL = Template(HEAD + """<main id="main" class="wrap post-page">
  <a class="back-link" href="posts.html">← 返回全部文章</a>
  <article class="post">
    <header class="post-header">
      <p class="post-meta">
        <time datetime="$iso">$date_text</time>
        <span class="dot" aria-hidden="true"></span>
        <span>约 $reading 分钟</span>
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


def post_card(post, index=0):
    tags_plain = ",".join(post["tags"])
    search_text = " ".join([post["title"], post["summary"]] + post["tags"])
    date_text = post["date"].strftime("%Y.%m.%d")
    cls = "card featured" if index == 0 else "card"
    more_text = "阅读全文 →" if index == 0 else "阅读 →"

    return (
        '<a class="%s" href="%s" data-tags="%s" data-search="%s">\n'
        '  <div class="card-meta-top">'
        '<span class="card-date">%s</span>'
        '</div>\n'
        '  <h3>%s</h3>\n'
        '  <p>%s</p>\n'
        '  <div class="footline"><span>约 %d 分钟阅读</span>'
        '<span class="more">%s</span></div>\n'
        '</a>' % (
            cls, post["url"], esc(tags_plain), esc(search_text),
            date_text, esc(post["title"]), esc(post["summary"]),
            post["reading"], more_text))


def base_context(cfg, active):
    author = cfg.get("author", "")
    avatar = cfg.get("avatar", "").strip()
    if avatar:
        brand_avatar = '<img src="%s" alt="" aria-hidden="true">' % esc(avatar)
    else:
        letter = (author.strip() or cfg["title"]).strip()[:1].upper() or "Y"
        brand_avatar = ('<span class="brand-letter" aria-hidden="true">%s</span>'
                        % esc(letter))
    nav_labels = {
        "home": ("nav.home", "主页"),
        "diary": ("nav.diary", "日记"),
        "srs": ("nav.srs", "SRS"),
        "posts": ("nav.all", "全部"),
        "about": ("nav.about", "关于"),
    }
    nav_label_key, nav_label_text = nav_labels.get(active, ("nav.all", "全部"))
    return {
        "lang": cfg["lang"],
        "site_title": esc(cfg["title"]),
        "site_description": esc(cfg["description"]),
        "share_image": esc(cfg["baseUrl"].rstrip("/") + "/assets/icons/icon-512.png"),
        "author": esc(author),
        "brand_avatar": brand_avatar,
        "nav_all_on": " on" if active in ("home", "posts", "diary", "srs", "about") else "",
        "nav_label_key": nav_label_key,
        "nav_label_text": nav_label_text,
        "nav_home": ' class="on" aria-current="page"' if active == "home" else "",
        "nav_posts": ' class="on" aria-current="page"' if active == "posts" else "",
        "nav_diary": ' class="on" aria-current="page"' if active == "diary" else "",
        "nav_srs": ' class="on" aria-current="page"' if active == "srs" else "",
        "nav_about": ' class="on" aria-current="page"' if active == "about" else "",
        "page_css": '<link rel="stylesheet" href="assets/css/home-toys.css">' if active == "home" else '<link rel="stylesheet" href="assets/css/articles.css">',
        "page_js": ('\n<script src="assets/js/stickmen-fx.js" defer></script>\n<script src="assets/js/stickmen-game.js" defer></script>' if active == "home" else ('\n<script src="assets/js/posts-search.js" defer></script>' if active == "posts" else "")),
        "footer_stats": "",
        "year": date.today().year,
    }


def render_post_page(post, cfg, prev_post, next_post):
    tags = ""
    if post["tags"]:
        tags = '<p class="tags">%s</p>' % "".join(
            '<a class="tag" href="index.html?tag=%s">%s</a>'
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

    tags_lower = [t.lower() for t in post["tags"]]
    if "srs" in tags_lower:
        active_section = "srs"
    elif "日记" in post["tags"] or "diary" in tags_lower:
        active_section = "diary"
    else:
        active_section = "posts"
    ctx = base_context(cfg, active_section)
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
    })
    return POST_TMPL.substitute(ctx)


def render_index(posts, cfg):
    hero_lead = esc(cfg["description"]).strip()
    if hero_lead and hero_lead[-1] not in "。！？.!?":
        hero_lead += "。"
    hero_lead += "写得不算勤，但每一篇都尽量诚实。"
    ctx = base_context(cfg, "home")
    ctx.update({
        "page_title": esc(cfg["title"]),
        "description": esc(cfg["description"]),
        "og_type": "website",
        "hero_lead": hero_lead,
    })
    return INDEX_TMPL.substitute(ctx)


def render_posts_page(posts, cfg):
    body = "\n".join(post_card(p, i) for i, p in enumerate(posts)) if posts else ""
    total_words = "{:,}".format(sum(p["words"] for p in posts))
    ctx = base_context(cfg, "posts")
    ctx.update({
        "page_title": "全部文章 · %s" % esc(cfg["title"]),
        "description": esc(cfg["description"]),
        "og_type": "website",
        "post_count": len(posts),
        "total_words": total_words,
        "posts": body,
        "icon_search": ICON_SEARCH,
    })
    return POSTS_TMPL.substitute(ctx)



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
    (ROOT / "posts.html").write_text(render_posts_page(posts, cfg), encoding="utf-8")

    print("已生成 %d 篇文章 → index.html / posts.html" % len(posts))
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
