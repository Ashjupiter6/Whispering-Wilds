# Whispering Wilds V0.5.0 美术资产清单（四批统一集成）

统一集成分支 `integration/v050-full` 保留 `94e4266` 的全部原件。生产构建逐文件核对 35 个 WebP 与 5 个 SVG，共 2,903,204 字节。五个装饰分别用于舆图纸纹、分隔线、标题火漆、按钮边框和当前节点图钉。

- **开发分支**：`feat/v050-art-assets`（基于 V0.5.0 UI 缺陷修复基线 `a9615c0`，未修改 `main`）
- **视觉基准**：**古老暗黑奇幻冒险手记**（半写实手绘插画，低饱和度；主色调为墨黑 `#151310`、炭灰 `#2b2723`、雾白 `#d8d2c7`、旧纸米黄 `#e4d8bf`，辅以少量暖黄灯光 `#d4a259` 与暗红 `#8c322a` 点缀；远景柔化、薄雾纵深、旧纸颗粒与褪色纹理；禁止大面积墨绿/青绿、禁止 3D 建模、禁止传统国画山水卷轴构图）
- **资源许可**：全部为本项目原创生成资产（Original — Whispering Wilds Project），无第三方版权风险
- **前端集成原则**：全部由前端动态加载（`src/assets/art/manifest.ts` 统一注册），支持 `decoding="async"` 与 `loading="lazy"`；图片加载失败时自动降级为 SVG 地形/Lucide 图标与完整双语文字，严禁将概念图作为整页背景

## 一、目录结构

```text
src/assets/art/
├── manifest.ts                     # 类型化资产注册表（世界地图、7 区域、19 物品图标、2 肖像、6 结局与 5 UI 件）
├── map/
│   └── world_map.webp              # 世界地图底层羊皮纸地形图
├── environments/
│   ├── env_pine_forest.webp        # 松林
│   ├── env_whispering_cliff.webp   # 低语断崖
│   ├── env_ancient_altar.webp      # 古祭坛
│   ├── env_mycelium_marsh.webp     # 菌湿地
│   ├── env_snow_ridge.webp         # 雪脊
│   ├── env_stag_glade.webp         # 鹿林空地
│   └── env_wilds_core.webp         # 荒野核心
├── ui/
│   ├── parchment_grain.svg         # 旧纸颗粒与褪色纹理
│   ├── ink_divider.svg             # 炭墨与暗金分隔线
│   ├── wax_seal.svg                # 暗金/暗红罗盘印章
│   ├── button_ornament.svg         # 手绘按钮装饰框
│   └── map_pin.svg                 # 暗红舆图图钉与小旗
├── npcs/                          # 艾琳与马罗肖像
├── endings/                       # 六种胜利结局
└── items/
    ├── icon_food_meat.webp         # 基础食物：熏烤野味与肉干
    ├── icon_food_berry.webp        # 基础食物：荒野浆果与块茎
    ├── icon_food_mushroom.webp     # 基础食物：林地松茸与菌菇
    ├── icon_mat_resin.webp         # 基础材料：琥珀松脂与木炭
    ├── icon_mat_metal.webp         # 基础材料：磨刀石与废铁零件
    ├── icon_mat_bone.webp          # 基础材料：寒地兽骨与古纹碎片
    ├── icon_potion_tonic.webp      # 基础药剂：精力与灵泉药瓶
    ├── icon_potion_antidote.webp   # 基础药剂：火漆解毒草药瓶
    ├── icon_potion_bandage.webp    # 基础药剂：战地绷带与药膏盒
    ├── icon_weapon_dagger.webp     # 基础武器：锈蚀匕首与短刃
    ├── icon_weapon_spear.webp      # 基础武器：猎骨长矛与长柄战刃
    ├── icon_weapon_axe.webp        # 基础武器：霜铁战斧与重型战器
    ├── icon_flower_dark.webp
    ├── icon_flower_wild.webp
    ├── icon_spell_tome.webp
    ├── icon_tool_lantern.webp
    ├── icon_weapon_antler.webp
    ├── icon_weapon_cursed.webp
    ├── icon_weapon_life.webp
    └── README.md                   # 物品图标体系规格说明
```

## 二、第一批资产明细（世界地图 + 7 区域插画 + 5 UI 矢量件）

