# 变更记录

游戏版本取自 [`APP_VERSION`](src/game/config.ts)。下表日期使用本地提交时间（UTC+8）。

## 未发布 · V0.5.1 荒野手记

- 书名与事件标题使用马善政，道具名使用站酷小薇，叙事保持宋体。加入纸纤维、茶渍、撕边和朱砂山印。
- 整合双语卷首、场景渐隐、行动费用、状态反馈、背包与制作索引、交易、跨代时间线和终局插画。低理智使用静态圈注与边缘染墨，动效尊重系统和游戏开关。
- 舆图基于原节点数据绘制定种曲线、迷雾和已知地点标记，支持双指缩放、拖动与复位。保留原有战斗、经济、事件和存档。
- 补齐表现层类型与测试兼容，新增 Chromium 双语点击与多视口回归。见[验收报告](docs/ui/v051-acceptance-report.md)。

## 开发中 · V0.6.0 全面交互与沉浸体验工程（`feat/v060-interaction-immersion` · 待本地验收）· 2026-12-20

- **Batch 1 — 基础交互反馈**：建立独立表现设置存储、确定性反馈引擎、按钮触感/焦点/移动端防残留状态、六项资源即时增减高亮与平滑条、Motion 非遮挡物品反馈提示栈（支持短时合并与稀有淡金强调）。
- **Batch 2 — 纯文字战斗反馈**：新增 `<10%` / `10–25%` / `≥25%` 分级受击反馈与 220ms 防叠加冷却（0 伤/免疫/闪避/非战斗消耗绝不震动），支持法术分类反馈、武器损坏/状态异常提示、BOSS 二形态转阶段一次性强调，以及不阻断存档的可跳过死亡过渡。
- **Batch 3 — 统一音效系统**：引入 Howler.js 封装独立 `AudioManager`，覆盖 UI/物品/战斗/探索共 35 项自然材质拟音（CC0-1.0），实现按需缓存、四通道音量、静音、节流、并发限制、去重、首次交互解锁、页面隐藏暂停与加载失败静默降级。
- **Batch 4 — 环境与沉浸体验**：新增 `ambientDirector.ts` 覆盖 14 个地图节点与天气至 7 类区域声景，支持 1.5–3.0s 交叉淡入淡出与 `wildsCall` 克制压迫感调制。
- **Batch 5 — 纯文字模式与设置中心**：在设置中心与标题页提供一键纯文字模式（与音效/动效独立，隐藏全部插画/肖像/头图/图标/地图底图并回收空间），提供 6 项视觉开关与 4 路 0–100 连续音量滑块，尊重 `prefers-reduced-motion`。
- **Batch 6 — 回归测试与交付文档**：新增 `tests/v060-interaction-immersion.test.ts` 与 [V060_INTERACTION_DESIGN.md](docs/V060_INTERACTION_DESIGN.md)、[V060_AUDIO_ASSET_MANIFEST.md](docs/V060_AUDIO_ASSET_MANIFEST.md)、[V060_ACCEPTANCE_REPORT.md](docs/V060_ACCEPTANCE_REPORT.md)；保留原 509 项测试与 V0.5.0 玩法/存档语义，待本地终端执行 `install / generate-audio / lint / test / build` 与隔离浏览器验收。

## 未发布 · V0.5.0 统一集成 · 2026-12-20

- `integration/v050-full` 通过 `b1b7d76` 汇合 UI 修复 `7b935fc` 和美术 `94e4266`。保留全部 16 项修复与 40 个本地文件，接入旧纸纹理、分隔线、火漆印章、按钮装饰和图钉。
- 优化窄屏行囊、制作和舆图。地图图层独立命名，图标预留尺寸。战斗继续使用纯文字。玩法、事件与存档沿用修复分支。
- 游戏与 npm 根版本同步至 V0.5.0。新增版本、资源、映射、终局 4 项自动化测试，以及浏览器图片解码、延迟与失败回归。

