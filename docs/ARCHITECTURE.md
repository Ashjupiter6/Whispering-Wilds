# 架构与数据流

本文记录 V0.5.0 统一集成基线与 V0.6.0 表现层扩展的规则边界。代码链接指向当前工作树。功能统计、已复现的问题和测试边界见[项目交接](PROJECT_STATUS.md)。

## V0.5.1 手记展示层

[手记样式](../src/journal.css)在原有样式后加载。[纸页样式](../src/folio.css)最后加载，按字形使用本地 WOFF2 子集。纸纹由离线脚本预制，纯文字模式关闭纸纹与装饰。App 将现有理智阈值、系统动态偏好和独立表现设置转为视图属性。图文和纯文字共用事件、行动预览与结算。行囊、制作、交易、历史和结局只展示既有字段与计算结果。

[手绘路径](../src/components/InkStrokes.tsx)从节点和连接表生成固定种子曲线。[舆图视窗](../src/components/AtlasViewport.tsx)仅变更 SVG viewBox，手势与点击分离。WildsMap 负责可见性、路径按钮和既有移动回调。第三方图标使用站内 SVG 遮罩，署名见 [credits.txt](../public/credits.txt)。

## V0.6.0 表现层、统一音频与纯文字模式隔离边界

- **提交后派生反馈（Committed-Action Feedback）**：[feedbackEngine.ts](../src/game/feedbackEngine.ts) 仅在 `commitSessionAsync` 返回成功后，基于 `(actionKind, before, after, commitSeq)` 纯函数派生资源增量、物品通知、战斗分级受击、BOSS 转阶段与音效队列，零调用 `Math.random()`，读档与冲突同步时重置瞬态震动/边缘光晕并仅播 `ui_reject`。
- **统一音频与环境音调度**：[audioManager.ts](../src/game/audio/audioManager.ts) 基于 Howler.js 单例缓存管理 35 项本地自然材质 SFX 与 7 类环境音 WAV（[manifest.ts](../src/assets/audio/manifest.ts)），提供预取加载、四通道 0–100 实时调音（含活跃 SFX）、静音、单音效节流、6 路并发上限、`commitKey` 去重、冷块首击重放、首次交互解锁、页面隐藏 300ms 淡出暂停、`A→B→A` 切场景防误停与加载失败自然拟音回退（[naturalFoleySynth.ts](../src/game/audio/naturalFoleySynth.ts)）。[ambientDirector.ts](../src/game/audio/ambientDirector.ts) 按 14 节点、天气与 `wildsCall` 调度 1.5–3.0s 交叉淡入淡出。
- **独立表现设置与纯文字模式**：[presentationSettings.ts](../src/game/presentationSettings.ts) 使用独立本地键 `whispering_wilds_presentation_v060`，与游戏存档（`whispering_wilds_run_v01` / `whispering_wilds_world_v01`）完全隔离；纯文字模式在组件挂载前拦截插画、肖像、头图、图标、装饰纹样与手绘地图底图（`WildsMap` 切为极简纯文布局），避免加载不需要的图片并自动回收空间，且与音效、动效设置相互独立。详见 [V060_INTERACTION_DESIGN.md](V060_INTERACTION_DESIGN.md)。

## V0.5.0 资源加载与降级

[资源表](../src/assets/art/manifest.ts) 按节点、事件、物品和结局标识选图。区域默认图可被事件覆盖。NPC 对话使用肖像，胜利纪事按实际结局选择卷首图。战斗仍由文字日志和行动按钮组成。Vite 在生产构建时保留 `/src/assets/art/` 路径，部署要包含整个 dist，不能只发布 JS 与 CSS。

`SceneArtwork`、`ItemIcon` 与 `WildsMap` 预留图框。加载失败时分别显示双语说明或人物图标、类别图标、矢量地形。装饰不承担输入，图片状态只在组件内变化。地图实例用 `useId` 隔离 SVG 定义，桌面与弹窗可以同时挂载。窄屏图标行允许操作区独占下一行，地图深度也可另起一行。

## V0.5.0 UI 审计修复的展示边界

`EventChoices` 消费统一可见性与 `game/actionPreviews.ts`。预览调用实际行动体耗函数，只对终章已声明的确定性结局解析结果，不写入会话。战斗预览在 `combat.ts` 计算基础伤害、减半和主击存活条件下的追加，暗蚀沿用施法前理智。角色页和战斗页共用费用展示。地图与选项接收稳定回调，避免即兴文本更新触发无关渲染。

