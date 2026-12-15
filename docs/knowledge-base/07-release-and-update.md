# 07 发布与更新规则

## 三目标发布

平台与更新动作由 [ADR-0016](../adr/0016-three-target-release-and-platform-update-actions.md) 取代 ADR-0006 后的现行方案，精确资产、留存期与签名披露由 `.release/release-profile.json` 维护（本文不复制校验值清单）。

| 目标 | 架构 | 资格工作流 | 更新动作 |
| --- | --- | --- | --- |
| windows | x64 | `windows-cloud-build-test.yml` | 提醒 → 用户点下载 → 下载完成后用户选重启安装 |
| macos-arm64 | arm64 | `macos-arm64-cloud-build.yml` | 提醒并打开固定官方 Release 页，应用内不下载/替换 |
| macos-x64 | x64 | `macos-x64-cloud-build.yml` | 同 arm64 |

- 签名策略（`release-profile.json`）：三者均为 `allow-unsigned-with-disclosure` 且 `disclosureRequired: true`。实际状态：Windows 安装器未签名；macOS 为 ad-hoc 签名、未公证。分发需自行处理签名公证。
- 正式版本源：GitHub 最新正式 Release；`releaseChannel` 要求 `draft: false`、`prerelease: false`、`expectedLatest: true`。
- 资产命名：`ai-novel-writer-setup-{version}.exe`（Win）、`ai-novel-writer-mac-{arch}-{version}-installer.dmg`（mac，附 `.sha256`）。版本注入见 [01](01-project-overview.md)。
- 失败重试：`maxConsecutiveFailuresPerStage = 2`；哈希策略：二进制 `raw-sha256`，文本 `raw-plus-newline-canonical-sha256`。
- 安装包、更新元数据等大体积产物**不提交 Git / Git LFS**，只作为 GitHub Actions Artifact 保存，且不得自动创建或修改 Release（见 `docs/agents/issue-tracker.md`、ADR-0034）。

## 本地打包命令

| 目标 | 命令 |
| --- | --- |
| macOS Apple Silicon | `pnpm run build:mac:arm64:artifacts` |
| macOS Intel | `pnpm run build:mac:x64:artifacts` |
| Windows x64 | `pnpm run build:win:artifacts` |

链路：清理输出 → typecheck → clang 编译 `electron/security/darwin-safe-file-system.m`（仅 mac）→ vite 构建（渲染 + 主进程 + preload）→ 向量冒烟 → electron-builder 打包签名。

产物在 `release/<版本>/`：`mac/锦书AI.app` 为应用本体，`*-installer.dmg` 为安装包。仅重打包可用 `npx electron-builder --mac --x64 --publish never`。

> **权限提示**：DMG 阶段调用 `hdiutil`，受限沙盒环境可能报 `[safe-delete] broker denied delete` 或 `os error 2`，需换用具备完整磁盘权限的终端执行（见 `docs/local-dev-ops-manual.zh.md` 第六节）。

## 发布门禁与脚本（ADR-0033、0035）

- `require-release-gate.mjs`：要求发布门禁通过后才允许打包。
- `release-win-verify.mjs` / `release-win-launch-gate.mjs` / `verify-win-package.mjs` / `verify-win-update-artifacts.mjs` / `verify-github-update-release.mjs`：分别校验 Windows 发布、启动、包、更新资产与 GitHub 更新发布。
- `release-vector-smoke.ts` / `build-release-vector-smoke-runner.mjs`：真实 Electron 旅程与向量冒烟（ADR-0038）。
- 冒烟脚本：`smoke:win-app`、`smoke:win-installer`、`smoke:win-v025-upgrade`、`smoke:mac-dmg`。
- 新包有自己的准确来源与资格；历史测试通过不代表新提交或新安装包已通过。

## 更新检查规则（`docs/product-domain.md`）

- 只有成功取得最新正式版信息后，才记录"当天已检查"。网络失败不消耗下一次启动的重试机会。
- Windows 更新是三步确认，禁止静默下载或静默安装。
- macOS 只在应用内提醒并打开官方 Release 页，不在内部下载或替换程序。

## 相关决定

ADR-0006（初版方案，已被取代）、ADR-0016（三目标）、ADR-0022（产品显示名变更不迁移数据目录与升级定位；现行名"锦书AI"，历代旧名"书童"、"AI小说作家"保留识别）、ADR-0033（发布资格与晋升脚本）、ADR-0034（CI 工作流约定）、ADR-0035（仓库护栏与产物检查脚本）、ADR-0039（Windows 发布门禁进程监控）。