## 未发布 · V0.5.0 UI 审计修复 · 2026-12-20

- 在 `fix/v050-ui-audit` 关闭 16 项 UI 缺陷。覆盖舆图焦点隔离、选项换行、费用与伤害预览、窄屏导航、禁用原因、遗物与结局显示、战报、语言、重开确认及样式复用。
- 沿用原游戏版本、数值、事件内容与存档协议。验证结果见[项目交接](docs/PROJECT_STATUS.md)。

## V0.4.0-rc1（`release/v0.4.0-rc1` · 发布候选，待批准合入 main / 未推送）· 2026-12-19

- **P0 终局 BOSS 转阶段与存档安全修复（`DEF-001`，`cfc49f5`，已集成至 `integration/v040-full`）**：修复 `src/game/storage.ts` 中 `hasSemanticRegression` 误将【荒野之心】一形态击破原地转二形态的阶段计数器重置判为 `VERSION_CONFLICT` 导致 4/6 结局软锁的问题；同步新增显式校验封堵 `form2 → form1` 逆向回退及同场任意换怪，完整保留跨阶段单调字段、跨标签页冲突与死亡不可复活防线，并新增永久回归套件 `tests/v040-def001-boss-phase-storage.test.ts`。
- **版本号正式升级（`DEF-002`）**：将 `src/game/config.ts` 的 `APP_VERSION` 更新为 `V0.4.0`，同步标题页/结局编年史展示、自动化测试断言与工程交接文档。
- **统计上报限流与优雅降级（`DEF-003`）**：`server.ts` 为 `POST /api/stats` 拆分独立软限流（60 次/分钟，超限返回 HTTP 200 与 `rateLimited: true`，不刷盘且避免浏览器 429 控制台报错；AI 接口保持严格 429 保护）；`src/App.tsx` 增加客户端 5 秒节流与 60 秒退避。
- **结局后跨代重开体验修复（`DEF-004`）**：`src/App.tsx` 新增 `handleReturnToTitleAfterEnding` 绑定至 `EndChronicleCard.onPlayAgain`，结局后点击「继承世界历史·第 N 代启程」先返回第 N 代标题页，允许点击「换一位旅人」切换出身后再开局，完整保留跨代已测绘节点、遗体、唯一 NPC 永久死亡与编年史。
- **RC1 门禁与真实浏览器最终验收**：新增 `tests/v040-rc1-release-readiness.test.ts`；`tsc --noEmit`、全量测试与 `vite build` 全部通过；真实 `Chromium 161.0.8219.4` 隔离生产验收实现 6/6 结局全通、结局后回标题页选出身开第 2 代通过、存档刷新/双标签同步/冲突保护/死后禁续关通过、20 屏双语零溢出（显示 `V0.4.0`），全程 0 控制台/页面/请求错误。

## V0.4.0 全面玩法完成集成基线（`integration/v040-full` · 历史记录）· 2026-12-19

