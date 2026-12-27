# PureChat

不串提示词的 Windows AI 聊天客户端。只发送你自己写的系统提示词（可为空），绝无隐藏注入；会话之间完全隔离。

![Version](https://img.shields.io/badge/version-1.1.0-2563EB) ![Platform](https://img.shields.io/badge/platform-Windows%20x64-0F172A)

## 下载与安装

前往 [GitHub Releases](https://github.com/plxlaaa/purechat/releases/latest) 下载 `PureChat-Setup-x.y.z.exe` 运行安装（NSIS 安装器，可自选安装目录）。

- **已安装 v1.0.0 的用户**：可直接覆盖安装，或在应用内进入 **设置 → 应用更新 → 检查更新** 一键升级；会话与加密保存的 API Key 都会保留。
- 首次运行若出现 Windows SmartScreen 提示，点击 **更多信息 → 仍要运行** 即可（安装包未购买商业代码签名证书）。

## 核心特性

- **纯净承诺**：不注入任何隐藏 System 提示词；未设置 System 时 `messages` 只有用户/助手对话，参数默认不发送（使用模型默认）
- **请求检查器（v1.1.0 新增）**：
  - **实时预览**：边打字边核对将要发送的完整 JSON 请求体，即时显示 `0 条 System 提示词 / 无任何隐藏注入`
  - **上次实发**：展示实际发出的最后一份请求载荷（auto 回退时展示真实命中的格式），绝不把预览冒充实发
  - 支持切换预览 Chat Completions / Responses API；API Key 仅经请求头携带，绝不出现在预览 JSON 中
- **多中转站**：应用内自行配置 Base URL / API Key / 模型列表，支持 `Chat Completions` 与 `Responses API`，`auto` 模式在 404/405 时自动回退
- **会话隔离与管理**：会话历史只来自当前会话文件；支持流式输出、思考过程折叠、重新生成、导出 Markdown / JSON、侧边栏搜索
- **每会话独立设置**：system prompt、temperature、max tokens、top_p（留空 = 不发送）
- **安全存储**：密钥经 Windows DPAPI（`safeStorage`）加密保存在本机，会话仅保存在本机
- **应用内更新**：`electron-updater` + GitHub Releases，支持检查 / 下载 / 重启安装全流程，默认更新源 `https://github.com/plxlaaa/purechat`

## 设计与 UI（v1.1.0 重构）

- **设计工作流**：采用 GitHub 热门 AI UI Skill [`ui-ux-pro-max`](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) 进行设计系统选型与规范生成（设计文档见 `design-system/purechat/MASTER.md`）
- **视觉风格**：**Swiss Minimal（瑞士极简）** —— 单蓝色强调色（浅色 `#2563EB` / 深色 `#60A5FA`）、WCAG AA 对比度、无花哨紫粉渐变、清晰网格层级，支持浅色 / 深色模式
- **UI 组件库**：`lucian-uxui-prompt` 交互组件（`PromptBox`、`CopyButton`、`ThemeToggle`、`ThinkingShimmer`、`EmptyState` 微交互）+ [shadcn/ui](https://ui.shadcn.com)（Radix UI 原语）+ Tailwind CSS v4 + Lucide Icons
- **离线字体**：内置 `@fontsource-variable/inter`、`noto-sans-sc`、`jetbrains-mono`，断网也有完整一致的字体与字重表现
- **快捷键**：`Ctrl+N` 新会话 · `Ctrl+K` 搜索会话 · `Ctrl+B` 折叠/展开侧边栏 · `Ctrl+J` 开关请求检查器 · `Ctrl+,` 设置 · `/` 聚焦输入框

## 本地开发

```sh
npm install
npm run dev      # 开发模式
npm test         # 单元测试（含纯净性、buildPreview 一致性、Inspector 组件测试）
```

## 构建 Windows 安装器（在 Linux 上）

需要 wine 与 xvfb（本仓库附带 `Dockerfile.ci`）：

```sh
npm run dist:win   # 产物在 release/：PureChat-Setup-x.y.z.exe + latest.yml + .blockmap
```

## 发布更新

1. 提升 `package.json` 版本号，执行 `npm run dist:win`
2. 执行 `GH_TOKEN=<token> ./scripts/release.sh <version>` 创建 GitHub Release 并上传三个产物
3. 用户端应用内检查更新即可收到

## 致谢

- [lucian-uxui-prompt](https://github.com/Seokwoooo/lucian-uxui-prompt)（MIT © 2026 Seokwoooo）— 交互组件移植
- [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) — UI 设计系统与规范工作流
- [shadcn/ui](https://ui.shadcn.com)（MIT）— UI 组件基础
- [Radix UI](https://www.radix-ui.com/)（MIT）、[Tailwind CSS](https://tailwindcss.com/)（MIT）、[Lucide](https://lucide.dev/)（ISC）

## License

MIT © plxl
