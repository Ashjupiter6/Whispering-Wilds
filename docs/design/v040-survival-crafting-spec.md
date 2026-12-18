# Whispering Wilds V0.4.0 生存物资与制作系统设计规格（Rev 2 终审定稿）

> **文档状态**：项目负责人已批准（2026-12-18）· Rev 2 终审定稿
> **对应工程基线**：`main` 分支 `3b7f5e7` + V0.3.1-B1 工作区（`APP_VERSION = 'V0.3.1'`，既有 49 件物品、5 法术、152 事件、191+4 项自动化测试）
> **硬性边界**：
> - 保留纯文字战斗与现有行囊/战斗面板，**绝不新增图形战斗界面、敌人立绘或战斗动画**。
> - 保留既有 4 种药品 ID、3 种材料 ID、3 个烹饪配方与 2 个野外锻造配方。
> - 终局材料（`BLOCKER D` 未定高阶材料/组件）保持冻结；**不解除 `item:unregistered` 以外的任何 `pendingFeatureTag` 隔离项**。
> - 死亡不可复活，普通死亡留下实例化遗体，荒野吞噬无遗体无遗物；巨鹿维持唯一 NPC（方案 A），不允许跨周目重生。

---

## 零、Rev 2 修订与终审裁定记录

| 编号 | 裁定项 | 最终规则 |
| --- | --- | --- |
| R1 | 配方总数 | 确认为 **25 个**（烹饪 3 + 锻造整备 8 + 炼金 14），全量纳入经济套利不变量测试 |
| R2 | 战斗内药水限次 | 战斗中**每回合最多使用 1 瓶药水**（含全部 `category === 'medicine'` 物品），使用后**不消耗战斗回合** |
| R3 | 同类药水增益规则 | 同类增益（相同 `modifier.id`）**不叠加倍率、不累加时长**；未满时长时允许重复饮用并刷新至标准时长，满时长且无其他即时收益时拦截空耗 |
| R4 | 强化涂层规则 | 已有有效涂层（`coatingCombatsLeft > 0`）时**禁止重复涂抹**；涂抹必须原位保留武器实例 ID、强化等级、使用次数、装备绑定及 `legacyRecreated` |
| R5 | 三类计时域与终局结算 | 统一拆分为 `exploration_action` / `combat_round` / `combat_encounter` 三套互斥计时域，明确胜利、撤退、死亡全路径的唯一扣减收敛点 |
| R6 | 巨鹿与巨鹿角（方案 A） | 巨鹿维持 `isUnique: true`，**不允许跨周目重生**；首次击败保底掉落 1 件 `giant_elk_antler`；35% 后续概率掉落仅作为未来非唯一巨兽的扩展规则，**不在 V0.4.0 实现** |
| R7 | 血犬血清单回合吸血上限 | 血犬血清吸血效果**每个战斗回合最多触发 1 次**，不因多段攻击（如甘蔗追加打击、猎人同行辅助）或群体攻击重复回血 |
| R8 | 旧存档兼容与终局清理 | 明确旧存档缺失 `medicineUsedThisRound` 等战斗回合级字段时的读档初始化为 `false`，以及战斗终局随 `state.combat = null` 完整清理的规则 |

---

## 一、材料注册表（Material Registry）

保留既有 3 种材料 ID，新增 10 种 V0.4.0 材料，优先满足 `arcMycelium.ts` 与 `arcRavenTrade.ts` 中可安全解封的 `item:unregistered` 隔离项。

