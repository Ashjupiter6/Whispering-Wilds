# 项目交接与工程状态

## V0.5.1 荒野手记 · 本地验收完成，未发布

沿用 `feat/v060-interaction-immersion` 的最新工作树，基准 `275f657`，验收时 HEAD 为 `196db96`，另含未提交文件。并行批次已带入部分展示片段，交接时须一起保留新增组件、样式、图标与锁文件。旧章节反映各批次当时的状态。

第二轮已补齐毛笔标题、宋体叙事、站酷小薇道具名及旧纸撕边。交付时请包含 `public/type/` 的字形与许可、`public/paper/` 及 `src/folio.css`。

本轮类型检查、生产构建、520 项自动化、原画 40 份、中文和英文各 560 项点击、140 组浏览器布局及双语六胜两死均通过。未验收实体设备、真实外部服务或预生成 WAV。详见[验收与修改清单](ui/v051-acceptance-report.md)和[截图对照](ui/v051-comparison.html)。

## V0.6.0 全面交互与沉浸体验工程（`feat/v060-interaction-immersion` · 待本地验收）· 2026-12-20

独立分支 `feat/v060-interaction-immersion` 基于 `integration/v050-full`（`3cd3672`）在独立 worktree（`D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\v060-interaction-immersion`）完成全部 6 个批次代码、回归测试与交付文档，暂未合并 `main`、未推送、未打发布标签、未删除历史分支与 worktree。

- **已完成 6 个独立批次**：Batch 1 基础交互反馈（触感按钮、六项资源增减高亮、Motion 物品提示栈）、Batch 2 纯文字战斗分级反馈（`<10%` / `10–25%` / `≥25%`、法术分类、BOSS 转阶段强调、可跳过死亡过渡）、Batch 3 统一 Howler.js 音效系统（35 项自然材质 SFX、四通道音量、节流/去重/并发限制/页面隐藏淡出/静默降级）、Batch 4 七类区域与天气环境音（1.5–3s 交叉淡入淡出与 `wildsCall` 克制调制）、Batch 5 一键纯文字模式与独立表现设置中心（独立键 `whispering_wilds_presentation_v060`，不写入游戏存档，尊重 `prefers-reduced-motion`）、Batch 6 回归测试（`tests/v060-interaction-immersion.test.ts`）与全套交付文档（[交互设计](V060_INTERACTION_DESIGN.md)、[音频资产清单](V060_AUDIO_ASSET_MANIFEST.md)、[验收报告](V060_ACCEPTANCE_REPORT.md)）。
- **待本地终端验收项**：因本轮宿主运行器策略服务异常阻断 `npm`/`node` 执行，`npm.cmd install`、`node --experimental-strip-types scripts/generate-audio-assets.mjs`、`npm.cmd run lint`、`npm.cmd test`、`npm.cmd run build` 与隔离浏览器验收均标记为**待验收**，具体复验命令见 [V060_ACCEPTANCE_REPORT.md](V060_ACCEPTANCE_REPORT.md)。

## V0.5.0 统一集成候选 · 2026-12-20

当前工作树为 `integration/v050-full`。合并提交 `b1b7d76` 的双亲为 UI 修复 `7b935fc` 与美术 `94e4266`，验收代码为 `959f133`。本地主线仍为 `bdba6f2`。暂未合并主线、推送或打标签。下方旧章节仅说明各阶段当时的状态。

| 验收项 | 结果与边界 |
| --- | --- |
| 版本与工程 | 游戏显示 V0.5.0，npm 根版本 0.5.0。两个历史测试文件只同步严格版本预期与标题。505 项保留，新增 [4 项集成检查](../tests/v050-integration.test.ts)。类型检查、509 项测试、生产构建通过。game-data 仍有 640.36 kB 分包警告。 |
| UI 与美术 | [16 项修复](ui/v050-audit-remediation-report.md)复验，保留[四批 40 个资源](art/v050-art-asset-manifest.md)。35 个 WebP 和 5 个 SVG 在生产服务可解码，构建副本与源文件一致。行囊和制作图标加载成功与失败时行布局稳定。地图窄屏避免重复标题，关闭键与深度可换行。 |
| 引擎与存档 | 对照 RC1，106 件物品、30 个配方、20 种法术、192 个事件、560 个选项、31 种敌人、14 个节点通过。93 场 1,194 回合固定随机轨迹一致。保留纯文字战斗、V0.1 裸档与 V2 双信封，覆盖首领转阶段刷新、六胜、死亡、跨页冲突和下一代继承。 |
| 浏览器 | 回环生产服务与独立 Chromium 161 合成档。双语各点击 560 个选项。6 种视口 × 2 种语言 × 3 档原生缩放，310 个页面状态。六种胜利按前置条件分别构造，浏览器校验结局和插画，自动化另测逐回合实战。未覆盖实体手机、非 Chromium 浏览器及在线模型。 |

维护时先运行 `npm run lint`、`npm test`、`npm run build`。浏览器检查独立于 npm 测试。用临时 Playwright 配置访问本机 127.0.0.1 生产服务，每个存档用例使用空白配置。除 `tests/browser/v050-map.mjs` 与 `v050-session.mjs` 外，新增 [图片专项](../tests/browser/v050-image-stability.mjs)。`decodeArt(page)` 逐张解码，`checkImageStability(page, { lang, fail })` 在进入终章后阻塞地图与场景，分别以成功和失败状态释放，测量位置、焦点与存档。原美术截图脚本依赖 Playwright 和页面的在线字体。

## 历史阶段 · V0.5.0 UI 修复候选 · 2026-12-20

`fix/v050-ui-audit` 基于 `457073b`，最终验收代码为 `2dfc970`。本轮 16 项闭环，建议进入集成评审，未合并、未推送、未打标签。原修复目录已用于美术分支，本轮在 `work/verify-ui/ui` 复核，不包含美术开发成果。

