# 02 架构分层与目录职责

## 进程模型

| 进程 | 入口 | 职责 | 约束 |
| --- | --- | --- | --- |
| 渲染进程 | `src/main.tsx` / `src/App.tsx` | 界面、交互、Zustand 状态、工作流编排（仅编排，不落盘） | `file://` 加载；不直接访问 Node/native |
| 主进程 | `electron/main.ts` | IPC 提供、数据库、文件、模型调用、更新、安全文件层 | native 模块只在此侧加载 |
| preload | `electron/preload.ts` | 唯一跨进程桥梁，`contextBridge` 暴露 `aiNovelAPI` | 只做转发，不含业务逻辑 |
| worker | `electron/services/*-worker.ts` | 打包导出、SQLite 重活 | 独立入口，单独构建 |

跨进程只能通过 `aiNovelAPI.invoke / on / once / send` 与 IPC 通道，契约集中在 `src/shared/ipc-channels.ts`。详见 [03 IPC 契约](03-ipc-contract.md)。

## 渲染层 `src/` 分层

```
src/
├── components/        # UI 组件（pages / stage / editor / settings / ui / panels ...）
├── stores/            # Zustand store（project / draft / editor / workflow / llm ...）
├── services/          # 客户端服务与工作流编排
│   ├── workflows/     # 工作流与 commands/（generate-draft、review、finalize ...）
│   ├── prompts/       # 提示词模板与构建
│   ├── generation/    # 生成运行时句柄
│   └── agent/         # 写作 Skill 注册与 agent 生成
├── shared/            # 跨进程共享类型与纯函数（被 electron/ 反向引用）
├── i18n/              # 界面语言（zh-CN / en-US / ja-JP）
├── hooks/  lib/  utils/# 复用逻辑
├── styles/ tokens/    # 主题与 Paper & Ink 设计令牌
└── stories/           # Storybook（tsconfig 排除）
```

依赖方向：**components → stores → services → shared**。组件不直接调 IPC，经 service（`src/services/ipc-client.ts`）；service 依赖共享类型。`src/shared/` 被主进程反向 `import type`，因此其中文件应是纯类型或无副作用纯函数，不引入渲染专属 API。

## 主进程 `electron/` 分层

```
electron/
├── ipc-handlers.ts / ipc/handle.ts  # 通道注册与失败净化
├── controllers/    # 按领域分组的 IPC 控制器（project / db / chapter / llm / kb ...）
├── services/       # 业务与系统服务（generation / finalization / portable / update ...）
├── repositories/   # 数据访问层，better-sqlite3 同步 API
├── migrations/     # 迁移 lane：registry / runner / m00–m12
├── llm/            # provider 适配（openai / anthropic / gemini ...）
├── mcp/            # MCP 配置与 stdio 连接
├── security/       # 安全文件层（含 darwin-safe-file-system.m）
└── utils/          # 通用工具
```

依赖方向：**controller → service → repository**。跨层跳转（controller 直接操作 SQL）应避免；数据访问集中在 repository，主进程调试可直接下断点（同步 API，无异步干扰）。

## 目录职责速查

| 要改动的内容 | 落点 | 依据 |
| --- | --- | --- |
| 界面外观 / 交互 | `src/components/`、`src/styles/paper-ink/` | ADR-0048、ADR-0052 |
| 状态与页面行为 | `src/stores/`、`src/stores/navigation/` | ADR-0048 |
| 工作流 / 命令 | `src/services/workflows/`、`commands/` | ADR-0059 |
| 提示词文本 | 书籍项目 `.ai-novel/prompts/`，模板契约见 `src/services/prompts/` | ADR-0049 |
| 生成质量 / 合并策略 | `electron/services/`（main generation owner） | ADR-0028 |
| 数据结构 | `electron/migrations/` 新增迁移并登记 | ADR-0055；见 [04](04-data-layer-and-migrations.md) |
| IPC 通道 | `src/shared/ipc-channels.ts` + `electron/controllers/` + `electron/ipc-handlers.ts` | ADR-0043；见 [03](03-ipc-contract.md) |

## 边界与所有权

- **领域事实不可被派生视图覆盖**：角色图谱、剧情树、角色动态状态均为投影，源是结构化名单、定稿等作者事实。见 `docs/product-domain.md`、ADR-0007、0013、0014、0017。
- **模块所有权**：Program v3 共享类型（generation-contract、source-ref、character-identity、review-cycle、project-storage 等）由指定 owner 维护，中心接线由主集成者串行修改，详见 `docs/adr/0018-module-ownership.md`。改公共类型前先查该文件，避免越权。
- **原生 ABI 切换**在共享 worktree 串行；仅独立环境可并行运行（见 `docs/agents/delivery.md`）。
- **已弃用的渲染侧 Agent 面板**不再追加功能（ADR-0060）。
