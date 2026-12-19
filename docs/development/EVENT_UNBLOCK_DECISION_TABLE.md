# Whispering Wilds — Batch 2 既有 27 项隔离选项事件解封裁定表

> **编制日期**：2026-12-19  
> **适用分支**：`feat/v040-phase2-batch3`（基于 `5d4d711`）  
> **审计范围**：[arcMycelium.ts](../../src/game/events/packs/arcMycelium.ts)（E01 / E03 / E07 / E12）与 [arcRavenTrade.ts](../../src/game/events/packs/arcRavenTrade.ts)（E05 / E06 / E11 / E13）中的全部 **27 项** `pendingFeatureTag` 隔离选项  
> **对照基准**：[random-events-design.md](../design/random-events-design.md)、[random-events-v021-revision.md](../design/random-events-v021-revision.md)、[v022-balance-baseline.md](../design/v022-balance-baseline.md)、[ITEMS_CATALOG](../../src/game/data/items.ts)、[SPELLS_CATALOG](../../src/game/data/spells.ts)、[ENEMIES_CATALOG](../../src/game/data/npcs.ts)  
> **当前执行纪律**：本轮**未擅自解封**任何隔离选项（生产代码仍完整保留 `27` 项 `pendingFeatureTag` 隔离与原 152 事件 SHA-256 指纹）；所有 20 项实体依赖已满足的候选条目均存在事件级待定数值、终局物料排除或法术跨场景口径待裁定，交由项目负责人统一批复后下一批集中落地。

---

## 一、总览与分类统计

随着 V0.4.0 Phase 1（材料/药水/涂层）与 Phase 2 Batch 1–3（+10 敌怪、+10 武器、+14 法术含 `wilds_blessing`/`abundance`/`alchemy`/`charm`）落地，`UNINTEGRATED_SPELL_IDS` 已清零，27 项隔离选项的依赖状态更新如下：

| 分类 | 数量 | 占比 | 现状与处理建议 |
| --- | ---: | ---: | --- |
| **A 类：既有 18 项实体依赖已满足** | 18 | 66.7% | 对应敌怪、物品、武器与战斗法术均已注册；仅余事件具体数值、排除冻结终局材料（树心/梦魇物质）或法术跨场景口径待负责人统一拍板 |
| **B 类：Batch 3 新增「魅力」相关 2 项** | 2 | 7.4% | `e05_probe_with_charm`、`e11_inspect_with_charm` 已随 Batch 3 注册 `charm` 满足实体依赖；需裁定是「仅作掌握前置」还是「实际扣除 10 法力、3 理智施放」及具体回报 |
| **C 类：仍缺未注册/冻结实体的硬阻塞项** | 7 | 25.9% | 依赖终局冻结材料（`tree_heart`/`soul_fragment`）、未注册 BOSS（渡鸦）、未注册状态/物品（恶咒/讣告纸条/特殊状态）或待定稿同伴分支（凯德 E07）；**维持硬隔离** |
| **合计** | **27** | **100%** | 建议按「全局裁定 4 项共性原则 → 逐项勾选 20 项批复」一次定稿，避免碎片化返工 |

### 拟请负责人优先拍板的 4 项全局共性原则

1. **事件内施法口径（遵循 V0.2.1 BLOCKER A）**：
   - 凡要求「实际施放法术」的选项，一律扣除 `SPELLS_CATALOG` 权威成本（如爆炎 `14 MP / -4 SAN`、你是猪 `14 MP / -4 SAN`、反转术式 `12 MP / -3 SAN`、影子 `14 MP / -5 SAN`、魅力 `10 MP / -3 SAN`），严禁为事件另造“少量法力”。
   - 若仅作「已掌握前置（不施法）」，则显式不扣蓝，按纯知识/威慑路径结算。
2. **终局冻结材料严禁泄露（遵循 V0.2.1 BLOCKER D）**：
   - `tree_heart`（树心）、`nightmare_matter`（梦魇物质）、`soul_fragment`（灵魂碎片）在终局批次前**绝不进入**普通事件奖励或低价盲盒。
   - E01 爆炎融脂、E05 稀有货、E07 净化奖励、E11 封蜡箱均在推荐方案中以已注册材料（`reinforced_coating`、`life_essence`、`frost_core`、`giant_elk_antler`、`shadow_shard`、`pine_resin`）替代。
3. **未注册异常状态替换边界**：
   - 原稿中的「暗影焰」「恶咒」当前尚未作为独立状态注册，推荐先用现行状态（`poisoned`/`bleeding`/`fragile` 或理智扣除）或明确保持 `e07_betray_loot` 硬阻塞。
4. **现行物料基准价参考（`ITEMS_CATALOG.basePrice`，用于核对交易/盲盒防套利）**：
   - 基础材料：`charcoal`(5)、`pine_resin`(6)、`tough_vine`(8)、`bone_material`(8)、`boar_hide`(10)
   - 中高阶材料：`shadow_shard`(18)、`life_essence`(24)、`frost_core`(28)、`reinforced_coating`(30)、`giant_elk_antler`(42)
   - 浆果/菌花/武器：`red/yellow/blue_berry`(7/8/9)、`milk_mushroom`(15)、`matsutake`(24)、`demon_flower`(28)、`ritual_dagger`(28)、`thorn_whip`(30)、`hunter_blade`(36)

---

## 二、已满足实体依赖的 20 项候选解封详表（A 类 18 项 + B 类 2 项）

> 表格按事件编号（E01 → E03 → E05 → E06 → E07 → E11 → E12 → E13）排列。每项均完整给出：**原隔离标签、原始设计、触发条件、建议成本、建议奖励/战斗、跨代影响、推荐平衡数值与待裁定要点**。