- **唯一集成基线保全（`ceedd67`）**：核查全部分支与 worktree 真实祖先拓扑，基于 `integration/v040-phase2`（`fed3432`，整合 Phase 1 `7590bb7` 与 Phase 2 Batch 1–2 `5d4d711`）合并 `feat/v040-phase2-batch3`（`9108ddc`），建立唯一清晰基线 `integration/v040-full`；保留全部历史分支、worktree 与 `docs/design/` 未提交 Rev 2.1 原稿。
- **终局目录、战斗机制与双形态最终 BOSS（`b815c59`）**：
  - 新增 5 把终局武器（`ebony_club` 乌木大棒、`antler_warblade` 鹿角战刃、`soul_scourge` 灵魂鞭挞、`mantis_twin_blades` 螳螂双刃、`life_blade` 「生命」圣刃）、5 种终局材料（`tree_heart`、`nightmare_matter`、`soul_fragment`、`mantis_left_arm`、`mantis_right_arm`）、终局法术 `dragon_roar`（龙吟四海，18 MP / -6 SAN / 28 焰伤 / 削弱下 2 次反击 -4 / 每战限 1 次）及对应法卷 `tome_dragon_roar`、被动护符遗物 `obituary_slip`（死亡通知单）。
  - 新增 5 个零套利终局锻造配方（`CRAFT_RECIPES` 扩充至 30 个）。
  - 新增 7 种终局敌怪与 BOSS：`mantis_god`（双臂智能互补掉落）、`omniscience_skull`、`boss_raven`（每 3 次反击振翼闪避下一次普攻）、`boss_treant`（每反击再生，火焰/生命圣刃抑止）、`boss_shadow_lord`（暗裔穿防+低理智狂化），以及双形态最终 BOSS `boss_wilds_heart_form1` → 原地无缝转阶段 `boss_wilds_heart_form2`（转阶段免反击、二形态暗裔穿防 + 每第 2 次反击再生 + 火焰/生命圣刃/龙吟四海抑止）。
  - 新增 `combatVictoryRewards` 仅战胜发奖门控、4 条声誉/NPC 联动胜利结局（`VICTORY_DAWN_WARDEN` / `VICTORY_VERDANT_CYCLE` / `VICTORY_ABYSSAL_SOVEREIGN` / `VICTORY_ASHEN_LONER`）及 `EndChronicleCard` 双语呈现、`parchmentRelayCount` 合法性校验与 `WILDS_HEART_SLAIN_WORLD_FLAG` 跨周目持久化。
- **27 项事件隔离全面解封与终局剧情闭环（`dda005d`）**：
  - 逐项补齐实体依赖、资源扣费、失败路径与防重复领取规则，解封 `arcMycelium.ts`（14/14）与 `arcRavenTrade.ts`（13/13）全部 27 项 `pendingFeatureTag`（残留 0），并清除内部 `【隐藏·` 前缀、统一中英文法力提示与零套利定价。
  - 新增 `src/game/events/packs/v040EndgameContent.ts`（7 个 `endgame_v040` 事件，营地与荒野核心零侵入，全事件配备无前置安全退出，覆盖螳螂神、全知头骨、枯荣古树人、暗影茶席、风脊龙吼碑、陨落铁匠窖藏与渡鸦提前结账跨代包裹兑现）。
  - 升级 `main_wilds_core_finale`：保留原双结局，接入 `confront_wilds_heart` 最终 BOSS 战与战后 4 条声誉归宿（含零阵营门槛保底结局）。
- **全量自动化验证与数值平衡（`67dddf6`）**：新增 4 份终局与平衡回归套件（`v040-endgame-combat-weapons`、`v040-endgame-events-unblock`、`v040-endgame-balance-matrix`、`v040-endgame-full-run-storage`），更新 13 份旧目录/隔离断言；`tsc --noEmit`、全量测试套件与 `vite build` 全部通过。详见 [V040_FINAL_GAMEPLAY_AUDIT.md](docs/development/V040_FINAL_GAMEPLAY_AUDIT.md)。

## V0.4.0 第一阶段集成候选 · 2026-12-19

- 在 `integration/v040-phase1` 合并 QA 与第一阶段。交易只维护同场余量，兼容旧版已购数。新增物品另掷一次，保留每件旧物和新物各自的原有概率。
- 拦截已死亡巨鹿的过期挑战，修正战斗药效与涂层读档、同回合限次、月露理智提示，以及仍可制备补给或火源时的吞噬误判。
- 新增 68 项永久回归。共 436 项通过，类型、生产构建和隔离浏览器专项通过。[独立审计报告](docs/development/V040_PHASE1_INTEGRATION_AUDIT.md)列出 27 项保持隔离的依据。主线仍为 V0.3.2，未发布。

## V0.4.0 开发中（`feat/v040-gameplay-completion` · 尚未合入 main）· 2026-12-19

