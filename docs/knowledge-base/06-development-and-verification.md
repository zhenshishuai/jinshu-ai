# 06 开发与验证手册

> 操作细节以 `docs/local-dev-ops-manual.zh.md` 与 `package.json` 为准。本文汇总命令与必须遵守的验证纪律。

## 常用命令（`package.json` scripts）

| 命令 | 作用 |
| --- | --- |
| `pnpm install` | 安装依赖（含 Electron；pnpm 10+ 不自动装平台二进制） |
| `pnpm dev` | 先编译安全文件层，再启动 Vite + Electron（自动拉起应用） |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint（ts/tsx/mjs，零警告） + 颜色字面量检查 + 测试确定性检查 |
| `pnpm test` | 全量 Vitest（默认配置） |
| `pnpm test:browser` | 浏览器组件测试（Playwright Chromium） |
| `pnpm test:guards` | 护栏测试（结构/来源契约） |
| `pnpm check:i18n` | i18n 覆盖率检查 |
| `pnpm build` | tsc + vite build，不打包安装器 |
| `pnpm clean:build` | 清理构建输出 |

> `vite.config.ts` 的 `server.port = 5180`、`strictPort: true`；dev 时 `docs/**` 被 watch 忽略，改文档不会触发重载。

## 四套 Vitest 配置

| 配置 | 范围 | 关键点 |
| --- | --- | --- |
| `vite.config.ts`（`test` 段） | 默认单测 | setup 固定 locale 与 Buffer 比较；`globalSetup` 编译 Windows 安全文件层；用例/钩子超时 60s；排除 `.worktrees`、`.pnpm-store`、`.workbuddy`、`.runtime`、`plugins`、`docs/plans` 等 |
| `vitest.browser.config.ts` | `src/**/*.browser.tsx` | Playwright chromium headless；浏览器 locale 固定 `zh-CN`（`AI_NOVEL_VITEST_LOCALE=en-US` 可复现英文 CI）；端口由系统分配，避免固定端口冲突 |
| `vitest.guards.config.ts` | `test/guards.ts` 列出的护栏用例 | 复用主配置，只跑结构/来源约束 |
| `vitest.settings-browser.config.ts` | 设置页浏览器用例 | 按需查阅配置 |

**测试纪律**：

1. 修逻辑缺陷先在 `__tests__/` 写复现用例锁住行为，再改实现。
2. 列仓库源码必须用 `test/helpers/repo-source-files.ts` 的 `repoSourceFiles()`；列临时目录必须用 `test/helpers/temporary-directory.ts` 的 `listTemporaryDirectory()`。ESLint 禁止测试内直接用 `readdir/glob` 等遍历原语，基线见 `test/directory-listing-baseline.json`。
3. 测试不得依赖运行器系统语言或随机端口（见 `test/setup-locale.ts`、浏览器配置注释）。
4. 纯文档改动不重跑产品实验；达到工作包出口即推进（见 `docs/agents/delivery.md`）。

## Lint 护栏（`.eslintrc.cjs`）

这些不是风格偏好，是硬约束：

- **空 catch 禁止**：空 `catch {}` 会吞掉失败。要么让错误上抛，要么用 `src/shared/ignore-failure.ts` 的 `ignoreFailure`（脚本用 `scripts/lib/ignore-failure.mjs`）记一行日志。规则对 `EMPTY_CATCH_FREE_FILES` 与脚本清单强制。
- **LanceDB 唯一入口**：除 `electron/lance-database.ts` 外禁止 import / require `@lancedb/lancedb`（见 [04](04-data-layer-and-migrations.md)）。
- **颜色字面量禁止**（`scripts/check-color-literals.mjs`）：`src/components/`、`src/styles/paper-ink/` 内不得写 `#hex` / `rgb()` / `hsl()`，统一用 `src/styles/paper-ink/tokens.css` 的设计令牌（测试文件与 token 文件本身豁免）。
- **react-refresh**：`only-export-components` 为 warn，`allowConstantExport: true`。
- ESLint 忽略 `docs`、`plugins`、`dist`、`dist-electron`、`build`；`.release` 例外纳入。

## 调试手法

| 场景 | 做法 |
| --- | --- |
| 界面 | DevTools（`Cmd+Option+I`）、React DevTools、Zustand store 观察 |
| 主进程断点 | `ELECTRON_ENABLE_INSPECT=1 pnpm dev`，VS Code attach 端口 5858，在 repositories/services 下断点 |
| 数据 | 只读 `sqlite3 file:...?immutable=1`；查 `llm_calls` 看模型实际返回；对照 `.ai-novel/prompts/` |
| 单文件测试 | `pnpm vitest run electron/repositories/__tests__/character-repository.test.ts` |
| 向量库 | 确认平台二进制安装 + `.ai-novel/lancedb/` 状态 |

## 改源码的落点速查（沿用 `docs/local-dev-ops-manual.zh.md` 第八节）

1. 生成质量（提示词、合并策略）→ 主进程 `electron/services/`。
2. 界面功能 → 渲染 `src/`（stores + services + components 三层联动）。
3. 数据结构 → `electron/migrations/` 新增迁移，不动历史迁移。
4. 提示词微调 → 优先改书籍项目 `.ai-novel/prompts/` 运行时副本，无需改源码。
5. 提交规范与任务分流 → `docs/agents/`；架构决定 → `docs/adr/`。

## 调试纪律（来自 `docs/agents/delivery.md`）

先复现、核验代码 / driver / ABI / profile / 输入，再定位首个错误边界，提出一个可验证假设并最小修复。不循环加 `sleep`、不同时改多层、不把测试夹具失败当产品缺陷。两轮同根因失败升级为有界根因审计，只审当前失败链并确定唯一下一步。