`MapDialog` 使用原生模态与显式焦点循环。标题和设置用 `useRestartConfirmation` 绑定当前快照，提交前重读核对，仍经原有存档管线处理冲突。

## 一次操作经过哪些层

```mermaid
flowchart TD
  View["组件 · 剧情 / 地图 / 行囊 / 人物"] -->|选择 ID 或操作意图| App["App.tsx · 会话协调"]
  App -->|当前 GameState 和 WorldHistory| Engine["engine.ts · 行动与终局"]
  Engine --> Rules["actionRules.ts · 行动门槛与伤害"]
  Engine --> Events["events/ · 选择、条件与效果"]
  Engine --> Progress["eventProgress.ts · 遭遇与领取"]
  Engine --> Combat["combat.ts · 文字战斗回合"]
  Engine -->|候选状态对或错误| App
  App -->|commitSessionAsync| Save["storage.ts · 锁、校验与提交"]
  Save -->|准备 RUN 后提交 WORLD| Local["同源 localStorage"]
  Local -->|一致快照或其他标签页通知| App
  App -->|状态、反馈与回调| View
  App <-->|统计、自由行动、纪事| API["server.ts · Express"]
  API -->|可选叙事| AI["Gemini"]
```

[main.tsx](../src/main.tsx) 挂载 [App.tsx](../src/App.tsx)。App 持有 React 状态和异步请求引用。规则主要运行在浏览器中的 [engine.ts](../src/game/engine.ts)。引擎接收当前角色和世界，返回候选结果。持久化由 App 显式发起。Express 既不保存个人进度，也不裁定跨代归属。

## 状态和身份

[types.ts](../src/game/types.ts) 定义领域对象。调试时先分清数据在哪一代、哪次远征、哪次存储提交中有效。

| 对象或标识 | 内容与生命周期 |
| --- | --- |
| `GameState` | 本局出身、资源、天气、位置、已访问和已调查节点、物品实例、装备、法术、状态、花语、同行、声誉、成长、延迟队列、事件进度、战斗与交易会话、记忆和最近结算 |
| `WorldHistory` | 当前世代、永久测绘 `chartedNodes`、遗体 `corpses`、唯一死亡 `slainUniqueNpcIds`、历史恶名、世界标记与凭据、跨代关系、历代摘要 `pastRuns` |
| `generation` | 该角色所属世代。终局成功结算后世界进入下一代，结局卡仍展示上一代角色 |
| `runId` | 具体远征身份。同代重开会产生新身份，不能只按世代识别旧响应 |
| `storageVersion / storageCommitId` | 候选状态所基于的已提交快照。对应信封中的 `version / commitId`，成功提交后由 UI 回填 |
| `schemaVersion` | 存储结构版本。V2 表示双信封，与 `APP_VERSION` 无关 |
| UI 临时状态 | 语言、音效、当前页签、输入法组合、忙碌状态、提示、地图反馈、待提交终局和请求序号均由 App 协调 |

`createInitialWorldHistory` 初始化第 1 代和营地。`createNewRun` 从 [出身表](../src/game/data/origins.ts) 初始化角色、装备和法术，以 `camp_edge / main_camp_departure` 开局。个人声誉、背包、杀戮气息、关系和局内领取记录重新建立。`worldMemory` 虽含 world 字样，仍属于当前角色。跨代效果需进入世界字段。

| 阶段变化 | 触发及结果 |
| --- | --- |
| `TITLE → PLAYING` | 新建或恢复一致快照。标题预览不写活动档 |
| `PLAYING → PLAYING` | 正常行动或显式 `RESTART`。重开保留世界，替换当前角色，不追加一条虚构死亡 |
| `PLAYING → GAME_OVER` | `DEATH_NORMAL` 或 `DEVOURED_BY_WILDS`，封闭操作，登记该代历史 |
| `PLAYING → VICTORY` | `VICTORY_BEACON` 或 `VICTORY_COVENANT`，登记历史并推进世代 |
| 终局后再次出发 | 用已推进的世界建立新角色。重置整个世界另走 `resetWorldHistoryAsync` |

## 行动引擎与资源

