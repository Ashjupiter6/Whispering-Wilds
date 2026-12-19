# Whispering Wilds（低语荒野）V0.5.0 视觉资源清单

> 所有视觉资源均复用项目既有已获许可资产或由前端原生 SVG / CSS 程序化生成，未引入未授权外部图片，未将概念图作为背景图嵌入。

---

## 1. 环境与人物位图资源（按区域/天气复用）

路径前缀：`src/assets/images/`（生产构建通过 `vite.config.ts` 中 `copy-unbundled-src-assets` 插件原样输出，运行时经 `SceneArtwork.tsx` 加载并施加水墨灰度晕染滤镜 `.ink-wash-plate` 与边缘渐隐遮罩 `.ink-scene-mask`）。

| 资源 Key | 文件名 | 复用场景 | 加载策略 | 失败降级方案 |
| :--- | :--- | :--- | :--- | :--- |
| `clear` | `wilds_clear_trail_1797077356455.jpg` | 晴朗天气、标题页卷首、常规营地/山道事件 | `loading="eager"` `decoding="async"` | 墨灰渐变底 + 指南针矢量图标 + 完整文字与操作 |
| `fog` | `wilds_fog_hollow_1797077357626.jpg` | 浓雾天气、林间洼地与迷雾节点 | `loading="eager"` `decoding="async"` | 墨灰渐变底 + 雾气矢量图标 + 完整文字与操作 |
| `blizzard` | `wilds_blizzard_ridge_1797077358180.jpg` | 暴雪天气、雪脊事件、死亡/被吞噬终局 | `loading="eager"` `decoding="async"` | 墨灰渐变底 + 雪花矢量图标 + 完整文字与操作 |
| `beacon` | `wilds_rescue_beacon_1797077360818.jpg` | 瞭望塔烽火事件、六种胜利结局卷首 | `loading="eager"` `decoding="async"` | 墨灰渐变底 + 烽火矢量图标 + 完整文字与操作 |
| `erin` | `npc_erin_cartographer_1797077358466.jpg` | 唯一 NPC「艾琳（迷途测绘师）」对话与肖像 | `loading="lazy"` `decoding="async"` | 墨色方框 + 人物线框图标 + 完整对话与选项 |
| `marrow` | `npc_marrow_peddler_1797077359151.jpg` | 唯一 NPC「马洛（行商）」对话与肖像 | `loading="lazy"` `decoding="async"` | 墨色方框 + 人物线框图标 + 完整对话与交易 |

> **图片加载失败保障**：`SceneArtwork.tsx` 监听 `onError` 并在 `artKey` 变更时重置错误态；即使全部位图 404 或离线，所有剧情文本、选项按钮、地图节点与状态栏均保持 100% 可读与可操作。

---

## 2. 程序化矢量与样式资源（原创零版权风险）

| 资源项 | 实现文件 | 说明 |
| :--- | :--- | :--- |
| 羊皮纸舆图底纹、罗盘玫瑰、山峦剪影、迷雾云团、虚线路径与朱砂旗标 | `src/components/WildsMap.tsx` + `src/index.css` | 100% 内联 SVG + CSS 渐变绘制，按 `world.chartedNodes`、`state.currentNodeId` 与 `world.corpses` 动态渲染 |
| 编号菱形行动选项与淡金悬停水墨带 | `src/components/InkPrimitives.tsx` + `src/index.css` | 纯 CSS 45° 旋转菱形 + 淡金渐层，零位图依赖 |
| 通用线性图标集 | `lucide-react`（MIT 许可） | 导航、五维、天气、行囊分类、制作工坊、编年史与设置图标 |
| 中文衬线与等宽字体 | `index.html`（Google Fonts `Noto Serif SC` / `IBM Plex Mono`） | 带系统兜底字体链（`Songti SC`, `STSong`, `Georgia`, `serif`），离线仍保持衬线排版 |

---

## 3. 前端分包与按需加载策略

1. **Vite 构建分包（`vite.config.ts` · `manualChunks`）**：
   - `react-vendor`：`react` / `react-dom`
   - `lucide-icons`：`lucide-react`
   - `game-events`：`src/game/events/` 与 `src/game/data/events`
   - `game-data`：其余 `src/game/data/` 静态目录
   - `vendor`：其余第三方依赖
2. **路由/分页懒加载（`src/App.tsx` · `React.lazy` + `Suspense`）**：
   - 首屏仅同步加载冒险主屏（`HudAndMemory`、`SceneArtwork`、`WildsMap`、`CombatPanel`、`TradePanel`、`BottomNav`）。
   - `InventoryTab`、`CraftingTab`、`CharacterTab`、`ChronicleTab`、`SettingsTab` 均在用户首次切换对应底部导航标签时按需加载。