- **Batch 1（材料、药水与涂层）**：注册 10 种新材料（含 `reinforced_coating`）与 11 种新药水（合计 70 件物品、15 件 `medicine`）；实现战斗每回合限饮 1 瓶、同类增益不叠加只刷新、50% 百分比减伤硬上限、血犬血清每回合限 1 次吸血与致死截断、强效宁神独立刷新 `invigoratedSanityGuardActions`、月露施法理智减半向上取整、霜髓抗寒与 35% 冻结、强化涂层原位保留与换装实例追踪，以及三计时域与 `settleCombatExitModifiers` 唯一出口收敛。
- **Batch 2（统一制作系统）**：注册 25 个统一制作配方 `CRAFT_RECIPES`（烹饪 3 + 锻造整备 8 + 炼金 14），实现 `attemptCraftRecipe` / `previewCraftRecipe`（确定性制作、失败零副作用、营地/猎屋炼金免体力、不可堆叠择优、火源优先级、战斗封锁），保留旧接口兼容并在行囊页接入三工站与涂层按钮；通过全量 25 配方经济套利与生肉库存守卫校验。
- **Batch 3（掉落与节点采集）**：按分级概率与显式 RNG 扩展 8 种敌人材料/药水掉落；按方案 A 维持巨鹿唯一不重生并实现首次击败与 `elk_meat` 并行保底掉 `giant_elk_antler`（写入世界标记 `boss_giant_elk_first_antler_claimed`）；扩展 L0–L1 / L2 / L3–L5 分层节点调查材料采集。
- **Batch 4（商人库存与防刷新漏洞）**：扩展 7 位商人基础/高级材料、药水与派系特产及荒野呼唤值 30/35 门控（严守生肉不上架）；新增同遭遇 `encounterTradePurchases` 追踪，修复同一次遭遇关闭后重开交易面板刷新限购库存的问题。
- **Batch 5–6（事件关系与存档兼容）**：逐项复核 152 事件与 27 项隔离（保持未批准项 Fail-Closed），验证 E01 带涂层遗体转移与巨鹿首掉世界印记；零 Schema 破坏完成 V0.1 裸 JSON / V2 双信封旧战斗回合字段初始化、`TimedModifier.durationUnit` 归一化、涂层遗体保存、巨鹿标记与同遭遇限购防回退校验。32 份测试 **331/331 通过**，`tsc --noEmit` 与 `vite build` 通过。

## V0.3.2 发布前 QA · 已快进至本地 main

- 修复商店关闭重开或刷新页面后补货的问题。同次遭遇重开保留售罄状态，不推进回合、不消耗资源，也不重复领取声誉和商队信任。
- 白毛风可凭裂纹罗盘或艾琳引路通过。黑冰罡风可凭护林骨符或施放清明结界通过。同时满足两个条件时只显示一条有效路线。
- 修复英文地图呼唤和武器耐久、调查横幅物品标记，以及跨代谢礼和琥珀块根的中文文本。

## V0.3.2 · 2026-12-19 · 已合入本地 main，未发布

### 战斗、生存与存档

- 独行「融入暗影」只减免本场首次成功施法。付费首施也锁定记录，普通攻击和失败尝试不消耗资格。战斗续行、扣费与双语费用预览共用同一判定。事件施法仍按选项结算。
- 咒刃仅奖励主攻击直接击杀，最后一点耐久仍有效。损坏武器需修复后装备。修正尼克斯遭遇条件、满恢复效果、烟草与医师交互及火源选择。
- 补齐旧档成长数据，有本局凭据时恢复咒刃领取与理智上限扣减记录。防止重复领取和同一场战斗的施法资格回退。延迟事件到期重新校验条件，修正暗语可见性、锻造预检与材料占用。

### 交易、掉落与商队通缉

