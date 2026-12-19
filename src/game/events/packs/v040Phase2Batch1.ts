import type { GameEvent } from '../../types.ts';

/**
 * V0.4.0 Phase 2 Batch 1 自然遭遇与获取/学习事件包（11 个）
 * - 4 个新敌人自然遭遇：鸟群（松径 0）、骷髅剑士（遗迹 10）、血犬（裂谷 25）、荆棘丛（松径 10）
 * - 3 个新武器自然获取：骨刺（兽骨交换）、猎刃（猎屋试炼）、荆鞭（藤蔓交换）；朽木棍由林缘首次调查候选提供
 * - 4 个新法术自然学习（含法卷获取途径）：乏力（林间医师）、强力（猎屋）、屏障（霜裔斥候）、爆炎（古祭坛）
 *
 * 严格约束：
 * - 不触碰 camp_edge 与 wilds_core；不解除任何既有 27 项隔离；不触碰终局冻结内容；
 * - 每个事件均具备零成本/低成本安全离开或规避收束选项，无套利循环。
 */
export const V040_PHASE2_BATCH1_EVENTS: GameEvent[] = [
  // ===== 1. 鸟群遭遇（松径 0） =====
  {
    id: 'p2_cmb_bird_flock_pine',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '松枝俯冲的饥饿鸟群', en: 'Swooping Pine Bird Flock' },
    description: {
      zh: '霜松枯枝间骤然响起尖厉鸦鸣，一群羽翼沾雪的寒鸦与林雀贴着雪面俯冲而来，直扑你腰间的干粮袋。',
      en: 'Sharp cries split the pine boughs as a starving flock of frost-crows and finches dives straight for your rations.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'hunt'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail'],
      minWildsCall: 0,
    },
    choices: [
      {
        id: 'p2_bird_flock_fight',
        label: { zh: '迎击俯冲的鸟群', en: 'Fight the swooping bird flock' },
        hint: { zh: '消耗 3 体力 · 进入战斗（鸟群首次反击会额外夺食 -3 饱食）', en: '-3 Stamina · Combat (first counter snatches -3 Satiety)' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '漫天黑羽扑面压下，你挥臂护住干粮迎战鸟群！',
            en: 'Feathers whirl across the snow as you brace to fight off the flock!',
          },
          startCombatEnemyId: 'bird_flock',
        },
      },
      {
        id: 'p2_bird_flock_scatter_berry',
        label: { zh: '【规避】撒出 1 份红浆果引开鸟群', en: '[Evade] Toss 1 Red Berry to scatter the flock' },
        hint: { zh: '消耗红浆果×1 · 免除战斗', en: 'Costs 1 Red Berry · Avoid combat' },
        condition: { requiredItemsAny: ['red_berry'] },
        effect: {
          narrative: {
            zh: '鸟群尖叫着扑向雪地里滚落的[[红浆果]]，你趁机护住行囊快步通过松径。',
            en: 'The flock descends upon the [[Red Berry]] in the drifts while you slip past safely.',
          },
          removeItems: ['red_berry'],
        },
      },
      {
        id: 'p2_bird_flock_torch',
        label: { zh: '【规避】挥动火源驱散寒鸦', en: '[Evade] Swing firelight to drive them off' },
        hint: { zh: '消耗火源 1 耐久 · 免除战斗', en: 'Costs 1 Fire Dur · Avoid combat' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '火星与浓烟惊散了低飞的寒鸦，鸟群盘旋片刻后飞回林梢。',
            en: 'Sparks and resin smoke scatter the diving birds back into the canopy.',
          },
          consumeFireDurability: 1,
        },
      },
      {
        id: 'p2_bird_flock_evade_run',
        label: { zh: '抱紧背包疾步冲出林荫', en: 'Shield your pack and sprint clear' },
        hint: { zh: '免战脱离，损失 2 点饱食', en: 'Avoid combat, lose 2 Satiety' },
        effect: {
          narrative: {
            zh: '你低头护住面门冲过枯松林，袋角仍被啄漏了少许碎干粮。',
            en: 'You sprint clear under cover of your hood, losing a handful of crumbs to their beaks.',
          },
          satietyDelta: -2,
        },
      },
    ],
  },

  // ===== 2. 骷髅剑士遭遇（遗迹 10） =====
  {
    id: 'p2_cmb_skeleton_swordsman_ruins',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '残碑巡行的骷髅剑士', en: 'Ruin-Patrolling Skeleton Swordsman' },
    description: {
      zh: '断墙阴影里响起骨骼摩擦与铁鞘拖地的脆响。一具披挂锈甲的骷髅剑士举起残盾横在通道正中，空洞眼眶朝你缓缓转来。',
      en: 'Dry bone scrapes against rusted steel in the ruins. A Skeleton Swordsman raises a battered shield across the path and turns hollow sockets toward you.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar'],
      minWildsCall: 10,
    },
    choices: [
      {
        id: 'p2_skeleton_fight',
        label: { zh: '正面迎战骷髅剑士', en: 'Engage the Skeleton Swordsman' },
        hint: { zh: '消耗 3 体力 · 进入战斗（首击普攻减伤 3，法术与骨刺可绕过）', en: '-3 Stamina · Combat (first physical hit -3 DMG; spells & Bone Spike bypass)' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '骷髅剑士发出沉闷骨鸣，挺盾踏步迎面斩来！',
            en: 'With a dry rattle, the Skeleton Swordsman advances behind its shield!',
          },
          startCombatEnemyId: 'skeleton_swordsman',
        },
      },
      {
        id: 'p2_skeleton_bone_spike_ambush',
        label: { zh: '【骨刺】借石柱掩护先手刺击盾隙', en: '[Bone Spike] Strike first through the shield gap' },
        hint: { zh: '持有骨刺 · 0 体力开战，无视骷髅首击减伤', en: 'Requires Bone Spike · 0 Stamina entry, ignores first-hit guard' },
        condition: { requiredItemsAny: ['bone_spike'] },
        effect: {
          narrative: {
            zh: '你握紧细长的[[骨刺]]贴墙闪出，直指残盾缝隙抢占先手！',
            en: 'Gripping your [[Bone Spike]], you dart from the pillar straight for the gap in its guard!',
          },
          startCombatEnemyId: 'skeleton_swordsman',
        },
      },
      {
        id: 'p2_skeleton_detour',
        label: { zh: '屏息绕过残垣离开', en: 'Hold your breath and slip around the rubble' },
        hint: { zh: '免战脱离，理智 -2', en: 'Avoid combat, -2 Sanity' },
        effect: {
          narrative: {
            zh: '你趁着巡行间隙贴着冰冷断壁退开，背后骨甲拖地的声响久久不散。',
            en: 'You edge past behind broken masonry as the scraping of bone armor lingers behind you.',
          },
          sanityDelta: -2,
        },
      },
    ],
  },

  // ===== 3. 血犬遭遇（裂谷 25） =====
  {
    id: 'p2_cmb_bloodhound_gorge',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '霜蚀裂谷的赤瞳血犬', en: 'Crimson-Eyed Gorge Bloodhound' },
    description: {
      zh: '冰崖转角弥漫起浓烈血腥味，一头肋骨外凸、双目赤红的巨型血犬伏在雪坡上低吼，涎水顺着锯齿獠牙滴落冻土。',
      en: 'A metallic stench rolls down the ice canyon. A hulking Bloodhound with crimson eyes crouches on the slope, drooling over jagged fangs.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['combat', 'blizzard'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge'],
      minWildsCall: 25,
    },
    choices: [
      {
        id: 'p2_bloodhound_fight',
        label: { zh: '拔械迎战裂谷血犬', en: 'Stand and fight the Bloodhound' },
        hint: { zh: '消耗 4 体力 · 精英战斗（第二次反击施加流血）', en: '-4 Stamina · Elite combat (2nd counter inflicts Bleeding)' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '血犬暴起扑来，冰屑在利爪下四溅！',
            en: 'The Bloodhound lunges across the frost in a blur of fangs!',
          },
          startCombatEnemyId: 'bloodhound',
        },
      },
      {
        id: 'p2_bloodhound_lure_meat',
        label: { zh: '【规避】抛出 1 块生肉拖延血犬', en: '[Evade] Toss 1 Raw Meat to distract it' },
        hint: { zh: '消耗生肉×1 · 免除战斗', en: 'Costs 1 Raw Meat · Avoid combat' },
        condition: { requiredItemsAny: ['raw_meat'] },
        effect: {
          narrative: {
            zh: '血犬狂暴扑向雪坑里的[[生肉]]大快朵颐，你借机紧贴崖壁脱身。',
            en: 'The Bloodhound tears into the [[Raw Meat]] while you edge safely down the canyon.',
          },
          removeItems: ['raw_meat'],
        },
      },
      {
        id: 'p2_bloodhound_retreat_ledge',
        label: { zh: '退入窄冰缝避开血犬视线', en: 'Squeeze into an ice crevice to evade it' },
        hint: { zh: '免战脱离，体力 -5', en: 'Avoid combat, -5 Stamina' },
        effect: {
          narrative: {
            zh: '你在冰缝中屏息良久，直到血犬躁动的喘息远去才重新上路。',
            en: 'You press deep into a frozen fissure until the hound’s snarl fades down the gorge.',
          },
          staminaDelta: -5,
        },
      },
    ],
  },

  // ===== 4. 荆棘丛遭遇（松径 10） =====
  {
    id: 'p2_cmb_thorn_bush_pine',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '盘踞松径的活体荆棘丛', en: 'Creeping Pine-Trail Thorn Bush' },
    description: {
      zh: '原本畅通的林道被一团泛着暗紫油光的活体荆棘丛彻底封死，布满倒钩的藤枝正像呼吸般微微张合。',
      en: 'A writhing wall of dark-violet Thorn Bush chokes the pine trail, its barbed tendrils flexing in the cold wind.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'forage'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail'],
      minWildsCall: 10,
    },
    choices: [
      {
        id: 'p2_thorn_bush_fight',
        label: { zh: '强行斩开荆棘丛', en: 'Hack through the Thorn Bush' },
        hint: { zh: '消耗 3 体力 · 精英战斗（近战命中反伤 1，致死与荆鞭可免反伤）', en: '-3 Stamina · Elite combat (1 thorns DMG per non-lethal melee hit; Thorn Whip immune)' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '藤蔓猛然竖起密密麻麻的毒刺朝你卷来！',
            en: 'Barbed tendrils lash outward as you strike the living thicket!',
          },
          startCombatEnemyId: 'thorn_bush',
        },
      },
      {
        id: 'p2_thorn_bush_whip_clear',
        label: { zh: '【荆鞭】远程抽断主藤顺手采藤', en: '[Thorn Whip] Snap the main stem from reach' },
        hint: { zh: '持有荆鞭 · 消耗 4 体力免战并获坚韧藤蔓×1', en: 'Requires Thorn Whip · -4 Stamina, avoid combat & gain 1 Tough Vine' },
        staminaCost: 4,
        condition: { requiredItemsAny: ['thorn_whip'] },
        effect: {
          narrative: {
            zh: '你挥动[[荆鞭]]在安全距离精准抽断荆棘主茎，顺利挑回一束[[坚韧藤蔓]]。',
            en: 'Cracking your [[Thorn Whip]] from outside reach, you sever the core stem and collect a [[Tough Vine]].',
          },
          addItems: ['tough_vine'],
        },
      },
      {
        id: 'p2_thorn_bush_burn',
        label: { zh: '【规避】以火源烤退毒刺通道', en: '[Evade] Scorch a narrow path with fire' },
        hint: { zh: '消耗火源 1 耐久 · 免除战斗', en: 'Costs 1 Fire Dur · Avoid combat' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '烈焰逼得活体藤蔓嘶嘶蜷缩退开，你趁着焦烟穿过松径。',
            en: 'Flames force the hissing vines to recoil, opening a safe passage.',
          },
          consumeFireDurability: 1,
        },
      },
      {
        id: 'p2_thorn_bush_detour',
        label: { zh: '翻越雪坡绕开棘丛', en: 'Climb the snowy bank to detour around' },
        hint: { zh: '免战脱离，体力 -4', en: 'Avoid combat, -4 Stamina' },
        effect: {
          narrative: {
            zh: '你深一脚浅一脚地绕过荆棘坡，未沾染半分毒刺。',
            en: 'You trudge along the upper drift, giving the barbed thicket a wide berth.',
          },
          staminaDelta: -4,
        },
      },
    ],
  },

  // ===== 5. 骨刺获取（兽骨事件交换） =====
  {
    id: 'p2_trade_bone_spike_exchange',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '拾骨老匠的磨骨火堆', en: 'Bone-Carver’s Grinding Hearth' },
    description: {
      zh: '石堆背风处蹲着一名裹满兽皮的老骨匠，正拿粗糙砂石把兽骨磨成细长的穿刺锐器。他扫了一眼你的行囊：「带够两块好兽骨，我就替你换一支能扎穿骷髅残盾的骨刺。」',
      en: 'A fur-wrapped bone carver grinds beast ribs into slender spikes beside a windbreak. "Bring two solid bones and I’ll trade you a Bone Spike that slips straight past a skeleton’s shield."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'forest'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'pine_trail'],
    },
    choices: [
      {
        id: 'p2_exchange_bone_spike',
        label: { zh: '以 2 份「寒地兽骨」交换武器【骨刺】', en: 'Trade 2 Frostland Bones for [Bone Spike]' },
        hint: { zh: '消耗寒地兽骨×2、体力 4 · 获得骨刺（+3 攻 / 9 耐久 / 无视骷髅首击减伤）', en: 'Costs 2 Frostland Bone & 4 Stamina · Gain Bone Spike (+3 ATK, 9 Dur, pierces skeleton guard)' },
        staminaCost: 4,
        condition: {
          requiredItemsAll: [{ itemId: 'bone_material', quantity: 2 }],
        },
        effect: {
          narrative: {
            zh: '老骨匠接过两块[[寒地兽骨]]仔细挑拣，将一支打磨得寒光森森的[[骨刺]]交到你手中。',
            en: 'Inspecting your two [[Frostland Bone]] pieces, the carver hands over a razor-tipped [[Bone Spike]].',
          },
          removeItemsExact: [{ itemId: 'bone_material', quantity: 2 }],
          addItems: ['bone_spike'],
        },
      },
      {
        id: 'p2_bone_spike_leave',
        label: { zh: '记住这处磨骨火堆，暂且离开', en: 'Note the hearth and move on' },
        effect: {
          narrative: {
            zh: '老骨匠继续低头摩挲骨片，任你转身融入雾中。',
            en: 'The carver resumes his grinding as you step back onto the trail.',
          },
        },
      },
    ],
  },

  // ===== 6. 猎刃获取（猎屋试炼） =====
  {
    id: 'p2_trial_hunter_cabin_blade',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '废弃猎屋的斩桩试炼', en: 'Abandoned Lodge Cleaving Trial' },
    description: {
      zh: '猎屋梁下悬着一把厚背弯刃，柱上刻着老猎手留下的试炼规矩：「连斩三记重劈不偏寸毫，或献上荒原猎获以证胆识，此刃便归有能者。」',
      en: 'A heavy curved hunting blade hangs beneath the lodge beams above a carved challenge: prove your strike through the timber trial or offer beast trophies to claim it.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['shelter', 'hunt'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin'],
    },
    choices: [
      {
        id: 'p2_trial_hunter_blade_gold',
        label: { zh: '押上 18 金币并完成重劈木桩试炼', en: 'Stake 18 Gold and complete the timber trial' },
        hint: { zh: '消耗 18 金币、14 体力 · 获得猎刃（+5 攻 / 15 耐久 / 第3击重斩+5）', en: 'Costs 18 Gold & 14 Stamina · Gain Hunter Blade (+5 ATK, 15 Dur, 3rd hit +5)' },
        goldCost: 18,
        staminaCost: 14,
        effect: {
          narrative: {
            zh: '你在寒风中稳住下盘，第三记斜劈悍然将硬松木桩一分为二！守屋老猎手颔首收下试炼押金，将[[猎刃]]解下赠予你。',
            en: 'On your third heavy cleave the seasoned pine post splits cleanly in two. You claim the [[Hunter Blade]] as your earned weapon.',
          },
          addItems: ['hunter_blade'],
        },
      },
      {
        id: 'p2_trial_hunter_blade_trophy',
        label: { zh: '献上「粗韧猪皮 + 寒地兽骨」通过猎人考核', en: 'Present Boar Hide + Frostland Bone to pass the trial' },
        hint: { zh: '消耗粗韧猪皮×1、寒地兽骨×1、10 体力 · 获得猎刃', en: 'Costs 1 Boar Hide, 1 Frostland Bone & 10 Stamina · Gain Hunter Blade' },
        staminaCost: 10,
        condition: {
          requiredItemsAll: [
            { itemId: 'boar_hide', quantity: 1 },
            { itemId: 'bone_material', quantity: 1 },
          ],
        },
        effect: {
          narrative: {
            zh: '你将狩猎所得的[[粗韧猪皮]]与[[寒地兽骨]]摆上木案，又按规矩完成三记空劈演武，取下了悬梁上的[[猎刃]]。',
            en: 'Laying down [[Boar Hide]] and [[Frostland Bone]] as proof of your hunt, you complete the cadence and claim the [[Hunter Blade]].',
          },
          removeItemsExact: [
            { itemId: 'boar_hide', quantity: 1 },
            { itemId: 'bone_material', quantity: 1 },
          ],
          addItems: ['hunter_blade'],
        },
      },
      {
        id: 'p2_trial_hunter_blade_leave',
        label: { zh: '暂不参与试炼，离开猎屋', en: 'Skip the trial for now' },
        effect: {
          narrative: {
            zh: '你端详片刻悬在梁上的猎刃，保存体力转身离开了木屋。',
            en: 'You study the blade briefly, save your strength, and step back into the snow.',
          },
        },
      },
    ],
  },

  // ===== 7. 荆鞭获取（藤蔓事件交换） =====
  {
    id: 'p2_trade_thorn_whip_exchange',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '编藤守林人的倒刺长鞭', en: 'Vine-Weaver’s Barbed Whip' },
    description: {
      zh: '一名戴着厚皮手套的林地匠人正用松脂浸润暗绿色藤条。他扬起手中成形的长鞭：「松径里的荆棘丛扎手得很，拿两束坚韧藤蔓和一团松脂来，就能换一把隔刺抽敌的荆鞭。」',
      en: 'A gloved woodsman coats dark-green creepers in amber resin. "Bring two Tough Vines and a lump of Pine Resin, and I’ll braid you a Thorn Whip that ignores bramble barbs."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'fungal_bog', 'elk_glade'],
    },
    choices: [
      {
        id: 'p2_exchange_thorn_whip',
        label: { zh: '以「坚韧藤蔓×2 + 松脂×1」交换武器【荆鞭】', en: 'Trade 2 Tough Vines + 1 Pine Resin for [Thorn Whip]' },
        hint: { zh: '消耗坚韧藤蔓×2、松脂×1、体力 6 · 获得荆鞭（+4 攻 / 14 耐久 / 免荆棘丛反伤）', en: 'Costs 2 Tough Vine, 1 Pine Resin & 6 Stamina · Gain Thorn Whip (+4 ATK, 14 Dur, thorns immune)' },
        staminaCost: 6,
        condition: {
          requiredItemsAll: [
            { itemId: 'tough_vine', quantity: 2 },
            { itemId: 'pine_resin', quantity: 1 },
          ],
        },
        effect: {
          narrative: {
            zh: '守林人接过[[坚韧藤蔓]]与[[松脂]]，利落缠紧手柄递给你一柄韧劲十足的[[荆鞭]]。',
            en: 'Binding your [[Tough Vine]] and [[Pine Resin]] into a taut grip, the woodsman hands over a supple [[Thorn Whip]].',
          },
          removeItemsExact: [
            { itemId: 'tough_vine', quantity: 2 },
            { itemId: 'pine_resin', quantity: 1 },
          ],
          addItems: ['thorn_whip'],
        },
      },
      {
        id: 'p2_thorn_whip_leave',
        label: { zh: '谢过提醒，继续赶路', en: 'Thank them and continue on' },
        effect: {
          narrative: {
            zh: '你记下了编藤匠人的话，收拾行囊继续向林深处走去。',
            en: 'You note the recipe and press further along the frosted trail.',
          },
        },
      },
    ],
  },

  // ===== 8. 乏力法术学习（林间医师） =====
  {
    id: 'p2_spell_lin_weaken',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '林间医师的衰弱术手记', en: 'Wilds Physician’s Weaken Notes' },
    description: {
      zh: '荒原医师林在树影下摊开一卷标满经络与毒理的草稿，轻声说道：「若遇上力大无穷的野兽，硬拼不如先震散它的劲道——这是我整理的「乏力」术式。」',
      en: 'Physician Lin spreads anatomical sketches beneath the pines. "Against brute beasts, sap their momentum first—I’ve refined a Weaken spell you can learn."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['fog', 'shelter', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'hunter_cabin', 'fungal_bog'],
      forbidSlainUniqueNpcIds: ['lin'],
    },
    choices: [
      {
        id: 'p2_learn_weaken_direct',
        label: { zh: '请林当场指点，习得法术【乏力】', en: 'Study with Lin to learn [Weaken]' },
        hint: { zh: '消耗 12 金币、8 体力 · 习得「乏力」（6 法力 / 6 伤 + 下 2 次反击 -3）', en: 'Costs 12 Gold & 8 Stamina · Learn [Weaken] (6 MP / 6 DMG + next 2 counters -3)' },
        goldCost: 12,
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '在林的耐心拆解下，你掌握了震荡关节与肌理的法门，正式习得法术【乏力】！',
            en: 'Under Lin’s careful guidance, you master the nerve-sapping incantation and learn [Weaken]!',
          },
          unlockSpell: 'weaken',
        },
      },
      {
        id: 'p2_buy_tome_weaken',
        label: { zh: '以 16 金币购下【乏力法卷】随身研读', en: 'Purchase [Weaken Tome] for 16 Gold' },
        hint: { zh: '消耗 16 金币 · 获得乏力法卷（已掌握时使用不消耗重复卷轴）', en: 'Costs 16 Gold · Gain Weaken Tome (duplicate scroll is not consumed once learned)' },
        goldCost: 16,
        effect: {
          narrative: {
            zh: '林将装订妥当的[[乏力法卷]]递给你，嘱咐你在危急时刻善用。',
            en: 'Lin hands you a neatly bound [[Weaken Tome]] for study on the road.',
          },
          addItems: ['tome_weaken'],
        },
      },
      {
        id: 'p2_spell_weaken_leave',
        label: { zh: '向林道别后离开', en: 'Bid Lin farewell and leave' },
        effect: {
          narrative: {
            zh: '林收拢药箱向你点头致意，各自隐入薄雾。',
            en: 'Lin packs her notes with a quiet nod as you part ways.',
          },
        },
      },
    ],
  },

  // ===== 9. 强力法术学习（猎屋） =====
  {
    id: 'p2_spell_cabin_empower',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '猎屋火塘旁的蓄力战诀', en: 'Lodge Hearthstone Empower Inscription' },
    description: {
      zh: '废弃猎屋火塘边的石壁上刻着一首古旧猎手蓄力咒文，字迹被松烟熏得发亮——据说默诵之后能让接下来三次挥斩势若千钧。',
      en: 'Soot-darkened runes beside the lodge hearth detail an old hunter’s battle chant that charges the next three physical blows with crushing force.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['shelter', 'hunt'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin'],
    },
    choices: [
      {
        id: 'p2_learn_empower_direct',
        label: { zh: '演练刻纹法诀，当场习得【强力】', en: 'Drill the hearth runes to learn [Empower]' },
        hint: { zh: '消耗 10 金币（香火/炭墨）、10 体力 · 习得「强力」（7 法力 / -1 理智 / 下 3 次普攻 +5）', en: 'Costs 10 Gold & 10 Stamina · Learn [Empower] (7 MP, -1 Sanity, next 3 strikes +5)' },
        goldCost: 10,
        staminaCost: 10,
        effect: {
          narrative: {
            zh: '你按壁上吐纳之法凝神蓄劲，指节与兵刃隐隐共鸣——你已习得法术【强力】！',
            en: 'Matching your breath to the carved cadence, you feel force coil along your arms—[Empower] learned!',
          },
          unlockSpell: 'empower',
        },
      },
      {
        id: 'p2_copy_tome_empower',
        label: { zh: '拓印一份【强力法卷】带走', en: 'Transcribe a [Empower Tome] to carry' },
        hint: { zh: '消耗 14 金币、12 体力 · 获得强力法卷', en: 'Costs 14 Gold & 12 Stamina · Gain Empower Tome' },
        goldCost: 14,
        staminaCost: 12,
        effect: {
          narrative: {
            zh: '你用炭条将整段战诀完整拓上羊皮纸，收好这卷[[强力法卷]]。',
            en: 'You carefully rub the runes onto parchment and stow the [[Empower Tome]].',
          },
          addItems: ['tome_empower'],
        },
      },
      {
        id: 'p2_spell_empower_leave',
        label: { zh: '离开火塘继续行程', en: 'Leave the hearthstone behind' },
        effect: {
          narrative: {
            zh: '你拍去衣角灰尘，推开吱呀作响的木门走回雪地。',
            en: 'Brushing ash from your sleeves, you step back into the snow.',
          },
        },
      },
    ],
  },

  // ===== 10. 屏障法术学习（霜裔斥候） =====
  {
    id: 'p2_spell_frost_scout_barrier',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '霜裔斥候的寒冰护障课', en: 'Frostborn Scout’s Barrier Lesson' },
    description: {
      zh: '背风冰岩后一名巡逻的霜裔斥候正以指尖凝出半透明寒冰气壁，硬生生弹开飞雪碎冰。见你并无针对霜裔的杀意，他低声开口：「裂谷与雪脊的反击可不留情，想学这招护身屏障吗？」',
      en: 'A patrolling Frostborn scout weaves a translucent frost ward that turns away flying sleet. Seeing no Frostborn blood on your hands, he asks: "Want to learn how to hold a Barrier in the gorge?"',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['frostborn', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'blizzard_pass'],
      forbidKillingAuraRace: 'frostborn',
    },
    choices: [
      {
        id: 'p2_learn_barrier_direct',
        label: { zh: '付酬请教斥候，当场习得【屏障】', en: 'Pay the scout to learn [Barrier]' },
        hint: { zh: '消耗 14 金币、6 体力 · 习得「屏障」（8 法力 / 累计抵挡 12 点反击伤害，最低 1 伤）', en: 'Costs 14 Gold & 6 Stamina · Learn [Barrier] (8 MP / absorbs up to 12 counter DMG, min 1)' },
        goldCost: 14,
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '霜裔斥候演示了三遍霜气凝壁的诀窍，冰蓝微光在你身前稳稳成形——习得法术【屏障】！',
            en: 'Following the scout’s crisp hand signs, a pale frost shield snaps into place—[Barrier] learned!',
          },
          unlockSpell: 'barrier',
        },
      },
      {
        id: 'p2_buy_tome_barrier',
        label: { zh: '以 18 金币换取【屏障法卷】', en: 'Acquire [Barrier Tome] for 18 Gold' },
        hint: { zh: '消耗 18 金币 · 获得屏障法卷', en: 'Costs 18 Gold · Gain Barrier Tome' },
        goldCost: 18,
        effect: {
          narrative: {
            zh: '斥候收下路资，从护甲夹层取出一卷刻满冰纹的[[屏障法卷]]递给你。',
            en: 'The scout pockets the coin and hands over a frost-etched [[Barrier Tome]].',
          },
          addItems: ['tome_barrier'],
        },
      },
      {
        id: 'p2_spell_barrier_leave',
        label: { zh: '抱拳致意后离开', en: 'Salute and move on' },
        effect: {
          narrative: {
            zh: '霜裔斥候微一点头，转身重新隐入漫天风雪。',
            en: 'The scout nods once and disappears back into the driving snow.',
          },
        },
      },
    ],
  },

  // ===== 11. 爆炎法术学习（古祭坛） =====
  {
    id: 'p2_spell_altar_fireblast',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '古祭坛余烬碑的爆炎秘纹', en: 'Sunken Altar Fireblast Stele' },
    description: {
      zh: '古祭坛断裂的石碑深处仍残留着灼热焦痕，古老炎纹在风雪中隐约明灭。只需一点火引或付出心神，便能窥见焚尽巨木的烈焰术式。',
      en: 'Scorched glyphs still smolder deep inside a cracked stele at the sunken altar, offering a glimpse of an explosive fire incantation.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar'],
      minWildsCall: 20,
    },
    choices: [
      {
        id: 'p2_learn_fireblast_direct',
        label: { zh: '以火源引燃碑纹，领悟法术【爆炎】', en: 'Kindle the stele to learn [Fireblast]' },
        hint: { zh: '消耗火源 1 耐久、10 体力、理智 -6 · 习得「爆炎」（12 法力 / -3 理智 / 20 火伤）', en: 'Costs 1 Fire Dur, 10 Stamina, -6 Sanity · Learn [Fireblast] (12 MP, -3 Sanity, 20 fire DMG)' },
        staminaCost: 10,
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '火苗舔过石碑刹那轰然爆亮，炽烈咒文直接烙进你的识海——习得法术【爆炎】！',
            en: 'Flames roar across the glyphs, searing the incantation into your mind—[Fireblast] learned!',
          },
          consumeFireDurability: 1,
          sanityDelta: -6,
          unlockSpell: 'fireblast',
        },
      },
      {
        id: 'p2_rub_tome_fireblast',
        label: { zh: '以 18 金币祭献并拓下【爆炎法卷】', en: 'Offer 18 Gold and take a [Fireblast Tome] rubbing' },
        hint: { zh: '消耗 18 金币、理智 -6 · 获得爆炎法卷', en: 'Costs 18 Gold, -6 Sanity · Gain Fireblast Tome' },
        goldCost: 18,
        effect: {
          narrative: {
            zh: '焦黑石粉在炙热风中落定，你带着微微发烫的[[爆炎法卷]]退下石阶。',
            en: 'Charred dust settles as you descend the altar steps clutching a warm [[Fireblast Tome]].',
          },
          sanityDelta: -6,
          addItems: ['tome_fireblast'],
        },
      },
      {
        id: 'p2_spell_fireblast_leave',
        label: { zh: '保持距离退离祭坛', en: 'Step back from the altar' },
        effect: {
          narrative: {
            zh: '你没有触碰灼热的古碑，顺着积雪石阶悄然离开。',
            en: 'You leave the smoldering glyphs undisturbed and descend into the snow.',
          },
        },
      },
    ],
  },
];
