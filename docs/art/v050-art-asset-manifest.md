# Whispering Wilds V0.5.0 美术资产清单（第一批）

- **开发分支**：`feat/v050-art-assets`（基于 V0.5.0 UI 缺陷修复基线 `a9615c0`，未修改 `main`）
- **视觉基准**：**古老暗黑奇幻冒险手记**（半写实手绘插画，低饱和度；主色调为墨黑 `#151310`、炭灰 `#2b2723`、雾白 `#d8d2c7`、旧纸米黄 `#e4d8bf`，辅以少量暖黄灯光 `#d4a259` 与暗红 `#8c322a` 点缀；远景柔化、薄雾纵深、旧纸颗粒与褪色纹理；禁止大面积墨绿/青绿、禁止 3D 建模、禁止传统国画山水卷轴构图）
- **资源许可**：全部为本项目原创生成资产（Original — Whispering Wilds Project），无第三方版权风险
- **前端集成原则**：全部由前端动态加载（`src/assets/art/manifest.ts` 统一注册），支持 `decoding="async"` 与非首屏 `loading="lazy"`；图片加载失败时自动降级为 SVG 地形/图标与完整双语文字，严禁将概念图作为整页背景

## 一、目录结构

```text
src/assets/art/
├── manifest.ts                     # 类型化资产注册表与 14 节点 -> 7 区域映射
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
└── items/
    └── README.md                   # 第二批物品图标体系规格（256x256 WebP）
```

## 二、第一批资产明细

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

> **总体积**：8 张核心位图插画经 WebP (`quality=82, method=6`, Lanczos 重采样) 压缩后合计 **1.63 MB**（单张 165–320 KB），5 个 UI 矢量件合计 **3.9 KB**。

## 三、14 节点与 7 张区域插画映射关系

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

## 四、后续批次计划（第二批：物品图标）

待第一批世界地图与 7 张区域插画完成本地浏览器截图验收后，立即启动第二批物品图标生成（放置于 `src/assets/art/items/`），优先覆盖：
1. 基础食物与干粮
2. 采集与锻造材料
3. 药剂与涂层
4. 武器与核心装备
