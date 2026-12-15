# 01 项目概览与技术栈

## 产品定位

SilkLetter（中文名"锦书AI"，原名书童/Pagekin，更早为 AI Novel Writer）是本地优先（local-first）的桌面小说创作工作台，GPL-3.0，支持 Windows x64、macOS Apple Silicon（arm64）与 Intel（x64）。应用本身不提供或托管模型，作者自行接入模型服务。

- 工作链路：书房 → 设定 → 架构 → 蓝图 → 正文 → 审稿 → 修稿 → 定稿 → 导出。批量写作单次最多 10 章，总章节数无硬限制。
- 能力范围：作品库、设定与世界构建、章节蓝图、单章生成与 AI 审稿、差异修稿、定稿提交、剧情树、叙事线索、知识库、版本历史、Markdown/纯文本导出、本地与 WebDAV 备份、参考小说拆解与模仿、续写与改写。
- 数据归属：作品存放在作者自己的书籍目录与本地 SQLite；模型配置与 API Key 存在应用数据目录，不随作品迁移。详见 [05 领域模型](05-domain-model-and-workflow.md) 与 [04 数据层](04-data-layer-and-migrations.md)。
- 正式版本源：GitHub 最新正式 Release。产品细节以中英文 README 为准，本文不复述。

## 版本与环境基线

| 项 | 值 | 来源 |
| --- | --- | --- |
| 包名 / 版本 | `ai-novel-writer` / `1.5.5` | `package.json` |
| Node | `>=22.15.0` | `package.json` `engines` |
| pnpm | `11.11.0`（`packageManager` 钉死） | `package.json` |
| 主进程入口 | `dist-electron/main.js` | `package.json` `main` |
| TypeScript | `^6.0.2`，strict + `noUnusedLocals` + `noUnusedParameters` | `package.json`、`tsconfig.json` |
| 构建 | Vite `^8.2.4` + `vite-plugin-electron/simple` | `vite.config.ts` |
| UI | React `^19.2.5` + Zustand `^5` + Tailwind `^4.2` | `package.json` |
| 数据 | better-sqlite3 `^13` + LanceDB `0.22.3` | `package.json` |
| 测试 | Vitest `^4.1.10` + Playwright | `package.json` |

> 环境要求来自 `docs/local-dev-ops-manual.zh.md`：Node ≥ 22.15.0、pnpm 11.x、clang（仅 macOS 打包需要）。LanceDB 平台二进制是可选依赖，向量库报错时先确认对应平台包已安装。

## 依赖策略（`pnpm-workspace.yaml`）

- `allowBuilds`：`better-sqlite3: false`（靠 13.x 预编译包），`electron / esbuild / electron-winstaller / lancedb-win32-x64-msvc: true`。
- `overrides` 集中修补传递依赖（babel core、js-yaml、tar、ws 等）。升级依赖时须核对这里是否已有对应 pin，不要另起一份。

## 技术与运行时地图

- **渲染进程**：`src/`，React + Zustand，`file://` 加载（`vite.config.ts` 设 `base: './'`）。开发端口固定 `127.0.0.1:5180`。
- **主进程**：`electron/main.ts`，Vite 多入口构建，输出 CommonJS 以加载 native 模块；`better-sqlite3`、`@lancedb/lancedb`、`yauzl` 列为 external。
- **worker**：`electron/services/portable-export-worker.ts` 与 `electron/services/project-sqlite-worker.ts` 各自独立入口，worker 只能按文件路径加载，不能并入 main。
- **preload**：`electron/preload.ts`，通过 `contextBridge` 暴露 `window.aiNovelAPI`，接口类型见 `src/shared/desktop-api.ts`。
- **版本注入**：构建时由 `vite.config.ts` 把 `package.json` 版本注入全局常量 `__APP_VERSION__`，UI 不硬编码版本号。

## 模型接入面

- 协议（`src/shared/model-protocols.ts`）：`openai`、`openai-responses`、`gemini`、`anthropic` 四种；provider 名（deepseek / ollama / xai 等）是预设，映射到上述协议族。
- 能力/推理：上下文窗口由 provider 侧解析，不做 token 预检（ADR-0023、0027、0028）；推理强度是创作策略之外的独立概念（见 `docs/product-domain.md`）。
- 写作 Skill：仅装 prompt 文本，绑定 planning / drafting / review / refinement 四阶段之一（`src/shared/writing-skills.ts`），不安装脚本或工具。

## 权威来源

- 根目录 `llms.txt`：产品速览（AI 可读）。
- `docs/README.md`：文档导航与权威层级。
- `docs/product-domain.md`：稳定领域词汇。
- `docs/local-dev-ops-manual.zh.md`：本地开发、数据层排查与安装包制作。