- `npm run lint`、`npm test`、`npm run build` 均通过。原 499 项测试文件无改动，新增 6 项，共 505 项通过。图标独立分包，game-data 仍有 640.36 kB 的构建警告。
- 对照 `bdba6f2`，106 件物品、30 个配方、20 种法术、192 个事件、560 个选项、14 个节点及 31 种敌人复验通过。93 场共 1,194 回合固定随机轨迹一致。结局条件不足仍允许按原规则尝试，界面预先显示失败与费用。
- 隔离 Chromium 161 合成档实测双语各 560 项点击及 36 组布局。原生缩放下双入口焦点循环、六种胜利、第二形态刷新、跨页冲突与下一代继承通过。永久浏览器检查见 `tests/browser/v050-map.mjs`、`tests/browser/v050-session.mjs`，每个导出函数使用全新空白配置，在本地回环生产服务执行。
- 详见[复验摘要](ui/v050-audit-remediation-report.md)。未覆盖所有自然随机路径、实体手机、非 Chromium 浏览器或在线模型。

## V0.4.0 Release Candidate 1（`release/v0.4.0-rc1` · 待最终发布批准）· 2026-12-19

**Whispering Wilds V0.4.0 已在独立发布候选分支 `release/v0.4.0-rc1` 完成 P0 集成、剩余全部缺陷（`DEF-002` / `DEF-003` / `DEF-004`）修复、全量自动化门禁回归与真实浏览器最终验收（未合并 `main`、未推送 GitHub、未打正式发布标签，暂停等待最终发布批准）。**

| 核对项 | 结果 |
| --- | --- |
| 分支与基线保护 | `integration/v040-full` 已以 `--ff-only` 集成 P0 修复 `cfc49f5`；`release/v0.4.0-rc1` 切自 `cfc49f5`（独立 worktree `D:\whispering-wilds-qa-v040`）；全部历史分支、worktree 与 `D:\whispering-wilds\docs\design\` 两份 Rev 2.1 原始设计稿完好未动 |
| 缺陷闭环（4/4 `VERIFIED`） | **`DEF-001`（P0）**：双形态荒野之心转阶段不再触发 `VERSION_CONFLICT` 回滚，同时显式拦截逆向回退 `form2 → form1`；**`DEF-002`（P2）**：`APP_VERSION` 更新为 `V0.4.0` 并同步全部文档与测试；**`DEF-003`（P3）**：`/api/stats` 独立软限流优雅降级 HTTP 200 + 客户端 5s 节流/60s 退避；**`DEF-004`（P3）**：结局后点击「继承世界历史」先返回第 N 代标题页允许「换一位旅人」切换出身并完整保留跨代遗产。当前未决缺陷 **P0: 0 / P1: 0 / P2: 0 / P3: 0** |
| 自动化门禁与构建（`VERIFIED`） | `npm.cmd run lint`（`tsc --noEmit`）0 错误；`npm.cmd test` 全量套件（含 `tests/v040-def001-boss-phase-storage.test.ts` 与 `tests/v040-rc1-release-readiness.test.ts`）0 失败 0 跳过；`validateEventRegistry()` 返回 `[]`；106 物品 / 30 配方 / 20 法术 / 31 敌人 / 192 事件 / 560 选项 / 0 `pendingFeatureTag`；`npm.cmd run build` 通过 |
| 真实浏览器 RC1 验收（`VERIFIED`） | 隔离生产服务 `http://127.0.0.1:4179` + `Chromium 161.0.8219.4`：`QA-01` 自然游玩 113 操作、`QA-02` 核心系统 7/7、`QA-03` 全 6 结局 6/6（含双形态实机通关、负向门槛拦截、结局后回标题页选出身开第 2 代）、`QA-04` 刷新/双标签同步/冲突保护/死后禁续关 4/4、`QA-05` 20 屏双语响应式 0 溢出 0 泄漏且版本显示 `V0.4.0`，全程 **0 控制台/页面/请求错误** |

## V0.4.0 P0 缺陷修复分支（`fix/v040-def001-boss-phase-transition`）· 2026-12-19

**针对真实浏览器最终验收发现的 P0 阻塞缺陷 `DEF-001`（双形态最终 BOSS 转阶段触发 `VERSION_CONFLICT` 软锁 4/6 结局），已在独立 worktree（`D:\whispering-wilds-qa-v040`）基于 `integration/v040-full`（`68fd110`）创建修复分支 `fix/v040-def001-boss-phase-transition` 完成修复、永久回归补齐与真实浏览器 6/6 结局复测（未合入 `integration/v040-full`/`main`、未推送 GitHub、未混入版本号或 P3 改动）。**

| 核对项 | 结果 |
| --- | --- |
| 分支与隔离基线 | `fix/v040-def001-boss-phase-transition`（基于 `68fd110`）；主仓库 `D:\whispering-wilds`（`integration/v040-full`）及 `docs/design/` 两份 Rev 2.1 设计原稿均原封未动 |
| 根因与修复 | `src/game/combat.ts:656-691`（`transitionWildsHeartToPhase2`）在同场原地切入 `boss_wilds_heart_form2` 时重置阶段内计数器 `enemyCounterCount = 0`、`enemySpecialTriggered = false`，被 `src/game/storage.ts:1454-1478`（`hasSemanticRegression`）误判为同场语义回退并回滚。修复仅放行 `prior.enemyId === 'boss_wilds_heart_form1' && current.enemyId === 'boss_wilds_heart_form2' && current.round > prior.round` 的阶段内计数器重置，同时新增显式拦截拒绝 `form2 → form1` 逆向回退及同场任意换怪；跨阶段单调字段、跨标签页冲突保护与死亡不可复活机制全部原样保留 |
| 永久回归测试 | 新增 [tests/v040-def001-boss-phase-storage.test.ts](../tests/v040-def001-boss-phase-storage.test.ts)（3 组双信封持久化测试）：覆盖一形态转二形态、转阶段后刷新/读档、二形态续战击杀、全部 6 结局逐回合持久化达成（零跳过战斗），以及 6 类非法回退/逆向转阶段/跨标签页旧版写入/死亡复活拦截断言 |
| 构建与自动化验证（`VERIFIED`） | `npm.cmd run lint`（`tsc --noEmit`）0 错误；`npm.cmd test` 全量测试（含新增 DEF-001 回归套件）0 失败 0 跳过；`npm.cmd run build`（Vite 生产构建，301ms）通过 |
| 真实浏览器复测（`VERIFIED`） | 隔离生产服务 `http://127.0.0.1:4179`（`NODE_ENV=production` + `server.ts`）+ `Chromium 161.0.8219.4` 重跑 `QA-03`：**6/6 结局全部 `VERIFIED`**（0 控制台/页面/请求错误；4 条 BOSS 路线全部真实完成 Form 1 → Form 2 → 龙吟四海 → 击杀 → 负向门槛拦截 → 第 2 代推进）；重跑 `QA-04`：刷新恢复、双标签同步、旧标签冲突拦截、死亡禁续关 4/4 `VERIFIED`（存档安全防线零退化） |
| 延后处理项 | `DEF-002`（P2，`src/game/config.ts:6` 版本号仍为 `V0.3.2`）、`DEF-003`（P3，高频重开 `/api/stats` 429）、`DEF-004`（P3，结局后重开跳过标题页选出身）均未混入本次 P0 提交，留待后续独立处理 |