- **Batch 4** 将单件卖价统一为基础价的 55% 乘以状态系数，向下取整且最低 1 金币。耐久系数为 20% 加上剩余比例的 80%，充能按剩余比例计。修复两件堆叠物卖出或丢弃一件时整组消失的问题。死亡的唯一 NPC 不能重新开店或沿用旧报价。
- 14 种敌人使用可注入的随机数。普通和精英的随机池分别在掷点小于 0.70 和 0.85 时触发，首领和唯一 NPC 的非空池必触发。每次命中均匀抽取一件，必掉物独立发放。移除按回合取模的掉落判定，未增加连续落空保底。
- **Batch 5 核验** 复用 V0.3.1 C1 的通缉登记。只有主动袭杀马罗或荒原行商才会触发跨代双倍物价，自卫和撤退不触发。马罗在世时可付 28 金币销账，永久死亡后可由荒原行商代办，固定收取 42 金币。两条路径共用 `clear_wanted`。

### 验收

本地 `main` 从 `52de5f1` 快进至 `5ebaf88`。原有 281 项加上 15 项交易测试和 11 项经济与掉落测试，共 **307/307 通过**。类型检查和生产构建通过。152 个事件、442 个选项及 27 项隔离身份与快进前一致。详见[项目交接](docs/PROJECT_STATUS.md)。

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
| 2026-12-18 | `08832ce`、`e859090`、`6698b93` | 合并 Batch 2.1 的首施与致死来源修复，保留主动袭杀标记及成长记录 |
| 2026-12-18 | `40c7aa8` | 接入 Batch 3 事件、读档、花语及测试增量 |
| 2026-12-19 | `d7383b9` | 完成旧档、袭击来源、暗语与合成一致性修复，修正 Batch 3 测试 |
| 2026-12-19 | `52de5f1` | 新增马罗永久死亡后的 42 金币代办路径 |
| 2026-12-19 | `89a23a6`、`5ebaf88` | 统一卖价、校验交易资格并接入分级随机掉落 |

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

**后续处理**　当时未纳入验收的 Batch 3 测试已在 `d7383b9` 修正，并计入 V0.3.2 全量结果。真实浏览器多标签页仍待实测。

## V0.3.0 · 已提交（`3b7f5e7`）

**实现证据**见 [版本声明](src/game/config.ts)、[注册表](src/game/events/registry.ts)、[事件包](src/game/events/packs/) 和 [V0.3.0 回归](tests/v030-events-expansion.test.ts)。

- 新增 10 个 `v030*.ts` 内容包，共 120 个事件。覆盖探索、采集、生存危机、NPC 与交易、战斗、仪式、理智、跨周目、连续剧情和非常稀有遭遇。连同旧池 24 个和 Batch 2 的 8 个，当前共注册 152 个。
- 「没有影子的人」「第二座营地」「被埋葬的钟声」「饥饿的神明」各有四段剧情。新增事件中有 5 个仅经延迟队列触发。
- V0.3.0 测试覆盖注册和分类配额、双语字段、专属掉落限制、资源不足、跨代领取、剧情互斥、延迟调度和存读。

**已验证**　8 项 V0.3.0 测试通过。固定种子 120,000 次选择模拟命中 115 个非延迟新增事件，5 个延迟事件另测。生产注册校验返回空错误列表。

**待验证**　完整自然游玩中的剧情触发频率和经济平衡、各分支从开局到结局的可达性，以及事件中的施法语义。模拟包含预先构造的进度与世界状态。

## V0.2.2 · 历史归档（测试已纳入 `3b7f5e7`）

**事件基础设施**　旧 [data/events.ts](src/game/data/events.ts) 保留导出接口，24 个旧事件迁入 [legacyEvents.ts](src/game/events/packs/legacyEvents.ts)。注册、条件、双池加权、效果解释、进度和世界关系分文件管理。引入重复作用域、冷却、声明式效果、延迟事件、世界凭据和未接入能力隔离。

