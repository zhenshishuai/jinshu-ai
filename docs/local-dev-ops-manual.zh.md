# 本地开发与运维操作手册

> 适用对象：Pagekin（书童）本地源码开发、问题排查与安装包制作。
> 上游仓库：`https://github.com/EthanYoQ/Pagekin`（GPL-3.0）
> 环境要求：Node ≥ 22.15.0、pnpm 11.x、clang（仅 macOS 打包需要）
> 配套资料：开发者文档导航见 [README.md](README.md)；AI 速览见仓库根 [llms.txt](../llms.txt)

---

## 一、环境与日常启动

```bash
pnpm install          # 安装依赖（含 Electron 下载；pnpm 10+ 不会自动装平台二进制）
pnpm dev              # 开发模式：自动编译主进程并拉起 Electron 窗口
pnpm typecheck        # TS 类型检查
pnpm test             # 全量 Vitest 单测
pnpm build            # 产物构建（tsc + vite build，不打包安装器）
```

要点：

1. 仓库使用 `vite-plugin-electron/simple`（见 `vite.config.ts`），`pnpm dev` 会**自动启动 Electron**，无需手动跑 electron。
2. 渲染进程改动（`src/`）走浏览器级 HMR，界面即时生效；主进程改动（`electron/`）自动重编译并重启应用。
3. 主进程的 `console.log` 直接输出到启动 `pnpm dev` 的终端。
4. LanceDB 的平台二进制（如 `@lancedb/lancedb-darwin-x64`）属可选依赖，若出现向量库报错，先确认对应平台包已安装。

## 二、界面层调试（渲染进程）

| 手段 | 用法 |
|---|---|
| DevTools | 应用窗口内 `Cmd+Option+I`，断点 / Network / Console 均可用 |
| 组件树 | React DevTools（React 19） |
| 状态观察 | Zustand store（`src/stores/`），在 DevTools 中观察派发与状态变化 |

## 三、主进程调试（VS Code 断点）

仓库未自带 `.vscode` 配置，可在仓库根新建 `.vscode/launch.json`：

