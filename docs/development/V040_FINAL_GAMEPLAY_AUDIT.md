# Whispering Wilds V0.4.0 — 全面玩法完成独立最终审计报告

> **审计日期**：2026-12-19
> **审计分支**：`integration/v040-full`（HEAD：`67dddf6`，本文档提交前）
> **状态分级原则**：严格区分 **`VERIFIED`**（已通过真实引擎自动化测试、静态校验与生产构建验证）与 **`IMPLEMENTED`**（已完成代码与构建落地，但尚待真实浏览器人工长局交互试玩验收）。

---

## 一、Git 拓扑核查与成果保全审计

| 检查项 | 实测结论 | 状态 |
| --- | --- | --- |
| 历史分支真实祖先关系 | 已通过提交图核实：`main` = `integration/v040-phase1`（`7590bb7`）；`integration/v040-phase2`（`fed3432`）合并了 Phase 1（`7590bb7`）与 Phase 2 Batch 1–2（`5d4d711`）；`feat/v040-phase2-batch3`（`9108ddc`）包含 4 个探索/经济法术与审计回归 | `VERIFIED` |
| 唯一开发集成基线 | 新建 `integration/v040-full`，在 `ceedd67` 完整整合 `fed3432` + `9108ddc`（合并基线即通过 473/473 全量测试），后续以清晰分批提交推进：`b815c59`（核心系统与终局目录）→ `dda005d`（27 项解封与终局事件/六结局）→ `67dddf6`（终局回归与平衡矩阵测试） | `VERIFIED` |
| 历史资产与未提交稿保全 | 未删除任何旧分支与 worktree；未推送 GitHub；`docs/design/README.md` 与 `docs/design/v040-survival-crafting-spec.md` 两份未提交 Rev 2.1 原稿原样保留、未暂存、未覆盖 | `VERIFIED` |

---

## 二、全系统闭环审计

### 1. 目录完整性与获取/用途闭环

| 目录 | 最终规模 | 闭环核查结果 | 状态 |
| --- | ---: | --- | --- |
| 物品总目录 (`ITEMS_CATALOG`) | **106** | 新增 5 把终局武器、5 种终局材料、`tome_dragon_roar` 与 `obituary_slip`；所有武器均有真实事件/锻造获取途径，支持装备、耐久损耗、修复、强化、涂层与折价出售 | `VERIFIED` |
| 法术目录 (`SPELLS_CATALOG`) | **20** | 新增终局法术 `dragon_roar`（18 MP / -6 SAN / 28 焰伤 / 削弱下 2 次反击 -4 / 每战限 1 次）；20 个法术均具备学习法卷/事件入口、消耗限制与结算逻辑 | `VERIFIED` |
| 敌人与 BOSS 目录 (`ENEMIES_CATALOG`) | **31** | 新增 `mantis_god`、`omniscience_skull`、`boss_raven`、`boss_treant`、`boss_shadow_lord` 及双形态最终 BOSS `boss_wilds_heart_form1` → `boss_wilds_heart_form2`；每个敌怪均含属性、战报预告、特殊机制、掉落配置与战术反制方式 | `VERIFIED` |
| 统一制作配方 (`CRAFT_RECIPES`) | **30** | 烹饪 3 + 锻造整备 13（含 5 个终局武器锻造配方）+ 炼金 14；全部配方原料均有明确采集/掉落/交易来源；全量 30 配方与商店/事件价格满足零经济套利（买价/原料成本严格高于卖价，生肉永不上架） | `VERIFIED` |
| 事件与选项 (`GAME_EVENTS`) | **192 / 560** | 完整保留原 152 事件 SHA-256 指纹（`3b2671b547570453aca5ae41f250323e84fdffb124485b274a5d9caf04e23a2f`）；新增 7 个 `endgame_v040` 事件（营地/核心零侵入、全事件配备安全退出）；`validateEventRegistry()` 返回 `[]` | `VERIFIED` |
| 原 27 项隔离 (`pendingFeatureTag`) | **0 残留** | `arcMycelium.ts`（14/14）与 `arcRavenTrade.ts`（13/13）全部在补齐真实实体依赖、扣费、失败路径与防刷门控后解封，无通过直接删标签伪造完成 | `VERIFIED` |
| 终局区域与多结局 | **6 条胜利结局** | `main_wilds_core_finale` 保留经典 `VICTORY_BEACON` / `VICTORY_COVENANT`，接入 `confront_wilds_heart` 双形态最终 BOSS 战，战后按声誉与同伴关系分流至 `VICTORY_DAWN_WARDEN`、`VICTORY_VERDANT_CYCLE`、`VICTORY_ABYSSAL_SOVEREIGN` 及零阵营门槛保底结局 `VICTORY_ASHEN_LONER`（杜绝死路） | `VERIFIED` |

### 2. 关键交互与跨系统边界验证

- **螳螂神双臂智能互补掉落**：持 `mantis_left_arm` 时必掉 `mantis_right_arm`，持 `mantis_right_arm` 时必掉 `mantis_left_arm`，并在目录中显式声明 `supplementalLoot`，彻底消除高刷取挫败感（`VERIFIED`）。
- **战后奖励严格门控**：`combatVictoryRewards` 仅在战斗胜利出口结算，撤退逃跑不发放任何战利品（`VERIFIED`）。
- **渡鸦「提前结账」跨周目闭环**：前代签约死亡 → 下一代在 `pine_trail` 触发一次性领包（+16G、`pine_torch`、`cooked_meat`）→ 领取后立即核销不可重复兑现（`VERIFIED`）。
- **存档迁移与防伪保护**：V0.1 裸 JSON 与 V2 双信封往返读写一致；`WILDS_HEART_SLAIN_WORLD_FLAG`、`RIFT_MAP_UNLOCKED_WORLD_FLAG`（需携带真实 `worldEventClaims` 凭据，伪造会被 `hasUnauthorizedWorldClaimsOrFlags` 拦截）、终局武器与 `parchmentRelayCount` 叠层均通过读写与越界拦截回归（`VERIFIED`）。

