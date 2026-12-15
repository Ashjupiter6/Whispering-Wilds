import type { ItemId, LocalizedText, Weather } from './sharedCatalog.ts';

export type SceneArtKey = 'clear' | 'fog' | 'blizzard' | 'erin' | 'marrow' | 'beacon';

export interface MemoryRecord {
  flag: string;
  label: LocalizedText;
  step: number;
}

export interface EventContext {
  hp: number;
  atk: number;
  def: number;
  gold: number;
  step: number;
  weather: Weather;
  inventory: Partial<Record<ItemId, number>>;
  flags: Set<string>;
}

export interface ChoiceOutcome {
  narrative: LocalizedText;
  hpDelta?: number;
  goldDelta?: number;
  stepDelta?: number;
  addItems?: ItemId[];
  removeItems?: ItemId[];
  setWeather?: Weather;
  addMemory?: { flag: string; label: LocalizedText };
  triggeredMemoryFlag?: string;
  ending?: 'VICTORY_BEACON' | 'VICTORY_SECRET_ERIN' | 'VICTORY_SECRET_MARROW';
}

export interface EventChoice {
  id: string;
  label: LocalizedText;
  hint?: LocalizedText;
  requiredItemsAny?: ItemId[];
  requiredFlagsAny?: string[];
  excludedFlagsAny?: string[];
  minGold?: number;
  isMemoryChoice?: boolean;
  resolve: (ctx: EventContext) => ChoiceOutcome;
}

export interface SurvivalEvent {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  npc?: 'erin' | 'marrow';
  artOverride?: SceneArtKey;
  minStep: number;
  maxStep: number;
  unique?: boolean;
  priority?: number;
  condition?: (ctx: EventContext) => boolean;
  choices: EventChoice[];
}

export function hasItem(inv: Partial<Record<ItemId, number>>, id: ItemId): boolean {
  return (inv[id] ?? 0) > 0;
}

