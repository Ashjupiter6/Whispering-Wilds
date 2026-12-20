# 低语荒野 V0.5.1 · 荒野手记验收

**本地工作树，未发布。** [五组同场景对照与完整图集](v051-comparison.html) · [第三方署名及许可正文](../../public/credits.txt) · [原画清单](../art/v050-art-asset-manifest.md) · [520 项测试明细](v051-test-results.txt)

## 范围与基准

开发位置为 `D:\codex\2026-12-19\whispering-wilds-v0-5-0-ui\work\v060-interaction-immersion` 的 `feat/v060-interaction-immersion`。已包含 `integration/v050-full` 的 `3cd3672`。优化前取该开发树 `275f657` 的生产构建。优化后取 `196db96` 加当前工作树改动。旧树 `457073b` 未用于游戏开发。

期间其他开发进程写入 `5670907`、`a3cfa42`、`0b0419c` 和 `196db96`，其中包含部分本轮展示层片段。复核范围需同时看 `275f657` 之后的差异和未跟踪文件。当前 HEAD 单独检出会缺少本轮新增组件及资源。完整交付以此工作树为准。未主动暂存、提交、切换、合并、推送或发布。

保留 40 份美术、事件和行为预览、现有地图坐标与邻接表、文字战斗以及双信封存档。展示从现有结果和状态派生，未改角色能力、经济、事件包、判定或持久化逻辑。版本标识取 V0.5.1，保留 V0.6 分支已有交互和设置。

## 界面与同场景对照

| 场景 | 调整前 | 调整后 | 对照观察 |
| --- | --- | --- | --- |
| 余烬营地 | [原图](screenshots/v051/before-camp.jpg) | [原图](screenshots/v051/after-camp.jpg) | 插画下方叠放折痕纸页，毛笔标题和宋体正文分开。选项写在深褐纸条上，费用独占一行。 |
| 手机阅读 | [原图](screenshots/v051/before-mobile.jpg) | [原图](screenshots/v051/after-mobile.jpg) | 五项状态同排，中文导航收为一行。英文在窄屏按整词换成两行。 |
| 移动舆图 | [原图](screenshots/v051/before-map.jpg) | [原图](screenshots/v051/after-map.jpg) | 红旗指向当前位置。双圈、实点、问号与断续墨线区分路线，缩放控件移到图外。 |
| 旅人行囊 | [原图](screenshots/v051/before-satchel.jpg) | [原图](screenshots/v051/after-satchel.jpg) | 保留原物品图，暗金色站酷小薇标明道具名，说明用宋体。纸条边缘错落，文字保持水平。 |
| 手记卷首 | [原图](screenshots/v051/before-cover.jpg) | [原图](screenshots/v051/after-cover.jpg) | 毛笔书名旁加朱砂山印，出身记录落在边缘磨损的旧纸上。 |

- 主界面在深墨底上叠放旧纸，叙事用深墨字，索引用暗金与朱砂。五维数值变动和金币反馈均来自已提交结果。选择行允许文字、真实体耗和禁用原因分别换行。自由行动提示能折行，输入框保留原有输入法与提交行为。
- 舆图用原图、纸纹、墨线水系和局部雾层。14 个节点和 30 条无向绘图路径由原始数据生成，移动仍依据当前节点的 `connections` 和 `previewSpend`。正常理智沿用原本可见的相邻地名。隐藏目标显示问号，低理智路线按钮仅追加按屏幕坐标推导的北向方位角，区分目的地方向。已知地点才出现险地、地标或遗体图记。键盘保留下方路线按钮。
- 低理智沿用 `lowSanityThreshold` 的严格小于 35。极低理智的视觉分级借用现有 `cannibalSanityThreshold` 的严格小于 20，仅加强静态划痕和插画边缘染墨。这是本轮设计选择。营地事件另有自己的条件，选项逐项与正式可见性函数核对。
- 行囊和制作的分类页签、行内说明、攻击差、耐久计和缺料标记可直接阅读。交易同时保留价格、库存、差价及原因。编年史将前代遗体与羊皮纸时间线分开，按代数变化笔迹，按记录展示回合数和已存的 `notableDeed`。终局保留各自插画和色调，死亡沿用雪景并区分遗体与吞噬。
- 按钮反馈约 140–150 毫秒，资源和物品约 180 毫秒，页面约 230 毫秒，死亡过渡 480 毫秒且可跳过。去除持续雾气和理智脉冲。系统减弱动效与游戏内开关均能打断进行中的 CSS 过渡。