### 1. E01 倒悬的树脂林（`event_b2_inverted_resin_grove`，节点：`elk_glade` / `fungal_bog`）

#### (1) `e01_scrape_resin` — 用工具缓慢刮取树脂（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`pine_resin`(6G)、`tough_vine`(8G)、`thorn_bush`(精英，22 HP / 5 ATK，近战反伤 1) |
| 原始设计 | 消耗 10–15 体力；获松脂 2–3、坚韧藤蔓 1–2；高荒野呼唤中等概率割断活藤触发荆棘丛战斗；击败后本区域后续采集风险略降 |
| 触发条件 | 常规可见（无需前置工具，与原选项文案保持无硬性工具门控或按需改为无条件） |
| 建议成本 | **体力 12**（处于 10–15 区间中低段，高于基础调查 10） |
| 建议奖励 / 风险 | 必得 `pine_resin`×2 + `tough_vine`×1（总基价 20G，卖价 11G，无套利风险）；`wildsCall >= 40` 时有 **35%** 概率惊动 `thorn_bush` 开战（先给材料后进战或战胜给额外 `tough_vine`×1，**建议后者防止逃跑白嫖**） |
| 跨代影响 | 无跨代影响；本轮每事件限 1 次（`once_per_run`） |
| 推荐平衡数值与待裁定点 | ① 固定体耗 `12`；② 产出固定为 `pine_resin`×2 + `tough_vine`×1（不做区间随机，稳健可测试）；③ 确认高呼唤阈值 `>= 40` 与 35% 触发 `thorn_bush`；④ “后续采集风险略降”因节点调查已限每局 1 次，建议收敛为纯叙事或改为本次免流血 |

#### (2) `e01_melt_with_fireblast` — 【隐藏·掌握爆炎】焚融树脂（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `spell:fireblast` → 已注册：`fireblast`(14 MP / -4 SAN)、`reinforced_coating`(30G)、`pine_resin`(6G)、`darkkin_imp`(普通，20 HP / 5 ATK) |
| 原始设计 | 持有火把或掌握爆炎；消耗少量法力、荒野呼唤小幅上升；直接获树心 1 或强化涂层 1，有概率烧毁隐藏物；高呼唤火光引来暗裔小鬼并附加暗影焰 |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：已掌握 `fireblast` 且满足当前法力 `>= 14`（遵循实际施法规则；不可用时可置灰提示法力不足或显式限制） |
| 建议成本 | **严格按 `fireblast` 权威成本：法力 14、理智 -4**（不额外编造“少量法力”）；**荒野呼唤 +3** |
| 建议奖励 / 风险 | **严格排除冻结材料 `tree_heart`**；固定给予 `reinforced_coating`×1 + `pine_resin`×1（总基价 36G）；若 `wildsCall >= 60`（异化档以上），40% 概率引来 `darkkin_imp` 偷袭（**不含未注册「暗影焰」**，由 `darkkin_imp` 本体战内“攻击扣 3 理智”承接暗裔侵蚀主题） |
| 跨代影响 | 无跨代影响；写本局记忆 `b2_e01_grove_scorched` |
| 推荐平衡数值与待裁定点 | ① 确认以 `reinforced_coating`×1 替代原案“树心或强化涂层二选一”；② 确认扣除完整 `fireblast` 成本（14 MP / -4 SAN）；③ 确认高呼唤引来 `darkkin_imp` 而不新增暗影焰状态 |

#### (3) `e01_extract_life_essence` — 【隐藏·仪式匕首】剖开树脂汲取生命精华（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`ritual_dagger`(武器，28G)、`life_essence`(24G) |
| 原始设计 | 原案 E01 选项 3 为“理智 ≤ 35% 或持有仪式匕首”合并；V0.2.2 已将低理智倾听拆出为现行 `e01_listen_forest_echo`（-10 SAN 转移森林遗体遗物 + `b2_forest_echo`），单独保留仪式匕首剖脂取精华分支 |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：背包或装备持有未损坏的 `ritual_dagger` |
| 建议成本 | **理智 -8**、**仪式匕首耐久 -1**（或免耐久改为体力 6，推荐扣 1 耐久体现物理剖割且防止纯零成本白拿） |
| 建议奖励 / 风险 | 获得 `life_essence`×1（基价 24G），并同样写入本局记忆 `b2_e01_forest_echo_heard` 与世界标记 `b2_forest_echo`（与倾听路径共享 E03 联动回声） |
| 跨代影响 | 写入 `worldFlags: ['b2_forest_echo']`（E03 满口秽语菌圈触发额外耳语）；不额外生成虚构遗物 |
| 推荐平衡数值与待裁定点 | ① 确认理智成本 `-8`（低于低理智倾听 `-10`，且不转移遗体遗物而是给 `life_essence`×1，两条路径差异清晰）；② 确认是否扣 `ritual_dagger` 1 点耐久（损坏时不可选） |

---

### 2. E03 满口秽语的菌圈（`event_b2_profane_mushroom_ring`，节点：`mist_hollow` / `fungal_bog`）