## V0.4.0 全面玩法完成集成基线（`integration/v040-full`）· 2026-12-19

**Whispering Wilds V0.4.0 全面玩法完成工程已在唯一集成基线分支 `integration/v040-full` 完成落地并通过全量自动化验证（`tsc --noEmit`、全量测试套件与 `vite build` 全部通过；未合并 `main`、未推送 GitHub，等待下一阶段统一 UI 改造与真实浏览器端到端试玩验收）。**

| 核对项 | 结果 |
| --- | --- |
| 唯一集成基线与提交链 | `integration/v040-full`：合并基线 `ceedd67`（整合 `integration/v040-phase2` `fed3432` + `feat/v040-phase2-batch3` `9108ddc`，完整保留 Phase 1 商店/材料/炼金与 Phase 2 Batch 1–3 全部成果）→ `b815c59`（终局目录、战斗引擎、双形态最终 BOSS、存档扩展与 4 条声誉结局）→ `dda005d`（27 项隔离全面解封、7 个终局事件、`main_wilds_core_finale` 六结局）→ `67dddf6`（4 份终局/平衡/全流程存档回归套件与旧测试对齐）。历史分支、worktree 与 `docs/design/` 两份未提交 Rev 2.1 原稿均完好保留未动 |
| 自动化验证（`VERIFIED`） | `npm.cmd run lint`（`tsc --noEmit`）0 错误；`npm.cmd test` 全量测试套件 0 失败 0 跳过（含新增 4 份终局测试套件 `v040-endgame-combat-weapons` / `v040-endgame-events-unblock` / `v040-endgame-balance-matrix` / `v040-endgame-full-run-storage`，完整保留既有全部有效回归）；`validateEventRegistry()` 返回 `[]`；`npm.cmd run build`（Vite 8.4.4，1710 modules，281ms）通过 |
| 完整内容目录 | 物品 **106** 件（含 5 把终局武器：`ebony_club` / `antler_warblade` / `soul_scourge` / `mantis_twin_blades` / `life_blade`、5 种终局材料：`tree_heart` / `nightmare_matter` / `soul_fragment` / `mantis_left_arm` / `mantis_right_arm`、法卷 `tome_dragon_roar` 与遗物 `obituary_slip`）；法术 **20** 个（新增终局法术 `dragon_roar` 龙吟四海）；敌人/BOSS **31** 种（新增 `mantis_god` / `omniscience_skull` / `boss_raven` / `boss_treant` / `boss_shadow_lord` 与双形态最终 BOSS `boss_wilds_heart_form1` → `boss_wilds_heart_form2`）；统一制作配方 **30** 个（烹饪 3 + 锻造 13 + 炼金 14，全量零套利）；事件 **192** 个（原 152 基线 SHA-256 指纹零变动 + 33 个 `phase2_proto` + 7 个 `endgame_v040`）、选项 **560** 组、**剩余 `pendingFeatureTag` 隔离项 0**（全部 27/27 按真实依赖与规则解封） |
| 终局与六条胜利结局 | `main_wilds_core_finale` 保留经典双结局（`VICTORY_BEACON` / `VICTORY_COVENANT`），新增 `confront_wilds_heart` 触发双形态最终 BOSS 战；击破后解锁 4 条声誉/NPC 联动结局：`VICTORY_DAWN_WARDEN`（破晓守望者）、`VICTORY_VERDANT_CYCLE`（翠林轮回）、`VICTORY_ABYSSAL_SOVEREIGN`（深渊主宰）与零阵营门槛保底结局 `VICTORY_ASHEN_LONER`（灰烬孤旅，杜绝终局死路） |
| 真实引擎平衡与系统闭环 | 真实引擎多流派模拟验证（双刃物理爆发 / 生命续航 / 鹿角火伤法术 / 暗裔魂刃）均可在合理回合数内通关双形态荒野之心（不存在唯一解），零备战初始角色无法无准备秒杀且保留撤退脱身路径；实测阶段揪出并修复了 `nightmare_matter` 事件买价套利漏洞（18G → 34G）与 `boss_wilds_heart_form2` 每回合误触发再生 / `life_blade` 未阻断再生的实现偏差 |
| `IMPLEMENTED` vs `VERIFIED` 边界 | 核心引擎、目录闭环、27 项解封、双形态 BOSS、六结局、数值平衡矩阵、V0.1/V2 存档迁移与生产构建均为自动化 **`VERIFIED`**；真实浏览器交互试玩、多标签页人工实测与下一阶段统一 UI 改造标记为 **`IMPLEMENTED`（待人工/浏览器验收）**，详见独立审计报告 [V040_FINAL_GAMEPLAY_AUDIT.md](development/V040_FINAL_GAMEPLAY_AUDIT.md) |