### 第二轮字形与旧纸

[同场景图集](v051-comparison.html)默认对照第一轮和本轮，勾选后可回看原版。封面只请求书名四字的毛笔子集。章节、舆图和事件标题另用同一款字体的扩展子集。道具名在行囊、制作、交易、获得通知与遗物中使用站酷小薇。场景描述保留宋体与舒展行距。英文字体沿用 Fraunces 与叙事衬线体，以字重和斜体拉开层次。

Chromium 的实际字形使用记录见 [interaction.json](screenshots/v051/interaction.json)。封面和章节使用 Ma Shan Zheng，章节还用到 STXingkai，场景正文使用 Noto Serif SC，道具名使用 ZCOOL XiaoWei。章节收集了 763 个汉字，上游未收录“鸮”，交由系统回退。物品目录的 217 个汉字全部覆盖。新增标题或道具时可重新生成子集。

纸纹、折线和茶渍由固定种子离线生成。错位的衬纸、撕边和山印仅作装饰，保持文字水平、点击区域稳定。纯文字模式不加载这些装饰背景。重测修复了纸条旋转导致的 2 px 越界与舆图纸纹接缝。

## 验收记录

Node 24.19.0、Vite 8.4.4、Playwright 1.66.1、Chromium 161.0.8219.4。浏览器使用本机回环生产静态站、独立上下文、测试用合成角色和模拟 API，阻断远程字体。未接触玩家数据、密钥或线上服务。

| 项目 | 结果与检查内容 |
| --- | --- |
| 类型与生产构建 | `npm.cmd run lint` 执行 `tsc --noEmit` 通过。生产构建通过，保留分包警告，见下表 |
| 自动化 | 初始 509 项通过。最终 `node --test "tests/*.test.ts"` 共 520 项通过，0 失败、跳过、取消或待办。含原 509 项和开发分支新增 11 项。三份原用例仅同步版本断言 |
| [原画、图标、弹窗与会话](screenshots/v051/verify.json) | 7 环境、19 物品、6 结局、1 地图、2 NPC、5 UI。35 WebP 与 5 SVG 均在 Chromium 解码，按清单核对已声明尺寸，逐一比对源文件和 dist 字节。另 7 个署名 SVG 全部解码。两语言各模拟地图与场景延迟成功及失败，四组采样位移均为 0 CSS px |
| 弹窗与会话 | 360、390、768、312、240 宽度，两处入口分别检查焦点锁、反向 Tab、背景点击、Escape、焦点恢复与存档不变。另检查双语替代文字、二次重开确认、旧标签冲突、低体力、修复原因、60 行长战报和跳转最新 |
| [双语选项](screenshots/v051/choices.json) | 在 390×844、减弱动效下逐一构造 192 个事件的可用场景。中文 560/560、英文 560/560。核对正式可见名称、实际预览体耗、标签和提示边界，真实点击后校验 WORLD 版本与 RUN 匹配或终局清除。本项验证展示和提交，随机结果交给引擎回归 |
| [视口矩阵](screenshots/v051/matrix.json) | 360×800、390×844、430×932、768×1024、1024×768、1440×900、1920×1080，双语各检查标题、冒险、地图、行囊、制作、人物、编年史、设置、交易、纯文字战斗。140/140 通过。检查页面横向溢出、文本与点击区域边界、导航断词、坏图、输入提示、交易扣金与通知。战斗叙事区无图片、视频或画布 |
| [交互与低理智](screenshots/v051/interaction.json) | 35、34、20、19 分级与选项正确，路径跨刷新稳定。验证系统偏好实时切换、游戏开关、纯文字、触摸缩放和平移、拖动不行动、重置、点按移动、14 个全知英文标签边界与互不重叠。360 宽度实点换装和烹饪，并核对禁用费用、材料两态和耐久度 |
| [双语终局](screenshots/v051/endings.json) | 两种语言共 16 次。六胜点击准备好的最终抉择，四条声誉路线提供既有击败凭据。另有自动化走完双阶段首领与逐回合存取。普通死亡及吞噬在冒险页实点攻击触发。核对终局标识、对应插画解码、历史、世代、遗体数量、RUN 清理与页面宽度 |

修复后复测过动态护符选项名称、窄屏英文导航断词、交易金额换行、标题字形留白、自由行动提示截断、缩放控件遮图、结局主体裁切、纯文字布局和开关残余过渡。原始 JPG 采用全页截图，底部吸附栏在长页中可能横跨图像，滚动时可查看其余内容。