#### (4) `e03_cast_you_are_pig` — 【隐藏·掌握你是猪】对其施法（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `spell:you_are_pig` → 已注册：`you_are_pig`(14 MP / -4 SAN，战内令普通敌 1 回合禁反击)、`matsutake`(24G)、`demon_flower`(28G) |
| 原始设计 | 原案为“消耗少量法力，主菌盖气到眩晕爆裂，免战获松茸 2 + 恶魔花 1，下周目蘑菇退缩吐出 1 浆果/蘑菇”；**V0.2.1 修订强制禁止另造“蘑菇爆裂”机制，必须遵循 `you_are_pig` 真实效果** |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：已掌握 `you_are_pig` |
| 建议成本 | **严格按 `you_are_pig` 权威成本：法力 14、理智 -4**；幽谷菌落声誉 `-3`（小幅，避免激怒导致直接敌对） |
| 建议奖励 / 风险 | 叙事严格贴合正式效果（主菌盖一时哼叫失语、无法喷孢反击，而非“爆裂”）：免战安全采走 `matsutake`×1 + `milk_mushroom`×1（总基价 39G；原案“松茸×2+恶魔花×1”基价 76G 明显过高，**强烈建议下调**）并揭示 1 条关于树人/暗无天日的隐秘记忆 `b2_e03_pig_hex_lore` |
| 跨代影响 | 可选写入 `worldFlags: ['b2_mycelium_humiliated']`（下一代再遇 E03 时叙事回响或降低强采中毒率，不额外白送跨代物品避免刷取） |
| 推荐平衡数值与待裁定点 | ① **关键裁定**：奖励从原案 `matsutake×2 + demon_flower×1`(76G) 下调为 `matsutake×1 + milk_mushroom×1`(39G)（或 `matsutake×1 + demon_flower×1` 52G，请拍板）；② 确认遵循 V0.2.1 禁止“蘑菇爆裂”，改为失语禁反击叙事 |

#### (5) `e03_feed_life_essence` — 【隐藏·生命精华】向菌圈倾倒生命精华（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`life_essence`(24G) |
| 原始设计 | 与“倾倒 2 浆果”并列：消耗生命精华 1，平息谩骂、声誉小幅提升、恢复理智 10–15，埋下跨周目「菌丝耳语」 |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：持有 `life_essence` ≥ 1 |
| 建议成本 | 消耗 `life_essence`×1（基价 24G，远高于 2 浆果 14–18G） |
| 建议奖励 / 风险 | **幽谷菌落声誉 +6（中幅）**（高于浆果路径的 +3）、**恢复理智 +14**、额外获得 `matsutake`×1 或免毒回礼（建议仅给 **理智 +14 + 生命 +4 + `mycelium +6`**，避免物品换物品套利） |
| 跨代影响 | 写入 `b2_e03_mycelium_fed` 与 `worldFlags: ['b2_mycelium_whisper']`（同浆果路径） |
| 推荐平衡数值与待裁定点 | ① 确认成本 `life_essence`×1 → 回报 `mycelium +6`、`SAN +14`、`HP +4` + `b2_mycelium_whisper`；② 同步确认现行 `e03_feed_berries` 是否维持现状（无回理智）或补小额 `SAN +6` 以拉开与生命精华的梯度 |

---

### 3. E05 渡鸦的失物当铺（`event_b2_raven_lost_pawnshop`，节点：`bone_cairn` / `old_altar`）

#### (6) `e05_buy_rare_goods` — 用硬通货换取羽翼下的稀有货（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`giant_elk_antler`(42G)、`frost_core`(28G)、`shadow_shard`(18G) |
| 原始设计 | 支付硬通货，从巨鹿角/霜核/暗影碎片/梦魇物质中随机得 1–2 份（低声誉小概率掺次品恶咒）；**V0.2.1 强制要求每轮限 1 次交易且梦魇物质禁入普通低价池** |
| 触发条件 | `forbidRavenGrudge: true`（渡鸦未记仇） |
| 建议成本 | **固定 26 金币**（每轮限购 1 次，因 E05 为 `once_per_run` 单选事件天然满足每轮限 1 笔） |
| 建议奖励 / 风险 | **严格排除冻结材料 `nightmare_matter`**；从 `{ frost_core(40%), shadow_shard(40%), giant_elk_antler(20%) }` 中**固定抽取 1 件**（期望基价 `28×0.4 + 18×0.4 + 42×0.2 = 26.8G`，期望卖价 `14.7G < 26G`，绝对防回购套利，且高价值巨鹿角仅 20% 不破坏巨鹿方案 A 稀缺度）；若任一主流声誉 `<= -20` 或全阵营最低声誉低于 `-20`，额外 **25%** 概率沾染理智震荡 `-6 SAN`（代替未注册恶咒） |
| 跨代影响 | 无跨代变更（维持中立交易关系） |
| 推荐平衡数值与待裁定点 | ① 确认售价 `26G` 与 1 件随机池权重（`frost_core` 40% / `shadow_shard` 40% / `giant_elk_antler` 20%）；② 确认是否允许 `giant_elk_antler` 进入渡鸦 20% 货池，或严格保留为巨鹿首杀+高呼唤霜裔商人专属（若排除，可改为 `frost_core` 45% / `shadow_shard` 40% / `life_essence` 15%，期望基价 23.4G，售价可定 `22G`） |

#### (7) `e05_probe_with_charm` — 【隐藏·掌握魅力】施法套问荒野视线（B 类 · Batch 3 新增满足）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `spell:charm` → Batch 3 已注册 `charm`（权威成本：**10 MP / -3 SAN**） |
| 原始设计 | 掌握魅力或高荒野呼唤值：消耗少量法力或 1 浆果，渡鸦提示当前吸引的势力倾向，并附赠 1 条当前区域精英怪弱点提示 |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：已掌握 `charm` 且 `forbidRavenGrudge: true`（**无 `minWildsCall` 限制**，与现行 `e05_probe_high_wilds_call` 的高呼唤+1 浆果路径形成互补） |
| 建议成本 | **方案 1（推荐·实际施法）**：严格按 `charm` 权威成本 **10 MP、理智 -3**；**方案 2（仅掌握前置）**：0 MP、理智 -2（不触发法术本身） |
| 建议奖励 / 风险 | 揭示当前注视势力倾向（同 `e05_probe_high_wilds_call` 逻辑）+ **额外附赠当前区域对应精英弱点文本情报**（例如裂谷/荒原提示血犬二次反击流血与暗裔无视防御、菌沼提示荆棘反伤与西瓜虫偶数缩壳）+ **本局记忆 `b2_e05_raven_intel`** + 可选附赠 **下一次非敌对交易激活 `charmTradeDiscountActive = true`**（若已激活则仅给情报不刷新） |
| 跨代影响 | 无跨代影响 |
| 推荐平衡数值与待裁定点 | ① 确认选方案 1（扣 `10 MP / -3 SAN` 实际施法）还是方案 2（仅掌握条件）；② 确认施放魅力后是否顺带点亮常规魅力的“下次非敌对首件九折”效果（推荐：若实际扣 10 MP/-3 SAN 则顺带点亮且不覆盖已有激活状态，让玩家不亏蓝） |

