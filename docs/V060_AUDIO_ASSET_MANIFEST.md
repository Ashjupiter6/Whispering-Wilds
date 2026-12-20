# Whispering Wilds V0.6.0 音频资产与第三方许可清单

> **许可隔离原则**：本文严格区分**第三方代码库许可证**与**音频素材许可证**，绝不将代码许可证直接套用于音频资产。

---

## 一、第三方代码依赖许可（Code Licenses）

| 依赖包 | 版本 | 许可证 | 用途 | 备注 |
| --- | --- | --- | --- | --- |
| `howler` | `^2.2.4` | **MIT** | 统一音效与环境音播放、音量通道、淡入淡出、浏览器解锁 | 仅用于运行时音频管理 |
| `@types/howler` | `2.2.13` | **MIT** | Howler.js TypeScript 类型定义 | 开发依赖 |
| `motion` | `^12.23.24` | **MIT** | 已有动效依赖复用，驱动物品提示栈与资源增减徽章 | V0.5.0 已引入，无新增重叠依赖 |

参考设计灵感（未复制任何代码或视觉界面）：
- **Moodist**：仅参考其环境音平滑分层与交叉淡入淡出交互思路，未引入代码或视觉资产。
- **Kenney CC0 规范**：遵循其自然材质、低刺耳度、短促清晰的 Foley 音效设计规范，本项目全部正式音频资产由仓库内确定性自然材质合成管线 `scripts/generate-audio-assets.mjs` 本地生成并开放为 CC0-1.0，支持 100% 离线运行；后续亦可按同等文件名与 CC0-1.0 授权无缝替换为 Kenney CC0 录制的同材质 WAV。

---

## 二、音效资产清单（35 项 SFX，Audio License: CC0-1.0）

所有音频本地化路径位于 `src/assets/audio/sfx/*.wav`（由 `node --experimental-strip-types scripts/generate-audio-assets.mjs` 生成，构建时由 `vite.config.ts` 自动复制至 `dist/src/assets/audio/`；若运行时文件缺失则由 `naturalFoleySynth.ts` 实时生成同款自然材质 WAV 静默降级）。

### 1. UI 交互音效（5 项，通道：`ui`）

| Cue ID | 文件路径 | 材质风格 | 来源 | 音频授权 | 用途 |
| --- | --- | --- | --- | --- | --- |
| `ui_click` | `/src/assets/audio/sfx/ui_click.wav` | 纸张轻触 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 常规按钮点击与即兴提交 |
| `ui_confirm` | `/src/assets/audio/sfx/ui_confirm.wav` | 木质印章落纸 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 启程、继续游戏与恢复确认 |
| `ui_cancel` | `/src/assets/audio/sfx/ui_cancel.wav` | 轻柔折纸 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 返回标题页、关闭交易面板 |
| `ui_switch` | `/src/assets/audio/sfx/ui_switch.wav` | 翻页纸张摩擦 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 底部主分页切换 |
| `ui_reject` | `/src/assets/audio/sfx/ui_reject.wav` | 沉闷木叩 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 动作被拒绝或存档提交失败 |

### 2. 物品与制造音效（12 项，通道：`ui`）

| Cue ID | 文件路径 | 材质风格 | 来源 | 音频授权 | 用途 |
| --- | --- | --- | --- | --- | --- |
| `item_pickup` | `/src/assets/audio/sfx/item_pickup.wav` | 布袋收物摩擦 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 获得普通物品 |
| `item_rare_pickup` | `/src/assets/audio/sfx/item_rare_pickup.wav` | 轻柔黄铜铃鸣 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 获得稀有装备/遗物/终局材料 |
| `item_gold` | `/src/assets/audio/sfx/item_gold.wav` | 金属硬币轻碰 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 金币收入 |
| `item_buy` | `/src/assets/audio/sfx/item_buy.wav` | 钱袋与布包 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 交易购买成功 |
| `item_sell` | `/src/assets/audio/sfx/item_sell.wav` | 银币落盘 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 交易出售成功 |
| `item_equip` | `/src/assets/audio/sfx/item_equip.wav` | 皮革刀鞘出刃 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 装备武器 |
| `item_eat` | `/src/assets/audio/sfx/item_eat.wav` | 干粮轻嚼 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 进食补给 |
| `item_drink` | `/src/assets/audio/sfx/item_drink.wav` | 玻璃药瓶饮用 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 饮用药剂 |
| `item_craft` | `/src/assets/audio/sfx/item_craft.wav` | 铁砧木锤轻敲 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 制作与烹饪成功 |
| `item_repair` | `/src/assets/audio/sfx/item_repair.wav` | 磨刀石刮刃 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 修复武器耐久 |
| `item_enhance` | `/src/assets/audio/sfx/item_enhance.wav` | 淬火金属共鸣 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 强化或涂抹武器 |
| `item_weapon_break` | `/src/assets/audio/sfx/item_weapon_break.wav` | 脆裂金属折断 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 武器耐久归零损毁 |

