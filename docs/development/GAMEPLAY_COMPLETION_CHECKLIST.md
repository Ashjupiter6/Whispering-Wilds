# Whispering Wilds — 核心玩法完成度清单（Gameplay Completion Checklist）

> **建立日期**：2026-12-19
> **当前发布候选分支**：`release/v0.4.0-rc1`（基于已集成 P0 修复 `cfc49f5` 的 `integration/v040-full`；`APP_VERSION = 'V0.4.0'`；历史 `main` 基线、全部旧分支/worktree 与两份 Rev 2.1 设计原稿完整保留）
> **状态口径**：`NOT STARTED`（未开始）· `IN PROGRESS`（进行中）· `IMPLEMENTED`（已实现待验收）· `VERIFIED`（已通过对应自动化测试与真实浏览器端到端验收）· `BLOCKED`（依赖未批准设计/冻结项）

---

> **V0.4.0 RC1 最终验收总览（2026-12-19）**：全部核心玩法、终局双形态 BOSS、6 条胜利结局、存档与并发安全防线及全部 4 项 QA 登记缺陷（`DEF-001`～`DEF-004`）均已在 `release/v0.4.0-rc1` 完成修复并通过真实浏览器（`Chromium 161.0.8219.4`）最终验收：
> - **目录闭环（`VERIFIED`）**：物品 106 件、法术 20 个（含 `dragon_roar`）、敌人/BOSS 31 种（含双形态最终 BOSS `boss_wilds_heart_form1` → `form2`）、统一配方 30 个（全量零套利）、事件 192 个 / 560 选项、`validateEventRegistry()` 返回 `[]`。
> - **27 项隔离解封（`VERIFIED`）**：`arcMycelium.ts`（14/14）与 `arcRavenTrade.ts`（13/13）全部解封，`pendingFeatureTag` 残留 **0**。
> - **终局与六结局（真实浏览器 `VERIFIED`）**：`QA-03` 全 6 条结局 6/6 真实通关（含双形态转阶段、二形态龙吟四海、负向声誉门槛拦截与结局后回第 2 代标题页选出身继承测绘），0 控制台/页面/请求错误。
> - **存档安全与双语响应式（真实浏览器 `VERIFIED`）**：`QA-04` 刷新恢复、双标签页自动同步、旧标签页冲突拦截、死后禁续关 4/4 `VERIFIED`；`QA-05` 桌面/移动双语 20 屏 0 溢出 0 泄漏且版本显示 `V0.4.0`。UI 视觉重构保持暂缓至下一阶段，当前暂停等待最终发布批准。

> 第一阶段历史集成复核见[第一阶段审计报告](V040_PHASE1_INTEGRATION_AUDIT.md)。下方正文保留各阶段基线审计轨迹以便追溯。

## 零、真实开发基线审计快照

### 1. Git、Worktree 与工作区核对

| 项 | 实际观测结果 |
| --- | --- |
| 基线分支 / HEAD | `main` @ `6ea17b0`（领先 `origin/main` `3b7f5e7` 13 个提交） |
| 当前开发分支 | `feat/v040-gameplay-completion`（从 `6ea17b0` 切出） |
| 保留未暂存设计稿 | `docs/design/README.md`、`docs/design/v040-survival-crafting-spec.md`（V0.4.0 Rev 2.1 终审修订版，保留原样不覆盖） |
| 既有 Worktree（只读保留） | `fix/v032-batch2-1` (`08832ce`)、`fix/v032-batch4` (`5ebaf88`)、`integration/v032` (`52de5f1`)、**`fix/v032-browser-qa` (`6ea17b0`，含 Codex 未提交的 V0.3.2 浏览器 QA 修复与 `tests/v032-qa-*.test.ts`)** |
| 基线检查 | `npm run lint` (`tsc --noEmit`) **0 错误**；`npm test` **26 文件 307/307 通过**；`npm run build` **通过**；`validateEventRegistry()` 返回 **`[]`** |

### 2. 生产注册表基线统计（`6ea17b0`）