## V0.4.0 第二阶段第三批原型开发分支（`feat/v040-phase2-batch3`）· 2026-12-19

**Phase 2 Batch 3（+4 探索/经济法术、+4 法卷、+4 自然学习入口、独立 27 项事件解封裁定表与补充战斗/回归审计）已在独立 worktree（`D:\whispering-wilds-phase2-b3`）基于 `5d4d711` 完成分批实施与全量验证（所有 Phase 2 项均标 `IMPLEMENTED` 待真实浏览器验收；未合并、未推送）。**

| 核对项 | 结果 |
| --- | --- |
| 分支与工作树 | `feat/v040-phase2-batch3`（自 `5d4d711` 切出独立 worktree `D:\whispering-wilds-phase2-b3`）；分 3 批独立提交：4 探索/经济法术与存档/UI 接入、4 学习事件与补充战斗/旧测试审计验收、独立事件解封裁定表与交接文档同步；未触碰主工作区及其他 worktree |
| 验证 | 40 个测试文件，**368 项通过，0 失败，0 跳过**（较 `5d4d711` 新增 2 份 Batch 3 回归共 10 项，全部既有 358 项有效测试完整保留通过）；`tsc --noEmit`、`validateEventRegistry()`（返回 `[]`）与 `vite build` 退出码均为 0 |
| 目录增量 | 法术 **15 → 19**（+荒野祝福 `wilds_blessing` / 丰饶 `abundance` / 炼金术 `alchemy` / 魅力 `charm`，`UNINTEGRATED_SPELL_IDS` 已清零）；物品 **90 → 94**（+4 对应法卷）；敌人 **24**、武器 **15** 不变；事件 **181 → 185**（+4 `V040_PHASE2_BATCH3_EVENTS`，原 152 事件 SHA-256 指纹零变动）；选项 **523 → 535**；**27 项既有隔离全部保留未解封** |
| 四法术机制边界 | **荒野祝福**（12 MP/-3 SAN，下 3 次有效移动体耗 -4 最低 0；独行融入暗影 0 体移动不白耗次数；兼容艾琳/静林露/轻盈）；**丰饶**（10 MP/-2 SAN，下次有效节点调查额外 +1 普通浆果；全图查完禁施、失败/重复调查不消耗；兼容尼克斯低理智调查）；**炼金术**（8 MP/-2 SAN，下次需耗体力的成功炼金免体不免材料；免费营地/失败/锻造/独行融入暗影不消耗）；**魅力**（10 MP/-3 SAN，下次非敌对交易首件 9 折；与友好 0.85/商队 0.85 择优不叠加且择优落空时不白耗；不绕过商队通缉 2× 与 28G/42G 销账；25 配方在 9 折下无套利）；全量禁无收益重复施放刷新、支持角色页非战施法与交易横幅、V0.1/V2 读档兼容与防伪造 |
| 补充战斗与审计核查 | ① **暗裔穿透一致性**：`darkkin_imp` 与 `darkkin_blade_fiend` 均一致穿透护林骨符/庇护/铁皮/霜髓/持械减伤且严格尊重鬼魅/影子/乏力/屏障/脆弱边界；既有老怪 `enemy_darkkin_drifter` 与 `enemy_npc_nyx` 维持 `ignoresDefense` 未启用以保全 V0.3.2/V0.4.0 基线平衡（待负责人拍板是否回溯同步）；② **深层精英退路**：全部 6 个 Phase 2 深层精英（血犬/荆棘丛/暗裔剑魔/西瓜虫/野猪王/雪王）均验证存在零前置避战离开选项与合法战中撤退；③ **旧测试断言审计**：复核 `a89a75e..5d4d711` 全部修改测试，仅 `v032-batch21-combat.test.ts` 将独行融入暗影首施遍历从全目录收窄为原 5 法术，已在 `tests/v040-phase2-batch3-audit-acceptance.test.ts` 补齐全部 10 个 Phase 2 战斗法术独行首施免蓝/差一拦截/每战限一次回归 |
| 事件解封裁定表与边界 | 已输出独立裁定文档 [EVENT_UNBLOCK_DECISION_TABLE.md](development/EVENT_UNBLOCK_DECISION_TABLE.md)（20 项实体依赖已满足候选详表：原 18 项 + Batch 3 魅力 2 项；7 项硬阻塞清单）；所有 27 项隔离与终局冻结材料/最终 BOSS 均未解封；Phase 2 全量条目保持 `IMPLEMENTED`（非 `VERIFIED`）待真实浏览器验收 |

## V0.4.0 第二阶段第二批原型开发分支（`feat/v040-phase2-batch2`）· 2026-12-19

**Phase 2 Batch 2（+6 敌人、+6 武器、+6 法术、+6 法卷、+18 自然入口事件）已在独立 worktree（`D:\whispering-wilds-phase2-b2`）基于 `062c810` 完成分批实施、全矩阵平衡实测与旧档/跨代兼容验证（均标 `IMPLEMENTED` 待真实浏览器验收；未合并、未推送）。**