| 状态 | ItemId | 名称（中 / En） | 稀有度 | 堆叠 | 基础价 | 卖价 (`0.55×`) | 主要用途与关联隔离项 |
| --- | --- | --- | --- | --- | ---: | ---: | --- |
| 既有保留 | `scrap_metal` | 废铁零件 / Scrap Metal | 普通 | 是 | 8 | 4 | 锻造匕首/长矛/战斧/磨刀石 |
| 既有保留 | `whetstone` | 磨刀石 / Whetstone | 普通 | 是 | 12 | 6 | 武器修复 +4 耐久（满耐久拦截） |
| 既有保留 | `enhance_stone` | 秘银锻石 / Runed Forge Stone | 稀有 | 是 | 26 | 14 | 武器强化 +2 攻（上限 +3）、锻造余烬之刃/涂层 |
| V0.4.0 新增 | `pine_resin` | 松脂 / Pine Resin | 普通 | 是 | 6 | 3 | 炼金溶剂、绑扎火把/绷带、锻造涂层；关联 E01/E11 |
| V0.4.0 新增 | `tough_vine` | 坚韧藤蔓 / Tough Vine | 普通 | 是 | 8 | 4 | 制作绷带/长矛、炼制静林露；关联 E01/E12 |
| V0.4.0 新增 | `charcoal` | 木炭 / Charcoal | 普通 | 是 | 5 | 2 | 制作火把、炼制净化/血犬药剂；关联 E13 |
| V0.4.0 新增 | `boar_hide` | 粗韧猪皮 / Boar Hide | 普通 | 是 | 10 | 5 | 炼制铁皮药剂、交易换物；关联 E06/E07 |
| V0.4.0 新增 | `bone_material` | 寒地兽骨 / Bleached Bone | 普通 | 是 | 8 | 4 | 锻造长矛/战斧/磨刀石、炼制铁皮/霜髓药剂 |
| V0.4.0 新增 | `shadow_shard` | 暗影碎片 / Shadow Shard | 稀有 | 是 | 18 | 9 | 炼制强效法力/月露；关联 E05/E11/E13 |
| V0.4.0 新增 | `life_essence` | 生命精华 / Life Essence | 稀有 | 是 | 24 | 13 | 炼制强效生命/静林露/血犬血清；关联 E01/E03/E07/E11 |
| V0.4.0 新增 | `frost_core` | 霜核 / Frost Core | 稀有 | 是 | 28 | 15 | 炼制霜髓药剂、锻造霜铁战斧；关联 E05 |
| V0.4.0 新增 | `giant_elk_antler` | 巨鹿角 / Giant Elk Antler | 极稀有 | 否 | 42 | 23 | 巨鹿首次击败保底掉落、E05 高阶交易与后续跨代封存 |
| V0.4.0 新增 | `reinforced_coating` | 强化涂层 / Reinforced Coating | 稀有 | 是 | 30 | 16 | 一次性涂抹武器（不可叠加）：修 6 耐久 + 3 场战斗 +2 攻 |
| **终局冻结** | `tree_heart` / `nightmare_matter` / `soul_fragment` / `mantis_components` 等 | 树心 / 梦魇物质 / 灵魂 / 螳螂神组件与终局武器 | 极稀有 | 冻结 | 冻结 | — | **保持冻结**，涉及 `BLOCKER D` 及 E05/E07/E22，不在 V0.4.0 解封 |

### 隔离解除约束
- 仅当事件选项的**全部**依赖均已注册且平衡数值通过审核时，方可移除 `item:unregistered`。
- 任何仍依赖 `enemy:unregistered`（如荆棘丛、血犬、鸟群）、`spell:*`、`status:unregistered` 或 `companion:kael_e07` 的选项**必须维持隔离**，不得用相似敌怪或替代效果绕过。

---

## 二、药水注册表与统一结算规则（Potion Registry）

保留既有 4 种药品及其 ID（`field_bandage`、`antidote`、`stamina_tonic`、`mana_elixir`），将 14 种提案中 3 项重叠品直接映射至既有 ID，新增 11 种药水，合计 **15 件 `medicine` 物品（14 种药水 + 1 战地绷带）**。

### 1. 药水与涂层通用行为规则
1. **战斗内每回合限饮 1 瓶**：战斗中每回合最多使用 **1** 件 `category === 'medicine'` 物品（含战地绷带与全部 14 种药水），使用后**不消耗战斗回合**（本回合仍可执行普攻、施法或撤退）；推进到下一回合（`round + 1`）时重置 `medicineUsedThisRound = false`。
2. **同类增益不叠加、按规定刷新**：
   - 相同 `modifier.id` 的药水增益**不叠加倍率、不累加时长**。
   - 若该增益当前 `remainingActions >= defaultDuration` 且药水无其他有效即时收益（血/体/蓝/理智/解异常/降呼唤），`supplyUseError` 拦截饮用并提示无需使用；若 `remainingActions < defaultDuration`，允许饮用并将剩余时长**重置为 `defaultDuration`**。
   - `greater_calming_potion` 赋予的理智免降行动数采用 `Math.max(current, 2)` 刷新，绝不累加。
3. **血犬血清单回合吸血上限**：
   - 处于 `potion_bloodhound` 状态时，玩家在战斗中造成物理伤害可触发 `+2 HP` 吸血回复，但**每个战斗回合最多触发 1 次**（由 `CombatState.bloodhoundHealTriggeredThisRound` 控制）。
   - 多段攻击（如甘蔗半长以上追加打击、猎人同行者每回合辅助攻击）或未来可能引入的群体攻击，在同一战斗回合内均**不得重复触发吸血**。
   - 若该回合敌方反击或其他伤害导致玩家 `hp <= 0`，立即进入死亡截断流程，禁止血犬吸血将死亡角色拉活。