| 分类 | 资产 ID | 路径 | 尺寸 | 格式 | 体积 | 压缩率 | 动态用途与绑定组件 |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| 世界地图 | `world_map` | `src/assets/art/map/world_map.webp` | 1024×1024 | WebP | 327,454 B (320 KB) | ~76% | `WildsMap.tsx` SVG 底层地形图，上层动态渲染 14 节点、真实路线与迷雾层 |
| 区域插画 | `env_pine_forest` | `src/assets/art/environments/env_pine_forest.webp` | 1280×720 | WebP | 209,708 B (205 KB) | ~78% | `SceneArtwork.tsx` 松林区域及晴朗默认场景 |
| 区域插画 | `env_whispering_cliff` | `src/assets/art/environments/env_whispering_cliff.webp` | 1280×720 | WebP | 177,922 B (174 KB) | ~80% | `SceneArtwork.tsx` 低语断崖区域及浓雾默认场景 |
| 区域插画 | `env_ancient_altar` | `src/assets/art/environments/env_ancient_altar.webp` | 1280×720 | WebP | 171,932 B (168 KB) | ~81% | `SceneArtwork.tsx` 古祭坛区域 |
| 区域插画 | `env_mycelium_marsh` | `src/assets/art/environments/env_mycelium_marsh.webp` | 1280×720 | WebP | 220,540 B (215 KB) | ~76% | `SceneArtwork.tsx` 菌湿地区域 |
| 区域插画 | `env_snow_ridge` | `src/assets/art/environments/env_snow_ridge.webp` | 1280×720 | WebP | 169,444 B (165 KB) | ~81% | `SceneArtwork.tsx` 雪脊区域及暴雪默认场景 |
| 区域插画 | `env_stag_glade` | `src/assets/art/environments/env_stag_glade.webp` | 1280×720 | WebP | 219,328 B (214 KB) | ~75% | `SceneArtwork.tsx` 鹿林空地区域 |
| 区域插画 | `env_wilds_core` | `src/assets/art/environments/env_wilds_core.webp` | 1280×720 | WebP | 178,780 B (175 KB) | ~79% | `SceneArtwork.tsx` 荒野核心·守望塔及终局烽火场景 |
| UI 资源 | `parchment_grain` | `src/assets/art/ui/parchment_grain.svg` | 256×256 | SVG | 849 B | 矢量 | 旧纸颗粒与边缘褪色叠加纹理 |
| UI 资源 | `ink_divider` | `src/assets/art/ui/ink_divider.svg` | 480×20 | SVG | 1,120 B | 矢量 | 炭墨与暗金菱扣分隔线 |
| UI 资源 | `wax_seal` | `src/assets/art/ui/wax_seal.svg` | 96×96 | SVG | 842 B | 矢量 | 暗金与暗红罗盘火漆印章 |
| UI 资源 | `button_ornament` | `src/assets/art/ui/button_ornament.svg` | 320×52 | SVG | 541 B | 矢量 | 手绘铁金边框按钮装饰 |
| UI 资源 | `map_pin` | `src/assets/art/ui/map_pin.svg` | 48×48 | SVG | 559 B | 矢量 | 暗红地图标记图钉与小旗 |

## 三、第二批资产明细（可复用物品图标体系 · 12 枚核心图标）

通过 `src/components/ItemIcon.tsx` 与 `resolveItemIconKey(itemId, category)` 接入 `InventoryTab.tsx`（行囊）与 `CraftingTab.tsx`（烹饪、锻造、炼金），统一 3/4 桌面俯角手绘笔触与比例，图片失败或非图标分类自动降级为同尺寸 Lucide 矢量图标：