| 目录 | 数量 | 源码位置 |
| --- | ---: | --- |
| 事件 / 选项 / 隔离项 | 152 / 442 / 27 | `src/game/events/registry.ts`、`src/game/events/packs/` |
| 物品总计 | 49 | `src/game/data/items.ts`（食物 21、花卉 7、武器 5、药品 4、工具 2、材料 3、遗物 2、法卷 5） |
| 制作配方 | 5 | `src/game/data/items.ts`（烹饪 3：`COOKING_RECIPES`；锻造 2：`FIELD_CRAFT_RECIPES`） |
| 法术 | 5 | `src/game/data/spells.ts`（`ember_bolt`/`frost_needle`/`whisper_mend`/`lucid_ward`/`abyssal_gaze`） |
| 敌人 | 14 | `src/game/data/npcs.ts`（普通 4、精英 3、首领 1、唯一 NPC 6） |
| NPC | 11 | `src/game/data/npcs.ts`（唯一 7、非唯一 4；巨鹿兼具唯一 NPC `giant_elk` 与首领 `boss_giant_elk`） |
| 出身 / 地图节点 | 5 / 14 | `src/game/data/origins.ts`、`src/game/data/map.ts` |

### 3. 已识别的设计与现状差异 / 待协调事项

| 编号 | 类别 | 现状与差异 | 处理策略 |
| --- | --- | --- | --- |
| G-01 | 交易库存漏洞 | `npc_marrow_encounter` 同遭遇关闭 `TradePanel` 后重开 `open_marrow_trade` 会重建会话刷新限购库存（Codex 已在 `fix/v032-browser-qa` 并行修复 `tests/v032-qa-shop.test.ts`） | Batch 4 中核对并在不破坏兼容的前提下确保同遭遇不刷新限购库存 |
| G-02 | V0.3.2 浏览器 QA 缺陷 | 英文地图 `(呼唤10)`、英文战斗面板 `(耐久)`、地图调查原始 `[[物品]]` 标记、`v030SurvivalCrises.ts` 两处双条件遗漏、`lineage`/`塊根` 文案（Codex 在 `fix/v032-browser-qa` 并行处理） | 不覆盖并行分支；待合并时避免冲突 |
| G-03 | Batch 2 27 项隔离 | 14 项 `item:unregistered`、5 项 `enemy:unregistered`、6 项 `spell:*`、1 项 `status:unregistered`、1 项 `companion:kael_e07` | Batch 5 仅审慎核查**全部依赖与平衡已批准**的 `item:unregistered`；任何含未定价格/未批准敌怪/法术/状态的选项继续隔离 |
| G-04 | 终局材料与二期内容 | `tree_heart`/`nightmare_matter`/`soul_fragment`/螳螂神组件及二期大量敌怪/武器/法术仍处 `BLOCKER A/D` 冻结态 | 全部标记为 `BLOCKED`，等待负责人批准正式数值与规则后再解封 |

---

## 一、已有核心系统基线（V0.3.2）

| 模块 | 状态 | 代码位置 | 依赖关系 | 测试文件 | 剩余问题 |
| --- | --- | --- | --- | --- | --- |
| 探索、移动、调查、休整、五维资源、荒野呼唤 | VERIFIED | `src/game/engine.ts`, `src/game/actionRules.ts`, `src/game/config.ts`, `src/game/data/map.ts` | `types.ts`, `origins.ts` | `tests/v01-acceptance.test.ts`, `tests/v021-core-rules.test.ts`, `tests/v031-gameplay.test.ts`, `tests/v031-core-loop.test.ts` | 地图调查横幅富文本与 EN 深度标签见 G-02 |
| 纯文字回合制战斗、法术、Shadow Meld、咒刃 | VERIFIED | `src/game/combat.ts`, `src/game/data/spells.ts`, `src/components/CombatPanel.tsx` | `actionRules.ts`, `items.ts`, `npcs.ts` | `tests/v021-r01-combat.test.ts`, `tests/v032-batch1-p0-fixes.test.ts`, `tests/v032-batch2-combat-survival.test.ts`, `tests/v032-batch21-combat.test.ts` | V0.4.0 需接入战斗药水限次、三计时域与涂层 |
| 武器耐久、修复、强化与线性售卖折价 | VERIFIED | `src/game/data/items.ts`, `src/game/engine.ts`, `src/components/TradePanel.tsx` | `config.ts`, `combat.ts` | `tests/v032-batch4-trade.test.ts`, `tests/v032-batch4-economy-loot.test.ts` | 无高危缺陷 |
| 跨代遗体继承、唯一 NPC 永久死亡、商队通缉与双销账 | VERIFIED | `src/game/engine.ts`, `src/game/events/worldRelations.ts`, `src/game/eventProgress.ts` | `storage.ts`, `events/packs/*` | `tests/v032-batch3-cross-run-events.test.ts`, `tests/v032-caravan-clearance.test.ts` | 无高危缺陷 |
| V0.1 裸 JSON 兼容、V2 双信封、Web Locks 与并发冲突保护 | VERIFIED | `src/game/storage.ts`, `src/App.tsx` | `types.ts`, `eventProgress.ts` | `tests/v011-persistence-audit.test.ts`, `tests/v031-storage.test.ts` | V0.4.0 需补齐新字段归一化与防回退 |

