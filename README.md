# Whispering Wilds · 低语荒野

一款黑暗奇幻文字冒险与荒野生存 Roguelite。你从余烬营地出发，在雪林、菌毯湿地和断崖之间寻找通往守望塔的路。旅人只有一次生命。下一位旅人会带着自己的身份与声誉，走进前人测绘过、也可能改变过的荒野。

**当前版本 V0.5.0**，取自 [APP_VERSION](src/game/config.ts)。独立集成分支 `integration/v050-full` 汇集 16 项 UI 修复和 [40 项美术资源](docs/art/v050-art-asset-manifest.md)，尚未合入主线。详见[变更记录](CHANGELOG.md)与[工程状态](docs/PROJECT_STATUS.md)。

本版有 14 个地图节点、106 件物品、30 个配方、20 个法术、31 种敌人、192 个事件和 560 个选项。标题页支持中英文切换。窄屏下可用「展开舆图」查看路线，用 Esc 或关闭按钮回到原入口。

## 怎样开始一局

1. 在标题页切换旅人或继续已保存的远征。五种出身的初始属性、装备和已知法术各不相同。
2. 在舆图中选择相邻节点，调查物资或扎营。移动会改变天气与荒野呼唤。理智低于 35 时无法正常睡眠，也无法留下新的永久测绘记录，却可能遇到不同的事件。
3. 在「冒险」作出选择，或输入最多 120 字的自由行动。留意生命、体力、饱食、理智和法力。在「行囊」进食、修理或强化装备，在「制作」烹饪和合成。打开「人物」施放探索法术，在「编年史」查看前代记录。
4. 战斗采用**纯文字回合制**。从冒险页的战斗日志和行动按钮选择普攻、施法、撤退或打开行囊。没有独立图形战斗界面。余下体力能否支撑下一回合，取决于实际消耗和可用的恢复手段。
5. 抵达荒野核心后，可以点燃救援烽火，与荒野缔约，或击败双形态的荒野之心后按阵营和同行条件选择另外四种归宿，共六种胜利结局。胜利和死亡都会结束本代冒险。

普通死亡会留下未知遗体，可能保留部分随身物品。**被荒野吞噬时不生成遗体或遗物**。死亡不可复活。已测绘地点、唯一 NPC 的死亡、尚可搜刮的遗物和有记录的世界变化能延续到后代，个人声誉和背包重新初始化。

## V0.5.0 游玩提示

- 拥有「融入暗影」且没有同行者时，每场战斗首次成功施法免法力。若已经付费施法，再解散同伴或获得花语也不会刷新机会。普通攻击和失败施法保留机会。
- 出售前可在交易面板查看单件实收价。武器和火把按耐久折价，甘蔗按剩余充能折价。损坏武器保留两成残值，最低 1 金币，修复后才能重新装备。
- 普通敌人有 70% 的概率触发随机掉落，精英为 85%。首领和唯一 NPC 的非空随机池必定触发。必掉物独立发放，可与随机战利品同时获得。
- 主动袭杀马罗或荒原行商会留下跨代通缉，商队售价翻倍。马罗在世时可付 28 金币销账。若他已永久死亡，可找荒原行商付固定 42 金币代办，即使行商拒绝交易也能办理。

## 本地运行

推荐 **Node.js 24 LTS + npm**。下方测试命令使用 Node 24 原生 TypeScript 支持。本仓库同时保留 `package-lock.json` 和 `bun.lock`，这里按 npm 锁文件说明。请在项目根目录运行命令，Windows PowerShell 如限制执行 `npm.ps1`，可改用 `npm.cmd`。

在新副本中安装依赖并启动开发服务。`npm ci` 会重建 `node_modules`，已准备好依赖的共享工作区可直接启动。