| 核对项 | 结果 |
| --- | --- |
| 分支与工作树 | `feat/v040-phase2-batch2`（自 `062c810` 切出独立 worktree `D:\whispering-wilds-phase2-b2`）；分 3 批独立提交：目录与战斗机制、18 自然入口与跨代回归、平衡矩阵与交接文档；未触碰主工作区及其他 worktree |
| 验证 | 38 个测试文件，**358 项通过，0 失败，0 跳过**（较 `062c810` 新增 3 份 Batch 2 回归共 12 项，全部既有 346 项有效测试完整保留通过）；`tsc --noEmit`、`validateEventRegistry()`（返回 `[]`）与 `vite build` 退出码均为 0 |
| 目录增量 | 敌人 **18 → 24**（+猴子/暗裔小鬼/暗裔剑魔/西瓜虫/野猪王/雪王）；物品 **78 → 90**（+6 武器：骇人骨棒/雪王肾结石/仪式匕首/手术刀/泣血/暗仪刺刀；+6 对应法卷）；法术 **9 → 15**（+反转术式/暗蚀/影子/你是猪/暴风雪/刀刃之舞）；事件 **163 → 181**（+18 `V040_PHASE2_BATCH2_EVENTS`，原 152 事件 SHA-256 指纹零变动）；选项 **475 → 523**；**27 项既有隔离全部保留未解封** |
| 关键机制与核查 | 暗裔系（`darkkin_imp`/`darkkin_blade_fiend`）无视护林骨符/庇护/铁皮/霜髓/持械减伤，**绝不绕过鬼魅完全免疫、影子闪避、屏障与乏力**；猴子首击藏金不透支（胜归还、退损失）、西瓜虫偶数缩壳普攻减半向上取整、野猪王首次半血下次反击 +3、雪王每三次反击扣 6 体力；6 武器按实例首击与条件词条；6 法术满血无流血拒用/低理智加伤/每战限一次/需可用武器且不触发武器击杀；V0.1/V2 旧档归一化与同场每战限一次法术防回退 |
| 隔离与验收边界 | 27 项既有隔离中 18 项已满足实体依赖（清单见 `GAMEPLAY_COMPLETION_CHECKLIST.md`）、9 项仍缺未注册/冻结实体，**全部暂未解封**；Phase 2 Batch 1 & Batch 2 因未经真实浏览器端到端验收均标记为 `IMPLEMENTED`（非 `VERIFIED`） |

## V0.4.0 第二阶段首批原型开发分支（`feat/v040-phase2-batch1`）· 2026-12-19

**Phase 2 首批原型（4 敌人、4 武器、4 法术 + 4 法卷 + 11 自然入口事件）已在独立 worktree（`D:\whispering-wilds-phase2`）完成分批实施、全矩阵数值平衡实测与旧档兼容验证（未合并、未推送）。**

| 核对项 | 结果 |
| --- | --- |
| 分支与工作树 | `feat/v040-phase2-batch1`（自 `feat/v040-gameplay-completion` `a89a75e` 切出独立 worktree `D:\whispering-wilds-phase2`）；分 3 批提交：目录与战斗机制、自然入口与实机路径、平衡矩阵与交接文档；未改动主工作区与既有 Codex worktree |
| 验证 | 35 个测试文件，**346 项通过，0 失败，0 跳过**（较 `a89a75e` 新增 3 份 Phase 2 回归共 15 项）；`tsc --noEmit`、`validateEventRegistry()`（返回 `[]`）与 `vite build` 退出码均为 0 |
| 目录增量 | 敌人 **14 → 18**（+鸟群/骷髅剑士/血犬/荆棘丛）；物品 **70 → 78**（+朽木棍/骨刺/猎刃/荆鞭 4 武器，+乏力/强力/屏障/爆炎 4 法卷）；法术 **5 → 9**（+乏力/强力/屏障/爆炎）；事件 **152 → 163**（+11 `V040_PHASE2_BATCH1_EVENTS`，原 152 事件 SHA-256 指纹零变动）；选项 **442 → 475**；**27 项既有隔离全部保留（含 `e01_melt_with_fireblast`）** |
| 关键机制与实机路径 | 敌方特技开战/前置战报预告与致死免行动、独立材料掉落槽（不影响旧池 RNG）、猎刃按实例第 3 击重斩 +5 / 额外 1 耐久（换装/读档不重置、末点耐久退回普攻）、骨刺破骷髅首击减伤、荆鞭免荆棘反伤（致死免反伤与反伤致死截断）、战斗法术增减益刷新不叠加且离场清除、屏障按最低 1 伤验证、重复法卷不消耗；完整跑通「林缘拾棍 → 遭遇骷髅 → 换取骨刺 → 破盾击杀」与「猎屋学强力 → 挑战血犬 → V2 存档读档续战」 |
| 冻结与待决边界 | 终局冻结项（树心/双臂组件/灵魂碎片/鹿角战刃配方/生命/龙吟四海/最终双形态首领）与其余 12 敌 / 11 武器 / 11 法术全部保持未注册或冻结；27 项 Batch 2 隔离均未解封；真实浏览器端到端实测待合并前补测 |

## 历史交接 · 第一阶段集成验收 · 2026-12-19

本地 `main` 已从 `6ea17b0` 快进至 `9c7bce5`。独立分支 `integration/v040-phase1` 通过 `e16f01c` 合并 `a89a75e`，随后在 `cb80d40` 完成审计修补。第一阶段未合入主线，应用版本仍为 V0.3.2。下方保留两条开发分支各自的历史记录。

- 集成验收通过 38 份文件、436 项测试，TypeScript 检查和生产构建均退出 0。隔离 Chrome 已验证库存、刷新、危机选项、药物、涂层和制作。152 个事件、442 个选项及 27 项隔离身份与主线一致。
- 交易以 `encounterShop.remaining` 为准。后续合并仅保留 `encounterTradePurchases` 的读档迁移。掉落模拟须分别处理原随机池与 `supplementalLoot`，保留必掉物和巨鹿首次奖励。
- [审计报告](development/V040_PHASE1_INTEGRATION_AUDIT.md)列出概率、缺陷、全部隔离依据与验证边界。Rev 2.1 的两份未提交草稿仍在原仓，未纳入本分支。第二阶段工作树独立推进。

## V0.4.0 生存与制作系统开发分支（`feat/v040-gameplay-completion`）· 2026-12-19

**Phase 1 全部 6 批次已落地并通过验证（尚未合入 `main`、尚未发布）。** 从 `main` `6ea17b0` 切出独立开发分支，完整实现已批准的 [V0.4.0 生存物资与制作系统规格（Rev 2.1）](design/v040-survival-crafting-spec.md)，开发完成度清单见 [GAMEPLAY_COMPLETION_CHECKLIST.md](development/GAMEPLAY_COMPLETION_CHECKLIST.md)。