[配置](../src/game/config.ts)给出共享阈值、倍率和成本。出身决定初值，[物品](../src/game/data/items.ts)、[花卉](../src/game/data/flowers.ts)、[法术](../src/game/data/spells.ts)、[NPC 与敌人](../src/game/data/npcs.ts)提供定义。`itemId` 指向目录，`instanceId` 标识实际物品，装备槽引用后者。

1. [actionRules.ts](../src/game/actionRules.ts) 的 `canAct` 要求 `PLAYING`、正生命、无结局、无已生成遗体。`interruptedAction` 还会检查世代。`takeDamage` 在致死时立即锁定普通死亡并清空战斗与交易，之后由持有世界的引擎补全终局。
2. `computeEffectiveStaminaCost` 处理独行暗影、移动折扣、轻盈与乏力。`actionStaminaError` 和 `applyStaminaSpend` 处理实际支付与颠倒。理智变化通过 `applySanityDelta` 处理呼唤放大、同行及状态修正。
3. `moveToMapNode` 校验[地图连接](../src/game/data/map.ts)，改变位置、天气与呼唤下限，符合条件才测绘。`investigateCurrentNode` 限每局每节点一次。`restAtCurrentNode` 要求理智达到睡眠门槛。调查和休整留在原节点并返回结算反馈。
4. `applyActionTick` 按调用路径处理饱食、叶绿精华、中毒、流血、饥饿、烟瘾、祝诅、限时状态和延迟倒计时。致死时提前返回。`turn`、`combat.round`、`remainingActions` 各有推进点，打开菜单、交易、战斗中间回合与一次普通探索不能统一按一次 Tick 处理。
5. `finalizeDeathCheck` 识别该代已登记的结局，避免历史重复。正生命胜利、生命归零、无合法行动且无可用恢复依次处理。普通死亡冻结随机抽取的 1–3 个背包条目，受实际数量限制，空包仍可留下空遗体。吞噬只追加历史，不生成遗体或遗物。

## 事件系统

### 注册与选择

[事件包](../src/game/events/packs/) → [registry.ts](../src/game/events/registry.ts) 的 `BASE_EVENTS` → `GAME_EVENTS / GAME_EVENTS_MAP`。注册时建立记忆、终局记忆及世界标记的来源索引。[data/events.ts](../src/game/data/events.ts) 兼容旧导入。`validateEventRegistry()` 检查重复 ID、双语字段、静态引用、重复策略和部分声明一致性。动态回调、剧情全路径与实际数值仍需测试。

[selector.ts](../src/game/events/selector.ts) 的 `selectNextEvent` 返回事件 ID **和更新后的状态**。消费一次性花语或移除到期队列项会改变状态。`enterNextEvent` 使用该结果，再调用 `enterEvent`。

1. 优先消费玫瑰的友好 NPC 遭遇，排除已死亡人物。
2. 取到期延迟项，清除失效或已关闭的目标。`delayed_only` 不进普通候选池。
3. 检查当前节点仍有可取条目的遗体，避免当前遗体事件立即重入。
4. 处理固定主线节点，荒野核心优先返回终局事件。
5. 其余事件由 [conditions.ts](../src/game/events/conditions.ts) 的 `evaluateEventEligibility` 按旧池或声明式条件过滤。没有候选时使用 `event_forgotten_supply_cache`。

只有旧池时保持旧权重与遍历顺序。双池并存时，设 `L`、`N` 为当次合格的旧、新候选数，新池初始份额按当前配置为 `clamp(0.25 + 0.5 × N / (L + N), 0.25, 0.70)`。单池独占。稀有度桶以 80/18/2 为基数，随荒野呼唤偏移，空桶份额在非空桶间重新分配。桶内再按事件权重及状态修正，低体力时提高恢复事件权重。实际命中率随候选和状态改变。

### 从按钮到效果

- App 用 `getVisibleEventChoices` 过滤并连续编号。展示、资格检查和 `resolveEventChoice` 共用 `evaluateEventChoice`，每次根据当前状态解析 `variant` 的提示、条件、法力和效果。返回 `null` 时隐藏该路线。战斗或交易期间不执行普通选择。黑浆果仅在合法请求后从合法集合重抽，凭据记录实际结算的选项。
- [resolver.ts](../src/game/events/resolver.ts) 的 `resolveChoiceEffect` 优先执行 `resolve`，否则复制 `effect`。展开 `rewardPool` 并过滤未声明世界标记。`pendingFeatureTag` 阻止未开放效果。解释器只生成 `EventResolution`，引擎负责应用。
- 引擎在候选状态上处理体力，核对材料、组合数量、火源耐久、金币与法力。费用不足返回原状态和错误。直接伤害致死会在奖励登记前终止。存活后登记完成、处理资源与实例、关系、延迟项和记忆。
- 触发结局、进入战斗、打开交易会分别提前返回。普通选择执行 Tick，多选留场项继续停留，其余进入下一事件。延迟项可能在安排它的当次 Tick 就递减，到期后由下一次选事件消费。

