# Whispering Wilds AI 协作规范

适用于本仓库的 AI 编程代理。先以用户本轮授权确定任务范围。第一阶段仅允许维护指定文档和只读审计，禁止改业务代码、测试、配置、依赖、锁文件或运行数据。后续开发以当时任务为准。

## 开始之前

1. 读[项目交接](docs/PROJECT_STATUS.md)、[架构](docs/ARCHITECTURE.md)和[路线图](ROADMAP.md)。再读目标实现、调用方、相关测试与设计修订。历史版本见[变更记录](CHANGELOG.md)。
2. 执行 `git --no-optional-locks status --short --branch --untracked-files=all`、`git log -4 --oneline`，针对目标路径检查 `git diff`、`git diff --cached`。检查未跟踪依赖。**当前磁盘工作区为准**，HEAD 可能落后多个开发阶段。
3. 在交接中明确目标、负责范围、共享接口、不可改文件、验证方式。若同一文件有人开发，先协调具体符号或代码段。动手前重读最新内容，发现重叠就保留对方改动，先做无冲突工作。
4. 不自行提交、推送、切换分支、重置、还原、暂存、隐藏改动或清理工作区。不对整个仓库批量格式化，不用旧版本覆盖现有文件。只有用户明确授权相应操作后才执行。只读任务不要启动服务、构建或安装依赖。
5. 禁止读取、打印、复制、上传或提交 `.env` 和真实密钥。配置说明只引用公开变量名与脱敏占位符。不要打印完整环境、请求头、玩家存档或包含敏感数据的日志。不要把密钥传给客户端。避免将 `data/expedition_stats.json`、`dist/`、`node_modules/` 混入提交。

## 分工与共享文件

| 负责方 | 当前职责 | 协作边界 |
| --- | --- | --- |
| Antigravity | 事件内容扩充及配套实现，含 `events/packs/`、注册接入和扩展验收 | 提供新增 ID、条件、成本、标记、依赖和数量变化。跨系统改动先同步接口 |
| Codex | 工程管理、自动化测试、代码质量、机制审查及后续核心系统 | 先用只读复现与回归定位问题。未协调前不改 Antigravity 正在开发的内容，也不替策划决定数值 |
| 项目负责人 | 游戏方向、未定机制、阻断项和提交授权 | 区分已确定规则、当前实现与建议。记录决策来源，不把建议直接升格为需求 |

`types.ts`、`config.ts`、`engine.ts`、`storage.ts`、`eventProgress.ts`、`events/registry.ts`、`events/conditions.ts`、`App.tsx` 和跨版本测试易冲突。约定单个改动的主编辑者，其他人提供复现、建议或独立测试。不能因文件未跟踪就认定它可删除。不要自行启动其他代理或替其他代理提交工作。

## 架构边界

以下路径除特别标明外均相对 `src/game/`。

| 改动类型 | 先查这里 | 保持的边界 |
| --- | --- | --- |
| 数据与平衡 | `types.ts`、`config.ts`、`data/{origins,map,items,flowers,spells,npcs}.ts` | 区分定义 ID 与具体实例，保持双语字段 |
| 行动与战斗 | `actionRules.ts`、`engine.ts`、`combat.ts` | 前者管资格与实际体耗，引擎编排回合及终局，战斗模块处理回合内规则 |
| 事件 | `events/` 下的 `packs/`、`registry.ts`、`conditions.ts`、`selector.ts`、`resolver.ts` | `data/events.ts` 只保留兼容导出。禁止另建生产事件池或绕过统一注册、条件、选择和结算 |
| 进度与世界 | `eventProgress.ts`、`events/worldRelations.ts`、`storage.ts` | 局内进度、世界凭据、跨代关系、持久化各归其位 |
| 展示 | `src/App.tsx`、`src/components/`、`outcomeBadges.ts`、`crossRunSummary.ts`、`i18n.ts` | 组件展示和派发意图，引擎决定结果。禁止用展示文案反推正式状态 |
| 可选 AI | 根目录 `server.ts`、`sharedCatalog.ts`、`engine.ts` | 模型只提供叙事和受限意图。客户端解析白名单并用真实背包重算，忽略响应中的数值、标记和世界回声 |

## 不可破坏的机制

- **保留纯文字战斗，无独立图形战斗界面。** 沿用剧情内 `CombatPanel`、文字日志与行动按钮。普攻、施法、撤退的预览、执行和能否继续战斗必须使用相同门槛。施法占用该回合，不能顺带进行一次武器攻击。
- **死亡不可复活，跨周目世界持续存在。** 复用 `canAct`、`takeDamage`、`finalizeDeathCheck`。致死后立即截断后续治疗、发奖与事件推进。重复点击、读档或异步重试不能再登记同代历史。
- 普通死亡只新增一具遗体，保留抽中的物品实例。**荒野吞噬不生成遗体及遗物**，也不能通过后续事件补发死者的物品。体力为零不能单独判死。考虑法术、药食、合法撤退、换装、修复等真实出路，战斗中不得借用地图、休息或事件选项。
- `GameState` 存本代旅人，`WorldHistory` 存跨代历史。新旅人不直接继承前代个人声誉、杀戮气息或背包。唯一 NPC 死亡需跨代生效，包括友好强制遭遇。显式重开、正常换代与重置世界有不同语义。
- 奖励必须有来源和领取范围，避免重复领取、回购套利、重载刷新或无限产金。使用 `buyFromTradeSessionWithWorld` 处理可能消耗世界折扣的购买。AI 叙事不能创造金币、物品、敌意、解锁或正式记忆。

## 存档修改要求