4. **强化涂层（`reinforced_coating`）规则**：
   - **不可叠加、不可刷新**：当目标武器 `coatingCombatsLeft > 0` 时，`applyCoatingToWeapon` 直接拒绝涂抹并返回错误（即使武器耐久不满，也应使用磨刀石修复）。
   - **完整保留武器实例状态**：仅原地更新该实例的 `durability = Math.min(maxDurability, durability + 6)`、`coatingAtkBonus = 2`、`coatingCombatsLeft = 3`，完整保留 `instanceId`、`itemId`、`maxDurability`、`uses`、`enhanceLevel`、`equippedWeaponInstanceId` 与 `legacyRecreated`。
   - **扣减条件**：仅当玩家装备该涂层武器并在本场战斗中发动过至少 1 次武器普攻（`combat.usedCoatedWeaponThisCombat === true`）时，在离开战斗的唯一收敛点扣减 `coatingCombatsLeft - 1`；归 0 时清空 `coatingAtkBonus = 0`。

### 2. 三类互斥计时域与战斗终局结算顺序

每个药水增益只绑定**唯一一种**计时域（`DurationUnit`），严禁跨计时域混算：
- **`exploration_action`（探索行动）**：仅在非战斗 `applyActionTick` 递减 1；战斗内、行囊操作、交易、喝药均不递减。
- **`combat_round`（战斗回合）**：仅在战斗回合结束时递减 1；探索行动不递减，战斗结束后未耗尽的剩余回合可保留至下一场战斗。
- **`combat_encounter`（战斗场次）**：仅在离开战斗（胜利或撤退）的唯一收敛点递减 1；单场战斗无论多少回合均只扣 1 次，探索行动不递减。

#### 全路径精确结算顺序（确保每场战斗只扣减一次）

| 路径 | 精确执行顺序 | 计时域扣减结果 |
| --- | --- | --- |
| **战斗中回合推进**（未分胜负，`round → round + 1`） | 1. 结算玩家行动（普攻/血犬首段吸血/施法）与敌方阶段（中毒/冻结/流血/反击）；<br>2. 若玩家 `hp <= 0`，立即跳转**战斗死亡路径**并截断后续；<br>3. 递减全部 `combat_round` 修饰符 `-1`（归 0 移除）；<br>4. 重置 `medicineUsedThisRound = false`、`bloodhoundHealTriggeredThisRound = false`；<br>5. 推进 `combat.round += 1`。 | `combat_round` -1；<br>`combat_encounter` 不变；<br>`exploration_action` 不变 |
| **战斗胜利**（`finalizeCombatVictory`） | 1. 发放战利品、金币与击杀登记（含巨鹿首次必掉 `giant_elk_antler`）；<br>2. 调用唯一收敛函数 `settleCombatExitModifiers(state)`：先递减 `combat_round` `-1`（本致胜回合消耗 1 回合），再原子性递减 `combat_encounter` `-1`（归 0 移除），若 `usedCoatedWeaponThisCombat === true` 则对应武器 `coatingCombatsLeft - 1`（归 0 清空 `coatingAtkBonus`）；<br>3. 清空 `state.combat = null`（彻底销毁回合级标记）；<br>4. 返回引擎执行常规探索 `applyActionTick`（仅在此递减 `exploration_action` `-1`）。 | `combat_round` -1；<br>`combat_encounter` **仅 -1**；<br>涂层 **仅 -1**；<br>`exploration_action` -1 |
| **战斗撤退成功**（`attemptCombatRetreat`） | 1. 扣除撤退体力并记录撤退日志；<br>2. 调用唯一收敛函数 `settleCombatExitModifiers(state)`：递减 `combat_round` `-1`，原子性递减 `combat_encounter` `-1` 及已使用涂层 `-1`；<br>3. 清空 `state.combat = null`；<br>4. 若撤退后引擎执行探索 `applyActionTick`，仅在该处递减 `exploration_action` `-1`。 | `combat_round` -1；<br>`combat_encounter` **仅 -1**；<br>涂层 **仅 -1**；<br>`exploration_action`（若触发 Tick）-1 |
| **战斗死亡 / 荒野吞噬**（`takeDamage` → `finalizeDeathCheck`） | 1. `hp <= 0` 或无合法出路时立即锁死 `DEATH_NORMAL` / `DEVOURED_BY_WILDS`，截断一切回血（含血犬吸血）、发奖与 `applyActionTick`；<br>2. 立即清空 `state.combat = null` 与 `state.trade = null`；<br>3. 局内 `modifiers` 随本局终结销毁，绝不跨代继承；普通死亡生成遗体时，带涂层武器按**死亡瞬间实例上的 `coatingAtkBonus` / `coatingCombatsLeft` 原样冻结**（不额外扣减、不刷新）；荒野吞噬不生成遗体与遗物。 | 局内增益全部随终局停止；<br>不触发 `settleCombatExitModifiers`；<br>遗体武器涂层原样冻结 |