| 核对项 | 结果 |
| --- | --- |
| 分支与提交 | `feat/v040-gameplay-completion`（自 `6ea17b0` 切出，分批提交：基线清单 + Batch 1–6）；未改动 `fix/v032-browser-qa` 等并行 worktree，保留 `docs/design/` 原稿未暂存 |
| 验证 | 32 个测试文件，**331 项通过，0 失败，0 跳过**（较 V0.3.2 新增 6 份 V0.4.0 回归共 24 项）；`tsc --noEmit` 与 `vite build` 退出码均为 0 |
| 目录增量 | 物品 **49 → 70**（+10 材料含强化涂层、+11 药水，合计 15 件 `medicine`）；统一制作配方 **25 个**（烹饪 3 + 锻造整备 8 + 炼金 14，保留旧导出兼容）；事件 **152**、选项 **442**、隔离项 **27** 不变，`validateEventRegistry()` 返回 `[]` |
| 关键机制 | 三计时域（`exploration_action`/`combat_round`/`combat_encounter`）与 `settleCombatExitModifiers` 出口收敛、战斗每回合限饮 1 瓶、50% 减伤硬上限、血犬单回合限 1 次吸血、强化涂层原位保留与换装实例追踪、巨鹿方案 A 首次保底掉 `giant_elk_antler`、分层节点调查采集、商人呼唤门控（30/35）与同遭遇重开不刷新限购库存、V0.1/V2 零破坏读档归一化 |
| 暂停边界 | 第一阶段全部已批准项均为 `VERIFIED`；第二阶段未注册敌怪/武器/法术/终局内容均受 `BLOCKER A/D` 与待定数值冻结，已标为 `BLOCKED` 等待负责人裁定放行 |

## V0.3.2 发布前 QA · 已快进至本地 main

`fix/v032-browser-qa` 基于本地 `main` 的 `6ea17b0`，已快进至 `9c7bce5`。下方保留主线验收记录。

- **交易**　16 个交易入口在同次遭遇重开时保留余量，不推进回合、不重发奖励。旧档仍有有效报价时按实存余量恢复。旧版已关店且未保存余量时，无法还原此前的购买次数。新遭遇重新生成库存。
- **事件**　白毛风有有效艾琳时走引路路线，否则需裂纹罗盘。黑冰罡风优先护林骨符，无骨符时施放已掌握的清明结界并支付 9 法力。两项均保留原 ID，只结算一条路线。
- **回归**　保留主线 307 项，新增 [24 项交易测试](../tests/v032-qa-shop.test.ts)和 [13 项事件与双语测试](../tests/v032-qa-events-ui.test.ts)。28 个文件共 344 项通过，类型检查、生产构建通过。注册校验无错误，152 个事件、442 组选项和 27 项隔离身份与基线一致。
- **浏览器**　使用临时 Chrome 配置、合成存档和生产包，验证马罗交易关店刷新、开店刷新、售罄禁购，以及两组事件的 8 种中英文组合与 6 条可执行路径。真实多标签页并发和长局游玩未在本轮覆盖。

## V0.3.2 本地 main · 2026-12-19

**验收通过，尚未发布。** 本地 `main` 从 `52de5f1` 快进至 `5ebaf88`，随后单独更新版本声明、对应测试期望和维护文档。应用版本由 [config.ts](../src/game/config.ts) 的 `APP_VERSION` 决定，标题页和终局分享共用。npm 包版本与 V2 存档结构未变。

| 核对项 | 结果 |
| --- | --- |
| 代码基线 | `integration/v032` 保留在 `52de5f1`，`fix/v032-batch2-1` 在 `08832ce`，`fix/v032-batch4` 在 `5ebaf88` |
| 验证 | Node 24.19.0、npm 11.17.0。26 个文件，**307 项通过，0 失败，0 跳过**。TypeScript 与生产构建退出码均为 0 |
| 事件 | 与 `52de5f1` 逐项核对 152 个事件 ID、442 组选项归属与 ID，以及 27 项隔离的事件、选项、标签值和位置。顺序相同，注册校验无错误 |
| 工作区 | 两份 V0.4.0 Rev 2.1 设计草稿保留在 `docs/design/`，未暂存、未纳入本次提交。SHA-256 与原备份一致 |
| 验证边界 | 已覆盖内存存储、固定掷点与组件静态渲染。真实浏览器多标签页、连续游玩和外部服务联调仍待实测 |

开发入口见 [README](../README.md) · [AI 规范](../AGENTS.md) · [架构](ARCHITECTURE.md) · [变更记录](../CHANGELOG.md) · [路线图](../ROADMAP.md)。

### 集成记录

- **战斗与生存**　`6698b93` 合入 Batch 2.1。咒刃只奖励主攻击直接击杀，末点耐久有效。首次成功施法即锁定首施记录，付费同样计入。医师预防新增烟瘾，烟草回满理智保留既有烟瘾。损坏武器须先修复，火源预览和日志按实际消耗显示。
- **成长与事件**　`40c7aa8` 接入 Batch 3。`d7383b9` 修复 5 处测试类型错误与 1 处断言偏差，并补齐旧档成长结构、同局防回退、袭击来源、延迟事件校验、暗语隐藏和合成一致性。缺乏本局领取证据时不推断遗物归属。此时共 273 项回归。
- **销账与交易**　`52de5f1` 增加 8 项[销账测试](../tests/v032-caravan-clearance.test.ts)，共 281 项。`89a23a6` 统一交易面板、结算与脱困预判的卖价，封锁已死亡唯一 NPC 的交易，保留普通行商的新个体交易。
- **定价与掉落**　`5ebaf88` 将耐久系数定为 `0.2 + 0.8 × 剩余比例`，充能按剩余比例计。基础价乘 55% 和状态系数后向下取整，最低 1 金币。14 种敌人包括普通 4 种、精英 3 种、首领 1 种及唯一 NPC 6 种。普通与精英随机池分别按 `roll < 0.70` 和 `roll < 0.85` 判定，首领和唯一 NPC 非空池必触发。必掉独立，不按回合取模，无连续落空保底。