---

### 4. E06 背负铁笼的流浪商队（`event_b2_caged_caravan`，节点：`hunter_cabin` / `old_altar` / `whisper_rift`，`wildsCall >= 20`）

#### (8) `e06_buy_cage_pillbug` — 【隐藏·危险档】买下铁笼放出西瓜虫（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`pillbug`(精英)、`tough_vine`(8G)、`potion_ironskin`(铁皮药剂，22G) / `ward` 状态 |
| 原始设计 | 荒野呼唤 `40–59`（危险档）；支付中量硬通货放出西瓜虫，获得临时护甲增益或坚韧藤蔓 1 份，声誉小幅提升 |
| 触发条件 | 隐藏选项：`wildsCall` ∈ `[40, 59]`（已写在现有 `condition` 中） |
| 建议成本 | **12 金币**（高于警觉档猴子笼 8G，体现中档铁笼与护甲增益价值） |
| 建议奖励 / 风险 | 获得 `tough_vine`×1（基价 8G）+ **林野古灵声誉 +3** + 赋予 **3 次战斗遭遇的「庇护」或「铁皮减伤 20%（1 场战斗）」**（复用现行 `combat_encounter` 计时域，绝不叠加超 50% 上限） |
| 跨代影响 | 无跨代影响；写本局记忆 `b2_e06_pillbug_freed` |
| 推荐平衡数值与待裁定点 | ① 确认价格 `12G`（通缉态下是否同猴子笼维持固定价或 `×2` 需统一，建议 E06 买笼统一不吃折扣、通缉态下加价或禁买，当前猴子笼固定 `8G`，可保持一致）；② 确认临时护甲复用 `potion_ironskin` 同款 `combat_encounter` 减伤 1 场（20%） |

#### (9) `e06_buy_cage_imp` — 【隐藏·异化以上】买下铁笼放出暗裔小鬼（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`darkkin_imp`(普通)、`shadow_shard`(18G) |
| 原始设计 | 荒野呼唤 `>= 60`（异化及以上）；支付中量硬通货放出暗裔小鬼；声誉下降、荒野呼唤上升，获暗影碎片 1–2 份（低理智可能反咬附加暗影焰）；长期提升 E16 无声茶会概率 |
| 触发条件 | 隐藏选项：`wildsCall >= 60`（已写在现有 `condition` 中） |
| 建议成本 | **16 金币**、**雪原流民声誉 -6（中幅）**、**荒野呼唤 +5** |
| 建议奖励 / 风险 | 获得 `shadow_shard`×1（基价 18G，卖价 9G < 16G，严防回购套利；若理智 `< 35`，**35% 概率反咬扣 4 HP 与 5 理智**，**不含未注册「暗影焰」**）；同时 **暗裔低语庭声誉 +6（中幅）**，写入本局记忆 `b2_e06_imp_freed` |
| 跨代影响 | 可写入 `worldFlags: ['b2_darkkin_imp_freed']` 作为未来 E16 暗影茶会的合法前置留口（当前仅作可校验世界印记，不改抽取权重） |
| 推荐平衡数值与待裁定点 | ① 确认固定给 `shadow_shard`×1（不给 2 份，防止 16G 买 36G 基价物品触发 `18G` 卖出套利）；② 确认低理智反咬为 `-4 HP / -5 SAN` 替代未注册暗影焰 |

#### (10) `e06_raid_caravan` — 趁夜袭击商队（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `enemy:unregistered` → 已注册：`bloodhound`(精英)、`monkey` / `pillbug` / `darkkin_imp` |
| 原始设计 | 触发战斗（护卫血犬 + 铁笼逃出生物）；胜利掠夺大量硬通货、食物与随机材料，声誉大幅下降，触发跨周目「商队通缉」 |
| 触发条件 | 常规可见（因纯文字战斗引擎当前为 **1v1 单敌模型**，须明确主战敌人选择） |
| 建议成本 | **立即进入与 `bloodhound` 的战斗**（当前单敌架构下以护卫 `bloodhound` 为主敌；若 `wildsCall >= 60` 可叙事体现铁笼震裂导致开场先扣 3 理智）；**雪原流民声誉 -12（大幅）** |
| 建议奖励 / 风险 | 战前或**仅在战斗胜利时**（建议绑定 `triggerCombat` 胜利奖励或 `activeHostileAttack` 链路，绝不让逃跑白嫖掠夺物！）：获 **24 金币** + `raw_meat`×1 + `pine_resin`×1 + `boar_hide`×1；**仅胜利后触发 `caravanAction: 'trigger_wanted'`**（与现有 V0.3.2 商队通缉规则完全一致：撤退不登记、胜利不重复递增） |
| 跨代影响 | 激活跨周目「商队通缉」（`wantedSeq` 递增，商人加价 `2×`、E11 逃跑、可通过马罗 28G / 行商 42G 销账） |
| 推荐平衡数值与待裁定点 | ① **架构裁定**：单敌战斗下确认主敌为 `bloodhound`（护卫血犬），不强改 1v2 多敌战斗系统；② 确认掠夺奖励与通缉均延后至战斗胜利后一次性发放（复用 `combatBonusRewards` / 胜利回调），撤退零收益 |