## 构建与加载

[优化前七次样本](screenshots/v051/before.json) · [第一轮七次样本](screenshots/v051/first-pass.json) · [最终七次样本](screenshots/v051/after.json)。每组均用全新 Chromium 上下文加载 1440×900 标题，数组依次为 FCP、导航 loadEventEnd 和采样时 Resource Timing 的 encodedBodySize 合计。后两项不等同于可交互时间和线上传输量。

| 指标 | 275f657 | 第一轮 | 第二轮 | 第二轮相对原版 |
| --- | ---: | ---: | ---: | ---: |
| dist/assets 全部 JS + CSS | 1,472,005 B | 1,599,938 B | 1,609,686 B | +137,681 B，+9.35% |
| 逐文件 gzip 相加 | 482,948 B | 521,638 B | 523,740 B | +40,792 B，+8.45% |
| game-data 分包 | 640,366 B | 640,366 B | 640,366 B | 仍触发 500 kB 警告 |
| FCP 中位数 | 120 ms | 128 ms | 144 ms | +24 ms |
| loadEventEnd 中位数 | 31.2 ms | 37.1 ms | 36.3 ms | +5.1 ms |
| 资源编码体积中位数 | 1,623,626 B | 1,706,927 B | 1,787,184 B | +163,558 B |

第二轮比第一轮多 2,102 B 压缩后 JS 与 CSS，标题页采样资源增加 80,257 B。三份独立 WOFF2 子集按需请求，书名 2,664 B、章节 337,976 B、道具名 57,144 B。纸纹 WebP、撕边和山印 SVG 共 67,629 B。首次进入冒险和行囊的字形加载开销需另计。

另有按需加载的 Game Icons SVG 共 10,603 B，逐个 gzip 合计 5,922 B，独立于 JS/CSS 合计。两个构建之间还有并行开发的音频、设置和纯文字功能，不能将增量全部归于视觉层。小样本包含机器调度噪声，未测公网字体、真实弱网、持续游玩帧率或实体设备续航。

## 依赖与许可证

核对上游说明、实现与许可，安装依赖禁用 npm 生命周期脚本。运行期直接新增 Rough.js，未引入全量图标库。

