# PureChat

开放式本机 AI Agent Harness（Windows x64）。默认 Agent 模式可以读取项目、搜索内容、写入文件并运行命令；也可以随时切换为无内置提示词、无工具的纯净对话。

![Version](https://img.shields.io/badge/version-1.3.0-212121) ![Platform](https://img.shields.io/badge/platform-Windows%20x64-5D5D5D)

## 下载与安装

前往 [GitHub Releases](https://github.com/plxlaaa/purechat/releases/latest) 下载 `PureChat-Setup-x.y.z.exe` 运行安装（NSIS 安装器，可自选安装目录）。

- 已安装旧版可直接覆盖安装，或进入 **设置 → 应用更新 → 检查更新** 应用内升级；会话、模式、工作目录与加密保存的 API Key 都会保留。
- 首次运行若出现 Windows SmartScreen 提示，点击 **更多信息 → 仍要运行**（安装包未购买商业代码签名证书）。

## Harness 模式

### Agent（新会话默认）

Agent 使用原生 function calling 执行“模型 → 工具 → 工具结果 → 模型”的多轮循环，单轮任务最多 12 次模型请求。支持 Chat Completions 与 Responses API 的流式工具调用；所选模型及中转站必须支持工具调用。

内置 5 个基础工具：

| 工具 | 作用 | 默认执行策略 |
| --- | --- | --- |
| `list_dir` | 浏览目录结构 | 自动，只读 |
| `read_file` | 按行读取 UTF-8 文本 | 自动，只读 |
| `search_files` | 搜索文件名和文本内容 | 自动，只读 |
| `write_file` | 创建或完整覆盖文本文件 | 每次弹窗批准 |
| `run_command` | 在本机工作目录运行命令 | 每次展示完整命令并批准 |

- 默认工作目录为 **文档 / PureChat Workspace**，可在顶栏模式菜单或偏好设置中更改；每个会话也可有自己的工作目录。
- 文件工具同时进行词法路径与 realpath 检查，阻止 `../` 和已有符号链接逃逸工作目录。
- 命令在 Windows 上使用 PowerShell，默认 60 秒超时，可调整至最多 120 秒。命令能力不限于文件工具的路径沙箱，因此必须核对后再批准。
- 拒绝工具不会执行操作，拒绝结果会交还模型；停止生成会终止等待审批与当前命令。
- 工具参数、状态与结果以可展开卡片显示在回答中，并随会话本地保存。

### 纯净对话

保持原有行为：不添加内置 System、不携带工具，只发送用户填写的 System（可为空）和当前会话的可见历史。旧版本会话没有 `mode` 字段，升级后仍按纯净对话处理。

## 透明与安全

- **请求检查器**：实时预览与上次实发 JSON；Agent 的内置 harness 指令、用户追加指令和工具定义都完整可见，API Key 不出现在预览中。
- **会话隔离**：不同会话不互带上下文。Agent 当前任务内部的工具 transcript 用于多轮调用；后续新用户轮次以可见对话历史为基础。
- **多中转站**：应用内配置 Base URL / API Key / 模型列表，`auto` 在 404/405 时从 Chat Completions 回退 Responses。
- **本地存储**：密钥经 Windows DPAPI（Electron `safeStorage`）加密，会话与配置仅保存在本机。
- **应用内更新**：`electron-updater` + GitHub Releases，更新源为 `https://github.com/plxlaaa/purechat`。

## 界面与操作

- 顶栏切换 Agent / 纯净对话、选择模型与工作目录；Agent 空态提供项目理解、编码、文件处理和测试建议。
- 会话分组、置顶、重命名、导出 Markdown / JSON、删除、全文搜索；支持后台流式生成、编辑重发、重新生成、朗读与附件。
- 快捷键：`Ctrl+N` 新会话 · `Ctrl+K` 搜索 · `Ctrl+B` 侧栏 · `Ctrl+J` 请求检查器 · `Ctrl+,` 设置 · `/` 聚焦输入框。
- UI 使用 Lucian 微交互、shadcn/ui（Radix）、Tailwind CSS v4 与 Lucide，内置离线中英文字体；设计经 `ui-ux-pro-max` 与 `unslop` 技能校验。

## 开发与验证

```sh
npm install
npm run dev
npx tsc --noEmit -p tsconfig.node.json
npx tsc --noEmit -p tsconfig.web.json
npm test
npm run build
```

测试覆盖纯净请求兼容、两种 API 的工具调用流解析、工具 transcript 转换、路径边界、真实命令执行、拒绝审批与多轮 Agent loop。发布前还会通过本机模拟中转站在 Electron 中执行“读取目录 → 请求写入 → UI 批准 → 文件落盘 → 最终回答”的端到端测试。

## 构建与发布

Linux 构建 Windows 安装器需要 Wine 与 Xvfb（仓库附带 `Dockerfile.ci`）：

```sh
npm run dist:win
GH_TOKEN=<token> ./scripts/release.sh <version>
```

产物位于 `release/`：安装器、`.blockmap` 与 `latest.yml`。

## 致谢

- [lucian-uxui-prompt](https://github.com/Seokwoooo/lucian-uxui-prompt)（MIT）— 交互组件
- [shadcn/ui](https://ui.shadcn.com)、[Radix UI](https://www.radix-ui.com/)（MIT）
- [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) — UI 设计工作流
- [unslop](https://github.com/heydamir/unslop) © Damir Sokolovsky，依据 CC BY 4.0 使用

## License

MIT © plxl