> **防重复扣减铁律**：`settleCombatExitModifiers` 仅在 `state.combat` 从非空切换为 `null` 的唯一出口调用一次；读档恢复、行囊操作或 `checkCombatContinuation` 重检绝不重复扣减 `combat_encounter` 或涂层场次。

### 3. 15 件 `medicine` 物品完整表

| 状态 | ItemId | 名称（中 / En） | 对应提案 | 基础价 | 计时域与时长 | 效果与约束 |
| --- | --- | --- | --- | ---: | --- | --- |
| 既有保留 | `field_bandage` | 战地绷带 / Field Bandage | （外伤耗材） | 12 | 即时 | 生命 +8 · 解除流血 |
| 既有保留 | `antidote` | 草药解毒剂 / Herbal Antidote | **解毒剂** | 14 | 即时 | 解除中毒 |
| 既有保留 | `stamina_tonic` | 精力药剂 / Stamina Tonic | **体力药水** | 16 | 即时 | 体力 +45 |
| 既有保留 | `mana_elixir` | 灵泉药剂 / Mana Elixir | **法力药水** | 16 | 即时 | 法力 +20 |
| V0.4.0 新增 | `minor_health_potion` | 小型生命药水 / Minor Health Potion | 小型生命药水 | 12 | 即时 | 生命 +10（不止血） |
| V0.4.0 新增 | `calming_potion` | 宁神药水 / Calming Potion | 宁神药水 | 15 | 即时 | 理智 +16（走 `applySanityDelta`） |
| V0.4.0 新增 | `greater_health_potion` | 强效生命药水 / Greater Health Potion | 强效生命药水 | 26 | 即时 | 生命 +18 |
| V0.4.0 新增 | `greater_calming_potion` | 强效宁神药水 / Greater Calming Potion | 强效宁神药水 | 28 | `exploration_action` · 2 次 | 理智 +32 · 刷新理智免降行动数至 2（`Math.max`） |
| V0.4.0 新增 | `greater_mana_elixir` | 强效法力药水 / Greater Mana Elixir | 强效法力药水 | 28 | 即时 | 法力 +38 |
| V0.4.0 新增 | `purifying_draught` | 净化药剂 / Purifying Draught | 净化药剂 | 26 | 即时 | 清除中毒、流血、反胃，并按传入 `rng` 随机清除 1 个 `curse` 修饰符（不解除烟瘾） |
| V0.4.0 新增 | `ironskin_tonic` | 铁皮药剂 / Ironskin Tonic | 铁皮药剂 | 24 | `combat_round` · 4 回合 | 施加 `potion_ironskin`：受击伤害 -30%（与庇护祝福合计百分比减伤硬上限 50%，最低 1 伤） |
| V0.4.0 新增 | `moon_dew` | 月露 / Moon Dew | 月露 | 30 | `combat_round` · 3 回合 | 理智 +14 · 法力 +14 · 施加 `potion_moon_dew`：战斗施法负向理智消耗减半（向上取整） |
| V0.4.0 新增 | `quietwood_dew` | 静林露 / Quietwood Dew | 静林露 | 30 | `exploration_action` · 3 次 | 体力 +25 · 荒野呼唤 -8（不低于当前节点 `depthWildsCall`）· 施加 `potion_quietwood`：移动体耗 -3 |
| V0.4.0 新增 | `bloodhound_serum` | 血犬血清 / Bloodhound Serum | 血犬血清 | 32 | `combat_encounter` · 2 场 | 生命 -4（HP ≤ 4 禁止饮用）· 施加 `potion_bloodhound`：物理伤害 ×1.25，每战斗回合首次造成物理伤害后回 2 HP（每回合上限 1 次） |
| V0.4.0 新增 | `frostmarrow_elixir` | 霜髓药剂 / Frostmarrow Elixir | 霜髓药剂 | 34 | `combat_round` · 4 回合 | 施加 `potion_frostmarrow`：普攻 35% 概率冻结敌人 1 回合，且战斗内受霜裔/暴雪环境反击伤害额外 -2（最低 1 伤） |

---

## 三、完整合成配方表（25 个配方与经济套利不变量核验）