---

## 二、第一阶段：V0.4.0 生存与制作系统（依据已批准 Rev 2.1 规格）

### Batch 1：材料与药水

| 功能项 | 状态 | 代码位置 | 依赖关系 | 测试文件 | 剩余问题 |
| --- | --- | --- | --- | --- | --- |
| 10 种新增材料注册（`pine_resin` 等 9 材料 + `reinforced_coating`） | VERIFIED | `src/game/types.ts`, `src/game/data/items.ts` | 保留既有 3 材料 ID | `tests/v040-batch1-potions-coating.test.ts` | 无 |
| 11 种新增药水注册（合计 15 件 `medicine` 物品） | VERIFIED | `src/game/types.ts`, `src/game/data/items.ts`, `src/game/config.ts` | 保留既有 4 药品 ID | `tests/v040-batch1-potions-coating.test.ts` | 无 |
| 统一药水使用接口、即时效果与空耗拦截（含强效宁神独立刷新 `invigoratedSanityGuardActions`、净化随机清 1 诅咒） | VERIFIED | `src/game/engine.ts`, `src/game/config.ts` | `applySanityDelta`, `supplyUseError`, `useSupplyItem` | `tests/v040-batch1-potions-coating.test.ts` | 无 |
| 三类独立互斥计时域（`exploration_action` / `combat_round` / `combat_encounter`）与 `settleCombatExitModifiers` 唯一出口收敛 | VERIFIED | `src/game/types.ts`, `src/game/combat.ts`, `src/game/engine.ts` | `applyActionTick`, `finalizeCombatVictory`, `attemptCombatRetreat`, `finalizeDeathCheck` | `tests/v040-batch1-potions-coating.test.ts` | 无 |
| 战斗内每回合最多 1 瓶药水（不消耗战斗回合） | VERIFIED | `src/game/combat.ts`, `src/game/engine.ts`, `src/components/InventoryTab.tsx` | `CombatState.medicineUsedThisRound` | `tests/v040-batch1-potions-coating.test.ts` | 无 |
| 同类药水增益不叠加/刷新规则、50% 百分比减伤上限与最低 1 伤保护 | VERIFIED | `src/game/config.ts`, `src/game/engine.ts`, `src/game/combat.ts` | `BLESSING_CURSE_PARAMS`, `POTION_RULES` | `tests/v040-batch1-potions-coating.test.ts` | 无 |
| 血犬血清特殊机制（HP ≤ 4 拦截、×1.25 物理伤害、每回合限 1 次 +2 HP 吸血、致死截断） | VERIFIED | `src/game/combat.ts`, `src/game/engine.ts` | `CombatState.bloodhoundHealTriggeredThisRound` | `tests/v040-batch1-potions-coating.test.ts` | 无 |
| 强化涂层（`applyCoatingToWeapon`、禁重涂、原位保留实例、`coatedWeaponInstanceIdsThisCombat` 换装按实例扣减） | VERIFIED | `src/game/types.ts`, `src/game/combat.ts`, `src/game/engine.ts`, `src/components/InventoryTab.tsx`, `src/App.tsx` | `InventoryItem` 涂层字段、`CombatState` | `tests/v040-batch1-potions-coating.test.ts`, `tests/v040-batch2-crafting.test.ts` | 无 |

### Batch 2：统一制作系统（25 个配方）

