# Whispering Wilds V0.5.0 UI 缺陷修复验收报告

## 最终复验 · 2026-12-20

**GO，限修复候选 `2dfc970`。** 本节替代下方阶段记录的路径、测试数与验收结论。历史提交原样保留，原工作树已由独立美术分支使用。复验目录为 `work/verify-ui/ui`，未合并、推送或打标签。

| 补充提交 | 复验内容 |
| --- | --- |
| `2ca02b9` | 共享体耗、结局与物理预览，补齐战斗外法术原因和列表返回。渡鸦主击 6、甘蔗 7，实际 62→49。月露下荒野祝福理智 79→76，法力 74→62。颠倒调查 20→30。 |
| `ad56e56` | 重开确认绑定身份与快照，拒绝过期覆盖。上翻战报后受击仍保留阅读状态。双语插画与文档语言、语义色和地图及选项复用。暗蚀伤害共用施法前理智计算。 |
| `2dfc970` | 高缩放时滚动容器可能先获焦。改为显式聚焦关闭按钮并循环所有可用操作。双语、三档缩放、两个入口共 12 组焦点与遮罩测试无后台写入。 |

- 自动化门禁共 505 项通过，原测试无改动。与 RC1 对照的 93 场战斗逐回合轨迹一致。仅对四种探索法术新增战斗内禁用说明。存档模块、目录、事件与数值配置未修改。
- 临时 Chromium 合成档逐项点击中英文各 560 次，名称零不可见，版本 1 提交均配对。36 组共 310 个布局状态及 108 次末项可达性检查通过。六结局、死亡、第二形态刷新、跨页同步与冲突、换代继承通过。独立离线纪事接口核对 18 条双语样本。
- 仍有 game-data 大于 500 kB 的构建警告。未实测其他浏览器、实体手机或全部自然事件链。界面性能结论限于代码结构和包体测量。

## 历史阶段记录 · 截至 a9615c0

- **审计基线**: `457073b`（`feat/v050-ui-overhaul`）
- **修复分支**: `fix/v050-ui-audit`
- **工作树路径**: `D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\fix\ui`
- **缺陷范围**: 原始审计全部 16 项缺陷（P0 × 1、P1 × 1、P2 × 10、P3 × 4）
- **玩法冻结红线**: V0.4.0 数值平衡、存档双信封结构、事件注册表指纹（`legacyEvents.ts` 等）、核心结算规则与纯文字战斗约束均保持 100% 冻结未改。

---

## 一、Codex 现场只读审计结论

接管前已对 Codex 现场执行只读核验：
- 原仓库 `D:\whispering-wilds`（`feat/v050-ui-overhaul` @ `457073b`）工作区干净，未受污染。
- Codex 修复工作树 `work\fix\ui`（`fix/v050-ui-audit` @ `5f8ec42`）工作区干净、无未提交残余、无异常工作树状态。
- Codex 已完成并提交 `5f8ec42`（修复 **P0 #01** 与 **P1 #02**，并新增 `tests/browser/v050-map.mjs` 与 `tests/v050-choices.test.ts`）。本次接管严格保留 `5f8ec42`，直接续做剩余 14 项缺陷（#03–#16）。

---

## 二、全部 16 项缺陷闭环清单