### 3. 纯文字战斗音效（10 项，通道：`combat`）

| Cue ID | 文件路径 | 材质风格 | 来源 | 音频授权 | 用途 |
| --- | --- | --- | --- | --- | --- |
| `combat_attack` | `/src/assets/audio/sfx/combat_attack.wav` | 利刃破风 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 玩家发动物理普攻 |
| `combat_hit` | `/src/assets/audio/sfx/combat_hit.wav` | 皮革钝击 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 普攻命中或常规受击 |
| `combat_heavy_hit` | `/src/assets/audio/sfx/combat_heavy_hit.wav` | 沉重骨甲撞击 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 重击受创（≥25% 最大生命） |
| `combat_dodge` | `/src/assets/audio/sfx/combat_dodge.wav` | 衣袍急掠 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 闪避或零伤害免疫 |
| `combat_block` | `/src/assets/audio/sfx/combat_block.wav` | 木盾/铁器格挡 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 防御/护盾类法术与格挡 |
| `combat_spell` | `/src/assets/audio/sfx/combat_spell.wav` | 低沉古钟气流 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 施放攻击或探索法术 |
| `combat_heal` | `/src/assets/audio/sfx/combat_heal.wav` | 温润木笛泛音 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 治疗法术与生命恢复 |
| `combat_enemy_death` | `/src/assets/audio/sfx/combat_enemy_death.wav` | 沉闷倒地声 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 敌人被击杀 |
| `combat_victory` | `/src/assets/audio/sfx/combat_victory.wav` | 沉稳号角和弦 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 战斗胜利或通关胜利 |
| `combat_player_death` | `/src/assets/audio/sfx/combat_player_death.wav` | 低沉余烬熄灭 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 角色死亡终局 |

### 4. 荒野探索音效（8 项，通道：`ui`）

| Cue ID | 文件路径 | 材质风格 | 来源 | 音频授权 | 用途 |
| --- | --- | --- | --- | --- | --- |
| `explore_move` | `/src/assets/audio/sfx/explore_move.wav` | 霜雪碎石脚步 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 节点移动与撤退 |
| `explore_investigate` | `/src/assets/audio/sfx/explore_investigate.wav` | 拨开灌木碎叶 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 调查当前节点 |
| `explore_discover` | `/src/assets/audio/sfx/explore_discover.wav` | 轻柔罗盘石响 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 测绘新区域或发现线索 |
| `explore_map_open` | `/src/assets/audio/sfx/explore_map_open.wav` | 羊皮纸展开 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 展开移动端荒野舆图 |
| `explore_map_close` | `/src/assets/audio/sfx/explore_map_close.wav` | 羊皮纸卷合 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 收起移动端荒野舆图 |
| `explore_rest` | `/src/assets/audio/sfx/explore_rest.wav` | 柴火轻爆与轻叹 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 节点休整 |
| `explore_corpse_loot` | `/src/assets/audio/sfx/explore_corpse_loot.wav` | 旧行囊与扣环 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 搜刮前代遗体遗物 |
| `explore_special` | `/src/assets/audio/sfx/explore_special.wav` | 空谷石鸣 | Whispering Wilds 原创自然拟音 | CC0-1.0 | 世界记忆铭刻、BOSS 转阶段与特殊事件 |

---

## 三、环境音资产清单（7 项无缝循环，Audio License: CC0-1.0）

| Scene ID | 文件路径 | 对应地图节点 / 天气 | 声景层次 | 音频授权 |
| --- | --- | --- | --- | --- |
| `camp` | `/src/assets/audio/ambient/camp.wav` | `camp_edge`, `hunter_cabin` | 微风、柔和柴火噼啪 | CC0-1.0 |
| `pine_forest` | `/src/assets/audio/ambient/pine_forest.wav` | `pine_trail`, `elk_glade` | 松针叶浪、克制远处鸟鸣 | CC0-1.0 |
| `cliff` | `/src/assets/audio/ambient/cliff.wav` | `whisper_rift`, `frost_gorge` | 高地空旷风声 | CC0-1.0 |
| `snowfield` | `/src/assets/audio/ambient/snowfield.wav` | `howling_ridge`, `blizzard_pass` 及暴雪天气露天节点 | 寒风与呼啸风雪 | CC0-1.0 |
| `mycelium_marsh` | `/src/assets/audio/ambient/mycelium_marsh.wav` | `fungal_bog`, `mist_hollow` | 潮湿空气与稀疏滴水 | CC0-1.0 |
| `ruins` | `/src/assets/audio/ambient/ruins.wav` | `bone_cairn`, `old_altar`, `dark_cloister` | 石砌遗迹空旷低回响 | CC0-1.0 |
| `wilds_core` | `/src/assets/audio/ambient/wilds_core.wav` | `wilds_core` | 低沉、克制的荒野核心共鸣 | CC0-1.0 |
