# 变更记录

本文件记录从 V0.1 到当前 V0.3.1 的开发演进。版本号取自源码 `APP_VERSION`、测试文件名和设计稿。

## V0.3.2 Batch 4 第一部分 · 未发布

- 武器、火把和甘蔗按剩余耐久或充能折价，武器保留 20% 残值，单件最低 1 金币。中英文交易面板显示实例状态和实际单价。修复两件堆叠物出售或丢弃一件时整组消失的问题。
- 唯一 NPC 死亡后不能重新开店或沿用旧报价。脱困预判按有效会话和实际卖价计算可筹金币。敌人掉落未调整。

## V0.3.2 本地集成 · 未发布

- 在 `e859090` 的成长奖励与遗体排重基础上接入 Batch 3 的读档、到期事件、暗语和花语增量。保留历史分支与现有版本标签。
- 修正旧档缺项、同局成长记录回退、异常袭击来源、暗语隐藏条件、材料与火源重复占用及颠倒体力预检。
- 马罗永久死亡后，受通缉的旅人可在原荒原行商遭遇中支付固定 42 金币代办销账。马罗在世时保留 28 金币账本及流民声誉奖励。
- 281 项回归、类型检查、生产构建通过。原有 441 个选项增加 1 个，152 个事件和 27 项隔离身份保持不变。

### Batch 2.1

- 修正咒刃直接致死归属和独行融入暗影首施判定。保留末点耐久奖励，付费首施同样消耗本场资格。增加旧档兼容、类型校验和同场施法记录防回退。
- 同步战斗及人物页双语费用、损坏武器装备限制、烹饪火源提示和烟草与医师的交互。保留纯文字战斗和原有经济、掉落配置。
- 在 `a80d6c5` 基础上新增 37 项回归，修正 B2-T5 的医师预期。花语目录文案随 Batch 3 接入。独立提交 `08832ce` 已纳入集成候选，尚未发布。

- **已提交**可以从本地 Git 对象复核。下表日期均为提交自带的 `+08:00` 时间。
- **已验证**指在磁盘工作区实跑的检查或可重现的源码核对。**待验证**包括未执行的实际环境检查，以及仍处于隔离或后续规划阶段的玩法。

## 可追溯的提交

| 时间 | 提交 | 进入 Git 的主要内容 |
| --- | --- | --- |
| 2026-12-15 13:40:12 | `e80bcd2` · Initial commit | 初始 README，随后在项目初始化提交中移除 |
| 2026-12-15 22:06:27 | `e4d83c0` · feat: initialize Whispering Wilds roguelike survival app | React 应用、文字事件与基础生存引擎、自由行动、服务端、插图、音效和双语支持 |
| 2026-12-16 13:17:47 | `59f3ead` · chore: snapshot V0.1 before hardening | V0.1 工作快照、数据目录、战斗与交易、地图、跨周目状态、分键存储与验收脚本 |
| 2026-12-16 13:49:38 | `01ebbea` · test: add V0.1.1 regression suite | 经济、持久化、规则三份测试和共享夹具 |
| 2026-12-18 | `3b7f5e7` · feat: sync Whispering Wilds V0.3.0 event expansion, hardening, and V0.3.1 fixes | 合并 V0.1.1–V0.3.0 全部事件扩展、存档与交易加固（`v031-storage` / `v031-gameplay`）及维护文档 |
| 2026-12-18 | `bd9e345` · docs: finalize V0.4.0 survival and crafting specification | 补充 V0.4.0 生存与合成设计规范文档 |
| 2026-12-18 | `65d86a4` · feat: harden V0.3.1 core gameplay loop and add regression tests | V0.3.1 Batch 1：剧毒孢子同步、战斗封锁烹饪与锻造、消耗品防空耗、锻造择优与人物页法术展示 |
| 2026-12-18 | `7ed779a` · fix(combat,events): cap solo shadow_meld free spell per combat and unblock nyx encounter | 独行「暗影匿行」每场战斗限首次免蓝、修复尼克斯低理智遭遇条件矩阵 |
| 2026-12-18 | `a80d6c5` · fix(combat,engine): preserve cursed blade kill sanity, chain full-restore hooks, and prioritize torches | 咒刃末点耐久击杀保留理智奖励、全回钩子串联与火源消耗优先火把 |

## V0.3.1 · 核心玩法完善（主线历史验收）

**实现证据**见 [config.ts](src/game/config.ts)、[engine.ts](src/game/engine.ts)、[combat.ts](src/game/combat.ts)、[conditions.ts](src/game/events/conditions.ts)、[worldRelations.ts](src/game/events/worldRelations.ts)、[crossRunSummary.ts](src/game/crossRunSummary.ts)、[items.ts](src/game/data/items.ts)、[npcs.ts](src/game/data/npcs.ts)、[InventoryTab.tsx](src/components/InventoryTab.tsx)、[CharacterTab.tsx](src/components/CharacterTab.tsx) 及 [V0.3.1 核心闭环回归](tests/v031-core-loop.test.ts)。