| 上游与许可 | 采用情况和理由 |
| --- | --- |
| [Rough.js](https://github.com/rough-stuff/rough) · MIT | 锁定 4.6.6。按稳定字符串种子在模块初始化时构造 SVG 路径、边框、圈和手写下划线。随附 hachure-fill、path-data-parser、points-on-curve、points-on-path 均为 MIT |
| [Game Icons](https://github.com/game-icons/icons) · CC BY 3.0 | Lorc 的 angel-wings、anvil、bleeding-eye、broadsword、lotus、potion-ball、skull-crossed-bones。去除底色，CSS 遮罩按文字色着墨。作者、逐图来源、许可和变更说明随站点放在 /credits.txt，设置页可访问 |
| [Motion](https://github.com/motiondivision/motion) · MIT | 复用已装 12.43.0，使用 mini 与 React 入口完成过渡、数值和通知。受现有表现设置控制 |
| [Rough Notation](https://github.com/rough-stuff/rough-notation) · MIT | 实现内有随机种子和 DOM 标注生命周期。固定图形直接使用同一套 Rough.js，减少重复运行时 |
| [Source Han Serif](https://github.com/adobe-fonts/source-han-serif) · SIL OFL 1.1 | 保留原有 Noto Serif SC 请求，本机思源宋体与宋体回退，搭配 Lora、Fraunces 和数字字体。未再分发大型字体文件 |
| [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 与 [ZCOOL XiaoWei](https://github.com/google/fonts/tree/main/ofl/zcoolxiaowei) · SIL OFL 1.1 | 使用 fontTools 4.60.1 与 Brotli 1.2.0 离线裁剪为 WOFF2，随附[马善政许可](../../public/type/mashanzheng-OFL.txt)和[站酷小薇许可](../../public/type/zcoolxiaowei-OFL.txt)。没有新增客户端依赖 |
| [React Zoom Pan Pinch](https://github.com/BetterTyped/react-zoom-pan-pinch) · MIT | 地图只需一个正方形窗口。原生 Pointer Events 和 SVG viewBox 支持 1–3 倍缩放与边界钳制，不改变节点坐标 |
| [Floating UI](https://github.com/floating-ui/floating-ui) · MIT | 装备对照、缺料和价格说明常驻行内，移动端无需悬停。舆图继续使用原生模态框和焦点循环 |
| [RPGUI](https://github.com/RonenNess/RPGUI) · zlib | 仅参考按下与不可用的反馈方式，未引入像素样式或资源 |

开发分支已有 Howler 2.2.4，补齐锁文件及开发期 @types/howler 2.2.13，均为 MIT。Howler 独立分包。授权正文另包括 Motion、Framer Motion 和 Lucide 对应声明。

## 修改清单

路径相对工作树。部分文件的展示片段已随并行提交进入 HEAD。

- 入口与样式为 `src/App.tsx`、`src/main.tsx`、`src/journal.css`、`src/folio.css`。原 `src/index.css` 相对当前 HEAD 无内容差异，Git 可能提示换行差异。
- `src/components/` 新增 `AtlasViewport.tsx`、`InkStrokes.tsx`、`Insignia.tsx`。调整 `TitleCard.tsx`、`InkPrimitives.tsx`、`SceneArtwork.tsx`、`EventChoices.tsx`、`HudAndMemory.tsx`、`WildsMap.tsx`、`InventoryTab.tsx`、`CraftingTab.tsx`、`TradePanel.tsx`、`CharacterTab.tsx`、`ChronicleTab.tsx`、`EndChronicleCard.tsx`、`SettingsTab.tsx` 和 `ItemFeedbackToast.tsx`。
- `src/game/config.ts` 仅版本。为衔接最新表现分支，`presentationSettings.ts` 补默认设置及系统减弱动效，`audio/ambientDirector.ts` 对齐 Weather 类型和大小写，`feedbackEngine.ts` 修正不存在的法术分类字段、布尔类型以及阶段和金币提示音触发。
- `package.json`、`package-lock.json`、`vite.config.ts`、`public/credits.txt` 及上表列出的 `public/insignia/*.svg`。
- `scripts/journal-type.mjs` 与 `scripts/journal-paper.mjs` 为离线工具。新增 `public/type/` 的 cover、chapter、relic 三份 WOFF2 和两份 OFL，以及 `public/paper/` 下的 fibres.webp、deckle.svg、mountain.svg。
- `tests/` 下的 `v031-core-loop.test.ts`、`v040-rc1-release-readiness.test.ts`、`v050-integration.test.ts` 同步版本。开发分支的 `v060-interaction-immersion.test.ts` 对齐实际 API、物品与事件 ID、战斗构造和数量断言。原 `browser/v050-session.mjs` 的可执行行动检查排除三个视图控件。
- `tests/browser/` 新增 `v051.mjs`、`v051-choices.mjs`、`v051-event-sites.json`、`v051-endings.mjs`、`v051-matrix.mjs`、`v051-vite.mjs`。
- `docs/PROJECT_STATUS.md`、`docs/ARCHITECTURE.md`、`CHANGELOG.md`、`ROADMAP.md`、本报告、`docs/ui/v051-comparison.html`、`docs/ui/v051-test-results.txt` 和 [截图与各套检查结果](screenshots/v051/)。

## 复验与发布建议

在当前工作树运行下列命令。测试配置只关闭 Vite 环境文件读取。浏览器测试需要已安装的 Playwright 与 Chromium，外置 Playwright 可通过 `WW_PLAYWRIGHT` 指向模块目录。对照基准位于本地 `build/qa051/before`，常规回归无需重建该目录。

```powershell
npm.cmd run lint
node --test "tests/*.test.ts"
npm.cmd run build -- --config tests/browser/v051-vite.mjs
node tests/browser/v051.mjs after
node tests/browser/v051.mjs verify
node tests/browser/v051.mjs endings
node tests/browser/v051.mjs matrix
node tests/browser/v051.mjs interaction
node tests/browser/v051.mjs choices
```

- 先核对并行提交与未跟踪文件的完整性，确保新组件、样式、锁文件、图标和署名一并交付。部署需包含整个 dist。正式发版前协调 V0.5.1 展示版本与 V0.6 开发分支的命名。
- 原画与游戏数据未扩容。建议另开性能任务评估大数据分包，保持注册顺序和随机消费不变。
- Chromium 触摸仿真覆盖双指操作。实体手机、Safari/WebKit、Firefox、联网字体、真实 AI 纪事和长时阅读主观体验尚未验证。截图中纪事占位符来自隔离服务。
- 当前 `src/assets/audio` 只有清单，V0.6 的预生成 WAV 未随工作树提供。保留原有程序合成回退，缺文件时会产生本地音频请求失败。未生成新音频或进行实听验收，发布前应单独核验音频交付。