export const SURVIVAL_EVENTS: SurvivalEvent[] = [
  // 1. Opening Event (Step 0)
  {
    id: 'trailhead_wake',
    title: { en: 'The Dying Campfire', zh: '余烬营地' },
    description: {
      en: 'A distant [[rescue horn]] echoes thirty steps north across the [[Whispering Wilds]]. Your camp fire sinks into ash as the evening wind sharpens.',
      zh: '三十步之外的北方传来遥远的[[救援号角]]，回荡在[[低语荒野]]上空。营火渐熄，暮风骤冷。',
    },
    artOverride: 'clear',
    minStep: 0,
    maxStep: 0,
    unique: true,
    priority: 100,
    choices: [
      {
        id: 'grab_torch',
        label: { en: 'Pull a Pine Torch from the fire', zh: '从火堆抽出松脂火把' },
        hint: { en: '+Pine Torch · +2 Steps', zh: '+松脂火把 · 前进2步' },
        resolve: () => ({
          narrative: {
            en: 'Pitch crackles into steady [[amber flame]]. With fire in hand, you step onto the northern ridge trail.',
            zh: '松脂噼啪燃起稳定的[[琥珀火光]]。你握紧火把，踏上向北的山脊小径。',
          },
          addItems: ['pine_torch'],
          stepDelta: 2,
        }),
      },
      {
        id: 'salvage_sled',
        label: { en: 'Salvage the wrecked supply sled', zh: '搜刮损毁的补给雪橇' },
        hint: { en: '+Scrap Metal · +8 Gold · +1 Step', zh: '+废铁零件 · +8 金币 · 前进1步' },
        resolve: () => ({
          narrative: {
            en: 'You pry loose usable [[Scrap Metal]] and a pouch of coins from the splintered runners before setting out.',
            zh: '你从断裂的雪橇架上撬下[[废铁零件]]与一袋硬币，随后动身北行。',
          },
          addItems: ['scrap_metal'],
          goldDelta: 8,
          stepDelta: 1,
        }),
      },
      {
        id: 'scout_ridge',
        label: { en: 'Check the trail cairn for bearings', zh: '查看路标石堆辨认方位' },
        hint: { en: '+Cracked Compass · +2 Steps', zh: '+裂纹罗盘 · 前进2步' },
        resolve: () => ({
          narrative: {
            en: 'Tucked inside the cairn sits a [[Cracked Compass]] still pointing north. You pace briskly down the pine slope.',
            zh: '石堆缝隙里藏着一只仍指向正北的[[裂纹罗盘]]。你收好罗盘，快步下坡。',
          },
          addItems: ['cracked_compass'],
          stepDelta: 2,
        }),
      },
    ],
  },

  // 2. Recurring NPC 1: Erin First Meeting
  {
    id: 'erin_watchtower',
    title: { en: 'Erin Beneath the Fallen Beam', zh: '断梁下的艾琳' },
    description: {
      en: 'Beside a collapsed timber watchtower, [[Erin the Lost Cartographer]] lies pinned beneath a frost-slick beam, clutching a torn [[ridge map]].',
      zh: '在坍塌的木制瞭望塔旁，[[迷途制图师艾琳]]被结霜的横梁压住，怀中紧护着一张残破的[[山脊地图]]。',
    },
    npc: 'erin',
    artOverride: 'erin',
    minStep: 2,
    maxStep: 11,
    unique: true,
    priority: 90,
    choices: [
      {
        id: 'heal_and_free_erin',
        label: { en: 'Lift the beam & bind her wound', zh: '抬起横梁并用绷带救治她' },
        hint: { en: 'Uses Field Bandage · +12 Gold · Ally', zh: '消耗战地绷带 · +12 金币 · 结盟' },
        requiredItemsAny: ['field_bandage'],
        resolve: () => ({
          narrative: {
            en: 'You heave the timber aside and wrap Erin’s bruised ribs. She presses coin into your palm: "Meet me past the [[mist crossing]]—I owe you a road home."',
            zh: '你奋力抬开横梁，替艾琳包扎伤口。她将金币塞进你手里：“在[[浓雾渡口]]等我，我欠你一条回家的路。”',
          },
          removeItems: ['field_bandage'],
          goldDelta: 12,
          stepDelta: 2,
          addItems: ['cracked_compass'],
          addMemory: {
            flag: 'saved_erin',
            label: { en: 'Saved & healed Erin the cartographer', zh: '救下并包扎了制图师艾琳' },
          },
        }),
      },
      {
        id: 'pull_erin_free',
        label: { en: 'Heave the beam free with bare grit', zh: '咬牙徒手抬开横梁救出她' },
        hint: { en: '-2 HP · +Cracked Compass · Ally', zh: '-2 生命 · +裂纹罗盘 · 结盟' },
        resolve: (ctx) => {
          const hurt = hasItem(ctx.inventory, 'ember_blade') ? 0 : -2;
          return {
            narrative: {
              en: 'Your shoulders burn as the heavy pine shifts. [[Erin]] limps free, gifting you her spare [[Cracked Compass]] and swearing she will remember your name.',
              zh: '沉重的松木被一点点撬开。[[艾琳]]脱困后赠你一只备用的[[裂纹罗盘]]，立誓记住你的恩情。',
            },
            hpDelta: hurt,
            stepDelta: 2,
            addItems: ['cracked_compass'],
            addMemory: {
              flag: 'saved_erin',
              label: { en: 'Saved Erin the cartographer', zh: '救下了制图师艾琳' },
            },
          };
        },
      },
      {
        id: 'rob_erin',
        label: { en: 'Take her satchel and leave her', zh: '夺走她的行囊并转身离开' },
        hint: { en: '+14 Gold · +Rusty Dagger · Ruthless', zh: '+14 金币 · +锈蚀匕首 · 冷酷' },
        resolve: () => ({
          narrative: {
            en: 'You unbuckle Erin’s brass-clasped satchel and walk north as she shouts into the pines. The [[Whispering Wilds]] carry her curse behind you.',
            zh: '你解下艾琳的铜扣皮包转身北去，任她在松林中呼喊。[[低语荒野]]记住了这桩冷血之举。',
          },
          goldDelta: 14,
          addItems: ['rusty_dagger'],
          stepDelta: 2,
          addMemory: {
            flag: 'robbed_erin',
            label: { en: 'Robbed Erin at the watchtower', zh: '在瞭望塔劫走了艾琳的行囊' },
          },
        }),
      },
    ],
  },

  // 3. Recurring NPC 2: Marrow First Meeting
  {
    id: 'marrow_lantern_cart',
    title: { en: "Marrow's Lantern Cart", zh: '马罗的提灯货车' },
    description: {
      en: 'A brass oil lantern swings beneath gnarled firs. [[Marrow the Peddler]] grins over rows of vials, cloaks, and salvaged iron.',
      zh: '一盏黄铜油灯在老杉树下摇晃。[[流浪商贩马罗]]咧嘴一笑，车上摆满烈酒、斗篷与铁器。',
    },
    npc: 'marrow',
    artOverride: 'marrow',
    minStep: 4,
    maxStep: 13,
    unique: true,
    priority: 88,
    choices: [
      {
        id: 'buy_cloak',
        label: { en: 'Buy Wolfskin Cloak (10 Gold)', zh: '购买狼皮斗篷（10 金币）' },
        hint: { en: '-10 Gold · +Wolfskin Cloak (+2 DEF)', zh: '-10 金币 · +狼皮斗篷（+2 防御）' },
        minGold: 10,
        resolve: () => ({
          narrative: {
            en: '[[Marrow]] weighs your coins with an approving nod and drapes the heavy [[Wolfskin Cloak]] over your shoulders.',
            zh: '[[马罗]]掂了掂金币满意地点头，将厚实的[[狼皮斗篷]]披到你肩上。',
          },
          goldDelta: -10,
          addItems: ['wolfskin_cloak'],
          stepDelta: 2,
          addMemory: {
            flag: 'traded_marrow',
            label: { en: 'Traded fairly with Marrow', zh: '与商贩马罗公平交易' },
          },
        }),
      },
      {
        id: 'buy_spirits_bundle',
        label: { en: 'Buy Spiced Spirits & Scrap (8 Gold)', zh: '购买辛香烈酒与废铁（8 金币）' },
        hint: { en: '-8 Gold · +Spiced Spirits · +Scrap Metal', zh: '-8 金币 · +辛香烈酒 · +废铁零件' },
        minGold: 8,
        resolve: () => ({
          narrative: {
            en: 'You clink coins into Marrow’s gloved hand. He slips you fiery [[Spiced Spirits]] and coiled [[Scrap Metal]] for the ridge ahead.',
            zh: '你付清金币，马罗递来一壶[[辛香烈酒]]和几块[[废铁零件]]，叮嘱你小心前路风雪。',
          },
          goldDelta: -8,
          addItems: ['spiced_spirits', 'scrap_metal'],
          stepDelta: 2,
          addMemory: {
            flag: 'traded_marrow',
            label: { en: 'Traded fairly with Marrow', zh: '与商贩马罗公平交易' },
          },
        }),
      },
      {
        id: 'steal_marrow',
        label: { en: 'Cut his rear saddlebag in the dark', zh: '趁夜割开他的后马鞍袋' },
        hint: { en: '+Rusty Dagger · +Spiced Spirits · Risk', zh: '+锈蚀匕首 · +辛香烈酒 · 惹祸' },
        resolve: () => ({
          narrative: {
            en: 'You snatch a [[Rusty Dagger]] and a flask of [[Spiced Spirits]] before bolting into the brush. Marrow’s lantern swings wildly as he curses your shadow.',
            zh: '你顺走[[锈蚀匕首]]与一壶[[辛香烈酒]]遁入灌木。马罗高举提灯怒骂，发誓让你付出代价。',
          },
          addItems: ['rusty_dagger', 'spiced_spirits'],
          stepDelta: 2,
          addMemory: {
            flag: 'stole_from_marrow',
            label: { en: 'Stole from Marrow the peddler', zh: '偷窃了商贩马罗的货物' },
          },
        }),
      },
      {
        id: 'mention_erin_to_marrow',
        label: { en: "Share news of Erin's survival", zh: '告知马罗艾琳已脱险的消息' },
        hint: { en: 'Free · +Trail Ration · +2 Steps', zh: '免费 · +行军干粮 · 前进2步' },
        requiredFlagsAny: ['saved_erin'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: '[[Marrow]] exhales in relief upon hearing [[Erin]] lives. He tosses you a wrapped [[Trail Ration]] on the house.',
            zh: '听闻[[艾琳]]平安无事，[[马罗]]长舒一口气，免费抛给你一份[[行军干粮]]。',
          },
          addItems: ['trail_ration'],
          stepDelta: 2,
          triggeredMemoryFlag: 'saved_erin',
          addMemory: {
            flag: 'traded_marrow',
            label: { en: 'Earned Marrow’s gratitude via Erin', zh: '因救艾琳赢得马罗好感' },
          },
        }),
      },
    ],
  },

  // 4. Silk-Choked Hollow (Item Synergy: Fire)
  {
    id: 'spider_hollow',
    title: { en: 'The Silk-Choked Hollow', zh: '蛛丝密谷' },
    description: {
      en: 'Thick [[frost-webs]] veil the canyon pass from cliff to cliff. Pale shapes scuttle above fallen travelers’ packs.',
      zh: '惨白的[[寒霜蛛网]]封死了整条峡谷通道，岩壁上方隐约有蛛影攒动，下方散落着遇难者的行囊。',
    },
    minStep: 2,
    maxStep: 22,
    unique: true,
    choices: [
      {
        id: 'burn_webs',
        label: { en: 'Burn the Spider Webs cleanly', zh: '用火焰烧毁整片蛛网' },
        hint: { en: '0 Damage · +10 Gold · +Field Bandage', zh: '无伤 · +10 金币 · +战地绷带' },
        requiredItemsAny: ['pine_torch', 'ember_blade'],
        resolve: () => ({
          narrative: {
            en: 'Flame roars across the silk in a heartbeat. The frost-spiders recoil into the dark as you claim coin and a clean [[Field Bandage]].',
            zh: '火舌瞬间吞没整片蛛丝，寒霜蜘蛛尖嘶退散。你毫发无伤地拾取了金币与[[战地绷带]]。',
          },
          goldDelta: 10,
          addItems: ['field_bandage'],
          stepDelta: 2,
        }),
      },
      {
        id: 'slash_webs',
        label: { en: 'Cut through the sticky strands', zh: '硬闯劈开黏稠蛛网' },
        hint: { en: 'Weapon reduces damage · +2 Steps', zh: '武器可减伤 · 前进2步' },
        resolve: (ctx) => {
          const dmg = hasItem(ctx.inventory, 'rusty_dagger') ? -2 : -4;
          return {
            narrative: {
              en: 'Venomous fangs graze your forearm before you tear clear of the [[frost-webs]] and stumble back onto firm rock.',
              zh: '你在黏稠的[[蛛丝]]中奋力挣脱，手臂被寒毒擦伤，狼狈冲出峡谷。',
            },
            hpDelta: dmg,
            stepDelta: 2,
          };
        },
      },
      {
        id: 'skirt_cliff',
        label: { en: 'Edge along the icy upper ledge', zh: '贴着结冰岩壁绕行' },
        hint: { en: '+Scrap Metal · +1 Step', zh: '+废铁零件 · 前进1步' },
        resolve: (ctx) => ({
          narrative: {
            en: 'You inch along frost-slick granite, prying a climber’s piton ([[Scrap Metal]]) from the wall as wind bites your fingers.',
            zh: '你紧贴冰冷岩壁缓缓挪动，顺手拔下一枚登山铁钉（[[废铁零件]]）。',
          },
          addItems: ['scrap_metal'],
          hpDelta: ctx.weather === 'Blizzard' && !hasItem(ctx.inventory, 'wolfskin_cloak') ? -2 : -1,
          stepDelta: 1,
        }),
      },
    ],
  },

  // 5. Frostbitten Wolf Pack
  {
    id: 'frost_wolves',
    title: { en: 'Wolves of the Timberline', zh: '林线饿狼' },
    description: {
      en: 'Four gaunt [[winter wolves]] fan out across the pine clearing, eyes glowing pale amber in the gathering gloom.',
      zh: '四头瘦骨嶙峋的[[雪原饿狼]]在松林空地散开阵型，暮色中泛着幽暗的琥珀目光。',
    },
    minStep: 4,
    maxStep: 24,
    unique: true,
    choices: [
      {
        id: 'ward_wolves_fire',
        label: { en: 'Sweep fire across the snow', zh: '挥舞火焰逼退狼群' },
        hint: { en: '0 Damage · +6 Gold · +2 Steps', zh: '无伤 · +6 金币 · 前进2步' },
        requiredItemsAny: ['pine_torch', 'ember_blade'],
        resolve: () => ({
          narrative: {
            en: 'Sparks arc across the drifts. The [[winter wolves]] flatten their ears and melt back into the cedars.',
            zh: '火星在雪地上划出弧光，[[饿狼]]压低双耳，悄然退回雪松阴影之中。',
          },
          goldDelta: 6,
          stepDelta: 2,
        }),
      },
      {
        id: 'toss_ration_wolves',
        label: { en: 'Toss a Trail Ration to distract them', zh: '抛出一份行军干粮引开狼群' },
        hint: { en: 'Uses Trail Ration · Safe · +2 Steps', zh: '消耗行军干粮 · 安全 · 前进2步' },
        requiredItemsAny: ['trail_ration'],
        resolve: () => ({
          narrative: {
            en: 'The alpha snaps up the smoked venison while you slip past the treeline untouched.',
            zh: '头狼扑向熏肉撕咬，你趁机悄无声息地穿过林线。',
          },
          removeItems: ['trail_ration'],
          stepDelta: 2,
        }),
      },
      {
        id: 'fight_wolves',
        label: { en: 'Hold your ground and fight', zh: '稳住架势迎战狼群' },
        hint: { en: 'ATK/DEF check · Loot chance', zh: '攻防检定 · 有几率获狼皮' },
        resolve: (ctx) => {
          if (ctx.atk >= 5) {
            const rewardCloak = !hasItem(ctx.inventory, 'wolfskin_cloak');
            return {
              narrative: {
                en: 'Your steel flashes first, breaking the pack’s nerve. You salvage warm pelts and push north.',
                zh: '你的利刃先声夺人，击溃狼群阵脚。你剥取厚实皮毛后继续北进。',
              },
              hpDelta: ctx.def >= 3 ? -1 : -2,
              addItems: rewardCloak ? ['wolfskin_cloak'] : ['field_bandage'],
              goldDelta: 6,
              stepDelta: 2,
            };
          }
          return {
            narrative: {
              en: 'Teeth tear at your coat before a solid blow sends the pack scattering. You bind the worst scrape and limp onward.',
              zh: '狼牙撕开你的衣袖，直到你奋力击退头狼它们才散去。你强忍剧痛继续前行。',
            },
            hpDelta: ctx.def >= 3 ? -3 : -5,
            stepDelta: 2,
          };
        },
      },
    ],
  },

  // 6. Sunken Timber Bridge
  {
    id: 'sunken_timber_bridge',
    title: { en: 'The Sunken Timber Bridge', zh: '断朽木桥' },
    description: {
      en: 'Rotting cedar planks sway above a [[black meltwater gorge]]. Mist curls up from the rapids, hiding every second tie-beam.',
      zh: '腐朽的雪松木桥悬在[[黑水冰峡]]之上，冷雾自激流升腾，吞没了半数桥板。',
    },
    artOverride: 'fog',
    minStep: 5,
    maxStep: 23,
    unique: true,
    choices: [
      {
        id: 'compass_ford',
        label: { en: 'Chart the shallow rock ford', zh: '用罗盘寻找上游浅滩' },
        hint: { en: 'Safe · +3 Steps · +Pine Torch', zh: '安全 · 前进3步 · +松脂火把' },
        requiredItemsAny: ['cracked_compass', 'signal_beacon'],
        resolve: () => ({
          narrative: {
            en: 'Following the brass bearing upstream, you discover stepping stones and a dry ranger [[Pine Torch]] tucked beneath an overhang.',
            zh: '顺着铜针指向溯流而上，你找到天然石滩，还在岩檐下拾得一支干燥的[[松脂火把]]。',
          },
          addItems: ['pine_torch'],
          stepDelta: 3,
          setWeather: 'Fog',
        }),
      },
      {
        id: 'sprint_bridge',
        label: { en: 'Dash lightly across the planks', zh: '放轻脚步疾步过桥' },
        hint: { en: '+2 Steps · Risk of slip', zh: '前进2步 · 失足风险' },
        resolve: (ctx) => ({
          narrative: {
            en: 'A plank snaps under your boot, grazing your shin against rusted nails before you haul yourself onto the far bank.',
            zh: '脚下一块桥板骤然断裂，生锈铁钉划伤小腿，你死死抓紧缆绳翻上对岸。',
          },
          hpDelta: ctx.def >= 3 ? -1 : -3,
          stepDelta: 2,
        }),
      },
      {
        id: 'salvage_anchors',
        label: { en: 'Pry iron bolts from the bridge post', zh: '从桥桩撬取铁件后再绕路' },
        hint: { en: '+Scrap Metal · +7 Gold · +1 Step', zh: '+废铁零件 · +7 金币 · 前进1步' },
        resolve: () => ({
          narrative: {
            en: 'You free sturdy [[Scrap Metal]] and coins wedged as toll offerings, then take the slow gravel detour.',
            zh: '你撬下坚固的[[废铁零件]]与桥头祈福金币，随后沿着碎石小道绕过峡谷。',
          },
          addItems: ['scrap_metal'],
          goldDelta: 7,
          stepDelta: 1,
        }),
      },
    ],
  },

  // 7. Buried Ranger Cache
  {
    id: 'abandoned_ranger_cache',
    title: { en: 'The Buried Ranger Cache', zh: '掩埋的护林补给箱' },
    description: {
      en: 'An iron-bound [[ranger lockbox]] juts from thawing roots beside a faded trail marker. Frost has welded the clasp shut.',
      zh: '一只铁皮[[护林补给箱]]半埋在融雪树根之间，锁扣已被厚冰死死冻住。',
    },
    minStep: 6,
    maxStep: 25,
    unique: true,
    choices: [
      {
        id: 'pry_with_blade',
        label: { en: 'Pry the frozen clasp with your blade', zh: '用利刃撬开冰封锁扣' },
        hint: { en: '+Spiced Spirits · +Field Bandage · +8 Gold', zh: '+辛香烈酒 · +战地绷带 · +8 金币' },
        requiredItemsAny: ['rusty_dagger', 'ember_blade'],
        resolve: () => ({
          narrative: {
            en: 'The frozen bolt snaps cleanly. Inside wait [[Spiced Spirits]], fresh linen, and stamped ranger silver.',
            zh: '冰封铁栓应声弹开，箱内完好存放着[[辛香烈酒]]、绷带与护林银币。',
          },
          addItems: ['spiced_spirits', 'field_bandage'],
          goldDelta: 8,
          stepDelta: 2,
        }),
      },
      {
        id: 'smash_lockbox',
        label: { en: 'Crack the hinges with a river stone', zh: '用石头砸开锈蚀合页' },
        hint: { en: '-2 HP · +Rusty Dagger · +6 Gold', zh: '-2 生命 · +锈蚀匕首 · +6 金币' },
        resolve: () => ({
          narrative: {
            en: 'A flying shard nicks your knuckles as the lid bursts open, revealing a [[Rusty Dagger]] and loose coin.',
            zh: '铁片崩裂划伤手背，箱盖弹开后露出一把[[锈蚀匕首]]和几枚金币。',
          },
          hpDelta: -2,
          addItems: ['rusty_dagger'],
          goldDelta: 6,
          stepDelta: 2,
        }),
      },
      {
        id: 'rest_by_roots',
        label: { en: 'Shelter in the root hollow to catch breath', zh: '靠在树根凹处休整片刻' },
        hint: { en: '+3 HP · +1 Step', zh: '+3 生命 · 前进1步' },
        resolve: () => ({
          narrative: {
            en: 'You leave the frozen iron untouched and take ten quiet minutes out of the wind, steadying your pulse.',
            zh: '你没有硬撬铁箱，而是避开寒风小憩片刻，体力稍有恢复。',
          },
          hpDelta: 3,
          stepDelta: 1,
        }),
      },
    ],
  },

  // 8. Whispering Cairn (Weather & World Memory)
  {
    id: 'whispering_cairn',
    title: { en: 'The Whispering Cairn', zh: '低语石冢' },
    description: {
      en: 'Stacked slate stones hum in the ridge wind, ringing with the names of [[lost travelers]]. Coin and iron glint between the slabs.',
      zh: '层叠的青石冢在山风中发出低鸣，仿佛回响着[[迷途旅人]]的呼唤，石缝间闪烁着祭品铜光。',
    },
    minStep: 8,
    maxStep: 25,
    unique: true,
    choices: [
      {
        id: 'honor_cairn',
        label: { en: 'Leave 6 Gold in quiet tribute', zh: '放下 6 金币以表敬意' },
        hint: { en: '-6 Gold · +4 HP · Clears Weather', zh: '-6 金币 · +4 生命 · 天象转晴' },
        minGold: 6,
        resolve: () => ({
          narrative: {
            en: 'As your coins settle on the slate, the howling wind drops to a gentle hush. Clouds part above the northern beacon.',
            zh: '金币落石瞬间，刺骨狂风骤然平息，乌云裂开缝隙，北方晴光微露。',
          },
          goldDelta: -6,
          hpDelta: 4,
          stepDelta: 2,
          setWeather: 'Clear',
          addMemory: {
            flag: 'honored_cairn',
            label: { en: 'Honored the Whispering Cairn', zh: '向低语石冢献上敬意' },
          },
        }),
      },
      {
        id: 'loot_cairn',
        label: { en: 'Take the buried offerings', zh: '取走石冢下的遗物与金币' },
        hint: { en: '+14 Gold · +Scrap Metal · Summons Storm', zh: '+14 金币 · +废铁零件 · 招致暴雪' },
        resolve: () => ({
          narrative: {
            en: 'You pocket tarnished coins and [[Scrap Metal]]. Instantly the hum turns to a shriek, and [[Blizzard]] sleet lashes your cheeks.',
            zh: '你收起发黑的金币与[[废铁零件]]。石冢低鸣陡然化作尖啸，[[暴雪]]瞬间倾泻而下。',
          },
          goldDelta: 14,
          addItems: ['scrap_metal'],
          stepDelta: 2,
          setWeather: 'Blizzard',
          addMemory: {
            flag: 'desecrated_cairn',
            label: { en: 'Disturbed the Whispering Cairn', zh: '惊扰了低语石冢' },
          },
        }),
      },
      {
        id: 'read_cairn_marks',
        label: { en: 'Study the trail carvings', zh: '细读石面上的路标刻痕' },
        hint: { en: '+2 Steps · Safe', zh: '前进2步 · 安全' },
        resolve: (ctx) => ({
          narrative: {
            en: 'Old ranger notches point straight toward a sheltered ridge line, shaving precious time off your march.',
            zh: '古老的护林刻痕标出了避风捷径，让你省下不少脚程。',
          },
          addItems: hasItem(ctx.inventory, 'cracked_compass') ? undefined : ['cracked_compass'],
          stepDelta: 2,
        }),
      },
    ],
  },

  // 9. Howling Whiteout (Blizzard Survival)
  {
    id: 'howling_whiteout',
    title: { en: 'The Howling Whiteout', zh: '呼啸白盲风雪' },
    description: {
      en: 'A sudden [[Blizzard]] erases the horizon. Snow knives horizontally across the exposed saddle, numbing every step.',
      zh: '突如其来的[[暴雪]]抹去了天际线，雪粒如刀横扫山鞍，每迈出一步都寒彻骨髓。',
    },
    artOverride: 'blizzard',
    minStep: 10,
    maxStep: 26,
    unique: true,
    choices: [
      {
        id: 'march_in_cloak',
        label: { en: 'Pull the Wolfskin Cloak tight & march', zh: '裹紧狼皮斗篷顶风疾行' },
        hint: { en: '0 Damage · +3 Steps', zh: '无伤 · 前进3步' },
        requiredItemsAny: ['wolfskin_cloak'],
        resolve: () => ({
          narrative: {
            en: 'Sleet bounces off thick fur as you power straight through the [[whiteout]], gaining ground while others would freeze.',
            zh: '风雪被厚实狼毛挡在身外，你稳步穿透[[白盲风暴]]，大幅拉近与信标的距离。',
          },
          stepDelta: 3,
          setWeather: 'Blizzard',
        }),
      },
      {
        id: 'warm_with_spirits',
        label: { en: 'Take shelter & sip Spiced Spirits', zh: '躲进岩缝饮下辛香烈酒' },
        hint: { en: 'Uses Spiced Spirits · +4 HP · Clears Storm', zh: '消耗辛香烈酒 · +4 生命 · 风雪消散' },
        requiredItemsAny: ['spiced_spirits'],
        resolve: () => ({
          narrative: {
            en: 'Warmth floods your chest beneath an overhanging crag. By the time you step out, the [[Blizzard]] breaks into silver mist.',
            zh: '烈酒暖流涌遍全身。等你走出岩缝时，[[暴雪]]已转为微弱薄雾。',
          },
          removeItems: ['spiced_spirits'],
          hpDelta: 4,
          stepDelta: 2,
          setWeather: 'Fog',
        }),
      },
      {
        id: 'push_barefaced',
        label: { en: 'Push straight through the gale', zh: '迎着暴雪强行突进' },
        hint: { en: '-4 HP · +2 Steps', zh: '-4 生命 · 前进2步' },
        resolve: () => ({
          narrative: {
            en: 'Ice crusts your brows and lashes as you stagger forward step by stubborn step until the ridge dips out of the wind.',
            zh: '冰霜挂满眉睫，你咬牙顶风蹒跚前行，直到翻过背风坡才缓过一口气。',
          },
          hpDelta: -4,
          stepDelta: 2,
          setWeather: 'Blizzard',
        }),
      },
      {
        id: 'hunker_wait',
        label: { en: 'Dig a snow trench and wait it out', zh: '挖雪坑避风等待风暴减弱' },
        hint: { en: '-2 HP · +1 Step · Weather Clears', zh: '-2 生命 · 前进1步 · 天象转晴' },
        resolve: () => ({
          narrative: {
            en: 'Shivering in a shallow drift costs you warmth, but the gale finally spends itself under a pale clear sky.',
            zh: '蜷缩雪坑虽冻得发抖，但狂风终究渐渐平息，天空重现晴朗。',
          },
          hpDelta: -2,
          stepDelta: 1,
          setWeather: 'Clear',
        }),
      },
    ],
  },

  // 10. Recurring NPC 1 Return: Erin at Mist Crossing
  {
    id: 'erin_mist_crossing',
    title: { en: 'Erin at the Mist Crossing', zh: '浓雾渡口的艾琳' },
    description: {
      en: 'Through swirling valley mist steps [[Erin the Lost Cartographer]], map case slung across her chest and a brass flare resting at her hip.',
      zh: '翻涌的山谷浓雾中走出[[迷途制图师艾琳]]，她斜挎图筒，腰间别着一把黄铜信号枪。',
    },
    npc: 'erin',
    artOverride: 'erin',
    minStep: 14,
    maxStep: 24,
    unique: true,
    priority: 95,
    choices: [
      {
        id: 'erin_repays_debt',
        label: { en: "Accept Erin's secret ridge map", zh: '收下艾琳绘就的秘密捷径图' },
        hint: { en: '+5 HP · Unlocks Step 29 Shortcut!', zh: '+5 生命 · 解锁第29步隐秘捷径！' },
        requiredFlagsAny: ['saved_erin'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: '[[Erin]] smiles warmly, sharing hot broth and marking a rope-bridge pass on your cuff. "Reach step 29—I will hold the [[Secret Ridge Pass]] open for you."',
            zh: '[[艾琳]]含笑递来热汤，并在地图上标出隐秘索桥：“走到第29步时，我会在[[秘径隘口]]等你，带你避开主门风暴。”',
          },
          hpDelta: 5,
          stepDelta: 3,
          triggeredMemoryFlag: 'saved_erin',
          addMemory: {
            flag: 'erin_shortcut_map',
            label: { en: "Holds Erin's Secret Ridge Pass map", zh: '持有艾琳的隐秘山脊捷径图' },
          },
        }),
      },
      {
        id: 'erin_pay_restitution',
        label: { en: 'Pay Erin 12 Gold to make amends', zh: '赔偿艾琳 12 金币以求谅解' },
        hint: { en: '-12 Gold · Safe passage · +2 Steps', zh: '-12 金币 · 安全通过 · 前进2步' },
        requiredFlagsAny: ['robbed_erin'],
        minGold: 12,
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: '[[Erin]] lowers her flare pistol as your coin hits the snow. "Take the main road—and stay out of my sight."',
            zh: '金币落雪，[[艾琳]]缓缓垂下信号枪：“走你的大路，别再让我看见你。”',
          },
          goldDelta: -12,
          stepDelta: 2,
          triggeredMemoryFlag: 'robbed_erin',
        }),
      },
      {
        id: 'erin_flee_ambush',
        label: { en: 'Dive into the thorn gully to escape her', zh: '翻身滚入荆棘沟避开她的怒火' },
        hint: { en: '-5 HP · +2 Steps', zh: '-5 生命 · 前进2步' },
        requiredFlagsAny: ['robbed_erin'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: 'A warning flare scorches the snow behind you as [[Erin]] drives you off the ledge into jagged brambles.',
            zh: '警示信号弹擦着你身后炸开，[[艾琳]]将你逼下岩阶，荆棘划得你遍体鳞伤。',
          },
          hpDelta: -5,
          stepDelta: 2,
          triggeredMemoryFlag: 'robbed_erin',
        }),
      },
      {
        id: 'erin_stranger_help',
        label: { en: 'Help Erin chart the foggy switchback', zh: '协助艾琳测绘雾中盘道' },
        hint: { en: '+3 Steps · Unlocks Step 29 Shortcut!', zh: '前进3步 · 解锁第29步捷径！' },
        excludedFlagsAny: ['saved_erin', 'robbed_erin'],
        resolve: () => ({
          narrative: {
            en: 'Together you sight the valley rim. Grateful for the steady hand, [[Erin]] marks a hidden rope bridge for Step 29.',
            zh: '你们合力标定谷缘方位。[[艾琳]]十分感激，为你圈出了第29步的隐秘索桥捷径。',
          },
          stepDelta: 3,
          addMemory: {
            flag: 'erin_shortcut_map',
            label: { en: "Holds Erin's Secret Ridge Pass map", zh: '持有艾琳的隐秘山脊捷径图' },
          },
        }),
      },
    ],
  },

  // 11. Recurring NPC 2 Return: Marrow at the Ridge
  {
    id: 'marrow_ridge_camp',
    title: { en: "Marrow's Ridge Camp", zh: '山脊上的马罗营地' },
    description: {
      en: 'A familiar brass lantern burns beneath a granite overhang. [[Marrow the Peddler]] watches the approach with narrowed eyes.',
      zh: '花岗岩檐下燃着熟悉的黄铜灯。[[流浪商贩马罗]]眯起双眼，凝视着沿山脊走来的你。',
    },
    npc: 'marrow',
    artOverride: 'marrow',
    minStep: 15,
    maxStep: 25,
    unique: true,
    priority: 94,
    choices: [
      {
        id: 'marrow_smuggler_offer',
        label: { en: 'Buy Smuggler Tunnel Key (8 Gold)', zh: '购买走私暗道钥匙（8 金币）' },
        hint: { en: '-8 Gold · Unlocks Step 29 Shortcut!', zh: '-8 金币 · 解锁第29步暗道捷径！' },
        requiredFlagsAny: ['traded_marrow'],
        minGold: 8,
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: '[[Marrow]] chuckles at an honest customer and drops an oiled iron key into your palm. "Step 29, left of the cairn—straight to the [[rescue sleds]]."',
            zh: '[[马罗]]笑着把一把浸油铁钥匙拍进你掌心：“老主顾才有的门路。第29步石堆左侧，直通[[撤离雪橇]]。”',
          },
          goldDelta: -8,
          stepDelta: 2,
          triggeredMemoryFlag: 'traded_marrow',
          addMemory: {
            flag: 'marrow_smuggler_pass',
            label: { en: "Holds Marrow's Smuggler Tunnel key", zh: '持有马罗的走私暗道钥匙' },
          },
        }),
      },
      {
        id: 'marrow_friendly_gift',
        label: { en: 'Warm up by his brazier & trade stories', zh: '在火盆边烤火并交换路况' },
        hint: { en: '+4 HP · +Spiced Spirits · +2 Steps', zh: '+4 生命 · +辛香烈酒 · 前进2步' },
        requiredFlagsAny: ['traded_marrow'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: 'Remembering your fair coin, [[Marrow]] pours steaming tea and tucks a flask of [[Spiced Spirits]] into your coat.',
            zh: '念及你先前的爽快，[[马罗]]为你斟上热茶，并塞给你一壶[[辛香烈酒]]。',
          },
          hpDelta: 4,
          addItems: ['spiced_spirits'],
          stepDelta: 2,
          triggeredMemoryFlag: 'traded_marrow',
        }),
      },
      {
        id: 'marrow_revenge_pay',
        label: { en: 'Pay 14 Gold blood-debt to call off his hounds', zh: '支付 14 金币赔款平息猎犬围堵' },
        hint: { en: '-14 Gold · Avoid wounds · +2 Steps', zh: '-14 金币 · 免受重伤 · 前进2步' },
        requiredFlagsAny: ['stole_from_marrow'],
        minGold: 14,
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: '[[Marrow]] whistles his ridge hounds back as you count out the blood-debt. "We’re even—now get off my mountain."',
            zh: '你点清赔款，[[马罗]]吹哨召回恶犬：“账清了——现在滚下我的山头。”',
          },
          goldDelta: -14,
          stepDelta: 2,
          triggeredMemoryFlag: 'stole_from_marrow',
        }),
      },
      {
        id: 'marrow_revenge_fight',
        label: { en: 'Break past his hounds by force', zh: '强行突围冲破猎犬封锁' },
        hint: { en: 'ATK check · -4 HP (0 with Ember Blade)', zh: '攻击检定 · 最高-4 生命（余烬之刃无伤）' },
        requiredFlagsAny: ['stole_from_marrow'],
        isMemoryChoice: true,
        resolve: (ctx) => {
          const dmg = hasItem(ctx.inventory, 'ember_blade') ? 0 : ctx.def >= 3 ? -3 : -5;
          return {
            narrative: {
              en: '[[Marrow]] shouts "Thief!" and looses two iron-collared hounds. You slash free through flying snow and sprint up the switchback.',
              zh: '[[马罗]]怒喝“窃贼！”放出双犬扑咬。你在漫天飞雪中奋力劈开缺口，冲上盘山道。',
            },
            hpDelta: dmg,
            stepDelta: 2,
            triggeredMemoryFlag: 'stole_from_marrow',
          };
        },
      },
      {
        id: 'marrow_late_trade',
        label: { en: 'Buy Field Bandage & Scrap Metal (8 Gold)', zh: '购买战地绷带与废铁（8 金币）' },
        hint: { en: '-8 Gold · +Field Bandage · +Scrap Metal', zh: '-8 金币 · +战地绷带 · +废铁零件' },
        excludedFlagsAny: ['traded_marrow', 'stole_from_marrow'],
        minGold: 8,
        resolve: () => ({
          narrative: {
            en: '[[Marrow]] pockets your coins and slides fresh bandages and [[Scrap Metal]] across the crate.',
            zh: '[[马罗]]收好金币，将洁净绷带与[[废铁零件]]推到你面前。',
          },
          goldDelta: -8,
          addItems: ['field_bandage', 'scrap_metal'],
          stepDelta: 2,
        }),
      },
      {
        id: 'marrow_pass_quietly',
        label: { en: 'Keep your hood low and move on', zh: '压低兜帽径直离开' },
        hint: { en: '+2 Steps · Safe', zh: '前进2步 · 安全' },
        excludedFlagsAny: ['stole_from_marrow'],
        resolve: () => ({
          narrative: {
            en: 'You offer a curt nod and press higher toward the distant glow of the [[Rescue Beacon]].',
            zh: '你简短致意，继续朝着远处微亮的[[救援信标]]攀登。',
          },
          stepDelta: 2,
        }),
      },
    ],
  },

  // 12. Broken Signal Tower
  {
    id: 'broken_signal_tower',
    title: { en: 'The Leaning Relay Mast', zh: '倾颓的信号塔' },
    description: {
      en: 'A rusted iron [[relay mast]] creaks above the treeline, its battery box cracked open to the frost.',
      zh: '一座锈迹斑斑的铁制[[中继信号塔]]在林线上方嘎吱作响，电池盒敞露在寒霜中。',
    },
    minStep: 12,
    maxStep: 27,
    unique: true,
    choices: [
      {
        id: 'link_signal_beacon',
        label: { en: 'Link your Signal Beacon to the mast', zh: '将救援信标接入中继塔' },
        hint: { en: '+4 Steps · +4 HP · Aids Final Gate!', zh: '前进4步 · +4 生命 · 助力最终撤离！' },
        requiredItemsAny: ['signal_beacon'],
        resolve: () => ({
          narrative: {
            en: 'Your [[Signal Beacon]] locks onto the mast’s copper coil. A bright amber chime echoes north—the [[Rescue Beacon]] has your bearings!',
            zh: '[[救援信标]]与铜线圈瞬间接通，清脆的琥珀鸣音传向北方——[[救援灯塔]]已锁定你的坐标！',
          },
          hpDelta: 4,
          stepDelta: 4,
          setWeather: 'Clear',
          addMemory: {
            flag: 'beacon_linked',
            label: { en: 'Transmitted rescue lock from Relay Mast', zh: '在中继塔发出了救援锁定信号' },
          },
        }),
      },
      {
        id: 'climb_for_salvage',
        label: { en: 'Climb the iced rungs for copper & fuel', zh: '攀爬结冰铁梯拆取零件与烈酒' },
        hint: { en: '-2 HP · +Scrap Metal · +Spiced Spirits', zh: '-2 生命 · +废铁零件 · +辛香烈酒' },
        resolve: (ctx) => ({
          narrative: {
            en: 'Frost bites through your gloves on the slick iron, but you descend with [[Scrap Metal]] and an emergency flask of [[Spiced Spirits]].',
            zh: '湿滑铁梯冻僵了指节，但你顺利带回了[[废铁零件]]与应急[[辛香烈酒]]。',
          },
          hpDelta: hasItem(ctx.inventory, 'wolfskin_cloak') ? -1 : -2,
          addItems: ['scrap_metal', 'spiced_spirits'],
          stepDelta: 2,
        }),
      },
      {
        id: 'windbreak_rest',
        label: { en: 'Rest inside the iron shelter shed', zh: '在铁皮值班棚内稍作休整' },
        hint: { en: '+3 HP · +2 Steps', zh: '+3 生命 · 前进2步' },
        resolve: () => ({
          narrative: {
            en: 'Dry floorboards and stale silence restore your footing before the final ascent.',
            zh: '干燥的木板与片刻宁静让你重拾精力，准备迎接最后的攀登。',
          },
          hpDelta: 3,
          stepDelta: 2,
        }),
      },
    ],
  },

  // 13. Scavenger Barricade
  {
    id: 'scavenger_barricade',
    title: { en: "The Scavenger's Barricade", zh: '拾荒者路障' },
    description: {
      en: 'Sharpened spruce logs block the high gorge. Masked [[ridge scavengers]] tap iron clubs against the timber: "Coin or steel, traveler."',
      zh: '削尖的云杉木栅封住了高谷要道。蒙面[[山脊拾荒者]]敲着铁棍喝道：“留钱，还是留命？”',
    },
    minStep: 17,
    maxStep: 28,
    unique: true,
    choices: [
      {
        id: 'drop_marrow_name',
        label: { en: "Show Marrow's trade mark", zh: '亮出马罗的商路信物' },
        hint: { en: 'Free · +Field Bandage · +3 Steps', zh: '免过路费 · +战地绷带 · 前进3步' },
        requiredFlagsAny: ['traded_marrow'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: 'The lookout recognizes [[Marrow]]’s waxed cord and hauls the gate open, tossing you a spare [[Field Bandage]] as you pass.',
            zh: '哨手认出[[马罗]]的蜡绳标记，立刻拉起木栅放行，还顺手递来一卷[[战地绷带]]。',
          },
          addItems: ['field_bandage'],
          stepDelta: 3,
          triggeredMemoryFlag: 'traded_marrow',
        }),
      },
      {
        id: 'intimidate_ember',
        label: { en: 'Draw the glowing Ember Blade', zh: '亮出炽热的余烬之刃震慑众人' },
        hint: { en: '0 Damage · +10 Gold · +3 Steps', zh: '无伤 · +10 金币 · 前进3步' },
        requiredItemsAny: ['ember_blade'],
        resolve: () => ({
          narrative: {
            en: 'Heat shimmers off your [[Ember Blade]]. The scavengers back away from the spikes, dropping a purse as you stride through.',
            zh: '[[余烬之刃]]热浪逼人，拾荒者连连后退，丢下一袋钱币逃入林荫。',
          },
          goldDelta: 10,
          stepDelta: 3,
        }),
      },
      {
        id: 'pay_toll',
        label: { en: 'Pay the 10 Gold toll', zh: '交出 10 金币买路' },
        hint: { en: '-10 Gold · Safe · +2 Steps', zh: '-10 金币 · 安全 · 前进2步' },
        minGold: 10,
        resolve: () => ({
          narrative: {
            en: 'You toss ten coins into the snow. The gate creaks wide and you push toward the summit.',
            zh: '你抛下十枚金币，木栅嘎吱打开，你顺利向峰顶进发。',
          },
          goldDelta: -10,
          stepDelta: 2,
        }),
      },
      {
        id: 'charge_barricade',
        label: { en: 'Vault the spikes and break through', zh: '翻越木刺强行冲关' },
        hint: { en: 'ATK/DEF check · +2 Steps', zh: '攻防检定 · 前进2步' },
        resolve: (ctx) => {
          const dmg = ctx.atk + ctx.def >= 8 ? -2 : -5;
          return {
            narrative: {
              en: 'Clubs whistle past your ribs as you barrel through the gap and sprint up the fog-bound crag.',
              zh: '铁棍呼啸擦过肋侧，你硬扛一击冲破缺口，一口气奔上雾岭。',
            },
            hpDelta: dmg,
            stepDelta: 2,
          };
        },
      },
    ],
  },

  // 14. Repeatable Wilds Trail Filler (guarantees smooth progression across all 30 steps)
  {
    id: 'storm_ravine_crossing',
    title: { en: 'The Pine Ravine', zh: '松风裂谷' },
    description: {
      en: 'A narrow [[pine ravine]] climbs toward the upper ridge. Faint smoke from the [[Rescue Beacon]] drifts across the stars.',
      zh: '一条狭窄的[[松风裂谷]]直通高脊，星幕下隐约可见[[救援信标]]飘来的淡烟。',
    },
    minStep: 1,
    maxStep: 28,
    unique: false,
    priority: 10,
    choices: [
      {
        id: 'forage_ravine',
        label: { en: 'Search a fallen pack by the creek', zh: '搜寻溪畔遗落的旧背包' },
        hint: { en: '+Trail Ration or Coin · +2 Steps', zh: '+干粮或金币 · 前进2步' },
        resolve: (ctx) => {
          const giveScrap = !hasItem(ctx.inventory, 'scrap_metal') && ctx.step % 2 === 0;
          return {
            narrative: {
              en: 'Beneath frozen fern fronds you uncover dry supplies and pressed coins before resuming the climb.',
              zh: '你在冰冻蕨草下翻出完好的补给与几枚硬币，随即继续攀登。',
            },
            addItems: giveScrap ? ['scrap_metal'] : ['trail_ration'],
            goldDelta: 5,
            stepDelta: 2,
            setWeather: ctx.step % 3 === 0 ? 'Fog' : 'Clear',
          };
        },
      },
      {
        id: 'forced_march',
        label: { en: 'Take the steep direct ascent', zh: '沿陡峭捷径加速攀升' },
        hint: { en: '-1 HP · +3 Steps', zh: '-1 生命 · 前进3步' },
        resolve: (ctx) => ({
          narrative: {
            en: 'Your lungs burn in the thin mountain air, but the [[Rescue Beacon]] draws noticeably closer.',
            zh: '凛冽山风刺痛肺腑，但你咬牙快步爬升，[[救援信标]]已近在眼前。',
          },
          hpDelta: hasItem(ctx.inventory, 'wolfskin_cloak') ? 0 : -1,
          stepDelta: 3,
          setWeather: ctx.flags.has('desecrated_cairn') ? 'Blizzard' : ctx.weather,
        }),
      },
      {
        id: 'catch_breath',
        label: { en: 'Pace steadily and tend minor scrapes', zh: '稳步前行并整理行装' },
        hint: { en: '+2 HP · +2 Steps', zh: '+2 生命 · 前进2步' },
        resolve: () => ({
          narrative: {
            en: 'Steady strides keep your warmth intact as the pine canopy thins into open alpine rock.',
            zh: '均匀的步伐稳住了体温，松林渐疏，前方已是开阔的高山岩坡。',
          },
          hpDelta: 2,
          stepDelta: 2,
        }),
      },
    ],
  },

  // 15. Step 28-29 SECRET SHORTCUT ENDING (Unlocked by World Memory!)
  {
    id: 'secret_shortcut_pass',
    title: { en: 'The Hidden Evacuation Pass', zh: '隐秘撤离捷径' },
    description: {
      en: 'Just shy of the storm-besieged main gate, a [[hidden passage]] opens in the cliff face—marked only for those the wilds chose to reward.',
      zh: '就在风暴肆虐的主门之前，岩壁一侧悄然现出一条[[隐秘通道]]——唯有被荒野善意铭记者方能步入。',
    },
    artOverride: 'beacon',
    minStep: 28,
    maxStep: 29,
    unique: true,
    priority: 120,
    condition: (ctx) =>
      ctx.flags.has('erin_shortcut_map') || ctx.flags.has('marrow_smuggler_pass'),
    choices: [
      {
        id: 'take_erin_shortcut',
        label: { en: "Cross Erin's Secret Rope Bridge", zh: '踏上艾琳守候的隐秘索桥' },
        hint: { en: 'Secret Shortcut Victory (Step 29/30)!', zh: '隐秘捷径胜利（第29步撤离）！' },
        requiredFlagsAny: ['erin_shortcut_map'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: '[[Erin]] waves an amber lantern from the far ledge. Together you step onto the evacuation airship deck without shedding a drop of blood at the gate.',
            zh: '[[艾琳]]在对岸岩台高举琥珀提灯向你招手。你绕开致命风暴主门，与她一同平安登上撤离飞艇。',
          },
          stepDelta: 1,
          triggeredMemoryFlag: 'erin_shortcut_map',
          ending: 'VICTORY_SECRET_ERIN',
        }),
      },
      {
        id: 'take_marrow_shortcut',
        label: { en: "Unlock Marrow's Smuggler Tunnel", zh: '开启马罗的走私暗道铁门' },
        hint: { en: 'Secret Shortcut Victory (Step 29/30)!', zh: '隐秘暗道胜利（第29步撤离）！' },
        requiredFlagsAny: ['marrow_smuggler_pass'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: 'The oiled key turns smoothly. You emerge inside the warm lee of the watchtower courtyard just as the [[rescue sleds]] depart for the valley.',
            zh: '浸油钥匙顺滑转动。你穿过温暖岩道直抵灯塔避风庭院，正好赶上驶向山谷的[[救援雪橇]]。',
          },
          stepDelta: 1,
          triggeredMemoryFlag: 'marrow_smuggler_pass',
          ending: 'VICTORY_SECRET_MARROW',
        }),
      },
      {
        id: 'proceed_main_gate',
        label: { en: 'Climb to the Main Rescue Beacon Gate', zh: '继续攀登前往主救援信标大门' },
        hint: { en: 'Advance to Step 30 Final Gate', zh: '直面第30步最终信标大门' },
        resolve: () => ({
          narrative: {
            en: 'You leave the secret cut behind and ascend the stone stairs toward the roaring [[Rescue Beacon]].',
            zh: '你暂别暗道，沿着石阶迈向熊熊燃烧的[[救援信标]]主门。',
          },
          stepDelta: 1,
        }),
      },
    ],
  },

  // 16. Step 30 FINAL GATE ENCOUNTER
  {
    id: 'rescue_beacon_gate',
    title: { en: 'The Rescue Beacon Gate', zh: '救援信标大门' },
    description: {
      en: 'At [[Step 30]], the stone watchtower blazes against the black sky. The last evacuation bell tolls while storm-driven [[frost-stalkers]] prowl the iron threshold.',
      zh: '抵达[[第30步]]，石砌灯塔在墨色苍穹下烈焰冲天。最后的撤离钟声敲响，而风暴驱赶来的[[霜影掠食者]]正盘踞在铁门前。',
    },
    artOverride: 'beacon',
    minStep: 30,
    maxStep: 30,
    unique: false,
    priority: 200,
    choices: [
      {
        id: 'fire_signal_beacon',
        label: { en: 'Activate your Signal Beacon', zh: '启动手工组装的救援信标' },
        hint: { en: 'Instant Clean Evacuation!', zh: '完美无伤撤离！' },
        requiredItemsAny: ['signal_beacon'],
        resolve: () => ({
          narrative: {
            en: 'Your [[Signal Beacon]] chimes in harmony with the tower array. Spotlights sweep the steps, scattering the beasts as the rescue ramp lowers for you.',
            zh: '[[救援信标]]与塔顶阵列共鸣作响。强光瞬间驱散铁门前的野兽，救援舷梯为你缓缓降下。',
          },
          ending: 'VICTORY_BEACON',
        }),
      },
      {
        id: 'use_prelinked_beacon',
        label: { en: 'Signal the pre-linked watchtower crew', zh: '呼应中继塔已锁定的救援队' },
        hint: { en: 'Memory Path · Clean Evacuation!', zh: '记忆回响 · 安全撤离！' },
        requiredFlagsAny: ['beacon_linked'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: 'Alerted by your earlier relay pulse, watchtower wardens drop flares from the parapet and haul you cleanly through the iron gate.',
            zh: '早已收到你中继信号的守塔人从垛口抛下照明弹，将你安全拉入铁门之内。',
          },
          triggeredMemoryFlag: 'beacon_linked',
          ending: 'VICTORY_BEACON',
        }),
      },
      {
        id: 'fire_wall_dash',
        label: { en: 'Ignite a wall of flame and sprint inside', zh: '燃起火墙冲入撤离铁门' },
        hint: { en: '-2 HP · Guaranteed Evacuation', zh: '-2 生命 · 稳妥撤离' },
        requiredItemsAny: ['pine_torch', 'ember_blade'],
        resolve: () => ({
          narrative: {
            en: 'Sparks erupt across the icy stairs. Singed by heat yet unbroken, you slam the iron gate shut behind you as the [[Rescue Beacon]] roars overhead.',
            zh: '炽烈火星在冰阶炸开。你顶着热浪冲过铁门并反手落锁，头顶的[[救援信标]]熊熊燃烧。',
          },
          hpDelta: -2,
          ending: 'VICTORY_BEACON',
        }),
      },
      {
        id: 'cairn_wind_sprint',
        label: { en: 'Slip through as the cairn wind calms', zh: '趁石冢柔风平息风暴突围' },
        hint: { en: 'Memory Path · -1 HP · Evacuation', zh: '记忆回响 · -1 生命 · 成功撤离' },
        requiredFlagsAny: ['honored_cairn'],
        isMemoryChoice: true,
        resolve: () => ({
          narrative: {
            en: 'A hush falls across the ridge—the [[Whispering Cairn]] remembers your grace. You vault the frost-slick threshold and reach the glowing hearth inside.',
            zh: '山脊忽归宁静——[[低语石冢]]记住了你的善意。你轻跃过冰阶，安全踏入温暖的撤离大厅。',
          },
          hpDelta: -1,
          triggeredMemoryFlag: 'honored_cairn',
          ending: 'VICTORY_BEACON',
        }),
      },
      {
        id: 'final_desperate_charge',
        label: { en: 'Fight through the frost-stalkers to the gate', zh: '拼死杀出重围冲向铁门' },
        hint: { en: 'Final ATK/DEF Stand', zh: '终局攻防死斗' },
        resolve: (ctx) => {
          const combatPower = ctx.atk + ctx.def;
          const dmg = combatPower >= 8 ? -3 : combatPower >= 5 ? -5 : -7;
          return {
            narrative: {
              en: 'Claws rake your shoulders in a brutal final clash, yet you drive forward through the threshold until warm hands drag you into the watchtower.',
              zh: '利爪在最后关头撕开肩甲，你拼尽最后一丝力气扑过门槛，被温暖的双手拉入灯塔。',
            },
            hpDelta: dmg,
            ending: 'VICTORY_BEACON',
          };
        },
      },
    ],
  },
];