| 功能项 | 状态 | 代码位置 | 依赖关系 | 测试文件 | 剩余问题 |
| --- | --- | --- | --- | --- | --- |
| 统一配方注册表 `CRAFT_RECIPES`（烹饪 3 + 锻造整备 8 + 炼金 14 = 25） | VERIFIED | `src/game/types.ts`, `src/game/data/items.ts` | Batch 1 全部新增材料与药水；保留 `COOKING_RECIPES` 与 `FIELD_CRAFT_RECIPES` 兼容导出 | `tests/v040-batch2-crafting.test.ts` | 无 |
| 统一接口 `attemptCraftRecipe` + 预览 `previewCraftRecipe`（确定性、失败零副作用、营地/猎屋炼金免体、野外扣体、火源优先级、不可堆叠择优、战斗封锁） | VERIFIED | `src/game/engine.ts` | `consumeBestCandidateInstance`, `pickFireSourceInstance`, `actionStaminaError` | `tests/v040-batch2-crafting.test.ts` | 无 |
| 全量 25 配方经济套利不变量与生肉库存守卫验证 | VERIFIED | `src/game/data/items.ts`, `src/game/data/npcs.ts` | Rev 2.1 D2 经济口径 | `tests/v040-batch2-crafting.test.ts` | 无 |
| 行囊页三工站基础制作控件与涂层按钮（不做视觉重构） | VERIFIED | `src/components/InventoryTab.tsx`, `src/App.tsx` | `attemptCraftRecipe`, `applyCoatingToWeapon` | `tests/v040-batch2-crafting.test.ts` | 无 |

### Batch 3：材料获取与掉落

| 功能项 | 状态 | 代码位置 | 依赖关系 | 测试文件 | 剩余问题 |
| --- | --- | --- | --- | --- | --- |
| 敌人新增材料与药水独立掷点，保留原池概率和新增物品在混合池中的实际掉率 | VERIFIED | `src/game/data/npcs.ts`, `src/game/combat.ts` | Batch 1 物品注册 | `tests/v040-batch3-drops-gathering.test.ts`, `tests/v032-batch4-economy-loot.test.ts` | 无 |
| 巨鹿方案 A：`boss_giant_elk`（唯一 NPC `giant_elk`）首次击败与 `elk_meat` 并行保底掉 1 件 `giant_elk_antler` 并写 `boss_giant_elk_first_antler_claimed` | VERIFIED | `src/game/combat.ts`, `src/game/eventProgress.ts`, `src/game/crossRunSummary.ts`, `src/game/config.ts` | `WorldHistory.worldFlags`, `slainUniqueNpcIds` | `tests/v040-batch3-drops-gathering.test.ts` | 不重生、不实现 35% 非唯一巨兽分支 |
| 分层节点调查采集（L0–L1 / L2 / L3–L5 材料分布，每局每节点限 1 次） | VERIFIED | `src/game/engine.ts`, `src/game/config.ts` | `investigatedNodeIds` | `tests/v040-batch3-drops-gathering.test.ts` | 保留尼克斯低理智调查加成 |

### Batch 4：商人和交易

| 功能项 | 状态 | 代码位置 | 依赖关系 | 测试文件 | 剩余问题 |
| --- | --- | --- | --- | --- | --- |
| 商人基础/高级材料与药水库存、派系特产与 `wildsCall >= 30/35` 门控、堆叠物限购 2 件 | VERIFIED | `src/game/data/npcs.ts` | Batch 1–3，确保 3 种生肉绝不入库 | `tests/v040-batch4-trade-merchants.test.ts`, `tests/v040-batch2-crafting.test.ts` | 无 |
| 修复/防堵同一次遭遇关闭后重复开启交易刷新限购库存漏洞 | VERIFIED | `src/game/engine.ts`, `src/game/types.ts`, `src/game/data/npcs.ts`, `src/game/eventProgress.ts` | 同场库存采用 `encounterShop.remaining`，旧已购数仅在读档时换算 | `tests/v040-batch4-trade-merchants.test.ts`、`tests/v040-integration-trade.test.ts`、`tests/v032-qa-shop.test.ts` | 已验证两个父版本的开关店存档 |

### Batch 5：跨周目事件与世界关系