---

### 5. E07 被藤蔓绞紧的猎人（`event_b2_vine_bound_hunter`，节点：`fungal_bog` / `elk_glade`，`wildsCall >= 20`）

#### (11) `e07_cut_vines` — 强行斩断藤蔓拉他下来（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `enemy:unregistered` → 已注册：`thorn_bush`(精英)、`boar_hide`(10G)、浆果 |
| 原始设计 | 消耗 15–20 体力，大概率流血并触发 `thorn_bush` 战斗；救下后声誉大幅提升，获浆果与猪皮；下区域留标记补给，死亡后下周目安全区留感恩纸条与基础材料 |
| 触发条件 | 常规可见 |
| 建议成本 | **体力 15**；`wildsCall >= 40` 时 **40%** 概率开战前沾染 `bleeding`；进入 `thorn_bush` 战斗 |
| 建议奖励 / 风险 | **仅战斗胜利后发放**：**雪原流民声誉 +12（大幅）**、获得 `boar_hide`×1 + 随机基础浆果×2（`red/yellow/blue_berry`，总基价约 25G）；写本局记忆 `b2_e07_hunter_saved` |
| 跨代影响 | 写入 `worldFlags: ['b2_e07_hunter_gratitude']`（可挂载至跨代摘要/下轮开局回响；若需下轮安全区实质补给，建议在下次定稿同步定义单次领取标记，本批先落盘世界标记防无限领） |
| 推荐平衡数值与待裁定点 | ① 确认固定体耗 `15` 与战后奖励（撤退不给奖励与声誉）；② 确认开场流血概率（建议 `wildsCall < 40` 为 20%，`>= 40` 为 40%，持有 `thorn_whip` 免疫本次开场流血） |

#### (12) `e07_purify_reverse_technique` — 【隐藏·反转术式】尝试净化其体内恶咒（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `spell:reverse_technique` → 已注册：`reverse_technique`（**12 MP / -3 SAN**，战内恢复 12 HP 并清除流血） |
| 原始设计 | 原案合并生命精华/反转术式/丰饶，消耗 20–25 法力免战驱散藤蔓、声誉飙升、获碑文抄本与树心 1；**V0.2.1 已移除丰饶，且明确要求：反转术式仅在其权威效果支持净化恶咒时方可保留，否则删除该路线仅留生命精华** |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：已掌握 `reverse_technique` |
| 建议成本 | 若批准保留：**严格按 `reverse_technique` 权威成本：法力 12、理智 -3**（禁止写 20–25 法力） |
| 建议奖励 / 风险 | **严格排除冻结材料 `tree_heart`**；免战稳住猎人失血并截断藤蔓寄生（叙事聚焦于“以反转术式逆转渗血创口、斩断活藤吸血共鸣”，与法术本体“回血+清流血”完全自洽，不强行改写成全能解诅咒）：**雪原流民声誉 +12**、获得 `boar_hide`×1 + `matsutake`×1（总基价 34G）+ 记忆 `b2_e07_hunter_purified` |
| 跨代影响 | 写入 `worldFlags: ['b2_e07_hunter_gratitude']` |
| 推荐平衡数值与待裁定点 | ① **核心规则裁定（V0.2.1 #5）**：二选一 —— **方案 A（推荐）**：保留此选项，但叙事改为“逆转脚踝渗血截断活藤汲取”以严格匹配 `reverse_technique` 的治疗+清流血本体效果，按 `12 MP / -3 SAN` 结算，奖励排除树心改为 `boar_hide + matsutake`；**方案 B**：严格认定 `reverse_technique` 不具备净化恶咒能力，正式删除该隐藏选项，E07 净化路线仅保留 `e07_purify_life_essence` |

#### (13) `e07_purify_life_essence` — 【隐藏·生命精华】净化藤蔓与恶咒（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`life_essence`(24G) |
| 原始设计 | 消耗生命精华 1，免战驱散藤蔓、声誉飙升，获暗无天日碑文抄本与树心 1 |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：持有 `life_essence` ≥ 1 |
| 建议成本 | 消耗 `life_essence`×1（基价 24G） |
| 建议奖励 / 风险 | **严格排除冻结材料 `tree_heart`**；免战救下猎人：**雪原流民声誉 +12（大幅）**、**林野古灵声誉 +6（中幅）**、获得 `reinforced_coating`×1（基价 30G，替换树心）+ 记忆 `b2_e07_hunter_purified`（暗无天日碑文抄本叙事记录） |
| 跨代影响 | 写入 `worldFlags: ['b2_e07_hunter_gratitude']` |
| 推荐平衡数值与待裁定点 | ① 确认以 `reinforced_coating`×1 + 双阵营声誉（`wanderers +12`, `wild_spirits +6`）替代原案冻结的 `tree_heart`×1 |

---

### 6. E11 雾中独行商人的封蜡箱（`event_b2_sealed_wax_crate`，节点：`mist_hollow` / `hunter_cabin`）

