# 04 数据层与迁移

## 数据存放位置

数据分两类，边界不可混淆（见 `docs/product-domain.md`、llms.txt）：

| 类别 | 位置 | 内容 | 是否随作品迁移 |
| --- | --- | --- | --- |
| 作品数据 | 每部小说的项目目录 `.ai-novel/` | SQLite 主库、知识库副本、运行时提示词、向量库 | 是（项目目录本身） |
| 应用级配置 | 应用数据目录 | 模型配置、API Key、全局提示词、最近作品列表等 | 否 |

```
<项目目录>/.ai-novel/
├── project.db              # SQLite 主库（角色、大纲、草稿、审稿、LLM 调用记录）
├── project.db-wal / -shm   # WAL 日志，应用退出时自动合并
├── knowledge-copies/       # 知识库文档副本
├── prompts/                # 运行时实际下发的提示词模板
└── lancedb/                # 向量库
```
来源：`docs/local-dev-ops-manual.zh.md` 第四节。应用级配置在 macOS 的 `~/Library/Application Support/ai-novel-writer-data/`，Windows 对应 `%APPDATA%`（llms.txt 记为 `ai-novel-writer`，手册记为 `-data`，实际路径以 `electron/services/app-data-locator.ts` 为准）。

## SQLite 访问

- 全部为 better-sqlite3 **同步 API**，集中在 `electron/repositories/`。主进程 controller/service 才访问，渲染进程一律走 IPC（见 [03](03-ipc-contract.md)）。
- 数据层无异步干扰，适合在主进程断点单步调试。
- 只读查库（应用运行期安全）：`sqlite3 "file:<项目>/.ai-novel/project.db?immutable=1" "SELECT COUNT(*) FROM characters;"`。
- 关键表：`characters`（`retired` 软删除）、`character_aliases`、`character_relationships`、`character_continuity_events`、`character_roster_meta`（哈希校验）、`llm_calls`（每次模型请求留痕）。排查"生成质量差 / 结构拆碎"先看 `llm_calls` 实际返回。

## 迁移 lane（`electron/migrations/`）

- 单一 version lane：`MIGRATION_LANE` 从 M00(version 1) 连续排列到 M12(version 13)，`LATEST_SCHEMA_VERSION = 13`，数字版本以 `registry.ts` 为唯一事实源（`docs/adr/0018-module-ownership.md` 明确不再复制另一套数字表）。
- 每条迁移实现 `MigrationImplementation`：`id / from / to / owner / migrate(db) / verify(db)`。`createMigrationRegistry` 校验 id 存在、owner 匹配、版本连续、不可重复，否则抛 `SchemaMigrationError`。
- **禁止修改历史迁移**；结构变更一律在 `electron/migrations/` 新增并按顺序登记 registry（见 `docs/local-dev-ops-manual.zh.md` 第七节）。
- `SchemaReader / SchemaWriter` 提供 `readUserVersion / readSchemaFingerprint / integrityCheck / foreignKeyCheck / transaction` 等能力，迁移应在事务内完成并可通过 verify。

## 直接改库三原则

当必须绕过 repository 直接操作 SQLite（如演示数据预置、污染修复）时：

1. **先备份**：含 `-wal` / `-shm` 一并备份，或先优雅退出应用确认 WAL 合并。
2. **用软删除**：角色等实体写 `retired=1`，不硬删；硬删会触发外键与头像保全触发器连锁。
3. **单事务**：批量变更置于一个事务内，变更后 `PRAGMA integrity_check` + 重名检查 + 字段抽查 + 重开应用验证。

> 可复用的污染修复 SOP 见 `docs/local-dev-ops-manual.zh.md` 附录（2026-12-11 角色库案例）。

## LanceDB 入口约束（强制）

- **唯一入口**：`electron/lance-database.ts`。ESLint 规则（`.eslintrc.cjs`）禁止其他源码 import 或动态 import `@lancedb/lancedb`，也不允许 `require('@lancedb/lancedb')`；违反会报"经 electron/lance-database.ts 打开 LanceDB，新表格式钉在那里"。
- 平台二进制是可选依赖（`package.json` optionalDependencies：darwin-arm64 / darwin-x64 / win32-x64-msvc）。向量检索失败时先确认对应平台包已安装，再查 `.ai-novel/lancedb/` 目录状态。
- 重建向量走 `kb:backfill-vectors` 通道；状态查询走 `kb:get-vector-rebuild-status`。

## 相关决定

- ADR-0001：项目根目录与会话租约。
- ADR-0017：来源绑定的角色状态与连续性。
- ADR-0055：项目 SQLite 存储与迁移。
- ADR-0058：可携带归档导出与恢复（portable archive）。