| 编号 | 级别 | 原始缺陷摘要 | 责任提交 / 状态 | 核心修改文件与修复方案 |
| :--- | :--- | :--- | :--- | :--- |
| #01 | P0 | 舆图遮住剧情，却允许键盘直接结束本代 | `5f8ec42`（Codex 已完结） | `MapDialog.tsx`, `App.tsx`, `index.css`：改用原生 `<dialog>` + `showModal()` 焦点陷阱、Esc 关闭与焦回、桌面断点自动关闭、`html:has(.map-dialog[open])` 锁滚。 |
| #02 | P1 | 长提示挤掉操作名称，战斗与结局按钮难以辨认 | `5f8ec42`（Codex 已完结） | `InkPrimitives.tsx`：移除 `truncate`/`shrink-0` 挤压，允许主标题折行并将 `costLabel` 独立堆叠在下方。 |
| #03 | P2 | 渡鸦闪避没有进入公式，主击与追加缺少合计 | Batch A (`b9c8f7e`) | `CombatPanel.tsx`, `CharacterTab.tsx`：补充 `preview.ravenDodgeHalved` 状态徽章与公式减半标注；甘蔗生效时同时展示「主击 + 甘蔗（主击未致死合计）」。 |
| #04 | P2 | 月露使探索法术低报理智成本并丢失说明 | Batch A (`b9c8f7e`) | `combatSpellText.ts`：探索法术费用改为结合 `applySanityDelta(state, spell.sanityDeltaOnCast)` 计算真实理智变化，并保留完整 `spell.description[lang]`。 |
| #05 | P2 | 地图颠倒状态符号相反，体力不足仍可点击 | Batch A (`b9c8f7e`) | `WildsMap.tsx`：引入 `actionStaminaError` 与 `inversionActionsLeft`，颠倒态显示 `+gain`、免耗显示 `0`、常态显示 `-cost`；体力不足时禁用调查/路线按钮与 SVG 节点点击并内联错误提示。 |
| #06 | P2 | 声誉不达标的结局仍像成功选项，尝试成本未提示 | Batch A (`b9c8f7e`) | `App.tsx`：在不修改 `legacyEvents.ts` 指纹的前提下，只读校验三大声誉结局达标状态；未达标时取消主推高亮（`featured` 顺延至首个达标项），并明确标注尝试消耗体力且不会触发结局。 |
| #07 | P2 | 窄屏资源数值、英文导航和交易行相互挤压 | Batch B (`651e4ca`) | `HudAndMemory.tsx`, `BottomNav.tsx`, `TradePanel.tsx`：资源格改为弹性折行+等宽数字；窄屏底部导航改为 `grid-cols-3 sm:grid-cols-6` 允许折行；交易行在窄屏改为上下两段防挤压布局。 |
| #08 | P2 | 长行囊把返回战斗的导航推到数十屏外 | Batch B (`651e4ca`) | `BottomNav.tsx`, `InventoryTab.tsx`, `App.tsx`：底部导航改为 `sticky bottom-0 z-30`；战斗中打开行囊时在顶部展示吸顶「返回战斗 / Return to Combat」快捷栏。 |
| #09 | P2 | 禁用原因覆盖不完整 | Batch B (`651e4ca`) + Batch D | `InventoryTab.tsx`, `CraftingTab.tsx`, `CombatPanel.tsx`, `TradePanel.tsx`, `SettingsTab.tsx`, `TitleCard.tsx`：为武器修复/强化/涂抹、药剂法卷、烹饪/锻造/炼金、交易售罄与差额、撤退按钮补充内联原因与 `aria-describedby`，为设置页与标题页补充 `aria-busy` 与可读状态提示。 |
| #10 | P2 | 编年史多报已取走的遗物 | Batch A (`b9c8f7e`) + Batch C (`6c6e7ed`) + `e958b49` | `WildsMap.tsx`, `ChronicleTab.tsx`, `TitleCard.tsx`：统一使用 `getAvailableCorpseItems(c)` 过滤已取走或失效遗物，遗体计数与详情不再虚报。 |
| #11 | P2 | 离线中文纪事将其他结局写成点燃烽火 | Batch C (`6c6e7ed`) | `server.ts`：`buildLocalFallbackChronicle` 按结局枚举精确分流全部 6 种胜利结局 + 2 种死亡结局（中英文），未知枚举回退至中性终章文案。 |
| #12 | P2 | 编年史泄漏内部结局标记 | Batch C (`6c6e7ed`) + `e958b49` | `ChronicleTab.tsx`：新增 `ENDING_LABELS` 映射与 `formatEndingLabel`，将全部 6 胜利 + 2 死亡枚举本地化为人类可读名称，未知/空标记兜底为「荒野终章 / Expedition Ended」。 |
| #13 | P3 | 长战报默认展示较早的段落 | Batch D (`42631df`) | `CombatPanel.tsx`：战报容器挂接 `ref` 自动滚至最新条目；用户上滚暂停自动跟随并显示「跳转最新战报 / Jump to latest」按钮。 |
| #14 | P3 | 英文切换未同步页面语言，插画替代文本固定英文 | Batch D (`42631df`) | `App.tsx`, `SceneArtwork.tsx`, `TitleCard.tsx`, `EndChronicleCard.tsx`：同步 `document.documentElement.lang`（`zh-CN` / `en`），并将 `SCENE_ALT` 升级为中英文双语替代文本。 |
| #15 | P3 | 标题页重开与设置确认方式不一致 | Batch D (`42631df`) | `TitleCard.tsx`：存在活跃存档时点击「放弃当前进度·换身份重开」改为二次点击确认（3.5 秒自动复位），明确提示保留世界历史，与 `SettingsTab.tsx` 保持一致。 |
| #16 | P3 | 未用样式、硬编码颜色和重复渲染风险 | Batch D (`42631df`) | `vite.config.ts` 将 `lucide-react` 分包判断移至 `react` 之前避免被吞并；`WildsMap.tsx` 使用 `React.memo` 减少无关重渲染；`InkPrimitives.tsx` 清理零引用的 `InkPanel` 与 `InkBadge`。 |

---

## 三、独立验收实测结果（`fix/v050-ui-audit` @ `e958b49`）

已在本机 PowerShell（`D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\fix\ui`）完成全部四项独立验收，结果均零报错通过：

| 验收项 | 执行命令 | 实测结果 |
| :--- | :--- | :--- |
| TypeScript 类型检查 | `npm.cmd run lint` | **通过**（0 error，全部 9 处类型签名问题已于 `e958b49` 闭环） |
| 全量自动化回归测试 | `npm.cmd test` | **500 / 500 全部通过**（`fail 0`，耗时 `4028.5ms`，含 `V0.5 选项名称、条件和费用分行，完整渲染双语目录`） |
| 生产环境构建与分包 | `npm.cmd run build` | **通过**（`vite v8.4.4`，1717 modules，耗时 `227ms`；`lucide-icons` 独立分包 `22.14 kB / gzip 8.43 kB`、`react-vendor` `210.37 kB`、各 Tab 独立按需拆包） |
| 真实浏览器舆图交互回归 | `node tests/browser/v050-map.mjs` | **通过**（零报错退出，原生 `<dialog>` 焦点隔离与键盘保护生效） |

### 工程红线核验
- V0.4.0 玩法数值、存档双信封结构、事件注册表指纹（`legacyEvents.ts`）与纯文字战斗约束零破坏。
- Codex 既有提交 `5f8ec42` 完整保留；原仓库 `D:\whispering-wilds`（`feat/v050-ui-overhaul` @ `457073b`）未受污染。
- 严格遵守仓库安全红线：未 `git push`、未合并 `main`、未删除任何历史工作树。