```sh
npm ci
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。`server.ts` 通过 `tsx` 启动 Express，并将 Vite 作为开发中间件挂载。服务监听 `0.0.0.0`，请在可信网络中运行。可通过服务端环境变量 `PORT` 改端口。

- **基础游玩无需 API 密钥。** 未配置 `GEMINI_API_KEY` 时，服务端为自由行动和终局纪事提供本地叙事。启用 Gemini 后，相关输入和游戏上下文会发送给模型服务。请勿在自由行动中填写敏感信息。
- **密钥只供服务端使用。** 仅参考 [环境模板](.env.example) 中的变量名。切勿把真实值放入前端、`VITE_*`、日志、截图、文档或版本库。
- **存档在浏览器本地。** 使用支持 Web Locks 且允许站点存储的现代浏览器，优先用 `localhost` 或 HTTPS。更换协议、主机、端口或浏览器配置会切换存档空间。发生冲突先重新读取，终局写入失败时保持原页并重试。重置或强制重建世界会丢失历史。
- 服务启动时可能创建 `data/expedition_stats.json`，用于公共远征计数。该文件无法恢复个人存档，不要将运行计数纳入源码提交。

## 检查、测试与构建

| 目的 | 在根目录运行 | 说明 |
| --- | --- | --- |
| 类型检查 | `npm run lint` | 实际执行 `tsc --noEmit`，不包含 ESLint |
| 全量测试 | `npm test` | 等价于 `node --experimental-strip-types --test "tests/*.test.ts"`，包含早期验收脚本与静态渲染测试 |
| 存档专项 | `node --experimental-strip-types --test tests/v011-persistence-audit.test.ts tests/v031-storage.test.ts` | 并发、故障注入、身份校验、旧档与恢复 |
| 玩法专项 | `node --experimental-strip-types --test tests/v031-gameplay.test.ts tests/v031-core-loop.test.ts` | 脱困、交易周期、毒孢、锻造、A1/B1/C1 闭环 |
| 经济与掉落 | `node --test "tests/v032-batch4-*.test.ts"` | 单件报价、交易存活校验、14 种敌人分级与概率边界 |
| 第一阶段集成回归 | `node --test "tests/v040-integration-*.test.ts"` | 库存迁移、独立掉落、实际制作、药品、战斗出口与跨代 |
| 商队通缉 | `node --test tests/v031-core-loop.test.ts tests/v032-batch3-cross-run-events.test.ts tests/v032-caravan-clearance.test.ts` | 主动袭杀、跨代溢价、两种销账入口与读档 |
| 事件专项 | `node --experimental-strip-types --test tests/v030-events-expansion.test.ts` | 注册、条件、剧情链、延迟触发、固定种子抽样 |
| 前端构建 | `npm run build` | Vite 输出到 `dist/`，插件另行复制 `src/assets/` |
| 静态预览 | `npm run preview` | 仅预览构建产物，不启动 Express 的 `/api/*` |

[package.json](package.json) 已提供 `npm test` 脚本，`.gitignore` 已忽略 `data/expedition_stats.json`。运行测试需要开发依赖；构建会写入 `dist/`，开发服务会加载本地环境配置，两者都不适合只读审计。

要在本机验证完整的生产模式，先构建，再用 Node 24 运行仍在源码树中的 `server.ts`。例如在 PowerShell 新会话中执行以下命令。

```powershell
npm run build
$env:NODE_ENV = 'production'
npm start
```

`npm start` 本身只执行 `node server.ts`。未设置生产模式时仍会加载 Vite。部署时需要保留服务端入口、其导入的共享目录和运行依赖。

## 技术与目录

前端使用 React 19、TypeScript、Vite 8、Tailwind CSS 4、Lucide 图标及 Web Audio。后端使用 Node.js、Express 4、dotenv 和可选的 `@google/genai`。测试使用 `node:test`、`node:assert/strict` 和 React 服务端静态渲染。

| 位置 | 职责 |
| --- | --- |
| [index.html](index.html)、[src/main.tsx](src/main.tsx)、[src/App.tsx](src/App.tsx) | 页面入口、会话协调、行动提交、异步响应与跨标签页同步 |
| [src/components/](src/components/) | 标题、HUD、地图、行囊、人物、战斗、交易、插图和终局纪事 |
| [src/game/](src/game/) | 状态类型、规则配置、引擎、战斗、持久化、文案与音效 |
| [src/game/data/](src/game/data/) | 出身、地图、物品、花卉、法术、NPC 与敌人目录，事件兼容导出 |
| [src/game/events/](src/game/events/) | 事件包、注册、条件、选择、效果解释与跨周目关系 |
| [server.ts](server.ts)、[vite.config.ts](vite.config.ts) | 统计、自由行动、纪事 API 和资源构建配置 |
| [src/assets/art/](src/assets/art/)、[public/](public/) | 插画、地图、图标、装饰清单与站点静态资源 |
| [tests/](tests/)、[docs/design/](docs/design/) | 回归测试、共享夹具与历史设计资料 |

## 维护入口

- [工程状态](docs/PROJECT_STATUS.md)记录本地集成基线、内容数量、验收证据和待验证项。
- [架构与数据流](docs/ARCHITECTURE.md)说明一次行动如何从 UI 进入引擎并写入双信封。
- [变更记录](CHANGELOG.md)区分 Git 提交与工作区版本。[路线图](ROADMAP.md)区分既定约束、待定需求和建议。
- AI 代理动手前先读 [AGENTS.md](AGENTS.md)，核对正在协同编辑的文件。
