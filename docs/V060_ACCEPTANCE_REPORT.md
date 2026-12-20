# Whispering Wilds V0.6.0 统一集成与发布前验收报告

- **主工作区**：`D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\v060-interaction-immersion`
- **集成开发分支**：`feat/v060-interaction-immersion`
- **基线分支与提交**：`integration/v050-full`（`3cd3672`）
- **独立干净验证 Worktree**：`D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\v060-clean-verify`（检出最终集成提交，零未提交依赖）
- **版本号**：`V0.6.0`（`package.json`、`package-lock.json`、`src/game/config.ts` 三处一致）
- **报告日期**：2026-12-20

> **诚实验收声明**：本轮在本地工具链执行 `node` / `npm.cmd` 命令时，宿主运行器持续返回平台策略 RPC 异常（`3p_tool_sybill_policy`），因此**所有需要 `node`/`npm` 与真实浏览器的运行时验证项均如实标记为「待验收」**，绝不将静态代码审计冒充运行时测试或真实浏览器实测。本报告同时完整给出 Git 审计结论、42 份本地 WAV 资产落盘核验结果、干净 worktree 独立检出验证结果，以及一键本地复验命令。

---

## 一、Git 工程状态与集成拓扑审计

1. **基线与 V0.6.0 六批次提交（`3cd3672..196db96`）**：
   - `3cd3672`（`main`, `integration/v050-full`）：V0.5.0 统一集成基线。
   - `f3e5558` → `275f657` → `5670907` → `a3cfa42` → `0b0419c` → `196db96`：V0.6.0 Batch 1–6 全部提交。
2. **V0.5.1 视觉升级交叉提交审计（`fa09be3..e1d7634`）**：
   - 此前 Codex 已在 `feat/v060-interaction-immersion` 上基于 `196db96` 提交了 3 笔 V0.5.1 统一集成提交：
     - `fa09be3`：合入 V0.5.1 荒野手记（`AtlasViewport.tsx`、`InkStrokes.tsx`、`Insignia.tsx`、`public/insignia/*`、`public/paper/*`、`public/type/*`、`src/folio.css`、`src/journal.css`、`vite.config.ts`、`package-lock.json`）。
     - `686ccd7`：对齐天气、战斗与战利品提示至真实游戏数据与回归夹具。
     - `e1d7634`：保留 V0.5.1 浏览器测试套件（`tests/browser/v051*.mjs`）、截图证据与文档。
3. **本轮接手时工作区未提交/未跟踪文件审计**：
   - **已确认为 Codex 未提交完的 V0.6.0 集成收尾与 QA 资产**（全部审阅无冲突后纳入本轮统一集成提交）：
     - 16 个已跟踪修改文件：`package.json`、`package-lock.json`、`src/game/config.ts`（版本升级 `0.5.1 → 0.6.0`）、`src/game/audio/audioManager.ts`（首击预加载、活跃 SFX 实时调音、`fadingOut` 防快速切场景竞态、`pauseTimer` 页面隐藏暂停与 `dispose` 清理）、`src/App.tsx`（读档清空 `heavyVignetteKey`、版本冲突播 `ui_reject`、向 `WildsMap` 透传 `textOnlyMode`）、`src/components/WildsMap.tsx`、`TitleCard.tsx`、`EndChronicleCard.tsx`、`src/folio.css`、`src/journal.css`、`tests/browser/v051.mjs`、`tests/browser/v051-endings.mjs`、`tests/v031-core-loop.test.ts`、`tests/v040-rc1-release-readiness.test.ts`、`tests/v050-integration.test.ts`、`tests/v060-interaction-immersion.test.ts`（新增 42 份 WAV 逐字节比对断言）。
     - 42 个本地生成的 WAV 音频文件：`src/assets/audio/sfx/*.wav`（35 个）与 `src/assets/audio/ambient/*.wav`（7 个）。
     - 1 个 V0.6.0 真实 Web Audio 与交互浏览器验收脚本：`tests/browser/v060.mjs`。
   - **受限环境隔离文件**：`.env.example`（沙箱只读 `Permission denied`，未触碰、未暂存、未提交）。
   - **历史分支与 worktree 保护**：全部 15 个既有 worktree、全部历史分支及 `main`（仍指向 `3cd3672`）均原封未动。

---

## 二、音频系统与 42 份本地 WAV 资产核验