### 进度与凭据

[eventProgress.ts](../src/game/eventProgress.ts) 区分进入、完成和领取。`enterEvent` 更新 `eventSeenCounts`、`activeEventSeq` 和非唯一 NPC 的本次姓名。恢复路径不递增。`recordEventResolution` 记录完成回合与合法凭据。冷却从有效完成起算，多选留场项单独核销。

| 作用域 | 防重复依据 |
| --- | --- |
| `repeatable` | 可重复，仍可受冷却限制。局内记忆可使用 `mem:…` 凭据，多选留场按节点、事件、选项核销 |
| `once_per_node` | `node:节点ID:事件ID` 记录该节点领取 |
| `once_per_run` | 已见用于防重新抽取，完成记录或领取凭据拦截再结算。已见不能单独证明领奖 |
| `limited_per_run` | `eventCompletionCounts`、`maxPerRun` 和按完成序号记录的 `limit:…` |
| `once_per_world` | `worldEventClaims` 与 `completedWorldEvents` 跨代保留，局内也记录 `world:…` |

非世界唯一事件也可通过 `flag:事件ID:选项ID:标记` 记录合法世界标记。读档时凭据需与注册表中的事件、实际选项、声明及世代相符。[worldRelations.ts](../src/game/events/worldRelations.ts) 另管渡鸦、商队和果园的序号、授予及消费世代。是否存在给玩家触发的入口，需另查事件包。

**遗物转移示例**　E01 的 `e01_listen_forest_echo` 可读取符合条件的前代密林遗体。`getAvailableCorpseItems` 排除已取条目，引擎转入真实实例并追加 `takenItemKeys`，全部取完再标 `looted`。旧 ID 列表在领取时重建并标注。角色所得和世界核销必须成对提交。

## 纯文字战斗和交易

[CombatPanel](../src/components/CombatPanel.tsx) 在剧情页展示敌人、数值、日志与行动按钮。[combat.ts](../src/game/combat.ts) 计算预览、行动和敌方阶段，引擎通过回调提供物品、理智、体耗及世界击杀处理。

- **普攻**使用 `computePhysicalDamagePreview`。基础战力和武器加成经增益与饱食倍率修正。按实例扣耐久并增加使用次数，按条件处理甘蔗追击、孢子、猎手辅助。咒刃须可用，独行暗影须无同行者。
- **法术**使用 `combatSpellAvailability` 和 `executeCombatSpell`。校验已学、场景、法力和理智门槛，按目录执行独立伤害、治疗或冻结。该回合不追加普攻。事件里的 `requiredSpellsAny` 检查掌握及特殊理智限制，事件费用按选项结算，不享受战斗首施免蓝。
- **敌方阶段**先处理敌人中毒，再处理凝霜、玩家流血与反击。敌人被毒杀可正常结算胜利。玩家致死则中断。胜利经 `finalizeCombatVictory` 发放战利品、登记击杀，回到引擎执行 Tick 和选事件。
- **撤退和续战**使用 `computeRetreatPreview`、`attemptCombatRetreat` 和 `checkCombatContinuation`。战斗中只计真实可执行的战斗、准备与恢复手段。读档或行囊变动后重新检查，避免重放上一回合。
- **交易**由 `buildNpcTradeSession` 按阵营、关系、敌意与世界状态生成报价和库存。`buyFromTradeSessionWithWorld` 核销首件折扣并保留已减库存，出售按实例操作。`TradePanel` 关闭后回到当前剧情。切图、退市或击杀交易中的唯一 NPC 时关闭会话。事件选择、开店、买卖和读档都复核唯一 NPC 的死亡记录。正式出售及脱困预判向 `sellItemToTradeSession` 传入当前世界，省略世界的兼容调用只能核对本局记录。
- **遭遇库存**　可选的 `GameState.encounterShop` 记录本局、世代、节点、事件、遭遇序号、入口、商人和商品余量。关闭面板令报价失效，重开按当前状态复核报价并沿用余量，不再结算事件。脱困预判检查能否实际买到补给。读档保留当前遭遇，旧档可以从有效的开店报价恢复库存。正常存档在同一遭遇不能增加或删除已记录的余量。新遭遇、切图或重开角色清空库存记录。
- **单件卖价**由 [getItemSellPrice](../src/game/data/items.ts) 统一计算，面板和引擎共用。基础价乘 55%，再按实例剩余耐久或充能比例折算，最后向下取整，最低 1 金币。武器折算比例至少为 20%，避免损坏时反而涨价。堆叠物和不含消耗属性的物品沿用原单价。