- **三工站分类**：`cooking`（烹饪，3 个）、`forging`（锻造与整备，8 个）、`alchemy`（炼金，14 个），合计 **25 个配方**。
- **战斗封锁与零副作用失败**：战斗中禁止烹饪、锻造与炼金；全部配方确定性成功（无随机炸炉）；前置不足时返回原 `state` 与双语错误，零材料/体力/耐久损耗。不可堆叠原料统一走 `consumeBestCandidateInstance`。
- **经济不变量**：按 `npcs.ts` 现行公式，友好买价 = `max(2, round(basePrice × 0.85))`，友好+跨代首件折上折买价 = `max(2, round(basePrice × 0.7225))`，成品卖价 = `max(1, floor(basePrice × 0.55))`。全部 25 个配方均满足 **`成品卖价 < 原料最低买价合计`**。

| # | 工站 | 配方 ID | 材料与数量 | 附加消耗 | 产物（基础价） | 成品卖价 | 原料基准 / 友好买 / 折上折买 | 套利校验 |
| ---: | --- | --- | --- | --- | --- | ---: | --- | --- |
| 1 | 烹饪 | `cook_raw_meat`（既有） | `raw_meat` ×1 | 火源1耐久 或 50体 | `cooked_meat` (18) | 9 | 10 / 9+2* / 无商售 | 通过 |
| 2 | 烹饪 | `cook_boar_meat`（既有） | `boar_meat` ×1 | 火源1耐久 或 50体 | `cooked_boar_meat` (24) | 13 | 14 / 12+2* / 无商售 | 通过 |
| 3 | 烹饪 | `cook_elk_meat`（既有） | `elk_meat` ×1 | 火源1耐久 或 50体 | `cooked_elk_meat` (70) | 38 | 45 / 38+2* / 无商售 | 通过 |
| 4 | 锻造 | `craft_rusty_dagger`（既有） | `scrap_metal` ×1 + `pine_torch` ×1 | 无 | `rusty_dagger` (18) | 9 | 18 / 16 / 13 | 9 < 13 通过 |
| 5 | 锻造 | `craft_ember_blade`（既有） | `rusty_dagger` ×1 + `enhance_stone` ×1 | 无 | `ember_blade` (42) | 23 | 44 / 37 / 32 | 23 < 32 通过 |
| 6 | 锻造 | `craft_pine_torch` | `pine_resin` ×2 + `charcoal` ×1 | 4 体力 | `pine_torch` (10) | 5 | 17 / 14 / 12 | 5 < 12 通过 |
| 7 | 锻造 | `craft_field_bandage` | `tough_vine` ×1 + `pine_resin` ×1 | 4 体力 | `field_bandage` (12) | 6 | 14 / 12 / 10 | 6 < 10 通过 |
| 8 | 锻造 | `craft_whetstone` | `scrap_metal` ×1 + `bone_material` ×1 | 6 体力 | `whetstone` (12) | 6 | 16 / 14 / 12 | 6 < 12 通过 |
| 9 | 锻造 | `craft_hunter_spear` | `scrap_metal` ×1 + `bone_material` ×2 + `tough_vine` ×1 | 8 体力 | `hunter_spear` (28) | 15 | 32 / 28 / 24 | 15 < 24 通过 |
| 10 | 锻造 | `craft_frost_axe` | `scrap_metal` ×2 + `frost_core` ×1 + `bone_material` ×1 | 10 体力 + 火源1耐久 | `frost_axe` (48) | 26 | 52 / 45 / 38 | 26 < 38 通过 |
| 11 | 锻造 | `craft_reinforced_coating` | `pine_resin` ×1 + `enhance_stone` ×1 | 6 体力 | `reinforced_coating` (30) | 16 | 32 / 27 / 23 | 16 < 23 通过 |
| 12 | 炼金 | `brew_minor_health` | `red_berry` ×2 + `pine_resin` ×1 | 4 体力（营地/猎屋免费） | `minor_health_potion` (12) | 6 | 20 / 17 / 14 | 6 < 14 通过 |
| 13 | 炼金 | `brew_calming_potion` | `blue_berry` ×2 + `pine_resin` ×1 | 4 体力（营地/猎屋免费） | `calming_potion` (15) | 8 | 24 / 21 / 18 | 8 < 18 通过 |
| 14 | 炼金 | `brew_antidote` | `milk_mushroom` ×1 + `pine_resin` ×1 | 4 体力（营地/猎屋免费） | `antidote` (14) | 7 | 21 / 18 / 15 | 7 < 15 通过 |
| 15 | 炼金 | `brew_stamina_tonic` | `yellow_berry` ×2 + `pine_resin` ×1 | 4 体力（营地/猎屋免费） | `stamina_tonic` (16) | 8 | 22 / 19 / 16 | 8 < 16 通过 |
| 16 | 炼金 | `brew_mana_elixir` | `purple_berry` ×1 + `blue_berry` ×1 | 4 体力（营地/猎屋免费） | `mana_elixir` (16) | 8 | 23 / 20 / 17 | 8 < 17 通过 |
| 17 | 炼金 | `brew_greater_health` | `minor_health_potion` ×1 + `life_essence` ×1 | 6 体力（营地/猎屋免费） | `greater_health_potion` (26) | 14 | 36 / 30 / 26 | 14 < 26 通过 |
| 18 | 炼金 | `brew_greater_calming` | `calming_potion` ×1 + `matsutake` ×1 | 6 体力（营地/猎屋免费） | `greater_calming_potion` (28) | 15 | 39 / 33 / 28 | 15 < 28 通过 |
| 19 | 炼金 | `brew_greater_mana` | `mana_elixir` ×1 + `shadow_shard` ×1 | 6 体力（营地/猎屋免费） | `greater_mana_elixir` (28) | 15 | 34 / 29 / 25 | 15 < 25 通过 |
| 20 | 炼金 | `brew_purifying_draught` | `antidote` ×1 + `milk_mushroom` ×1 + `charcoal` ×1 | 6 体力（营地/猎屋免费） | `purifying_draught` (26) | 14 | 34 / 29 / 25 | 14 < 25 通过 |
| 21 | 炼金 | `brew_ironskin_tonic` | `boar_hide` ×1 + `bone_material` ×1 + `pine_resin` ×1 | 6 体力（营地/猎屋免费） | `ironskin_tonic` (24) | 13 | 24 / 21 / 17 | 13 < 17 通过 |
| 22 | 炼金 | `brew_moon_dew` | `blue_berry` ×2 + `shadow_shard` ×1 | 6 体力（营地/猎屋免费） | `moon_dew` (30) | 16 | 36 / 31 / 27 | 16 < 27 通过 |
| 23 | 炼金 | `brew_quietwood_dew` | `pine_resin` ×2 + `tough_vine` ×1 + `life_essence` ×1 | 6 体力（营地/猎屋免费） | `quietwood_dew` (30) | 16 | 44 / 37 / 31 | 16 < 31 通过 |
| 24 | 炼金 | `brew_bloodhound_serum` | `raw_meat` ×1 + `life_essence` ×1 + `charcoal` ×1 | 6 体力（营地/猎屋免费） | `bloodhound_serum` (32) | 17 | 39 / 33 / 28 | 17 < 28 通过 |
| 25 | 炼金 | `brew_frostmarrow_elixir` | `frost_core` ×1 + `bone_material` ×1 + `pine_resin` ×1 | 8 体力（营地/猎屋免费） | `frostmarrow_elixir` (34) | 18 | 42 / 36 / 30 | 18 < 30 通过 |