- **Batch 1（基础闭环加固）**：剧毒孢子改由背包实例动态判定并同步 `hasToxicSpore`（含读档自愈）；战斗中封锁营火烹饪与野外锻造；药水、法卷与满耐久武器防空耗；野外锻造智能择优保护已装备/高强化武器与高耐久火把；行囊开放食物/花卉/药剂/法卷丢弃；人物页新增「已掌握法术」区。
- **Batch 2（A1 事件施法 + B1 尼克斯与工具）**：
  - **A1**：保留 `SPELLS_CATALOG` 基础数值不变；事件施法允许与战斗施法分设法力消耗，同时在条件判定层强制校验法术掌握与 `abyssal_gaze` 理智 `< 55` 限制；校准事件选项提示与实际扣费一致。
  - **B1**：校准 `cracked_compass` 与 `ward_charm` 描述（不改机制）；实现尼克斯为当前有效同伴且理智 `< 35` 时的节点调查免理智损耗与额外发现（遵循 `investigatedNodeIds` 单节点单局防刷与正常体耗/回合结算）。
- **Batch 3（C1 跨周目商队通缉 + 世界印记回响）**：
  - **C1**：在 `CombatState` 增加 `initiatedByPlayerAssault`、在 `EventResolution` 增加 `playerAssaultCombat`，仅玩家主动袭杀 `marrow` 或 `wanderer_peddler` 时幂等触发 `trigger_wanted`，严格区分劫匪自卫、撤退、离队与剧情消失；完整验证跨代继承、2× 通缉物价、E11 逃跑与马罗账本销账闭环；保持 Batch 2 全部 27 项隔离不变。
  - **世界印记**：[crossRunSummary.ts](src/game/crossRunSummary.ts) 汇总跨周目 `worldFlags` 并在人物页展示；下一代出发事件 `main_camp_departure` 仅作只读叙事回响。
- **Batch 4（合成接口预留与工程收尾）**：`FieldCraftRecipe` 兼容扩展 `requiredIngredients`、`staminaCost`、`fireDurabilityCost` 及 `getFieldCraftIngredients`（既有 2 个锻造配方零数值变化）；`package.json` 新增 `npm test` 脚本；`.gitignore` 忽略 `data/expedition_stats.json`。

**已验证**　18 份回归测试文件共 **214 项全部通过**（含新增 10 项 `V0.3.1-B1..B4` 核心闭环回归与 `v031-storage` / `v031-gameplay`），`vite build` 生产构建通过，152 个事件 `validateEventRegistry()` 返回 `[]`，27 项 Batch 2 隔离保持完好。

**待验证／遗留**　真实浏览器端到端与多标签页实机交互待人工验收；工作区另存有一份并行分支尚未收尾的未跟踪测试 `tests/v032-batch3-cross-run-events.test.ts`（含 5 处 TS 类型错误与 1 处断言偏差），未纳入本轮提交。

## V0.3.0 · 已提交（`3b7f5e7`）

**实现证据**见 [版本声明](src/game/config.ts)、[注册表](src/game/events/registry.ts)、[事件包](src/game/events/packs/) 和 [V0.3.0 回归](tests/v030-events-expansion.test.ts)。

- 新增 10 个 `v030*.ts` 内容包，共 120 个事件。覆盖探索、采集、生存危机、NPC 与交易、战斗、仪式、理智、跨周目、连续剧情和非常稀有遭遇。连同旧池 24 个和 Batch 2 的 8 个，当前共注册 152 个。
- 「没有影子的人」「第二座营地」「被埋葬的钟声」「饥饿的神明」各有四段剧情。新增事件中有 5 个仅经延迟队列触发。
- V0.3.0 测试覆盖注册和分类配额、双语字段、专属掉落限制、资源不足、跨代领取、剧情互斥、延迟调度和存读。

**已验证**　8 项 V0.3.0 测试通过。固定种子 120,000 次选择模拟命中 115 个非延迟新增事件，5 个延迟事件另测。生产注册校验返回空错误列表。

**待验证**　完整自然游玩中的剧情触发频率和经济平衡、各分支从开局到结局的可达性，以及事件中的施法语义。模拟包含预先构造的进度与世界状态。

## V0.2.2 · 按工作区测试和设计资料归档，未提交

**事件基础设施**　旧 [data/events.ts](src/game/data/events.ts) 保留导出接口，24 个旧事件迁入 [legacyEvents.ts](src/game/events/packs/legacyEvents.ts)。注册、条件、双池加权、效果解释、进度和世界关系分文件管理。引入重复作用域、冷却、声明式效果、延迟事件、世界凭据和未接入能力隔离。