| 分类 | 资产 ID | 路径 | 尺寸 | 格式 | 体积 | 压缩率 | 复用覆盖范围 |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| 食物 | `icon_food_meat` | `src/assets/art/items/icon_food_meat.webp` | 256×256 | WebP | 16,272 B (15.9 KB) | 98.4% | 生肉、烤肉、野猪肉、麋鹿肉、雪怪肉等肉类补给 |
| 食物 | `icon_food_berry` | `src/assets/art/items/icon_food_berry.webp` | 256×256 | WebP | 9,522 B (9.3 KB) | 98.8% | 各色浆果、未知块茎、永恒果实、甘蔗 |
| 食物 | `icon_food_mushroom` | `src/assets/art/items/icon_food_mushroom.webp` | 256×256 | WebP | 11,508 B (11.2 KB) | 98.6% | 松茸、乳菇、叶绿素精华、烟叶 |
| 材料 | `icon_mat_resin` | `src/assets/art/items/icon_mat_resin.webp` | 256×256 | WebP | 12,846 B (12.5 KB) | 98.5% | 松脂、木炭、坚韧藤蔓、粗韧猪皮、强化涂层 |
| 材料 | `icon_mat_metal` | `src/assets/art/items/icon_mat_metal.webp` | 256×256 | WebP | 10,062 B (9.8 KB) | 98.8% | 磨刀石、秘银锻石、废铁零件、松脂火把、裂纹罗盘 |
| 材料 | `icon_mat_bone` | `src/assets/art/items/icon_mat_bone.webp` | 256×256 | WebP | 9,314 B (9.1 KB) | 98.8% | 寒地兽骨、暗影碎片、护林骨符、剧毒孢子及高阶遗物材料 |
| 药剂 | `icon_potion_tonic` | `src/assets/art/items/icon_potion_tonic.webp` | 256×256 | WebP | 11,152 B (10.9 KB) | 98.7% | 精力药剂、灵泉药剂及通用炼金饮剂 |
| 药剂 | `icon_potion_antidote` | `src/assets/art/items/icon_potion_antidote.webp` | 256×256 | WebP | 10,788 B (10.5 KB) | 98.7% | 草药解毒剂、净化与静林类药水 |
| 药剂 | `icon_potion_bandage` | `src/assets/art/items/icon_potion_bandage.webp` | 256×256 | WebP | 11,976 B (11.7 KB) | 98.6% | 战地绷带与松脂药膏 |
| 武器 | `icon_weapon_dagger` | `src/assets/art/items/icon_weapon_dagger.webp` | 256×256 | WebP | 6,932 B (6.8 KB) | 99.1% | 锈蚀匕首、余烬之刃、猎刃、咒刃、仪式匕首、手术刀、泣血、暗仪刺刀等刃具 |
| 武器 | `icon_weapon_spear` | `src/assets/art/items/icon_weapon_spear.webp` | 256×256 | WebP | 5,904 B (5.8 KB) | 99.2% | 猎骨长矛、骨刺、鹿角战刃、荆鞭、噬魂鞭笞者 |
| 武器 | `icon_weapon_axe` | `src/assets/art/items/icon_weapon_axe.webp` | 256×256 | WebP | 5,594 B (5.5 KB) | 99.2% | 霜铁战斧、朽木棍、骇人骨棒、黑檀木棒、雪王肾结石 |

## 四、第三批资产明细（补齐花卉/法卷/工具图标 + 2 幅统一风格 NPC 肖像）

完成第三批后，游戏内全部物品分类（武器、食物、材料、药剂、花卉、法术卷轴、工具、遗物）与全部 NPC 肖像均已 100% 切换至统一的**古老暗黑奇幻冒险手记** WebP 资产，不再依赖旧版图片：

| 分类 | 资产 ID | 路径 | 尺寸 | 格式 | 体积 | 压缩率 | 用途与复用范围 |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| 花卉 | `icon_flower_wild` | `src/assets/art/items/icon_flower_wild.webp` | 256×256 | WebP | 10,026 B (9.8 KB) | 98.7% | 普通荒野花卉与花语植物 |
| 事件花卉 | `icon_flower_dark` | `src/assets/art/items/icon_flower_dark.webp` | 256×256 | WebP | 15,668 B (15.3 KB) | 98.3% | 事件花卉与暗裔遗种（`darkkin_relic_flower`） |
| 法术卷轴 | `icon_spell_tome` | `src/assets/art/items/icon_spell_tome.webp` | 256×256 | WebP | 11,692 B (11.4 KB) | 98.6% | 全套 20 余种法术书、探索法卷与禁忌秘卷 |
| 工具 | `icon_tool_lantern` | `src/assets/art/items/icon_tool_lantern.webp` | 256×256 | WebP | 10,566 B (10.3 KB) | 98.7% | 松脂火把、裂纹罗盘等探索工具 |
| NPC 肖像 | `npc_erin` | `src/assets/art/npcs/npc_erin.webp` | 512×512 | WebP | 64,380 B (62.9 KB) | 93.4% | 迷失制图师·艾琳（`SceneArtwork.tsx`） |
| NPC 肖像 | `npc_marrow` | `src/assets/art/npcs/npc_marrow.webp` | 512×512 | WebP | 64,774 B (63.3 KB) | 93.2% | 荒野行商·马罗（`SceneArtwork.tsx`） |