| 功能项 | 状态 | 代码位置 | 依赖关系 | 测试文件 | 剩余问题 |
| --- | --- | --- | --- | --- | --- |
| 核查 152 事件、27 项隔离、蘑菇/渡鸦事件链、延迟事件、世界标记（含巨鹿首掉标记跨代摘要）与带涂层遗体 E01 转移 | VERIFIED | `src/game/events/packs/arcMycelium.ts`, `src/game/events/packs/arcRavenTrade.ts`, `src/game/events/registry.ts`, `src/game/crossRunSummary.ts` | 逐项核查全部 14 项 `item:unregistered` 仍各自依赖冻结终局材料/未注册武器敌怪或待定稿平衡数值，依规保持 27 项全量隔离 | `tests/v040-batch5-events-relations.test.ts`, `tests/v022-batch2-balance.test.ts`, `tests/v030-events-expansion.test.ts` | 14 项 `item:unregistered` 与其余 13 项隔离需待二期敌怪/武器/法术/数值定稿后解封 |

### Batch 6：存档兼容与整合收尾

| 功能项 | 状态 | 代码位置 | 依赖关系 | 测试文件 | 剩余问题 |
| --- | --- | --- | --- | --- | --- |
| V0.1 裸 JSON / V2 双信封兼容、`TimedModifier.durationUnit` 归一化、武器涂层实例保存与遗体继承、旧战斗存档回合字段初始化与终局清理、`boss_giant_elk_first_antler_claimed` 与同遭遇限购防回退、多标签页冲突保护 | VERIFIED | `src/game/storage.ts`, `src/game/engine.ts` | Batch 1–5，零 Schema 破坏 | `tests/v040-batch6-storage-integration.test.ts` | 无 |

---

## 三、第二阶段：设计档案全量内容核查（冻结状态审计）

> 下列清单对照仓库生产代码（`src/game/data/`）与设计档案（`docs/design/random-events-v021-revision.md`、`v022-balance-baseline.md`、`v040-survival-crafting-spec.md`）逐项核实。**标为 `BLOCKED` 的对象尚无已批准权威数值/组件规格或受 `BLOCKER A/D` 冻结，未获负责人批准前严禁擅自解封或臆造数值。**

### 1. 敌人生态

| 目标名称 | 分级 | 状态 | 代码位置 / 现状 | 依赖与阻断说明 |
| --- | --- | --- | --- | --- |
| 野猪 | 普通 | VERIFIED | `src/game/data/npcs.ts` (`wild_boar`) | 已注册、有必掉 `boar_meat`，Batch 3 追加 `boar_hide` |
| 雪人 | 普通/精英 | VERIFIED | `src/game/data/npcs.ts` (`hunting_yeti`, 精英) | 已注册、必掉 `yeti_meat` + 延迟狩猎链，Batch 3 追加 `frost_core`/`bone_material` |
| 会说话/说脏话的蘑菇 | 唯一 NPC/精英 | VERIFIED | `src/game/data/npcs.ts` (`talking_mushroom` / `enemy_npc_mushroom`) | 已注册成长链与战斗，E03 菌圈已接入 |
| 巨鹿 | BOSS / 唯一 NPC | VERIFIED（V0.4.0 扩展中） | `src/game/data/npcs.ts` (`giant_elk` / `boss_giant_elk`) | 方案 A 保持唯一不重生，Batch 3 接入首掉 `giant_elk_antler` |
| 鸟群 (`bird_flock`) / 骷髅剑士 (`skeleton_swordsman`) | 普通 | IMPLEMENTED | `src/game/data/npcs.ts`, `src/game/combat.ts`, `src/game/events/packs/v040Phase2Batch1.ts` | Phase 2 Batch 1 数值已批准，单测/实机路径/平衡矩阵通过；待真实浏览器验收后升格 `VERIFIED` |
| 猴子 (`monkey`) / 暗裔小鬼 (`darkkin_imp`) | 普通 | IMPLEMENTED | `src/game/data/npcs.ts`, `src/game/combat.ts`, `src/game/events/packs/v040Phase2Batch2.ts` | Phase 2 Batch 2 已落地（藏金不透支/暗裔无视防御+理智损耗）与自然入口；待真实浏览器验收 |
| 血犬 (`bloodhound`) / 荆棘丛 (`thorn_bush`) | 精英 | IMPLEMENTED | `src/game/data/npcs.ts`, `src/game/combat.ts`, `src/game/events/packs/v040Phase2Batch1.ts` | Phase 2 Batch 1 数值已批准（血犬暂不削弱），单测/存档续战/平衡矩阵通过；待真实浏览器验收 |
| 暗裔剑魔 (`darkkin_blade_fiend`) / 西瓜虫 (`pillbug`) / 野猪王 (`boar_king`) / 雪王 (`snow_king`) | 精英 | IMPLEMENTED | `src/game/data/npcs.ts`, `src/game/combat.ts`, `src/game/events/packs/v040Phase2Batch2.ts` | Phase 2 Batch 2 已落地（暗裔穿透/偶数缩壳/半血狂怒/每三击扣体）与自然入口；待真实浏览器验收 |
| 螳螂神 | 精英 | BLOCKED | 未注册 | 双臂组件与终局掉落受 `BLOCKER D` 终局冻结 |
| 渡鸦 / 暗影大人 / 树人 / 最终 BOSS | BOSS | BLOCKED | 未注册 | 无已批准 BOSS 数值、阶段与终局掉落；树人/树心受 `BLOCKER D` 冻结 |
| 全知头骨 | 稀有敌人 | BLOCKED | 未注册 | 关联未注册事件 E17，即死概率与精英奖励未定稿 |

