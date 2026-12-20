# Whispering Wilds V0.6.0 交互与沉浸体验设计文档

## 1. 设计目标与工程红线

V0.6.0 聚焦于**交互反馈、操作手感、自然材质音效、区域环境音与纯文字模式**，严格守住以下工程红线：

1. **核心定位不变**：保持纯文字 Roguelite 与墨黑 / 炭灰 / 旧纸米黄 / 淡金的纸墨美学，不新增独立图形战斗界面、敌人立绘或战斗动画。
2. **玩法与存档零改动**：不修改任何战斗数值、事件概率、经济公式、目录数量（106 物品 / 30 配方 / 20 法术 / 192 事件 / 560 选项 / 31 敌人 / 6 胜利结局）及 V2 双信封存档协议。
3. **非阻塞与完全可关闭**：所有动效均不阻塞连续输入；视觉动效、受击震动、资源高亮、物品提示、插画与各音效通道均可独立关闭；在无动画、无声音、无插画时信息完整表达。
4. **十大反馈架构红线**：
   - 严禁 React 重渲染与 StrictMode 导致音效重复（基于 `commitKey:cue` 去重与 per-cue 节流）。
   - 严禁刷新读档或跨标签页同步重播历史反馈（仅在真实 `commitSessionAsync` 成功返回 `true` 后派生反馈，`applyLoadedSnapshot` 清空全部瞬态反馈并移除旧版终局 `useEffect` 播音）。
   - 严禁存档提交失败却播成功提示（失败或动作被拒仅播 `ui_reject`）。
   - 严禁页面/分页切换重复创建音频实例（`AudioManager` 单例缓存 `Howl` 实例）。
   - 严禁多次快速攻击导致动画无限排队（220ms 震动冷却 + 单态覆盖）。
   - 严禁动画结束回调参与游戏结算（结算在 `commitSessionAsync` 之前已纯函数完成）。
   - 严禁表现层消耗游戏引擎随机数（`feedbackEngine.ts` 与 `naturalFoleySynth.ts` 零调用 `Math.random()`）。
   - 严禁表现层异常阻断存档、战斗或事件推进（全链路 `try/catch` 静默降级）。

## 2. 技术选型

| 能力域 | 选型方案 | 说明 |
| --- | --- | --- |
| 统一音效与环境音引擎 | **Howler.js (`howler`)** | 负责音频缓冲、四通道音量控制、静音、跨场景淡入淡出及移动端解锁。 |
| 轻量动效与物品提示栈 | **Motion (`motion` 12.23.24)** + CSS | 复用项目已有 Motion，实现零阻塞右上角物品提示栈与资源增减徽章，未引入重叠通知依赖。 |
| 环境音混合模型 | 参考 **Moodist** 分层交叉淡入淡出思路 | 1.5–3.0 秒平滑交叉淡入淡出，按区域、天气与荒野呼唤调制层次强度。 |
| 音效素材 | 本地化自然材质 WAV（CC0-1.0）+ Web Audio 确定性拟音回退 | 全部本地离线可用，加载失败时自动生成同款自然拟音 Data URI 静默降级。 |

## 3. 分模块设计

### Batch 1 — 基础交互反馈
- **按钮触感 (`src/index.css`)**：`.ink-btn` / `button` 实现 Hover 140ms 轻微提亮与淡金边框强调（使用 `@media (hover: hover) and (pointer: fine)` 隔离触摸设备残留 hover），Press 75ms `scale(0.97)`，Release 150ms 自然恢复；`:focus-visible` 提供 2px 淡金焦点框；`:disabled` 抑制按压与成功态。
- **六项资源变化 (`src/components/HudAndMemory.tsx`)**：生命、体力、饱食、理智、法力、金币数值即时更新无延迟，进度条 260ms 平滑过渡，变动时短暂高亮并在上方显示实际结算增减量（如 `+12`、`-8`），同次行动多项变化自动合并呈现。
- **物品反馈提示 (`src/components/ItemFeedbackToast.tsx`)**：基于 Motion 实现右上角非遮挡提示栈，展示物品名称、图标（纯文字模式自动隐藏）及实际数量；1800ms 内同类操作自动合并数量；稀有物品采用克制的淡金边框与微光强调；覆盖拾取、制作、烹饪、购买、出售、装备、修理、强化、涂层。

### Batch 2 — 纯文字战斗反馈
- **分级受伤反馈 (`src/game/feedbackEngine.ts`, `src/App.tsx`)**：仅依据单次战斗实际生命损失占最大生命比例分级：
  - `< 10%`：生命条短暂强调（无震动）。
  - `10% – < 25%`：轻微震动（2–3px，~105ms）。
  - `>= 25%`：重击震动（4–6px，~160ms）配合短暂暗红边缘提示（无白闪、无高频闪屏）。
  - 完全免疫、闪避、零伤害及非战斗生命消耗绝不触发震动；220ms 冷却防止叠加。
- **战斗状态与操作 (`src/components/CombatPanel.tsx`, `src/components/EndChronicleCard.tsx`)**：
  - 普攻命中短促脉动提示；法术按伤害 / 治疗 / 防御区分克制色调。
  - 武器损坏与新增状态异常独立醒目提示；敌人生命条平滑更新。
  - 荒野之心 `form1 → form2` 转阶段提供一次性文字强调横幅。
  - 战斗胜利、安全撤退与角色死亡拥有独立反馈；死亡过渡遮罩仅在实时 `PLAYING → GAME_OVER` 提交时出现，680ms 自动消散且点击/按键可即时跳过，零延迟影响存档与编年史。

### Batch 3 & 4 — 统一音效与环境音系统
- **`src/game/audio/audioManager.ts`**：Howler.js 封装，支持按需缓存、四通道音量（总音量/界面/战斗/环境，0–100）、静音同步、单音效节流、最大 6 并发声道、按 `commitKey` 去重、首次交互自动解锁、页面隐藏自动淡出暂停与恢复、加载失败自动回退自然拟音。
- **`src/game/audio/ambientDirector.ts`**：将全部 14 个地图节点与天气映射到 7 类环境音（营地、松林、断崖、雪原、菌湿地、遗迹、荒野核心），交叉淡入淡出 2.1–2.6s（落在 1.5–3.0s 区间）；荒野呼唤升高平滑提升压迫感倍率（`0.90–1.32`）；严禁假数值、随机惊吓、高频耳语、文字扭曲模糊与持续强心跳。

### Batch 5 — 纯文字模式与独立设置中心
- **独立存储 (`src/game/presentationSettings.ts`)**：独立键 `whispering_wilds_presentation_v060`，绝不写入 `whispering_wilds_run_v01` / `whispering_wilds_world_v01`，重开、死亡、转生与重置世界均完整保留；兼容迁移旧 `ww_ui_reduced_motion` 并自动尊重系统 `prefers-reduced-motion`。
- **一键纯文字模式 (`src/components/SettingsTab.tsx`, `TitleCard.tsx`, `WildsMap.tsx`, `InventoryTab.tsx`, `CraftingTab.tsx`, `EndChronicleCard.tsx`)**：隐藏区域插画、NPC 肖像、结局头图、物品图标、地图手绘底图与装饰图，不挂载 `<img>` / `<image>` 避免加载不需要的图片并自动回收垂直与横向空间；与音效、动效设置完全独立，支持“纯文字 + 音效”。
