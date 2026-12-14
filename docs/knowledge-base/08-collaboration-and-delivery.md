# 08 协作与交付规则

> 规则以 `CONTRIBUTING.md`、`docs/agents/`、`docs/README.md` 为准，本文为速查。

## 文档权威层级（`docs/README.md`）

- `docs/adr/`：难以逆转、有真实取舍的设计决定；新决定用连续编号 `NNNN-slug.md`，必须说明取代范围。待办、进度、测试记录不写 ADR。
- `docs/product-domain.md`：可发布的稳定领域词汇，是代码、规格、Issue 的公共来源。本机 `AGENTS.md` / `CONTEXT.md` 是可选 Agent 上下文，不属于公共文档，**不能覆盖**词汇表或已接受 ADR。
- 用户可见行为写入中英文 README，两种语言保持同一范围；中文 README 是唯一维护入口，`README_zh.md` 只保留兼容链接。
- 文档只代表所在工作树及其提交。引用未提交的授权规格时记录来源、内容 hash 与未提交状态。不要把其他工作树的资料称为当前提交已包含的内容。
- 公开前脱敏并核对链接，不将私有交接设为公共导航必需入口。

## Issue 与 PR 纪律

- Bug、功能建议、规格与实施任务统一由 GitHub Issues 承载（目标仓库 `EthanYoQ/AI-Novel-Writer`，见 `docs/agents/issue-tracker.md`）。PR 用于提交已明确的问题方案，不作为需求分流入口。
- **Issue-first**：PR 必须链接一个已有 Issue；非琐碎功能、架构调整或大范围重构先在 Issue 说明问题、场景与验收。
- **保持单一**：一个 PR 只解决一个问题，不混入无关重构、依赖升级、格式化或生成文件。
- **核验改动**：Node 22.15+ 与指定 pnpm；至少跑相关检查（`typecheck` / `test` / `lint` / `check:i18n`）并保留实际命令与结果。如实填写 PR，仅在确实关闭 Issue 时用 `Closes #123`。
- **脱敏**：不得上传 API Key、Token、完整小说正文、未公开创作资料、私人本机路径、个人信息、完整项目数据库或整包日志（`CONTRIBUTING.md`）。
- **AI 辅助贡献**：允许使用，但提交者须逐项审阅、理解、核验所有内容；未经人工核验的生成内容不提交。

## Triage 标签（`docs/agents/triage-labels.md`）

| 状态标签 | 含义 |
| --- | --- |
| `needs-triage` | 等待维护者评估 |
| `needs-info` | 等待报告者补充信息 |
| `ready-for-agent` | 已具备可由 Agent 实施的完整说明 |
| `ready-for-human` | 必须人工完成或确认 |
| `wontfix` | 不纳入实现 |

已完成 triage 的 Issue 须同时有一个类别标签（`bug` / `enhancement`）与一个状态标签；不得同时保留多个状态标签。规格 Issue 不因拆分实施 ticket 自动关闭或改写；实施 ticket 正文用 `Blocked by` 记录依赖。

## Agent 交付执行规则（摘要，详见 `docs/agents/delivery.md`）

- **开工前**：先读现行规格索引与实施计划；工作顺序与产品切片由线程 10 交付计划拥有。改变视觉来源、功能/数据/质量标准或发布范围须提交具体差异，不自行重做总计划。
- **派工**：按可独立验证的行为切片，明确目标、验收与文件所有权。新建开发与审查子 Agent 默认继承主线程的模型和推理强度（`spawn_agent` 省略 `model` / `reasoning_effort`），仅用户明确指定才覆盖。子 Agent 不再派生、不覆盖他人修改，最多同时两个实施 owner 并预留独立审查；实施者不能自审。
- **审查节奏**：一次行为切片一次独立审查，修复只复验 finding 与受影响回归。合并规格与代码质量检查，不为同一变化叠加同义审查。最终审查关注组合风险，不重开无新反例的关闭项。
- **调试**：先复现、核验输入与代码，定位首个错误边界，单一假设最小修复（见 [06](06-development-and-verification.md)）。用户已放弃外部咨询依赖，不以外部咨询阻塞本地工作。
- **证据与账本**：保留实际 `testedSha`、失败、账本与沿用理由；新包有独立来源与资格。原生接线检查与正式实验沿用唯一物理账本，不手写正式账本。
- **收尾**：只维护唯一当前检查点；分开实现、验证、提交、发布。精确暂存，检查待公开历史中的私有资料。Draft 推送、merge/tag/release、外发咨询与 Issue 写操作分别服从实际授权；未知授权不虚构，也不阻止独立本地工作。

## PR 文档审查例外（`.coderabbit.yaml`）

代理指令（`.claude`、`.agents`、`AGENTS.md`、`CLAUDE.md`、`SKILL.md`）与 `.release/**` 照常审查；`README*`、`CONTRIBUTING.md`、`LICENSE`、`docs/**/*.md` 等纯文档路径被排除审查。因此本知识库文档的修改不会触发自动审查意见，需要人工核对准确性。