### 2. 武器系统

| 目标名称 | 状态 | 代码位置 / 现状 | 依赖与阻断说明 |
| --- | --- | --- | --- |
| 咒刃 (`cursed_blade`) | VERIFIED | `src/game/data/items.ts` | 成长事件、零体耗、击杀回理智、理智上限惩罚已闭环 |
| 火把 (`pine_torch`) | VERIFIED（工具/火源） | `src/game/data/items.ts` | 已注册为 `tool` 兼火源（5 耐久）；是否作武器未批准 |
| 既有武器（`rusty_dagger` / `hunter_spear` / `ember_blade` / `frost_axe`） | VERIFIED | `src/game/data/items.ts` | 耐久、强化、修复、折价已闭环；Batch 2 增加后三者配方 |
| 朽木棍 (`rotten_club`) / 骨刺 (`bone_spike`) / 猎刃 (`hunter_blade`) / 荆鞭 (`thorn_whip`) | IMPLEMENTED | `src/game/data/items.ts`, `src/game/combat.ts`, `src/game/engine.ts`, `src/game/events/packs/v040Phase2Batch1.ts` | Phase 2 Batch 1 数值已批准，单测/实机路径通过；待真实浏览器验收后升格 `VERIFIED` |
| 骇人骨棒 (`grim_bone_club`) / 雪王肾结石 (`snow_king_stone`) / 仪式匕首 (`ritual_dagger`) / 手术刀 (`scalpel`) / 泣血 (`weeping_blood`) / 暗仪刺刀 (`dark_ritual_bayonet`) | IMPLEMENTED | `src/game/data/items.ts`, `src/game/combat.ts`, `src/game/events/packs/v040Phase2Batch2.ts` | Phase 2 Batch 2 已落地（按实例首击/满血/残血/低理智词条）与自然入口；待真实浏览器验收 |
| 黑檀木棒 / 鹿角战刃 / 噬魂鞭笞者 / 螳螂神双刃 / 生命 | BLOCKED | 未注册 | 全部受终局材料（树心/巨鹿角配方/灵魂碎片/双臂组件）与终局冻结约束，暂不解封 |

### 3. 法术系统