**Batch 2**　[菌丝线](src/game/events/packs/arcMycelium.ts) 接入 E01、E03、E07、E12，[渡鸦与商路线](src/game/events/packs/arcRavenTrade.ts) 接入 E05、E06、E11、E13。按这两包和旧池计算，当期集合为 32 个。支持成组扣料、火源耐久、异常状态、遗物单件转移、商路折扣与跨代关系记录。部分数值已进入代码，不能直接沿用[数值基准](docs/design/v022-balance-baseline.md)末尾的待定清单。

**交互修订**　同次遭遇保持非唯一 NPC 姓名，补充交易离开路径、价格提示、可见选项连续编号、结算差值、地图反馈、版本标签和人物页跨代摘要。

**已验证**　`v022-events-system`、`v022-batch2-events`、`v022-batch2-balance`、`v022-gameplay-qa-fixes` 共 27 项通过。包括旧池对照、抽样、资源与概率边界、折扣核销和部分组件静态渲染。

**待验证／未接入**　Batch 2 的 49 个选项中 27 个仍隔离，E07 当前只有离开分支。当时的关系测试直接构造部分前置状态。商队通缉已在后续版本接通，记仇、典当、提前结账和温和果园仍未开放完整链路。

## V0.2.1 · 历史归档（测试已纳入 `3b7f5e7`）

- [核心规则](tests/v021-core-rules.test.ts)覆盖致死即锁定、死亡提交失败重试、体力预览与执行、叙事响应白名单、既有存档不可信记忆过滤。
- [事件加固](tests/v021-event-hardening.test.ts)覆盖采集点按节点与选项核销、黑浆果随机合法选项、界碑一次领取、自由行动禁止无来源产金、遗体物品保留原实例与旧 ID 列表兼容。
- [R-01 战斗](tests/v021-r01-combat.test.ts)覆盖行动耗尽、可用药食、换装、修复、法卷与法力、禁撤退、最后一击、反击致死和旧战斗读回。无行动且无恢复手段才触发吞噬。

**已验证**　三份测试共 73 项通过。现有实现分散于 `actionRules.ts`、`combat.ts`、`engine.ts`、`storage.ts`、`eventProgress.ts`、`sharedCatalog.ts`、`server.ts` 和 UI。现有 Git 记录不足以把每个改动精确归入某次提交。

**待验证／设计提案**　[22 个事件原稿](docs/design/random-events-design.md)及[修订稿](docs/design/random-events-v021-revision.md)包含提案和阻断项。H-08 的实例保留已有回归证据，E18 专属事件仍未按编号注册。提案中提到的法术和材料不能直接计入当前目录。

## V0.1.1 · 回归套件及后续加固

**已提交**　`01ebbea` 增加 [经济](tests/v011-economy.test.ts)、[持久化](tests/v011-persistence.test.ts)、[规则](tests/v011-rules.test.ts) 和[共享夹具](tests/v011-fixtures.ts)。提交记录仅证明引入这些测试。

**后续加固**　`3b7f5e7` 已包含[持久化审计测试](tests/v011-persistence-audit.test.ts)。相关覆盖范围包括 V2 双信封、版本与提交身份检查、Web Locks、旧档升级、故障回滚、重开保护、多标签页同步和终局响应归属。

**已验证**　上述四份测试在当前代码上共 36 项通过。**待验证**　真实浏览器并发、存储受限和迁移告警交互详见[交接审计](docs/PROJECT_STATUS.md)。

## V0.1 · 快照已提交

`59f3ead` 包含 5 种出身、14 个地图节点、24 个事件，以及生存状态、食物与花语、装备、法术、纯文字战斗、NPC、同行与交易。普通死亡、吞噬与两条胜利路径均已定义。世界和活动角色使用两个独立的裸 JSON 存储键，当时还没有 V2 提交协议。

**已验证**　[验收脚本](tests/v01-acceptance.test.ts)在当前工作区通过。脚本覆盖编号 1–13，其中 9 与 10 合并执行，Node 将整个文件统计为 1 项。**待验证**　未重放 V0.1 历史构建和历史测试环境。
