# 03 IPC 契约与调用链

## 桥梁与类型

渲染进程通过 `window.aiNovelAPI` 与主进程通信。preload 的 `contextBridge.exposeInMainWorld('aiNovelAPI', {...})` 只暴露四个方法与缩放能力，接口类型定义在 `src/shared/desktop-api.ts`：

| 方法 | 用途 | 对应主进程 |
| --- | --- | --- |
| `invoke(channel, ...args)` | 请求—响应，最常用 | `ipcMain.handle` |
| `on(channel, cb)` | 订阅主进程推送，返回取消订阅函数 | `webContents.send` |
| `once(channel, cb)` | 一次性订阅 | `webContents.send` |
| `send(channel, ...args)` | 单向通知 | `ipcMain.on` |

> 不要绕过 `aiNovelAPI` 直接访问 Electron；渲染侧统一走 `src/services/ipc-client.ts`。

## 通道契约（`src/shared/ipc-channels.ts`）

通道按"域:动作"命名，例如 `project:open`、`db:blueprint-get-all`、`kb:search`、`update:check`、`chapter:reopen`。类型以 `{ args: [...]; return: T }` 描述。

- `AllInvokeChannels` 聚合所有请求通道，`AllEventChannels` 聚合所有事件通道；`InvokeChannel` / `EventChannel` 为其键的联合类型。新增通道必须同时补进对应聚合类型，否则调用处拿不到类型检查。
- 通道按接口分组：`ConfigChannels` / `ProjectChannels` / `FileChannels` / `DatabaseChannels` / `KnowledgeBaseChannels` / `LLMChannels` / `AppDataChannels` / `WindowChannels` / `UpdateChannels` / `ChapterLifecycleChannels` / `MCPChannels` 等；生成类通道由各自 `*-generation` 共享文件定义后并入聚合。
- **参数惯例**：数据库类通道最后一个参数几乎恒为 `expectedProjectPath: string`，用于主进程校验调用方指向当前打开的项目，防止旧窗口写入新项目（会话租约，ADR-0001）。新增数据通道沿用此约定。
- **失败表达**：统一为 `{ success: false; failure?: Failure; errorCode?... }` 或 `AppResult<T> = T | AppFailure`；错误码集中登记（如 `AppErrorCode`、`PortableProjectOperationErrorCode`），不要返回裸字符串错误。

## 强制注册与失败净化（`electron/ipc/handle.ts`）

这是 IPC 最关键的两条规则：

1. **所有 invoke 通道必须经 `handle(channel, handler)` 注册**。`guardIpcRegistration` 会拦截直接调用 `ipcMain.handle` / `handleOnce` 的行为；`rejectUnlistedIpc` 在开发模式直接抛错，打包模式记录错误后再兜底注册。新通道直接用 `handle()`，不要另起注册方式。
2. **返回值与异常会被净化**。`sanitized()` 对 handler 抛出的错误经 `publicIpcError` 映射为已登记文案，未登记错误统一 `IPC_HANDLER_FAILED` 并打日志；`publicIpcResult()` 对 `success:false` 的返回值净化 `error` / `errorCode` / `failure`。目的是避免未登记细节泄露到渲染侧。新增错误文案须在 `src/i18n/app-errors` 登记，否则界面只看到通用失败。

## 新增一条 invoke 通道的最小步骤

1. 在 `src/shared/ipc-channels.ts` 定义通道类型（args / return），并加入对应接口与顶层聚合。
2. 在合适领域新增或扩展 `electron/controllers/*.ts` 实现 handler；数据访问经 service → repository，末尾接 `expectedProjectPath`。
3. 在 `electron/ipc-handlers.ts` 用 `handle()` 注册通道。
4. 渲染侧在 `src/services/` 增加调用封装，组件/store 不直接 `invoke`。
5. 补 `__tests__` 用例；涉及错误路径时登记错误码并验证失败净化。

## 调用链示意

```
组件 → store → service(ipc-client) → window.aiNovelAPI.invoke
  → [preload 转发] → ipcMain(handle 注册 + sanitized)
  → controller → service → repository(better-sqlite3)
  → 返回值经 publicIpcResult 净化 → Promise 回到渲染侧
```

## 相关决定

- ADR-0043：共享 IPC session 与启动契约。
- ADR-0042：共享失败与错误码契约（避免各模块自定义错误形态）。
- ADR-0056：MCP 配置与 stdio（MCP 通道见 `MCPChannels`）。
- ADR-0059：工作流命令执行与恢复。
