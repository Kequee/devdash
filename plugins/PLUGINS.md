# DevDash 插件清单

> 本清单依据 [`PLUGIN_DEVELOPMENT_GUIDE.md`](./PLUGIN_DEVELOPMENT_GUIDE.md) 维护，用于集中记录 `plugins/` 目录下当前已有插件。

## 插件统计

| 类型 | 数量 |
| --- | ---: |
| `tool` | 13 |
| `widget` | 1 |
| `theme` | 1 |
| `external` | 1 |
| `service` | 0 |
| **合计** | **16** |

## 🛠️ Tool 工具插件

> 运行在主界面右侧 iframe 中的交互工具，支持原生 HTML/CSS/JS、前端框架静态打包或 WebAssembly 等技术栈。

### JSON 工具

- **目录**：`tool-base64`
- **ID**：`tool.test.json`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：无
- **功能**：提供 Base64 编码、解码、复制和清空操作。
- **备注**：`manifest.json` 名称为 JSON 工具，但页面标题和功能表现为 Base64 插件，后续可考虑统一命名。

---

### 加密解密工具

- **目录**：`tool-crypto`
- **ID**：`tool.devdash.crypto`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：CDN `crypto-js@4.1.1`
- **功能**：提供 Hash 计算、对称加密和非对称加密等可视化加解密能力。
- **备注**：依赖在线 CDN，离线环境下相关加密能力可能不可用。

---

### 多边形图形工具

- **目录**：`tool-g`
- **ID**：`polygon-graph-tool`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：无
- **功能**：输入多个多边形顶点，显示填充、平移变换、计算重心及重心距离，并对重叠区域自动变色。
- **备注**：适合作为几何可视化和调试类工具维护。

---

### JSON 格式化与校验

- **目录**：`tool-json-formatter`
- **ID**：`tool.json-formatter`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：无
- **功能**：支持 JSON 格式化、美化、压缩、校验，以及转换为 TypeScript Interface。
- **备注**：页面中包含示例或元信息链接文本，不影响离线运行。

---

### JWT 解析器

- **目录**：`tool-jwt-decoder`
- **ID**：`tool.devdash.jwt-decoder`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：无
- **功能**：快速解析 JWT Token，并展示 Header、Payload、签名等信息。
- **备注**：用于解析和展示，不应默认视为服务端签名可信验证。

---

### Markdown 速记板

- **目录**：`tool-markdown-pad`
- **ID**：`tool.markdown-pad`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：CDN `marked`、`html2canvas@1.4.1`、`jspdf@2.5.1`
- **功能**：双栏 Markdown 编辑与实时预览，支持复制 Markdown/HTML，以及导出 PDF 和长图。
- **备注**：导出能力依赖在线 CDN，离线环境下需要本地化依赖。

---

### 密码生成器

- **目录**：`tool-password-gen`
- **ID**：`tool.password-generator`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：无
- **功能**：生成高强度随机密码，支持自定义长度和字符类型。
- **备注**：建议优先使用浏览器安全随机源生成密码。

---

### 照片信息提取器

- **目录**：`tool-photoinfo`
- **ID**：`photo-info-extractor`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：CDN `exifr@7.1.3`
- **功能**：提取照片分辨率、宽高比、文件大小、EXIF、GPS 等元数据，并支持手动添加图片描述。
- **备注**：EXIF/GPS 解析依赖在线 CDN，离线环境下需要本地化依赖。

---

### 番茄钟

- **目录**：`tool-pomodoro`
- **ID**：`tool.pomodoro`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：内联 SVG/data URL 图标和页面内音频逻辑
- **功能**：极简番茄工作法计时器，支持 25 分钟工作、5 分钟休息和轻柔白噪音背景音。
- **备注**：如后续增加通知提醒，可对接主程序 preload 通知接口。

---

### 正则表达式测试器

- **目录**：`tool-regex-tester`
- **ID**：`tool.regex-tester`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：无
- **功能**：正则表达式可视化测试，支持实时高亮匹配结果、替换、flags 和常用示例。
- **备注**：适合补充常用正则库或保存常用表达式功能。

---

### 文本对比工具

- **目录**：`tool-text-diff`
- **ID**：`tool.text-diff`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：无
- **功能**：左右两侧粘贴代码或文本，自动高亮增、删、改的行，提供类似 VSCode 的 diff 视图。
- **备注**：后续可扩展字符级 diff 或忽略空白选项。

---

### 时间戳与时区转换器

- **目录**：`tool-timestamp`
- **ID**：`tool.timestamp`
- **入口**：`index.html`
- **构建方式**：前端框架静态打包
- **依赖/资源**：CDN `vue@3/dist/vue.global.prod.js`
- **功能**：支持毫秒/秒级时间戳互转、特定时区时间查看、常用时间快捷复制和时间差计算。
- **备注**：依赖在线 Vue CDN，离线环境下需要本地化 Vue 运行文件。

---

### URL 参数解析器

- **目录**：`tool-url-parser`
- **ID**：`tool.devdash.url-parser`
- **入口**：`index.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：Google Fonts `JetBrains Mono`
- **功能**：支持 URL Encode/Decode，将 URL 参数拆解为表格，并可修改后重新生成 URL。
- **备注**：字体依赖在线资源，离线时会回退到本地可用字体。

## 📌 Widget 小组件

> 常驻或悬浮在界面中的轻量信息组件，通过 iframe 加载独立 HTML 入口。

### 实时时钟

- **目录**：`widget-clock`
- **ID**：`widget.clock`
- **入口**：`widget.html`
- **构建方式**：原生 HTML/CSS/JS
- **依赖/资源**：`widget.css`
- **功能**：显示当前时间的桌面小组件。
- **备注**：适合作为 widget 类型插件的基础参考。

## 🎨 Theme 主题插件

> 通过 CSS 覆盖主程序样式变量的外观插件，不需要 HTML 视图入口。

### 暗夜紫罗兰

- **目录**：`theme-violet`
- **ID**：`theme.violet`
- **入口**：`theme.css`
- **构建方式**：纯 CSS
- **依赖/资源**：无
- **功能**：提供暗紫色沉浸式界面主题。
- **备注**：主要通过 CSS Variables 覆盖主程序外观。

## 🔗 External 外部快捷方式

> 用于快速启动本地外部程序，由主进程根据 manifest 中的程序路径调用系统应用。

### 系统计算器

- **目录**：`ext-calc`
- **ID**：`ext.sys.calc`
- **入口**：`calc.exe`
- **构建方式**：外部程序调用
- **依赖/资源**：Windows `calc.exe`
- **功能**：快速启动 Windows 系统计算器。
- **备注**：仅适用于存在 `calc.exe` 的 Windows 环境。

## ⚙️ Service 后台服务

> 在后台无 UI 运行的脚本型插件，适合定时任务、系统状态轮询或全局监听等场景。

暂无。