## 五、第四批（收官批次）：终局武器专属图标 + 6 种结局卷首插画

| 分类 | 资产 ID | 路径 | 尺寸 | 格式 | 体积 | 压缩率 | 绑定组件与覆盖范围 |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| 终局武器 | `icon_weapon_cursed` | `src/assets/art/items/icon_weapon_cursed.webp` | 256×256 | WebP | 7,984 B (7.8 KB) | 99.0% | `ItemIcon.tsx`（咒刃、泣血、暗仪刺刀） |
| 终局武器 | `icon_weapon_antler` | `src/assets/art/items/icon_weapon_antler.webp` | 256×256 | WebP | 9,664 B (9.4 KB) | 98.8% | `ItemIcon.tsx`（鹿角战刃、噬魂鞭笞者、螳螂神双刃） |
| 终局武器 | `icon_weapon_life` | `src/assets/art/items/icon_weapon_life.webp` | 256×256 | WebP | 7,690 B (7.5 KB) | 99.1% | `ItemIcon.tsx`（生命圣刃、余烬之刃） |
| 结局插画 | `ending_escape` | `src/assets/art/endings/ending_escape.webp` | 1280×720 | WebP | 129,068 B (126.0 KB) | 84.3% | `EndChronicleCard.tsx`（烽火生还 · `VICTORY_ESCAPE`） |
| 结局插画 | `ending_covenant` | `src/assets/art/endings/ending_covenant.webp` | 1280×720 | WebP | 139,916 B (136.6 KB) | 83.5% | `EndChronicleCard.tsx`（永夜契约 · `VICTORY_COVENANT`） |
| 结局插画 | `ending_dawn_warden` | `src/assets/art/endings/ending_dawn_warden.webp` | 1280×720 | WebP | 139,800 B (136.5 KB) | 83.6% | `EndChronicleCard.tsx`（破晓守望 · `VICTORY_DAWN_WARDEN`） |
| 结局插画 | `ending_verdant_cycle` | `src/assets/art/endings/ending_verdant_cycle.webp` | 1280×720 | WebP | 192,788 B (188.3 KB) | 80.3% | `EndChronicleCard.tsx`（翠影循环 · `VICTORY_VERDANT_CYCLE`） |
| 结局插画 | `ending_abyssal_sovereign` | `src/assets/art/endings/ending_abyssal_sovereign.webp` | 1280×720 | WebP | 146,246 B (142.8 KB) | 82.9% | `EndChronicleCard.tsx`（深渊王座 · `VICTORY_ABYSSAL_SOVEREIGN`） |
| 结局插画 | `ending_ashen_loner` | `src/assets/art/endings/ending_ashen_loner.webp` | 1280×720 | WebP | 151,998 B (148.4 KB) | 82.6% | `EndChronicleCard.tsx`（灰烬孤行 · `VICTORY_ASHEN_LONER`） |

> **全量收官总计**：世界地图（1）+ 区域环境（7）+ UI 矢量件（5）+ 物品图标（19）+ NPC 肖像（2）+ 6 种结局插画（6）= **40 件原创统一风格资产，文件总量 2.77 MiB**。

## 六、14 节点与 7 张区域插画映射关系

现有 `src/game/data/map.ts` 的 14 个节点坐标（`xPercent`, `yPercent`）与全部连接关系保持 100% 不变：

| 区域插画键 (`RegionArtKey`) | 覆盖节点 ID（共 14 个） |
| :--- | :--- |
| `pine_forest`（松林） | `camp_edge`（余烬营地）、`pine_trail`（霜松猎径）、`hunter_cabin`（废弃猎屋） |
| `whispering_cliff`（低语断崖） | `whisper_rift`（低语断崖）、`mist_hollow`（迷雾洼地） |
| `ancient_altar`（古祭坛） | `old_altar`（古祭坛废墟）、`bone_cairn`（白骨界碑）、`dark_cloister`（暗裔回廊） |
| `mycelium_marsh`（菌湿地） | `fungal_bog`（菌毯湿地） |
| `snow_ridge`（雪脊） | `howling_ridge`（嚎风雪脊）、`blizzard_pass`（雪暴隘口）、`frost_gorge`（霜蚀裂谷） |
| `stag_glade`（鹿林空地） | `elk_glade`（巨鹿圣林） |
| `wilds_core`（荒野核心） | `wilds_core`（荒野核心·守望塔） |