| 目标名称 | 状态 | 代码位置 / 现状 | 依赖与阻断说明 |
| --- | --- | --- | --- |
| 既有 5 法术（余烬弹 / 霜针术 / 低语缝合 / 清明结界 / 深渊凝视） | VERIFIED | `src/game/data/spells.ts` | 学习法卷、战斗独立伤害/治疗/冻结、事件施法均已验证 |
| 乏力 (`weaken`) / 强力 (`empower`) / 屏障 (`barrier`) / 爆炎 (`fireblast`) | IMPLEMENTED | `src/game/data/spells.ts`, `src/game/data/items.ts`, `src/game/combat.ts`, `src/game/events/packs/v040Phase2Batch1.ts` | Phase 2 Batch 1 数值已批准，单测/实机路径通过；E01 `e01_melt_with_fireblast` 保持隔离；待真实浏览器验收 |
| 反转术式 (`reverse_technique`) / 暗蚀 (`dark_erosion`) / 影子 (`shadow`) / 你是猪 (`you_are_pig`) / 暴风雪 (`blizzard`) / 刀刃之舞 (`blade_dance`) | IMPLEMENTED | `src/game/data/spells.ts`, `src/game/data/items.ts`, `src/game/combat.ts`, `src/game/events/packs/v040Phase2Batch2.ts` | Phase 2 Batch 2 已落地（满血无流血拒用/低理智加伤/闪避反击/普通禁反击/非首领冻结/3×6 无武器击杀）与自然入口；既有 27 项隔离均未解封；待真实浏览器验收 |
| 荒野祝福 (`wilds_blessing`) / 丰饶 (`abundance`) / 炼金术 (`alchemy`) / 魅力 (`charm`) | IMPLEMENTED | `src/game/data/spells.ts`, `src/game/data/items.ts`, `src/game/actionRules.ts`, `src/game/engine.ts`, `src/game/data/npcs.ts`, `src/game/storage.ts`, `src/game/events/packs/v040Phase2Batch3.ts` | Phase 2 Batch 3 已落地 4 法术、4 法卷、4 自然学习入口、角色页非战施法与交易魅力横幅、防无收益刷新与 V0.1/V2 读档兼容；`UNINTEGRATED_SPELL_IDS` 已清零；待真实浏览器验收后升格 `VERIFIED` |
| 龙吟四海 | BLOCKED | 未注册 | 受终局冻结约束，暂不解封 |

### 5. 现有 27 项隔离依赖核查清单（暂未解封；详表见 [EVENT_UNBLOCK_DECISION_TABLE.md](EVENT_UNBLOCK_DECISION_TABLE.md)）

| 分类 | 数量 | 选项 ID 与核查说明 |
| --- | ---: | --- |
| 实体依赖已满足，待负责人统一裁定事件数值/规则后可解封（原 18 项 + Batch 3 魅力 2 项） | 20 | `e01_scrape_resin`、`e01_melt_with_fireblast`（须排除树心）、`e01_extract_life_essence`、`e03_cast_you_are_pig`、`e03_feed_life_essence`、`e05_buy_rare_goods`、`e05_probe_with_charm`（Batch 3 新增满足）、`e06_buy_cage_pillbug`、`e06_buy_cage_imp`（不含未注册暗影焰）、`e06_raid_caravan`、`e07_cut_vines`、`e07_purify_reverse_technique`（须裁定反转术式是否作剧情止血/净化）、`e07_purify_life_essence`、`e11_buy_wax_crate`、`e11_inspect_with_charm`（Batch 3 新增满足）、`e12_dig_demon_flower`、`e12_soothe_thorn_whip`、`e13_grudge_ambush`（须联动渡鸦记仇源）、`e13_sign_early_checkout_shadow`（待定返利与营地消费入口）、`e13_sign_early_checkout_low_sanity`（待定返利与营地消费入口） |
| 仍缺未注册实体/冻结依赖，继续硬阻塞 | 7 | `e01_melt_with_torch`（缺树心）、`e03_scold_back_low_sanity`（缺特殊状态）、`e05_pawn_memory`（缺灵魂碎片）、`e05_rob_pile`（缺渡鸦 BOSS）、`e07_betray_loot`（缺灵魂与恶咒）、`e07_kael_companion_assist`（凯德 E07 剧情待定）、`e13_buy_obituary_slip`（缺灵魂与讣告物品定义） |

### 4. NPC、阵营、事件与终局

| 目标项 | 状态 | 代码位置 / 现状 | 依赖与阻断说明 |
| --- | --- | --- | --- |
| 5 大阵营声誉、7 唯一 NPC（艾琳/林/凯德/马罗/尼克斯/巨菇/巨鹿）与 4 非唯一行商/派系商人、商队通缉双销账 | VERIFIED | `src/game/data/npcs.ts`, `src/game/events/worldRelations.ts` | 已形成声誉、同行、杀戮气息、通缉与永久死亡闭环 |
| 无名医师（E04/E19）、渡鸦（E05/E13 完整链）、暗影大人（E16）、隐藏阵营、E02/E08–E10/E14–E22、新结局与最终 BOSS | BLOCKED | E05/E13 仅部分接入；其余 14 个原稿编号未注册 | 受 `BLOCKER A/D`、未注册敌怪/法术/终局材料及 `v022-balance-baseline.md` 待定槽位阻断，须待负责人逐项定稿解封 |
