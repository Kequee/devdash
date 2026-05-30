# DevDash

一个基于 **Electron + Vue 3** 的桌面工具平台，支持快捷键唤起、插件热插拔、系统托盘常驻。采用 C++ 原生模块加速性能。

## 快速开始

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 构建生产版本
npm run build
```

## 功能特性

- **全局快捷键**：`Alt+Space` 唤起/隐藏窗口
- **系统托盘**：后台常驻，右键菜单
- **插件热插拔**：无需重启，动态加载/卸载插件
- **配置持久化**：快捷键、开机自启等设置自动保存
- **C++ 原生加速**：插件扫描、配置读写由 native 模块加速

## 内置插件

| 插件 | 类型 | 说明 |
| ---- | ---- | ---- |
| tool-base64 | tool | Base64 编码/解码 |
| tool-ImageSmaller | tool | 图片压缩 |
| tool-MineSweeper | tool | 扫雷游戏 |
| tool-g | tool | 谷歌搜索 |
| tool-photoinfo | tool | 图片信息查看 |
| tool-stampextr | tool | 印章提取 |
| widget-clock | widget | 桌面时钟 |
| theme-violet | theme | 紫色主题 |
| service-clipboard | service | 剪贴板服务 |
| ext-calc | external | 计算器 |

## 插件开发

在 `plugins/` 目录下创建插件文件夹，添加 `manifest.json`：

```json
{
  "id": "tool.my.plugin",
  "name": "我的工具",
  "description": "工具的简短描述",
  "type": "tool",
  "icon": "icon.png",
  "main": "index.html"
}
```

| 字段 | 必填 | 说明 |
| ---- | ---- | ---- |
| `id` | ✅ | 全局唯一标识 |
| `name` | ✅ | 显示名称 |
| `description` | ⚡ | 简短描述，显示在插件详情中 |
| `type` | ✅ | `tool`(内置) / `widget`(小组件) / `theme`(主题) / `service`(后台服务) / `external`(外部程序) |
| `icon` | ✅ | 图标文件名 |
| `main` | ✅ | type=tool/widget 时填写入口 HTML；type=external 时填写程序路径 |
| `version` | ⚡ | 版本号 |
| `author` | ⚡ | 作者信息 |

## 技术栈

| 技术 | 版本 | 用途 |
| ---- | ---- | ---- |
| Electron | 39 | 桌面应用框架 |
| Vue | 3.5 | 前端框架 |
| Vite | 7 | 构建工具 |
| electron-vite | 5 | Electron + Vite 集成 |
| node-addon-api | 8 | C++ 原生模块接口 |

## 架构概览

```
devdash/
├── src/
│   ├── main/           # Electron 主进程
│   ├── preload/        # Context bridge
│   ├── renderer/       # Vue 3 渲染进程
│   └── native/          # C++ 原生模块 (workspace)
│       ├── core/        # C++ 实现 (config_io, plugin_scanner, ...)
│       └── include/     # 头文件
├── plugins/            # 插件目录
└── resources/           # 应用资源
```

## 项目结构

```
DevDash 2.0 架构 (参考 QQNT 风格)
┌─────────────────────────────────────────────────────────────┐
│  Vue 3 Renderer (渲染进程)                                  │
├─────────────────────────────────────────────────────────────┤
│  Preload (contextBridge)                                    │
├─────────────────────────────────────────────────────────────┤
│  Electron Main Process (协调层)                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ConfigManager│  │ PluginMgr   │  │  TrayMgr    │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│         │                │                  │               │
│         ▼                ▼                  ▼               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │           C++ Native Core (devdash_core)            │    │
│  │  config_io │ plugin_scanner │ icon_extractor │ zip  │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

## C++ 原生模块

项目集成了 C++ 原生模块用于性能关键操作，位于 `src/native/`：

```bash
# 构建 C++ 模块
cd src/native && npm install && npm run build
```

| 模块 | 用途 |
| ---- | ---- |
| config_io | 配置文件的 mmap 内存映射读写 |
| plugin_scanner | 多线程并行插件扫描 |
| icon_extractor | 并行图标提取 |
| zip_handler | .devdash 包解压 |

## 快捷键

| 按键 | 动作 |
| ---- | ---- |
| `Alt+Space` | 唤起/隐藏主窗口 |
| `Esc` | 返回主界面 |

## 构建发布

```bash
# Windows
npm run build:win

# macOS
npm run build:mac

# Linux
npm run build:linux
```

## License

MIT