#### (14) `e11_buy_wax_crate` — 支付硬通货买下未开封的封蜡箱（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`pine_resin`(6G)、`life_essence`(24G)、`shadow_shard`(18G)、`demon_flower`(28G)、`reinforced_coating`(30G) |
| 原始设计 | 支付中量硬通货开盲盒：低/中呼唤开出松脂 2 / 树心 1 / 生命精华 1；高呼唤窜出猴子抢 1 浆果或毒雾中毒，箱底留恶魔花 1 + 暗影碎片 1；**V0.2.1 强制禁止树心入常规盲盒** |
| 触发条件 | 常规可见（通缉态下货价按商队规则翻倍或仅正常态可购，推荐通缉态同样 `×2` 价格即 `36G`，避免绕过商队通缉） |
| 建议成本 | **常规 18 金币**（商队通缉时 **36 金币**） |
| 建议奖励 / 风险 | **严格排除冻结材料 `tree_heart`**，按荒野呼唤分层确定概率：<br>- `wildsCall < 60`（安全/中危盲盒）：`pine_resin`×2 + `charcoal`×1（50%，基价 17G）/ `life_essence`×1（35%，基价 24G）/ `reinforced_coating`×1（15%，基价 30G）；期望基价 `21.4G`，卖价期望 `11.8G < 18G`，零套利。<br>- `wildsCall >= 60`（异化以上风险箱）：50% 触发毒雾 `poisoned` + 箱底 `demon_flower`×1 + `shadow_shard`×1（基价 46G，但承接中毒代价）；50% 窜出受惊野猴扣 `3 HP`（有普通浆果时顺手抢走 1 枚）+ 箱底 `shadow_shard`×1 + `pine_resin`×2（基价 30G） |
| 跨代影响 | 无跨代影响；写本局记忆 `b2_e11_crate_bought` |
| 推荐平衡数值与待裁定点 | ① 确认常规价 `18G`、通缉态 `36G`；② 确认以 `reinforced_coating` 替代树心并核定高低呼唤两套盲盒权重 |

#### (15) `e11_inspect_with_charm` — 【隐藏·掌握魅力】隔着松脂辨识内物并精准杀价（B 类 · Batch 3 新增满足）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `spell:charm` → Batch 3 已注册 `charm`（权威成本：**10 MP / -3 SAN**）、`reinforced_coating`(30G)、`pine_resin`(6G) |
| 原始设计 | 原案为“炼金术或魅力，耗 10–15 法力，极低硬通货拿强化涂层 1 + 松脂 2，免全部盲盒风险，商人承认幕后买家回收遗物”；**V0.2.1 已删除野外炼金术，仅保留魅力路线且成本须读法术表** |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：已掌握 `charm` 且 `forbidCaravanWanted: true`（被通缉时商人戒备逃跑，不可借魅力绕过通缉杀价） |
| 建议成本 | **严格按 `charm` 权威成本：法力 10、理智 -3** + **14 金币**（常规盲盒 18G 的杀价优惠，且低于所获物品卖价 `floor(30×0.55) + 2×floor(6×0.55) = 16 + 6 = 22G`？**注意防套利！** 若给涂层 1 + 松脂 2，总卖价为 `22G`，则金币定价应 `>= 22G` 或缩减奖励为涂层 1，避免买进直接倒卖套利） |
| 建议奖励 / 风险 | **防套利推荐组合**：花费 **10 MP / -3 SAN + 18 金币** → 免全部高呼唤毒雾/野猴风险，稳定拿走 `reinforced_coating`×1 + `pine_resin`×1（卖价 `16 + 3 = 19G`，加上 10 MP / 3 SAN 成本无套利价值；若希望完全杜绝卖价大于买价，可定价 **20 金币** 给 `reinforced_coating`×1 + `pine_resin`×1，基价 36G、卖价 19G，稳赚实用价值且卖价 `< 20G` 绝对零套利）+ 解锁幕后买家遗物流向伏笔记忆 `b2_e11_relic_buyer_clue` |
| 跨代影响 | 写入 `worldFlags: ['b2_relic_buyer_hint']`（供后续多周目遗物流向叙事呼应） |
| 推荐平衡数值与待裁定点 | ① **经济底线确认**：推荐 `10 MP / -3 SAN + 20G` 稳定换 `reinforced_coating`×1 + `pine_resin`×1（卖价 19G < 20G，免高呼唤风险且零倒卖套利）；② 确认通缉态下禁选此项（不绕过商队通缉） |

---

### 7. E12 渗红的荆棘果园（`event_b2_crimson_thorn_orchard`，节点：`elk_glade` / `old_altar`）

#### (16) `e12_dig_demon_flower` — 踏入骨阵深挖根部的恶魔花（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `enemy:unregistered` → 已注册：`thorn_bush`(精英)、`demon_flower`(28G)、`tough_vine`(8G)、`thorn_whip`(武器，30G)、`reinforced_coating`(30G) |
| 原始设计 | 高概率惊动荆棘丛战斗（高唤值附开场流血/中毒）；胜获恶魔花 1–2、坚韧藤蔓 2，小概率抽出荆鞭（已有则转强化涂层）；破坏骨阵理智略降、声誉小幅下降 |
| 触发条件 | 常规可见 |
| 建议成本 | **体力 8**、**理智 -6**、**林野古灵声誉 -3（小幅）**；进入 `thorn_bush` 战斗（`wildsCall >= 40` 时 30% 开场 `bleeding`） |
| 建议奖励 / 风险 | **仅战斗胜利后发放**：固定获得 `demon_flower`×1 + `tough_vine`×2（总基价 44G），外加 **20% 概率**从骨堆额外抽出 `thorn_whip`×1（若背包/装备已持有 `thorn_whip`，按统一重复武器规则转为 `reinforced_coating`×1） |
| 跨代影响 | 无跨代增益；写本局记忆 `b2_e12_bone_array_dug` |
| 推荐平衡数值与待裁定点 | ① 确认固定 1 株恶魔花（不给 2 株避免恶魔花“虐杀”过量泛滥）；② 确认 20% 额外出 `thorn_whip`（重复转 `reinforced_coating`×1）；③ 确认奖励仅战后发放 |

