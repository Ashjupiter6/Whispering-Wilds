# Whispering Wilds（低语荒野）V0.5.0 UI 全面重构验收报告

## 1. 交付基线与分支核验

- **基线核验**：已核验 V0.4.0 最终提交 `bdba6f2`（`docs(v040): sync RC1 release status, changelog, roadmap, and completion checklist`）位于 `main` HEAD。
- **开发分支**：`feat/v050-ui-overhaul`（独立切自 `bdba6f2`）。
- **Git 红线遵守**：
  - 未执行 `git push`。
  - 未合并 `main`。
  - 未删除任何历史 worktree（原有 11 个工作树完整保留）。
  - 既有未暂存文档改动已通过 `stash@{0}` 保留，未丢失。

---

## 2. 十一项全面重构范围完成清单

| # | 重构模块 | 涉及文件 | 改造要点 |
| :--- | :--- | :--- | :--- |
| 1 | 标题页与角色创建 | `src/components/TitleCard.tsx` | 水墨卷首头图、版本/世代顶栏、语言/音效/减弱动效开关、异常存档恢复面板完整保留、跨代概览、角色出身切换与五维预览 |
| 2 | 冒险与事件交互 | `src/App.tsx`、`SceneArtwork.tsx`、`InkPrimitives.tsx` | 概念图左 60% 叙事主栏、顶部水墨渐隐场景画、世代/日期/节点抬头、编号菱形选项（右侧体力/条件提示、淡金主推态）、AI 即兴行动输入 |
| 3 | 世界地图与探索迷雾 | `src/components/WildsMap.tsx` | 概念图右 40% 羊皮纸「荒野舆图」、罗盘玫瑰、荒野呼唤、探索迷雾遮罩、虚线路径、朱砂靶心旗标、遗体标记及节点探查/休整/移动 |
| 4 | 战斗信息与文字战报 | `src/components/CombatPanel.tsx` | **严格纯文字模式**：嵌于原冒险区，展示敌人状态、回合战报流、物理攻击/法术/撤退/行囊按钮，零立绘/零独立图形界面/零战斗动画 |
| 5 | 行囊、分类筛选与装备详情 | `src/components/InventoryTab.tsx` | 新增全部/武器/食物/花卉/药剂与杂物 5 类筛选，保留装备、磨刀石修复、强化石强化、涂毒、使用与丢弃完整功能 |
| 6 | 烹饪、锻造、炼金及配方预览 | `src/components/CraftingTab.tsx` | 独立「制作」页签，按烹饪/锻造/炼金分区展示配方材料预览、庇护所免体力炼金标识与一键制作 |
| 7 | 人物属性、花语、祝福、诅咒及法术 | `src/components/CharacterTab.tsx` | 旅人档案、战力公式拆解、同伴管理、探索法术施放、祝福与诅咒、已解锁花语、成长事件与阵营/杀气状态；保留既有跨代关系辅助导出 |
| 8 | NPC 对话与交易界面 | `src/components/TradePanel.tsx`、`src/App.tsx` | 水墨 NPC 肖像卡（支持唯一人物标识与图片失败降级）及买入/卖出双栏水墨交易面板 |
| 9 | 跨代历史、遗体记录与编年史 | `src/components/ChronicleTab.tsx` | 独立「编年史」页签，集中展示世界测绘进度、未拾取遗体、跨代关系/馈赠/回响、历代终局与本局世界记忆 |
| 10 | 死亡、胜利及六种结局 | `src/components/EndChronicleCard.tsx` | 完整覆盖全部 6 种胜利结局（永夜契约、破晓守望、翠影循环、深渊王座、灰烬孤行、烽火撤离）及被吞噬/普通死亡，含遗体继承、幸存者纪事与战报复制 |
| 11 | 设置、中英文切换及响应式布局 | `src/components/SettingsTab.tsx`、`BottomNav.tsx`、`App.tsx`、`src/game/i18n.ts` | 中英文切换、音效开关、减少动态效果开关（持久化至 `ww_ui_reduced_motion`）、返回标题/重开/重置世界双重确认、桌面 60/40 分栏 + 移动/平板端羊皮纸地图抽屉 |

---

## 3. 工程约束核验（V0.4.0 玩法与存档冻结）

- **核心引擎零修改**：`src/game/engine.ts`、`src/game/storage.ts`、`src/game/types.ts`、`src/game/config.ts`、`src/game/audio.ts` 及所有 `src/game/data/*`、`src/game/events/*` 文件均未改动。
- **存档结构冻结**：未更改既有 `localStorage` 存档键与双键互斥提交协议（Web Locks + `storageVersion` / `storageCommitId` + `pendingTerminal`）；减弱动效开关独立存放在纯 UI 键 `ww_ui_reduced_motion`。
- **静态代码审计结果**：
  - 全仓库 `src/` 搜索 `#285935`（旧墨绿）：**0 处残留**。
  - 全仓库 `src/` 搜索 `backdrop-blur`（玻璃拟态）：**0 处残留**。
  - 全仓库 `src/` 搜索旧标签名 `'story'`：**0 处残留**。
  - `App.tsx` 与所有子组件 Props、`i18n.ts` 词条键名及 `src/index.css` 自定义类名已逐一人工比对对齐。

---

## 4. 环境限制说明与本地验证指引（如实披露）

> **重要说明**：本次会话所在远程执行环境中，本地命令执行策略（`3p_tool_sybill_policy`）仅放行单条 `git` 命令，阻止执行 `npm`、`node`、`npx`、Playwright 及浏览器启动命令。因此，**本报告不虚构未执行的测试、构建或真实浏览器截图结果**；请在本地终端运行以下命令完成最终门禁校验与改造后截图归档：

### 4.1 一键类型检查、回归测试与生产构建
```powershell
cd D:\whispering-wilds
npm run lint
npm test
npm run build
```

### 4.2 真实浏览器验收与截图建议清单
启动本地预览后：
```powershell
npm run preview
```
建议按以下视口截取并归档至 `docs/ui/screenshots/v050/`：
1. **桌面端（1440×900）**：标题页与角色创建、冒险主界面（左 60% 剧情 + 右 40% 羊皮纸舆图）、纯文字战斗界面、行囊/制作/人物/编年史/设置页签、结局纪事卡。
2. **平板端（834×1194）** 与 **手机端（390×844）**：冒险主界面单栏布局、点击「展开舆图」后的羊皮纸抽屉、底部六栏导航及英文切换状态。
3. **异常与无障碍核验**：在设置页开启「减少动态效果」验证过渡关闭；在浏览器开发者工具中拦截 `src/assets/images/*` 请求验证图片失败后文字与操作完全可用。
