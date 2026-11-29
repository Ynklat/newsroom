# AGENTS.md — 给 AI 助手的工作约定

## 最重要的规则：先预览，确认后再提交

在这个仓库里做任何用户可见的改动（文字、样式、布局、文章页面等）时，都必须按以下顺序：

1. **先在本地预览**
   - 运行 `python3 site.py build` 生成页面
   - 运行 `python3 site.py serve`（默认 <http://localhost:8000/>）查看效果
2. **把预览给用户看**
   - 提供桌面端和手机端的截图；涉及配色时同时给浅色和深色
   - 也可以用浏览器打开本地预览并截图
3. **等待用户明确确认**
   - 只有用户说“可以”“没问题”“发布吧”之类的话，才能进入下一步
4. **确认后才提交 / 发布**
   - `git commit`、`git push`，以及通过 GitHub 网页上传文件，都算“提交”
   - 未经确认，不要提交、不要推送、不要上传到线上仓库

如果改动只是纯逻辑或文档、没有可见效果，也要先把 diff 或文件内容给用户确认。

## 项目速览

- 零依赖静态博客：文章在 `posts/*.md`，由 `site.py` 生成根目录的 `index.html`、`posts.html` 和文章页。
- 不要手改自动生成的文件（`index.html`、`posts.html`、`20xx-xx-xx-*.html`）；改模板请改 `site.py`。
- 样式按需拆分在 `assets/css/`（`base.css`、`articles.css`、`home-toys.css`、`theme-dark.css`），交互拆分在 `assets/js/`（`core.js`、`i18n.js`、`lang-morph.js` 懒加载、`posts-search.js`、`stickmen-fx.js`、`stickmen-game.js`）。
- 不要在仓库里提交 `README.md`：GitHub 会把它渲染在仓库首页。README 只保留在本地，已加入 `.gitignore`；需要文档时写进 `AGENTS.md` 或单独命名的文件。
- 线上地址：<https://ynklat.github.io/newsroom/>（GitHub Pages，`main` 分支根目录）。
- 本机已配置 SSH 推送（`~/.ssh/id_ed25519`，走 `ssh.github.com:443`；remote 为 `git@github.com:Ynklat/newsroom.git`），直接 `git push` 即可，不需要浏览器上传。仍需遵守“先确认再提交”。
