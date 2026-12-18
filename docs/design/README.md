# Whispering Wilds 设计文档索引

本目录归档 Whispering Wilds 的核心玩法设计原稿、平衡基准与版本规格。所有文档须区分**已批准规格**、**历史提案**与**未解封冻结项**；实际工程实现状态以源码与 [`docs/PROJECT_STATUS.md`](../PROJECT_STATUS.md) 为准。

## 设计文档目录

| 文档 | 适用版本 | 状态 | 核心内容 |
| --- | --- | --- | --- |
| [v040-survival-crafting-spec.md](v040-survival-crafting-spec.md) | V0.4.0 | **已批准（Rev 2 终审定稿）** | 生存物资、材料注册表（+10）、药水注册表（14 药水 + 1 绷带）、统一制作系统（25 配方）、掉落与经济不变量、引擎接口及存档兼容方案 |
| [v022-balance-baseline.md](v022-balance-baseline.md) | V0.2.2 | 历史基准（部分已进入代码） | 五维开局基准、荒野呼唤五档缩放、物理战斗与法术基准、49 件既有物品价格表与 Batch 2 待平衡槽位 |
| [random-events-v021-revision.md](random-events-v021-revision.md) | V0.2.1 | 修订规范（含 BLOCKER） | E01–E22 修订约束、法术权限核查与 `BLOCKER D` 物品/合成链未定清单 |
| [random-events-design.md](random-events-design.md) | V0.2.x | 历史原稿（含未接入提案） | 原始 22 个随机事件（E01–E22）及五条暗线叙事设计原稿 |

## V0.4.0 Rev 2 最终裁定摘要（2026-12-18）

项目负责人已正式批准 [`v040-survival-crafting-spec.md`](v040-survival-crafting-spec.md)（Rev 2），关键裁定如下：

1. **配方总数与经济不变量**：统一制作系统共 **25 个配方**（烹饪 3 + 锻造整备 8 + 炼金 14），全部 25 个配方均须通过自动化套利不变量测试（成品卖价严格低于原料最低买价合计）。
2. **纯文字战斗与药水限次**：保持纯文字回合制战斗；战斗中**每回合最多使用 1 瓶药水**（含全部 `medicine` 物品），使用药水**不消耗战斗回合**。
3. **同类增益与血犬吸血上限**：同类药水增益不叠加倍率、不累加时长（未满时长按标准时长刷新，满时长拦截空耗）；**血犬血清吸血效果每战斗回合最多触发 1 次**，不因多段或群体攻击重复回血。
4. **强化涂层规则**：已有有效涂层（`coatingCombatsLeft > 0`）时禁止重复涂抹；涂抹须原位保留武器实例 ID、强化等级、使用次数及装备绑定。
5. **三类计时域与唯一战斗终局收敛**：严格区分 `exploration_action`、`combat_round`、`combat_encounter` 三套互斥计时域；胜利与撤退在唯一收敛点各扣减一次 `combat_encounter` 与已用涂层场次，死亡立即截断并原样冻结遗体武器涂层。
6. **旧档初始化与战斗清理**：旧战斗存档缺失 `medicineUsedThisRound`、`bloodhoundHealTriggeredThisRound`、`usedCoatedWeaponThisCombat` 时读档初始化为 `false`；任何战斗终局路径均清空 `state.combat = null` 完整释放回合级字段。
7. **巨鹿与巨鹿角（方案 A）**：巨鹿维持唯一 NPC（`isUnique: true`），**不允许跨周目重生**；首次击败保底掉落 1 件 `giant_elk_antler`；35% 后续概率掉落仅作为未来非唯一巨兽的扩展规则，不在 V0.4.0 实现。
8. **隔离与冻结边界**：继续冻结终局材料（`BLOCKER D` 未定条目），不擅自解除 `item:unregistered` 以外的任何 `pendingFeatureTag` 隔离项。