> `*` 烹饪组 3 种生肉均不在商人库存中售卖，且计入火源 1 耐久（约 2 金）或 50 体力后无任何买料倒卖套利空间。

---

## 四、获取途径与掉落分布表

### 1. 巨鹿与巨鹿角最终裁定（方案 A）
- `giant_elk` 严格维持 `isUnique: true`，死亡写入 `WorldHistory.slainUniqueNpcIds`，**不允许跨周目重生**。
- 首次击败 `boss_giant_elk` 时，与既有的 `elk_meat` 并行**保底掉落 1 件 `giant_elk_antler`**，并写入世界标记 `boss_giant_elk_first_antler_claimed`。
- **未来扩展预留（不在 V0.4.0 实现）**：若后续版本引入非唯一巨兽，可基于同一世界标记扩展「后续 35% 概率掉落」逻辑；V0.4.0 不实现巨鹿重生或概率分支。

### 2. 敌人掉落、节点采集与商人库存分布

| 渠道类型 | 对象 | V0.4.0 新增产出 | 门控 / 约束 |
| --- | --- | --- | --- |
| 敌人掉落 | `snow_wolf` / `wild_boar` | `bone_material` / `boar_hide` | 随机池（非必掉），保留既有必掉肉类 |
| 敌人掉落 | `hunting_yeti` / `enemy_frost_scout` | `frost_core`、`bone_material` / `frost_core`、`frostmarrow_elixir`（低权） | 随机池 |
| 敌人掉落 | `enemy_fungoid_forager` / `enemy_darkkin_drifter` | `life_essence`、`tough_vine` / `shadow_shard`、`moon_dew`（低权） | 随机池 |
| 敌人掉落 | `boss_giant_elk`（唯一） | `giant_elk_antler` | **首次击败保底掉落 1 件**（方案 A，不重生） |
| 敌人掉落 | `enemy_npc_lin` / `enemy_npc_marrow`（唯一） | `purifying_draught` / `reinforced_coating` | 随机池 |
| 节点调查 | L0–L1（`camp_edge`、`pine_trail`、`mist_hollow`、`bone_cairn`） | `pine_resin`、`charcoal`、`bone_material` | 每局每节点限 1 次（`investigatedNodeIds`） |
| 节点调查 | L2（`hunter_cabin`、`fungal_bog`、`old_altar`） | `tough_vine`、`boar_hide`、`shadow_shard` | 同上 |
| 节点调查 | L3–L5（`elk_glade`、`frost_gorge`、`whisper_rift`、`dark_cloister`、`howling_ridge`、`blizzard_pass`） | `frost_core`、`shadow_shard`、`life_essence`（低权） | 同上 |
| 商人库存 | `lin` / `marrow` / `wanderer_peddler` | 基础材料与基础药水；`greater_health`、`purifying`、`ironskin`、`reinforced_coating` 需 `wildsCall >= 30` | 堆叠物每会话限购 2 件 |
| 商人库存 | `frost_scout` / `fungoid_forager` / `nyx` & `darkkin_drifter` | 对应派系稀有材料与专属露剂/药剂 | 高阶货按 `wildsCall >= 30/35` 门控 |

