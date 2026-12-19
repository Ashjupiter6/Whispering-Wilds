# 项目交接与工程状态

## V0.3.2 Batch 4 第一部分 · 独立分支

- `fix/v032-batch4` 基于 `52de5f1`。交易面板、出售结算和脱困筹款共用单件卖价。武器的折算比例最低为 20%，单件最低 1 金币。堆叠数量为 2 时卖出一件保留另一件。
- 唯一 NPC 在本局死亡或已记入世界死亡名单时不可交易。普通行商的新个体仍受正常交易规则约束。未调整敌人掉落，等待经济模拟结果。
- 保留原 281 项测试，新增 [15 项交易回归](../tests/v032-batch4-trade.test.ts)。共 296 项通过，类型检查和生产构建通过。中英文界面已做静态渲染比对。

## V0.3.2 本地集成验收

- `fix/v032-batch2-1` 以 `a80d6c5` 为基线独立开发，保留现有版本标签。集成候选以 `e859090` 为起点接入 `08832ce`，下方保留主线历史验收记录。
- 咒刃只奖励主攻击直接击杀。每场首次成功施法即锁定首施记录，付费同样计入。存档兼容及同场保护见[架构说明](ARCHITECTURE.md#纯文字战斗和交易)。
- 损坏武器须修复后装备。火源预览和日志按实际实例显示。医师只预防烟瘾，烟草保留既有烟瘾和倒计时的规则适用于医师同行时。
- 独立分支通过 245 项测试。集成分支 `integration/v032` 在 `6698b93` 合入 Batch 2.1 并通过 253 项。在 `40c7aa8` 原样接入四个 Batch 3 源文件增量和测试，复现了 5 个夹具类型错误和 1 个失败测试。
- 第三阶段补齐缺失的成长结构，凭本局记录恢复奖励并阻止同局回退，核对袭击来源，修正暗语可见性，统一预检与合成扣费。测试直接检查继承实例，独立核对隔离项、声誉边界及中英文组件。花语目录与物品说明均已接入。
- 在 `d7383b9` 的 273 项回归基础上增加 8 项[销账测试](../tests/v032-caravan-clearance.test.ts)。共 24 个测试文件、281 项测试，TypeScript 和生产构建通过。152 个事件、442 个选项，27 项隔离身份不变。保留纯文字战斗。未验证真实浏览器多标签页交互或外部服务。
- 商队通缉生效时，马罗在世可在夜灯账本支付 28 金币。马罗永久死亡后，可在荒原行商遭遇支付固定 42 金币代办，行商拒绝交易时仍可办理。旧档缺乏本局归属证据时不推断遗物领取。未引入后续版本设计稿。下方为集成前基线的历史交接与测试数据。

> **主线基线**　磁盘 `V0.3.1`，分支 `main`（基于 `a80d6c5` 叠加 V0.3.1 Batch 2–4 完善）。V0.3.0 事件扩展、存档/交易加固及 V0.3.1 核心玩法完善已落地并通过回归验证。工作区另保留并行协作方的未提交 V0.3.2-B3/V0.4.0 设计与草稿文件，请勿覆盖或代为提交。

开发入口见 [README](../README.md) · [AI 规范](../AGENTS.md) · [架构](ARCHITECTURE.md) · [变更记录](../CHANGELOG.md) · [路线图](../ROADMAP.md)。

## 主线交接快照（e859090）

| 项目 | 依据或结论 |
| --- | --- |
| 游戏版本 | [config.ts](../src/game/config.ts) 的 `APP_VERSION = 'V0.3.1'`，标题页使用 `APP_VERSION_LABEL` |
| 包元数据 | `package.json` 仍为 `react-example@0.0.0`，已补充 `"test"` 脚本，不能据此推断游戏版本 |
| Git | `main` 领先 `origin/main`（`3b7f5e7`），包含 V0.3.1 Batch 1–4 演进与并行分支修复提交 |
| 当前协作 | Antigravity 已完成 V0.3.0 事件扩充及 V0.3.1 核心玩法完善（Batch 1–4，A1/B1/C1）。并行工作区中存在未完成的 V0.3.2-B3 / V0.4.0 草稿，已按协作规范原样保留 |
| 最近验证 | 18 份回归测试 **214/214 通过（0 失败，0 跳过）**；`vite build` 生产构建通过；`src/` 与全部 18 份测试零 TS 错误（仅外部未跟踪 `tests/v032-batch3-cross-run-events.test.ts` 存在 5 处类型错误与 1 处断言偏差） |
| 下一步建议 | 由并行负责人收尾 `tests/v032-batch3-cross-run-events.test.ts`；在真实浏览器中完成多标签页与终局重试实机验收；按 [路线图](../ROADMAP.md) 与 [V0.4.0 规范](design/v040-survival-crafting-spec.md) 推进后续扩展 |

## 模块进度

按已观察到的功能和缺口交接，避免用主观百分比代替验收。

| 模块 | 当前可确认 | 完成边界 |
| --- | --- | --- |
| 远征与生存 | 开局、天气、移动、调查（含尼克斯低理智特殊调查）、休整、五项资源、荒野呼唤、状态与祝诅 | P1 脱困一致性与尼克斯 `< 35` 理智调查均已回归覆盖 |
| 背包与成长 | 食物、花语、烹饪、锻造（支持 `requiredIngredients`/`staminaCost`/`fireDurabilityCost` 扩展接口）、修理强化、剧毒孢子动态同步、甘蔗/蘑菇/咒刃 | 战斗中锁定烹饪与锻造，消耗品防空耗；V0.4.0 新材料与多配方待后续批接入 |
| 纯文字战斗 | 攻击、施法、撤退、反击、同行辅助、战利品、耗尽判定、主动袭杀标记 | 保留纯文字战斗；A1 事件施法与战斗施法分设成本并校验法术掌握与理智限制 |
| NPC 与经济 | 同行、关系、五阵营声誉、杀戮气息、交易归属校验、首件折扣与 C1 商队通缉 | 已验证触发、继承、2× 加价、E11 逃跑及马罗存活时的账本销账；渡鸦怨恨/典当/签约生产源待后续扩展 |
| 事件与叙事 | 双池、优先通道、条件、限次、冷却、延迟、四条连续剧情、跨代世界印记与出发回响 | 152 事件零校验错误；Batch 2 的 27 项 `pendingFeatureTag` 隔离完整保留 |
| 终局与世界 | 普通死亡、吞噬、烽火、契约，跨代测绘、实例遗物、唯一死亡、跨代摘要与 `worldMarks` | 有完整跨代回归；真实浏览器全流程实机验收待做 |
| 持久化 | 旧档读取（含 `hasToxicSpore` 自愈）、V2 双信封、提交身份强校验、旧档恢复对齐、排他锁、冲突检测与死亡重试 | P0 存档身份与旧档恢复已由 `tests/v031-storage.test.ts` 与 `V0.3.1-B4-02` 覆盖 |
| UI 与服务端 | 中英文、音效、地图与反馈、人物页已掌握法术与世界印记、统计、自由行动和终局纪事 | 静态渲染与 `vite build` 通过；Express、外部 Gemini 服务和真实浏览器未联调 |

## 内容清点

按运行时生产导出计数。事件按唯一 ID，物品、法术、敌人和 NPC 按目录键。物品实例、临时测试事件、设计稿条目、动态姓名和仅在文案中出场的人物不单独累计。

| 内容 | 数量 | 核对位置与口径 |
| --- | ---: | --- |
| 事件 | **152** | [注册表](../src/game/events/registry.ts)的 `GAME_EVENTS` 与 `GAME_EVENTS_MAP` 各 152，`validateEventRegistry()` 返回 `[]` |
| 事件选项 | **440** | 旧包 67、Batch 2 共 49、V0.3.0 共 324。310 个 `effect`、103 个 `resolve`、27 个隔离。413 个未隔离选项仍受条件限制 |
| 物品 | **49** | [ITEMS_CATALOG](../src/game/data/items.ts)含食物 21、花卉 7、武器 5、药品 4、工具 2、材料 3、遗物 2、法卷 5 |
| 其中武器 | **5** | `category === 'weapon'`。`rusty_dagger`、`hunter_spear`、`ember_blade`、`frost_axe`、`cursed_blade` |
| 法术 | **5** | [SPELLS_CATALOG](../src/game/data/spells.ts)含余烬弹、霜针术、低语缝合、清明结界、深渊凝视。法卷已计入物品 |
| 敌人 | **14** | [ENEMIES_CATALOG](../src/game/data/npcs.ts)含 11 个带 `npcId` 的战斗定义。敌人与 NPC 统计有交集 |
| NPC | **11** | 同文件 `NPCS_CATALOG` 含 7 个唯一、4 个非唯一。巨鹿兼有 NPC 和敌人定义 |
| 其他 | 5 种出身、14 个节点 | [出身](../src/game/data/origins.ts)、[地图](../src/game/data/map.ts)。按连接从营地可达全部节点。另有 3 个烹饪配方、2 个野外制作配方 |

**事件拆分**

| 集合 | 数量 | 对应内容 |
| --- | ---: | --- |
| `legacyEvents.ts` | 24 | 与 HEAD 的 `src/game/data/events.ts` 顶层事件 ID 及顺序一致。包含主线、遗体、成长和延迟等特殊入口 |
| `arcMycelium.ts` | 4 | E01、E03、E07、E12 |
| `arcRavenTrade.ts` | 4 | E05、E06、E11、E13 |
| `v030*.ts` 共 10 包 | 120 | 探索 20、采集 12、生存危机 12、NPC 交易 12、战斗 10、仪式 8、理智 10、跨周目 12、连续剧情 16、非常稀有 8 |

- 按 `weightModel` 分，旧池 24 个，新池 128 个。新池按 `rarity` 分为普通 67、稀有 53、非常稀有 8。其中还有特殊触发限制，不能把注册数当成一次抽取的候选数。
- 全库 6 个 `delayed_only`，其中 1 个来自旧包、5 个来自 V0.3.0。连续剧情 16 个事件分属四条链，各四段。
- 27 个隔离选项全部在 Batch 2。按 `pendingFeatureTag` 分类，未注册物品 14、敌人 5、法术 6、异常状态 1、凯德 E07 分支 1。E07 只剩离开。`balance:pending` 当前为 0，不代表全部设计已定稿。
- 原始设计的 22 个编号仅有 8 个按 `code` 注册。未按编号注册的 14 个和相关前置见[原稿对照](../ROADMAP.md)。V0.3.0 扩展包单独统计。

### 复核数量

在项目根目录使用 Node 24。以下命令直接加载生产目录，不启动服务，不读取玩家存档。

```sh
node --input-type=module -e "
import { GAME_EVENTS as events, GAME_EVENTS_MAP as index, validateEventRegistry } from './src/game/events/registry.ts'
import { ITEMS_CATALOG as items } from './src/game/data/items.ts'
import { SPELLS_CATALOG as spells } from './src/game/data/spells.ts'
import { ENEMIES_CATALOG as enemies, NPCS_CATALOG as npcs } from './src/game/data/npcs.ts'
const count = obj => Object.keys(obj).length
const choices = events.flatMap(e => e.choices)
const pending = events.flatMap(e => e.choices.filter(c => e.pendingFeatureTag || c.pendingFeatureTag || c.condition?.pendingFeatureTag))
console.log({events: events.length, index: count(index), choices: choices.length, pending: pending.length,
  items: count(items), weapons: Object.values(items).filter(i => i.category === 'weapon').length,
  spells: count(spells), enemies: count(enemies), npcs: count(npcs), errors: validateEventRegistry()})
"
```

## 测试证据与限制

本次在 V0.3.1 工作区运行以下验证：
- **回归测试**：运行除并行未完成草稿 `tests/v032-batch3-cross-run-events.test.ts` 外的全部 18 份测试文件，Node 报告 **214 通过，0 失败，0 跳过，0 取消，0 待办**（基准 191 项全部保留无删减）。
- **类型检查**：`npm run lint`（`tsc --noEmit`）对 `src/` 与上述 18 份测试文件 **0 错误**；全量检查仅在未跟踪的并行草稿 `tests/v032-batch3-cross-run-events.test.ts` 报出 5 处类型错误（详见遗留问题）。
- **生产构建**：`npm run build`（`vite build`）退出码 0，正常产出 `dist/`。

| 测试组 | 文件数 | Node 计数 | 本次结果 |
| --- | ---: | ---: | --- |
| `v01-acceptance` | 1 | 1 | 通过（覆盖编号 1–13） |
| `v011-*` | 4 | 36 | 经济、规则、跨代存档、并发和中断通过 |
| `v021-*` | 3 | 73 | 核心规则 34、事件加固 20、R-01 战斗 19 通过 |
| `v022-*` | 4 | 27 | 事件系统 7、Batch 2 事件 8、数值 6、交互 QA 6 通过 |
| `v030-events-expansion` | 1 | 8 | 注册、配额、内容约束、条件、跨代、剧情链、延迟、存读和 120,000 次抽样通过 |
| `v031-storage` / `v031-gameplay` | 2 | 46 | P0 存档身份/旧档恢复、P1 脱困与交易生命周期回归通过 |
| `v031-core-loop` | 1 | 10 | V0.3.1 Batch 1–4（剧毒孢子、战斗锁、防空耗、A1/B1/C1 闭环、锻造扩展接口、V1/跨标签页一致性）通过 |
| `v032-batch1` / `v032-batch2` | 2 | 13 | 独行暗影匿行首施免蓝、尼克斯条件矩阵、咒刃末点耐久击杀、全回钩子与火源优先火把通过 |

[抽样用例](../tests/v030-events-expansion.test.ts)使用种子 `20260303`，120 组构造状态各抽取 1,000 次。新增非延迟事件命中 115/115，五个延迟目标另有父事件调度检查。

**未执行**　Express 启动联调、真实 Gemini 调用、真实浏览器端到端与多标签页实测。现有静态渲染与受控存储测试不能替代实机检查。

## 只读审计发现

以下检查仅在独立 Node 进程中构造状态与内存存储，未接触真实玩家数据。它们是本次补充探查，未加入上面的 145 项回归，也未修改任何实现。优先级和验收建议见[路线图](../ROADMAP.md)。

| 发现 | 复现条件和实际结果 | 证据边界 |
| --- | --- | --- |
| V2 双端缺失提交身份 | 首次成功保存后重读同一角色与世界。两侧同时带错误 `storageCommitId` 返回 `VERSION_CONFLICT`。保持同一版本和角色，将两侧提交 ID 同时设为 `undefined`，异步提交成功，版本从 1 升到 2 | [storage.ts](../src/game/storage.ts) 的 `commitRunAndWorldCore` 有兼容例外。证明调用层存在校验缺口，未发现实际玩家数据丢失 |
| 旧档恢复入口不一致 | 用两键裸 JSON 构造第 1 代世界和第 2 代角色，读回 `MIGRATION_WARNING / INCONSISTENT_LEGACY`。按标题页流程创建新角色并传 `RECOVER_NEW_RUN`，返回 `CORRUPTED_STORAGE` | [TitleCard](../src/components/TitleCard.tsx) 的 `canRecoverIntoWorld` 包括迁移告警，[App](../src/App.tsx) 传恢复模式，存档层仅放行 `MISSING_ACTIVE_RUN` |
| 非战斗恢复判断可能造成卡局 | 在 `wilds_core` 终局事件构造空包、0 体力、5 理智、10 法力、已学低语缝合。行动检测为假，恢复检测为真，终局检查仍为 `PLAYING`。调用 `performCombatSpell` 返回原状态 | [engine.ts](../src/game/engine.ts) 的 `hasAnyStaminaRecoveryOption` 将此法术计为野外出路。未见通用野外施法入口。尚未以自然操作重放整个过程 |
| 交易切图后仍有效 | 流亡猎手从营地移动到 `pine_trail`，固定 RNG 为 0.214 命中马罗。选择 `open_marrow_trade`，再用 0.95 移动到 `hunter_cabin`，当前事件已更换，`state.trade.npcId` 仍为 `marrow` | `moveToMapNode` 和 App 的地图禁用条件都检查战斗。是否允许交易跟随移动需要明确 |
| 事件施法数值差异 | 枚举带单一 `requiredSpellsAny` 的 13 个 V0.3.0 选项。6 个选项按低于目录的法力值仍可结算，见下表 | 用 `enterEvent` 构造选项现场，验证了实际扣费门槛。尚需区分掌握条件、独立交互和实际施法 |
| 世界关系尚未全部串联 | 事件包可见赎回、平怨、解除通缉、消费温和果园等。未见对应的 `pawn_memory`、`trigger_grudge`、`trigger_wanted`、`grant_gentle` 或提前结账签约与领取的生产动作 | [关系模块](../src/game/events/worldRelations.ts)与 [Batch 2 测试](../tests/v022-batch2-events.test.ts)有底层处理和前置构造。E11 首件折扣已有授予与消费路径，需分开评价 |

**法力对照**　数据来自 [法术目录](../src/game/data/spells.ts)及 [V0.3.0 事件包](../src/game/events/packs/)。列出的数值是要求的法力，未抵扣可能获得的回复。

| 法术 | 目录成本 | 事件选项及当前成本 |
| --- | ---: | --- |
| 霜针术 | 10 | `v3_exp_icicles_frost_needle` 4、`v3_cri_ice_frost_spell` 6、`v3_cmb_boar_spell_frost` 8 |
| 低语缝合 | 10 | `v3_for_log_spell_nurture` 6、`v3_cmb_fungoid_mend_soothe` 6 |
| 深渊凝视 | 14 | `v3_san_mirror_abyssal` 6 |

### 工程与技术债

- `engine.ts` 约 2,985 行、`storage.ts` 约 1,796 行、`App.tsx` 约 1,243 行。行动、持久化和事件接入常同时改动。优先补行为回归，再按职责拆分，避免并行重构同一段。
- `package.json` 没有 `test` 脚本，`lint` 只做类型检查。仓库并存 npm 与 Bun 锁文件，未见仓库内 CI 工作流。先确认工具链再变更依赖。
- 数值基准末尾部分“待定”描述已落后于实现，测试名称中的 24 和 32 也只指子集。维护时优先复核代码、断言和实际执行结果。
- 本地运行统计没有被忽略。`.env` 已被忽略，当前索引无此文件，本地可见历史中该精确路径变更次数为 0。仅检查路径和忽略规则，未查看文件内容，不据此宣称历史中不存在任何秘密。

## Git 与工作区差异

| 核对项 | 接手时 | 新增六份文档后 |
| --- | ---: | ---: |
| 已跟踪且未暂存的修改 | 17 | 17 |
| 暂存区变更 | 0 | 0 |
| 未跟踪文件，按 `-uall` 逐文件统计 | 35 | 41 |
| 状态条目合计 | 52 | 58 |

`git diff --shortstat -- server.ts src` 给出 **17 个文件，+4,026 / −2,231 行**。这里不含未跟踪文件。`git diff --check` 对这些跟踪差异通过。Git 提示部分文件下次处理时可能从 LF 转为 CRLF，本次未转换。未跟踪的原始修订稿有 5 行行尾空白，保持原样。

| 范围 | 已核对的文件 |
| --- | --- |
| 已跟踪修改 17 | `server.ts`、`src/App.tsx`，组件 `CharacterTab`、`CombatPanel`、`EndChronicleCard`、`HudAndMemory`、`TitleCard`、`TradePanel`、`WildsMap`，游戏模块 `combat`、`config`、`data/events`、`data/npcs`、`engine`、`sharedCatalog`、`storage`、`types` |
| 未跟踪源码 22 | `actionRules.ts`、`crossRunSummary.ts`、`eventProgress.ts`、`outcomeBadges.ts`，`events/` 下 5 个基础模块和 `packs/` 下 13 个事件包 |
| 未跟踪测试 9 | `v011-persistence-audit`、3 份 `v021-*`、4 份 `v022-*`、`v030-events-expansion` |
| 既有未跟踪资料与数据 4 | [原始设计](design/random-events-design.md)、[修订稿](design/random-events-v021-revision.md)、[平衡表](design/v022-balance-baseline.md)，另有运行时 `data/expedition_stats.json` |
| 本阶段新增 6 | 根目录 `README.md`、`CHANGELOG.md`、`AGENTS.md`、`ROADMAP.md` 和 `docs/PROJECT_STATUS.md`、`docs/ARCHITECTURE.md` |

**主要交付风险**　HEAD 中 `data/events.ts` 直接定义 24 个事件，现已改成转发到未跟踪的 `registry.ts`。该模块静态导入所有事件包。单独提交已跟踪修改会缺失模块。`storage.ts` 也依赖新的进度、行动与关系模块，不能单独摘出覆盖旧版。

### 复核记录

文档写入前后分别检查了已有的 84 个文件，包括 `src/`、`public/`、`tests/`、`docs/design/`、运行统计和根目录的 10 个项目文件。按相同路径顺序计算的内容汇总 SHA-256 一致。未将环境文件、Git 内部数据、依赖或构建目录纳入指纹。两次状态清单的新增项正好是本阶段六份文档。

下次接手可用以下只读命令核对基线。前两条区分本地分支和提交，随后分别核对暂存区、跟踪差异和未跟踪文件。

```sh
git --no-optional-locks status --short --branch --untracked-files=all
git --no-optional-locks log --all --format="%h %cI %s"
git --no-optional-locks diff --cached --name-status
git --no-optional-locks diff --stat -- server.ts src
git --no-optional-locks diff --check -- server.ts src
git --no-optional-locks ls-files --others --exclude-standard
```

## 建议的分批提交方案

以下仅为审阅和后续提交建议。未暂存、提交、推送或切换分支。先与 Antigravity 核对最新文件归属。每批须在能代表该批内容的独立环境验证，当前全工作区通过不能证明中间版本通过。

| 批次 | 建议范围 | 依赖与检查 |
| --- | --- | --- |
| 1 设计依据 | 现有 `docs/design/` 三份资料 | 保留原稿与提案状态。检查本机绝对链接和行尾空白，另行协调修改 |
| 2 自由行动协议 | `server.ts` 与 `src/game/sharedCatalog.ts` | 一起核对响应白名单、无密钥回退和旧客户端字段。客户端重算依赖第 3 批，若无法保持中间兼容就合并 |
| 3 核心与存档 | `types`、`config`、`actionRules`、`combat`、`engine`、`storage`、`eventProgress`、`outcomeBadges`、`data/events`、`data/npcs`、事件基础模块及 `legacyEvents`。同时纳入 `App.tsx`、存档与战斗相关 UI、`v011-persistence-audit`、`v021-*`、`v022-events-system` | 保持所有导入闭合。按代码段拆分注册表时，本批只接入旧池，保留其 24 个 ID 和顺序。检查旧档、双信封、终局、体耗、AI 权限及旧池对照 |
| 4 Batch 2 与配套界面 | `arcMycelium`、`arcRavenTrade` 及对应注册段，`crossRunSummary`、人物、交易、地图、反馈相关组件和 App 对应调用，`v022-batch2-*`、`v022-gameplay-qa-fixes` | 依赖第 3 批。核对 32 个事件子集、27 项隔离、实例转移、交易折扣与静态渲染。组件新属性需和调用方一起提交 |
| 5 V0.3.0 扩展 | 10 个 `v030*.ts` 包、全部对应注册段、版本标签、配套类型与 `v030-events-expansion.test.ts` | 与内容负责人确认。核对 152 个 ID、分类配额、延迟和剧情链，再跑全量测试及生产构建 |
| 6 长期维护资料 | 本阶段六份文档 | 按实际提交后的 HEAD、计数和测试结果刷新交接。检查相对链接及版本表述 |

第 3–5 批涉及共享文件的不同代码段。若不能安全拆开 `registry.ts`、类型、引擎和 App，建议将这三批作为一个完整可运行的提交，仍按上表分组审阅。禁止为拆批而回退或覆盖当前磁盘成果。运行计数、密钥、依赖目录和构建产物不入批次。

## 每次交接如何更新

先记录当次分支、HEAD、应用版本和未跟踪范围。按上方命令重算目录，运行类型检查与测试，注明新增用例、失败、未跑项目和环境。随后更新模块边界、决策状态、正在编辑的文件和下一步负责人。保留本次审计作为有明确基线的记录，新的检查不要沿用旧结果。

| 基线 | 负责方与范围 | 结果 | 待接续 |
| --- | --- | --- | --- |
| `01ebbea` 上的 V0.3.0 工作区 | Codex，首轮文档与只读审计 | 六份中文文档，类型检查及 145 项通过 | 已由后续提交合并 |
| `a80d6c5` 上的 V0.3.1 工作区 | Antigravity，V0.3.1 Batch 1–4 核心玩法完善（A1/B1/C1） | 18 份测试 214/214 通过、`vite build` 通过、4 份维护文档更新 | 并行负责人修复未跟踪 `tests/v032-batch3-cross-run-events.test.ts`；真实浏览器实机验收与 V0.4.0 扩展 |