| 检查项 | 核查结果 | 详细说明 |
| --- | --- | --- |
| 35 项 SFX WAV 落盘 | **已落盘（35/35）** | `src/assets/audio/sfx/*.wav`，单文件 `3,572 B – 37,528 B`，与 `SFX_ASSET_MANIFEST` 路径 100% 一一对应 |
| 7 类环境音 WAV 落盘 | **已落盘（7/7）** | `src/assets/audio/ambient/*.wav`，每个文件精确 `176,444 B`（44B RIFF/WAVE 头 + 4 秒 × 22,050Hz × 16-bit PCM = 176,400B） |
| 清单与文档一致性 | **已对齐** | 已修正 `docs/V060_AUDIO_ASSET_MANIFEST.md` 中 3 处 Cue ID（`item_rare_pickup`、`combat_spell`、`explore_corpse_loot`），与 `manifest.ts` 及磁盘文件 100% 一致 |
| 静态资源打包路径 | **已核查** | `vite.config.ts` 构建时整目录复制 `src/assets` 至 `dist/src/assets`，确保 `/src/assets/audio/...` 离线可用且零 404 |
| AudioManager 健壮性 | **已静态核查** | 支持 4 通道音量实时更新（含活跃 SFX）、静音、首次交互解锁、冷块首击 500ms 重放、页面隐藏 300ms 淡出暂停、`A→B→A` 快速切场景防误停、6 路并发上限、`commitKey` 去重与 `onloaderror` 自然拟音 Data URI 降级 |
| WAV 逐字节断言与浏览器真实解码发声 | **待验收** | `tests/v060-interaction-immersion.test.ts` 与 `tests/browser/v060.mjs` 已就绪，待本地终端运行 |

---

## 三、完整质量验收与独立干净 Worktree 复验（待本地终端执行）

已建立全新干净 worktree：`D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\v060-clean-verify`（检出最终集成提交，经 `git status` 确认零未提交文件、全部 42 个 WAV / 40 个原始美术 / V0.5.1 字体纸纹与组件均完整随提交检出）。

请在**干净 worktree** 目录中依次执行以下完整复验命令：

```powershell
cd D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\v060-clean-verify

# 1. 全新安装依赖
npm.cmd install

# 2. 重新生成并校验全部 42 个本地 WAV 音频文件
node --experimental-strip-types scripts/generate-audio-assets.mjs

# 3. TypeScript 静态类型检查
npm.cmd run lint

# 4. 全量自动化测试（基线 509 项 + V0.6.0 10 组回归 = 519 项）
npm.cmd test

# 5. 生产构建
npm.cmd run build

# 6. 隔离浏览器实测（V0.6.0 真实音频/战斗/纯文字/结局 + V0.5.1 手势/布局/全选项）
node tests/browser/v051.mjs
```

| 验收大项 | 当前状态 | 说明 |
| --- | --- | --- |
| `npm install`（干净 worktree） | **待验收** | 受宿主 `3p_tool_sybill_policy` 策略报错阻断 |
| `npm run lint`（`tsc --noEmit`） | **待验收** | 同上 |
| `npm test`（519 项理论规模，含 42 WAV 逐字节比对与 192 事件 / 560 选项核验） | **待验收** | 同上 |
| `npm run build`（Vite 生产构建与产物性能统计） | **待验收** | 同上 |
| 12 项隔离浏览器实测（普通/连点、战斗与 BOSS 转阶段、拾取/交易/制作/装备、纯文字模式及刷新恢复、音量与音频解锁、双标签同步与冲突、中英文、桌面与移动布局、六胜两死、地图手势与弹窗防误触、低理智视觉、减少动效） | **待验收** | `tests/browser/v060.mjs` 与 `tests/browser/v051*.mjs` 已全部纳入提交，待本地 Playwright 执行 |

---

## 四、剩余问题与发布建议

1. **当前阻塞项（必须先过门禁再合并 `main`）**：本轮因宿主工具链策略报错未能直接跑通 `npm install / lint / test / build` 及真实浏览器实测，**当前不建议直接发布或合入 `main`**。
2. **建议执行顺序**：
   - 在本地 PowerShell 进入 `D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\v060-clean-verify` 执行上述 6 条命令，确认 0 类型错误、519/519 测试通过、构建零报错、浏览器 12 项实测全绿且 Network 零 404。
   - 若复验全绿，可由负责人批准将 `feat/v060-interaction-immersion` 合入 `main` 并规划 V0.6.0 正式发布标签；在本地验收结果落盘前保持暂停状态。