### V0.4.0 第一阶段

- 交易面板的 `offers` 反映当前报价，库存以 `encounterShop.remaining` 为准。购买只计算一次余量。读档时 `migratePurchasedStock` 将同一遭遇的历史已购数换算为余量，与有效记录取较小值，移除旧字段。
- 原随机池 `lootItems` 保持分级概率。新增槽 `supplementalLoot` 独立判定，命中率为分级概率乘 `tierShare`，再按槽内条目抽取。原池、额外槽、必掉及巨鹿首杀分别结算。
- `previewCraftRecipe` 与 `attemptCraftRecipe` 覆盖 25 个配方。战斗禁止制作。非战斗脱困预判先扣原料和成本，再检查能否使用成品。战斗用药不耗回合，服药与血犬吸血分别限每回合一次。月露只折算战斗施法的负理智变化。
- 探索行动、战斗回合和战斗场次分别计时。胜利与成功撤退在清空战斗前执行一次 `settleCombatExitModifiers`，扣致胜或撤退回合、场次及实际普攻过的涂层实例，然后执行一次探索 Tick。场内死亡跳过出口，探索 Tick 致死不回滚已结算的涂层。遗体按实例保留涂层，临时药效不跨代。

### V0.3.2 Batch 2.1 战斗边界

主攻击结算后立刻记录致死武器，耐久归零、甘蔗追击、同行者辅助和毒伤都不改变归属。法术和毒伤结算不得查询胜利时的装备发放咒刃理智。

`getEffectiveCombatSpellManaCost` 同时服务资格、扣费、续战和双语文字预览。新战斗把 `hasCastSpell` 和 `shadowMeldFreeSpellUsed` 置为 false。首次成功施法写入前者，确实免蓝才写入后者。兼容仅含旧免蓝标记的战斗。两者都缺失时没有可靠的历史证据，保留旧档首次机会。

同一角色正常提交时，若前后都在战斗中，只有遭遇序号 `activeEventSeq` 和 `turn` 都前进才允许重置施法记录。战斗由事件选项开启，胜利和撤退通过 `enterNextEvent` 进入新遭遇，普通战斗回合、行囊操作和恢复存档保持遭遇序号不变。以后若允许同一遭遇连续开战，需先引入独立战斗身份并补充兼容测试。

### 集成后的资格与结算

- `previewFieldCraft` 供行囊、脱困预判和正式锻造共用。先模拟择优扣料，再选择剩余火源。失败保留原状态，只有正式成功结算会生成成品。体力烹饪通过 `previewStaminaCooking` 计算变化。
- 战斗中的袭击布尔值与遭遇、敌人、NPC 必须匹配。胜利时单独判断通缉，致死武器只决定咒刃奖励。
- 销账入口共用 `requireCaravanWanted` 与 `clear_wanted`。唯一 NPC 的永久死亡以 `world.slainUniqueNpcIds` 为准。本局击杀记录也会阻止存活入口。马罗账本收取 28 金币，马罗永久死亡后的荒原行商代办收取 42 金币。两者都只由事件 `goldCost` 扣款，交易拒绝、物价倍率和首件折扣不参与结算。
- 活动存档先补齐事件凭据和成长结构，再过滤展示记忆。咒刃的历史依据包括本局已领取或已扣上限、已完成观摩、确切奖励凭据、仍持有物品，以及能由本局整包领取凭据唯一定位的上代核销实例。恢复时不二次发奖或扣上限。同一角色正常提交不能清空已有标志。

## 双信封与冲突保护

[storage.ts](../src/game/storage.ts) 维护同源浏览器存储。两个键不具备跨键原子写入能力，协议用 WORLD 确认已提交的版本，并在 RUN 保留可匹配的槽位。