#### (17) `e12_soothe_thorn_whip` — 【隐藏·荆鞭共鸣】以荆鞭安抚果园根脉（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`thorn_whip`(武器，30G)、`life_essence`(24G)；**跨代引擎钩子 `orchardAction: 'grant_gentle'` 与消费者 `e12_gentle_orchard_harvest` 已在代码中完备就绪！** |
| 原始设计 | 原案为“荆鞭或丰饶/荒野祝福安抚根脉”；**V0.2.1 已移除丰饶/荒野祝福，明确仅保留荆鞭共鸣路线**；免战获浆果 3 + 生命精华 1，回理智 10，声誉提升，写入跨周目「温和果园」 |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：持有未损坏的 `thorn_whip`（且可附加 `forbidGentleOrchardAlreadyGrantedThisRun`，因 E12 已是 `once_per_run` 本局天然限一次） |
| 建议成本 | **体力 5**（轻度引导根脉共鸣，无须消耗法力、不损武器） |
| 建议奖励 / 风险 | 免战获得随机基础浆果×3（`red/yellow/blue_berry`）+ `life_essence`×1 + **理智 +10** + **林野古灵声誉 +6（中幅）**；执行 `orchardAction: 'grant_gentle'` |
| 跨代影响 | **正式打通跨代「温和果园」闭环**：写入 `worldRelations.orchard.gentleGrantedGens`；下一周目再遇 E12 自动解锁已实装的 `e12_gentle_orchard_harvest`（0 体耗、无流血、+15 饱食 +1 基础浆果，每份凭据限领一次） |
| 推荐平衡数值与待裁定点 | ① **最成熟可优先批复项之一**：跨代消费者与防回退存档校验均已完备；② 确认成本（建议 5 体力）与回报（3 浆果 + 1 生命精华 + 10 SAN + `wild_spirits +6`） |

---

### 8. E13 渡鸦的树梢讣告（`event_b2_raven_treetop_obituary`，节点：`bone_cairn` / `old_altar`）

#### (18) `e13_grudge_ambush` — 【乌鸦的记仇】尝试靠近树梢递出食物（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `enemy:unregistered` → 已注册：`bird_flock`(普通，16 HP / 4 ATK，首击夺食 -3 饱食) |
| 原始设计 | 带有「乌鸦的记仇」时靠近递食，渡鸦踢落食物并召来鸟群偷袭（损失少量生命与理智），每轮只结算一次 |
| 触发条件 | 隐藏选项（`requireRavenGrudge: true`, `hiddenIfUnmet: true`，已在代码中写好） |
| 建议成本 | 触发 `bird_flock` 偷袭战斗（或直接结算一次性偷袭 `-4 HP / -5 SAN` 后进入 `bird_flock` 战斗；推荐直接进入 `bird_flock` 战斗且开场先受 **-3 HP、-4 SAN** 突袭伤害，确保不跳过纯文字战斗也不致过重秒杀低血学者） |
| 建议奖励 / 风险 | 无额外事件宝箱奖励（仅常规 `bird_flock` 击杀结算 6G + 正常掉落池），避免玩家故意惹怒渡鸦刷鸟群发财 |
| 跨代影响 | 不清除 `grudgeSeq`（清除仍唯一走 E05 `e05_appease_grudge_demon_flower` 献恶魔花） |
| 推荐平衡数值与待裁定点 | ① **工程提示**：当前 `raven.grudgeSeq` 的生产触发源 `e05_rob_pile`（渡鸦 BOSS）仍在 C 类硬阻塞，因此本项解封后当前仅可通过已有旧档/测试态或未来新增触发源进入；② 确认突袭方式：纯文本伤害 `-4 HP / -5 SAN` 还是开场 `-3 HP / -4 SAN` + `bird_flock` 战斗 |

#### (19) `e13_sign_early_checkout_shadow` — 【隐藏·掌握影子】把自己的名字提前写进讣告（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `spell:shadow` → 已注册：`shadow`（**14 MP / -5 SAN**）、`shadow_shard`(18G)、`charcoal`(5G)；**`worldRelations.ts` 已具 `sign_early_checkout` / `claim_early_checkout` 数据结构与防回退校验** |
| 原始设计 | 掌握影子或理智 ≤ 35%：耗少量法力或 -10 理智、荒野呼唤小幅上升；获暗影碎片 1 + 木炭 1 定金，激活跨周目「提前结账」——若本轮角色死亡，下周目开局/首个安全营地渡鸦送一包随机基础补给（浆果/松脂/硬通货） |
| 触发条件 | 隐藏选项（`hiddenIfUnmet: true`）：已掌握 `shadow` 且 `forbidRavenGrudge: true` |
| 建议成本 | **严格按 `shadow` 权威成本：法力 14、理智 -5**（遵循 V0.2.1 不得编造“少量法力”）；**荒野呼唤 +4** |
| 建议奖励 / 风险 | 立即获定金：`shadow_shard`×1 + `charcoal`×1（总基价 23G）；执行 `ravenAction: 'sign_early_checkout'`；写入本局记忆 `b2_e13_early_checkout_signed` |
| 跨代影响 | **写入 `worldRelations.raven.earlyCheckoutSignedGens`**；仅当本代以 `DEATH_NORMAL` 或 `DEVOURED_BY_WILDS` 真实死亡（主动重开/胜利不触发），下一代可领取 1 次返利并核销进 `earlyCheckoutClaimedGens` |
| 推荐平衡数值与待裁定点 | ① **必须同步配套实现返利消费者**：当前代码仅具 `worldRelations.ts` 状态读写，**尚无开局/营地领取返利的事件或自动核销钩子**；建议在解封本项与 (20) 时同步新增 1 个营地/首次出发优先提示事件（或 `createNewRun` 显式核销包），返利固定为 **10 金币 + `pine_resin`×1 + 随机基础浆果×1**（单代限领 1 次，幂等核销）；② 确认 (19) 与 (20) 的成本与定金一致 |