---

## 三、真实引擎数值平衡审计（含实测发现与修复）

基于 `tests/v040-endgame-balance-matrix.test.ts` 使用真实引擎（`createCombatState` / `performCombatAttack` / `performCombatSpell` / `useSupplyItem` / `attemptCombatRetreat`）对多套流派与终局 BOSS 进行实机回合模拟：

1. **双形态最终 BOSS 多解性验证（`boss_wilds_heart_form1` `baseHp 68 / baseAtk 8` → `boss_wilds_heart_form2` `baseHp 58 / baseAtk 9`）**：
   - 双刃物理爆发流（螳螂双刃 + 强效生命药水 + 体力药剂 + 屏障）：**通关**（无唯一解依赖）。
   - 生命续航流（生命之刃 + 体力药剂 + 屏障 + 龙吟四海）：**通关**。
   - 法术火伤流（鹿角战刃 + 龙吟四海 + 余烬火弹 + 药水）：**通关**。
   - 暗裔魂刃流（灵魂鞭挞 + 体力药剂 + 死亡通知单 + 屏障，`wildsCall = 85` 低理智工况）：**通关**。
2. **终局五强 BOSS / 精英与新手边界验证**：
   - 常规中后期备战构筑（乌木大棒 + 药水 + 护符 + 基础法术）可稳定击败 `boss_treant`、`mantis_god`、`omniscience_skull`、`boss_shadow_lord` 与 `boss_raven`。
   - 零准备初始角色（生锈匕首、无药、无法术）无法无准备击败双形态终局 BOSS，但面对终局 BOSS 仍可合法撤退脱身，不存在无解强制死局。
3. **验证阶段实际捕获并修复的缺陷**：
   - **经济套利漏洞**：`v040EndgameContent.ts` 初版中 `nightmare_matter` 事件购入价为 18G，低于其 25G 卖价；经自动化经济套利测试捕获后立即上调至 34G。
   - **战斗引擎与描述偏差**：`boss_wilds_heart_form2` 初版实现为每次反击都触发再生且 `life_blade` 未置位 `enemyBurnedThisRound`，与目录描述（每第 2 次反击再生，火焰/「生命」圣刃/「龙吟四海」阻断）不一致；经真实引擎平衡测试捕获并已修正对齐。
   - **事件施法金币夹具边界**：`event_b2_sealed_wax_crate.e11_inspect_with_charm` 解封后同时需要「魅力」与 `18G`，同步补齐 `v031-core-loop.test.ts` 满足条件夹具的金币/体力前置。

---

## 四、自动化验证结果汇总

| 校验项目 | 执行命令 | 实测结果 | 级别 |
| --- | --- | --- | --- |
| TypeScript 静态类型检查 | `npm.cmd run lint` (`tsc --noEmit`) | 退出码 0，0 错误 | `VERIFIED` |
| 全量自动化回归与平衡测试 | `npm.cmd test` | 全部测试文件（含 4 份新增终局/平衡/全流程存档套件）0 失败 0 跳过 | `VERIFIED` |
| 事件注册表静态审计 | `validateEventRegistry()` | 返回 `[]`（192 事件 / 560 选项 / 0 隔离残留） | `VERIFIED` |
| Vite 生产构建 | `npm.cmd run build` | Vite 8.4.4，1710 modules，281ms，`dist/assets/index-DxHlQ9As.js` 构建成功 | `VERIFIED` |

---

## 五、剩余风险清单（供下一阶段立项与发版前参考）

1. **真实浏览器长局试玩与多标签页人工实测尚未执行（`IMPLEMENTED` 待 `VERIFIED`）**：
   - 本轮全量验证覆盖了真实游戏引擎逻辑、存储层并发防回退与静态组件渲染，但尚未在真实浏览器中手动跑完一整局从新游戏到 6 条终局结局的 UI 点击路径与跨标签页写冲突。建议合入 `main` 前做一轮隔离浏览器快速烟雾试玩。
2. **纯文字 UI 与信息密度待下一阶段统一重构**：
   - 按既定要求本阶段未对 UI 进行大规模视觉重构，当前行囊工站（30 配方）、终局长战报与法术栏（20 法术）仍沿用旧版紧凑布局，下一阶段 UI 优化时需重点处理信息层级、筛选折叠与战斗战报可读性。
3. **前端生产包体积与 Vite 未来版本兼容提示**：
   - `vite build` 提示单包 `dist/assets/index-*.js` 为 `1,179.40 kB`（gzip `391.80 kB`，超过 500 kB 建议阈值），且 `vite.config.ts:22` 使用了 `__dirname`（Vite 未来原生配置加载器建议改用 `import.meta.dirname`）。可在下一阶段 UI 重构时一并做路由/事件包代码分割与配置清理。
4. **未提交设计原稿与主线合入决策**：
   - `docs/design/README.md` 与 `docs/design/v040-survival-crafting-spec.md` 两份未提交改动仍按要求原样留在工作区未暂存；`integration/v040-full` 尚未合并回 `main` 也未推送远端，需由项目负责人审阅后拍板合入与 `APP_VERSION` 升版时机。
5. **外部服务联调范围**：
   - Express 服务端与可选 Gemini 叙事服务未在本轮纯玩法闭环中做线上真实 API 压测，沿用本地确定性叙事回退保障离线与测试稳定性。