| 存储 | 键或锁名 | 作用 |
| --- | --- | --- |
| localStorage | `whispering_wilds_world_v01` | `PersistedWorldEnvelope`，含世界、版本、提交 ID、活动标志、角色 ID 和代数 |
| localStorage | `whispering_wilds_run_v01` | `PersistedRunEnvelope`，含 `current` 及可选 `previous`。每槽含版本、提交 ID、远征 ID 和角色 |
| sessionStorage | `whispering_wilds_pending_death_v1` | 本标签页临时死亡结果，只有源快照、角色、世代与死亡记录匹配时可重试 |
| Web Locks | `whispering_wilds_storage_lock_v2` | 排他串行化异步读写与重置。浏览器无锁时仍可读，异步写入返回 `LOCK_UNAVAILABLE` |

**读取**　`loadStorageSnapshot` 按 WORLD → RUN → WORLD 读取，世界发生变化时重试，最多三轮。两端皆空才是 `EMPTY`。V0.1 两键裸 JSON 经校验和归一化后，可在后续成功保存时升级。V2 独立检查两个 RUN 槽，优先匹配 `current`，再试 `previous`。未声明活动角色的 WORLD 不恢复残留 RUN。孤立、损坏、迁移异常、读取失败和存储不可用分开处理。

**进行中提交**　`commitSessionAsync → persistRunAndWorldAsync → commitRunAndWorldAsync → commitRunAndWorldCore`。锁内重读，检查版本、提交身份、模式及世界历史、唯一死亡、领取、遗物和关系是否回退。为这次写入签发新版本与提交 ID，先准备 RUN，再写 WORLD，最后读回核验。WORLD 写入失败时，只有在世界未推进且准备记录仍属本次提交时才尝试回滚。读回不确定可能返回 `VERIFY_UNCERTAIN`。

**终局提交**　先提交 `hasActiveRun=false` 的 WORLD，再检查提交归属与较新的 RUN，安全时清理旧角色。即便清理失败，已提交的世界仍阻止恢复旧角色。死亡前暂存同一份结果，写入失败时冻结操作并允许重试。胜利的待提交结果保留在页面状态中。`VERSION_CONFLICT` 触发整对快照重载。

**特殊路径**　`RESTART` 可携带 `expectedReplacedRunId`。`RECOVER_NEW_RUN` 的损坏恢复例外仅覆盖 `MISSING_ACTIVE_RUN`。世界重置使用独立的期望版本和提交 ID，强制重建是破坏性操作。同步兼容函数和测试锁注入不能取代浏览器异步路径。当前恢复按钮与校验例外、缺失提交 ID 的行为见[项目状态](PROJECT_STATUS.md)。

## UI、服务端与异步归属

- 标题页读取预览。`applyEngineResult` 处理错误和待提交终局，只有角色变动的路径补查战斗续行。正常提交成功后，App 回填版本、提交 ID 和实际 `runId`，更新角色、世界与预览。`storage` 事件触发跨页重读，忽略已知提交的准备阶段通知。
- `HudAndMemory` 管理资源、页签和本局记忆。地图、行囊、人物页分别由 `WildsMap`、`InventoryTab`、`CharacterTab` 展示。[outcomeBadges.ts](../src/game/outcomeBadges.ts) 从真实前后差值构建反馈，[crossRunSummary.ts](../src/game/crossRunSummary.ts) 提供只读关系摘要。`EndChronicleCard` 展示结局。
- [server.ts](../server.ts) 的 `GET/POST /api/stats` 维护公共统计，计数文件写入失败时使用进程内数据。三个 POST 路由共用按 IP 计数的限流逻辑。
- `POST /api/improvise` 接收行动与上下文。无密钥或输入被拒绝时使用本地叙事，模型异常可返回 502。[sharedCatalog.ts](../src/game/sharedCatalog.ts) 负责白名单解析和规则计算。App 核对远征、版本与阶段，再由 `resolveImproviseResponse` 依据真实背包重新计算，忽略服务端 `delta`。有效结算会增加 `turn` 并执行 Tick，`advanceTurn` 在此控制是否进入下一事件。
- `POST /api/chronicle` 在终局保存后请求纪事。请求序号、远征、代数和阶段共同限制响应归属。返回文本用于当前结局展示，历史摘要已在引擎结算，旧响应不得写入新一代。
