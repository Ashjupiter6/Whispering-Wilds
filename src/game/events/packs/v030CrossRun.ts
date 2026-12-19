import type { GameEvent, WorldHistory } from '../../types.ts';
import { normalizeUnitRoll, pickFromPool } from '../resolver.ts';

function getLatestPastRun(world: WorldHistory) {
  return world.pastRuns.length > 0 ? world.pastRuns[world.pastRuns.length - 1] : undefined;
}

function hasNormalCorpse(world: WorldHistory): boolean {
  return world.corpses.some((c) => {
    const run = world.pastRuns.find((r) => r.generation === c.generation);
    return !run || run.ending === 'DEATH_NORMAL';
  });
}

/**
 * Batch 3 & 4: 跨周目遗迹与世界记忆事件包（共 12 个：Batch 3 交付 8 个，Batch 4 补齐 4 个）
 * 严格遵守世界继承红线：
 * - 不重复领取一次性世界遗物（once_per_world / worldFlags 控制）；
 * - 不复活永久死亡的唯一 NPC；
 * - 不为 DEVOURED_BY_WILDS 生成遗体或遗物；
 * - 不把前代个人状态错误继承给新角色。
 */
export const V030_CROSS_RUN_EVENTS: GameEvent[] = [
  // 1. 被挖空的储物地窖
  {
    id: 'v3_xr_emptied_stash',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雪岩下被挖空的旧储物坑', en: 'Emptied Stone Stash Hollow' },
    description: {
      zh: '石板下原本掩藏着一处粗糙的储物地窖，如今盖石被人掀开，里面的罐头和物资早已不见踪影，只剩坑底一把旧铁铲痕。',
      en: 'A stone-lined cache beneath the boulder lies pried open and emptied—its past supplies long claimed, leaving only scratch marks in the frost.',
    },
    renderDescription: (_state, world) => {
      const hasNote = world.worldFlags.includes('v3_xr_stash_note_left');
      const last = getLatestPastRun(world);
      if (hasNote) {
        return {
          zh: '石板下的储物坑早已被先前某一代挖空，但坑底石头下压着一张先前旅人留下的防水字条：“此处早空，莫再浪费铁锹——往前走半里靠松林更暖。”',
          en: 'The stone cache was emptied in a prior run, yet a waterproof note remains beneath a pebble: "Already empty—save your strength and push toward the warmer pines."',
        };
      }
      if (last) {
        return {
          zh: `这处储物坑不知何时已被挖空。看着石沿上的旧撬痕，你想起第 ${last.generation} 代「${last.originName.zh}」也曾经过类似荒原——前人拿走了物资，只留下风雪与空坑。`,
          en: `The cache stands empty, bearing old pry marks from generations like Generation ${last.generation} (${last.originName.en}). Everything inside was spent long ago.`,
        };
      }
      return {
        zh: '石板下的旧储物坑早已被翻找一空，只余冷风打转。',
        en: 'The stone cache lies emptied, harboring nothing but swirling snow.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'bone_cairn'],
      minGeneration: 2,
    },
    choices: [
      {
        id: 'v3_xr_stash_leave_note',
        label: { zh: '在坑底压上一张提醒后来者的空坑字条', en: 'Leave a note warning future travelers the stash is empty' },
        hint: { zh: '消耗 3 体力 · +6 理智 · 永久写入世界记忆（后代不再白费力气）', en: '-3 Stamina · +6 Sanity · Writes persistent world note' },
        staminaCost: 3,
        declaredMemoryFlags: ['v3_m_stash_note_left'],
        declaredWorldFlags: ['v3_xr_stash_note_left'],
        condition: { excludedWorldFlagsAny: ['v3_xr_stash_note_left'] },
        effect: {
          narrative: {
            zh: '你用炭笔在碎布上写明此坑已空、劝后来者别耗体力撬石，随后用小石块稳稳压住。',
            en: 'You scratch a clear warning onto scrap cloth so later generations won’t waste effort prying open an empty hole.',
          },
          sanityDelta: 6,
          addMemory: { flag: 'v3_m_stash_note_left', label: { zh: '在空储物坑留下跨代提醒', en: 'Left Warning Note at Emptied Stash' } },
          addWorldFlags: ['v3_xr_stash_note_left'],
        },
      },
      {
        id: 'v3_xr_stash_read_note',
        label: { zh: '读完前代留下的警告字条，顺路避开坑洼省下气力', en: 'Read the past traveler’s note and save your strength' },
        hint: { zh: '不耗体力 · +6 体力、+5 理智', en: '0 Stamina · +6 Stamina, +5 Sanity' },
        condition: { requiredWorldFlagsAll: ['v3_xr_stash_note_left'], hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '多亏前代留下的提醒，你没在雪堆里瞎刨，直接沿干爽高坡绕行，省下了珍贵脚力。',
            en: 'Thanks to your predecessor’s warning, you skip wasted digging and follow dry high ground instead.',
          },
          staminaDelta: 6,
          sanityDelta: 5,
        },
      },
      {
        id: 'v3_xr_stash_move_on',
        label: { zh: '合上石板继续赶路（不凭空指望空坑生出物资）', en: 'Set the stone slab back and move on' },
        effect: {
          narrative: {
            zh: '用掉的资源不会自己长回来，你收拢衣襟继续朝深处进发。',
            en: 'Spent supplies never magically regrow. You pull your cloak tight and press onward.',
          },
        },
      },
    ],
  },

  // 2. 尚未熄灭的前代营火
  {
    id: 'v3_xr_dying_campfire',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '还冒着微弱青烟的前代石灶', en: 'Still-Warm Predecessor Hearth' },
    description: {
      zh: '三块黑石围成的营火堆里居然还埋着几点微弱炭红，积雪落上去发出轻微滋滋声，仿佛前一位旅人不久前才刚刚离开。',
      en: 'Faint red embers still pulse beneath ash inside a three-stone ring, hissing softly as snow settles—as though someone stood up only hours ago.',
    },
    renderDescription: (_state, world) => {
      const last = getLatestPastRun(world);
      const kept = world.worldFlags.includes('v3_xr_hearth_kept');
      const whoZh = last ? `第 ${last.generation} 代「${last.originName.zh}」` : '先前的旅人';
      const whoEn = last ? `Generation ${last.generation} (${last.originName.en})` : 'an earlier wanderer';
      if (kept) {
        return {
          zh: `这圈由历代旅人接力添柴的石灶仍在固执地发着微光。哪怕 ${whoZh} 早已远去，余烬依然替你留住了一方温热角落。`,
          en: `Relit across generations, this humble stone ring still cradles stubborn warmth long after ${whoEn} moved on.`,
        };
      }
      return {
        zh: `黑石灶里还埋着微红炭火，或许正是 ${whoZh} 曾在风雪夜守过的地方。`,
        en: `Red coals sleep under gray ash—likely tended on a freezing night by ${whoEn}.`,
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'fog', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'mist_hollow', 'howling_ridge'],
      minPastRuns: 1,
    },
    choices: [
      {
        id: 'v3_xr_hearth_warm',
        label: { zh: '拨亮炭火烤暖冻僵的双手', en: 'Stir the lingering coals to warm your hands' },
        hint: { zh: '不耗体力 · +14 体力、+6 理智', en: '0 Stamina · +14 Stamina, +6 Sanity' },
        effect: {
          narrative: {
            zh: '残炭重新腾起一寸橘红火苗，驱散了刺骨寒气，也悄悄接续了一点前人留下的暖意。',
            en: 'Orange embers brighten against the snow, sharing warmth passed down from whoever sat here before you.',
          },
          staminaDelta: 14,
          sanityDelta: 6,
        },
      },
      {
        id: 'v3_xr_hearth_tend',
        label: { zh: '添上干松枝并接一点火源耐久续火，为后代保留火种', en: 'Feed the hearth with your fire source so it endures for the next age' },
        hint: { zh: '消耗火源 1 点耐久 · +10 理智 · 流民声誉 +6 · 写入世界记忆', en: 'Costs 1 Fire Dur · +10 Sanity · Wanderers +6 · World Flag' },
        declaredMemoryFlags: ['v3_m_hearth_tended'],
        declaredWorldFlags: ['v3_xr_hearth_kept'],
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '你在石灶旁垒起防风小石墙并引亮厚脂木芯——愿下一位走过风雪的人到这里时，还能看见这星火红。',
            en: 'Stacking a windbreak of stones, you bank resilient pine pitch into the hearth so future wanderers may still find warmth here.',
          },
          consumeFireDurability: 1,
          sanityDelta: 10,
          factionReputationDelta: { faction: 'wanderers', delta: 6 },
          addMemory: { flag: 'v3_m_hearth_tended', label: { zh: '替后来者续燃荒野余烬', en: 'Banked the Predecessor Hearth for Future Runs' } },
          addWorldFlags: ['v3_xr_hearth_kept'],
        },
      },
    ],
  },

  // 3. 岩壁上的前代警告
  {
    id: 'v3_xr_carved_warning',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '悬岩背面新旧交叠的刻字警告', en: 'Layered Warnings Carved in Stone' },
    description: {
      zh: '避风岩壁平滑处被人用金属刻满密密麻麻的警示语，笔迹深浅不一，显然经过了不止一位探路者之手。',
      en: 'A smooth rock face bears overlapping trail warnings etched in different hands and depths across the years.',
    },
    renderDescription: (_state, world) => {
      const last = getLatestPastRun(world);
      if (!last) {
        return {
          zh: '岩壁刻满先驱者的雪原警示。',
          en: 'The cliff face carries layered pioneer warnings.',
        };
      }
      if (last.ending === 'DEVOURED_BY_WILDS') {
        return {
          zh: `岩角最下方有一行极浅、仿佛指力将竭才划出的绝笔：“第 ${last.generation} 代「${last.originName.zh}」……别在「${last.deepestNodeName.zh}」把体力耗干……”`,
          en: `At the very bottom, faint trembling scratches read: "Gen ${last.generation} (${last.originName.en})... never burn your last stamina at ${last.deepestNodeName.en}..."`,
        };
      }
      if (last.ending === 'DEATH_NORMAL') {
        return {
          zh: `岩壁边缘留着新刻的一行字：“第 ${last.generation} 代「${last.originName.zh}」止步于「${last.deepestNodeName.zh}」——带够伤药和火源再进。”`,
          en: `A fresh line along the margin warns: "Gen ${last.generation} (${last.originName.en}) fell at ${last.deepestNodeName.en}—carry bandages and fire ahead."`,
        };
      }
      return {
        zh: `石面中央刻着一行有力笔画：“第 ${last.generation} 代「${last.originName.zh}」曾抵达「${last.deepestNodeName.zh}」——灯塔之路可通！”`,
        en: `Firm strokes proclaim: "Gen ${last.generation} (${last.originName.en}) reached ${last.deepestNodeName.en}—the path holds!"`,
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'main', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'whisper_rift', 'frost_gorge'],
      minPastRuns: 1,
    },
    choices: [
      {
        id: 'v3_xr_warning_heed',
        label: { zh: '细读前代留下的血泪教训并整备呼吸', en: 'Study the predecessors’ lessons and steady your pace' },
        hint: { zh: '+8 理智 · +5 体力（调整步伐省力）', en: '+8 Sanity · +5 Stamina' },
        effect: {
          narrative: {
            zh: '读罢岩刻，你检查了背包里的药瓶与火源位置，心里更有谱了。',
            en: 'Taking the etched warnings to heart, you re-check your supplies and tighten your straps.',
          },
          sanityDelta: 8,
          staminaDelta: 5,
        },
      },
      {
        id: 'v3_xr_warning_engrave',
        label: { zh: '用石片在下方添刻一行属于当代的警语', en: 'Carve your own generation’s warning beneath' },
        hint: { zh: '消耗 4 体力 · +6 理智 · 流民声誉 +3 · 写入世界记忆', en: '-4 Stamina · +6 Sanity · Wanderers +3 · World Flag' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_m_warning_carved'],
        declaredWorldFlags: ['v3_xr_warning_added'],
        effect: {
          narrative: {
            zh: '石屑簌簌落下，你在漫长接力名录上刻下了自己的一笔。',
            en: 'Stone dust falls onto the snow as you add your voice to the long relay.',
          },
          sanityDelta: 6,
          factionReputationDelta: { faction: 'wanderers', delta: 3 },
          addMemory: { flag: 'v3_m_warning_carved', label: { zh: '在警示岩壁刻下当代忠告', en: 'Added Warning to the Cliff Record' } },
          addWorldFlags: ['v3_xr_warning_added'],
        },
      },
    ],
  },

  // 4. 曾被前代救助的陌生人
  {
    id: 'v3_xr_rescued_stranger',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '念念不忘旧恩的旅人', en: 'Traveler Who Remembers a Past Kindness' },
    description: {
      zh: '一位裹着厚羊皮坎肩的旅人在避风树下拦住了你，眼神急切地盯着你行囊上系着的探险徽记：“等等——你走的路数，和当年救过我性命或商队的那位前辈一模一样！”',
      en: 'A traveler in thick sheepskin hails you beneath the pines, staring at your trail pack: "Wait—you walk the exact path of the pioneer who once pulled me and the caravans out of trouble!"',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'fog'],
    repeatPolicy: { scope: 'once_per_world' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'mist_hollow'],
      minGeneration: 2,
      customPredicate: (_state, world) =>
        (world.worldRelations?.caravan.trustCount ?? 0) >= 1 ||
        world.worldFlags.includes('v3_xr_hearth_kept') ||
        world.worldFlags.includes('b2_mycelium_whisper'),
    },
    choices: [
      {
        id: 'v3_xr_stranger_accept',
        label: { zh: '坦然微笑，收下他为恩人的后代留存的谢礼', en: 'Accept the gratitude pack kept for your predecessor’s line' },
        hint: { zh: '全荒野限领一次 · +熟肉、+战地绷带、+10 金币、+10 理智', en: 'Once per world · +Cooked Meat, +Field Bandage, +10 Gold, +10 Sanity' },
        declaredMemoryFlags: ['v3_m_stranger_repaid'],
        declaredWorldFlags: ['v3_xr_stranger_repaid'],
        effect: {
          narrative: {
            zh: '他郑重塞给你一包一直妥善保管的[[熟肉]]、[[战地绷带]]与 10 金币：“当年没人图回报，但我们一直记着账。”说完鞠躬离去。',
            en: 'He presses well-kept [[Cooked Meat]], a [[Field Bandage]], and 10 Gold into your hands: "No one asked to be repaid back then, yet we never forgot."',
          },
          addItems: ['cooked_meat', 'field_bandage'],
          goldDelta: 10,
          sanityDelta: 10,
          factionReputationDelta: { faction: 'wanderers', delta: 8 },
          addMemory: { flag: 'v3_m_stranger_repaid', label: { zh: '收到前代善行延传至今的厚谢', en: 'Received Repayment for Past-Run Kindness' } },
          addWorldFlags: ['v3_xr_stranger_repaid'],
        },
      },
      {
        id: 'v3_xr_stranger_decline',
        label: { zh: '只收下他一句真诚祝福，让他把补给留给自己过冬', en: 'Decline the pack and let him keep it for winter' },
        hint: { zh: '+14 理智 · 雪原流民声誉 +12', en: '+14 Sanity · Wanderers +12' },
        declaredMemoryFlags: ['v3_m_stranger_repaid'],
        declaredWorldFlags: ['v3_xr_stranger_repaid'],
        effect: {
          narrative: {
            zh: '旅人眼眶微微发红，深鞠一躬后替你高声祈福。这份跨代延续的骨气令你步履生风。',
            en: 'Moved to tears, the traveler bows deeply and blesses your path.',
          },
          sanityDelta: 14,
          factionReputationDelta: { faction: 'wanderers', delta: 12 },
          addMemory: { flag: 'v3_m_stranger_repaid', label: { zh: '婉拒受助者的回礼并留予善意', en: 'Left Gratitude Supplies with the Rescued Stranger' } },
          addWorldFlags: ['v3_xr_stranger_repaid'],
        },
      },
    ],
  },

  // 5. 被前代破坏或敬奉的祭坛
  {
    id: 'v3_xr_shattered_altar',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '刻着历代刀痕的旧日石坛', en: 'Scarred Cross-Generation Altar' },
    description: {
      zh: '废墟偏角立着一座低矮祭坛。有人曾在此虔诚擦拭碑文，也有人用铁器狠狠劈碎过坛角，石面上的态度随着时代一层层覆盖。',
      en: 'A low stone altar stands in the corner of the ruins—some generations wiped its glyphs clean with reverence, others hacked the stone edges apart in defiance.',
    },
    renderDescription: (_state, world) => {
      if (world.worldFlags.includes('v3_xr_altar_shattered')) {
        return {
          zh: '这座祭坛早已被前代旅人一斧劈成两半，焦黑裂缝里长出顽强的冷苔，再也聚不起任何仪典光辉——唯有碎石间残留着些许游离魔力。',
          en: 'Already split in half by a past traveler’s fury, the ruined altar harbors only stubborn moss and faint stray mana.',
        };
      }
      if (world.worldFlags.includes('v3_xr_altar_vowed')) {
        return {
          zh: '前代旅人在此留下的供奉令石坛至今保持着柔和微光，石缝间开着一朵无毒的清香蓝浆果丛。',
          en: 'Tended by a past generation, the altar still radiates gentle warmth, nurturing crisp berries along its base.',
        };
      }
      return {
        zh: '风雪覆盖着这座完整却寂静的偏坛，似乎正等待第一代敢触碰它的旅人定下态度。',
        en: 'Snow blankets this intact quiet side-altar, waiting for a traveler to decide its fate.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'bone_cairn', 'dark_cloister'],
      minGeneration: 2,
    },
    choices: [
      {
        id: 'v3_xr_altar_vow',
        label: { zh: '扫去积雪虔诚供奉 5 金币（未曾被毁时可用）', en: 'Sweep snow and offer 5 Gold in reverence' },
        hint: { zh: '花费 5 金币 · 获得【庇护祝福】· 写入世界记忆（此坛受护）', en: 'Costs 5 Gold · Gain [Ward] · World Flag' },
        goldCost: 5,
        declaredMemoryFlags: ['v3_m_altar_vowed'],
        declaredWorldFlags: ['v3_xr_altar_vowed'],
        condition: {
          excludedWorldFlagsAny: ['v3_xr_altar_shattered', 'v3_xr_altar_vowed'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '石坛安静接下供奉，一道温和光盾悄然覆上你的肩甲，石缝从此在风雪里留下一抹微温。',
            en: 'The stone accepts your modest coin peacefully, wrapping you in [Ward] for the road ahead.',
          },
          addModifierId: 'ward',
          sanityDelta: 6,
          addMemory: { flag: 'v3_m_altar_vowed', label: { zh: '扫雪并敬奉偏坛', en: 'Revered the Side-Altar' } },
          addWorldFlags: ['v3_xr_altar_vowed'],
        },
      },
      {
        id: 'v3_xr_altar_smash',
        label: { zh: '砸毁祭坛拒绝一切荒野偶像（永久改写世界状态）', en: 'Shatter the altar in defiance (permanent world state)' },
        hint: { zh: '消耗 7 体力 · +12 法力、+1 秘银锻石 · 永久破坏此坛', en: '-7 Stamina · +12 Mana, +Runed Forge Stone · Permanently shatters altar' },
        staminaCost: 7,
        declaredMemoryFlags: ['v3_m_altar_shattered'],
        declaredWorldFlags: ['v3_xr_altar_shattered'],
        condition: {
          excludedWorldFlagsAny: ['v3_xr_altar_shattered'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '石块轰然崩裂，藏在石芯里的[[秘银锻石]]与灵能炸散而出！自此以后，这片废墟里再无该坛可拜。',
            en: 'The plinth cracks apart, releasing stored mana and a [[Runed Forge Stone]]. Never again will this altar stand whole.',
          },
          manaDelta: 12,
          addItems: ['enhance_stone'],
          wildsCallDelta: 4,
          addMemory: { flag: 'v3_m_altar_shattered', label: { zh: '亲手砸毁荒野偏坛', en: 'Shattered the Side-Altar' } },
          addWorldFlags: ['v3_xr_altar_shattered'],
        },
      },
      {
        id: 'v3_xr_altar_harvest_blessed',
        label: { zh: '摘取前代敬奉所滋养的蓝浆果', en: 'Pick the Blue Berry nurtured by past reverence' },
        hint: { zh: '+蓝浆果、+4 理智', en: '+Blue Berry, +4 Sanity' },
        condition: { requiredWorldFlagsAll: ['v3_xr_altar_vowed'], hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '前代的敬意化作了风雪里小小一簇生机，你摘下清冽[[蓝浆果]]收好。',
            en: 'Past reverence lingers as living fruit; you gather a crisp [[Blue Berry]].',
          },
          addItems: ['blue_berry'],
          sanityDelta: 4,
        },
      },
      {
        id: 'v3_xr_altar_salvage_ruins',
        label: { zh: '拾取被前代砸碎的石缝余晖后离开', en: 'Absorb faint stray mana from the shattered stone' },
        hint: { zh: '+6 法力 · +3 理智', en: '+6 Mana · +3 Sanity' },
        condition: { requiredWorldFlagsAll: ['v3_xr_altar_shattered'], hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '已毁的祭坛不再索取任何代价，唯有碎石间几缕余晖轻轻散入你掌心。',
            en: 'The broken altar demands nothing more, yielding faint stray mana into your palm.',
          },
          manaDelta: 6,
          sanityDelta: 3,
        },
      },
    ],
  },

  // 6. 被洗劫的商队残骸
  {
    id: 'v3_xr_looted_caravan_wreck',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雪沟里早被搬空的商队车架', en: 'Ransacked Caravan Wreckage' },
    description: {
      zh: '翻倒在沟渠里的木车架早已看不出原色，货箱板被暴力劈开，轮轴生锈。即便没有新货可拿，车辕上钉着的那面旧商旗依然让人看出商路曾遭遇的劫难。',
      en: 'A battered wagon frame lies split open in the ditch. Its cargo was stripped long ago, leaving only a tattered caravan pennant snapping in the gale.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['forest', 'ruins', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'bone_cairn', 'frost_gorge'],
      minPastRuns: 1,
      customPredicate: (_state, world) =>
        world.historicalNotoriety > 0 || (world.worldRelations?.caravan.wantedSeq ?? 0) > 0,
    },
    choices: [
      {
        id: 'v3_xr_wreck_mend_sign',
        label: { zh: '把断掉的商旗重新立直并用石块围好路标', en: 'Set the fallen caravan pennant upright as a trail marker' },
        hint: { zh: '消耗 5 体力 · 流民声誉 +6 · +5 理智', en: '-5 Stamina · Wanderers +6 · +5 Sanity' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '你扶正断杆，用积雪压实底座。无论旧怨如何，后来经过此处的行商至少不会再走错沟道。',
            en: 'You prop the torn pennant upright in packed snow so future travelers won’t miss the ditch.',
          },
          factionReputationDelta: { faction: 'wanderers', delta: 6 },
          sanityDelta: 5,
        },
      },
      {
        id: 'v3_xr_wreck_scrap',
        label: { zh: '拆下车轴上生锈的铁箍零件', en: 'Pry loose rusted iron scrap from the wheel hub' },
        hint: { zh: '消耗 5 体力 · +废铁零件', en: '-5 Stamina · +Scrap Metal' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '废车架早已没有其他货物，你只敲下一块[[废铁零件]]带走。',
            en: 'With the crates long emptied, you salvage only a strip of [[Scrap Metal]].',
          },
          addItems: ['scrap_metal'],
        },
      },
    ],
  },

  // 7. 遗体旁盛开的异花（严格只匹配普通死亡 DEATH_NORMAL 遗体）
  {
    id: 'v3_xr_blooming_remains',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '前人长眠处悄然绽放的寒花', en: 'Blooms Over Fallen Remains' },
    description: {
      zh: '背风雪窝的一方浅坟旁竟违背季节地盛开着一丛野花，泥土里长出的枝蔓轻柔覆盖着早已冻硬的旧衣角，宛如荒野替死者留下的最后温柔。',
      en: 'Out-of-season blossoms rise beside a snow-blanketed resting place, delicate stems sheltering frozen fabric like a final mercy of the wilds.',
    },
    renderDescription: (_state, world) => {
      const normalCorpse = world.corpses.find((c) => {
        const run = world.pastRuns.find((r) => r.generation === c.generation);
        return !run || run.ending === 'DEATH_NORMAL';
      });
      if (normalCorpse) {
        return {
          zh: `在「${normalCorpse.originName.zh}」（第 ${normalCorpse.generation} 代）倒下的那片冻土旁，野花正顺着融雪静静舒展花瓣——死去的人没有白白化作雪尘。`,
          en: `Beside the resting place of Generation ${normalCorpse.generation} (${normalCorpse.originName.en}), unseasonal blooms unfurl quietly in the thaw.`,
        };
      }
      return {
        zh: '浅雪坟旁盛开着一丛安静的寒地野花。',
        en: 'Quiet blossoms bloom beside an old traveler’s resting mound.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['flower', 'forest', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'fungal_bog', 'old_altar', 'mist_hollow'],
      requiresAnyCorpse: true,
      customPredicate: (_state, world) => hasNormalCorpse(world),
    },
    choices: [
      {
        id: 'v3_xr_bloom_pluck',
        label: { zh: '俯身致意后，采下一朵由故土滋养的野花', en: 'Bow in respect and pluck one blossom' },
        hint: { zh: '消耗 4 体力 · 随机获玫瑰/紫罗兰/雪绒花之一 · +6 理智（绝不翻动遗体背包）', en: '-4 Stamina · +Rose/Violet/Edelweiss · +6 Sanity' },
        staminaCost: 4,
        resolve: (_state, _world, rng = Math.random) => {
          const picked = pickFromPool(['rose', 'violet', 'edelweiss'] as const, rng);
          return {
            narrative: {
              zh: '你没有惊扰安眠的骨骸，只轻折下花枝上开得最静谧的一朵带走。',
              en: 'Leaving the fallen undisturbed beneath the frost, you carry away a single quiet bloom.',
            },
            addItems: [picked],
            sanityDelta: 6,
          };
        },
      },
      {
        id: 'v3_xr_bloom_mourn',
        label: { zh: '不折花枝，合掌默哀片刻后离开', en: 'Leave the blooms intact and offer silent respect' },
        hint: { zh: '+10 理智 · 林野古灵声誉 +6', en: '+10 Sanity · Wild Spirits +6' },
        effect: {
          narrative: {
            zh: '花瓣在冷风中微晃，难得的宁静陪着你走出这片林地。',
            en: 'Petals sway gently in the breeze as calm steadies your mind.',
          },
          sanityDelta: 10,
          factionReputationDelta: { faction: 'wild_spirits', delta: 6 },
        },
      },
    ],
  },

  // 8. 前代未竟的交易契约
  {
    id: 'v3_xr_unfinished_bargain',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    npcId: 'marrow',
    title: { zh: '前代旅人未竟的货单契约', en: 'Predecessor’s Unfinished Bargain' },
    description: {
      zh: '行商马罗从袖袋抽出一张发皱的欠条，上面签着与你同源探险徽记的笔迹：“上一位先走了一步，这批打磨好的铁器还差最后 10 金币尾款——你要替他接手吗？”',
      en: 'Peddler Marrow produces a creased receipt bearing your lineage’s seal: "Your predecessor never returned to pay the final 10 Gold on this forge-order. Want to settle it?"',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'marrow',
    poolTags: ['ruins', 'shelter', 'main'],
    repeatPolicy: { scope: 'once_per_world' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'hunter_cabin', 'whisper_rift'],
      minGeneration: 2,
    },
    choices: [
      {
        id: 'v3_xr_bargain_settle',
        label: { zh: '替前代付清 10 金币尾款，提走整箱货单', en: 'Pay the 10 Gold balance to claim the reserved order' },
        hint: { zh: '全荒野限领一次 · 花费 10 金币 · +秘银锻石、+磨刀石、+精力药剂 · 商队信任 +1', en: 'Once per world · Costs 10 Gold · +Forge Stone, Whetstone, Tonic · Caravan Trust +1' },
        goldCost: 10,
        declaredMemoryFlags: ['v3_m_bargain_settled'],
        declaredWorldFlags: ['v3_xr_bargain_settled'],
        effect: {
          narrative: {
            zh: '马罗哈哈一笑撕毁欠条，将封存已久的货箱推到你面前——里面躺着[[秘银锻石]]、[[磨刀石]]与[[精力药剂]]！',
            en: 'Marrow tears up the receipt and slides over the reserved crate holding a [[Runed Forge Stone]], [[Whetstone]], and [[Stamina Tonic]]!',
          },
          addItems: ['enhance_stone', 'whetstone', 'stamina_tonic'],
          caravanAction: 'increment_trust',
          factionReputationDelta: { faction: 'wanderers', delta: 6 },
          addMemory: { flag: 'v3_m_bargain_settled', label: { zh: '替前代兑现了未竟货单', en: 'Settled Predecessor’s Unfinished Bargain' } },
          addWorldFlags: ['v3_xr_bargain_settled'],
        },
      },
      {
        id: 'v3_xr_bargain_decline',
        label: { zh: '“前人的账不归我背”，摆手婉拒', en: 'Decline to cover someone else’s tab' },
        effect: {
          narrative: {
            zh: '马罗耸耸肩收起旧单子：“也罢，各自走各自的路。”',
            en: 'Marrow shrugs and folds the receipt back into his sleeve.',
          },
        },
      },
    ],
  },

  // 9. 议论前代的雪原旅人 (Batch 4)
  {
    id: 'v3_xr_npc_remembers_predecessor',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '在避风石下闲聊前代旧闻的流民', en: 'Travelers Whispering of Past Generations' },
    description: {
      zh: '两名烤火的流民看见你身上的探索装备，压低嗓音交头接耳，显然他们还记得前几代旅人在此片荒野闯下的名声——或是血债。',
      en: 'Two wanderers by a small fire glance at your gear and trade hushed remarks about the reputation—or bloodshed—left by previous generations.',
    },
    renderDescription: (_state, world) => {
      const last = getLatestPastRun(world);
      if (world.slainUniqueNpcIds.length > 0 || world.historicalNotoriety > 0) {
        return {
          zh: `流民们认出你背负着前代累积 ${world.historicalNotoriety} 点恶名的家族印记，眼神瞬间满是防备，手悄悄按在了匕首柄上。`,
          en: `Recognizing a lineage burdened by ${world.historicalNotoriety} historical notoriety, the wanderers tense and rest hands on their hilts.`,
        };
      }
      if (last) {
        return {
          zh: `其中一位老旅人感叹道：“第 ${last.generation} 代那位「${last.originName.zh}」最远走到了「${last.deepestNodeName.zh}」……这鬼雪原到底还得吃掉多少代人呢？”`,
          en: `An older traveler sighs: "Generation ${last.generation} (${last.originName.en}) made it all the way to ${last.deepestNodeName.en}... how many more will this frost claim?"`,
        };
      }
      return {
        zh: '两名旅人靠在岩石旁低声谈论着先驱者的传闻。',
        en: 'Two travelers murmur rumors of earlier pioneers.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'main'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'whisper_rift'],
      minPastRuns: 1,
    },
    choices: [
      {
        id: 'v3_xr_gossip_ask',
        label: { zh: '走上前去打听历代失踪者留下的最新风声', en: 'Join the fire briefly to ask about trail rumors' },
        hint: { zh: '消耗 3 体力 · 依据世界历史恶名产生截然不同反应（注意：新角色清白无辜，仅叙事态度差异）', en: '-3 Stamina · Reaction shifts with world history notoriety' },
        staminaCost: 3,
        resolve: (_state, world) => {
          if ((world?.historicalNotoriety ?? 0) > 0) {
            return {
              narrative: {
                zh: '他们冷冷摆手：“虽然不是你干的，但带着那段血腥传闻走夜路的人我们不敢深交。”不过临走前还是扔给你一枚干硬[[红浆果]]充数。',
                en: '"Wasn’t your hand, maybe, yet the shadow of that blood hangs over your trail." Still, they toss you one dried [[Red Berry]] before parting.',
              },
              addItems: ['red_berry'],
              sanityDelta: -3,
            };
          }
          return {
            narrative: {
              zh: '他们见你眼神坦荡，爽快分了半把炒松子并祝你一路顺风，还替你指了两条少雾的近路。',
              en: 'Seeing honest resolve in your face, they share roasted pine nuts and warm trail advice (+8 Sanity, +6 Stamina).',
            },
            sanityDelta: 8,
            staminaDelta: 6,
            factionReputationDelta: { faction: 'wanderers', delta: 4 },
          };
        },
      },
      {
        id: 'v3_xr_gossip_leave',
        label: { zh: '不打扰他们烤火，安静从旁边走过', en: 'Leave them in peace and continue' },
        effect: {
          narrative: {
            zh: '火光在身后晃动，风雪很快把议论声吹散。',
            en: 'Their murmur fades into the snow behind you.',
          },
        },
      },
    ],
  },

  // 10. 测绘者的跨代石案 (Batch 4)
  {
    id: 'v3_xr_chart_makers_bench',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '代代接力刻绘的荒野石桌', en: 'Cross-Generation Cartographer’s Bench' },
    description: {
      zh: '断崖平台上立着一张整块黑石削平的长桌，桌面刻满前代测绘者一寸寸摸索出来的雪原连线图——每多绘成一处新地标，地图就完整一分。',
      en: 'A slab-stone table bears an expanding relief map of the Wilds carved painstakingly across generations.',
    },
    renderDescription: (_state, world) => {
      const count = Object.keys(world.chartedNodes).length;
      return {
        zh: `石桌表面至今已清晰刻出 ${count} 处已测绘节点的山脊连线与风向注记——那是无数代人拿清醒神智换来的世界记忆。`,
        en: `The stone table now records ${count} permanently charted nodes—a living mosaic earned by clear minds across generations.`,
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'erin',
    poolTags: ['main', 'forest', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'elk_glade', 'old_altar'],
      customPredicate: (_state, world) => Object.keys(world.chartedNodes).length >= 4,
    },
    choices: [
      {
        id: 'v3_xr_bench_study',
        label: { zh: '对照石桌全图梳理前路，稳固心神与脚力', en: 'Study the multi-generation relief map' },
        hint: { zh: '需理智 >= 45 · +12 理智、+12 体力、+5 金币（格屉残存）', en: 'Sanity >= 45 · +12 Sanity, +12 Stamina, +5 Gold' },
        condition: { minSanity: 45 },
        effect: {
          narrative: {
            zh: '看着前人一笔一划拼出的荒野版图，迷茫感一扫而空，你还在石桌暗槽摸到几枚留给测绘同行的硬币。',
            en: 'Seeing generations of charted routes laid plain steadies both mind and stride, and you pocket 5 Gold from the ink drawer.',
          },
          sanityDelta: 12,
          staminaDelta: 12,
          goldDelta: 5,
        },
      },
      {
        id: 'v3_xr_bench_leave',
        label: { zh: '轻抚冰冷的石刻线纹后起身赶路', en: 'Trace the carved ridges briefly and move on' },
        effect: {
          narrative: {
            zh: '前路已经被画清了一大半，剩下的由你继续补全。',
            en: 'Much of the wilds is drawn; now you carry the pencil forward.',
          },
          sanityDelta: 4,
        },
      },
    ],
  },

  // 11. 被吞噬者的无痕雪窝 (Batch 4 — 严守红线：绝对不生成遗体或遗物)
  {
    id: 'v3_xr_devoured_silence',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '风雪合拢处的无痕空窝', en: 'Traceless Hollow of the Devoured' },
    description: {
      zh: '一片极深的背风雪窝异常平坦，既无白骨、也无任何遗物或破衣角——只有几道早已模糊的跪坐压痕被新雪悄悄抚平，仿佛曾有人在这里被荒野彻底抹去了存在。',
      en: 'An eerily smooth snow hollow holds neither bones nor a single scrap of gear—only faint smoothed depressions where the wilds swallowed a traveler whole.',
    },
    renderDescription: (_state, world) => {
      const devoured = [...world.pastRuns].reverse().find((r) => r.ending === 'DEVOURED_BY_WILDS');
      if (devoured) {
        return {
          zh: `这片雪窝连一粒碎布也没留下，恰如第 ${devoured.generation} 代「${devoured.originName.zh}」在力竭绝境中悄无声息被荒野吞噬的结局——没有任何遗体，也绝无遗物可拾。`,
          en: `Not a single relic remains here, echoing how Generation ${devoured.generation} (${devoured.originName.en}) vanished without corpse or trace into the storm.`,
        };
      }
      return {
        zh: '这片异常干净的雪窝里没有任何遗体或遗物，唯有风声在空处盘旋。',
        en: 'Nothing—no body, no trinket—rests in this uncanny hollow.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat', 'frostborn'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass', 'frost_gorge'],
      customPredicate: (_state, world) => world.pastRuns.some((r) => r.ending === 'DEVOURED_BY_WILDS'),
    },
    choices: [
      {
        id: 'v3_xr_devoured_vigil',
        label: { zh: '在空雪窝旁默哀三息，警惕自己绝不重蹈力竭绝境', en: 'Stand in silent vigil and swear never to burn your last stamina' },
        hint: { zh: '+8 理智 · +6 体力（警醒回神，绝不凭空摸出遗物）', en: '+8 Sanity · +6 Stamina (never spawns phantom relics)' },
        declaredMemoryFlags: ['v3_m_mourned_devoured'],
        effect: {
          narrative: {
            zh: '风雪里什么也没留下，你却从这份绝对的空白里惊醒过来：留住体力与退路，比贪恋任何宝贝都重要。',
            en: 'Nothing lies in the snow, yet that absolute emptiness jolts you awake: never spend your last strength without an exit.',
          },
          sanityDelta: 8,
          staminaDelta: 6,
          addMemory: { flag: 'v3_m_mourned_devoured', label: { zh: '凭吊了被荒野吞噬者的无痕空窝', en: 'Mourned at the Traceless Hollow' } },
        },
      },
      {
        id: 'v3_xr_devoured_leave',
        label: { zh: '检查好随身火把与口粮，沉默离开', en: 'Check your own pack and walk away quietly' },
        effect: {
          narrative: {
            zh: '你紧了紧背包肩带，绝不让自己也化作下一片空白。',
            en: 'You tighten your pack straps, determined not to become the next erasure.',
          },
        },
      },
    ],
  },

  // 12. 曾点燃烽火的余光 (Batch 4)
  {
    id: 'v3_xr_victory_echo_monument',
    arc: 'wilds_v3',
    v3Category: 'cross_run',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '高岩上遥望守望塔的祈愿石台', en: 'Lookout Cairn Facing the Watchtower' },
    description: {
      zh: '高坡一块朝北平石上摆着一圈洁白雪石，远远能望见北方风雪尽头那座守望塔模糊的轮廓——曾有前代人真正抵达过那里。',
      en: 'A ring of white stones sits atop a northern overlook facing the faint silhouette of the Watchtower where past runs sought their end.',
    },
    renderDescription: (_state, world) => {
      const isVic = (e?: string | null) => Boolean(e && e.startsWith('VICTORY_'));
      const victoryRun = [...world.pastRuns].reverse().find((r) => isVic(r.ending));
      if (victoryRun?.ending === 'VICTORY_BEACON') {
        return {
          zh: `风雪尽头隐约可见烟痕记忆——第 ${victoryRun.generation} 代「${victoryRun.originName.zh}」曾真正点燃守望塔烽火生还！这份信念让远望平石也透出微温。`,
          en: `Smoke-memories cling to the distant spire where Generation ${victoryRun.generation} (${victoryRun.originName.en}) lit the Rescue Beacon and survived!`,
        };
      }
      if (victoryRun?.ending === 'VICTORY_COVENANT') {
        return {
          zh: `塔底深处的幽蓝脉动仍在呼吸——第 ${victoryRun.generation} 代「${victoryRun.originName.zh}」曾与荒野立下永夜契约，如今整片北风似乎都记着他的真名。`,
          en: `Deep beneath the distant tower pulses the memory of Generation ${victoryRun.generation} (${victoryRun.originName.en})’s Covenant with the Wilds.`,
        };
      }
      if (victoryRun) {
        return {
          zh: `北风尽头仍回荡着震碎荒野核心的余波——第 ${victoryRun.generation} 代「${victoryRun.originName.zh}」曾亲手斩破荒野之心并改写这片荒野的命途！`,
          en: `Echoes of a shattered core linger on the wind—Generation ${victoryRun.generation} (${victoryRun.originName.en}) overcame the Heart of the Wilds!`,
        };
      }
      return {
        zh: '还没有人真正从守望塔归来过——但石台上干干净净的白石，正等着第一代登顶者的见证。',
        en: 'No lineage has yet returned from the Watchtower—yet clean white stones wait for the first to make it.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'beacon',
    poolTags: ['main', 'blizzard', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'blizzard_pass', 'howling_ridge'],
      minPastRuns: 1,
    },
    choices: [
      {
        id: 'v3_xr_victory_echo_draw',
        label: { zh: '借先驱者的行迹鼓舞心志，仰望守望塔方向', en: 'Draw courage from the distant Watchtower silhouette' },
        hint: { zh: '若有胜利前代则获得 +15 理智与【轻盈祝福】；否则 +8 理智与 +6 体力', en: 'Bigger boost if a past run achieved Victory' },
        resolve: (_state, world) => {
          const hasVictory = world?.pastRuns.some((r) => Boolean(r.ending && r.ending.startsWith('VICTORY_')));
          if (hasVictory) {
            return {
              narrative: {
                zh: '有人真的走到过终点！一股轻快坚定的力量涌进双腿，仿佛前辈的足迹就在雪下替你垫路。',
                en: 'Someone truly made it before you! Buoyant resolve fills your stride as if past footsteps steady the snow.',
              },
              sanityDelta: 15,
              addModifierId: 'nimble',
            };
          }
          return {
            narrative: {
              zh: '即便至今无人登顶归来，你依然决定成为第一个推开塔门的人。',
              en: 'Even if none returned before you, someone must be the first to reach the tower.',
            },
            sanityDelta: 8,
            staminaDelta: 6,
          };
        },
      },
    ],
  },
];