### 原 Batch 5 商队通缉核验

[战斗胜利](../src/game/combat.ts) 调用 [引擎击杀登记](../src/game/engine.ts)。只有主动袭击标记与[遭遇、敌人、NPC](../src/game/actionRules.ts)匹配才调用一次 `trigger_wanted`。自卫劫匪复用了散商敌人 ID，不能仅凭敌人 ID 触发通缉。胜利日志以中英文提示通缉，翻倍说明在交易面板展示。

| 任务书行为 | 验收结果 |
| --- | --- |
| B5-T1 散商 | 主动袭杀使 `wantedSeq` 从 0 变为 1。通缉期间再次袭杀不递增 |
| B5-T2 马罗 | 永久死亡与通缉跨代保留。第二代中性声誉下，行商 6 项报价翻倍。首件折扣暂停，未激活时省略可选字段 |
| B5-T3 销账 | 马罗在世走夜灯账本 28 金币，永久死亡后由荒原行商固定收取 42 金币，拒绝交易时也能代办。两者均核销当前序号，恢复正常报价 |
| B5-T4 排除 | 击杀雪狼、霜裔斥候、林或自卫击杀劫匪不触发，撤退也不登记 |
| B5-T5 持久化 | 通过 V2 双信封提交与读回，拒绝通缉序号回退，换代及销账后读回正确 |

现有[核心回归](../tests/v031-core-loop.test.ts)、[跨代事件](../tests/v032-batch3-cross-run-events.test.ts)与[销账回归](../tests/v032-caravan-clearance.test.ts)覆盖主路径。本次另用内存存储核验上述场景，未新增重复逻辑或独立 Batch 5 测试文件。E05 典当与 E13 签约继续隔离，渡鸦记仇和温和果园未新增触发来源。

## 模块进度

按已观察到的功能和缺口交接，避免用主观百分比代替验收。

| 模块 | 当前可确认 | 完成边界 |
| --- | --- | --- |
| 远征与生存 | 开局、天气、移动、调查（含尼克斯低理智特殊调查）、休整、五项资源、荒野呼唤、状态与祝诅 | P1 脱困一致性与尼克斯 `< 35` 理智调查均已回归覆盖 |
| 背包与成长 | 食物、花语、烹饪、锻造（支持 `requiredIngredients`/`staminaCost`/`fireDurabilityCost` 扩展接口）、修理强化、剧毒孢子动态同步、甘蔗/蘑菇/咒刃 | 战斗中锁定烹饪与锻造，消耗品防空耗；V0.4.0 新材料与多配方待后续批接入 |
| 纯文字战斗 | 攻击、施法、撤退、反击、同行辅助、战利品、耗尽判定、主动袭杀标记 | 保留纯文字战斗；A1 事件施法与战斗施法分设成本并校验法术掌握与理智限制 |
| NPC 与经济 | 同行、关系、五阵营声誉、杀戮气息、交易归属校验、首件折扣与 C1 商队通缉 | 已验证触发、继承、2× 加价、E11 逃跑、账本销账和行商代办；渡鸦怨恨/典当/签约生产源待后续扩展 |
| 事件与叙事 | 双池、优先通道、条件、限次、冷却、延迟、四条连续剧情、跨代世界印记与出发回响 | 152 事件零校验错误；Batch 2 的 27 项 `pendingFeatureTag` 隔离完整保留 |
| 终局与世界 | 普通死亡、吞噬、烽火、契约，跨代测绘、实例遗物、唯一死亡、跨代摘要与 `worldMarks` | 有完整跨代回归；真实浏览器全流程实机验收待做 |
| 持久化 | 旧档读取（含 `hasToxicSpore` 自愈）、V2 双信封、提交身份强校验、旧档恢复对齐、排他锁、冲突检测与死亡重试 | P0 存档身份与旧档恢复已由 `tests/v031-storage.test.ts` 与 `V0.3.1-B4-02` 覆盖 |
| UI 与服务端 | 中英文、音效、地图与反馈、人物页已掌握法术与世界印记、统计、自由行动和终局纪事 | 静态渲染与 `vite build` 通过；Express、外部 Gemini 服务和真实浏览器未联调 |

## 内容清点

按运行时生产导出计数。事件按唯一 ID，物品、法术、敌人和 NPC 按目录键。物品实例、临时测试事件、设计稿条目、动态姓名和仅在文案中出场的人物不单独累计。

| 内容 | 数量 | 核对位置与口径 |
| --- | ---: | --- |
| 事件 | **152** | [注册表](../src/game/events/registry.ts)的 `GAME_EVENTS` 与 `GAME_EVENTS_MAP` 各 152，`validateEventRegistry()` 返回 `[]` |
| 事件选项 | **442** | 旧包 68、Batch 2 共 49、V0.3.0 共 325。316 个 `effect`、99 个 `resolve`、27 个隔离。415 个未隔离选项仍受条件限制 |
| 物品 | **49** | [ITEMS_CATALOG](../src/game/data/items.ts)含食物 21、花卉 7、武器 5、药品 4、工具 2、材料 3、遗物 2、法卷 5 |
| 其中武器 | **5** | `category === 'weapon'`。`rusty_dagger`、`hunter_spear`、`ember_blade`、`frost_axe`、`cursed_blade` |
| 法术 | **5** | [SPELLS_CATALOG](../src/game/data/spells.ts)含余烬弹、霜针术、低语缝合、清明结界、深渊凝视。法卷已计入物品 |
| 敌人 | **14** | [ENEMIES_CATALOG](../src/game/data/npcs.ts)含 11 个带 `npcId` 的战斗定义。敌人与 NPC 统计有交集 |
| NPC | **11** | 同文件 `NPCS_CATALOG` 含 7 个唯一、4 个非唯一。巨鹿兼有 NPC 和敌人定义 |
| 其他 | 5 种出身、14 个节点 | [出身](../src/game/data/origins.ts)、[地图](../src/game/data/map.ts)。按连接从营地可达全部节点。另有 3 个烹饪配方、2 个野外制作配方 |