**Batch 2**　[菌丝线](src/game/events/packs/arcMycelium.ts) 接入 E01、E03、E07、E12，[渡鸦与商路线](src/game/events/packs/arcRavenTrade.ts) 接入 E05、E06、E11、E13。按这两包和旧池计算，当期集合为 32 个。支持成组扣料、火源耐久、异常状态、遗物单件转移、商路折扣与跨代关系记录。部分数值已进入代码，不能直接沿用[数值基准](docs/design/v022-balance-baseline.md)末尾的待定清单。

**交互修订**　同次遭遇保持非唯一 NPC 姓名，补充交易离开路径、价格提示、可见选项连续编号、结算差值、地图反馈、版本标签和人物页跨代摘要。

**已验证**　`v022-events-system`、`v022-batch2-events`、`v022-batch2-balance`、`v022-gameplay-qa-fixes` 共 27 项通过。包括旧池对照、抽样、资源与概率边界、折扣核销和部分组件静态渲染。

**待验证／未接入**　Batch 2 的 49 个选项中 27 个仍隔离，E07 当前只有离开分支。记仇、典当、提前结账、通缉和温和果园部分测试直接构造前置关系。不能据此认定自然游玩已能完成相应链路。

## V0.2.1 · 按工作区测试归档，未提交

- [核心规则](tests/v021-core-rules.test.ts)覆盖致死即锁定、死亡提交失败重试、体力预览与执行、叙事响应白名单、既有存档不可信记忆过滤。
- [事件加固](tests/v021-event-hardening.test.ts)覆盖采集点按节点与选项核销、黑浆果随机合法选项、界碑一次领取、自由行动禁止无来源产金、遗体物品保留原实例与旧 ID 列表兼容。
- [R-01 战斗](tests/v021-r01-combat.test.ts)覆盖行动耗尽、可用药食、换装、修复、法卷与法力、禁撤退、最后一击、反击致死和旧战斗读回。无行动且无恢复手段才触发吞噬。

**已验证**　三份测试共 73 项通过。现有实现分散于 `actionRules.ts`、`combat.ts`、`engine.ts`、`storage.ts`、`eventProgress.ts`、`sharedCatalog.ts`、`server.ts` 和 UI。现有 Git 记录不足以把每个改动精确归入某次提交。

**待验证／设计提案**　[22 个事件原稿](docs/design/random-events-design.md)及[修订稿](docs/design/random-events-v021-revision.md)包含提案和阻断项。H-08 的实例保留已有回归证据，E18 专属事件仍未按编号注册。提案中提到的法术和材料不能直接计入当前目录。

## V0.1.1 · 回归套件已提交，加固实现未提交

**已提交**　`01ebbea` 增加 [经济](tests/v011-economy.test.ts)、[持久化](tests/v011-persistence.test.ts)、[规则](tests/v011-rules.test.ts) 和[共享夹具](tests/v011-fixtures.ts)。提交记录仅证明引入这些测试。

**工作区补充**　[持久化审计测试](tests/v011-persistence-audit.test.ts)及对应的 V2 双信封、版本与提交身份检查、Web Locks、旧档升级、故障回滚、重开保护、多标签页同步和终局响应归属尚未进入 HEAD。按测试覆盖范围归在此处，无法确定各实现的落地日期。

**已验证**　上述四份测试在当前代码上共 36 项通过。**待验证**　真实浏览器并发、存储受限和迁移告警交互详见[交接审计](docs/PROJECT_STATUS.md)。

## V0.1 · 快照已提交

`59f3ead` 包含 5 种出身、14 个地图节点、24 个事件，以及生存状态、食物与花语、装备、法术、纯文字战斗、NPC、同行与交易。普通死亡、吞噬与两条胜利路径均已定义。世界和活动角色使用两个独立的裸 JSON 存储键，当时还没有 V2 提交协议。

**已验证**　[验收脚本](tests/v01-acceptance.test.ts)在当前工作区通过。脚本覆盖编号 1–13，其中 9 与 10 合并执行，Node 将整个文件统计为 1 项。**待验证**　未重放 V0.1 历史构建和历史测试环境。

## V0.3.1 核验范围

在 V0.3.1 工作区实跑全部 18 份已提交及 V0.3.1 回归测试文件，Node 报告 **214 项通过，0 失败，0 跳过**；`vite build` 生产构建成功；`src/` 及上述 18 份测试文件零 TypeScript 类型错误（工作区另存有一份并行未跟踪测试 `tests/v032-batch3-cross-run-events.test.ts` 尚待其负责人修正）。后续变更请在最上方补充版本、实际提交依据、验证范围和遗留问题。
