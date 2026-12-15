# 项目规则知识库（Knowledge Base）

本目录是 SilkLetter（锦书AI，原书童/Pagekin）项目的**规则速查与架构地图**，面向接手开发者与 AI Agent。它把分散在源码、配置和 60 余份 ADR 中的"必须遵守的约定"集中到一处，降低上手成本。

## 定位与边界

- 本知识库**不覆盖**既有权威文档。发生冲突时的优先级：`docs/adr/`（已接受的架构决定）> `docs/product-domain.md`（领域词汇）> `docs/README.md`（文档导航）> 本知识库。
- 本知识库只写**当前状态与约束**，不写变更沿革、日期批次或"改造前后对比"。实验数据与调研过程见 `docs/research/`，实施计划见 `docs/plans/`。
- 每份文档尽量标注源码锚点（文件路径 / 行号 / 符号名），便于核对。"来源"是证据，不是可复制的结论。
- 公开仓库：提交前必须脱敏，不得写入 API Key、Token、完整小说正文、本机用户目录或整包日志。规则见 `CONTRIBUTING.md`。

## 文档清单

| 文档 | 主题 | 何时读 |
| --- | --- | --- |
| [01-项目概览与技术栈](01-project-overview.md) | 产品定位、版本基线、依赖与三进程运行时 | 首次接手 |
| [02-架构分层与目录职责](02-architecture-layering.md) | src / electron 分层、shared 契约层、依赖方向 | 定位代码归属 |
| [03-IPC 契约与调用链](03-ipc-contract.md) | 通道命名、invoke/event、失败净化、expectedProjectPath | 前后端联动 |
| [04-数据层与迁移](04-data-layer-and-migrations.md) | 项目库结构、迁移 lane、SQLite/LanceDB、直接改库原则 | 改数据或排查 |
| [05-领域模型与写作工作流](05-domain-model-and-workflow.md) | 事实源/派生投影、四阶段、草稿到定稿、角色与连续性 | 实现业务逻辑 |
| [06-开发与验证手册](06-development-and-verification.md) | 命令、四套测试、调试、Lint 护栏 | 日常开发 |
| [07-发布与更新规则](07-release-and-update.md) | 三目标发布、签名披露、更新动作、发布门禁 | 打包发布 |
| [08-协作与交付规则](08-collaboration-and-delivery.md) | Issue-first、Agent 分工、脱敏、交付纪律 | 提交与协作 |

## 阅读路径建议

1. 新人 / AI 接手：先读 01、02，建立技术栈与分层地图。
2. 改某个功能：按 02 定位落点 → 05 确认领域语义 → 03 或 04 核对跨进程/数据约束 → 06 找验证命令。
3. 发布相关：直接读 07，并回查 `.release/release-profile.json` 与相关 ADR。
4. 任何提交前：读 08，核对 Issue 关联、脱敏与交付检查。

## 维护约定

- 新增规则先判断是否已有 ADR 覆盖；需要公开稳定的边界写入 ADR，本目录只做索引与速查。
- 规则变更时同步更新对应文档与本文档清单，避免两份副本漂移。
- 源码改名或目录调整后，核对本文档中的锚点路径是否仍有效。