---

## 五、引擎新增字段、接口与存档兼容方案

### 1. 类型与接口增量
- **`src/game/types.ts`**：
  - `SupplyItemId` 追加 10 材料 + 11 药水（+21 个 `ItemId`）。
  - 新增 `DurationUnit = 'exploration_action' | 'combat_round' | 'combat_encounter'`。
  - `ItemDefinition` 新增可选字段：`sanityRestore?`、`wildsCallDelta?`、`hpCost?`、`curesNausea?`、`curesRandomCurseCount?`、`grantSanityGuardActions?`、`grantModifier?: { id: string; duration: number; durationUnit: DurationUnit }`、`weaponCoating?: { repairDurability: number; atkBonus: number; combats: number }`。
  - `TimedModifier`：`kind` 扩展为 `'blessing' | 'curse' | 'potion'`，新增可选字段 `durationUnit?: DurationUnit`（旧档缺省视为 `'exploration_action'`）。
  - `InventoryItem` 新增可选字段：`coatingAtkBonus?: number`、`coatingCombatsLeft?: number`。
  - `CombatState` 新增可选字段：`medicineUsedThisRound?: boolean`、`bloodhoundHealTriggeredThisRound?: boolean`、`usedCoatedWeaponThisCombat?: boolean`。
  - 新增 `CraftStation = 'cooking' | 'forging' | 'alchemy'` 与 `CraftRecipe` 统一接口。
- **`src/game/config.ts`**：集中声明 `POTION_BUFF_CATALOG` 与 `POTION_RULES`（如 `maxPercentDamageReduction: 0.5`）。
- **`src/game/engine.ts` / `src/game/combat.ts`**：
  - 扩展 `supplyUseError`、`useSupplyItem`、`canRecoverInField`、`checkCombatContinuation`。
  - 新增 `applyCoatingToWeapon(state, weaponInstanceId)`、`attemptCraftRecipe(state, world, recipeId, rng)`、`settleCombatExitModifiers(state)`；保留 `attemptCraftFieldRecipe`、`craftFieldRecipe`、`cookFoodWithMethod` 兼容转发。
  - `combat.ts` 在 `createCombatState` 中初始化三个新布尔字段为 `false`，在回合推进时重置 `medicineUsedThisRound = false`、`bloodhoundHealTriggeredThisRound = false`，并在唯一战斗出口调用 `settleCombatExitModifiers`。

### 2. 存档兼容、旧档初始化与战斗终局清理规则
- **零 Schema 破坏**：保持 V1 裸 JSON 读取与 V2 双信封协议不变；既有 4 种药品、3 种材料、5 个配方 ID 原样保留。
- **旧档缺失战斗回合字段的初始化（`storage.ts` `restoreActiveRun`）**：
  - 若读回的 `state.combat !== null`，对缺失或非布尔值的 `medicineUsedThisRound`、`bloodhoundHealTriggeredThisRound`、`usedCoatedWeaponThisCombat` 统一归一化初始化为 **`false`**。
  - 若读回的 `state.combat === null`，不向 `GameState` 顶层注入任何战斗回合级字段，确保非战斗态纯净。