**事件拆分**

| 集合 | 数量 | 对应内容 |
| --- | ---: | --- |
| `legacyEvents.ts` | 24 | `src/game/data/events.ts` 兼容转发注册表。包含主线、遗体、成长和延迟等特殊入口 |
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

在本地 `main` 运行 `npm.cmd test`、`npm.cmd run lint`（`tsc --noEmit`）和 `npm.cmd run build`（Vite）。构建成功，保留 `__dirname` 对未来原生配置加载器的兼容性提示，以及压缩后主包超过 500 kB 的警告。

| 测试组 | 文件数 | Node 计数 | 本次结果 |
| --- | ---: | ---: | --- |
| `v01-acceptance` | 1 | 1 | 通过（覆盖编号 1–13） |
| `v011-*` | 4 | 36 | 经济、规则、跨代存档、并发和中断通过 |
| `v021-*` | 3 | 73 | 核心规则 34、事件加固 20、R-01 战斗 19 通过 |
| `v022-*` | 4 | 27 | 事件系统 7、Batch 2 事件 8、数值 6、交互 QA 6 通过 |
| `v030-events-expansion` | 1 | 8 | 注册、配额、内容约束、条件、跨代、剧情链、延迟、存读和 120,000 次抽样通过 |
| `v031-storage` / `v031-gameplay` | 2 | 46 | P0 存档身份/旧档恢复、P1 脱困与交易生命周期回归通过 |
| `v031-core-loop` | 1 | 10 | V0.3.1 Batch 1–4（剧毒孢子、战斗锁、防空耗、A1/B1/C1 闭环、锻造扩展接口、V1/跨标签页一致性）通过 |
| `v032-batch1` / `v032-batch2` | 2 | 19 | 独行首施、尼克斯条件、末点耐久击杀、全恢复与火源 |
| `v032-batch21-*` | 3 | 31 | 击杀归属、施法与续行、烟瘾、损坏武器和双语组件 |
| `v032-batch3` / `v032-integration` | 2 | 22 | 跨代遗物、旧档、事件隔离、袭击来源和合成一致性 |
| `v032-caravan-clearance` | 1 | 8 | 28 与 42 金币边界、遇见行商、跨代读回、防重复扣款 |
| [交易](../tests/v032-batch4-trade.test.ts) / [经济与掉落](../tests/v032-batch4-economy-loot.test.ts) | 2 | 26 | 15 项交易回归，11 项定价及随机池回归 |
| **合计** | **26** | **307** | **全部通过** |

[抽样用例](../tests/v030-events-expansion.test.ts)使用种子 `20260303`，120 组构造状态各抽取 1,000 次。新增非延迟事件命中 115/115，五个延迟目标另有父事件调度检查。

**未执行**　Express 启动联调、真实 Gemini 调用、真实浏览器端到端与多标签页实测。现有静态渲染与受控存储测试不能替代实机检查。

## 历史审计归档

下方保留早期工作区的复现、统计和分批建议。存档身份、旧档恢复、交易失效与通缉等问题的后续处理见[路线图](../ROADMAP.md)。当前交接以本页顶部 V0.3.2 结果为准。

<details>
<summary>展开 V0.3.0 工作区首轮审计记录</summary>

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

</details>

## 每次交接如何更新

先记录当次分支、HEAD、应用版本和未跟踪范围。按上方命令重算目录，运行类型检查与测试，注明新增用例、失败、未跑项目和环境。随后更新模块边界、决策状态、正在编辑的文件和下一步负责人。保留本次审计作为有明确基线的记录，新的检查不要沿用旧结果。

| 基线 | 负责方与范围 | 结果 | 待接续 |
| --- | --- | --- | --- |
| `01ebbea` 上的 V0.3.0 工作区 | Codex，首轮文档与只读审计 | 六份中文文档，类型检查及 145 项通过 | 已由后续提交合并 |
| `a80d6c5` 上的 V0.3.1 工作区 | Antigravity，V0.3.1 Batch 1–4 核心玩法完善（A1/B1/C1） | 18 份测试 214/214 通过、`vite build` 通过、4 份维护文档更新 | 当时的 Batch 3 草稿已接入并修正 |
| `5ebaf88` 上的 V0.3.2 本地版本 | Codex，快进合入 Batch 4、复核原 Batch 5、同步版本与维护文档 | 26 份测试 307/307 通过，类型检查和生产构建通过 | 保留 Rev 2.1 草稿，后续实测浏览器多标签页与连续游玩 |
| `6ea17b0` 上的 `feat/v040-gameplay-completion` | Antigravity，基线清单与 V0.4.0 Phase 1（Batch 1–6）生存、药水、制作、掉落、交易与存档兼容 | 32 份测试 331/331 通过，类型检查、事件校验与生产构建通过 | 等待负责人裁定第二阶段冻结敌怪/武器/法术与 Batch 2 待定数值，及审阅合入分支 |
| `a89a75e` 上的 `feat/v040-phase2-batch1`（独立 worktree） | Antigravity，Phase 2 首批原型（4 敌/4 武/4 法/4 法卷/11 自然入口）、实机路径与 60 组平衡矩阵实测 | 35 份测试 346/346 通过，类型检查、事件校验与生产构建通过 | 数值已获批准（血犬暂不削弱），待真实浏览器验收后升格 `VERIFIED` |
| `062c810` 上的 `feat/v040-phase2-batch2`（独立 worktree） | Antigravity，Phase 2 第二批原型（6 敌/6 武/6 法/6 法卷/18 自然入口）、暗裔穿透核查、27 项隔离依赖审计与 75+ 组平衡矩阵实测 | 38 份测试 358/358 通过，类型检查、事件校验与生产构建通过 | 待负责人审阅平衡实测、裁定 18 项可解封隔离选项具体数值，及后续真实浏览器端到端验收；不合并、不推送 |
