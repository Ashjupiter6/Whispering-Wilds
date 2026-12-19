import { computeEffectiveStaminaCost } from '../../actionRules.ts';
import { isUniqueNpcSlain } from '../../data/npcs.ts';
import { SPELLS_CATALOG } from '../../data/spells.ts';
import type { GameEvent, GameState, WorldHistory } from '../../types.ts';
import { normalizeUnitRoll } from '../resolver.ts';

function canErinGuide(state: GameState, world?: WorldHistory) {
  return state.companion?.npcId === 'erin' && state.companion.ability === 'map_scout' &&
    !isUniqueNpcSlain('erin', state, world);
}

function crossingCost(state: GameState, base: number) {
  const amount = computeEffectiveStaminaCost(state, base);
  const gain = amount > 0 && state.flowerLanguage.inversionActionsLeft > 0;
  return {
    zh: gain ? `恢复 ${amount} 体力` : `消耗 ${amount} 体力`,
    en: `${gain ? '+' : amount ? '-' : ''}${amount} Stamina`,
  };
}

/**
 * Batch 1 & 4: 生存危机与自然灾害事件包（共 12 个：Batch 1 交付 8 个，Batch 4 补齐 4 个）
 */
export const V030_SURVIVAL_CRISIS_EVENTS: GameEvent[] = [
  // 1. 骤降白毛风
  {
    id: 'v3_cri_whiteout_squall',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '骤起白毛风的雪盲阵', en: 'Sudden Whiteout Squall' },
    description: {
      zh: '天色在半盏茶工夫内骤然白茫一片，碎雪横着抽打在脸上生疼。狂风卷着冰碴扑灭视线，天地之间只剩刺耳呼啸。',
      en: 'Within heartbeats the sky collapses into blinding white. Horizontal sleet stings your cheeks as visibility vanishes.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'forest', 'combat'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 5 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'blizzard_pass', 'pine_trail'],
    },
    choices: [
      {
        id: 'v3_cri_whiteout_erin_compass',
        label: { zh: '依靠「裂纹罗盘」或艾琳辨向穿出风阵', en: 'Navigate with a Cracked Compass or Erin' },
        staminaCost: 5,
        variant: (state, world) => {
          if (canErinGuide(state, world)) return null;
          const cost = crossingCost(state, 5);
          return { hint: { zh: `需裂纹罗盘 · ${cost.zh} · 天气转暴雪，无伤通过`,
            en: `Requires Cracked Compass · ${cost.en} · Blizzard, no damage` } };
        },
        condition: {
          requiredItemsAny: ['cracked_compass'],
        },
        effect: {
          narrative: {
            zh: '铜针虽然微微颤抖，依然稳稳指出了下坡背风处。你及时钻入避风石弯躲过了最凶的暴雪头阵。',
            en: 'The trembling needle still points toward leeward boulders, guiding you past the worst of the blizzard.',
          },
          setWeather: 'Blizzard',
        },
      },
      {
        id: 'v3_cri_whiteout_erin_only',
        label: { zh: '让艾琳在前方引路穿出白毛风', en: 'Follow Erin through the blinding gale' },
        staminaCost: 4,
        variant: (state, world) => {
          if (!canErinGuide(state, world)) return null;
          const cost = crossingCost(state, 4);
          return { hint: { zh: `艾琳引路 · ${cost.zh} · +4 理智`, en: `Follow Erin · ${cost.en} · +4 Sanity` } };
        },
        condition: { requiredCompanionNpcId: 'erin', hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '艾琳扯紧披风绳角拉住你：“跟着我的脚印踩，前方二十步就有背风岩！”',
            en: 'Erin grips your sleeve. "Step in my tracks—there’s a rock shelter twenty paces ahead!"',
          },
          setWeather: 'Blizzard',
          sanityDelta: 4,
        },
      },
      {
        id: 'v3_cri_whiteout_torch',
        label: { zh: '燃起火源在雪壁旁挖雪洞苦熬', en: 'Dig a snow shelter and burn firelight for warmth' },
        hint: { zh: '消耗火源 1 点耐久、6 体力 · -3 饱食 · 天气转暴雪', en: 'Costs 1 Fire Dur, -6 Stamina · -3 Satiety' },
        staminaCost: 6,
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '你在雪洞里护住微弱火苗熬过了狂风，虽然冷得发抖，总算没有冻伤。',
            en: 'Cupping your flame inside a hasty snow cave, you wait out the worst gusts without frostbite.',
          },
          consumeFireDurability: 1,
          satietyDelta: -3,
          setWeather: 'Blizzard',
        },
      },
      {
        id: 'v3_cri_whiteout_endure',
        label: { zh: '顶着白毛风摸索硬闯过去', en: 'Push blindly through the whiteout' },
        hint: { zh: '消耗 8 体力 · -4 生命、-5 理智 · 天气转暴雪', en: '-8 Stamina · -4 HP, -5 Sanity · Weather -> Blizzard' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '你在齐膝雪窝里摔了几个跟头才闯出风口，指尖冻僵，视线一片发黑。',
            en: 'You stumble repeatedly through knee-deep drifts, emerging bruised and frostbitten.',
          },
          hpDelta: -4,
          sanityDelta: -5,
          setWeather: 'Blizzard',
        },
      },
    ],
  },

  // 2. 冰面暗裂
  {
    id: 'v3_cri_thin_ice_crack',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '脚下骤响的冰面暗裂', en: 'Creaking Thin-Ice Fracture' },
    description: {
      zh: '踩过白雪覆盖的冰河支流时，脚底突然传来一声清脆如弓弦崩断的“咔嚓”！蛛网般的黑裂纹瞬间从靴尖向四周蔓延开来。',
      en: 'Crossing a snow-dusted stream, a sharp crack rings under your heel like a snapped bowstring—spiderweb fissures race across the ice.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['fog', 'blizzard', 'forest'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'frost_gorge', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_cri_ice_frost_spell',
        label: { zh: '以「霜针术」将暗裂冰面重新冻实', en: 'Freeze the fractures solid with [Frost Needle]' },
        hint: { zh: '需霜针术 · 消耗 6 法力 · 无伤通过并 +4 理智', en: 'Requires Frost Needle · -6 Mana · Safe crossing & +4 Sanity' },
        manaCost: 6,
        condition: { requiredSpellsAny: ['frost_needle'] },
        effect: {
          narrative: {
            zh: '蓝白寒晶沿裂缝瞬间弥合，冰面稳固如铁桥，你从容踏过对岸。',
            en: 'Blue ice seals the widening cracks in an instant, carrying you safely across.',
          },
          sanityDelta: 4,
        },
      },
      {
        id: 'v3_cri_ice_spear_pole',
        label: { zh: '横持长矛或甘蔗分散体重匍匐挪出', en: 'Distribute weight using a Spear or Sugarcane' },
        hint: { zh: '需猎骨长矛或甘蔗 · 消耗 5 体力 · 平安脱险', en: 'Requires Hunter Spear or Sugarcane · -5 Stamina · Safe' },
        staminaCost: 5,
        condition: { requiredItemsAny: ['hunter_spear', 'sugarcane'] },
        effect: {
          narrative: {
            zh: '你把长杆横压在冰面，贴地缓慢滚过脆冰区，有惊无险地攀上雪岸。',
            en: 'Bracing your pole flat against the ice, you roll smoothly onto solid bank.',
          },
        },
      },
      {
        id: 'v3_cri_ice_scramble',
        label: { zh: '猛扑向岸边（拼反应摆脱裂冰）', en: 'Lunging leap toward the snowbank' },
        hint: { zh: '消耗 7 体力 · 随机险象逃生或跌入冰水并触发延迟寒疾', en: '-7 Stamina · 50% escape, 50% plunge & delayed chill' },
        staminaCost: 7,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.5) {
            return {
              narrative: {
                zh: '冰层在你脚后半步塌陷，你刚好抓住了岸边的松根爬上来，心跳如擂鼓。',
                en: 'The shelf gives way half a stride behind your heel as you haul onto pine roots!',
              },
              sanityDelta: -2,
            };
          }
          return {
            narrative: {
              zh: '冰面轰然垮塌！你半身浸入黑水后狼狈爬出，湿衣瞬间结出冰壳（寒气恐将在随后发作）。',
              en: 'Ice collapses beneath you! Soaked to the waist, you crawl out shivering as chill sinks deep.',
            },
            hpDelta: -4,
            sanityDelta: -4,
            scheduleDelayedEvent: {
              eventId: 'v3_cri_delayed_frost_fever',
              delayActions: 2,
              sourceNote: { zh: '跌落暗裂冰河染上的寒疾', en: 'Frost chill from falling through thin ice' },
            },
          };
        },
      },
    ],
  },

  // 3. 沼泽毒孢喷口
  {
    id: 'v3_cri_spore_vent',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '突然喷涌的沼地毒孢裂口', en: 'Erupting Bog Spore Vent' },
    description: {
      zh: '腐叶地毯毫无征兆地鼓起一个水泡般的肉瘤，随即猛然炸裂！黄绿色腥臭孢子雾贴着地面翻滚扩散，瞬间封住了前方窄路。',
      en: 'A swollen blister in the bog turf ruptures with a wet hiss, sending a low cloud of yellow-green toxic spores rolling across the path.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'fog'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'mist_hollow'],
    },
    choices: [
      {
        id: 'v3_cri_spore_burn',
        label: { zh: '挥动火源在身前引燃一道火墙焚散毒雾', en: 'Sweep fire ahead to burn off the spore cloud' },
        hint: { zh: '消耗火源 1 点耐久 · 无伤通过且 -2 幽谷菌落声誉', en: 'Costs 1 Fire Dur · Safe passage, Mycelium -2' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '黄绿孢子遇火发出噼啪爆响化作焦烟，你捂住口鼻从清净的空隙穿了过去。',
            en: 'The spores crackle and pop in your flame, clearing a clean breath of air through the bog.',
          },
          consumeFireDurability: 1,
          factionReputationDelta: { faction: 'mycelium', delta: -2 },
        },
      },
      {
        id: 'v3_cri_spore_antidote',
        label: { zh: '提前含一口草药解毒剂屏息冲过', en: 'Sip Herbal Antidote and sprint through' },
        hint: { zh: '消耗草药解毒剂×1 · 免疫中毒并顺手摘走一朵奶白蘑菇', en: 'Costs 1 Antidote · Safe & +Milkcap Mushroom' },
        condition: { requiredItemsAny: ['antidote'] },
        effect: {
          narrative: {
            zh: '苦药压住了喉间灼烧，你冲过雾团时顺手扯下一朵外缘无毒的[[奶白蘑菇]]。',
            en: 'Bitter tonic wards off the fumes as you snatch a [[Milkcap Mushroom]] at the far rim.',
          },
          removeItems: ['antidote'],
          addItems: ['milk_mushroom'],
        },
      },
      {
        id: 'v3_cri_spore_sprint',
        label: { zh: '闭气强冲过毒孢地带', en: 'Hold your breath and dash through' },
        hint: { zh: '消耗 8 体力 · 60% 中毒（已有奶白蘑菇免疫则不受影响）', en: '-8 Stamina · 60% Poisoned (blocked by Milkcap immunity)' },
        staminaCost: 8,
        resolve: (_state, _world, rng = Math.random) => {
          const hit = normalizeUnitRoll(rng) < 0.6;
          return {
            narrative: hit
              ? {
                  zh: '肺叶还是忍不住抽了一口辛辣毒雾，浑身顿时发冷发麻！',
                  en: 'Your lungs betray you mid-sprint, inhaling a lungful of burning spores!',
                }
              : {
                  zh: '你憋着一口气跌跌撞撞冲出雾区，咳了好几声才缓过劲来。',
                  en: 'Lungs burning, you burst clear of the green cloud just in time.',
                },
            ...(hit ? { inflictStatuses: ['poisoned' as const], hpDelta: -2 } : {}),
          };
        },
      },
    ],
  },

  // 4. 雪坡滚雪前兆
  {
    id: 'v3_cri_avalanche_rumble',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '头顶雪檐的低沉轰鸣', en: 'Groaning Overhang Avalanche Warning' },
    description: {
      zh: '高崖上方悬着一堵数丈厚的雪檐，碎雪正像沙漏一样簌簌往下掉，空气里传来沉闷的撕裂声——大雪随时会顺着坡道倾泻而下。',
      en: 'A massive snow cornice groans overhead, trickling loose powder down the steep slope—an avalanche is seconds from breaking.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat', 'frostborn'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'blizzard_pass'],
    },
    choices: [
      {
        id: 'v3_cri_aval_ember',
        label: { zh: '远距离轰出一记「余烬弹」提前震落雪檐', en: 'Trigger the cornice early from afar with [Ember Bolt]' },
        hint: {
          zh: '需余烬弹 · 消耗 8 法力 · 理智 -3 · 震开埋雪露出一只旧探险袋（+8 金币、+绷带）',
          en: 'Requires Ember Bolt · -8 Mana · -3 Sanity · +8 Gold & Field Bandage',
        },
        manaCost: 8,
        condition: { requiredSpellsAny: ['ember_bolt'] },
        effect: {
          narrative: {
            zh: '火球在高崖炸响，整片悬雪轰隆倾泻进深沟，反倒把雪层下压着的一只旧探险袋翻了出来！',
            en: 'Fire detonates against the ledge, dumping the snow safely ahead and exposing an old pack (+8 Gold, Field Bandage).',
          },
          goldDelta: 8,
          addItems: ['field_bandage'],
          sanityDelta: -3,
        },
      },
      {
        id: 'v3_cri_aval_brace',
        label: { zh: '抱头缩进背斜岩凹，准备硬扛余波', en: 'Hunker into a rock alcove to ride out the slide' },
        hint: { zh: '消耗 6 体力 · -3 生命 · 2 行动后可能触发雪崩余浪', en: '-6 Stamina · -3 HP · Schedules delayed aftershock' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '气浪裹着雪尘拍打岩檐，碎冰砸疼了肩头，更深的雪层似乎还在继续移位……',
            en: 'Snow-blast hammers the alcove, bruising your shoulder as deeper drifts continue to shift...',
          },
          hpDelta: -3,
          scheduleDelayedEvent: {
            eventId: 'v3_cri_delayed_aftershock',
            delayActions: 2,
            sourceNote: { zh: '悬雪崩塌引发的坡道余浪', en: 'Delayed slide from the groaning snow cornice' },
          },
        },
      },
      {
        id: 'v3_cri_aval_dash',
        label: { zh: '全力加速冲出斜坡危险区', en: 'Sprint clear of the slide chute' },
        hint: { zh: '消耗 12 体力 · 安全脱险', en: '-12 Stamina · Escape safely' },
        staminaCost: 12,
        effect: {
          narrative: {
            zh: '你在雪浪扑下前半息冲过山口弯道，听着身后雷鸣般的轰响喘息不已。',
            en: 'You round the bend half a breath before tons of snow thunder across the path behind you.',
          },
        },
      },
    ],
  },

  // 5. 透骨寒潮
  {
    id: 'v3_cri_frostbite_chill',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '无风自冷的透骨寒潮', en: 'Still-Air Bone-Chill Snap' },
    description: {
      zh: '四周的风忽然完全停了，温度却在短短几步间断崖般跌落。呼出的白气刚离唇便凝成霜沫落下，连指关节都像被灌了铅一样沉重发僵。',
      en: 'The wind dies abruptly as temperatures plummet. Breath freezes into frost crystals mid-air and your joints lock like cold iron.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'ruins', 'frostborn', 'combat'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 5 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'blizzard_pass', 'bone_cairn'],
    },
    choices: [
      {
        id: 'v3_cri_chill_ward_charm',
        label: { zh: '紧握「护林骨符」催动暖意护住心脉', en: 'Channel warmth through your [Ranger Ward Charm]' },
        hint: { zh: '需护林骨符 · 不耗体力 · +4 理智、安全度过寒潮', en: 'Requires Ward Charm · 0 Stamina · +4 Sanity' },
        condition: { requiredItemsAny: ['ward_charm'] },
        effect: {
          narrative: {
            zh: '贴胸佩戴的骨符微微发烫，把透骨冰寒挡在衣襟之外。',
            en: 'The carved talisman warms against your ribs, turning back the unnatural snap.',
          },
          sanityDelta: 4,
        },
      },
      {
        id: 'v3_cri_chill_torch',
        label: { zh: '点亮火源贴身烘暖手脚', en: 'Warm your hands and boots over firelight' },
        hint: { zh: '消耗火源 1 点耐久 · +5 体力', en: 'Costs 1 Fire Dur · +5 Stamina' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '松烟与暖光驱散了死寂冷意，你的手脚重新恢复知觉。',
            en: 'Resinous heat drives back the numbness, returning feeling to your fingers.',
          },
          consumeFireDurability: 1,
          staminaDelta: 5,
        },
      },
      {
        id: 'v3_cri_chill_endure',
        label: { zh: '咬牙硬扛寒潮继续赶路', en: 'Clench your jaw and push through the cold' },
        hint: { zh: '不耗体力 · -3 生命 · 染上【乏力诅咒】（若已携抗寒祝福则抵消）', en: '0 Stamina · -3 HP · Risk [Lethargy] curse' },
        resolve: (state) => {
          const hasWard = state.modifiers.some((m) => m.id === 'ward');
          if (hasWard) {
            return {
              narrative: {
                zh: '身上的庇护灵光护住了关节，寒潮虽冷却没能拖垮你的步伐。',
                en: 'Your active Ward shields your limbs from freezing stiff.',
              },
              hpDelta: -1,
            };
          }
          return {
            narrative: {
              zh: '冰寒侵入膝盖与肩背，你虽然熬过了这一阵，接下来的每一步却沉重得像拖着铁镣。',
              en: 'Deep cold settles into your knees and shoulders, saddling your stride with [Lethargy].',
            },
            hpDelta: -3,
            addModifierId: 'lethargy',
          };
        },
      },
    ],
  },

  // 6. 隐形泥炭陷坑
  {
    id: 'v3_cri_bog_mire',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雪壳掩盖的腐泥陷坑', en: 'Snow-Bridged Peat Mire' },
    description: {
      zh: '薄雪下面并非冻硬岩石，而是一口冒着腐气的黑泥潭。你的右靴猛地陷到膝盖，越挣扎，粘稠泥浆越是顺着腿肚往上吸扯。',
      en: 'Thin snow masks a black peat mire. Your right boot sinks to the knee, and every struggle pulls you deeper into freezing mud.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'mist_hollow'],
    },
    choices: [
      {
        id: 'v3_cri_mire_kael',
        label: { zh: '伸手抓住凯德递来的矛杆借力拔腿', en: 'Grab Kael’s spear shaft to pull clear' },
        hint: { zh: '需凯德同行 · 消耗 3 体力 · 稳妥脱困', en: 'Requires Kael · -3 Stamina · Clean rescue' },
        staminaCost: 3,
        condition: { requiredCompanionNpcId: 'kael' },
        effect: {
          narrative: {
            zh: '凯德一脚蹬住树根，稳稳把矛杆一甩：“抓紧！”，三两下把你拽上了干地。',
            en: 'Bracing a boot against a pine root, Kael hauls you cleanly onto firm turf.',
          },
        },
      },
      {
        id: 'v3_cri_mire_pay_gold',
        label: { zh: '稳住重心慢慢挪脚，却从衣袋甩落几枚金币', en: 'Ease free slowly (drops 5 Gold into the mud)' },
        hint: { zh: '消耗 5 金币、4 体力 · 无伤脱困', en: '-5 Gold, -4 Stamina · Escape unharmed' },
        goldCost: 5,
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你俯身放轻重心缓缓抽回长靴，口袋里几枚铜币咕咚掉进泥潭，人总算平安爬出。',
            en: 'You shift weight carefully onto both elbows and pull free, losing a few coins to the mire.',
          },
        },
      },
      {
        id: 'v3_cri_mire_wrench',
        label: { zh: '猛力狠拔双腿脱身', en: 'Wrench your legs free by brute force' },
        hint: { zh: '消耗 10 体力 · 随机无伤或被暗石划破流血', en: '-10 Stamina · 50% clean, 50% Bleeding' },
        staminaCost: 10,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.5) {
            return {
              narrative: {
                zh: '伴随着“啵”的一声闷响，你总算连靴带腿拔出了泥潭。',
                en: 'With a wet suction pop, you yank both boots clear onto the moss.',
              },
            };
          }
          return {
            narrative: {
              zh: '你拼命拔出双腿，藏在黑泥里的尖锐碎石却划开了脚踝，鲜血浸透袜筒！',
              en: 'You haul yourself out, but jagged flint in the mud slashes your ankle!',
            },
            hpDelta: -3,
            inflictStatuses: ['bleeding'],
          };
        },
      },
    ],
  },

  // 7. 【延迟事件】雪崩余浪与掩埋旧包
  {
    id: 'v3_cri_delayed_aftershock',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '山脊深处的雪崩余浪', en: 'Delayed Ridge Avalanche Surge' },
    description: {
      zh: '先前听见的悬雪移位终于化作一股狂暴雪浪扑至山道！虽然主体已被山岩挡偏，滚落的雪块与断枝仍迫使你立刻抉择应对。',
      en: 'The shifting snowpack finally breaks into a roaring slide! Though cliffs deflect the main mass, tumbling ice blocks rush across your path.',
    },
    category: 'delayed',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['delayed_only'],
    repeatPolicy: { scope: 'repeatable' },
    priority: 1,
    choices: [
      {
        id: 'v3_cri_aftershock_shield',
        label: { zh: '缩身护头并顺手捞住雪浪冲出的旧行囊', en: 'Duck behind cover and snag a tumbling pack' },
        hint: { zh: '消耗 6 体力 · -3 生命 · +战地绷带与 6 金币', en: '-6 Stamina · -3 HP · +Field Bandage & +6 Gold' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '几块碎冰砸在背包上震得发麻，但雪浪停歇时你手里竟多了一只被冲出冰层的[[战地绷带]]袋与 6 金币。',
            en: 'Bruised by flying ice, you find a half-frozen [[Field Bandage]] and 6 Gold caught in your grip when the roar subsides.',
          },
          hpDelta: -3,
          addItems: ['field_bandage'],
          goldDelta: 6,
        },
      },
      {
        id: 'v3_cri_aftershock_evade',
        label: { zh: '迅速翻入安全雪坎避开冲击', en: 'Vault cleanly behind a snowbank' },
        hint: { zh: '消耗 5 体力 · 无伤避开余浪', en: '-5 Stamina · Evade safely' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '你早有防备地贴进岩壁阴影，安然看着雪尘从面前奔流而过。',
            en: 'Prepared for the rumble, you slip behind cover as the snow surge roars past harmlessly.',
          },
        },
      },
    ],
  },

  // 8. 【延迟事件】寒气入骨发作
  {
    id: 'v3_cri_delayed_frost_fever',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '潜伏的寒湿痹痛发作', en: 'Delayed Frost-Fever Flare' },
    description: {
      zh: '先前侵入袖口与靴底的冰冷湿气此刻猛地返上四肢，你的牙齿不由自主地格格打颤，眼前景象也跟着晃动起来。',
      en: 'The damp chill that soaked your boots earlier surges through your limbs, rattling your teeth and blurring your vision.',
    },
    category: 'delayed',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['delayed_only'],
    repeatPolicy: { scope: 'repeatable' },
    priority: 1,
    choices: [
      {
        id: 'v3_cri_fever_lin',
        label: { zh: '由医师林施针驱寒', en: 'Let Physician Lin needle out the chill' },
        hint: { zh: '需林同行 · 不耗体力 · 彻底驱寒并 +5 生命', en: 'Requires Lin · 0 Stamina · +5 HP' },
        condition: { requiredCompanionNpcId: 'lin' },
        effect: {
          narrative: {
            zh: '林取出银针落穴，一股暖流迅速化开了瘀滞的寒气，整个人重新暖和起来。',
            en: 'Lin’s needles disperse the trapped chill, leaving warmth pulsing back into your fingers.',
          },
          hpDelta: 5,
        },
      },
      {
        id: 'v3_cri_fever_fire',
        label: { zh: '就地举火烤干湿寒衣袖', en: 'Dry your soaked sleeves by firelight' },
        hint: { zh: '消耗火源 1 点耐久 · 安然驱散寒疾', en: 'Costs 1 Fire Dur · Clears chill safely' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '白雾从湿衣角蒸腾而出，炽热火苗把寒颤稳稳压了下去。',
            en: 'Steam rises from damp wool as steady flame drives the shivering away.',
          },
          consumeFireDurability: 1,
        },
      },
      {
        id: 'v3_cri_fever_bear',
        label: { zh: '咬紧牙关忍过这阵寒颤', en: 'Grimly endure the shivering fit' },
        hint: { zh: '不耗体力 · -4 生命、-6 体力、-4 理智', en: '0 Stamina · -4 HP, -6 Stamina, -4 Sanity' },
        effect: {
          narrative: {
            zh: '你靠着树干抖了半刻钟才勉强止住寒颤，精气神被冷意抽去一截。',
            en: 'You lean shivering against a trunk until the spasm passes, left drained and sore.',
          },
          hpDelta: -4,
          staminaDelta: -6,
          sanityDelta: -4,
        },
      },
    ],
  },

  // 9. 黑冰罡风 (Batch 4)
  {
    id: 'v3_cri_black_ice_gale',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '卷挟碎砾的黑冰罡风', en: 'Razor-Sleet Black-Ice Gale' },
    description: {
      zh: '垭口狭管效应骤然把狂风拧成一道贴地呼啸的黑冰风暴，细碎黑石与冰粒像铁砂般横扫过山脊，连站稳都十分困难。',
      en: 'Funneled through the high pass, wind turns into a razor-edged gale hurling black grit and ice shards sideways across the ridge.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat', 'frostborn'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass', 'frost_gorge'],
    },
    choices: [
      {
        id: 'v3_cri_gale_ward',
        label: { zh: '高举「护林骨符」或「清明结界」顶风稳步穿过', en: 'Brace behind [Ward Charm] or [Lucid Ward] to push through' },
        staminaCost: 4,
        condition: { requiredItemsAny: ['ward_charm'] },
        variant: state => {
          const cost = crossingCost(state, 4);
          if (state.inventory.some(i => i.itemId === 'ward_charm' && i.quantity > 0)) {
            return {
              label: { zh: '高举「护林骨符」穿过风口', en: 'Brace behind the [Ward Charm]' },
              hint: { zh: `${cost.zh} · 无伤度过并 +3 理智`, en: `${cost.en} · No damage & +3 Sanity` },
            };
          }
          const manaCost = SPELLS_CATALOG.lucid_ward.manaCost;
          return {
            condition: { requiredSpellsAny: ['lucid_ward'] },
            manaCost,
            hint: {
              zh: `${cost.zh} · 消耗 ${manaCost} 法力 · 无伤度过并 +3 理智`,
              en: `${cost.en} · -${manaCost} Mana · No damage & +3 Sanity`,
            },
            effect: {
              narrative: {
                zh: '清明结界在你身前展开，碎冰沿着光幕滑向两侧。你安然穿过风口。',
                en: 'Lucid Ward parts the sleet around you. You cross the pass unhurt.',
              },
              sanityDelta: 3,
              setWeather: 'Blizzard',
            },
          };
        },
        effect: {
          narrative: {
            zh: '护符在衣襟前发出淡淡青芒替你挡开了最狠的碎冰飞石，你压低重心顺利冲出风口。',
            en: 'Your talisman hums against the stinging sleet, deflecting the sharpest shards until you clear the pass.',
          },
          sanityDelta: 3,
          setWeather: 'Blizzard',
        },
      },
      {
        id: 'v3_cri_gale_crouch',
        label: { zh: '贴地匍匐爬过风口，宁耗体力保住血肉', en: 'Drop flat and crawl across the exposed crest' },
        hint: { zh: '消耗 12 体力 · 安全避开飞石', en: '-12 Stamina · Crawl past unhurt' },
        staminaCost: 12,
        effect: {
          narrative: {
            zh: '你的双肘和膝盖磨得生疼，但碎冰全都贴着头皮呼啸飞了过去。',
            en: 'Kneepads scuffed raw, you crawl beneath the worst of the flying sleet uninjured.',
          },
          setWeather: 'Blizzard',
        },
      },
      {
        id: 'v3_cri_gale_charge',
        label: { zh: '顶风强冲过去（省体力但易受冰砾割伤）', en: 'Charge upright into the gale' },
        hint: { zh: '消耗 4 体力 · -4 生命 · 45% 流血', en: '-4 Stamina · -4 HP · 45% Bleeding' },
        staminaCost: 4,
        resolve: (_state, _world, rng = Math.random) => {
          const bleed = normalizeUnitRoll(rng) < 0.45;
          return {
            narrative: bleed
              ? {
                  zh: '黑冰碎粒狠狠抽开脸颊与手背，血珠刚渗出就被冷风冻住！',
                  en: 'Black sleet slices your hands and cheek open as you force your way past!',
                }
              : {
                  zh: '你用胳膊死死护住眼睛强闯过风口，浑身摔砸得青一块紫一块。',
                  en: 'Shielding your eyes with one forearm, you stumble clear bruised and aching.',
                },
            hpDelta: -4,
            setWeather: 'Blizzard',
            ...(bleed ? { inflictStatuses: ['bleeding' as const] } : {}),
          };
        },
      },
    ],
  },

  // 10. 暗隙塌陷 (Batch 4)
  {
    id: 'v3_cri_abyssal_sinkhole',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '黑曜石地砖骤然塌陷的暗隙', en: 'Collapsing Obsidian Sinkhole' },
    description: {
      zh: '回廊地面看似坚固的黑石板突然发出一声闷响向下倾塌，下方露出一道深不见底、冒着寒紫瘴气的地隙！',
      en: 'Obsidian paving tiles suddenly sag and drop away beneath your stride, opening a bottomless fissure steaming with cold violet mist!',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'ruins', 'main'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister', 'old_altar', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_cri_sink_leap',
        label: { zh: '借冲势凌空跃过正在扩张的石缝', en: 'Vault cleanly across the widening chasm' },
        hint: { zh: '消耗 10 体力 · 安全落地并 +4 理智', en: '-10 Stamina · Clear leap & +4 Sanity' },
        staminaCost: 10,
        effect: {
          narrative: {
            zh: '你在石板彻底坠落前半步凌空跃出，靴尖稳稳踏上对侧完整石柱底座！',
            en: 'You launch clear half a step before the tiles plunge, landing firmly beside an intact pillar.',
          },
          sanityDelta: 4,
        },
      },
      {
        id: 'v3_cri_sink_nyx',
        label: { zh: '借同行者尼克斯的暗影托扶掠过裂隙', en: 'Let Nyx carry you across the chasm in shadow' },
        hint: { zh: '需尼克斯同行 · 不耗体力 · +6 法力', en: 'Requires Nyx · 0 Stamina · +6 Mana' },
        condition: { requiredCompanionNpcId: 'nyx', hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '尼克斯化作一团黑羽托住你的衣领：“下面的深渊还没准备好接你呢。”转眼便送你落到对岸。',
            en: 'Nyx catches your cloak in dark mist—"The abyss isn’t ready for you yet"—and sets you gently on solid stone.',
          },
          manaDelta: 6,
        },
      },
      {
        id: 'v3_cri_sink_grab',
        label: { zh: '死死攀住崩塌石沿挣扎爬上来', en: 'Grab the crumbling rim and haul yourself up' },
        hint: { zh: '消耗 5 体力 · -3 生命 · 理智 -5 · 意外抠出 1 块秘银锻石概率', en: '-5 Stamina · -3 HP, -5 Sanity · 40% Runed Forge Stone' },
        staminaCost: 5,
        resolve: (_state, _world, rng = Math.random) => {
          const found = normalizeUnitRoll(rng) < 0.4;
          return {
            narrative: found
              ? {
                  zh: '紫色寒雾熏得你头晕目眩，但爬上石沿时手指竟顺势抠出一枚嵌在缝里的[[秘银锻石]]！',
                  en: 'Violet fumes sting your eyes as you scramble up, yet your fingers wrench free a [[Runed Forge Stone]] from the cracked rim!',
                }
              : {
                  zh: '紫色寒雾从地隙喷涌而出呛得你头晕目眩，好不容易才抠住石沿爬了回来。',
                  en: 'Cold violet vapor stings your lungs as you barely drag yourself back onto solid stone.',
                },
            hpDelta: -3,
            sanityDelta: -5,
            ...(found ? { addItems: ['enhance_stone' as const] } : {}),
          };
        },
      },
    ],
  },

  // 11. 冻灼白雾 (Batch 4)
  {
    id: 'v3_cri_frostburn_mist',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '令人皮肤刺痛的冻灼冰雾', en: 'Rime-Scorch Freezing Mist' },
    description: {
      zh: '低垂白雾忽然带上一股金属般的冷辣气味，细小冰晶直接附着在裸露皮肤和武器表面迅速结霜，呼吸间喉咙仿佛吞了碎玻璃。',
      en: 'Low fog turns sharp with metallic chill; needle-fine rime crusts over skin and steel alike, stinging every breath like powdered glass.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'blizzard', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'frost_gorge', 'blizzard_pass'],
    },
    choices: [
      {
        id: 'v3_cri_frostburn_ember',
        label: { zh: '施放「余烬弹」或举起火源蒸发周身冰雾', en: 'Disperse the rime mist with firelight' },
        hint: { zh: '消耗火源 1 点耐久 · 天气转雾（Fog）且无伤通过', en: 'Costs 1 Fire Dur · Safe passage' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '温暖火光立刻化开周遭的刺鼻冰雾，你的呼吸很快重新平稳。',
            en: 'Flame melts the stinging needles out of the air around your face.',
          },
          consumeFireDurability: 1,
          setWeather: 'Fog',
        },
      },
      {
        id: 'v3_cri_frostburn_bandage',
        label: { zh: '扯下湿布或消耗绷带捂住口鼻快步穿行', en: 'Wrap your face with a Field Bandage and push through' },
        hint: { zh: '消耗战地绷带×1 · 安全穿过且 +4 体力', en: 'Costs 1 Field Bandage · Safe & +4 Stamina' },
        condition: { requiredItemsAny: ['field_bandage'] },
        effect: {
          narrative: {
            zh: '厚实亚麻布隔住了刺肺冰晶，你稳稳走出了冻灼雾带。',
            en: 'Thick linen filters out the needle-frost until the air clears.',
          },
          removeItems: ['field_bandage'],
          staminaDelta: 4,
          setWeather: 'Fog',
        },
      },
      {
        id: 'v3_cri_frostburn_run',
        label: { zh: '忍痛屏息奔逃出雾区', en: 'Hold your breath and sprint out of the mist' },
        hint: { zh: '消耗 8 体力 · -3 生命 · -4 理智', en: '-8 Stamina · -3 HP · -4 Sanity' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '你跌跌撞撞跑出冻雾，裸露的手背已经通红起泡，喉咙火辣作痛。',
            en: 'You burst clear of the rime fog with blistered knuckles and a burning throat.',
          },
          hpDelta: -3,
          sanityDelta: -4,
          setWeather: 'Fog',
        },
      },
    ],
  },

  // 12. 低语气压骤降 (Batch 4)
  {
    id: 'v3_cri_whisper_pressure',
    arc: 'wilds_v3',
    v3Category: 'survival_crisis',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '震得耳膜嗡响的低语气压骤降', en: 'Crushing Whisper-Barometric Drop' },
    description: {
      zh: '深层荒野突然像张开巨肺般猛抽一口气——气压瞬间塌陷，千万道重重叠叠的杂乱低语顺着耳鸣猛灌进脑海，令人几欲跪倒。',
      en: 'The deep wilds inhale like a colossal lung—barometric pressure collapses and a thousand overlapping whispers slam straight into your eardrums.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'main', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister', 'whisper_rift', 'old_altar'],
      minWildsCall: 30,
    },
    choices: [
      {
        id: 'v3_cri_pressure_lucid',
        label: { zh: '急掐印诀张开「清明结界」隔绝精神重压', en: 'Raise [Lucid Ward] against the psychic shockwave' },
        hint: { zh: '需清明结界 · 消耗 9 法力 · +10 理智 · 免除惩罚', en: 'Requires Lucid Ward · -9 Mana · +10 Sanity' },
        manaCost: 9,
        condition: { requiredSpellsAny: ['lucid_ward'] },
        effect: {
          narrative: {
            zh: '水波般的结界稳稳撑开耳畔真空，狂乱低语撞在光幕上化作细碎涟漪散去。',
            en: 'Lucid resonance holds the crushing pressure at bay, turning the roar into harmless ripples.',
          },
          sanityDelta: 10,
        },
      },
      {
        id: 'v3_cri_pressure_blueberry',
        label: { zh: '嚼碎 1 枚「蓝浆果」捂耳蹲地稳住神智', en: 'Bite 1 [Blue Berry] and crouch until it passes' },
        hint: { zh: '消耗蓝浆果×1 · +5 理智', en: 'Costs 1 Blue Berry · +5 Sanity' },
        condition: { requiredItemsAny: ['blue_berry'] },
        effect: {
          narrative: {
            zh: '清苦果香强行把你的意识钉回现实，重压很快随着风啸退潮。',
            en: 'Sharp frost-berry tang anchors your thoughts until the pressure equalizes.',
          },
          removeItems: ['blue_berry'],
          sanityDelta: 5,
        },
      },
      {
        id: 'v3_cri_pressure_endure',
        label: { zh: '咬紧牙关承受精神海啸', en: 'Brace and endure the psychic tide' },
        hint: { zh: '-10 理智 · +8 法力（精神裂缝溢入灵能）', en: '-10 Sanity · +8 Mana' },
        effect: {
          narrative: {
            zh: '耳膜仿佛被针扎般刺痛，无数陌生词汇在脑内炸开，却也留下了一丝冰冷的奥术余波。',
            en: 'Foreign syllables detonate inside your skull, draining sanity yet leaving cold arcane sparks behind.',
          },
          sanityDelta: -10,
          manaDelta: 8,
        },
      },
    ],
  },
];
