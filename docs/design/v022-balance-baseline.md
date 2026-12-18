# Whispering Wilds V0.2.2 — 权威数值基准与 Batch 2 待平衡槽位清单

> **用途：** 供项目数值策划（ChatGPT）作为统一标尺，制定 V0.2.2 Batch 2（E01 / E03 / E05 / E06 / E07 / E11 / E12 / E13）的正式数值。
> **数据来源：** 100% 实证抽取自当前仓库源码（[config.ts](file:///d:/whispering-wilds/src/game/config.ts)、[origins.ts](file:///d:/whispering-wilds/src/game/data/origins.ts)、[items.ts](file:///d:/whispering-wilds/src/game/data/items.ts)、[spells.ts](file:///d:/whispering-wilds/src/game/data/spells.ts)、[npcs.ts](file:///d:/whispering-wilds/src/game/data/npcs.ts)、[combat.ts](file:///d:/whispering-wilds/src/game/combat.ts)、[legacyEvents.ts](file:///d:/whispering-wilds/src/game/events/packs/legacyEvents.ts)）。

---

## 一、核心角色与开局五维基准

### 1.1 参考默认上限（`RESOURCE_CONFIG`）
- 生命上限：`24`｜体力上限：`100`｜饱食上限：`100`｜理智上限：`100`（永久削减保底 `45`）｜法力上限：`30`

### 1.2 五位可扮演角色开局属性（`CHARACTER_ORIGINS`）
| 角色 ID | 名称 | 生命 | 体力 | 饱食上限 (开局78%) | 理智 (起始/上限) | 法力 | 基础战力 | 起始金币 | 起始物品 / 法术 |
|---|---|---|---|---|---|---|---|---|---|
| `exiled_hunter` | 流亡猎手 | 26 | 105 | 100 (78) | 85 / 90 | 20 | 5 | 10 | `hunter_spear`×1, `raw_meat`×2, `pine_torch`×1 / 无法术 |
| `amnesiac_scholar` | 失忆学者 | 20 | 90 | 95 (74) | 92 / 100 | 45 | 2 | 14 | `matsutake`×1, `blue_berry`×2, `mana_elixir`×1 / `ember_bolt`, `lucid_ward` |
| `field_physician` | 荒原行医 | 28 | 95 | 100 (78) | 88 / 95 | 25 | 3 | 12 | `rusty_dagger`×1, `field_bandage`×2, `antidote`×1, `red_berry`×2 / `whisper_mend` |
| `deserter_scout` | 叛逃斥候 | 23 | 120 | 105 (82) | 82 / 90 | 20 | 4 | 16 | `rusty_dagger`×1, `pine_torch`×1, `cracked_compass`×1, `yellow_berry`×1 / 无法术 |
| `grave_scavenger` | 掘墓拾荒者 | 22 | 100 | 95 (74) | 48 / 100 | 35 | 3 | 26 | `rusty_dagger`×1, `scrap_metal`×2, `unknown_tuber`×2, `tobacco`×1 / `abyssal_gaze` |

### 1.3 常规行动体力/饱食/理智消耗与恢复基准（`RESOURCE_CONFIG`）
- **移动节点**：`-12` 体力（测绘师艾琳同行减 `3` 变 `9`；轻盈祝福 `×0.7`；乏力诅咒 `×1.25`）。
- **调查节点**：`-10` 体力。高理智(`>=65`)给随机补给+`6`金币；低理智(`<35`)给 `unknown_tuber` 且 `-4` 理智；中理智给 `5` 金币。
- **扎营休息**：`0` 体力消耗、`-6` 饱食、`+35` 体力、`+2` 生命、`+5` 理智（理智 `<35` 禁止睡眠）。
- **行动基础代价**：每次有效行动额外消耗 `2` 饱食；饱食 `<=15` 扣 `3` HP，饱食 `0` 扣 `5` HP。
- **低体力防卡档线**：警告线 `<=25`，事件池加权触发线 `<=30`（权重 `×2.5`）。
- **既有 24 事件典型体耗**：安全离开 `3~4`，搜索/祈祷 `4~6`，采集/探索 `7~10`，极少数危险互动 `10+`。

---

## 二、荒野呼唤五档与系统缩放（`WILDS_CALL_CONFIG` & `WILDS_CALL_TIERS`）

已批准五档常量（写入 `config.ts`）：
- **平静 (`calm`)**：`0–19`
- **警觉 (`alert`)**：`20–39`
- **危险 (`danger`)**：`40–59`
- **异化 (`warped`)**：`60–79`
- **核心 (`core`)**：`80–100`

受影响公式：
1. **敌人缩放**：`1 + wildsCall × 0.008`（呼唤 100 时 HP/ATK 为 `1.8×`）。
2. **理智波动缩放**：`1 + wildsCall × 0.008`（同时放大利智正向与负向数值）。
3. **祝诅触发**：`wildsCall >= 25` 起，基础率 `0.16` 随 `(wildsCall - 25) × 0.003` 提升。

---

## 三、战斗、法术与敌怪基准

### 3.1 物理战斗公式（`COMBAT_CONFIG` & `SATIETY_MULTIPLIERS`）
- **单次普攻消耗**：`8` 体力、`4` 饱食（撤退 `10` 体力；装备「咒刃」或独行「融入暗影」零消耗）。
- **结算伤害**：`round((baseCombat + weaponAtk) × buffMultiplier × satietyMultiplier)`
  - 饱食区间倍率：`>=80: ×1.35`｜`>=50: ×1.15`｜`>=25: ×1.0`｜`>=10: ×0.8`｜`<10: ×0.6`
  - 恶魔花「虐杀」：`×1.5` 攻击，每战 `-3` 理智。
  - 空手受击倍率：`×1.35`｜持械受击倍率：`×0.85`。
  - 武器强化：`+2` 攻击/级（最高 3 级）；磨刀石修 `+4` 耐久。
- **状态持续伤害（`STATUS_CONFIG`）**：
  - `poisoned`：每行动 `-1` 生命、`-1` 体力（仅限真实中毒机制，奶白蘑菇免疫 7 行动）。
  - `bleeding`：每行动 `-1` 生命、战斗中每回合 `-3` 生命。

### 3.2 现行 5 个法术基准（`SPELLS_CATALOG`）
| 法术 ID | 名称 | 法力消耗 | 理智变化 | 效果 |
|---|---|---|---|---|
| `ember_bolt` | 余烬弹 | 8 | -5 | 12 独立法伤（仅战时） |
| `frost_needle` | 霜针术 | 10 | -6 | 10 独立法伤 + 冻结 1 回合（仅战时） |
| `whisper_mend` | 低语缝合 | 10 | -4 | +9 生命 + 15 体力（战时/野外） |
| `lucid_ward` | 清明结界 | 9 | **+8** | 7 独立法伤 + 正向理智（战时/野外） |
| `abyssal_gaze` | 深渊凝视 | 14 | -10 | 仅理智 `<55` 可施，22 独立法伤（仅战时） |

> 注：未接入/未核实的 10 个法术（`暴风雪/荒野祝福/丰饶/炼金术/刀刃之舞` 与 `爆炎/你是猪/魅力/反转术式/影子`）当前全部保持 Fail-Closed，**严禁**在本表中编造其正式数值。

### 3.3 现行 14 个敌怪基准（`ENEMIES_CATALOG`）
| 敌怪 ID | 名称 | 基础 HP | 基础 ATK | 击杀金币 | 掉落 |
|---|---|---|---|---|---|
| `snow_wolf` | 雪原饥狼 | 18 | 4 | 8 | `raw_meat` |
| `wild_boar` | 狂暴霜獠野猪 | 24 | 5 | 10 | 必掉 `boar_meat` |
| `hunting_yeti` | 狂怒雪人 | 34 | 7 | 18 | 必掉 `yeti_meat`, 额外 `enhance_stone` |
| `boss_giant_elk` | BOSS · 荒野巨鹿 | 56 | 8 | 38 | 必掉 `elk_meat`, 额外 `ward_charm`/`enhance_stone` |
| `enemy_frost_scout` | 敌对霜裔斥候 | 28 | 6 | 16 | `whetstone`/`frost_axe` |
| `enemy_fungoid_forager` | 狂躁菌林采者 | 24 | 5 | 14 | `milk_mushroom`/`antidote` |
| `enemy_darkkin_drifter` | 暗裔影卫 | 30 | 7 | 20 | `tome_abyssal_gaze`/`mana_elixir` |
| `enemy_npc_wanderer` | 绝望行商 | 22 | 5 | 22 | 必掉 `field_bandage` |
| 唯一 NPC 敌对 (6位) | 艾琳/林/凯德/马罗/尼克斯/巨菇 | 24~36 | 5~8 | 15~42 | 各自对应遗物或高阶物 |

---

## 四、经济、物品价格与声誉基准

### 4.1 全量 49 件已注册物品价格表（`ITEMS_CATALOG.basePrice`）
- **交易售价**：买入价 = `max(2, round(basePrice × priceFactor))`；卖出价 = `max(1, floor(basePrice × 0.55))`。
  - 声誉友好(`>=20`)：`×0.85`｜中立：`×1.0`｜戒备(`<0`)：`×1.25`｜敌对(`<= -20`)或杀戮气息：拒绝交易。
  - **商路联动扩展**：被 `商队通缉` 时货价额外 `×2`；持有跨周目首件折扣时首件额外 `×0.85`。

| 类别 | 物品 ID 与基础价格 (`basePrice`) |
|---|---|
| **食物 (21)** | `own_flesh`(1), `unknown_tuber`(6), `red_berry`(7), `yellow_berry`(8), `blue_berry`(9), `raw_meat`(10), `black_berry`(11), `purple_berry`(14), `boar_meat`(14), `milk_mushroom`(15), `yeti_meat`(16), `cooked_meat`(18), `tobacco`(18), `matsutake`(24), `cooked_boar_meat`(24), `sugarcane`(26), `chlorophyll_essence`(28), `altar_relic`(30), `eternal_fruit`(32), `elk_meat`(45), `cooked_elk_meat`(70) |
| **花卉 (7)** | `rose`(22), `fake_flower`(24), `edelweiss`(25), `violet`(26), `demon_flower`(28), `rafflesia`(36), `darkkin_relic_flower`(45) |
| **武器 (5)** | `rusty_dagger`(18), `hunter_spear`(28), `ember_blade`(42), `frost_axe`(48), `cursed_blade`(80) |
| **药/具/材/书/遗物 (16)** | `scrap_metal`(8), `pine_torch`(10), `field_bandage`(12), `whetstone`(12), `antidote`(14), `stamina_tonic`(16), `mana_elixir`(16), `cracked_compass`(18), `tome_ember_bolt`(22), `tome_whisper_mend`(24), `tome_frost_needle`(26), `enhance_stone`(26), `tome_lucid_ward`(28), `ward_charm`(30), `tome_abyssal_gaze`(34), `toxic_spore_gland`(50) |

### 4.2 五阵营声誉基准（`REPUTATION_CONFIG` & `REPUTATION_DELTA_TIERS`）
- 现行五阵营：`wanderers`（雪原流民）、`mycelium`（幽谷菌落）、`darkkin_court`（暗裔低语庭）、`frost_kin`（北境霜裔）、`wild_spirits`（林野古灵）。
- 已有交互阈值：`<= -20` 敌对拒交，`<0` 涨价 `1.25×`，`>= +20` 友好降价 `0.85×`；击杀成员 `-35`。
- Batch 2 初始声誉变动基准：**小幅 `3` / 中幅 `6` / 大幅 `12`**。

---

## 五、Batch 2 八个事件待 ChatGPT 定稿平衡的精确槽位清单

下列槽位目前在代码中为待定/隔离状态，**未自行选取中值硬编码**，请策划逐项给出定稿数值与替代物料决定：

| 事件 | 选项 ID / 机制 | 待定数值与平衡内容 |
|---|---|---|
| **E01 倒悬的树脂林** | `e01_scrape_resin` | 体力消耗（原案 10–15）；产出物品替代方案（原案松脂 2–3、坚韧藤蔓 1–2）；高唤值战斗敌怪与触发概率 |
| **E01 倒悬的树脂林** | `e01_melt_with_torch` / `fireblast` / `extract` | 扣火把耐久点数；狂怒/融化荒野呼唤增量；烧毁概率；`树心`/`生命精华` 替代或延后决策 |
| **E01 倒悬的树脂林** | `e01_listen_forest_echo` | 倾听消耗的固定理智点数（原案 8–12） |
| **E03 满口秽语的菌圈** | `e03_force_harvest` | 损失理智（原案 5–10）；触发中毒/菌裔战斗概率；收获奶白蘑菇(2–3)与松茸(1–2)的定值与体力成本 |
| **E03 满口秽语的菌圈** | `e03_feed_berries` / `scold_back` | `e03_feed_berries` 理智回复定值（原案 10–15，目前仅实装扣 2 浆果 + `mycelium +3`）；反骂理智/眩晕/奖励定值 |
| **E05 渡鸦的失物当铺** | `e05_buy_rare_goods` | 稀有货售价、可采购列表及低声誉次品沾染概率（**梦魇物质禁入普通低价池**） |
| **E05 渡鸦的失物当铺** | `e05_pawn_memory` / `redeem_memory` | 典当理智扣除（原案 15–25）或理智上限削减、揭示数量、跨周目赎回金币价（原案双倍硬通货） |
| **E05 渡鸦的失物当铺** | `e05_rob_pile` | 强抢战斗敌怪配置、掠夺金币与物品数量、声誉扣减（建议参照大/中档） |
| **E06 背负铁笼的流浪商队** | `e06_buy_cage_*`（三档分支） | 购买铁笼固定金币价格；警觉档猴子抢包袱后返利概率/数量；危险档西瓜虫护甲/藤蔓奖励；异化以上放生暗裔小鬼扣声誉与升唤值点数 |
| **E06 背负铁笼的流浪商队** | `e06_raid_caravan` | 袭击商队护卫组合、掠夺金币/补给数量、通缉附带 `wanderers` 声誉大幅扣减 |
| **E07 被藤蔓绞紧的猎人** | `e07_cut_vines` / `betray_loot` / `kael` | 割藤体力（原案 15–20）、流血概率、敌怪替代、获救浆果数量、声誉大升(`+12`?)/大降(`-12`?)；**凯德同行分支 (`e07_kael_companion_assist`) 的正式文案、体力消耗与奖励** |
| **E11 雾中独行商人的封蜡箱** | `e11_help_cart_friendly` | 助推消耗体力（建议 15 与通缉态对齐）、商人回礼金币/物品与 `wanderers` 声誉增量（触发跨周目首件 `0.85×` 折扣） |
| **E11 雾中独行商人的封蜡箱** | `e11_buy_wax_crate` | 封蜡箱统一金币价格；良性箱/高唤值风险箱具体掉落与中毒概率（**树心不得入常规盲盒**） |
| **E12 渗红的荆棘果园** | `e12_pick_outer_berries` / `gentle_orchard` | 采集体力（原案 5–10）、浆果数量（原案 3–4）及流血概率；跨周目「温和果园」无伤补给饱食度/浆果定值 |
| **E12 渗红的荆棘果园** | `e12_dig_demon_flower` / `soothe_thorn_whip` | 战斗敌怪与开场流血/中毒概率；恶魔花数量(1–2)、理智/声誉扣除 |
| **E13 渡鸦的树梢讣告** | `e13_grudge_ambush` / `buy_obituary_slip` / `sign_early_checkout` | 乌鸦记仇偷袭损失生命与理智定值；购买讣告纸条金币价、理智损失(原案 5–8)；提前结账理智扣除(10)、荒野呼唤增量、定金替代物与**下周目真实死亡后开局返利额度** |