- **战斗终局清理规则**：
  - 无论经由**胜利**、**撤退成功**还是**死亡 / 荒野吞噬**离开战斗，引擎均将 `state.combat` 置为 `null`，随 `CombatState` 对象整体销毁 `medicineUsedThisRound`、`bloodhoundHealTriggeredThisRound`、`usedCoatedWeaponThisCombat`；下一场战斗由 `createCombatState` 重新初始化为全 `false`，彻底杜绝跨战斗状态残留。
- **修饰符与涂层归一化**：
  - 旧档 `TimedModifier` 缺失 `durationUnit` 时补 `'exploration_action'`；旧档武器缺失涂层字段时按 `0` 处理；带涂层武器随普通死亡遗体原样继承。
  - `boss_giant_elk_first_antler_claimed` 纳入 `WorldHistory.worldFlags` 语义防回退校验。

---

## 六、分阶段实施计划与自动化验收标准

| 阶段 | 实施范围 | 自动化验收标准（全部写入独立测试，基线 191+4 及新增测试 0 失败） |
| --- | --- | --- |
| **Phase 1：数据目录、药水核心与涂层** | `types.ts`、`config.ts`、`items.ts`（+10 材料、+11 药水）；`engine.ts`、`combat.ts` 接入每回合限 1 瓶、血犬每回合限 1 次吸血、三计时域与唯一出口收敛、增益刷新不叠加、涂层不可叠加与实例保留 | 1. 15 件 `medicine` 防空耗与 `bloodhound_serum` HP ≤ 4 拦截全覆盖；<br>2. 战斗中同回合第 2 瓶药水被拒、下一回合恢复可用，且第 1 瓶不消耗回合；<br>3. 血犬血清配合甘蔗追击 + 猎人同行者同回合多段伤害仅回血 1 次（+2 HP），反击致死时零回血；<br>4. 胜利/撤退各触发 `combat_encounter` 与涂层**恰好 -1**，死亡不额外扣减且遗体原样冻结涂层；<br>5. 同类增益满时长拦截、未满时长刷新不累加；减伤 50% 硬上限与最低 1 伤；<br>6. 涂层原位保留 `instanceId`/`enhanceLevel`/`uses` 且 `coatingCombatsLeft > 0` 时禁重涂 |
| **Phase 2：25 配方统一制作与行囊 UI** | `items.ts` 统一 `CRAFT_RECIPES`（25 个）并保留既有导出兼容；`engine.ts` 实现 `attemptCraftRecipe`；`InventoryTab.tsx` 分区展示烹饪(3)/锻造(8)/炼金(14)与涂层按钮 | 1. **全部 25 个配方**自动遍历验证经济套利不变量（成品卖价 < 原料最低买价合计）；<br>2. 战斗中全部 25 个配方均返回错误且零副作用；<br>3. 营地/猎屋免体炼金与野外扣体炼金断言通过；<br>4. 不可堆叠原料优先消耗未装备/低强化/低耐久实例 |
| **Phase 3：掉落、交易与 Batch 2 局部解封** | `npcs.ts` 扩展敌人掉落（巨鹿维持唯一 NPC，首次击败保底掉落 `giant_elk_antler`）与商人库存；`engine.ts` 扩展节点调查；仅解封全部依赖已闭环的 Batch 2 `item:unregistered` 选项 | 1. `validateEventRegistry()` 返回 `[]`，152 事件总量与配额断言不变；<br>2. 巨鹿首次击杀必掉 `elk_meat` + `giant_elk_antler`，写入 `slainUniqueNpcIds` 与 `boss_giant_elk_first_antler_claimed` 且跨代不重生；<br>3. 所有无关 `pendingFeatureTag`（`spell:*`、`enemy:unregistered`、`status:unregistered`、`companion:kael_e07`）及终局材料仍 100% 保持隔离 |
| **Phase 4：持久化兼容与维护文档同步** | `storage.ts` 补齐 `combat` 回合字段、`modifiers` 与涂层读档归一化及世界标记防回退；同步更新 `README.md`、`CHANGELOG.md`、`docs/PROJECT_STATUS.md` | 1. 缺失 `medicineUsedThisRound` / `bloodhoundHealTriggeredThisRound` / `usedCoatedWeaponThisCombat` 的旧战斗存档读回自动初始化为 `false`，离开战斗后随 `combat = null` 完整清理；<br>2. V1 旧档与 V0.3.1 旧档读回零报错；带涂层武器与新药水经普通死亡写入遗体、下一代拾取完整保留，荒野吞噬不生成遗体；<br>3. `npm run lint` 与全量 `node --test "tests/*.test.ts"` 全绿 |