#### (20) `e13_sign_early_checkout_low_sanity` — 【隐藏·低理智】蘸泥把自己的名字写进讣告换定金（A 类）
| 维度 | 内容 |
| --- | --- |
| 原隔离标签 / 已满足实体 | `item:unregistered` → 已注册：`shadow_shard`(18G)、`charcoal`(5G) |
| 原始设计 | 与 (19) 同源的低理智分支：理智 ≤ 35，蘸泥签下自己名字换定金并激活「提前结账」 |
| 触发条件 | 隐藏选项（`maxSanity: 35`, `forbidRavenGrudge: true`, `hiddenIfUnmet: true`） |
| 建议成本 | **理智 -10**（低理智下风险更高）、**荒野呼唤 +4** |
| 建议奖励 / 风险 | 同 (19)：立即获定金 `shadow_shard`×1 + `charcoal`×1；执行 `ravenAction: 'sign_early_checkout'`；写入记忆 `b2_e13_early_checkout_signed` |
| 跨代影响 | 同 (19)：写入 `earlyCheckoutSignedGens`，仅真实死亡后下代在配套消费入口领取 1 次返利（推荐 `10G + pine_resin×1 + 1 基础浆果`） |
| 推荐平衡数值与待裁定点 | 与 (19) 绑定同步裁定返利额度及领取触发时机（推荐：下一代首次回到/位于营地时由渡鸦丢下包裹触发 1 次 `claim_early_checkout`，避免无 UI 反馈静默塞背包） |

---

## 三、仍维持硬阻塞的 7 项隔离选项清单（C 类 · 严禁解封）

下列 7 项仍缺少未注册的终局材料、BOSS、异常状态、专属道具或同伴剧情，继续保持 `pendingFeatureTag` 隔离：

| # | 事件 | 选项 ID | 原隔离标签 | 缺失实体 / 阻塞原因 | 预计解封前置条件 |
| --- | --- | --- | --- | --- | --- |
| 1 | E01 | `e01_melt_with_torch` | `item:unregistered` | 原案核心产出为冻结终局材料 `tree_heart`（树心） | 需先由负责人解封树心来源，或明确改用非终局涂层/松脂方案（如改用涂层方案则可转入 A 类） |
| 2 | E03 | `e03_scold_back_low_sanity` | `status:unregistered` | 原案依赖特殊眩晕/爆裂状态与低理智反骂机制未定稿 | 需裁定是改用纯数值收益还是接入眩晕状态 |
| 3 | E05 | `e05_pawn_memory` | `item:unregistered` | 原案直接产冻结终局材料 `soul_fragment`（灵魂碎片）1–2 份 + 地图揭露 2–3 隐藏点 | 终局材料 `soul_fragment` 解封或确定非终局替代奖励（注意：`e05_redeem_memory` 32G 赎回链已实装） |
| 4 | E05 | `e05_rob_pile` | `enemy:unregistered` | 需 BOSS 级敌怪 `raven`（渡鸦）实装 | Phase 3 / 终局 BOSS 批次注册渡鸦本体后再解封（同时成为 `raven.grudgeSeq` 的正式生产源） |
| 5 | E07 | `e07_betray_loot` | `item:unregistered` | 依赖冻结材料 `soul_fragment`（灵魂）与未注册状态「恶咒（Hex）」 | 终局材料与恶咒机制定稿后解封（其中 `hunter_blade` 与 `reinforced_coating` 均已注册） |
| 6 | E07 | `e07_kael_companion_assist` | `companion:kael_e07` | 凯德同行 E07 专属文案、体耗与奖励从未在设计稿定稿 | 负责人补充凯德 E07 分支策划文案与数值 |
| 7 | E13 | `e13_buy_obituary_slip` | `item:unregistered` | 依赖冻结材料 `soul_fragment`（灵魂）+ 未注册跨战异常抗性机制/讣告道具 | 终局材料与跨战异常状态抗性机制定稿后解封 |

---

## 四、负责人快速批复勾选建议

建议按优先级分两档一次性批复，下一开发批次即可直接落地并同步更新 27 项隔离断言与全量回归：

- **第一优先（闭环完整、无新增引擎架构改动，共 14 项）**：
  `e01_scrape_resin`、`e01_melt_with_fireblast`、`e01_extract_life_essence`、`e03_cast_you_are_pig`、`e03_feed_life_essence`、`e05_buy_rare_goods`、`e05_probe_with_charm`、`e06_buy_cage_pillbug`、`e06_buy_cage_imp`、`e07_purify_life_essence`、`e11_buy_wax_crate`、`e11_inspect_with_charm`、`e12_soothe_thorn_whip`、`e13_grudge_ambush`。
- **第二优先（需确认战斗胜利回调奖励 / 法术口径 / 跨代返利入口，共 6 项）**：
  `e06_raid_caravan`（确认单敌 `bloodhound` + 战后领奖与通缉）、`e07_cut_vines`（确认战后领奖）、`e07_purify_reverse_technique`（确认保留为“止血断藤”或删除）、`e12_dig_demon_flower`（确认战后领奖与 20% 荆鞭）、`e13_sign_early_checkout_shadow` & `e13_sign_early_checkout_low_sanity`（确认下代营地返利包 `10G + 松脂×1 + 基础浆果×1`）。
- **继续冻结（7 项）**：维持 C 类清单 7 项隔离，不解封终局材料（`tree_heart`/`nightmare_matter`/`soul_fragment`）与渡鸦/最终 BOSS。