```json
{
  "configurations": [
    {
      "name": "Attach: 主进程",
      "type": "node",
      "request": "attach",
      "port": 5858,
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

操作步骤：

1. 以检查模式启动：`ELECTRON_ENABLE_INSPECT=1 pnpm dev`（或临时给 dev 命令追加 `-- --inspect=5858`）。
2. VS Code 运行「Attach: 主进程」配置。
3. 在 `electron/repositories/`、`electron/services/` 内直接下断点单步调试。

数据访问层全部为 better-sqlite3 **同步 API**，集中在 `electron/repositories/`，无异步干扰，断点定位直观。

## 四、数据层调试（项目库）

每个书籍项目的数据都在项目目录自身：

```
<项目目录>/.ai-novel/
├── project.db          # SQLite 主库（角色、大纲、草稿、审校、LLM 调用记录）
├── project.db-wal/-shm # WAL 日志（应用退出时自动合并落盘）
├── knowledge-copies/   # 知识库文档副本
├── prompts/            # 运行时实际下发的提示词模板
└── lancedb/            # 向量库
```

常用调试手段：

1. **只读查库**（应用运行期也安全）：
   ```bash
   sqlite3 "file:<项目>/.ai-novel/project.db?immutable=1" "SELECT COUNT(*) FROM characters;"
   ```
2. **模型调用留痕**：`llm_calls` 表记录每一次 AI 请求。排查"生成质量差 / 结构拆碎"类问题，先看这里模型实际返回了什么。
3. **提示词核对**：`prompts/` 目录对照实际下发内容与预期模板。
4. **应用级配置**：`~/Library/Application Support/ai-novel-writer-data/generations/<uuid>/config.json`（模型选择等）；`recent-projects.json` 可定位项目磁盘路径。

关键表：`characters`（含 `retired` 软删除列）、`character_aliases`、`character_relationships`、`character_continuity_events`、`character_roster_meta`（哈希校验）、`llm_calls`。

角色读写语义的源码锚点：`electron/repositories/character-repository.ts`（92/102/122 行为 `retired=0` 过滤）；表结构定义在 `electron/migrations/m02-character-identity.ts`。

**直接改库三原则**：先备份、用软删除（`retired=1`）、单事务。绕过 repository 语义的硬删会触发外键与头像保全触发器的连锁行为。

## 五、单测调试

```bash
pnpm test                                                        # 全量
pnpm vitest run electron/repositories/__tests__/character-repository.test.ts   # 单文件
```

- 现成测试位于各模块 `__tests__/`（character / blueprint / llm 等）。
- 修复逻辑类缺陷时，先在 `__tests__/` 写复现用例锁住行为，再改实现。
- 测试文件可在 VS Code 中直接断点调试（vitest `--inspect-brk`）。

## 六、安装包制作

| 目标 | 命令 |
|---|---|
| macOS Apple Silicon | `pnpm run build:mac:arm64:artifacts` |
| macOS Intel | `pnpm run build:mac:x64:artifacts` |
| Windows x64 | `pnpm run build:win:artifacts` |

流程与产物：

1. 完整链路：清理构建输出 → typecheck → clang 编译 `darwin-safe-file-system.m`（仅 mac）→ vite 构建（渲染 + 主进程 + preload）→ 向量冒烟脚本 → electron-builder 打包签名。
2. 产物输出到 `release/<版本>/`：`mac/书童.app` 为应用本体，`ai-novel-writer-mac-<arch>-<版本>-installer.dmg` 为安装包。
3. 签名说明：macOS 为 ad-hoc 签名、未公证（notarize 跳过）；Windows 安装器未签名。分发需自行处理签名公证。
4. **权限提示**：DMG 制作阶段调用 `hdiutil`，在部分受限执行环境（沙盒）中会被拦截并报 `[safe-delete] broker denied delete` 或 `os error 2`——需在具备完整磁盘权限的终端中执行该步骤。
5. 仅重打包（不重新构建前端）：`npx electron-builder --mac --x64 --publish never`。

## 七、常见问题排查速查

| 现象 | 排查入口 |
|---|---|
| 界面白屏 / 报错 | DevTools Console；`pnpm dev` 终端的主进程日志 |
| 生成内容质量差 | `llm_calls` 表 → `prompts/` 提示词 → 主进程 services 层合并逻辑 |
| 角色重复 / 拆碎 | `characters` 表重名分布查询；根源在按文档逐份导入未做同名合并（见第七节案例） |
| 向量检索失败 | LanceDB 平台二进制是否安装；`lancedb/` 目录状态 |
| 打包在 DMG 步骤失败 | 沙盒权限（见第六节第 4 条）；改用普通终端重跑 |
| 改了表结构不生效 | 禁止改历史迁移；在 `electron/migrations/` 新增迁移并登记 registry |

## 八、改源码的分层指引

1. **生成质量**（提示词、合并策略）→ 主进程 `electron/services/`
2. **界面功能** → 渲染进程 `src/`（stores + services + components 三层联动）
3. **数据结构** → `electron/migrations/` 新增迁移（m13+），不动历史迁移
4. **提示词微调** → 优先改书籍项目 `.ai-novel/prompts/` 运行时副本，无需改源码
5. 提交规范与任务分流见 `docs/agents/`；架构决定见 `docs/adr/`

---

## 附：角色库污染修复案例（2026-12-11）

**现象**：知识库逐文档导入后，282 条角色全部来自同一次生成——同一角色拆成多条（路小飞×20）、15 条名为"主角"的垃圾条目、重名条目内容割裂。

**修复**（SOP，可直接复用）：

1. 从 `recent-projects.json` 定位项目 → 备份 `project.db`（含 WAL）
2. `kill -TERM` 优雅退出应用（osascript quit 在受限环境可能报 -10004），确认 WAL 已合并
3. 只读预演统计污染范围（`?immutable=1` 连接）
4. 单事务内：每名按"非空字段数 + 内容长度"保留最全一条，其余置 `retired=1`；垃圾条目整批退休；导出退休 ID 清单
5. `PRAGMA integrity_check` + 重名清零 + 字段抽查 → 重开应用验证

本次实际结果：183 条退休、99 角色保留、重名清零、integrity ok。