1. 保留两个 `*_v01` 键、V0.1 裸 JSON 的读取与 V2 双信封。`schemaVersion`、提交 `version`、`commitId`、`runId`、`generation` 和游戏版本用途不同。不得仅按代数、时间戳或版本号认定同一快照。
2. 浏览器使用 `loadStorageSnapshot` 或 `loadStorageSnapshotAsync` 读取成对快照，写入走 `commitSessionAsync → persistRunAndWorldAsync → commitRunAndWorldAsync`。保留 Web Locks 排他锁、语义防回退、读回核验和跨标签页同步。没有锁时禁止回落到无锁写入。不要在 UI 中直接操作 RUN/WORLD 键或拆成两次单独保存。
3. 进行中先准备 RUN 的 `current/previous`，再写 WORLD。恢复只信任匹配已提交 WORLD 的有效槽。终局先写无活动角色的 WORLD，再安全清理旧 RUN。不得删除其他标签页的新角色。冲突重读完整快照，失败不得伪报成功或用空世界覆盖。
4. 保留待提交死亡快照和重试路径。只重试同一次终局，不重抽遗物，不允许放弃死亡后继续旧角色。不要把 `MIGRATION_WARNING` 当作 `EMPTY`，也不要通过强制重建消除校验错误。
5. 新字段同时检查初值、旧档缺省、结构校验、归一化、语义回退、读写往返和 UI。改已有事件、选项、物品、NPC、节点或标记 ID 时先给出旧档映射和回归。改动已声明标记可能使旧凭据在读档时被过滤。
6. 遗体 `items` 快照保持不变，核销用 `takenItemKeys` 和 `looted`。保留 `instanceId`、数量、耐久、强化、次数及附加属性。只有旧档仅存 ID 时允许在实际领取时重建并注明来源。

## 事件接入流程

1. 查 [原始设计](docs/design/random-events-design.md)、[修订](docs/design/random-events-v021-revision.md)和[平衡基准](docs/design/v022-balance-baseline.md)。`BLOCKED` 或未核实内容保持隔离。优先复用已注册物品、敌人、状态和法术，不用相似名字代替缺失定义。
2. 在负责的 `events/packs/` 包中定义 `GameEvent`。事件 ID 全局唯一，选项 ID 在该事件内唯一。写齐中英文标题、描述、选项、结果和必要提示。声明 `poolTags`、`trigger`、`repeatPolicy`、`selectionMode`。新稀有度事件设置 `weightModel: 'rarity'` 和 `rarity`。V0.3 扩展同时核对 `v3Category` 与两端节点隔离。
3. 在 `events/registry.ts` 的 `BASE_EVENTS` 接入包。检查 `validateEventRegistry()` 返回 `[]`。`registerTemporaryEvents` 只在测试中使用，确保测试结束恢复索引。保留旧池顺序和无新候选时的随机数消耗。
4. 用 `evaluateEventEligibility` 和 `evaluateChoiceAvailability` 表达条件，UI 通过 `getVisibleEventChoices` 展示。`pendingFeatureTag` 必须在展示、直接提交、黑浆果随机选择和凭据恢复时都不能生效。隐藏选项不泄露触发条件。验证至少存在可执行的退出或收束路径。
5. 静态效果优先写 `effect`，动态分支可用 `resolve` 返回 `EventResolution`，使用传入的 RNG，不修改输入对象。通过 `resolveEventChoice` 复核请求、解释效果、扣费、判死、登记和推进。不得在包内直接改存档、发奖、跳过行动限制或另选下一事件。
6. 正式标记分别声明 `declaredMemoryFlags`、`declaredEndingMemoryFlags`、`declaredWorldFlags`。由 `enterEvent`、`recordEventResolution` 和世界关系函数管理出现、完成、领取、延迟与核销。测试写入者和消费者是否都能自然触发。
7. 新增或删除内容时同步校验总量、分组配额、引用、互斥、概率、旧档恢复和交接数字。现有 V0.3.0 用例精确断言 152 个事件。修改基线必须能解释增减明细，不能只放宽断言。

## 数值与验证

- 通用阈值、成本、倍率和稀有度读取 `config.ts`，出身、物品价格、配方、敌人和法术读取对应目录。荒野呼唤限制在 0–100，使用 `WILDS_CALL_TIERS`。事件特有数值写在可审查的数据定义中，重复规则提取为共享常量。UI 不维护第二套公式。
- 分清「已掌握」和「实际施放」。前置条件不自动扣费，实际施放遵循正式法术表和适用场景。发现事件成本与法术表不一致时列出差异交由负责人裁定。未批准的数值范围不能自行取中值，也不能通过替代掉落解除隔离。
- 在项目根目录按 [README](README.md) 运行 `npm run lint` 和 `node --test "tests/*.test.ts"`。代码任务先复现、再补回归、最后跑全量。在允许写构建产物的任务中再执行 `npm run build`。只读任务可用本地 `tsc --noEmit` 和无落盘测试，不启动服务。
- 存档相关至少覆盖旧裸档、双槽、写入中断、同版本不同提交、缺失身份、并发、终局重试与下一代。战斗至少覆盖费用差一、恰好足额、零体力、反击致死与击杀。事件至少覆盖隐藏、资源不足零副作用、实际随机分支、重复提交、读回和跨代。
- 测试使用隔离内存存储、显式 RNG 和可重复的初始状态。静态渲染、选择器模拟与真实浏览器验收分开记录。涉及 AI 时覆盖无密钥回退、异常响应与越权字段，不依赖真实密钥或外部调用。
- 交付时复查修改范围，报告测试命令、结果、未验证项与剩余风险。更新 [PROJECT_STATUS.md](docs/PROJECT_STATUS.md)，按实际变化维护架构、变更记录和路线图。不要把未提交成果描述为已发布。
