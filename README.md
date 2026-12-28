# 经典诵读

一个移动端优先的静态阅读器：从书库选择古籍，再阅读原文、注音、朗读和白话解释。

## 项目边界

本仓库是阅读端。内容制作、注音校正、发音规则、腾讯 TTS 与 Publication Bundle 导出由独立项目 AncientMedicalTTS 负责。Reader 只读取并播放已经出版的 Bundle；它不会读取制作端数据库、调用 TTS 或保存密钥。

## 使用

```bash
pnpm install
pnpm dev
pnpm test
pnpm build
```

书库由 `public/books/catalog.json` 管理，目前包含 `huangdi-neijing-selected-v01`（《黄帝内经精选》）、`daodejing-v01`（《道德经》）、`xiaoyaoyou-v01`（《庄子内篇》）和 `qianziwen-v01`（《千字文》）。每本书的内容包放在 `public/books/<book-root>/`，内容路径必须保持相对路径，且不能使用 `..`。默认内容包仍可通过 `VITE_CONTENT_BASE_URL` 指向外部 CDN，例如 `https://content.example.com/huangdi-neijing-selected-v01/`。

## Publication Bundle v1

支持 `format: ancient-medical-publication-bundle` 和 `format_version: 1.0`。加载顺序为 `manifest.json → book.json → chapters/*.json → audio/*.mp3`。UI 先通过 `bundleLoader` 获取原始 JSON，再由 `bundleAdapter` 转成 Reader Domain Model，界面组件不会直接依赖原始 Bundle 字段。

当前正式书库包含《黄帝内经精选》6 篇、《道德经》81 章、《庄子内篇》6 篇和《千字文》125 章。阅读进度按书籍分别保存。

《千字文》图画版每章一句八字，配一幅插图和默认展开的白话。点图或原文可以重听。目录按需加载小图，正文提前加载下一幅图。插图不参加首次安装时的全量预缓存。

图画版在 `book.json` 设置 `chapter_unit` 为 `segment`。保留原来的 16 个录音分组文件，阅读器将每个分组里的句子依次映射成独立章节，避免打开书就发起 125 个内容请求。每句的 `start_ms` 和 `end_ms` 相对于分组起点，边界取相邻句之间的停顿中点。逐字时间相对于本句。每组首句沿用原链接，`legacy_segment_id` 用于找回旧版书签。每句的 `illustration` 包含小标题、图片描述以及相对于书籍目录的正文图片和缩略图路径。

《道德经》和《千字文》使用整本录音。每章的 `audio.offset_ms` 标记在录音中的起点，章内段落和逐字时间仍相对本章和本段计时。开启“自动播放下一章”后，录音连续播放，阅读页随进度换章。

## PWA 与部署

应用使用 `vite-plugin-pwa` 缓存 App Shell 和 Book/Chapter JSON；MP3 不会被全量预缓存，按需使用浏览器原生 `HTMLAudioElement` 加载。部署为任意静态站点即可。若阅读器与音频 CDN 跨域，CDN 必须为音频与 JSON 配置正确的 CORS 响应头。

## 手机阅读字体

书架题字与封签使用 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng)，篇名和原文使用 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)。随站提供的 WOFF2 文件只收录当前书库所用的字形。字体许可证见 `public/fonts/`，日常编译不依赖 Python，也不会向第三方字体服务器请求资源。

增加书籍或调整书名后，可用上述两个目录中的原始字体重新生成字形子集。

```sh
uv run --with 'fonttools[woff]' scripts/subset-reader-fonts.py 'NotoSerifSC[wght].ttf' MaShanZheng-Regular.ttf
```
