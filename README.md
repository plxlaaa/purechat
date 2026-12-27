# PureChat

不串提示词的 Windows AI 聊天客户端。只发送你自己写的系统提示词（可为空），绝无隐藏注入；会话之间完全隔离。

## 特性

- **纯净承诺**：请求检查器可随时核验实际发送的完整请求体；单元测试断言零隐藏提示词
- **多中转站**：应用内配置 Base URL / API Key / 模型列表，支持 Chat Completions 与 Responses API 自动探测
- **会话管理**：多会话、流式输出、思考过程折叠、重新生成、导出 Markdown / JSON
- **每会话独立设置**：system prompt、temperature、max tokens、top_p（留空 = 不发送）
- **安全存储**：密钥经 Windows DPAPI 加密存于本机，会话仅存本机
- **应用内更新**：electron-updater + GitHub Releases，检查 / 下载 / 重启安装全流程
- **UI**：React + Tailwind CSS + shadcn/ui，移植 lucian-uxui-prompt 的昼夜主题开关、思考微光、提示词输入框、纸飞机发送等交互组件

## 开发

```sh
npm install
npm run dev      # 开发模式
npm test         # 单元测试（含纯净性断言）
```

## 构建 Windows 安装器（在 Linux 上）

需要 wine（NSIS 卸载器提取步骤）：

```sh
npm run dist:win   # 产物在 release/：PureChat-Setup-x.y.z.exe + latest.yml + .blockmap
```

本仓库附带 `Dockerfile.ci`（基于 ai-sandbox 镜像 + wine + xvfb），服务器上的完整构建环境。

## 发布更新

1. 提升 `package.json` 版本号，`npm run dist:win`
2. 创建 GitHub Release（tag `vX.Y.Z`），上传 `PureChat-Setup-X.Y.Z.exe`、`.blockmap`、`latest.yml`
3. 用户端应用内检查更新即可收到

## 致谢

- [lucian-uxui-prompt](https://github.com/Seokwoooo/lucian-uxui-prompt)（MIT © 2026 Seokwoooo）— 交互组件移植
- [shadcn/ui](https://ui.shadcn.com)（MIT）— UI 组件基础

## License

MIT © plxl
